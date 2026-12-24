-- =====================================================================
-- 0233 · S6 mesin langkah + Bab 1 (langkah 1-7)
--   Baris cerita: player_quests.quest_id = 's6'. Dunia seberang saja. Dikirim ke klien lewat s5.s6 dan api_s6.
--   Syarat: S5 tamat, S6JedaHari (bawaan 3) hari game berlalu, gerbang S6aOpen (penguji selalu).
--   Bentuk langkah: n, bab, c kota, mg [jenis, preset] (dinilai server), g mini game lama (dinilai klien),
--     benar + pilih (dinilai server), item, gold, sisip [tabung, cincin] (lambang milik kapten untuk satu kalimat dialog).
--   Gagal apa pun = jeda S6JedaMenit.
--   Pembungkus (akhiran _s6b): s5_view, s5_mg_izin, s5_mg_efek, mg_listen_build, api_s6. Aman diulang.
-- =====================================================================
insert into game.config(key, value) values ('S6JedaHari', '3'), ('S6Gold1', '750000') on conflict (key) do nothing;

create or replace function game.s6_steps() returns jsonb
language sql immutable as $$
  select '[
    {"n":1, "bab":1, "c":"s5_p6"},
    {"n":2, "bab":1, "c":"s5_p6", "mg":["listen","panggilan"]},
    {"n":3, "bab":1, "c":"s5_p6", "item":"kompas"},
    {"n":4, "bab":1, "c":"s5_p1", "g":"sandi", "sisip":["timur",1]},
    {"n":5, "bab":1, "c":"s5_p1", "pilih":["satu","dua","tiga","semua"], "benar":"semua", "sisip":["timur",1]},
    {"n":6, "bab":1, "c":"s5_p1", "g":"tercecer", "sisip":["barat",1]},
    {"n":7, "bab":1, "c":"s5_t1", "mg":["tupai","deret"], "gold":"S6Gold1"}
  ]'::jsonb
$$;
create or replace function game.s6_ada() returns int language sql immutable as $$ select jsonb_array_length(game.s6_steps()) $$;
create or replace function game.s6_step(p_pid uuid) returns int
language sql stable as $$ select coalesce((select step from game.player_quests where player_id = p_pid and quest_id = 's6'), 0) $$;

create or replace function game.s6_eligible(p_pid uuid) returns boolean
language plpgsql stable as $$
declare v_ms bigint; v_mulai bigint; v_len numeric;
begin
  if p_pid is null or not game.fitur_on(p_pid, 'S6aOpen') or not game.s5_tamat(p_pid) then return false; end if;
  if exists (select 1 from game.player_quests where player_id = p_pid and quest_id = 's6') then return true; end if;
  select (data ->> 's70')::bigint into v_ms from game.player_quests where player_id = p_pid and quest_id = 's5';
  if v_ms is null then return true; end if;
  v_mulai := game.cfg_num('WorldStartTimestamp', 0)::bigint; v_len := game.cfg_num('GameDayLengthRealMinutes', 60);
  if v_mulai = 0 or v_len <= 0 then return true; end if;
  return game.game_day() >= floor((v_ms - v_mulai) / (v_len * 60000)) + greatest(0, game.cfg_num('S6JedaHari', 3));
exception when others then return false;
end $$;

create or replace function game.s6_lambang(p_i int) returns text
language sql immutable as $$ select (array['kapal', 'matahari', 'burung', 'ikan', 'pohon', 'gunung', 'tanduk', 'tangan'])[p_i + 1] $$;

create or replace function game.s6_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v int; dt jsonb; d jsonb; v_kode text;
begin
  if not game.s6_eligible(p_pid) then return null; end if;
  select step, data into v, dt from game.player_quests where player_id = p_pid and quest_id = 's6';
  v := coalesce(v, 0); dt := coalesce(dt, '{}'::jsonb); d := game.s6_steps() -> v;
  v_kode := case when d ? 'mg' then 'mg:' || (d -> 'mg' ->> 0) || ':' || (d -> 'mg' ->> 1) else 'langkah:' || (v + 1) end;
  return jsonb_build_object('step', v, 'ada', game.s6_ada(), 'data', dt - 'catatan', 'catatan', coalesce(dt ->> 'catatan', ''),
    'd', case when d is null then null else d - 'benar' - 'sisip' - 'gold' end,
    'sisip', case when d ? 'sisip' then (select game.s6_lambang(jawab[(d -> 'sisip' ->> 1)::int]) from game.s6_tabung where player_id = p_pid and tabung = d -> 'sisip' ->> 0) end,
    'jeda', game.s6_jeda_sisa(p_pid, v_kode));
exception when others then return null;
end $$;

create or replace function game.s6_tuntas(p_pid uuid, p_n int, p_tambah jsonb) returns jsonb
language plpgsql as $$
declare v_step int; d jsonb; v_gold bigint := 0;
begin
  select step into v_step from game.player_quests where player_id = p_pid and quest_id = 's6' for update;
  if v_step is null or v_step + 1 <> p_n then raise exception 'Ceritanya sudah bergeser, Kapten. Dengarkan lagi.'; end if;
  d := game.s6_steps() -> v_step;
  if d ? 'gold' then
    v_gold := greatest(0, game.cfg_num(d ->> 'gold', 0))::bigint;
    if v_gold > 0 then update game.players set gold = gold + v_gold where player_id = p_pid; end if;
  end if;
  update game.player_quests set step = v_step + 1, updated_at = now(),
    data = coalesce(data, '{}'::jsonb) || coalesce(p_tambah, '{}'::jsonb) || jsonb_build_object('s' || p_n, game.now_ms())
      || case when d ? 'item' then jsonb_build_object('item_' || (d ->> 'item'), true) else '{}'::jsonb end
   where player_id = p_pid and quest_id = 's6';
  perform game.log(p_pid, case when v_gold > 0 then 'Empat penjuru: bab ' || (d ->> 'bab') || ' selesai (+' || v_gold || ' gold).' else 'Empat penjuru: langkah ' || p_n || ' selesai.' end);
  return jsonb_build_object('n', p_n, 'gold', v_gold);
end $$;

-- Langkah aktif di tempat yang benar? null = boleh, selain itu alasannya
create or replace function game.s6_di_tempat(p_pid uuid, d jsonb) returns text
language plpgsql stable as $$
begin
  if game.in_transit(p_pid) then return 'Merapat dulu di pelabuhan, Kapten.'; end if;
  if not game.s5_di_seberang(p_pid) or game.current_city(p_pid) is distinct from (d ->> 'c') then return 'Tidak ada yang perlu dibicarakan di sini, Kapten.'; end if;
  return null;
end $$;

create or replace function game.s6_act(p_pid uuid, a jsonb) returns jsonb
language plpgsql as $$
declare v_act text := lower(coalesce(game.arg(a, 0), '')); v_n int := game.arg_int(a, 1); v_res text := lower(btrim(coalesce(game.arg(a, 2), '')));
  v_step int; dt jsonb; d jsonb; w text; g jsonb;
begin
  if not game.s6_eligible(p_pid) then raise exception 'Aksi tidak dikenal.'; end if;
  if v_act = 'status' then return jsonb_build_object('s6', game.s6_view(p_pid)); end if;
  if v_act = 'catatan' then
    w := left(coalesce(game.arg(a, 1), ''), 2000);
    update game.player_quests set data = coalesce(data, '{}'::jsonb) || jsonb_build_object('catatan', w) where player_id = p_pid and quest_id = 's6';
    if not found then raise exception 'Belum ada yang perlu dicatat, Kapten.'; end if;
    return jsonb_build_object('ok', true);
  end if;

  d := game.s6_steps() -> game.s6_step(p_pid);
  if d is null then raise exception 'Bersambung, Kapten. Dengarkan laut dulu.'; end if;
  if v_n is null or v_n <> (d ->> 'n')::int then raise exception 'Ceritanya sudah bergeser, Kapten. Dengarkan lagi.'; end if;
  w := game.s6_di_tempat(p_pid, d); if w is not null then raise exception '%', w; end if;
  insert into game.player_quests(player_id, quest_id, step, data) values (p_pid, 's6', 0, '{}'::jsonb) on conflict (player_id, quest_id) do nothing;
  select step, data into v_step, dt from game.player_quests where player_id = p_pid and quest_id = 's6' for update;
  if v_step + 1 <> v_n then raise exception 'Ceritanya sudah bergeser, Kapten. Dengarkan lagi.'; end if;
  perform game.s6_tabung_buat(p_pid);   -- kombinasi harus ada sebelum petunjuk pertama

  if v_act = 'gagal' then   -- mini game lama: klien melapor kalah
    if not (d ? 'g') then raise exception 'Aksi tidak dikenal.'; end if;
    if game.s6_jeda_sisa(p_pid, 'langkah:' || v_n) = 0 then perform game.s6_jeda_pasang(p_pid, 'langkah:' || v_n); end if;
    return jsonb_build_object('s6', game.s6_view(p_pid));
  end if;
  if v_act <> 'maju' then raise exception 'Aksi tidak dikenal.'; end if;
  if game.s6_jeda_sisa(p_pid, 'langkah:' || v_n) > 0 then raise exception 'Istirahat dulu, Kapten.'; end if;
  if d ? 'mg' and not (coalesce(dt, '{}'::jsonb) ? ('mg' || v_n)) then raise exception 'Belum berhasil, Kapten. Coba lagi.'; end if;
  if d ? 'g' and v_res <> 'ok' then raise exception 'Belum berhasil, Kapten. Coba lagi.'; end if;
  if d ? 'pilih' then
    if not (d -> 'pilih' @> to_jsonb(v_res)) then raise exception 'Pilihan tidak dikenali.'; end if;
    if d ? 'benar' and v_res <> d ->> 'benar' then
      perform game.s6_jeda_pasang(p_pid, 'langkah:' || v_n);
      return jsonb_build_object('s6', game.s6_view(p_pid), 'salah', true);
    end if;
  end if;
  g := game.s6_tuntas(p_pid, v_n, case when d ? 'pilih' and not (d ? 'benar') then jsonb_build_object('pilih' || v_n, v_res) else '{}'::jsonb end);
  return jsonb_build_object('s6', game.s6_view(p_pid), 'maju', true, 'gold', (g ->> 'gold')::bigint, 'newGold', (select gold from game.players where player_id = p_pid));
end $$;

-- ---------------------------------------------------------------------
-- Mini game berhadiah langkah
-- ---------------------------------------------------------------------
create or replace function game.s6_mg_izin(p_pid uuid, p_kind text, p_preset text, p_step int) returns text
language plpgsql stable as $$
declare d jsonb := game.s6_steps() -> game.s6_step(p_pid);
begin
  if not game.s6_eligible(p_pid) or d is null or not (d ? 'mg') or p_step is distinct from (d ->> 'n')::int
     or d -> 'mg' ->> 0 <> p_kind or d -> 'mg' ->> 1 <> p_preset then return 'Belum ada yang menunggu di sini, Kapten.'; end if;
  return game.s6_di_tempat(p_pid, d);
end $$;
create or replace function game.s6_mg_menang(p_pid uuid, p_s game.mg_session) returns jsonb
language plpgsql as $$
begin
  if p_s.step_ref is null then return '{}'::jsonb; end if;
  update game.player_quests set data = coalesce(data, '{}'::jsonb) || jsonb_build_object('mg' || p_s.step_ref, p_s.id::text), updated_at = now()
   where player_id = p_pid and quest_id = 's6' and step + 1 = p_s.step_ref;
  return jsonb_build_object('langkah', p_s.step_ref, 'siap', found);
end $$;

-- Preset Dengar Tanah milik S6. Soal & penilaiannya sama dengan akar_selatan; hanya rupa dan ceritanya berbeda.
create or replace function game.s6_dengar(p_preset text) returns boolean
language sql immutable as $$ select coalesce(p_preset in ('panggilan'), false) $$;

do $$
begin
  drop function if exists game.s5_view_s6b(uuid);
  alter function game.s5_view(uuid) rename to s5_view_s6b;
  drop function if exists game.s5_mg_izin_s6b(uuid, text, text, text, int);
  alter function game.s5_mg_izin(uuid, text, text, text, int) rename to s5_mg_izin_s6b;
  drop function if exists game.s5_mg_efek_s6b(uuid, game.mg_session, boolean);
  alter function game.s5_mg_efek(uuid, game.mg_session, boolean) rename to s5_mg_efek_s6b;
  drop function if exists game.mg_listen_build_s6b(uuid, text, text, int);
  alter function game.mg_listen_build(uuid, text, text, int) rename to mg_listen_build_s6b;
  drop function if exists game.api_s6_mg(jsonb);
  alter function public.api_s6(jsonb) rename to api_s6_mg;
  alter function public.api_s6_mg(jsonb) set schema game;
end $$;

create or replace function game.s5_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb := game.s5_view_s6b(p_pid); s jsonb;
begin
  if v is null then return null; end if;
  s := game.s6_view(p_pid);
  return case when s is null then v else v || jsonb_build_object('s6', s) end;
end $$;

create or replace function game.mg_listen_build(p_pid uuid, p_ctx text, p_preset text, p_assist int) returns jsonb
language plpgsql volatile as $$
begin
  if game.s6_dengar(p_preset) then
    return game.mg_listen_build_s6b(p_pid, p_ctx, 'akar_selatan', p_assist) || jsonb_build_object('target', game.rand_int(0, 7), 'rupa', p_preset);
  end if;
  return game.mg_listen_build_s6b(p_pid, p_ctx, p_preset, p_assist);
end $$;

create or replace function game.s5_mg_izin(p_pid uuid, p_kind text, p_ctx text, p_preset text, p_step int) returns text
language plpgsql stable as $$
declare v int; w text;
begin
  if p_kind = 'listen' and game.s6_dengar(p_preset) then
    if p_ctx = 'trial' and game.is_gm(p_pid) then w := null;
    elsif p_ctx = 'quest' then w := game.s6_mg_izin(p_pid, p_kind, p_preset, p_step);
    else w := 'Belum ada yang menunggu di sini, Kapten.'; end if;
    if w is not null then return w; end if;
    v := game.s6_jeda_sisa(p_pid, 'mg:listen:' || p_preset);
    if v > 0 then return 'Istirahat dulu, Kapten. Coba lagi ' || ceil(v / 60.0)::int || ' menit lagi.'; end if;
    return null;
  end if;
  return game.s5_mg_izin_s6b(p_pid, p_kind, p_ctx, p_preset, p_step);
end $$;

create or replace function game.s5_mg_efek(p_pid uuid, p_s game.mg_session, p_won boolean) returns jsonb
language plpgsql as $$
begin
  if p_s.kind = 'listen' and game.s6_dengar(p_s.preset) then
    if not p_won then return jsonb_build_object('jeda', game.s6_jeda_pasang(p_pid, 'mg:listen:' || p_s.preset)); end if;
    if p_s.context = 'quest' then return game.s6_mg_menang(p_pid, p_s); end if;
    return '{}'::jsonb;
  end if;
  return game.s5_mg_efek_s6b(p_pid, p_s, p_won);
end $$;

create or replace function public.api_s6(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), '')); v_n int; r jsonb;
begin
  if v_pid is null then raise exception 'Aksi tidak dikenal.'; end if;
  if v_act in ('status', 'maju', 'gagal', 'catatan') then return game.s6_act(v_pid, a); end if;
  if v_act = 'gm_langkah' then   -- lompat ke langkah mana pun dan pindah ke kotanya (akun GM sendiri)
    if not game.is_gm(v_pid) then raise exception 'Aksi tidak dikenal.'; end if;
    v_n := game.arg_int(a, 1);
    if v_n is null or v_n < 1 or v_n > game.s6_ada() + 1 then raise exception 'Langkah 1 sampai %.', game.s6_ada() + 1; end if;
    perform game.s6_tabung_buat(v_pid);
    insert into game.player_quests(player_id, quest_id, step, data) values (v_pid, 's6', v_n - 1, '{}'::jsonb)
    on conflict (player_id, quest_id) do update set step = excluded.step, updated_at = now(), data = coalesce((select jsonb_object_agg(key, value)
      from jsonb_each(coalesce(game.player_quests.data, '{}'::jsonb)) where key !~ '^(mg|s|pilih)[0-9]+$' or (regexp_replace(key, '[^0-9]', '', 'g'))::int < v_n), '{}'::jsonb);
    delete from game.s6_jeda where player_id = v_pid;
    if game.s6_steps() -> (v_n - 1) ? 'c' then perform game.s5_pindah(v_pid, 'seberang', game.s6_steps() -> (v_n - 1) ->> 'c'); end if;
  end if;
  if v_act like 'gm\_%' then
    r := game.api_s6_mg(case when v_act = 'gm_langkah' then '["gm_status"]'::jsonb else a end);
    return jsonb_set(r, '{gm,cerita}', jsonb_build_object('langkah', game.s6_step(v_pid) + 1, 'ada', game.s6_ada())) || jsonb_build_object('s6', game.s6_view(v_pid));
  end if;
  return game.api_s6_mg(a);
end $$;
select game.expose('api_s6');

revoke all on function game.s6_act(uuid, jsonb), game.s6_view(uuid), game.s6_tuntas(uuid, int, jsonb), game.s6_di_tempat(uuid, jsonb), game.s6_eligible(uuid), game.s6_step(uuid),
  game.s5_view_s6b(uuid), game.s5_mg_izin_s6b(uuid, text, text, text, int), game.s5_mg_efek_s6b(uuid, game.mg_session, boolean), game.mg_listen_build_s6b(uuid, text, text, int), game.api_s6_mg(jsonb)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Durasi minimum hanya menjaga KEMENANGAN. Dulu pemain yang kalah cepat (salah arah dua kali dalam 5 detik)
-- melihat "Catatan permainan tidak sah", bukan hasil kalahnya. Selebihnya sama dengan 0119.
-- ---------------------------------------------------------------------
create or replace function public.api_mg_finish(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_sid uuid; v_log jsonb := game.arg_json(a, 1);
  s game.mg_session; v_elapsed bigint; v_res jsonb; v_won boolean; v_efek jsonb; v_min bigint;
begin
  if v_pid is null or not (game.s5_on(v_pid) or game.sv_aktif(v_pid) is not null) then raise exception 'Aksi tidak dikenal.'; end if;
  begin v_sid := game.arg(a, 0)::uuid; exception when others then raise exception 'Sesi tidak dikenal.'; end;
  select * into s from game.mg_session where id = v_sid and player_id = v_pid for update;
  if not found then raise exception 'Sesi tidak dikenal.'; end if;

  -- idempoten: hasil yang sama untuk panggilan ulang
  if s.status <> 'open' then
    return jsonb_build_object('status', s.status, 'result', s.result, 'efek', s.efek, 'replay', true);
  end if;
  if now() > s.expires_at + interval '5 seconds' then
    update game.mg_session set status = 'expired', finished_at = now() where id = s.id;
    return jsonb_build_object('status', 'expired', 'pesan', 'Kesempatan berlalu. Coba lagi, tanpa kerugian.');
  end if;

  v_elapsed := game.now_ms() - s.issued_ms;
  v_min := coalesce((s.params ->> 'min_total_ms')::bigint, 0);

  execute format('select game.%I($1, $2, $3)', 'mg_' || s.kind || '_judge') into v_res using s.params, coalesce(v_log, 'null'::jsonb), v_elapsed;
  v_won := coalesce((v_res ->> 'won')::boolean, false);
  if v_won and v_elapsed < v_min - 3000 then raise exception 'Catatan permainan tidak sah.'; end if;

  update game.mg_session set status = case when v_won then 'won' else 'lost' end, result = v_res, finished_at = now()
  where id = s.id returning * into s;

  insert into game.mg_streak(player_id, kind, context, preset, kalah) values (v_pid, s.kind, s.context, s.preset, case when v_won then 0 else 1 end)
  on conflict (player_id, kind, context, preset) do update set kalah = case when v_won then 0 else game.mg_streak.kalah + 1 end;

  v_efek := coalesce(game.s5_mg_efek(v_pid, s, v_won), '{}'::jsonb);
  update game.mg_session set efek = v_efek where id = s.id;

  return jsonb_build_object('status', s.status, 'result', v_res, 'efek', v_efek);
end $$;
select game.expose('api_mg_finish');
