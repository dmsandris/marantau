-- =====================================================================
-- 0118 · Side quest veteran (sv1, sv2, sv3) — fondasi + tabel langkah
--
--   Penyimpanan: game.player_quests quest_id = 'sv1' | 'sv2' | 'sv3', step = langkah yang sudah selesai.
--   Gerbang: Sv1Open / Sv2Open / Sv3Open (FiturPenguji) ATAU mode uji GM (s5_state.data.svuji),
--     prasyarat quest 'mahkota2' tamat, tidak ada side quest lain yang berjalan, dan Saga 5 TIDAK aktif
--     (baris 's5' ada dan belum tamat = progres sv beku, tombol disembunyikan, api_sv menolak).
--   Klien menerima key 'sv' di getGameState HANYA bila pemain berhak.
--   Mini game lama (Mata Syahbandar, Tari Genderang) dinilai klien ('ok'); jenis baru dinilai server lewat
--     mg_session (0119): langkah baru maju bila data 'mg<n>' terisi.
--   Hadiah bahan: sv_grant menegakkan batas simpan WarlordDropMax (12); kelebihan dititipkan Syahbandar
--     (game.sv_titip) dan diserahkan otomatis saat stok di bawah batas (sv_titip_cairkan).
-- Aman diulang.
-- =====================================================================

insert into game.config(key, value) values
  ('Sv1Open', '0'), ('Sv2Open', '0'), ('Sv3Open', '0'),
  ('SvGoldQ1', '100000'), ('SvGoldQ2', '100000'), ('SvGoldQ3', '150000')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- Titipan Syahbandar
-- ---------------------------------------------------------------------
create table if not exists game.sv_titip (
  player_id uuid not null references game.players(player_id) on delete cascade on update cascade,
  item      text not null,
  jumlah    int  not null check (jumlah > 0),
  updated_at timestamptz not null default now(),
  primary key (player_id, item)
);
alter table game.sv_titip enable row level security;

create or replace function game.sv_batas() returns int
language sql stable as $$ select greatest(1, game.cfg_num('WarlordDropMax', 12))::int $$;

create or replace function game.sv_nama(p_item text) returns text
language sql immutable as $$ select case p_item when 'qi_mk_rantai' then 'Rantai Biru' when 'qi_mk_gigi' then 'Gigi Jaring' else p_item end $$;

-- Beri n bahan: sebanyak yang muat sampai batas, sisanya dititipkan. Hanya dua bahan Warlord yang diizinkan.
create or replace function game.sv_grant(p_pid uuid, p_item text, p_n int) returns jsonb
language plpgsql as $$
declare v_stok int; v_ruang int; v_beri int; v_titip int;
begin
  if p_item not in ('qi_mk_rantai', 'qi_mk_gigi') then raise exception 'Bahan tidak dikenal.'; end if;
  if p_n is null or p_n <= 0 then return jsonb_build_object('item', p_item, 'beri', 0, 'titip', 0); end if;
  v_stok := game.item_qty(p_pid, p_item);
  v_ruang := greatest(0, game.sv_batas() - v_stok);
  v_beri := least(p_n, v_ruang); v_titip := p_n - v_beri;
  if v_beri > 0 then perform game.item_adjust(p_pid, p_item, v_beri); end if;
  if v_titip > 0 then
    insert into game.sv_titip(player_id, item, jumlah) values (p_pid, p_item, v_titip)
    on conflict (player_id, item) do update set jumlah = game.sv_titip.jumlah + excluded.jumlah, updated_at = now();
    perform game.log(p_pid, 'Titipan Syahbandar: ' || v_titip || ' ' || game.sv_nama(p_item) || ' disimpan untukmu sampai palkamu punya ruang.');
  end if;
  if v_beri > 0 then perform game.log(p_pid, 'Hadiah kisah lama: ' || v_beri || ' ' || game.sv_nama(p_item) || ' masuk palka.'); end if;
  return jsonb_build_object('item', p_item, 'beri', v_beri, 'titip', v_titip);
end $$;
revoke all on function game.sv_grant(uuid, text, int) from public, anon, authenticated;

-- Serahkan titipan selama stok < batas. Tidak pernah melewati batas; tiap bahan dihitung sendiri.
create or replace function game.sv_titip_cairkan(p_pid uuid) returns int
language plpgsql as $$
declare r record; v_ruang int; v_beri int; v_tot int := 0;
begin
  for r in select item, jumlah from game.sv_titip where player_id = p_pid order by item for update loop
    v_ruang := greatest(0, game.sv_batas() - game.item_qty(p_pid, r.item));
    v_beri := least(r.jumlah, v_ruang);
    if v_beri <= 0 then continue; end if;
    perform game.item_adjust(p_pid, r.item, v_beri);
    if v_beri >= r.jumlah then delete from game.sv_titip where player_id = p_pid and item = r.item;
    else update game.sv_titip set jumlah = jumlah - v_beri, updated_at = now() where player_id = p_pid and item = r.item; end if;
    perform game.log(p_pid, 'Titipan Syahbandar diserahkan: ' || v_beri || ' ' || game.sv_nama(r.item) || '.');
    v_tot := v_tot + v_beri;
  end loop;
  return v_tot;
end $$;
revoke all on function game.sv_titip_cairkan(uuid) from public, anon, authenticated;

create or replace function game.sv_titip_view(p_pid uuid) returns jsonb
language sql stable as $$
  select coalesce(jsonb_object_agg(item, jumlah), '{}'::jsonb) from game.sv_titip where player_id = p_pid
$$;

-- ---------------------------------------------------------------------
-- Tabel langkah. Indeks 0 = langkah 1.
--   c kota · p tempat (tavern/market/ship/tasks/library/bank) · t 'malam'|'siang'
--   g mini game klien · pilih daftar pilihan · rw hadiah {rantai, gigi, gold (kunci config), gelar}
-- ---------------------------------------------------------------------
create or replace function game.sv_steps(p_q int) returns jsonb
language sql immutable as $$
  select case p_q
    when 1 then '[
      {"n":1, "c":"skitraw",   "p":"ship",    "t":"malam", "b":"hampiri"},
      {"n":2, "c":"skitraw",   "p":"ship",    "b":"sekoci",    "g":"uji_sabun"},
      {"n":3, "c":"joungjava", "p":"bank",    "b":"lambang"},
      {"n":4, "c":"joungjava", "p":"tasks",   "b":"arsip",     "g":"syahbandar"},
      {"n":5, "c":"joungjava", "p":"library", "b":"peti",      "g":"tunjuk_kontradiksi"},
      {"n":6, "c":"skitraw",   "p":"tavern",  "b":"badai",     "g":"wawancara"},
      {"n":7, "c":"skitraw",   "p":"ship",    "b":"bukti",     "g":"papan_bukti"},
      {"n":8, "c":"skitraw",   "p":"ship",    "t":"malam", "b":"malam", "pilih":["cerita","diam"],
        "rw":{"rantai":4, "gold":"SvGoldQ1", "gelar":"Saksi Kapal Putih"}}
    ]'::jsonb
    when 2 then '[
      {"n":1, "c":"toogood",   "p":"library", "t":"malam", "b":"kunci"},
      {"n":2, "c":"toogood",   "p":"library", "b":"kenangan",  "g":"selinap_lorong"},
      {"n":3, "c":"toogood",   "p":"tavern",  "t":"siang", "b":"lorong"},
      {"n":4, "c":"toogood",   "p":"library", "t":"malam", "b":"turun", "g":"selinap_lorong"},
      {"n":5, "c":"toogood",   "p":"library", "t":"malam", "b":"gudang", "pilih":["lebur","simpan"], "rw":{"gigi":4}},
      {"n":6, "c":"toogood",   "p":"tasks",   "b":"zafachmie"},
      {"n":7, "c":"toogood",   "p":"library", "b":"pulang", "rw":{"gold":"SvGoldQ2", "gelar":"Pembuka Pintu Terakhir"}}
    ]'::jsonb
    when 3 then '[
      {"n":1,  "c":"paradiso",     "p":"tavern",  "t":"malam", "b":"lingkaran"},
      {"n":2,  "c":"paradiso",     "p":"tavern",  "b":"api",     "g":"genderang"},
      {"n":3,  "c":"sunda_empire", "p":"tavern",  "b":"hormat",  "g":"genderang"},
      {"n":4,  "c":"joungjava",    "p":"tavern",  "b":"panen",   "g":"genderang"},
      {"n":5,  "c":"bjorneo",      "p":"tavern",  "b":"napas",   "g":"genderang"},
      {"n":6,  "c":"skitraw",      "p":"tavern",  "b":"dapur",   "g":"genderang"},
      {"n":7,  "c":"ikn",          "p":"tavern",  "b":"puing",   "g":"genderang"},
      {"n":8,  "c":"toogood",      "p":"tavern",  "t":"malam", "b":"lukis", "g":"genderang"},
      {"n":9,  "c":"marie_regal",  "p":"library", "t":"malam", "b":"arsip", "g":"genderang"},
      {"n":10, "c":"toogood",      "p":"tasks",   "t":"malam", "b":"sunyi", "g":"genderang"},
      {"n":11, "c":"paradiso",     "p":"tasks",   "t":"malam", "b":"delapan", "g":"genderang",
        "rw":{"rantai":3, "gigi":3, "gold":"SvGoldQ3", "gelar":"Penari Kedelapan"}}
    ]'::jsonb
    else '[]'::jsonb end
$$;
create or replace function game.sv_ada(p_q int) returns int language sql immutable as $$ select jsonb_array_length(game.sv_steps(p_q)) $$;

-- Jenis mini game yang dinilai server (mg_session, migrasi 0119); selain itu dinilai klien ('ok')
create or replace function game.sv_mgkind(p_g text) returns text
language sql immutable as $$
  select case p_g when 'uji_sabun' then 'sabun' when 'tunjuk_kontradiksi' then 'kontra' when 'wawancara' then 'wawancara'
                  when 'papan_bukti' then 'bukti' when 'selinap_lorong' then 'lorong' end
$$;

-- ---------------------------------------------------------------------
-- Status quest
-- ---------------------------------------------------------------------
create or replace function game.sv_step(p_pid uuid, p_q int) returns int
language sql stable as $$ select coalesce((select step from game.player_quests where player_id = p_pid and quest_id = 'sv' || p_q), 0) $$;
create or replace function game.sv_mulai(p_pid uuid, p_q int) returns boolean
language sql stable as $$ select exists (select 1 from game.player_quests where player_id = p_pid and quest_id = 'sv' || p_q) $$;
create or replace function game.sv_tamat(p_pid uuid, p_q int) returns boolean
language sql stable as $$ select exists (select 1 from game.player_quests where player_id = p_pid and quest_id = 'sv' || p_q and done_at is not null) $$;

-- Saga 5 aktif = baris 's5' ada dan belum tamat
create or replace function game.s5_aktif(p_pid uuid) returns boolean
language sql stable as $$ select exists (select 1 from game.player_quests where player_id = p_pid and quest_id = 's5' and done_at is null) $$;

create or replace function game.sv_uji(p_pid uuid) returns boolean
language sql stable as $$
  select coalesce((select (data ->> 'svuji')::boolean from game.s5_state where player_id = p_pid), false) and game.is_gm(p_pid)
$$;

-- Gerbang satu quest: dibuka + prasyarat. Tidak memeriksa "side quest lain" atau S5.
create or replace function game.sv_buka(p_pid uuid, p_q int) returns boolean
language plpgsql stable as $$
begin
  if p_pid is null or p_q not in (1, 2, 3) then return false; end if;
  if not (game.fitur_on(p_pid, 'Sv' || p_q || 'Open') or game.sv_uji(p_pid)) then return false; end if;
  if game.sv_mulai(p_pid, p_q) or game.sv_uji(p_pid) then return true; end if;
  return exists (select 1 from game.player_quests where player_id = p_pid and quest_id = 'mahkota2' and done_at is not null)
     and coalesce(game.pasir_era(p_pid), 'kini') = 'kini';
exception when others then return false;
end $$;

-- Quest yang sedang berjalan (mulai, belum tamat); null bila tidak ada
create or replace function game.sv_berjalan(p_pid uuid) returns int
language sql stable as $$
  select (substr(quest_id, 3))::int from game.player_quests
   where player_id = p_pid and quest_id in ('sv1', 'sv2', 'sv3') and done_at is null order by started_at limit 1
$$;

-- Quest yang bisa dikerjakan sekarang: tidak beku (S5), dunia Mare, dan tidak ada quest lain berjalan
create or replace function game.sv_aktif(p_pid uuid) returns int
language plpgsql stable as $$
declare v_run int; q int;
begin
  if p_pid is null or game.s5_aktif(p_pid) or game.s5_dunia(p_pid) <> 'mare' then return null; end if;
  v_run := game.sv_berjalan(p_pid);
  if v_run is not null then return case when game.sv_buka(p_pid, v_run) then v_run end; end if;
  -- belum ada yang berjalan: yang pertama terbuka dan belum tamat
  for q in 1..3 loop
    if not game.sv_tamat(p_pid, q) and game.sv_buka(p_pid, q) then return q; end if;
  end loop;
  return null;
exception when others then return null;
end $$;

create or replace function game.sv_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare q int; v int; d jsonb; dt jsonb;
begin
  q := game.sv_aktif(p_pid);
  if q is null then return null; end if;
  v := game.sv_step(p_pid, q);
  select data into dt from game.player_quests where player_id = p_pid and quest_id = 'sv' || q;
  return jsonb_build_object('q', q, 'step', v, 'ada', game.sv_ada(q), 'd', game.sv_steps(q) -> v,
    'data', coalesce(dt, '{}'::jsonb), 'titip', game.sv_titip_view(p_pid));
exception when others then return null;
end $$;

-- ---------------------------------------------------------------------
-- Aksi pemain
--   status
--   maju  , n, 'ok'       selesaikan langkah aktif n (mini game dinilai klien)
--   pilih , n, pilihan    langkah berpilihan
-- ---------------------------------------------------------------------
create or replace function game.sv_act(p_pid uuid, a jsonb) returns jsonb
language plpgsql as $$
declare
  v_act text := lower(coalesce(game.arg(a, 0), 'status'));
  v_want int := game.arg_int(a, 1);
  v_res text := lower(btrim(coalesce(game.arg(a, 2), '')));
  q int; v_step int; v_data jsonb; d jsonb; rw jsonb; v_gold bigint := 0; v_rantai jsonb; v_gigi jsonb; v_tamat boolean;
begin
  if v_act = 'status' then return jsonb_build_object('sv', game.sv_view(p_pid)); end if;
  if v_act not in ('maju', 'pilih') then raise exception 'Aksi tidak dikenal.'; end if;
  q := game.sv_aktif(p_pid);
  if q is null then raise exception 'Belum ada yang menunggu, Kapten.'; end if;
  if game.in_transit(p_pid) then raise exception 'Merapat dulu di pelabuhan, Kapten.'; end if;

  insert into game.player_quests(player_id, quest_id, step, data) values (p_pid, 'sv' || q, 0, '{}'::jsonb)
  on conflict (player_id, quest_id) do nothing;
  select step, data into v_step, v_data from game.player_quests where player_id = p_pid and quest_id = 'sv' || q for update;
  v_data := coalesce(v_data, '{}'::jsonb);
  if v_step >= game.sv_ada(q) then raise exception 'Kisah ini sudah selesai, Kapten.'; end if;

  d := game.sv_steps(q) -> v_step;
  if v_want is null or v_want <> (d ->> 'n')::int then raise exception 'Ceritanya sudah bergeser, Kapten.'; end if;
  if game.current_city(p_pid) is distinct from (d ->> 'c') then raise exception 'Tidak ada yang perlu dibicarakan di sini, Kapten.'; end if;
  if d ->> 't' = 'malam' and not game.s5_malam() then raise exception 'Datanglah lagi saat lampu dinyalakan, Kapten.'; end if;
  if d ->> 't' = 'siang' and game.s5_malam() then raise exception 'Datanglah lagi saat matahari tinggi, Kapten.'; end if;

  if d ? 'pilih' then
    if v_act <> 'pilih' then raise exception 'Keputusannya ada di tanganmu, Kapten.'; end if;
    if not (d -> 'pilih' @> to_jsonb(v_res)) then raise exception 'Pilihan tidak dikenali.'; end if;
    v_data := v_data || jsonb_build_object(case q when 1 then 'pemilik' else 'jaring' end, v_res);
  elsif v_act = 'pilih' then
    raise exception 'Tidak ada yang harus dipilih di sini, Kapten.';
  elsif game.sv_mgkind(d ->> 'g') is not null then
    if not (v_data ? ('mg' || (d ->> 'n'))) then raise exception 'Belum berhasil, Kapten. Coba lagi.'; end if;
  elsif d ? 'g' and v_res <> 'ok' then
    raise exception 'Belum berhasil, Kapten. Coba lagi.';
  end if;

  v_tamat := (v_step + 1) >= game.sv_ada(q);
  rw := d -> 'rw';
  if rw is not null and not coalesce((v_data ->> 'rw')::boolean, false) then
    if (rw ->> 'rantai') is not null then v_rantai := game.sv_grant(p_pid, 'qi_mk_rantai', (rw ->> 'rantai')::int); end if;
    if (rw ->> 'gigi') is not null then v_gigi := game.sv_grant(p_pid, 'qi_mk_gigi', (rw ->> 'gigi')::int); end if;
    if (rw ->> 'gold') is not null then
      v_gold := greatest(0, game.cfg_num(rw ->> 'gold', 0))::bigint;
      if v_gold > 0 then
        update game.players set gold = gold + v_gold where player_id = p_pid;
        perform game.log(p_pid, 'Hadiah kisah lama: +' || v_gold || ' gold.');
      end if;
    end if;
    if (rw ->> 'gelar') is not null then v_data := v_data || jsonb_build_object('gelar', rw ->> 'gelar'); end if;
    v_data := v_data || jsonb_build_object('rw', true);
  end if;

  update game.player_quests set step = v_step + 1, updated_at = now(),
    data = v_data || jsonb_build_object('s' || (d ->> 'n'), game.now_ms()),
    done_at = case when v_tamat then now() else done_at end
   where player_id = p_pid and quest_id = 'sv' || q;
  if v_tamat then perform game.log(p_pid, 'Kisah lama selesai: ' || coalesce(rw ->> 'gelar', 'sv' || q) || '.'); end if;

  return jsonb_build_object('sv', game.sv_view(p_pid), 'maju', true, 'q', q, 'tamat', v_tamat, 'gold', v_gold,
    'bahan', jsonb_build_array(v_rantai, v_gigi), 'gelar', rw ->> 'gelar',
    'newGold', (select gold from game.players where player_id = p_pid));
end $$;
revoke all on function game.sv_act(uuid, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Alat uji GM
--   gm_uji, '1'|'0'          mode uji untuk akun GM ini (membuka ketiganya tanpa FiturPenguji)
--   gm_langkah, q, n         quest q (1..3) langkah aktif = n (1..ada+1)
--   gm_status
-- ---------------------------------------------------------------------
create or replace function game.sv_gm_status(p_pid uuid) returns jsonb
language sql stable as $$
  select jsonb_build_object('uji', game.sv_uji(p_pid), 's5Aktif', game.s5_aktif(p_pid), 'aktif', game.sv_aktif(p_pid),
    'q1', game.sv_step(p_pid, 1), 'q2', game.sv_step(p_pid, 2), 'q3', game.sv_step(p_pid, 3),
    'titip', game.sv_titip_view(p_pid), 'batas', game.sv_batas())
$$;

create or replace function game.sv_gm_act(p_pid uuid, a jsonb) returns jsonb
language plpgsql as $$
declare v_act text := lower(coalesce(game.arg(a, 0), '')); v_q int := nullif(game.arg(a, 1), '')::int; v_n int := nullif(game.arg(a, 2), '')::int;
begin
  if not game.is_gm(p_pid) then raise exception 'Aksi tidak dikenal.'; end if;
  perform game.s5_row(p_pid);
  if v_act = 'gm_uji' then
    update game.s5_state set data = data || jsonb_build_object('svuji', lower(coalesce(game.arg(a, 1), '')) in ('1', 'true', 'on')), updated_at = now() where player_id = p_pid;
  elsif v_act = 'gm_langkah' then
    if v_q is null or v_q not between 1 and 3 then raise exception 'Quest 1 sampai 3.'; end if;
    if v_n is null or v_n < 1 or v_n > game.sv_ada(v_q) + 1 then raise exception 'Langkah 1 sampai %.', game.sv_ada(v_q) + 1; end if;
    insert into game.player_quests(player_id, quest_id, step, data, done_at) values (p_pid, 'sv' || v_q, v_n - 1, '{}'::jsonb, null)
    on conflict (player_id, quest_id) do update set step = v_n - 1, updated_at = now(), done_at = null, data = '{}'::jsonb;
    perform game.log(p_pid, '[GM] Uji kisah lama ' || v_q || ': lompat ke langkah ' || v_n || '.');
  elsif v_act <> 'gm_status' then
    raise exception 'Aksi tidak dikenal.';
  end if;
  return jsonb_build_object('ok', true, 'gm', game.sv_gm_status(p_pid), 'sv', game.sv_view(p_pid));
end $$;

create or replace function public.api_sv(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), 'status'));
begin
  if v_pid is null then raise exception 'Aksi tidak dikenal.'; end if;
  if v_act like 'gm\_%' then return game.sv_gm_act(v_pid, a); end if;
  return game.sv_act(v_pid, a);
end $$;
select game.expose('api_sv');

-- Alat SQL GM (pola admin_s5)
create or replace function game.admin_sv(p_username text, p_q int, p_langkah int) returns jsonb
language plpgsql as $$
declare v_pid uuid;
begin
  select player_id into v_pid from game.players where lower(username) = lower(p_username);
  if v_pid is null then raise exception 'Pemain tidak ditemukan.'; end if;
  if p_q not between 1 and 3 or p_langkah < 1 or p_langkah > game.sv_ada(p_q) + 1 then raise exception 'Quest 1-3, langkah 1 sampai ada+1.'; end if;
  insert into game.player_quests(player_id, quest_id, step, data) values (v_pid, 'sv' || p_q, p_langkah - 1, '{}'::jsonb)
  on conflict (player_id, quest_id) do update set step = p_langkah - 1, updated_at = now(), done_at = null;
  return game.sv_view(v_pid);
end $$;
revoke all on function game.admin_sv(text, int, int) from public, anon, authenticated;
