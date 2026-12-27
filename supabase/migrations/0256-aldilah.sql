-- =====================================================================
-- 0256: side quest "Pria di Pojok" (lapau Kota Sowtour).
--   Berhak: Saga 4 tamat, zaman kini, tidak ada side quest lain yang berjalan.
--   langkah 0      : belum memberi apa-apa (baris player_quests belum ada)
--   langkah 1..3   : sudah memberi 1..3 kali; langkah berikutnya terbuka pada hari game berikutnya
--   langkah 4      : sedang bertamu (buku & memancing). Terbuka sampai pemain menekan Pulang, juga sesudah muat ulang
--   langkah 5      : selesai (done_at terisi). Tidak pernah tampil lagi.
--
--   Zaman pemain di server TIDAK berubah (tetap 'kini'): era 'lampau' milik Saga 3 mematikan fitur masa kini dan
--   jalan pulangnya (ps_tarik) menuju Zaman Keadilan. Kunjungan ini hanya layar di klien + aksi yang diperiksa di sini.
--
--   GM (GmUsernames): selalu mode uji. Tidak memotong gold, tidak memberi buku / halaman, bisa diulang (gm_reset, gm_hari).
--   Config: AldilahOpen (0 = hanya FiturPenguji; yang sudah memberi tetap bisa melanjutkan), AldilahGold1..3.
-- Idempoten.
-- =====================================================================
insert into game.config(key, value) values
  ('AldilahOpen', '0'), ('AldilahGold1', '500000'), ('AldilahGold2', '800000'), ('AldilahGold3', '2000000')
on conflict (key) do nothing;

-- aturan "satu side quest pada satu waktu" (0064)
update game.config set value = trim(both ',' from coalesce(value, '') || ',aldilah')
 where key = 'SideQuestIds' and not ('aldilah' = any (string_to_array(replace(coalesce(value, ''), ' ', ''), ',')));

create or replace function game.ald_gold(p_ke int) returns bigint
language sql stable as $$
  select greatest(0, game.cfg_num('AldilahGold' || p_ke, case p_ke when 1 then 500000 when 2 then 800000 else 2000000 end))::bigint
$$;

create or replace function game.ald_boleh(p_pid uuid) returns boolean
language plpgsql stable as $$
declare v_mulai boolean;
begin
  if p_pid is null then return false; end if;
  -- yang sudah memberi tidak pernah tertutup lagi, juga bila gerbang ditutup GM
  v_mulai := exists (select 1 from game.player_quests where player_id = p_pid and quest_id = 'aldilah');
  if not v_mulai and not game.fitur_on(p_pid, 'AldilahOpen') then return false; end if;
  if coalesce(game.pasir_era(p_pid), 'kini') <> 'kini' or game.s5_di_seberang(p_pid) then return false; end if;
  if v_mulai or game.is_gm(p_pid) then return true; end if;
  return game.mk_tamat(p_pid) and game.side_quest_active(p_pid, 'aldilah') is null;
exception when others then return false;
end $$;

-- buku yang masih bisa dibeli dan catatan Miss Nansy; mode uji memakai catatan di data quest
create or replace function game.ald_toko(p_pid uuid, p_data jsonb, p_uji boolean) returns jsonb
language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.book_id, 'name', c.name, 'price', c.price, 'desc', game.ps_book_desc(c.book_id),
      'owned', case when p_uji then coalesce(p_data -> 'buku', '[]'::jsonb) ? c.book_id
                    else exists (select 1 from game.player_books b where b.player_id = p_pid and b.book_id = c.book_id) end) order by c.sort), '[]'::jsonb)
    from game.book_catalog c where c.source = 'ps_pustaka'
$$;
create or replace function game.ald_nansy(p_pid uuid, p_data jsonb, p_uji boolean) returns boolean
language sql stable as $$
  select case when p_uji then coalesce((p_data ->> 'nansy')::boolean, false)
              else exists (select 1 from game.legend_catch where player_id = p_pid and fish_id = 'matahari_penari') end
$$;

-- Key 'aldilah' di getGameState. NULL = tidak berhak atau sudah selesai.
create or replace function game.ald_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v_step int; d jsonb; v_done timestamptz; v_uji boolean := game.is_gm(p_pid); v_siap boolean; r jsonb; v_len bigint;
begin
  if not game.ald_boleh(p_pid) then return null; end if;
  select step, data, done_at into v_step, d, v_done from game.player_quests where player_id = p_pid and quest_id = 'aldilah';
  v_step := coalesce(v_step, 0); d := coalesce(d, '{}'::jsonb);
  if v_done is not null or v_step >= 5 then return null; end if;
  v_siap := v_step in (0, 4) or game.game_day() > coalesce((d ->> 'hari')::int, -1);
  r := jsonb_build_object('step', v_step, 'siap', v_siap, 'uji', v_uji);
  if v_step < 3 and v_siap then r := r || jsonb_build_object('minta', game.ald_gold(v_step + 1)); end if;
  if not v_siap then
    v_len := greatest(1, game.ww_day_ms());
    r := r || jsonb_build_object('menit', ceil((v_len - ((game.now_ms() - game.cfg_num('WorldStartTimestamp', 0)::bigint) % v_len)) / 60000.0)::int);
  end if;
  if v_step = 4 then
    r := r || jsonb_build_object('buku', game.ald_toko(p_pid, d, v_uji), 'nansy', game.ald_nansy(p_pid, d, v_uji));
  end if;
  return r;
end $$;

-- a = ['status'] | ['bayar', ke] | ['berangkat'] | ['buku', id] | ['pancing'] | ['nansy'] | ['pulang']
--     GM saja: ['gm_hari'] (lewati tunggu) | ['gm_reset'] | ['gm_buka', '0'|'1'] | ['gm_status']
create or replace function public.api_aldilah(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare
  v_me game.players := game.me(true); v_pid uuid := v_me.player_id; v_act text := lower(coalesce(game.arg(a, 0), 'status')); v_id text := game.arg(a, 1);
  v_uji boolean := game.is_gm(v_pid); q game.player_quests; v_step int; d jsonb; v_ke int; v_gold bigint; b game.book_catalog; r jsonb := '{}'::jsonb; v_baru boolean;
begin
  if v_act like 'gm\_%' then
    if not v_uji then raise exception 'Aksi tidak dikenal.'; end if;
    if v_act = 'gm_reset' then
      delete from game.player_quests where player_id = v_pid and quest_id = 'aldilah';
    elsif v_act = 'gm_hari' then
      update game.player_quests set data = data || '{"hari": -1}'::jsonb where player_id = v_pid and quest_id = 'aldilah';
    elsif v_act = 'gm_buka' then
      if coalesce(v_id, '') not in ('0', '1') then raise exception 'Aksi tidak dikenal.'; end if;
      update game.config set value = v_id where key = 'AldilahOpen';
    elsif v_act <> 'gm_status' then
      raise exception 'Aksi tidak dikenal.';
    end if;
    return jsonb_build_object('ok', true, 'aldilah', game.ald_view(v_pid), 'buka', coalesce(game.cfg('AldilahOpen'), '0') = '1',
      'jalan', (select count(*) from game.player_quests where quest_id = 'aldilah' and done_at is null and player_id <> v_pid),
      'tamat', (select count(*) from game.player_quests where quest_id = 'aldilah' and done_at is not null and player_id <> v_pid));
  end if;

  if not game.ald_boleh(v_pid) then
    if v_act = 'status' then return jsonb_build_object('ok', true, 'aldilah', null); end if;
    raise exception 'Kursi di pojok itu kosong, Kapten.';
  end if;
  select * into q from game.player_quests where player_id = v_pid and quest_id = 'aldilah';
  v_step := coalesce(q.step, 0); d := coalesce(q.data, '{}'::jsonb);

  if v_act = 'status' then
    return jsonb_build_object('ok', true, 'aldilah', game.ald_view(v_pid));
  end if;
  if q.done_at is not null then raise exception 'Kursi di pojok itu kosong, Kapten.'; end if;

  if v_act in ('bayar', 'berangkat') then
    if game.in_transit(v_pid) or game.current_city(v_pid) is distinct from 'sowtour' then raise exception 'Ia duduk di lapau Kota Sowtour, Kapten.'; end if;
  end if;

  if v_act = 'bayar' then
    v_ke := coalesce(game.arg_int(a, 1), 0)::int;
    if v_ke < 1 or v_ke > 3 or v_ke > v_step + 1 then raise exception 'Aksi tidak dikenal.'; end if;
    if v_ke = v_step + 1 then            -- ketuk ganda / kiriman ulang (v_ke <= v_step) tidak memotong lagi
      if v_step > 0 and game.game_day() <= coalesce((d ->> 'hari')::int, -1) then raise exception 'Besok, Kapten. Waktu tak bisa ditawar.'; end if;
      v_gold := game.ald_gold(v_ke);
      if not v_uji then
        update game.players set gold = gold - v_gold where player_id = v_pid and gold >= v_gold;
        if not found then raise exception 'Gold di tanganmu kurang, Kapten.'; end if;
        perform game.log(v_pid, 'Memberi ' || game.eco_num_text(v_gold) || ' gold kepada pria di pojok Kedai Lonceng.');
      end if;
      insert into game.player_quests(player_id, quest_id, step, data) values (v_pid, 'aldilah', v_ke, jsonb_build_object('hari', game.game_day()))
      on conflict (player_id, quest_id) do update set step = excluded.step, data = game.player_quests.data || excluded.data, updated_at = now();
      r := jsonb_build_object('bayar', v_gold);
    end if;

  elsif v_act = 'berangkat' then
    if v_step not in (3, 4) then raise exception 'Aksi tidak dikenal.'; end if;
    if v_step = 3 then
      if game.game_day() <= coalesce((d ->> 'hari')::int, -1) then raise exception 'Besok, Kapten. Waktu tak bisa ditawar.'; end if;
      update game.player_quests set step = 4, updated_at = now() where player_id = v_pid and quest_id = 'aldilah';
    end if;

  elsif v_act in ('buku', 'pancing', 'nansy', 'pulang') then
    if v_step <> 4 then raise exception 'Aksi tidak dikenal.'; end if;

    if v_act = 'buku' then
      select * into b from game.book_catalog where book_id = v_id and source = 'ps_pustaka';
      if not found then raise exception 'Buku itu tidak ada di rak Pustaka Agung.'; end if;
      if v_uji then
        if coalesce(d -> 'buku', '[]'::jsonb) ? v_id then raise exception 'Kamu sudah punya buku ini.'; end if;
        update game.player_quests set data = data || jsonb_build_object('buku', coalesce(data -> 'buku', '[]'::jsonb) || to_jsonb(v_id)) where player_id = v_pid and quest_id = 'aldilah';
      else
        if exists (select 1 from game.player_books where player_id = v_pid and book_id = v_id) then raise exception 'Kamu sudah punya buku ini.'; end if;
        update game.players set gold = gold - b.price where player_id = v_pid and gold >= b.price;
        if not found then raise exception 'Emasmu kurang, Kapten. Tuan Wiradarma menimbang % gold.', game.eco_num_text(b.price); end if;
        perform game.ps_book_grant(v_pid, v_id);
        perform game.log(v_pid, 'Membeli "' || b.name || '" di Pustaka Agung IKN (' || game.eco_num_text(b.price) || ' gold, emas ditimbang).');
      end if;

    elsif v_act = 'pancing' then
      update game.player_quests set data = data || jsonb_build_object('pancing', game.now_ms()) where player_id = v_pid and quest_id = 'aldilah';

    elsif v_act = 'nansy' then
      if not game.ald_nansy(v_pid, d, v_uji) then     -- kiriman ulang aman
        -- menggulung sampai penuh butuh sedikitnya 9 detik
        if coalesce((d ->> 'pancing')::bigint, 0) = 0 or game.now_ms() - (d ->> 'pancing')::bigint < 8000 then raise exception 'Ikannya belum naik, Kapten.'; end if;
        if v_uji then
          update game.player_quests set data = data || '{"nansy": true}'::jsonb where player_id = v_pid and quest_id = 'aldilah';
        else
          perform game.pasir_ensure(v_pid);
          update game.pasir_state set riak = riak || '{"nansy_buku": true}'::jsonb, updated_at = now() where player_id = v_pid;
          v_baru := game.lg_record(v_pid, 'matahari_penari', round((0.5 + random() * 1.5)::numeric, 2));
          perform game.log(v_pid, 'Buku Pancing Legenda: Matahari Penari tercatat (' || game.lg_n(v_pid) || '/21). Miss Nansy muda menuliskannya untukmu.');
        end if;
      end if;
      r := jsonb_build_object('halaman', game.lg_n(v_pid));

    else
      update game.player_quests set step = 5, done_at = now(), updated_at = now() where player_id = v_pid and quest_id = 'aldilah';
      if not v_uji then perform game.log(v_pid, 'Seseorang menjual hari kemarin kepadaku. Anehnya, barangnya asli.'); end if;
    end if;
  else
    raise exception 'Aksi tidak dikenal.';
  end if;

  return r || jsonb_build_object('ok', true, 'aldilah', game.ald_view(v_pid), 'newGold', (select gold from game.players where player_id = v_pid));
end $$;
select game.expose('api_aldilah');

revoke all on function game.ald_gold(int), game.ald_boleh(uuid), game.ald_toko(uuid, jsonb, boolean), game.ald_nansy(uuid, jsonb, boolean), game.ald_view(uuid) from public, anon, authenticated;
