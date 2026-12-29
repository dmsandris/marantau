-- =====================================================================
-- 0268 · Saga 7 Tahap B, fondasi: tiga pulau di dunia tersendiri. Tertutup di belakang S7bOpen; belum ada langkah cerita baru.
--
--   Dunia ketiga: s5_state.dunia = 'hilang'. Selama di sana s5_di_seberang() benar, jadi seluruh pagar Mare yang sudah ada langsung berlaku
--     (daftar izin endpoint, presence tersamar, tugas harian, pasar, pencegatan). Klien menerima dunia 'seberang' ditambah s7.hilang = true.
--   Kota s5_h1..h3: tipe 'S5*', tidak pernah ikut cities_json, tidak punya pasar. Kapal pulih sendiri dan tidak aus.
--   Masuk dan keluar hanya lewat s7_pindah / s7_pulangkan; kota asal di Mare dicatat. Jatah titian Asgard tidak tersentuh.
--   Runtunan Pesanan Harian beku selama di sana. Kapal tampil memakai rupa airship; data kapal dan rupa pemain tidak diubah.
--   Sapaan penghuni dicatat di player_quests 's7w' (data.kenal). Babak ucapan dihitung dari langkah.
--   GM: gm_gerbang_b, gm_pulau, gm_babak, gm_pulang (pintu darurat, juga untuk kapten lain).
--   Pembungkus (akhiran _s7b): s5_view, s5_buka, s5_rpc_izin, voy_roll_encounter, voy_decay_for_voyage, voy_roll_voyage_event, ship_visual, hr_streak_tick, hr_streak_json, s7_view, s7_gm_status, s7_di_tempat, api_s7. Aman diulang.
-- =====================================================================
insert into game.config(key, value) values ('S7bOpen', '0') on conflict (key) do nothing;

alter table game.s5_state drop constraint if exists s5_state_dunia_chk;
alter table game.s5_state add constraint s5_state_dunia_chk check (dunia in ('mare', 'seberang', 'hilang'));

insert into game.cities(city_id, name, type, repair_cost_rate, image_url, map_x, map_y, sort, hidden) values
  ('s5_h1', 'Atlantis',        'S5Atlantis',   1.0, '', 2115, 2080, 110, true),
  ('s5_h2', 'Zunglaland',      'S5Zunglaland', 1.0, '', 2179, 2021, 111, true),
  ('s5_h3', 'Elephant Valley', 'S5Gajah',      1.0, '', 2188, 2050, 112, true)
on conflict (city_id) do update set name = excluded.name, type = excluded.type, repair_cost_rate = excluded.repair_cost_rate,
  map_x = excluded.map_x, map_y = excluded.map_y, sort = excluded.sort, hidden = true;
delete from game.market where city_id like 's5\_h%';

create or replace function game.s5_di_seberang(p_pid uuid) returns boolean
language sql stable as $$
  select p_pid is not null and exists (select 1 from game.s5_state where player_id = p_pid and dunia in ('seberang', 'hilang'))
$$;
create or replace function game.s7_di_hilang(p_pid uuid) returns boolean
language sql stable as $$
  select p_pid is not null and exists (select 1 from game.s5_state where player_id = p_pid and dunia = 'hilang')
$$;
create or replace function game.s7_kota(p_city text) returns boolean
language sql immutable as $$ select coalesce(p_city, '') like 's5\_h%' $$;

do $$
declare k record;
begin
  for k in select * from (values
      ('game.s5_view', 'uuid'), ('game.s5_buka', 'uuid'), ('game.s5_rpc_izin', 'text'), ('game.voy_roll_encounter', 'uuid, text'), ('game.voy_decay_for_voyage', 'uuid'), ('game.voy_roll_voyage_event', ''), ('game.ship_visual', 'uuid'),
      ('game.hr_streak_tick', 'uuid, date'), ('game.hr_streak_json', 'uuid'), ('game.s7_view', 'uuid'), ('game.s7_gm_status', 'uuid'), ('game.s7_di_tempat', 'uuid, jsonb'), ('public.api_s7', 'jsonb')) v(f, arg) loop
    if position('_s7b(' in pg_get_functiondef(to_regprocedure(k.f || '(' || k.arg || ')'))) > 0 then continue; end if;   -- berkas ini diulang sendirian: sudah terbungkus
    execute format('drop function if exists game.%I(%s)', split_part(k.f, '.', 2) || '_s7b', k.arg);
    execute format('alter function %s(%s) rename to %I', k.f, k.arg, split_part(k.f, '.', 2) || '_s7b');
    if k.f like 'public.%' then execute format('alter function public.%I(%s) set schema game', split_part(k.f, '.', 2) || '_s7b', k.arg); end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 1. Masuk dan keluar
-- ---------------------------------------------------------------------
create or replace function game.s7_taruh(p_pid uuid, p_dunia text, p_kota text, p_set jsonb, p_hapus text[]) returns void
language plpgsql as $$
begin
  perform game.s5_row(p_pid);
  update game.s5_state set dunia = p_dunia, data = (data - (p_hapus || array['cegat'])) || coalesce(p_set, '{}'::jsonb), updated_at = now() where player_id = p_pid;
  update game.player_location set city_id = p_kota, destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = p_pid;
  begin perform game.mp_touch(p_pid); exception when others then null; end;
end $$;

-- Ke salah satu dari tiga pulau. Dari luar: kota asal di Mare dan hari masuk dicatat dulu.
create or replace function game.s7_pindah(p_pid uuid, p_kota text) returns void
language plpgsql as $$
declare v_asal text; v_set jsonb := '{}'::jsonb;
begin
  if not game.s7_kota(p_kota) or not exists (select 1 from game.cities where city_id = p_kota) then raise exception 'Pulau itu tidak dikenal.'; end if;
  if not game.s7_di_hilang(p_pid) then
    v_asal := game.current_city(p_pid);
    v_set := jsonb_build_object('s7asal', case when game.s5_city(v_asal) then 'rantai_lama' else v_asal end, 's7masuk', game.hr_today()::text);
  end if;
  perform game.s7_taruh(p_pid, 'hilang', p_kota, v_set, case when v_set = '{}'::jsonb then array[]::text[] else array['s7keluar'] end);
end $$;

-- Pulang ke Mare. p_kota kosong = kota sebelum berangkat. Tidak berakibat apa-apa bila kapten tidak sedang di sana.
create or replace function game.s7_pulangkan(p_pid uuid, p_kota text default null) returns boolean
language plpgsql as $$
declare v text := coalesce(p_kota, game.s5_sdata(p_pid) ->> 's7asal');
begin
  if not game.s7_di_hilang(p_pid) then return false; end if;
  if v is null or game.s5_city(v) or not exists (select 1 from game.cities where city_id = v) then v := 'rantai_lama'; end if;
  perform game.s7_taruh(p_pid, 'mare', v, jsonb_build_object('s7keluar', game.hr_today()::text), array[]::text[]);
  perform game.log(p_pid, 'Kabut terbuka, dan di bawahnya laut yang kaukenal.');
  return true;
end $$;

-- Pulau yang bisa dituju, mengikuti cerita
create or replace function game.s7_buka(p_pid uuid) returns text[]
language plpgsql stable as $$
declare s int := game.s7_step(p_pid); v text[];
begin
  v := case when s < 38 then array['s5_h1'] when s < 50 then array['s5_h2'] when s < 64 then array['s5_h3'] when s < 66 then array['s5_h2', 's5_h3'] else array['s5_h1', 's5_h2', 's5_h3'] end;
  if game.is_gm(p_pid) and game.s5_sdata(p_pid) ? 's7gm' then v := array['s5_h1', 's5_h2', 's5_h3']; end if;   -- masuk lewat panel GM: semua pulau terbuka
  return v;
end $$;
create or replace function game.s5_buka(p_pid uuid) returns text[]
language plpgsql stable as $$
begin
  if game.s7_di_hilang(p_pid) then return game.s7_buka(p_pid); end if;
  return game.s5_buka_s7b(p_pid);
end $$;

create or replace function game.s5_rpc_izin(p_fn text) returns boolean
language sql immutable as $$ select game.s5_rpc_izin_s7b(p_fn) or lower(coalesce(p_fn, '')) = 'api_s7' $$;

-- ---------------------------------------------------------------------
-- 2. Kapal: tidak dicegat sembarangan, tidak aus, pulih saat merapat, tampil sebagai airship
-- ---------------------------------------------------------------------
create or replace function game.voy_roll_encounter(p_pid uuid, p_dest text) returns jsonb
language plpgsql as $$
begin
  if game.s7_di_hilang(p_pid) or game.s7_kota(p_dest) then return null; end if;
  return game.voy_roll_encounter_s7b(p_pid, p_dest);   -- di dalamnya tetap voy_roll_encounter_bay (dibaca 0202) dan voy_roll_encounter_s7a( (dibaca 0267)
end $$;
-- merapat di salah satu dari tiga pulau: kondisi kapal kembali penuh
create or replace function game.s7_rapat_tg() returns trigger
language plpgsql as $$
begin
  begin
    if game.s7_kota(new.city_id) and coalesce(new.destination_city_id, '') = '' and coalesce(old.destination_city_id, '') <> '' then
      update game.ships set condition = game.voy_max_cond(new.player_id) where player_id = new.player_id; end if;
  exception when others then null; end;
  return new;
end $$;
drop trigger if exists s7_rapat on game.player_location;
create trigger s7_rapat after update on game.player_location for each row execute function game.s7_rapat_tg();
create or replace function game.voy_decay_for_voyage(p_pid uuid) returns numeric
language plpgsql stable as $$ begin if game.s7_di_hilang(p_pid) then return 0; end if; return game.voy_decay_for_voyage_s7b(p_pid); end $$;
-- kejadian acak di jalan (kru memancing, badai kecil) milik laut Mare
create or replace function game.voy_roll_voyage_event() returns jsonb
language plpgsql volatile as $$
begin
  if game.s7_di_hilang(game.uid()) then return jsonb_build_object('type', 'calm', 'message', 'Angin di atas sana tenang sepanjang jalan.', 'goldDelta', 0); end if;
  return game.voy_roll_voyage_event_s7b();
end $$;
create or replace function game.ship_visual(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare j jsonb := game.ship_visual_s7b(p_pid);
begin
  if j is null or not game.s7_di_hilang(p_pid) then return j; end if;
  return j || jsonb_build_object('legend', null, 'kd', jsonb_build_object('bentuk', 'bentuk_airship'), 'kdAsli', j -> 'kd');
end $$;

-- pemain lain hanya melihatnya sedang berlayar jauh: nama pulaunya rahasia cerita (berbeda dari Asgard, lihat 0182)
create or replace function game.s7_presence_tg() returns trigger
language plpgsql as $$
begin
  begin if game.s7_di_hilang(new.player_id) then new.c := ''; new.sea := true; new.dest := ''; end if; exception when others then null; end;
  return new;
end $$;
drop trigger if exists s7_presence on game.mp_presence;
create trigger s7_presence before insert or update on game.mp_presence for each row execute function game.s7_presence_tg();

-- ---------------------------------------------------------------------
-- 3. Runtunan Pesanan Harian beku: hari di antara masuk dan keluar tidak dihitung bolong
-- ---------------------------------------------------------------------
create or replace function game.s7_beku(p_pid uuid, p_last date, p_day date) returns date
language plpgsql stable as $$
declare d jsonb := game.s5_sdata(p_pid); v_m date; v_k date;
begin
  if p_last is null or not (d ? 's7masuk') then return p_last; end if;
  v_m := (d ->> 's7masuk')::date; v_k := least(p_day, coalesce((d ->> 's7keluar')::date, p_day));
  if p_last < v_m - 1 or v_k <= p_last then return p_last; end if;   -- runtunannya sudah putus sebelum berangkat, atau tidak ada yang perlu dibekukan
  return greatest(p_last, v_k - 1);
exception when others then return p_last;
end $$;
create or replace function game.hr_streak_tick(p_pid uuid, p_day date) returns jsonb
language plpgsql as $$
begin
  update game.hr_streak set last_day = game.s7_beku(p_pid, last_day, p_day) where player_id = p_pid and last_day < p_day - 1 and game.s7_beku(p_pid, last_day, p_day) > last_day;
  return game.hr_streak_tick_s7b(p_pid, p_day);
end $$;
create or replace function game.hr_streak_json(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare r jsonb := game.hr_streak_json_s7b(p_pid); s game.hr_streak; d date := game.hr_today();
begin
  select * into s from game.hr_streak where player_id = p_pid;
  if not found or s.last_day is null or game.s7_beku(p_pid, s.last_day, d) = s.last_day then return r; end if;
  return r || jsonb_build_object('cur', s.cur, 'alive', true, 'filled', s.cur % 7, 'pending', false, 'beku', true);
end $$;

-- ---------------------------------------------------------------------
-- 4. Penghuni
-- ---------------------------------------------------------------------
create or replace function game.s7_warga() returns jsonb
language sql immutable as $$ select '{
  "s5_h1":["jaeho","vane","thorne","crisp","crumb","quill","bram","bertram","wick","barrow","halfpenny","copperpot","bunda","sari","nan","lull","tilly","starling","tock","plume","hale","brine","pip","wat","soot"],
  "s5_h2":["gleam","tobin","merrily","tally","hap","hop","hup","fibb","loft","puff","goliath","hum","cinders","whitlock","dorothea","dot","broom"],
  "s5_h3":["mande","ranti","upik","ambu","pahit","damar","santan","raksa","tinggi","kunci","buyung","karcis","kapas","gending","cata","sumur","dara","timba","tali","diam"]
}'::jsonb $$;
-- babak ucapan 1-3 per pulau: atlantis, zunglaland, lembah
create or replace function game.s7_babak(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare s int := game.s7_step(p_pid); g jsonb := game.s5_sdata(p_pid) -> 's7babak';
begin
  if g is not null and game.is_gm(p_pid) then return jsonb_build_array(g, g, g); end if;
  return jsonb_build_array(case when s < 37 then 1 when s < 74 then 2 else 3 end, case when s < 46 then 1 when s < 66 then 2 else 3 end, case when s < 60 then 1 when s < 71 then 2 else 3 end);
end $$;
create or replace function game.s7_kenal(p_pid uuid) returns jsonb
language sql stable as $$ select coalesce((select data -> 'kenal' from game.player_quests where player_id = p_pid and quest_id = 's7w'), '{}'::jsonb) $$;

create or replace function game.s7_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb := game.s7_view_s7b(p_pid);
begin
  if not game.s7_di_hilang(p_pid) then return v; end if;
  return coalesce(v, '{}'::jsonb) || jsonb_build_object('hilang', true, 'babak', game.s7_babak(p_pid), 'kenal', (select coalesce(jsonb_agg(k order by k), '[]'::jsonb) from jsonb_object_keys(game.s7_kenal(p_pid)) k));
end $$;
create or replace function game.s5_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb := game.s5_view_s7b(p_pid);   -- di dalamnya s5_view_s7a( (dibaca 0267)
begin
  if not game.s7_di_hilang(p_pid) then return v; end if;
  -- gerbang yang ditutup lagi tidak boleh meninggalkan kapten tanpa keterangan dunia
  return (coalesce(v, jsonb_build_object('step', 0, 'kota', game.s5_kota_json(p_pid), 'buka', to_jsonb(game.s5_buka(p_pid)), 'nowMs', game.now_ms())) - 'cegat' - 'papan')
    || jsonb_build_object('dunia', 'seberang', 's7', game.s7_view(p_pid));
end $$;

create or replace function game.s7_di_tempat(p_pid uuid, d jsonb) returns text
language plpgsql stable as $$
begin
  if not game.s7_kota(d ->> 'c') then return game.s7_di_tempat_s7b(p_pid, d); end if;
  if not game.s7_di_hilang(p_pid) then return 'Tidak ada yang perlu dibicarakan di sini, Kapten.'; end if;
  if game.in_transit(p_pid) then return 'Merapat dulu, Kapten.'; end if;
  if game.current_city(p_pid) is distinct from (d ->> 'c') then return 'Tidak ada yang perlu dibicarakan di sini, Kapten.'; end if;
  return null;
end $$;

-- ---------------------------------------------------------------------
-- 5. Pintu
-- ---------------------------------------------------------------------
create or replace function game.s7_gm_status(p_pid uuid) returns jsonb
language sql stable as $$
  select game.s7_gm_status_s7b(p_pid) || jsonb_build_object('bukaB', coalesce(game.cfg('S7bOpen'), '0'), 'hilang', game.s7_di_hilang(p_pid), 'pulau', case when game.s7_di_hilang(p_pid) then game.current_city(p_pid) end,
    'babak', game.s7_babak(p_pid), 'kenal', (select count(*) from jsonb_object_keys(game.s7_kenal(p_pid))),
    'diHilang', (select coalesce(jsonb_agg(jsonb_build_object('u', p.username, 'nama', coalesce(nullif(p.character_name, ''), p.username), 'kota', c.name) order by p.username), '[]'::jsonb)
      from (select player_id from game.s5_state where dunia = 'hilang' order by updated_at desc limit 20) s join game.players p using (player_id)
      left join game.player_location l on l.player_id = p.player_id left join game.cities c on c.city_id = coalesce(l.destination_city_id, l.city_id)))
$$;

create or replace function public.api_s7(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), '')); v_id text; v_c text; v_t uuid; v_ada boolean;
begin
  if v_pid is null or v_act not in ('sapa', 'gm_gerbang_b', 'gm_pulau', 'gm_babak', 'gm_pulang') then return game.api_s7_s7b(a); end if;

  if v_act = 'sapa' then   -- berkenalan dengan penghuni di pulau tempat kapten merapat
    v_id := lower(btrim(coalesce(game.arg(a, 1), ''))); v_c := game.current_city(v_pid);
    if not game.s7_di_hilang(v_pid) or game.in_transit(v_pid) or not coalesce(game.s7_warga() -> v_c @> to_jsonb(v_id), false) then raise exception 'Tidak ada orangnya di sini, Kapten.'; end if;
    insert into game.player_quests(player_id, quest_id, step, data) values (v_pid, 's7w', 0, '{"kenal":{}}'::jsonb) on conflict (player_id, quest_id) do nothing;
    select data -> 'kenal' ? v_id into v_ada from game.player_quests where player_id = v_pid and quest_id = 's7w' for update;
    if not coalesce(v_ada, false) then
      update game.player_quests set step = step + 1, updated_at = now(), data = jsonb_set(coalesce(data, '{}'::jsonb), '{kenal}', coalesce(data -> 'kenal', '{}'::jsonb) || jsonb_build_object(v_id, game.now_ms())) where player_id = v_pid and quest_id = 's7w'; end if;
    return jsonb_build_object('s7', game.s7_view(v_pid), 'baru', not coalesce(v_ada, false));
  end if;

  if not game.is_gm(v_pid) then raise exception 'Aksi tidak dikenal.'; end if;
  if v_act = 'gm_gerbang_b' then perform game.cfg_set('S7bOpen', case when game.arg(a, 1) = '1' then '1' else '0' end);
  elsif v_act = 'gm_pulau' then   -- hanya akun GM ini
    perform game.s7_pindah(v_pid, game.arg(a, 1)); perform game.s5_sdata_set(v_pid, '{"s7gm":true}'::jsonb);
  elsif v_act = 'gm_babak' then
    if coalesce(game.arg_int(a, 1), 0) between 1 and 3 then perform game.s5_sdata_set(v_pid, jsonb_build_object('s7babak', game.arg_int(a, 1)));
    else perform game.s5_sdata_set(v_pid, null, array['s7babak']); end if;
  else   -- pintu darurat: kosong = diri sendiri, atau nama pengguna kapten yang tertahan
    v_id := lower(btrim(coalesce(game.arg(a, 1), ''))); v_t := v_pid;
    if v_id <> '' then select player_id into v_t from game.players where lower(username) = v_id; if v_t is null then raise exception 'Kapten % tidak ditemukan.', v_id; end if; end if;
    if not game.s7_pulangkan(v_t) then raise exception 'Kapten itu tidak sedang di tiga pulau.'; end if;
    perform game.s5_sdata_set(v_t, null, array['s7gm', 's7babak']);
  end if;
  return jsonb_build_object('gm', game.s7_gm_status(v_pid), 's7', game.s7_view(v_pid));
end $$;
select game.expose('api_s7');

revoke all on function game.s7_presence_tg(), game.s7_rapat_tg(), game.s7_di_hilang(uuid), game.s7_kota(text), game.s7_taruh(uuid, text, text, jsonb, text[]), game.s7_pindah(uuid, text), game.s7_pulangkan(uuid, text), game.s7_buka(uuid), game.s7_beku(uuid, date, date),
  game.s7_warga(), game.s7_babak(uuid), game.s7_kenal(uuid), game.s7_view(uuid), game.s7_gm_status(uuid), game.s7_di_tempat(uuid, jsonb), game.s5_view(uuid), game.s5_buka(uuid), game.s5_rpc_izin(text), game.s5_di_seberang(uuid),
  game.voy_roll_encounter(uuid, text), game.voy_decay_for_voyage(uuid), game.voy_roll_voyage_event(), game.voy_roll_voyage_event_s7b(), game.ship_visual(uuid), game.hr_streak_tick(uuid, date), game.hr_streak_json(uuid),
  game.s5_view_s7b(uuid), game.s5_buka_s7b(uuid), game.s5_rpc_izin_s7b(text), game.voy_roll_encounter_s7b(uuid, text), game.voy_decay_for_voyage_s7b(uuid), game.ship_visual_s7b(uuid),
  game.hr_streak_tick_s7b(uuid, date), game.hr_streak_json_s7b(uuid), game.s7_view_s7b(uuid), game.s7_gm_status_s7b(uuid), game.s7_di_tempat_s7b(uuid, jsonb), game.api_s7_s7b(jsonb)
  from public, anon, authenticated;
