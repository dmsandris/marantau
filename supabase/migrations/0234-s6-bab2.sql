-- =====================================================================
-- 0234 · S6 Bab 2 (langkah 8-18)
--   Langkah laut: laut = tujuan, cegat = preset Susur Ombak, asal = kota GM saat melompat. Pencegatan pasti di pelayaran ke tujuan itu,
--     memakai jalur 'cegat' milik S5 (0113) dengan nomor 600 + n supaya tidak pernah tertukar dengan langkah S5.
--     Kalah = kapal terseret balik ke pelabuhan asal dan jeda S6JedaMenit; pelayaran ke tujuan yang sama ditolak selama jeda.
--     Menang = langkah selesai, dan monster acak tidak muncul lagi di pelayaran itu.
--   Sumur kode q17: kata cerita, dikunci di server.
--   Pembungkus (akhiran _s6c): s5_mg_efek, mg_wave_bawaan, s5_monster_enc, api_setSail, api_s6. Aman diulang.
-- =====================================================================
insert into game.config(key, value) values ('S6Gold2', '1200000') on conflict (key) do nothing;

create or replace function game.s6_steps() returns jsonb
language sql immutable as $$
  select '[
    {"n":1, "bab":1, "c":"s5_p6"},
    {"n":2, "bab":1, "c":"s5_p6", "mg":["listen","panggilan"]},
    {"n":3, "bab":1, "c":"s5_p6", "item":"kompas"},
    {"n":4, "bab":1, "c":"s5_p1", "g":"sandi", "sisip":["timur",1]},
    {"n":5, "bab":1, "c":"s5_p1", "pilih":["satu","dua","tiga","semua"], "benar":"semua", "sisip":["timur",1]},
    {"n":6, "bab":1, "c":"s5_p1", "g":"tercecer", "sisip":["barat",1]},
    {"n":7, "bab":1, "c":"s5_t1", "mg":["tupai","deret"], "gold":"S6Gold1"},

    {"n":8, "bab":2, "c":"s5_p2", "mg":["batu","biasa"], "sisip":["timur",2]},
    {"n":9, "bab":2, "c":"s5_p2", "g":"jejak", "item":"gambar", "sisip":["timur",2]},
    {"n":10,"bab":2, "c":"s5_p2", "g":"manifest", "sisip":["utara",1]},
    {"n":11,"bab":2, "laut":"s5_p3", "asal":"s5_p2", "cegat":"searah_kraken"},
    {"n":12,"bab":2, "c":"s5_p3", "mg":["tali","mudah"], "sisip":["selatan",1]},
    {"n":13,"bab":2, "c":"s5_p3", "g":"jejak", "item":"mainan", "sisip":["barat",2]},
    {"n":14,"bab":2, "c":"s5_p4", "mg":["kadet","biasa"], "sisip":["timur",3]},
    {"n":15,"bab":2, "c":"s5_p4"},
    {"n":16,"bab":2, "c":"s5_p6", "pilih":["bangun","kenapa","apa"]},
    {"n":17,"bab":2, "c":"s5_p6", "mg":["sumur","q17"], "sisip":["utara",2]},
    {"n":18,"bab":2, "c":"s5_p6", "gold":"S6Gold2"}
  ]'::jsonb
$$;

do $$
begin
  drop function if exists game.s5_mg_efek_s6c(uuid, game.mg_session, boolean);
  alter function game.s5_mg_efek(uuid, game.mg_session, boolean) rename to s5_mg_efek_s6c;
  drop function if exists game.mg_wave_bawaan_s6c();
  alter function game.mg_wave_bawaan() rename to mg_wave_bawaan_s6c;
  drop function if exists game.s5_monster_enc_s6c(uuid, text);
  alter function game.s5_monster_enc(uuid, text) rename to s5_monster_enc_s6c;
  drop function if exists game.api_setsail_s6c(jsonb);
  alter function public.api_setsail(jsonb) rename to api_setsail_s6c;
  alter function public.api_setsail_s6c(jsonb) set schema game;
  drop function if exists game.api_s6_s6c(jsonb);
  alter function public.api_s6(jsonb) rename to api_s6_s6c;
  alter function public.api_s6_s6c(jsonb) set schema game;
end $$;

-- ---------------------------------------------------------------------
-- Langkah laut
-- ---------------------------------------------------------------------
create or replace function game.mg_wave_bawaan() returns jsonb
language sql immutable as $$
  select game.mg_wave_bawaan_s6c() || '{
    "searah_kraken": {"dur":30000,"lead":1500,"gap":1200,"jit":400,"wk":30,"wy":20,"wo":50,"p1":50,"hit":4200,"regen":4,"kulit":"laut","kejar":"searah"}
  }'::jsonb
$$;

-- Nomor langkah S6 dari sebuah pencegatan; null = milik S5
create or replace function game.s6_cegat_n(c jsonb) returns int
language sql immutable as $$ select case when jsonb_typeof(c) = 'object' and (c ->> 'n')::int > 600 then (c ->> 'n')::int - 600 end $$;

create or replace function public.api_setSail(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_dest text := game.arg(a, 0); r jsonb; d jsonb; l game.player_location; v_j int;
begin
  r := game.api_setsail_s6c(a);
  if v_pid is null or not game.s5_di_seberang(v_pid) then return r; end if;
  perform game.s5_sdata_set(v_pid, null, array['s6bebas']);
  if not game.s6_eligible(v_pid) then return r; end if;
  d := game.s6_steps() -> game.s6_step(v_pid);
  if d is null or not (d ? 'laut') or d ->> 'laut' is distinct from v_dest then return r; end if;
  v_j := game.s6_jeda_sisa(v_pid, 'langkah:' || (d ->> 'n'));
  if v_j > 0 then raise exception 'Laut di jalur itu masih bergolak, Kapten. Tunggu ± % menit.', ceil(v_j / 60.0)::int; end if;   -- pelayarannya ikut batal
  if jsonb_typeof(game.s5_sdata(v_pid) -> 'cegat') = 'object' then return r; end if;
  update game.player_location set arrive_at = greatest(arrive_at, depart_at + interval '14 seconds') where player_id = v_pid returning * into l;
  if l.depart_at is null then return r; end if;
  perform game.s5_sdata_set(v_pid, jsonb_build_object('cegat', jsonb_build_object('n', 600 + (d ->> 'n')::int, 'dest', v_dest, 'preset', d ->> 'cegat', 'asal', l.city_id,
    'at', (extract(epoch from l.depart_at) * 1000)::bigint + greatest(3000, least(8000, ((extract(epoch from (l.arrive_at - l.depart_at)) * 1000)::bigint * 4) / 10)))));
  return r;
end $$;
select game.expose('api_setsail');

create or replace function game.s5_mg_efek(p_pid uuid, p_s game.mg_session, p_won boolean) returns jsonb
language plpgsql as $$
declare c jsonb := game.s5_sdata(p_pid) -> 'cegat'; v_n int; r jsonb; g jsonb;
begin
  if p_s.kind <> 'wave' or p_s.context <> 'encounter' then return game.s5_mg_efek_s6c(p_pid, p_s, p_won); end if;
  v_n := game.s6_cegat_n(c);
  if v_n is null then return game.s5_mg_efek_s6c(p_pid, p_s, p_won); end if;
  if not p_won then
    update game.player_location set destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = p_pid;
    perform game.s5_sdata_set(p_pid, null, array['cegat']);
    perform game.log(p_pid, 'Ombak menyeret kapalmu kembali ke pelabuhan asal.');
    return jsonb_build_object('jeda', game.s6_jeda_pasang(p_pid, 'langkah:' || v_n), 'balik', true);
  end if;
  r := game.s5_mg_efek_s6c(p_pid, p_s, p_won);   -- melepas pencegatan
  perform game.s5_sdata_set(p_pid, jsonb_build_object('s6bebas', c ->> 'dest'));
  if game.s6_step(p_pid) + 1 = v_n then g := game.s6_tuntas(p_pid, v_n, jsonb_build_object('mg' || v_n, p_s.id::text)); end if;
  return coalesce(r, '{}'::jsonb) || jsonb_build_object('s6', g);
end $$;

-- Sesudah pencegatan cerita dilewati, monster acak tidak menghadang pelayaran yang sama
create or replace function game.s5_monster_enc(p_pid uuid, p_id text) returns jsonb
language plpgsql stable as $$
begin
  if game.s5_sdata(p_pid) ? 's6bebas' then return null; end if;
  return game.s5_monster_enc_s6c(p_pid, p_id);
end $$;

-- ---------------------------------------------------------------------
-- Sumur Ingatan milik cerita
-- ---------------------------------------------------------------------
create or replace function game.s6_kata_cerita(p_kode text) returns text
language sql immutable as $$ select case p_kode when 'q17' then 'SETIA' end $$;
create or replace function game.s6_sumur_kata(p_pid uuid, p_kode text) returns text
language plpgsql volatile as $$
declare d jsonb;
begin
  if p_kode = 'uji' then return case when game.is_gm(p_pid) then game.s6_sumur_acak() end; end if;
  if not game.s6_eligible(p_pid) then return null; end if;
  d := game.s6_steps() -> game.s6_step(p_pid);
  if d is null or d -> 'mg' ->> 0 is distinct from 'sumur' or d -> 'mg' ->> 1 is distinct from p_kode or game.s6_di_tempat(p_pid, d) is not null then return null; end if;
  -- sudah tertebak tapi tandanya hilang (GM melompat mundur): mulai dari awal
  delete from game.s6_sumur where player_id = p_pid and kode = p_kode and selesai
    and not exists (select 1 from game.player_quests where player_id = p_pid and quest_id = 's6' and data ? ('mg' || (d ->> 'n')));
  return game.s6_kata_cerita(p_kode);
end $$;
create or replace function game.s6_sumur_efek(p_pid uuid, p_kode text) returns jsonb
language plpgsql as $$
declare d jsonb := game.s6_steps() -> game.s6_step(p_pid);
begin
  if p_kode = 'uji' or d is null or d -> 'mg' ->> 1 is distinct from p_kode then return '{}'::jsonb; end if;
  update game.player_quests set data = coalesce(data, '{}'::jsonb) || jsonb_build_object('mg' || (d ->> 'n'), 'sumur'), updated_at = now() where player_id = p_pid and quest_id = 's6';
  return jsonb_build_object('langkah', (d ->> 'n')::int, 'siap', found);
end $$;

-- ---------------------------------------------------------------------
-- GM melompat ke langkah laut: kapal menunggu di kota asalnya
-- ---------------------------------------------------------------------
create or replace function public.api_s6(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare r jsonb := game.api_s6_s6c(a); v_pid uuid := game.uid(); d jsonb;
begin
  if lower(coalesce(game.arg(a, 0), '')) = 'gm_langkah' then
    d := game.s6_steps() -> game.s6_step(v_pid);
    if d ? 'asal' then perform game.s5_pindah(v_pid, 'seberang', d ->> 'asal'); end if;
  end if;
  return r;
end $$;
select game.expose('api_s6');

revoke all on function game.s5_mg_efek_s6c(uuid, game.mg_session, boolean), game.mg_wave_bawaan_s6c(), game.s5_monster_enc_s6c(uuid, text), game.api_setsail_s6c(jsonb), game.api_s6_s6c(jsonb),
  game.s5_mg_efek(uuid, game.mg_session, boolean), game.s5_monster_enc(uuid, text), game.s6_kata_cerita(text), game.s6_sumur_kata(uuid, text), game.s6_sumur_efek(uuid, text), game.s6_cegat_n(jsonb)
  from public, anon, authenticated;
