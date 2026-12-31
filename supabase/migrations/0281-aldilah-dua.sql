-- =====================================================================
-- 0281: side quest "Pria di Pojok" bagian kedua (lapau Gading Island).
--   Berhak: bagian pertama (0256) selesai, zaman kini, tidak ada side quest lain yang berjalan.
--   langkah 0 : belum memberi
--   langkah 1 : memberi Aldilah2Gold1, lalu ia MENGHILANG 2..5 hari game. Waktunya acak per pemain (bukan kelipatan hari),
--               disimpan di data.kembali (waktu dunia, ms) dan TIDAK PERNAH dikirim ke klien; klien hanya tahu sudah berapa hari ia absen
--   langkah 2 : kembali, minta Aldilah2Gold2; siap pada hari game berikutnya
--   langkah 3 : bertamu ke 40 tahun lalu (Dok Garuda & Galangan Lembah: enam Pusaka Kapal). Terbuka sampai Pulang
--   langkah 4 : selesai (done_at terisi)
--   Zaman pemain di server tetap 'kini' (alasan sama dengan 0256).
--   GM (GmUsernames): selalu mode uji, tidak memotong gold dan tidak memberi pusaka.
--   Config: Aldilah2Open (0 = hanya FiturPenguji; yang sudah memberi tetap bisa melanjutkan), Aldilah2Gold1..2,
--           Aldilah2HilangMin / Aldilah2HilangMax (hari game).
-- Idempoten.
-- =====================================================================
insert into game.config(key, value) values
  ('Aldilah2Open', '0'), ('Aldilah2Gold1', '1500000'), ('Aldilah2Gold2', '500000'), ('Aldilah2HilangMin', '2'), ('Aldilah2HilangMax', '5')
on conflict (key) do nothing;

update game.config set value = trim(both ',' from coalesce(value, '') || ',aldilah2')
 where key = 'SideQuestIds' and not ('aldilah2' = any (string_to_array(replace(coalesce(value, ''), ' ', ''), ',')));

create or replace function game.ald2_gold(p_ke int) returns bigint
language sql stable as $$
  select greatest(0, game.cfg_num('Aldilah2Gold' || p_ke, case p_ke when 1 then 1500000 else 500000 end))::bigint
$$;

-- umur dunia (ms): dasar yang sama dengan game.game_day()
create or replace function game.ald2_jam() returns bigint
language sql stable as $$ select game.now_ms() - game.cfg_num('WorldStartTimestamp', 0)::bigint $$;

create or replace function game.ald2_boleh(p_pid uuid) returns boolean
language plpgsql stable as $$
declare v_mulai boolean;
begin
  if p_pid is null then return false; end if;
  v_mulai := exists (select 1 from game.player_quests where player_id = p_pid and quest_id = 'aldilah2');
  if not v_mulai and not game.fitur_on(p_pid, 'Aldilah2Open') then return false; end if;
  if coalesce(game.pasir_era(p_pid), 'kini') <> 'kini' or game.s5_di_seberang(p_pid) or game.s7_di_hilang(p_pid) then return false; end if;
  if v_mulai or game.is_gm(p_pid) then return true; end if;
  return exists (select 1 from game.player_quests where player_id = p_pid and quest_id = 'aldilah' and done_at is not null)
     and game.side_quest_active(p_pid, 'aldilah2') is null;
exception when others then return false;
end $$;

create or replace function game.ald2_toko(p_pid uuid, p_data jsonb, p_uji boolean) returns jsonb
language sql stable as $$
  select coalesce(jsonb_agg(x || jsonb_build_object('owned',
      case when p_uji then coalesce(p_data -> 'pusaka', '[]'::jsonb) ? (x ->> 'id')
           else exists (select 1 from game.pv_pusaka u where u.player_id = p_pid and u.pusaka_id = x ->> 'id') end) order by n), '[]'::jsonb)
    from jsonb_array_elements(game.ps_pusaka_katalog()) with ordinality k(x, n) where x ? 'price'
$$;

-- Key 'aldilah2' di getGameState. NULL = tidak berhak atau sudah selesai.
create or replace function game.ald2_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v_step int; d jsonb; v_done timestamptz; v_uji boolean := game.is_gm(p_pid); v_siap boolean; r jsonb;
begin
  if not game.ald2_boleh(p_pid) then return null; end if;
  select step, data, done_at into v_step, d, v_done from game.player_quests where player_id = p_pid and quest_id = 'aldilah2';
  v_step := coalesce(v_step, 0); d := coalesce(d, '{}'::jsonb);
  if v_done is not null or v_step >= 4 then return null; end if;
  v_siap := case v_step when 1 then game.ald2_jam() >= coalesce((d ->> 'kembali')::bigint, 0)
                        when 2 then game.game_day() > coalesce((d ->> 'hari')::int, -1) else true end;
  r := jsonb_build_object('step', v_step, 'siap', v_siap, 'uji', v_uji);
  if v_step < 2 and v_siap then r := r || jsonb_build_object('minta', game.ald2_gold(v_step + 1)); end if;
  if v_step = 1 and not v_siap then r := r || jsonb_build_object('absen', greatest(0, game.game_day() - coalesce((d ->> 'hari')::int, game.game_day()))); end if;
  if v_step = 3 then r := r || jsonb_build_object('pusaka', game.ald2_toko(p_pid, d, v_uji)); end if;
  return r;
end $$;

-- a = ['status'] | ['bayar', ke] | ['berangkat'] | ['pusaka', id] | ['pulang']
--     GM saja: ['gm_hari'] | ['gm_reset'] | ['gm_buka', '0'|'1'] | ['gm_status']
create or replace function public.api_aldilah2(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare
  v_me game.players := game.me(true); v_pid uuid := v_me.player_id; v_act text := lower(coalesce(game.arg(a, 0), 'status')); v_id text := game.arg(a, 1);
  v_uji boolean := game.is_gm(v_pid); q game.player_quests; v_step int; d jsonb; v_ke int; v_gold bigint; k jsonb; r jsonb := '{}'::jsonb; v_min numeric; v_max numeric;
begin
  if v_act like 'gm\_%' then
    if not v_uji then raise exception 'Aksi tidak dikenal.'; end if;
    if v_act = 'gm_reset' then
      delete from game.player_quests where player_id = v_pid and quest_id = 'aldilah2';
    elsif v_act = 'gm_hari' then
      update game.player_quests set data = data || '{"hari": -1, "kembali": 0}'::jsonb where player_id = v_pid and quest_id = 'aldilah2';
    elsif v_act = 'gm_buka' then
      if coalesce(v_id, '') not in ('0', '1') then raise exception 'Aksi tidak dikenal.'; end if;
      update game.config set value = v_id where key = 'Aldilah2Open';
    elsif v_act <> 'gm_status' then
      raise exception 'Aksi tidak dikenal.';
    end if;
    return jsonb_build_object('ok', true, 'aldilah2', game.ald2_view(v_pid), 'buka', coalesce(game.cfg('Aldilah2Open'), '0') = '1',
      'hilang', (select count(*) from game.player_quests where quest_id = 'aldilah2' and step = 1 and player_id <> v_pid and coalesce((data ->> 'kembali')::bigint, 0) > game.ald2_jam()),
      'jalan', (select count(*) from game.player_quests where quest_id = 'aldilah2' and done_at is null and player_id <> v_pid),
      'tamat', (select count(*) from game.player_quests where quest_id = 'aldilah2' and done_at is not null and player_id <> v_pid));
  end if;

  if not game.ald2_boleh(v_pid) then
    if v_act = 'status' then return jsonb_build_object('ok', true, 'aldilah2', null); end if;
    raise exception 'Kursi di meja mahjong itu kosong, Kapten.';
  end if;
  select * into q from game.player_quests where player_id = v_pid and quest_id = 'aldilah2';
  v_step := coalesce(q.step, 0); d := coalesce(q.data, '{}'::jsonb);
  if v_act = 'status' then return jsonb_build_object('ok', true, 'aldilah2', game.ald2_view(v_pid)); end if;
  if q.done_at is not null then raise exception 'Kursi di meja mahjong itu kosong, Kapten.'; end if;

  if v_act in ('bayar', 'berangkat') and (game.in_transit(v_pid) or game.current_city(v_pid) is distinct from 'gading_island') then
    raise exception 'Ia duduk di lapau Gading Island, Kapten.';
  end if;

  if v_act = 'bayar' then
    v_ke := coalesce(game.arg_int(a, 1), 0)::int;
    if v_ke < 1 or v_ke > 2 or v_ke > v_step + 1 then raise exception 'Aksi tidak dikenal.'; end if;
    if v_ke = v_step + 1 then            -- ketuk ganda / kiriman ulang tidak memotong lagi
      if v_ke = 2 and game.ald2_jam() < coalesce((d ->> 'kembali')::bigint, 0) then raise exception 'Kursinya kosong, Kapten.'; end if;
      v_gold := game.ald2_gold(v_ke);
      if not v_uji then
        update game.players set gold = gold - v_gold where player_id = v_pid and gold >= v_gold;
        if not found then raise exception 'Gold di tanganmu kurang, Kapten.'; end if;
        perform game.log(v_pid, 'Memberi ' || game.eco_num_text(v_gold) || ' gold kepada Senyor Aldilah di Gading Island.');
      end if;
      v_min := greatest(0, game.cfg_num('Aldilah2HilangMin', 2)); v_max := greatest(v_min, game.cfg_num('Aldilah2HilangMax', 5));
      insert into game.player_quests(player_id, quest_id, step, data) values (v_pid, 'aldilah2', v_ke,
        jsonb_build_object('hari', game.game_day()) || case when v_ke = 1 then
          jsonb_build_object('kembali', game.ald2_jam() + floor((v_min + random()::numeric * (v_max - v_min)) * game.ww_day_ms())::bigint) else '{}'::jsonb end)
      on conflict (player_id, quest_id) do update set step = excluded.step, data = game.player_quests.data || excluded.data, updated_at = now();
      r := jsonb_build_object('bayar', v_gold);
    end if;

  elsif v_act = 'berangkat' then
    if v_step not in (2, 3) then raise exception 'Aksi tidak dikenal.'; end if;
    if v_step = 2 then
      if game.game_day() <= coalesce((d ->> 'hari')::int, -1) then raise exception 'Kursinya kosong, Kapten.'; end if;
      update game.player_quests set step = 3, updated_at = now() where player_id = v_pid and quest_id = 'aldilah2';
    end if;

  elsif v_act in ('pusaka', 'pulang') then
    if v_step <> 3 then raise exception 'Aksi tidak dikenal.'; end if;
    if v_act = 'pusaka' then
      select x into k from jsonb_array_elements(game.ps_pusaka_katalog()) x where x ->> 'id' = v_id and x ? 'price';
      if k is null then raise exception 'Pusaka itu tidak dijual.'; end if;
      if v_uji then
        if coalesce(d -> 'pusaka', '[]'::jsonb) ? v_id then raise exception 'Kau sudah memilikinya.'; end if;
        update game.player_quests set data = data || jsonb_build_object('pusaka', coalesce(data -> 'pusaka', '[]'::jsonb) || to_jsonb(v_id)) where player_id = v_pid and quest_id = 'aldilah2';
      else
        if exists (select 1 from game.pv_pusaka where player_id = v_pid and pusaka_id = v_id) then raise exception 'Kau sudah memilikinya.'; end if;
        v_gold := (k ->> 'price')::bigint;
        update game.players set gold = gold - v_gold where player_id = v_pid and gold >= v_gold;
        if not found then raise exception 'Emasmu kurang, Kapten. Harganya % gold.', game.eco_num_text(v_gold); end if;
        insert into game.pv_pusaka(player_id, pusaka_id) values (v_pid, v_id);
        perform game.log(v_pid, 'Membeli Pusaka ' || (k ->> 'name') || ' (' || game.eco_num_text(v_gold) || ' gold, emas ditimbang).');
      end if;
    else
      update game.player_quests set step = 4, done_at = now(), updated_at = now() where player_id = v_pid and quest_id = 'aldilah2';
      if not v_uji then perform game.log(v_pid, 'Ia menjual hari kemarin dua kali. Yang kedua, ia ikut membelinya.'); end if;
    end if;
  else
    raise exception 'Aksi tidak dikenal.';
  end if;
  return r || jsonb_build_object('ok', true, 'aldilah2', game.ald2_view(v_pid), 'newGold', (select gold from game.players where player_id = v_pid));
end $$;
select game.expose('api_aldilah2');

revoke all on function game.ald2_gold(int), game.ald2_jam(), game.ald2_boleh(uuid), game.ald2_toko(uuid, jsonb, boolean), game.ald2_view(uuid) from public, anon, authenticated;
