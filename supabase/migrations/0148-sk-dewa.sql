-- =====================================================================
-- 0148 · Kitab Dewa (kode netral: sk). Buku tier GOD memberi tindakan tempur khusus.
-- Rancangan ada di docs project (bukan di repo).
--   * Buku tier GOD dijual di Pustaka Asgard, hanya untuk kapten tamat Saga 5. Buku pertama: bk_god_thor
--     (Valhalalo / s5_p5, 15 jt, syarat 5 buku DG Valhalalo).
--   * Tiap kapten punya maks SkSlotMaks (3) slot. Kitab yang diaktifkan = dibawa berlayar.
--   * Jam Tempur: tiap pertempuran punya jam sendiri yang hanya maju saat kapten bertindak
--     (SkJam<Taktik> detik). Cooldown dihitung pada jam ini; diam tidak mempercepat apa pun.
--   * Hanya bajak laut acak (randomPirate) dan monster Asgard. Bukan bos, Tony, cukai, Navy, laut tengah.
--   * RAHASIA: kapten tanpa kitab tidak menerima kunci 'sk' di state/pertempuran; api_skill dan
--     taktik 'skill' ditolak dengan pesan umum.
-- Gerbang: SkDewaOpen (+ FiturPenguji).
-- Pembungkus (akhiran _sk): api_resolveCombat, voy_resolve_round, book_buy_block, api_getLibrary,
--   api_buyBook, s5_rpc_izin. Aman diulang.
-- =====================================================================

insert into game.config(key, value) values
  ('SkDewaOpen', '0'),
  ('SkSlotMaks', '3'),
  ('SkBalasPersen', '55'),      -- peluang musuh membalas pada ronde kitab (sama dengan Tembak)
  ('SkJamFire', '2'), ('SkJamReload', '3'), ('SkJamFlee', '2'), ('SkJamBribe', '2'),
  ('SkJamNegotiate', '2'), ('SkJamRam', '2'), ('SkJamSkill', '3'),
  -- bk_god_thor (awalan SkThor)
  ('SkThorSambaran', '3'), ('SkThorKena', '85'), ('SkThorKali', '1.6'),
  ('SkThorCdDasar', '20'), ('SkThorCdMin', '10'), ('SkThorCdMaks', '20'), ('SkThorCdPembagi', '40'), ('SkThorCdOffset', '200')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- Buku: kolom deskripsi (teks kartu rak; kosong = klien memakai teks bawaannya)
-- ---------------------------------------------------------------------
alter table game.book_catalog add column if not exists deskripsi text not null default '';
-- ucapan: kalimat penjaga rak di kartu GOD (publik di rak); lore: hanya dikirim kepada pemilik buku
alter table game.book_catalog add column if not exists ucapan text not null default '';
alter table game.book_catalog add column if not exists lore text not null default '';

-- special_effect sengaja kosong: kartu rak tidak boleh membocorkan kode apa pun. Kaitan lewat sk_catalog.book_id.
insert into game.book_catalog(book_id, name, tier, stat_effects, special_effect, price, source, sort, deskripsi, ucapan) values
  ('bk_god_thor', 'Thor: Hammer of the Stormbreaker', 'GOD', '{}', '', 15000000, 's5_p5', 900, 'Thor: I Sfýra tou Thyellomáchou',
   'Palu ini tidak diangkat oleh tangan, Kapten. Ia datang bila langit memanggilnya. - Nyai Sagawati')
on conflict (book_id) do update set name = excluded.name, tier = excluded.tier, stat_effects = excluded.stat_effects,
  special_effect = excluded.special_effect, price = excluded.price, source = excluded.source, sort = excluded.sort,
  deskripsi = excluded.deskripsi, ucapan = excluded.ucapan;

-- ---------------------------------------------------------------------
-- Katalog kitab & slot
-- ---------------------------------------------------------------------
create table if not exists game.sk_catalog (
  skill_id text primary key,
  nama     text not null,
  teks     text not null,
  log      text not null,            -- {musuh} {sambaran}
  book_id  text not null,
  visual   text not null,            -- kunci sinematik klien (netral)
  konteks  text[] not null,          -- 'pirate', 'monster'
  jenis    text not null default 'damage',
  cfg      text not null,            -- awalan game.config untuk angka (mis. SkThor)
  param    jsonb not null default '{}'::jsonb,   -- nilai bawaan bila config belum ada
  sort     int not null default 0
);
alter table game.sk_catalog enable row level security;

insert into game.sk_catalog(skill_id, nama, teks, log, book_id, visual, konteks, jenis, cfg, param, sort) values
  ('sk_thor', 'Breaker''s Strike',
   'Palu raksasa turun dari awan badai. Tiga sambaran halilintar menghantam lawan.',
   'langit robek di atas {musuh}. Breaker''s Strike turun, tiga sambaran: {sambaran}.',
   'bk_god_thor', 'v1', array['pirate', 'monster'], 'damage', 'SkThor',
   '{"Sambaran":3,"Kena":85,"Kali":1.6,"CdDasar":20,"CdMin":10,"CdMaks":20,"CdPembagi":40,"CdOffset":200,"CdStat":["Combat","Luck"]}', 10)
on conflict (skill_id) do update set nama = excluded.nama, teks = excluded.teks, log = excluded.log, book_id = excluded.book_id,
  visual = excluded.visual, konteks = excluded.konteks, jenis = excluded.jenis, cfg = excluded.cfg, param = excluded.param, sort = excluded.sort;

create table if not exists game.sk_slot (
  player_id uuid not null references game.players(player_id) on delete cascade on update cascade,
  slot      int  not null check (slot between 1 and 9),
  skill_id  text not null references game.sk_catalog(skill_id) on delete cascade on update cascade,
  primary key (player_id, slot),
  unique (player_id, skill_id)
);
alter table game.sk_slot enable row level security;

-- ---------------------------------------------------------------------
-- Pembantu
-- ---------------------------------------------------------------------
-- angka kitab: game.config <cfg><kunci> → param.<kunci> → bawaan
create or replace function game.sk_p(p_skill text, p_key text, p_dflt numeric) returns numeric
language sql stable as $$
  select game.cfg_num(c.cfg || p_key, coalesce((c.param ->> p_key)::numeric, p_dflt)) from game.sk_catalog c where c.skill_id = p_skill
$$;

create or replace function game.sk_milik(p_pid uuid) returns text[]
language sql stable as $$
  select coalesce(array_agg(c.skill_id order by c.sort, c.skill_id), array[]::text[])
    from game.sk_catalog c join game.player_books pb on pb.book_id = c.book_id and pb.player_id = p_pid
$$;

-- berhak melihat & memakai sistem kitab sama sekali
create or replace function game.sk_punya(p_pid uuid) returns boolean
language plpgsql stable as $$
begin
  if p_pid is null then return false; end if;
  if not game.fitur_on(p_pid, 'SkDewaOpen') then return false; end if;
  if not game.s5_tamat(p_pid) then return false; end if;
  return cardinality(game.sk_milik(p_pid)) > 0;
exception when others then return false;
end $$;

-- cooldown (detik Jam Tempur) menurut stat kapten
create or replace function game.sk_p_json(p_skill text) returns jsonb
language sql stable as $$ select coalesce((select param from game.sk_catalog where skill_id = p_skill), '{}'::jsonb) $$;

create or replace function game.sk_cd(p_pid uuid, p_skill text) returns int
language plpgsql stable as $$
declare s jsonb := coalesce(game.stats_json(p_pid), '{}'::jsonb); c game.sk_catalog; v_sum numeric := 0; k text; v numeric;
begin
  select * into c from game.sk_catalog where skill_id = p_skill;
  if not found then return 0; end if;
  for k in select jsonb_array_elements_text(coalesce(c.param -> 'CdStat', '["Combat","Luck"]'::jsonb)) loop
    v_sum := v_sum + coalesce(game.voy_num(s -> k), 0);
  end loop;
  v := game.sk_p(p_skill, 'CdDasar', 20) - (v_sum - game.sk_p(p_skill, 'CdOffset', 200)) / greatest(1, game.sk_p(p_skill, 'CdPembagi', 40));
  return round(game.voy_clamp(v, game.sk_p(p_skill, 'CdMin', 10), game.sk_p(p_skill, 'CdMaks', 20)))::int;
end $$;

-- jenis pertempuran (null = kitab tidak berlaku)
create or replace function game.sk_konteks(enc jsonb) returns text
language sql immutable as $$
  select case
    when enc is null or jsonb_typeof(enc) <> 'object' then null
    when coalesce(enc ->> 'boss', '') <> '' or coalesce(enc ->> 'kind', '') <> '' or coalesce((enc ->> 'midSea')::boolean, false)
      or coalesce((enc ->> 'retreat')::boolean, false) or coalesce((enc ->> 'retreatOk')::boolean, false) then null
    when coalesce(enc ->> 'monster', '') <> '' then 'monster'
    when coalesce((enc ->> 'randomPirate')::boolean, false) then 'pirate'
    else null end
$$;

create or replace function game.sk_jam_kunci(p_tactic text) returns text
language sql immutable as $$
  select case p_tactic when 'fire' then 'SkJamFire' when 'reload' then 'SkJamReload' when 'flee' then 'SkJamFlee'
    when 'bribe' then 'SkJamBribe' when 'negotiate' then 'SkJamNegotiate' when 'ram' then 'SkJamRam'
    when 'skill' then 'SkJamSkill' else null end
$$;

create or replace function game.sk_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v_maks int;
begin
  if not game.sk_punya(p_pid) then return null; end if;
  v_maks := greatest(1, least(9, game.cfg_num('SkSlotMaks', 3)::int));
  return jsonb_build_object(
    'maks', v_maks,
    'milik', coalesce((select jsonb_agg(jsonb_build_object('id', c.skill_id, 'nama', c.nama, 'teks', c.teks, 'visual', c.visual,
        'cd', game.sk_cd(p_pid, c.skill_id), 'slot', s.slot, 'jenis', c.jenis, 'sekali', coalesce((c.param ->> 'Sekali')::boolean, false)) order by c.sort, c.skill_id)
      from game.sk_catalog c join game.player_books pb on pb.book_id = c.book_id and pb.player_id = p_pid
      left join game.sk_slot s on s.player_id = p_pid and s.skill_id = c.skill_id), '[]'::jsonb),
    'jam', jsonb_build_object('fire', game.cfg_num('SkJamFire', 2), 'reload', game.cfg_num('SkJamReload', 3),
      'flee', game.cfg_num('SkJamFlee', 2), 'bribe', game.cfg_num('SkJamBribe', 2), 'negotiate', game.cfg_num('SkJamNegotiate', 2),
      'ram', game.cfg_num('SkJamRam', 2), 'skill', game.cfg_num('SkJamSkill', 3)));
end $$;

revoke all on function game.sk_p(text, text, numeric), game.sk_milik(uuid), game.sk_punya(uuid), game.sk_cd(uuid, text),
  game.sk_konteks(jsonb), game.sk_jam_kunci(text), game.sk_view(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- ENDPOINT: api_skill([aksi, skill_id])  aksi = daftar | aktifkan | lepas
-- ---------------------------------------------------------------------
create or replace function public.api_skill(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_me game.players := game.me(true); v_pid uuid := v_me.player_id;
  v_act text := lower(coalesce(game.arg(a, 0), 'daftar')); v_id text := coalesce(game.arg(a, 1), ''); v_maks int; v_slot int; v_nama text;
begin
  if not game.sk_punya(v_pid) then raise exception 'Aksi tidak dikenal.'; end if;
  if v_act = 'daftar' then return jsonb_build_object('sk', game.sk_view(v_pid)); end if;
  if v_act not in ('aktifkan', 'lepas') then raise exception 'Aksi tidak dikenal.'; end if;
  if not (v_id = any (game.sk_milik(v_pid))) then raise exception 'Kitab itu bukan milikmu, Kapten.'; end if;
  if game.in_transit(v_pid) then raise exception 'Merapat dulu di pelabuhan, Kapten.'; end if;
  select nama into v_nama from game.sk_catalog where skill_id = v_id;
  perform 1 from game.players where player_id = v_pid for update;

  if v_act = 'aktifkan' then
    if exists (select 1 from game.sk_slot where player_id = v_pid and skill_id = v_id) then
      raise exception '% sudah kau bawa berlayar.', v_nama;
    end if;
    v_maks := greatest(1, least(9, game.cfg_num('SkSlotMaks', 3)::int));
    select min(g) into v_slot from generate_series(1, v_maks) g
     where not exists (select 1 from game.sk_slot where player_id = v_pid and slot = g);
    if v_slot is null then raise exception 'Hanya % kitab yang bisa dibawa berlayar. Lepaskan satu dulu.', v_maks; end if;
    insert into game.sk_slot(player_id, slot, skill_id) values (v_pid, v_slot, v_id);
    return jsonb_build_object('sk', game.sk_view(v_pid), 'pesan', v_nama || ' kini ikut berlayar bersamamu.');
  end if;

  delete from game.sk_slot where player_id = v_pid and skill_id = v_id;
  if not found then raise exception '% tidak sedang kau bawa.', v_nama; end if;
  return jsonb_build_object('sk', game.sk_view(v_pid), 'pesan', v_nama || ' disimpan kembali di rak kapal.');
end $$;
select game.expose('api_skill');

-- ---------------------------------------------------------------------
-- Mesin ronde: ronde kitab (penanda transaksi mt.sk). Tanpa amunisi; musuh tetap bisa membalas.
-- ---------------------------------------------------------------------
do $$
begin
  drop function if exists game.voy_resolve_round_sk(text, jsonb, jsonb, jsonb, bigint);
  alter function game.voy_resolve_round(text, jsonb, jsonb, jsonb, bigint) rename to voy_resolve_round_sk;
end $$;
revoke all on function game.voy_resolve_round_sk(text, jsonb, jsonb, jsonb, bigint) from public, anon, authenticated;

-- Perisai aktif (penanda transaksi mt.sk_tameng = skill_id): semua kerusakan ke kapal pemain pada ronde ini ditahan.
create or replace function game.sk_tahan(r jsonb, enc jsonb) returns jsonb
language plpgsql volatile as $$
declare v_id text := nullif(current_setting('mt.sk_tameng', true), ''); cd numeric; c game.sk_catalog; msg text;
begin
  if v_id is null or r is null then return r; end if;
  cd := coalesce(game.voy_num(r -> 'conditionDelta'), 0);
  if cd >= 0 then return r; end if;
  select * into c from game.sk_catalog where skill_id = v_id;
  perform set_config('mt.sk_ditahan', (-cd)::text, true);
  msg := regexp_replace(coalesce(r ->> 'message', ''), '\(-\d+ Condition\)', '(ditahan)', 'g');
  msg := msg || ' ' || replace(replace(coalesce(c.param ->> 'TahanLog', 'Perisai menahan serangan {musuh}.'), '{musuh}', coalesce(enc ->> 'enemyName', 'lawan')),
    '{nilai}', (-cd)::text);
  return r || jsonb_build_object('conditionDelta', 0, 'message', msg);
end $$;
revoke all on function game.sk_tahan(jsonb, jsonb) from public, anon, authenticated;

create or replace function game.voy_resolve_round(p_tactic text, enc jsonb, stats jsonb, ship jsonb, p_gold bigint) returns jsonb
language plpgsql volatile as $$
declare
  v_sk text := nullif(current_setting('mt.sk', true), '');
  c game.sk_catalog; n int; v_kena numeric; v_kali numeric; k numeric; i int; d numeric; v_tot numeric := 0;
  v_list text[] := array[]::text[]; v_arr jsonb := '[]'::jsonb;
  max_hp numeric := game.voy_num(enc -> 'enemyMaxHp'); hp numeric := game.voy_num(enc -> 'enemyHp');
  lvl numeric := game.voy_num(enc -> 'enemyLevel'); emul numeric; mx numeric; cd numeric := 0;
  ename text := coalesce(enc ->> 'enemyName', 'lawan'); msg text;
begin
  if v_sk is null or p_tactic <> 'fire' then
    return game.sk_tahan(game.voy_resolve_round_sk(p_tactic, enc, stats, ship, p_gold), enc);
  end if;
  select * into c from game.sk_catalog where skill_id = v_sk;
  if not found then raise exception 'Taktik tidak dikenali: skill'; end if;
  if c.jenis = 'tameng' then
    -- ronde pemanggilan perisai: tanpa tembakan, musuh tidak sempat menyerang
    perform set_config('mt.sk_hasil', '[]', true);
    return jsonb_build_object('message', 'Ronde ' || coalesce(enc ->> 'round', '1') || ': ' || replace(c.log, '{musuh}', ename),
      'enemyDamage', 0, 'conditionDelta', 0, 'ammoDelta', 0, 'skill', jsonb_build_object('id', v_sk, 'visual', c.visual));
  end if;

  n := greatest(1, least(9, game.sk_p(v_sk, 'Sambaran', 3)::int));
  v_kena := game.voy_clamp(game.sk_p(v_sk, 'Kena', 85), 0, 100);
  v_kali := greatest(0, game.sk_p(v_sk, 'Kali', 0.8));
  k := coalesce(nullif(game.voy_num(ship -> 'CannonDmgMul'), 0), 1);
  for i in 1..n loop
    if random() * 100 < v_kena then
      -- satu tembakan kena milik kapal (rumus inti 0003 + pengali meriam 0087) x Kali
      d := game.voy_round(max_hp * (0.18 + random() * 0.14) * coalesce(nullif(game.voy_num(enc -> 'dmgTaken'), 0), 1) * k * v_kali);
      d := greatest(1, d);
    else
      d := 0;
    end if;
    v_tot := v_tot + d;
    v_arr := v_arr || to_jsonb(d);
    v_list := v_list || case when d > 0 then '-' || d::text else 'meleset' end;
  end loop;

  msg := 'Ronde ' || coalesce(enc ->> 'round', '1') || ': ' ||
    replace(replace(c.log, '{musuh}', ename), '{sambaran}', array_to_string(v_list, ', '));
  if v_tot < hp and random() * 100 < game.voy_clamp(game.cfg_num('SkBalasPersen', 55), 0, 100) then
    if coalesce(enc ->> 'monster', '') <> '' then
      mx := coalesce(nullif(game.voy_num(ship -> 'EffectiveMaxCondition'), 0), nullif(game.voy_num(ship -> 'MaxCondition'), 0), 100);
      cd := -greatest(1, game.voy_round(mx * coalesce((enc ->> 'atkPct')::numeric, 3) / 100 * (0.7 + random() * 0.6)));
      msg := msg || ' Serangan balasan ' || ename || ' merobek lambung kapal (' || cd || ' Condition).';
    else
      emul := coalesce(nullif(game.voy_num(enc -> 'enemyDmgMul'), 0), 1);
      cd := -game.voy_round((4 + floor(random() * 6) + lvl) * emul);
      msg := msg || ' Balasan tembakan mereka merobek lambung kapal (' || cd || ' Condition).';
    end if;
  end if;
  perform set_config('mt.sk_hasil', v_arr::text, true);   -- per sambaran, untuk animasi klien pemilik
  return game.sk_tahan(jsonb_build_object('message', msg, 'enemyDamage', v_tot, 'conditionDelta', cd, 'ammoDelta', 0,
    'skill', jsonb_build_object('id', v_sk, 'visual', c.visual, 'sambaran', v_arr)), enc);
end $$;

-- ---------------------------------------------------------------------
-- api_resolveCombat: Jam Tempur + taktik 'skill' (diteruskan ke inti sebagai 'fire' + penanda mt.sk)
-- ---------------------------------------------------------------------
do $$
begin
  drop function if exists game.api_resolvecombat_sk(jsonb);
  alter function public.api_resolvecombat(jsonb) rename to api_resolvecombat_sk;
  alter function public.api_resolvecombat_sk(jsonb) set schema game;
end $$;
revoke all on function game.api_resolvecombat_sk(jsonb) from public, anon, authenticated;

create or replace function public.api_resolveCombat(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare
  v_pid uuid := game.uid(); v_t text := coalesce(game.arg(a, 0), ''); enc jsonb; sk jsonb; v_kunci text;
  v_jam numeric; v_siap numeric; v_slot int; v_id text; v_nama text; r jsonb; v_cd int; v_konteks text[];
  v_jenis text; v_tam int; v_tamid text;
begin
  perform set_config('mt.sk_tameng', '', true);
  perform set_config('mt.sk_ditahan', '', true);
  if v_t <> 'skill' then
    -- Jam Tempur & perisai hanya untuk pemilik kitab, di pertempuran tempat kitab berlaku
    if game.sk_punya(v_pid) then
      select pending_encounter into enc from game.player_location where player_id = v_pid for update;
      v_kunci := game.sk_jam_kunci(v_t);
      if game.sk_konteks(enc) is not null then
        sk := coalesce(enc -> 'sk', '{}'::jsonb);
        if v_kunci is not null then
          sk := sk || jsonb_build_object('jam', coalesce((sk ->> 'jam')::numeric, 0) + game.cfg_num(v_kunci, 2));
        end if;
        v_tam := coalesce((sk ->> 'tameng')::int, 0);
        if v_tam > 0 then
          perform set_config('mt.sk_tameng', coalesce(sk ->> 'tamengId', ''), true);
          sk := sk || jsonb_build_object('tameng', v_tam - 1);
        end if;
        update game.player_location set pending_encounter = enc || jsonb_build_object('sk', sk) where player_id = v_pid;
      end if;
    end if;
    r := game.api_resolvecombat_sk(a);
    if coalesce(current_setting('mt.sk_ditahan', true), '') <> '' then
      r := r || jsonb_build_object('ditahan', current_setting('mt.sk_ditahan', true)::numeric);
    end if;
    return r;
  end if;

  -- taktik kitab: bagi yang tidak berhak, sama persis dengan taktik asing
  if not game.sk_punya(v_pid) then raise exception 'Taktik tidak dikenali: skill'; end if;
  perform game.me(true);
  select pending_encounter into enc from game.player_location where player_id = v_pid for update;
  if not game.in_transit(v_pid) or enc is null or jsonb_typeof(enc) <> 'object' then
    raise exception 'Tidak ada pertempuran yang sedang menunggu.';
  end if;
  v_slot := coalesce(nullif(game.arg(a, 1), '')::int, 1);
  select s.skill_id, c.nama, c.jenis, c.konteks into v_id, v_nama, v_jenis, v_konteks
    from game.sk_slot s join game.sk_catalog c using (skill_id)
   where s.player_id = v_pid and s.slot = v_slot;
  if v_id is null or not (v_id = any (game.sk_milik(v_pid))) then raise exception 'Slot itu kosong, Kapten.'; end if;
  if game.sk_konteks(enc) is null or not (game.sk_konteks(enc) = any (v_konteks)) then
    raise exception 'Langit diam. Pertempuran ini milik takdir, bukan kitab.';
  end if;

  sk := coalesce(enc -> 'sk', '{}'::jsonb);
  v_jam := coalesce((sk ->> 'jam')::numeric, 0);
  v_siap := coalesce((sk -> 'siap' ->> v_id)::numeric, 0);
  if v_jam < v_siap then
    raise exception '% belum siap (% dtk lagi).', v_nama, ceil(v_siap - v_jam)::int;
  end if;
  -- skill sekali pakai: hanya sekali per pertempuran (pertempuran baru = pending_encounter baru)
  if coalesce((game.sk_p_json(v_id) ->> 'Sekali')::boolean, false) then
    if coalesce(sk -> 'habis', '[]'::jsonb) ? v_id then
      raise exception '% sudah dipakai di pertempuran ini.', v_nama;
    end if;
    sk := sk || jsonb_build_object('habis', coalesce(sk -> 'habis', '[]'::jsonb) || to_jsonb(v_id));
  end if;
  v_cd := game.sk_cd(v_pid, v_id);
  v_jam := v_jam + game.cfg_num('SkJamSkill', 3);
  -- perisai yang sedang aktif tetap melindungi ronde ini (dan berkurang satu giliran)
  v_tam := coalesce((sk ->> 'tameng')::int, 0); v_tamid := sk ->> 'tamengId';
  if v_tam > 0 then perform set_config('mt.sk_tameng', coalesce(v_tamid, ''), true); v_tam := v_tam - 1; end if;
  if v_jenis = 'tameng' then
    v_tam := greatest(1, game.sk_p(v_id, 'Giliran', 2)::int); v_tamid := v_id;
  end if;
  sk := sk || jsonb_build_object('jam', v_jam, 'tameng', v_tam,
    'siap', coalesce(sk -> 'siap', '{}'::jsonb) || jsonb_build_object(v_id, v_jam + v_cd))
           || jsonb_strip_nulls(jsonb_build_object('tamengId', v_tamid));
  update game.player_location set pending_encounter = enc || jsonb_build_object('sk', sk) where player_id = v_pid;

  perform set_config('mt.sk', v_id, true);
  r := game.api_resolvecombat_sk(jsonb_build_array('fire'));
  perform set_config('mt.sk', '', true);
  if coalesce(current_setting('mt.sk_ditahan', true), '') <> '' then
    r := r || jsonb_build_object('ditahan', current_setting('mt.sk_ditahan', true)::numeric);
  end if;
  return r || jsonb_build_object('skillUsed', jsonb_build_object('id', v_id, 'slot', v_slot, 'cd', v_cd, 'jenis', v_jenis,
    'sambaran', coalesce(nullif(current_setting('mt.sk_hasil', true), '')::jsonb, '[]'::jsonb)));
end $$;
select game.expose('api_resolvecombat');

-- ---------------------------------------------------------------------
-- Pustaka: tier GOD (gerbang, tamat, 5 buku DG pulau yang sama)
-- ---------------------------------------------------------------------
do $$
begin
  drop function if exists game.book_buy_block_sk(uuid, text);
  alter function game.book_buy_block(uuid, text) rename to book_buy_block_sk;
end $$;
revoke all on function game.book_buy_block_sk(uuid, text) from public, anon, authenticated;

create or replace function game.book_buy_block(p_pid uuid, p_book text) returns text
language plpgsql stable as $$
declare v_tier text; v_src text; v_need int; v_have int;
begin
  select tier, source into v_tier, v_src from game.book_catalog where book_id = p_book;
  if v_tier = 'GOD' then
    if not game.fitur_on(p_pid, 'SkDewaOpen') then return 'Pustaka ini belum dibuka, Kapten.'; end if;
    if not game.s5_tamat(p_pid) then return 'Pustaka ini hanya melayani kapten yang sudah menamatkan Saga Kelima.'; end if;
    select count(*) into v_need from game.book_catalog where tier = 'DG' and source = v_src;
    select count(*) into v_have from game.player_books pb join game.book_catalog c on c.book_id = pb.book_id
     where pb.player_id = p_pid and c.tier = 'DG' and c.source = v_src;
    if v_have < v_need then
      return case v_src when 's5_p4' then 'Eirawati' when 's5_p5' then 'Nyai Sagawati' when 's5_p6' then 'Vorindah' else 'Penjaga rak' end
        || ' menahan buku itu: "Bacalah dulu semua buku lain di rak ini, Kapten." (' || v_have || '/' || v_need || ')';
    end if;
    return null;
  end if;
  return game.book_buy_block_sk(p_pid, p_book);
end $$;

do $$
begin
  drop function if exists game.api_getlibrary_sk(jsonb);
  alter function public.api_getlibrary(jsonb) rename to api_getlibrary_sk;
  alter function public.api_getlibrary_sk(jsonb) set schema game;
  drop function if exists game.api_buybook_sk(jsonb);
  alter function public.api_buybook(jsonb) rename to api_buybook_sk;
  alter function public.api_buybook_sk(jsonb) set schema game;
end $$;
revoke all on function game.api_getlibrary_sk(jsonb), game.api_buybook_sk(jsonb) from public, anon, authenticated;

create or replace function public.api_getLibrary(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); r jsonb; v_city text; v_god jsonb;
begin
  r := game.api_getlibrary_sk(a);
  -- deskripsi kartu (kitab GOD yang sudah dimiliki)
  r := r || jsonb_build_object('owned', coalesce((select jsonb_agg(case when c.deskripsi <> ''
        then x || jsonb_build_object('Desc', c.deskripsi) || jsonb_strip_nulls(jsonb_build_object('Lore', nullif(c.lore, ''))) else x end)
    from jsonb_array_elements(r -> 'owned') x left join game.book_catalog c on c.book_id = x ->> 'BookId'), '[]'::jsonb));
  if v_pid is not null and game.s5_di_seberang(v_pid) and game.s5_tamat(v_pid) and game.fitur_on(v_pid, 'SkDewaOpen') then
    v_city := game.current_city(v_pid);
    select jsonb_agg(game.book_json(c) || jsonb_build_object('Desc', c.deskripsi, 'Ucapan', c.ucapan)
             || jsonb_strip_nulls(jsonb_build_object('Locked', game.book_buy_block(v_pid, c.book_id))) order by c.sort, c.book_id)
      into v_god
      from game.book_catalog c
     where c.tier = 'GOD' and c.source = v_city
       and not exists (select 1 from game.player_books pb where pb.player_id = v_pid and pb.book_id = c.book_id);
    if v_god is not null then r := r || jsonb_build_object('available', coalesce(r -> 'available', '[]'::jsonb) || v_god); end if;
  end if;
  return r;
end $$;
select game.expose('api_getlibrary');

create or replace function public.api_buyBook(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_tier text; r jsonb;
begin
  select tier into v_tier from game.book_catalog where book_id = game.arg(a, 0);
  if v_tier is distinct from 'GOD' then return game.api_buybook_sk(a); end if;
  if v_pid is null or not game.s5_di_seberang(v_pid) then raise exception 'Buku ini tidak dijual di kota ini.'; end if;
  r := game.api_buybook_as(a);   -- inti (0002); gerbang GOD di book_buy_block
  return r || jsonb_build_object('sk', game.sk_view(v_pid),
    'skBaru', (select skill_id from game.sk_catalog where book_id = game.arg(a, 0) order by sort limit 1),
    'lore', (select nullif(lore, '') from game.book_catalog where book_id = game.arg(a, 0)));
end $$;
select game.expose('api_buybook');

-- ---------------------------------------------------------------------
-- Pagar dunia seberang: izinkan api_skill (isinya dijaga sk_punya)
-- ---------------------------------------------------------------------
do $$
begin
  drop function if exists game.s5_rpc_izin_sk(text);
  alter function game.s5_rpc_izin(text) rename to s5_rpc_izin_sk;
end $$;
revoke all on function game.s5_rpc_izin_sk(text) from public, anon, authenticated;

create or replace function game.s5_rpc_izin(p_fn text) returns boolean
language sql immutable as $$
  select game.s5_rpc_izin_sk(p_fn) or lower(coalesce(p_fn, '')) = 'api_skill'
$$;
