-- =====================================================================
-- 0139 · Quest sekali seumur server "Raja Minyak" (Jhonpeace dandy)
-- Konsep: dokumen project claude/KONSEP-Quest-Raja-Minyak-Jhonpeace-Dandy.md (v3)
--
--   SATU cerita untuk satu Kapten Utama di seluruh server (game.rm_global, satu baris).
--   Pemicu: Oli Hitam dihentikan GM (PremiumHenti) + berlayar Zentul -> Marie Regal + Lapau K-11.
--   Langkah 1-6 pribadi (player_quests 'rm'), lalu Ratu Marlya membuka titik laut KABUT GENDERANG
--   (rm_kabut) dan Papan Armada: 6-8 kapten (pengikut: Sowtour terbuka + >= 20 Tanda Jasa).
--   SERBU -> sinematik iring-iringan -> arena realtime 15 menit melawan 15 kapal (habisi semua).
--     Klien: gerak musuh deterministik (benih + waktu server); posisi kapten lewat Realtime 'rm:<id>'.
--     Server: HP musuh, damage dipagari (cap DPS per kapal), Black Pearl, waktu, menang/kalah.
--   Menang: semua peserta dipindah ke TooGood, hadiah diterima di dermaga TooGood (tanpa tenggat).
--   Kalah : semua peserta dipindah ke Sowtour, kapal sekarat (5%); Kapten Utama tercoret; pemicu terbuka lagi.
--   Tenggat Kapten Utama 48 jam sejak langkah 1 (lewat = dilepas, dihitung kalah, tanpa pindah kota).
--   Mode Gladi GM: armada uji (gladi = true) tidak menyentuh rm_global & tanpa hadiah.
-- Kait (pola bungkus, akhiran _rm): spot_city, city_flavor, city_open, player_unlocks,
--   quest_arrival_redirect, quest_on_sail, th_sail_guard. Realtime: mt_rt_can_read + mt_rt_rm_ok.
-- Aman diulang.
-- =====================================================================

insert into game.config(key, value) values
  ('RmOpen', '0'),
  ('RmMinKapten', '6'), ('RmMaksKapten', '8'),
  ('RmTenggatJam', '48'),
  ('RmTempurDetik', '900'), ('RmSinemaDetik', '14'), ('RmJedaDetik', '3'),
  ('RmHpUtama', '90000'), ('RmHpAdmiral', '15000'), ('RmHpPasukan', '800'), ('RmHpPearl', '4000'),
  ('RmDmgKu', '88'), ('RmDmgMusuh', '1'), ('RmHpKapten', '3000'),
  -- angka tempur dikalibrasi tools/sim-rm.js (8 Des 2026): AI 8 kapten tanpa Warlord menang ±83%, 6 kapten tanpa Warlord ±17%
  ('RmDmgPasukan', '22'), ('RmDmgAdmiral', '36'), ('RmDmgUtama', '42'), ('RmUtamaKali', '2'),
  ('RmPearlDps', '30'),
  ('RmJdButuh', '20'), ('RmGenderangMenit', '30'), ('RmSekaratPct', '5'), ('RmLecetMenangPct', '15'),
  ('RmLotMaks', '10'),
  ('RmOliUtama', '20'), ('RmKepingUtama', '2000'),
  ('RmOliIkut', '10'), ('RmGoldIkut', '250000'), ('RmKepingIkut', '250')
on conflict (key) do nothing;

-- Quest ini termasuk side quest (satu per waktu, 0064)
insert into game.config(key, value) values ('SideQuestIds', 'peregrin,duneks,jtq,surat,rm') on conflict (key) do nothing;
update game.config set value = value || ',rm'
 where key = 'SideQuestIds' and not ('rm' = any (string_to_array(replace(coalesce(value, ''), ' ', ''), ',')));

-- ---------------------------------------------------------------------
-- Tabel
-- ---------------------------------------------------------------------
create table if not exists game.rm_global (
  id         int primary key default 1 check (id = 1),
  status     text not null default 'terbuka',    -- terbuka | dipegang | lobi | tempur | selesai
  utama      uuid,
  mulai_at   timestamptz,
  armada     text,
  tercoret   uuid[] not null default '{}',
  pemenang   uuid,
  updated_at timestamptz not null default now()
);
insert into game.rm_global(id) values (1) on conflict (id) do nothing;
alter table game.rm_global enable row level security;

create table if not exists game.rm_jejak (
  player_id uuid primary key references game.players(player_id) on delete cascade on update cascade,
  asal text, tujuan text, at timestamptz not null default now()
);
alter table game.rm_jejak enable row level security;

create table if not exists game.rm_armada (
  id           text primary key,
  utama        uuid not null,
  status       text not null default 'lobi',     -- lobi | tempur | menang | kalah | batal
  gladi        boolean not null default false,
  created_at   timestamptz not null default now(),
  genderang_at timestamptz,
  t_sinema     bigint, t_tempur bigint, t_akhir bigint,
  seed         int not null default 1,
  n            int not null default 0,
  potret       jsonb,
  musuh        jsonb,                            -- {eid: hp}
  pearl_hp     numeric not null default 0,
  pearl_ms     bigint,
  ended_at     timestamptz
);
create index if not exists rm_armada_status_idx on game.rm_armada (status);
alter table game.rm_armada enable row level security;

create table if not exists game.rm_anggota (
  armada    text not null references game.rm_armada(id) on delete cascade,
  player_id uuid not null references game.players(player_id) on delete cascade on update cascade,
  pub       text not null,
  nama      text not null default '',
  peran     text not null default 'ikut',        -- utama | ikut
  siap      boolean not null default false,
  joined_at timestamptz not null default now(),
  state     text not null default 'in',          -- in | mundur
  hp        numeric not null default 0,
  hpmax     numeric not null default 0,
  dmgku     numeric not null default 0,
  dmg       numeric not null default 0,
  kena_ms   bigint,
  pos       jsonb,
  pos_ms    bigint,
  hadiah    jsonb,
  terima    boolean not null default false,
  primary key (armada, player_id)
);
create index if not exists rm_anggota_pid_idx on game.rm_anggota (player_id);
alter table game.rm_anggota enable row level security;

create table if not exists game.rm_lot (
  player_id uuid not null references game.players(player_id) on delete cascade on update cascade,
  day_wib date not null, used int not null default 0,
  primary key (player_id, day_wib)
);
alter table game.rm_lot enable row level security;

-- ---------------------------------------------------------------------
-- Dasar
-- ---------------------------------------------------------------------
create or replace function game.rm_k(p_key text, p_fb numeric) returns numeric
language sql stable as $$ select game.cfg_num(p_key, p_fb) $$;

create or replace function game.rm_steps() returns jsonb
language sql immutable as $$ select '[
  {"n":1, "c":"marie_regal",  "p":"tavern"},
  {"n":2, "c":"sunda_empire", "p":"tavern"},
  {"n":3, "c":"freeyork",     "p":"ship"},
  {"n":4, "c":"freeyork",     "p":"ship", "jd":true},
  {"n":5, "c":"toogood",      "p":"tasks"},
  {"n":6, "c":"marie_regal",  "p":"tasks"}
]'::jsonb $$;
create or replace function game.rm_ada() returns int language sql immutable as $$ select jsonb_array_length(game.rm_steps()) $$;

create or replace function game.rm_pub(p_pid uuid) returns text
language sql stable as $$
  select coalesce((select pub from game.mp_presence where player_id = p_pid), substr(md5(p_pid::text), 1, 12))
$$;
create or replace function game.rm_nama(p_pid uuid) returns text
language sql stable as $$ select coalesce(nullif(character_name, ''), username, 'Kapten') from game.players where player_id = p_pid $$;
create or replace function game.rm_online(p_pid uuid) returns boolean
language sql stable as $$ select coalesce((select game.mp_online(o) from game.mp_presence o where o.player_id = p_pid), false) $$;
create or replace function game.rm_di(p_pid uuid, p_city text) returns boolean
language sql stable as $$ select not game.in_transit(p_pid) and game.current_city(p_pid) is not distinct from p_city $$;
create or replace function game.rm_kini(p_pid uuid) returns boolean
language plpgsql stable as $$
begin
  return coalesce(game.pasir_era(p_pid), 'kini') = 'kini' and game.s5_dunia(p_pid) = 'mare';
exception when others then return coalesce(game.pasir_era(p_pid), 'kini') = 'kini';
end $$;

-- Mode Gladi: hanya akun GM, ditandai di player_quests 'rm' data.gladi
create or replace function game.rm_gladi(p_pid uuid) returns boolean
language sql stable as $$
  select game.is_gm(p_pid) and coalesce((select (data ->> 'gladi')::boolean from game.player_quests where player_id = p_pid and quest_id = 'rm'), false)
$$;

create or replace function game.rm_skala(p_n int) returns numeric
language sql immutable as $$ select case when p_n >= 8 then 1.0 when p_n = 7 then 0.93 when p_n = 6 then 0.85 else greatest(0.5, 0.85 - (6 - p_n) * 0.08) end $$;

-- ---------------------------------------------------------------------
-- Penegak waktu (dipanggil malas dari view/aksi)
-- ---------------------------------------------------------------------
create or replace function game.rm_lepas(p_alasan text) returns void
language plpgsql as $$
declare g game.rm_global; a game.rm_armada;
begin
  select * into g from game.rm_global where id = 1 for update;
  if g.utama is null then return; end if;
  if g.armada is not null then
    select * into a from game.rm_armada where id = g.armada for update;
    if found and a.status = 'lobi' then update game.rm_armada set status = 'batal', ended_at = now() where id = a.id; end if;
  end if;
  update game.player_quests set done_at = coalesce(done_at, now()), updated_at = now(),
         data = coalesce(data, '{}'::jsonb) || jsonb_build_object('hasil', p_alasan)
   where player_id = g.utama and quest_id = 'rm' and done_at is null;
  perform game.log(g.utama, case when p_alasan = 'tenggat'
    then 'Pelikan Ratu Marlya pulang dengan kabar: kabut di atas Otoland sudah ditutup. Waktumu habis, Kapten.'
    else 'Kisah Jalur Utara ditutup.' end);
  update game.rm_global set status = 'terbuka', tercoret = array_append(array_remove(tercoret, g.utama), g.utama),
         utama = null, mulai_at = null, armada = null, updated_at = now() where id = 1;
end $$;
revoke all on function game.rm_lepas(text) from public, anon, authenticated;

create or replace function game.rm_tenggat_ms() returns bigint
language sql stable as $$
  select case when g.mulai_at is null then null
    else (extract(epoch from g.mulai_at) * 1000)::bigint + (game.rm_k('RmTenggatJam', 48) * 3600000)::bigint end
  from game.rm_global g where id = 1
$$;

-- ---------------------------------------------------------------------
-- Musuh & arena
-- ---------------------------------------------------------------------
create or replace function game.rm_musuh_awal() returns jsonb
language plpgsql stable as $$
declare v jsonb := '{}'::jsonb; i int;
begin
  v := v || jsonb_build_object('u', game.rm_k('RmHpUtama', 90000));
  for i in 1..4 loop v := v || jsonb_build_object('a' || i, game.rm_k('RmHpAdmiral', 15000)); end loop;
  for i in 1..10 loop v := v || jsonb_build_object('p' || i, game.rm_k('RmHpPasukan', 800)); end loop;
  return v;
end $$;
create or replace function game.rm_musuh_max(p_eid text) returns numeric
language sql stable as $$
  select case when p_eid = 'u' then game.rm_k('RmHpUtama', 90000) when p_eid like 'a%' then game.rm_k('RmHpAdmiral', 15000) else game.rm_k('RmHpPasukan', 800) end
$$;
create or replace function game.rm_sisa(p_musuh jsonb) returns int
language sql immutable as $$ select count(*)::int from jsonb_each_text(coalesce(p_musuh, '{}'::jsonb)) e where e.value::numeric > 0 $$;
-- kapal utama memakai Tembok Admiral (x0,5) selama >= 2 admiral masih mengapung
create or replace function game.rm_def(p_musuh jsonb, p_eid text) returns numeric
language sql immutable as $$
  select case when p_eid = 'u' and (select count(*) from jsonb_each_text(p_musuh) e where e.key like 'a%' and e.value::numeric > 0) >= 2 then 0.5 else 1 end
$$;

-- Black Pearl dihitung server (tidak digandakan per klien): DPS tetap ke sasaran berurutan
create or replace function game.rm_pearl(a game.rm_armada, p_now bigint) returns game.rm_armada
language plpgsql as $$
declare dt numeric; sisa numeric; e text; hp numeric; kena numeric;
begin
  if a.status <> 'tempur' or a.pearl_hp <= 0 or p_now < a.t_tempur then return a; end if;
  dt := least(30, greatest(0, (p_now - greatest(a.t_tempur, coalesce(a.pearl_ms, a.t_tempur))) / 1000.0));
  a.pearl_ms := p_now;
  sisa := dt * game.rm_k('RmPearlDps', 30);
  foreach e in array array['p1','p2','p3','p4','p5','p6','p7','p8','p9','p10','a1','a2','a3','a4','u'] loop
    exit when sisa <= 0;
    hp := coalesce((a.musuh ->> e)::numeric, 0);
    if hp <= 0 then continue; end if;
    kena := least(hp, sisa * game.rm_def(a.musuh, e));
    a.musuh := jsonb_set(a.musuh, array[e], to_jsonb(round(hp - kena, 1)));
    sisa := sisa - kena / game.rm_def(a.musuh, e);
  end loop;
  return a;
end $$;

-- ---------------------------------------------------------------------
-- Gerbang
-- ---------------------------------------------------------------------
-- Kapten yang boleh memicu (selain lokasi & jejak pelayaran)
create or replace function game.rm_calon(p_pid uuid) returns boolean
language plpgsql stable as $$
declare g game.rm_global;
begin
  if p_pid is null or not game.fitur_on(p_pid, 'RmOpen') then return false; end if;
  if not game.premium_henti('oli_hitam') then return false; end if;
  select * into g from game.rm_global where id = 1;
  if g.status <> 'terbuka' or p_pid = any (g.tercoret) then return false; end if;
  if game.is_gm(p_pid) then return false; end if;   -- GM menguji lewat Gladi
  if not game.rm_kini(p_pid) then return false; end if;
  if not (game.city_open(p_pid, 'marie_regal') and game.city_open(p_pid, 'zentul')) then return false; end if;
  if game.side_quest_active(p_pid, 'rm') is not null then return false; end if;
  if game.sv_berjalan(p_pid) is not null then return false; end if;
  return true;
exception when others then return false;
end $$;

create or replace function game.rm_jejak_ok(p_pid uuid) returns boolean
language sql stable as $$
  select exists (select 1 from game.rm_jejak where player_id = p_pid and asal = 'zentul' and tujuan = 'marie_regal')
     and game.rm_di(p_pid, 'marie_regal')
$$;

-- Pengikut: Sowtour terbuka + >= 20 Tanda Jasa (K9)
create or replace function game.rm_pengikut_ok(p_pid uuid) returns boolean
language plpgsql stable as $$
begin
  return game.rm_kini(p_pid) and game.gala_badges(p_pid) >= 20 and game.city_open(p_pid, 'sowtour');
exception when others then return false;
end $$;

-- Armada yang sedang berjalan (lobi/tempur) yang terlihat oleh pemain ini
create or replace function game.rm_armada_aktif(p_pid uuid) returns text
language plpgsql stable as $$
declare v text;
begin
  select a.id into v from game.rm_anggota m join game.rm_armada a on a.id = m.armada
   where m.player_id = p_pid and a.status in ('lobi', 'tempur') order by a.created_at desc limit 1;
  if v is not null then return v; end if;
  if game.rm_gladi(p_pid) then
    select id into v from game.rm_armada where utama = p_pid and gladi and status in ('lobi', 'tempur') order by created_at desc limit 1;
    return v;
  end if;
  select armada into v from game.rm_global where id = 1 and status in ('lobi', 'tempur');
  if v is not null and (game.rm_pengikut_ok(p_pid) or exists (select 1 from game.rm_global where id = 1 and utama = p_pid)) then return v; end if;
  return null;
end $$;

create or replace function game.rm_kabut_buka(p_pid uuid) returns boolean
language sql stable as $$ select game.rm_armada_aktif(p_pid) is not null $$;

-- ---------------------------------------------------------------------
-- Titik laut Kabut Genderang (di atas Otoland)
-- ---------------------------------------------------------------------
insert into game.cities(city_id, name, type, repair_cost_rate, image_url, map_x, map_y, sort, hidden) values
  ('rm_kabut', 'Kabut Genderang', 'RmKabut', 1.0, '', 110, 18, 43, true)
on conflict (city_id) do update set name = excluded.name, type = excluded.type, repair_cost_rate = excluded.repair_cost_rate,
  map_x = excluded.map_x, map_y = excluded.map_y, sort = excluded.sort, hidden = true;
select game.cfg_set('CitiesVersion', '13-kabut-genderang');

do $$
begin
  drop function if exists game.spot_city_rm(text);
  alter function game.spot_city(text) rename to spot_city_rm;
  drop function if exists game.city_flavor_rm(text);
  alter function game.city_flavor(text) rename to city_flavor_rm;
  drop function if exists game.city_open_rm(uuid, text);
  alter function game.city_open(uuid, text) rename to city_open_rm;
  drop function if exists game.player_unlocks_rm(uuid);
  alter function game.player_unlocks(uuid) rename to player_unlocks_rm;
  drop function if exists game.quest_arrival_redirect_rm(uuid, text, text);
  alter function game.quest_arrival_redirect(uuid, text, text) rename to quest_arrival_redirect_rm;
  drop function if exists game.quest_on_sail_rm(uuid, text, text);
  alter function game.quest_on_sail(uuid, text, text) rename to quest_on_sail_rm;
  drop function if exists game.th_sail_guard_rm(uuid);
  alter function game.th_sail_guard(uuid) rename to th_sail_guard_rm;
end $$;
revoke all on function game.city_open_rm(uuid, text) from public, anon, authenticated;
revoke all on function game.player_unlocks_rm(uuid) from public, anon, authenticated;
revoke all on function game.quest_arrival_redirect_rm(uuid, text, text) from public, anon, authenticated;
revoke all on function game.quest_on_sail_rm(uuid, text, text) from public, anon, authenticated;
revoke all on function game.th_sail_guard_rm(uuid) from public, anon, authenticated;

create or replace function game.spot_city(p_city text) returns boolean
language sql immutable as $$ select p_city = 'rm_kabut' or game.spot_city_rm(p_city) $$;

create or replace function game.city_flavor(p_type text) returns text
language sql immutable as $$
  select case when p_type = 'RmKabut'
    then 'Kabut tebal bergulung di atas Otoland, dibuka oleh pelikan mesin Ratu Marlya. Black Pearl berlabuh di tengahnya, menunggu para kapten berkumpul. Tak ada dermaga, tak ada pasar.'
    else game.city_flavor_rm(p_type) end
$$;

create or replace function game.city_open(p_pid uuid, p_city text) returns boolean
language plpgsql stable as $$
begin
  if p_city = 'rm_kabut' then return game.rm_kabut_buka(p_pid); end if;
  return game.city_open_rm(p_pid, p_city);
end $$;

create or replace function game.player_unlocks(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare u jsonb := game.player_unlocks_rm(p_pid);
begin
  if game.rm_kabut_buka(p_pid) and not (coalesce(u, '[]'::jsonb) ? 'rm_kabut') then u := coalesce(u, '[]'::jsonb) || '["rm_kabut"]'::jsonb; end if;
  return u;
end $$;

create or replace function game.quest_arrival_redirect(p_pid uuid, p_origin text, p_dest text) returns jsonb
language plpgsql as $$
begin
  if p_dest = 'rm_kabut' and not game.rm_kabut_buka(p_pid) and p_origin is distinct from 'rm_kabut' then
    return jsonb_build_object('city', p_origin,
      'message', 'Kabut di atas Otoland sudah tersibak. Pelikan Ratu Marlya terbang pulang. Kapalmu berbalik ke pelabuhan asal.');
  end if;
  return game.quest_arrival_redirect_rm(p_pid, p_origin, p_dest);
end $$;

-- Catat asal & tujuan pelayaran (pemicu Zentul -> Marie Regal)
create or replace function game.quest_on_sail(p_pid uuid, p_origin text, p_dest text) returns void
language plpgsql as $$
begin
  perform game.quest_on_sail_rm(p_pid, p_origin, p_dest);
  insert into game.rm_jejak(player_id, asal, tujuan, at) values (p_pid, p_origin, p_dest, now())
  on conflict (player_id) do update set asal = excluded.asal, tujuan = excluded.tujuan, at = now();
end $$;

-- Lobi: berlayar = keluar dari Papan Armada. Tempur: dilarang berlayar.
create or replace function game.th_sail_guard(p_pid uuid) returns void
language plpgsql as $$
declare v text; a game.rm_armada; m game.rm_anggota;
begin
  perform game.th_sail_guard_rm(p_pid);
  select a2.id into v from game.rm_anggota m2 join game.rm_armada a2 on a2.id = m2.armada
   where m2.player_id = p_pid and a2.status in ('lobi', 'tempur') limit 1;
  if v is null then return; end if;
  select * into a from game.rm_armada where id = v for update;
  if a.status = 'tempur' then raise exception 'Armadamu sedang bertempur di Jalur Utara, Kapten.'; end if;
  select * into m from game.rm_anggota where armada = v and player_id = p_pid;
  if m.peran = 'utama' then
    update game.rm_anggota set siap = false where armada = v and player_id = p_pid;
  else
    delete from game.rm_anggota where armada = v and player_id = p_pid;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Penyelesaian tempur
-- ---------------------------------------------------------------------
create or replace function game.rm_hadiah(p_peran text) returns jsonb
language sql stable as $$
  select case when p_peran = 'utama'
    then jsonb_build_object('oli', game.rm_k('RmOliUtama', 20)::int, 'keping', game.rm_k('RmKepingUtama', 2000)::int, 'gold', 0, 'gelar', 'Raja Minyak', 'lot', game.rm_k('RmLotMaks', 10)::int)
    else jsonb_build_object('oli', game.rm_k('RmOliIkut', 10)::int, 'keping', game.rm_k('RmKepingIkut', 250)::int, 'gold', game.rm_k('RmGoldIkut', 250000)::bigint) end
$$;

create or replace function game.rm_selesai(a game.rm_armada, p_hasil text) returns game.rm_armada
language plpgsql as $$
declare m game.rm_anggota; mx numeric; v_names text; v_kota text;
begin
  if a.status <> 'tempur' then return a; end if;
  a.status := p_hasil; a.ended_at := now();
  update game.rm_armada set status = a.status, ended_at = a.ended_at, musuh = a.musuh, pearl_hp = a.pearl_hp, pearl_ms = a.pearl_ms where id = a.id;
  v_kota := case when p_hasil = 'menang' then 'toogood' else 'sowtour' end;
  for m in select * from game.rm_anggota where armada = a.id loop
    -- pindah kota (server, juga untuk yang terputus)
    update game.player_location set city_id = v_kota, destination_city_id = null, depart_at = null, arrive_at = null,
           pending_encounter = null, arrived_game_day = game.game_day()
     where player_id = m.player_id;
    begin mx := coalesce(game.voy_max_cond(m.player_id), 100); exception when others then mx := 100; end;
    if p_hasil = 'menang' then
      update game.ships set condition = greatest(1, condition - round(mx * game.rm_k('RmLecetMenangPct', 15) / 100.0)) where player_id = m.player_id;
      if not a.gladi then update game.rm_anggota set hadiah = game.rm_hadiah(m.peran) where armada = a.id and player_id = m.player_id; end if;
      perform game.log(m.player_id, 'Armada Jalur Utara menang. Seluruh kapal pulang bersama ke TooGood.');
    else
      update game.ships set condition = greatest(1, round(mx * game.rm_k('RmSekaratPct', 5) / 100.0)) where player_id = m.player_id;
      perform game.log(m.player_id, 'Armada Jalur Utara tercerai-berai. Kapalmu terseret arus ke Sowtour dalam keadaan sekarat.');
    end if;
    begin perform game.mp_rt('player:' || m.pub, 'rm', jsonb_build_object('armada', a.id, 'hasil', p_hasil)); exception when others then null; end;
  end loop;

  if not a.gladi then
    update game.player_quests set done_at = coalesce(done_at, now()), updated_at = now(),
           data = coalesce(data, '{}'::jsonb) || jsonb_build_object('hasil', p_hasil, 'raja', p_hasil = 'menang')
     where player_id = a.utama and quest_id = 'rm';
    if p_hasil = 'menang' then
      update game.rm_global set status = 'selesai', pemenang = a.utama, armada = null, updated_at = now() where id = 1;
      select string_agg(nama, ', ' order by peran desc, joined_at) into v_names from game.rm_anggota where armada = a.id;
      perform game.sys_chat('Kabar Laut', 'Armada Ratu Marlya pulang ke TooGood dengan panji terkembang. Terima kasih, ' || coalesce(v_names, 'para kapten') || '.');
    else
      update game.rm_global set status = 'terbuka', tercoret = array_append(array_remove(tercoret, a.utama), a.utama),
             utama = null, mulai_at = null, armada = null, updated_at = now() where id = 1;
    end if;
  else
    update game.player_quests set data = coalesce(data, '{}'::jsonb) || jsonb_build_object('gladiHasil', p_hasil), updated_at = now()
     where player_id = a.utama and quest_id = 'rm';
  end if;
  return a;
end $$;
revoke all on function game.rm_selesai(game.rm_armada, text) from public, anon, authenticated;

-- Periksa tenggat & waktu tempur. Murah: satu baris rm_global + armada aktif.
create or replace function game.rm_cek() returns void
language plpgsql as $$
declare g game.rm_global; a game.rm_armada; t bigint := game.now_ms();
begin
  select * into g from game.rm_global where id = 1;
  if g.status in ('dipegang', 'lobi') and g.mulai_at is not null and t > game.rm_tenggat_ms() then
    perform game.rm_lepas('tenggat');
  end if;
  for a in select * from game.rm_armada where status = 'tempur' and t_akhir is not null and t > t_akhir + 3000 for update skip locked loop
    a := game.rm_pearl(a, a.t_akhir);
    if game.rm_sisa(a.musuh) = 0 then perform game.rm_selesai(a, 'menang'); else perform game.rm_selesai(a, 'kalah'); end if;
  end loop;
  -- lobi Gladi yang ditinggal lebih dari sehari dibatalkan
  update game.rm_armada set status = 'batal', ended_at = now() where gladi and status = 'lobi' and created_at < now() - interval '1 day';
end $$;
revoke all on function game.rm_cek() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Tampilan
-- ---------------------------------------------------------------------
create or replace function game.rm_anggota_json(p_armada text, p_viewer uuid) returns jsonb
language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('pub', m.pub, 'nama', m.nama, 'peran', m.peran, 'siap', m.siap,
           'online', game.rm_online(m.player_id), 'aku', m.player_id = p_viewer,
           'diKabut', game.rm_di(m.player_id, 'rm_kabut'), 'state', m.state)
           order by (m.peran = 'utama') desc, m.joined_at), '[]'::jsonb)
    from game.rm_anggota m where m.armada = p_armada
$$;

create or replace function game.rm_lot_used(p_pid uuid) returns int
language sql stable as $$ select coalesce((select used from game.rm_lot where player_id = p_pid and day_wib = game.hr_today()), 0) $$;

create or replace function game.rm_view(p_pid uuid) returns jsonb
language plpgsql as $$
declare g game.rm_global; q game.player_quests; a game.rm_armada; r jsonb := '{}'::jsonb; v_id text; v_step int;
  v_gl boolean := false; h record; t bigint := game.now_ms();
begin
  if p_pid is null then return null; end if;
  begin perform game.rm_cek(); exception when others then null; end;
  select * into g from game.rm_global where id = 1;
  select * into q from game.player_quests where player_id = p_pid and quest_id = 'rm';
  v_gl := game.rm_gladi(p_pid);

  -- Cerita (Kapten Utama / Gladi GM / calon yang memenuhi syarat)
  v_step := coalesce(q.step, 0);
  if (g.utama = p_pid and q.done_at is null) or (v_gl and q.done_at is null) then
    r := r || jsonb_build_object('peran', 'utama', 'step', v_step, 'ada', game.rm_ada(), 'd', game.rm_steps() -> v_step,
      'gladi', v_gl, 'tenggatMs', case when v_gl then null else game.rm_tenggat_ms() end);
  elsif q.player_id is null and game.rm_calon(p_pid) and game.rm_jejak_ok(p_pid) then
    r := r || jsonb_build_object('peran', 'calon', 'step', 0, 'ada', game.rm_ada(), 'd', game.rm_steps() -> 0);
  end if;

  -- Armada (lobi / tempur)
  v_id := game.rm_armada_aktif(p_pid);
  if v_id is not null then
    select * into a from game.rm_armada where id = v_id;
    r := r || jsonb_build_object('armada', jsonb_build_object('id', a.id, 'status', a.status, 'gladi', a.gladi,
      'utama', game.rm_nama(a.utama), 'akuUtama', a.utama = p_pid,
      'min', case when a.gladi then 1 else game.rm_k('RmMinKapten', 6)::int end, 'maks', game.rm_k('RmMaksKapten', 8)::int,
      'anggota', case when a.status = 'lobi' and (game.rm_di(p_pid, 'rm_kabut') or a.utama = p_pid or exists (select 1 from game.rm_anggota where armada = a.id and player_id = p_pid))
                      then game.rm_anggota_json(a.id, p_pid) else null end,
      'aku', exists (select 1 from game.rm_anggota where armada = a.id and player_id = p_pid),
      'genderangLagiMs', case when a.utama = p_pid and a.genderang_at is not null
        then greatest(0, (extract(epoch from a.genderang_at) * 1000)::bigint + (game.rm_k('RmGenderangMenit', 30) * 60000)::bigint - t) else 0 end,
      'tSinema', a.t_sinema, 'tTempur', a.t_tempur, 'tAkhir', a.t_akhir, 'now', t));
  end if;

  -- Hasil terakhir yang masih perlu ditampilkan (kartu hadiah tanpa tenggat; kartu kalah 3 hari)
  select a2.id, a2.status, a2.gladi, a2.ended_at, m.peran, m.terima, m.hadiah into h
    from game.rm_anggota m join game.rm_armada a2 on a2.id = m.armada
   where m.player_id = p_pid and a2.status in ('menang', 'kalah')
     and ((a2.status = 'menang' and not a2.gladi and not m.terima) or a2.ended_at > now() - interval '3 days')
   order by a2.ended_at desc limit 1;
  if h.id is not null then
    r := r || jsonb_build_object('hasil', jsonb_build_object('armada', h.id, 'hasil', h.status, 'gladi', h.gladi, 'peran', h.peran,
      'terima', h.terima, 'hadiah', case when h.status = 'menang' then h.hadiah else null end,
      'ended', (extract(epoch from h.ended_at) * 1000)::bigint));
  end if;

  -- Raja Minyak
  if g.pemenang = p_pid then
    r := r || jsonb_build_object('raja', jsonb_build_object('lotMax', game.rm_k('RmLotMaks', 10)::int, 'lotUsed', game.rm_lot_used(p_pid),
      'harga', game.honor_unit_price(p_pid, 'zentul', 'oli_hitam')));
  end if;

  if v_gl then r := r || jsonb_build_object('gm', jsonb_build_object('gladi', true, 'global', g.status)); end if;
  if r = '{}'::jsonb then return null; end if;
  return r || jsonb_build_object('now', t);
end $$;

-- ---------------------------------------------------------------------
-- Arena: konfigurasi per kapten
-- ---------------------------------------------------------------------
create or replace function game.rm_cfg_kapal(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare mx numeric; k numeric := 1;
begin
  begin mx := coalesce(game.voy_max_cond(p_pid), 100); exception when others then mx := 100; end;
  begin k := game.meriam_dmg_kali(p_pid); exception when others then k := 1; end;   -- Meriam Warlord x5 berlaku (K5)
  return jsonb_build_object('hp', least(4000, round(game.rm_k('RmHpKapten', 3000) + greatest(0, mx - 100) * 2)), 'dmg', round(greatest(10, game.rm_k('RmDmgKu', 88)) * k), 'kali', k);
end $$;

create or replace function game.rm_snap(a game.rm_armada, p_viewer uuid) returns jsonb
language sql stable as $$
  select jsonb_build_object('id', a.id, 'status', a.status, 'musuh', a.musuh, 'pearl', a.pearl_hp, 'now', game.now_ms(),
    'tAkhir', a.t_akhir, 'sisa', game.rm_sisa(a.musuh),
    'kapten', (select coalesce(jsonb_agg(jsonb_build_object('pub', m.pub, 'hp', m.hp, 'max', m.hpmax, 'state', m.state,
                 'pos', m.pos, 'posMs', m.pos_ms, 'dmg', round(m.dmg))), '[]'::jsonb) from game.rm_anggota m where m.armada = a.id))
$$;

create or replace function game.rm_arena(a game.rm_armada, p_viewer uuid) returns jsonb
language plpgsql stable as $$
declare n int := a.n; sk numeric := game.rm_skala(a.n) * game.rm_k('RmDmgMusuh', 1); me game.rm_anggota;
begin
  select * into me from game.rm_anggota where armada = a.id and player_id = p_viewer;
  return game.rm_snap(a, p_viewer) || jsonb_build_object(
    'seed', a.seed, 'tSinema', a.t_sinema, 'tTempur', a.t_tempur, 'gladi', a.gladi, 'n', n,
    'potret', a.potret, 'aku', me.pub,
    'cfg', jsonb_build_object('hpKu', me.hpmax, 'dmgKu', me.dmgku, 'rl', 2.6,
      'hpMax', jsonb_build_object('u', game.rm_k('RmHpUtama', 90000), 'a', game.rm_k('RmHpAdmiral', 15000), 'p', game.rm_k('RmHpPasukan', 800), 'pearl', game.rm_k('RmHpPearl', 4000)),
      'dmgMusuh', jsonb_build_object('p', round(game.rm_k('RmDmgPasukan', 22) * sk, 1), 'a', round(game.rm_k('RmDmgAdmiral', 36) * sk, 1),
                                     'u', round(game.rm_k('RmDmgUtama', 42) * game.rm_k('RmUtamaKali', 2) * sk, 1)),
      'pearlDps', game.rm_k('RmPearlDps', 30), 'bayangan', case when a.gladi then greatest(0, 6 - n) else 0 end));
end $$;

-- ---------------------------------------------------------------------
-- Aksi
-- ---------------------------------------------------------------------
create or replace function game.rm_lobi_bersih(p_armada text) returns void
language plpgsql as $$
declare m game.rm_anggota;
begin
  for m in select * from game.rm_anggota where armada = p_armada and peran <> 'utama' loop
    if not game.rm_online(m.player_id) or not game.rm_di(m.player_id, 'rm_kabut') then
      delete from game.rm_anggota where armada = p_armada and player_id = m.player_id;
    end if;
  end loop;
end $$;

create or replace function game.rm_buat_armada(p_pid uuid, p_gladi boolean) returns text
language plpgsql as $$
declare v_id text := 'rm' || substr(md5(gen_random_uuid()::text), 1, 10);
begin
  insert into game.rm_armada(id, utama, status, gladi, genderang_at, seed)
  values (v_id, p_pid, 'lobi', p_gladi, now(), 1 + floor(random() * 2000000000)::int);
  return v_id;
end $$;

create or replace function game.rm_act(p_pid uuid, a jsonb) returns jsonb
language plpgsql as $$
declare
  v_act text := lower(coalesce(game.arg(a, 0), 'status'));
  g game.rm_global; q game.player_quests; d jsonb; v_step int; v_want int; v_gl boolean;
  v_id text; ar game.rm_armada; m game.rm_anggota; v_n int; v_jd int := game.rm_k('RmJdButuh', 20)::int;
  t bigint := game.now_ms(); p jsonb; v_hits jsonb; e record; v_req numeric := 0; v_cap numeric; v_f numeric; v_el numeric;
  v_kena numeric; v_hp numeric; v_tot numeric := 0; v_free numeric; v_oli int; v_beri int; hd jsonb; v_used int; v_lots int;
  v_unit bigint; v_total bigint; v_me game.players; v_cfg jsonb; v_pot jsonb;
begin
  perform game.rm_cek();
  v_gl := game.rm_gladi(p_pid);

  if v_act = 'status' then return jsonb_build_object('rm', game.rm_view(p_pid)); end if;

  -- ===== Cerita langkah 1..6 =====
  if v_act = 'maju' then
    v_want := game.arg_int(a, 1);
    if game.in_transit(p_pid) then raise exception 'Merapat dulu di pelabuhan, Kapten.'; end if;
    select * into q from game.player_quests where player_id = p_pid and quest_id = 'rm';
    if q.player_id is null and not v_gl then
      -- Langkah 1: kunci global diambil di sini (siapa yang menekan lebih dulu)
      if not (game.rm_calon(p_pid) and game.rm_jejak_ok(p_pid)) then raise exception 'Unit K-11 sedang menyeduh kopi, Kapten. Tidak ada laporan.'; end if;
      select * into g from game.rm_global where id = 1 for update;
      if g.status <> 'terbuka' then raise exception 'Unit K-11 sedang menyeduh kopi, Kapten. Tidak ada laporan.'; end if;
      insert into game.player_quests(player_id, quest_id, step, data) values (p_pid, 'rm', 0, '{}'::jsonb);
      update game.rm_global set status = 'dipegang', utama = p_pid, mulai_at = now(), updated_at = now() where id = 1;
      select * into q from game.player_quests where player_id = p_pid and quest_id = 'rm';
    end if;
    select * into q from game.player_quests where player_id = p_pid and quest_id = 'rm' for update;
    if q.done_at is not null then raise exception 'Kisah ini sudah ditutup, Kapten.'; end if;
    if not v_gl then
      select * into g from game.rm_global where id = 1;
      if g.utama is distinct from p_pid then raise exception 'Kisah ini sudah ditutup, Kapten.'; end if;
    end if;
    v_step := q.step;
    if v_step >= game.rm_ada() then raise exception 'Kabut sudah dibuka. Berlayarlah ke sana, Kapten.'; end if;
    d := game.rm_steps() -> v_step;
    if v_want is null or v_want <> (d ->> 'n')::int then raise exception 'Ceritanya sudah bergeser, Kapten.'; end if;
    if game.current_city(p_pid) is distinct from (d ->> 'c') then raise exception 'Tidak ada yang perlu dibicarakan di sini, Kapten.'; end if;
    if coalesce((d ->> 'jd')::boolean, false) then
      if game.item_qty(p_pid, 'jackdaniels') < v_jd then
        raise exception 'Bang Togar menggeleng: "Dua puluh botol, Kapten. Kurang satu pun lidahku tetap kaku." (punyamu %)', game.item_qty(p_pid, 'jackdaniels');
      end if;
      perform game.adjust_inventory(p_pid, 'jackdaniels', -v_jd);
      perform game.log(p_pid, v_jd || ' JackDaniels diserahkan kepada Bang Togar.');
    end if;
    update game.player_quests set step = v_step + 1, updated_at = now(),
           data = coalesce(data, '{}'::jsonb) || jsonb_build_object('s' || (d ->> 'n'), t)
     where player_id = p_pid and quest_id = 'rm';
    -- Langkah 6: Ratu Marlya membuka kabut + Papan Armada
    if (d ->> 'n')::int = game.rm_ada() then
      v_id := game.rm_buat_armada(p_pid, v_gl);
      insert into game.rm_anggota(armada, player_id, pub, nama, peran, siap)
      values (v_id, p_pid, game.rm_pub(p_pid), game.rm_nama(p_pid), 'utama', false)
      on conflict do nothing;
      if not v_gl then
        update game.rm_global set status = 'lobi', armada = v_id, updated_at = now() where id = 1;
        perform game.sys_chat('Ratu Marlya', 'Genderang Moramora ditabuh. Para kapten diminta berkumpul di kabut di atas Otoland. Delapan kapal, satu tujuan. Kapten '
          || game.rm_nama(p_pid) || ' memimpin.');
      end if;
    end if;
    return jsonb_build_object('rm', game.rm_view(p_pid), 'maju', true, 'n', (d ->> 'n')::int);
  end if;

  -- ===== Hadiah & Lot (di luar armada aktif) =====
  if v_act = 'terima' then
    if not game.rm_di(p_pid, 'toogood') then raise exception 'Bagianmu menunggu di dermaga TooGood, Kapten.'; end if;
    select m2.* into m from game.rm_anggota m2 join game.rm_armada a2 on a2.id = m2.armada
     where m2.player_id = p_pid and a2.status = 'menang' and not a2.gladi and not m2.terima
     order by a2.ended_at desc limit 1 for update of m2;
    if m.player_id is null then raise exception 'Tidak ada peti yang menunggumu, Kapten.'; end if;
    hd := coalesce(m.hadiah, game.rm_hadiah(m.peran));
    if coalesce((hd ->> 'gold')::bigint, 0) > 0 then perform game.add_gold(p_pid, (hd ->> 'gold')::bigint); end if;
    if coalesce((hd ->> 'keping')::bigint, 0) > 0 then perform game.keping_add(p_pid, (hd ->> 'keping')::bigint, 'rm', 'Jalur Utara'); end if;
    v_oli := coalesce((hd ->> 'oli')::int, 0);
    v_free := greatest(0, floor(game.cargo_free(p_pid)));
    v_beri := least(v_oli, v_free::int);
    if v_beri > 0 then perform game.adjust_inventory(p_pid, 'oli_hitam', v_beri); end if;
    hd := hd || jsonb_build_object('oliMasuk', v_beri, 'titip', v_oli - v_beri);
    update game.rm_anggota set terima = true, hadiah = hd where armada = m.armada and player_id = p_pid;
    perform game.log(p_pid, 'Bagian dari armada Jalur Utara diterima di dermaga TooGood.');
    return jsonb_build_object('ok', true, 'hadiah', hd, 'rm', game.rm_view(p_pid),
      'newGold', (select gold from game.players where player_id = p_pid));
  end if;

  if v_act = 'titip' then   -- serahkan Oli yang tertahan karena palka penuh
    select m2.* into m from game.rm_anggota m2 join game.rm_armada a2 on a2.id = m2.armada
     where m2.player_id = p_pid and m2.terima and coalesce((m2.hadiah ->> 'titip')::int, 0) > 0 order by a2.ended_at desc limit 1 for update of m2;
    if m.player_id is null then return jsonb_build_object('ok', true, 'beri', 0); end if;
    v_free := greatest(0, floor(game.cargo_free(p_pid)));
    v_beri := least((m.hadiah ->> 'titip')::int, v_free::int);
    if v_beri > 0 then
      perform game.adjust_inventory(p_pid, 'oli_hitam', v_beri);
      update game.rm_anggota set hadiah = hadiah || jsonb_build_object('titip', (hadiah ->> 'titip')::int - v_beri) where armada = m.armada and player_id = p_pid;
      perform game.log(p_pid, 'Titipan Oli Hitam dari armada Jalur Utara: ' || v_beri || ' masuk palka.');
    end if;
    return jsonb_build_object('ok', true, 'beri', v_beri, 'rm', game.rm_view(p_pid));
  end if;

  if v_act = 'lot' then
    select * into g from game.rm_global where id = 1;
    if g.pemenang is distinct from p_pid then raise exception 'Aksi tidak dikenal.'; end if;
    if not game.rm_di(p_pid, 'zentul') then raise exception 'Lot Raja Minyak hanya ada di Zentul, Kapten.'; end if;
    v_lots := game.arg_int(a, 1);
    if v_lots is null or v_lots <= 0 or v_lots > 100 then raise exception 'Jumlah lot tidak valid.'; end if;
    insert into game.rm_lot(player_id, day_wib, used) values (p_pid, game.hr_today(), 0) on conflict do nothing;
    select used into v_used from game.rm_lot where player_id = p_pid and day_wib = game.hr_today() for update;
    if v_used + v_lots > game.rm_k('RmLotMaks', 10) then raise exception 'Jatah Lot Raja Minyak hari ini tinggal % lot.', greatest(0, game.rm_k('RmLotMaks', 10)::int - v_used); end if;
    v_me := game.me(true);
    v_unit := game.honor_unit_price(p_pid, 'zentul', 'oli_hitam');
    v_total := v_unit * v_lots;
    if v_me.gold < v_total then raise exception 'Gold tidak cukup. Butuh %, kamu punya %.', v_total, v_me.gold; end if;
    if v_lots > game.cargo_free(p_pid) then raise exception 'Kapasitas cargo tidak cukup. Sisa %.', trim_scale(greatest(0, game.cargo_free(p_pid))); end if;
    update game.players set gold = gold - v_total where player_id = p_pid;
    perform game.adjust_inventory(p_pid, 'oli_hitam', v_lots);
    perform game.inv_add_cost(p_pid, 'oli_hitam', v_lots, v_total);
    update game.inventory set src_city = 'zentul' where player_id = p_pid and item_id = 'oli_hitam';
    update game.rm_lot set used = used + v_lots where player_id = p_pid and day_wib = game.hr_today();
    perform game.log(p_pid, 'Lot Raja Minyak: ' || v_lots || ' Oli Hitam for ' || v_total || ' gold.');
    return jsonb_build_object('ok', true, 'lots', v_lots, 'totalCost', v_total, 'unitPrice', v_unit, 'newGold', v_me.gold - v_total, 'rm', game.rm_view(p_pid));
  end if;

  -- ===== Armada =====
  v_id := coalesce(nullif(game.arg(a, 1), ''), game.rm_armada_aktif(p_pid));
  if v_act in ('gabung', 'keluar', 'siap', 'keluarkan', 'genderang', 'serbu', 'arena', 'hit', 'lihat') then
    if v_id is null then raise exception 'Kabut sudah tersibak, Kapten.'; end if;
    select * into ar from game.rm_armada where id = v_id for update;
    if not found then raise exception 'Kabut sudah tersibak, Kapten.'; end if;
    if ar.gladi and ar.utama <> p_pid and not exists (select 1 from game.rm_anggota where armada = ar.id and player_id = p_pid) and v_act <> 'gabung' then
      raise exception 'Aksi tidak dikenal.';
    end if;
  end if;

  if v_act = 'gabung' then
    if ar.status <> 'lobi' then raise exception 'Armada sudah berangkat, Kapten.'; end if;
    if game.rm_armada_aktif(p_pid) is distinct from ar.id and not ar.gladi then raise exception 'Pelikan Ratu Marlya memiringkan kepala: laut ini belum mengenal namamu.'; end if;
    if ar.gladi and not game.is_gm(p_pid) and not game.rm_pengikut_ok(p_pid) then raise exception 'Aksi tidak dikenal.'; end if;
    if not game.rm_di(p_pid, 'rm_kabut') then raise exception 'Papan Armada ada di Kabut Genderang, Kapten.'; end if;
    if game.dt_raid_of(p_pid) is not null or game.th_raid_of(p_pid) is not null then raise exception 'Kau masih tercatat di armada lain.'; end if;
    if exists (select 1 from game.rm_anggota where armada = ar.id and player_id = p_pid) then return jsonb_build_object('rm', game.rm_view(p_pid)); end if;
    perform game.rm_lobi_bersih(ar.id);
    select count(*) into v_n from game.rm_anggota where armada = ar.id;
    if v_n >= game.rm_k('RmMaksKapten', 8) then raise exception 'Papan Armada sudah penuh, Kapten.'; end if;
    insert into game.rm_anggota(armada, player_id, pub, nama, peran) values (ar.id, p_pid, game.rm_pub(p_pid), game.rm_nama(p_pid), 'ikut');
    return jsonb_build_object('rm', game.rm_view(p_pid));

  elsif v_act = 'keluar' then
    if ar.status <> 'lobi' then raise exception 'Armada sudah berangkat, Kapten.'; end if;
    if ar.utama = p_pid then raise exception 'Kau yang memimpin armada ini, Kapten.'; end if;
    delete from game.rm_anggota where armada = ar.id and player_id = p_pid;
    return jsonb_build_object('rm', game.rm_view(p_pid));

  elsif v_act = 'siap' then
    if ar.status <> 'lobi' then raise exception 'Armada sudah berangkat, Kapten.'; end if;
    if not game.rm_di(p_pid, 'rm_kabut') then raise exception 'Merapat dulu di Kabut Genderang, Kapten.'; end if;
    if ar.utama = p_pid and not exists (select 1 from game.rm_anggota where armada = ar.id and player_id = p_pid) then
      insert into game.rm_anggota(armada, player_id, pub, nama, peran) values (ar.id, p_pid, game.rm_pub(p_pid), game.rm_nama(p_pid), 'utama');
    end if;
    update game.rm_anggota set siap = lower(coalesce(game.arg(a, 2), 'true')) in ('1', 'true', 'on'), pub = game.rm_pub(p_pid)
     where armada = ar.id and player_id = p_pid;
    if not found then raise exception 'Kau belum bergabung, Kapten.'; end if;
    return jsonb_build_object('rm', game.rm_view(p_pid));

  elsif v_act = 'keluarkan' then
    if ar.utama <> p_pid then raise exception 'Hanya pemimpin armada yang bisa melakukannya.'; end if;
    if ar.status <> 'lobi' then raise exception 'Armada sudah berangkat, Kapten.'; end if;
    delete from game.rm_anggota where armada = ar.id and pub = game.arg(a, 2) and peran <> 'utama';
    return jsonb_build_object('rm', game.rm_view(p_pid));

  elsif v_act = 'genderang' then
    if ar.utama <> p_pid then raise exception 'Hanya pemimpin armada yang bisa melakukannya.'; end if;
    if ar.status <> 'lobi' then raise exception 'Armada sudah berangkat, Kapten.'; end if;
    if ar.genderang_at is not null and now() < ar.genderang_at + make_interval(mins => game.rm_k('RmGenderangMenit', 30)::int) then
      raise exception 'Pelikan Marlya masih terbang membawa kabar sebelumnya, Kapten.';
    end if;
    update game.rm_armada set genderang_at = now() where id = ar.id;
    if not ar.gladi then
      select count(*) into v_n from game.rm_anggota where armada = ar.id;
      perform game.sys_chat('Ratu Marlya', 'Genderang ditabuh lagi di atas Otoland. Kapten ' || game.rm_nama(p_pid) || ' masih menunggu. '
        || v_n || ' dari ' || game.rm_k('RmMaksKapten', 8)::int || ' kapal sudah berkumpul.');
    end if;
    return jsonb_build_object('rm', game.rm_view(p_pid));

  elsif v_act = 'serbu' then
    if ar.utama <> p_pid then raise exception 'Hanya pemimpin armada yang bisa memberi aba-aba.'; end if;
    if ar.status <> 'lobi' then raise exception 'Armada sudah berangkat, Kapten.'; end if;
    perform game.rm_lobi_bersih(ar.id);
    if not exists (select 1 from game.rm_anggota where armada = ar.id and player_id = p_pid) then raise exception 'Tekan Siap dulu, Kapten.'; end if;
    select count(*) into v_n from game.rm_anggota where armada = ar.id;
    v_used := (case when ar.gladi then 1 else game.rm_k('RmMinKapten', 6)::int end);
    if v_n < v_used then
      raise exception 'Armada belum cukup. Butuh minimal % kapten.', v_used;
    end if;
    if exists (select 1 from game.rm_anggota where armada = ar.id and (not siap or not game.rm_di(player_id, 'rm_kabut') or not game.rm_online(player_id))) then
      raise exception 'Belum semua kapten siap di kabut.';
    end if;
    -- potret armada & bekal tempur
    for m in select * from game.rm_anggota where armada = ar.id loop
      v_cfg := game.rm_cfg_kapal(m.player_id);
      update game.rm_anggota set hp = (v_cfg ->> 'hp')::numeric, hpmax = (v_cfg ->> 'hp')::numeric, dmgku = (v_cfg ->> 'dmg')::numeric,
             state = 'in', dmg = 0, kena_ms = null, pos = null, pos_ms = null
       where armada = ar.id and player_id = m.player_id;
    end loop;
    select coalesce(jsonb_agg(jsonb_build_object('pub', m2.pub, 'nama', m2.nama, 'peran', m2.peran,
             'kapal', (select coalesce(nullif(ship_name, ''), 'Kapal') from game.ships where player_id = m2.player_id),
             'look', (select game.ship_visual(m2.player_id)), 'hp', m2.hpmax) order by (m2.peran = 'utama') desc, m2.joined_at), '[]'::jsonb)
      into v_pot from game.rm_anggota m2 where m2.armada = ar.id;
    update game.rm_armada set status = 'tempur', n = v_n, potret = v_pot, musuh = game.rm_musuh_awal(),
           pearl_hp = game.rm_k('RmHpPearl', 4000), pearl_ms = null,
           t_sinema = t + 4000,
           t_tempur = t + 4000 + ((game.rm_k('RmSinemaDetik', 14) + game.rm_k('RmJedaDetik', 3)) * 1000)::bigint,
           t_akhir = t + 4000 + ((game.rm_k('RmSinemaDetik', 14) + game.rm_k('RmJedaDetik', 3) + game.rm_k('RmTempurDetik', 900)) * 1000)::bigint
     where id = ar.id returning * into ar;
    if not ar.gladi then update game.rm_global set status = 'tempur', updated_at = now() where id = 1; end if;
    for m in select * from game.rm_anggota where armada = ar.id loop
      begin perform game.mp_rt('player:' || m.pub, 'rm', jsonb_build_object('armada', ar.id, 'serbu', true)); exception when others then null; end;
    end loop;
    return jsonb_build_object('rm', game.rm_view(p_pid), 'arena', game.rm_arena(ar, p_pid));

  elsif v_act = 'arena' then
    if not exists (select 1 from game.rm_anggota where armada = ar.id and player_id = p_pid) then raise exception 'Aksi tidak dikenal.'; end if;
    if ar.status = 'lobi' then raise exception 'Armada belum berangkat, Kapten.'; end if;
    return jsonb_build_object('arena', game.rm_arena(ar, p_pid));

  elsif v_act = 'lihat' then
    return jsonb_build_object('snap', game.rm_snap(ar, p_pid));

  elsif v_act = 'hit' then
    -- ['hit', armada, {h:{eid:dmg}, hp, mundur, pos}]
    select * into m from game.rm_anggota where armada = ar.id and player_id = p_pid for update;
    if m.player_id is null then raise exception 'Aksi tidak dikenal.'; end if;
    if ar.status <> 'tempur' then return jsonb_build_object('snap', game.rm_snap(ar, p_pid)); end if;
    p := coalesce(game.arg_json(a, 2), '{}'::jsonb);
    if jsonb_typeof(p -> 'pos') = 'object' then update game.rm_anggota set pos = p -> 'pos', pos_ms = t where armada = ar.id and player_id = p_pid; end if;
    ar := game.rm_pearl(ar, least(t, ar.t_akhir));
    if m.state = 'in' and t >= ar.t_tempur - 2000 and t <= ar.t_akhir + 3000 then
      v_hits := case when jsonb_typeof(p -> 'h') = 'object' then p -> 'h' else '{}'::jsonb end;
      for e in select key, value from jsonb_each_text(v_hits) loop
        if (ar.musuh ? e.key) and e.value ~ '^[0-9]+(\.[0-9]+)?$' then v_req := v_req + least(1e6, e.value::numeric); end if;
      end loop;
      -- pagar DPS: dua lambung, isi ulang 2,6 dtk, +35% kelonggaran (fase & variasi), + ledakan awal
      v_el := least(30, greatest(0, (t - greatest(ar.t_tempur, coalesce(m.kena_ms, ar.t_tempur))) / 1000.0));
      v_cap := m.dmgku * 2 / 2.6 * 1.35 * v_el + m.dmgku * 2.2;
      if ar.gladi then v_cap := v_cap * (1 + greatest(0, 6 - ar.n)); end if;   -- kapten bayangan Gladi
      v_f := case when v_req > v_cap and v_req > 0 then v_cap / v_req else 1 end;
      for e in select key, value from jsonb_each_text(v_hits) loop
        if not (ar.musuh ? e.key) or e.value !~ '^[0-9]+(\.[0-9]+)?$' then continue; end if;
        v_hp := (ar.musuh ->> e.key)::numeric;
        if v_hp <= 0 then continue; end if;
        v_kena := least(v_hp, least(1e6, e.value::numeric) * v_f * game.rm_def(ar.musuh, e.key));
        ar.musuh := jsonb_set(ar.musuh, array[e.key], to_jsonb(round(v_hp - v_kena, 1)));
        v_tot := v_tot + v_kena;
      end loop;
      v_hp := least(m.hp, greatest(0, coalesce(nullif(p ->> 'hp', '')::numeric, m.hp)));
      update game.rm_anggota set dmg = dmg + v_tot, kena_ms = t, hp = v_hp,
             state = case when v_hp <= 0 or coalesce((p ->> 'mundur')::boolean, false) then 'mundur' else 'in' end
       where armada = ar.id and player_id = p_pid;
    end if;
    update game.rm_armada set musuh = ar.musuh, pearl_ms = ar.pearl_ms where id = ar.id;
    if game.rm_sisa(ar.musuh) = 0 then
      ar := game.rm_selesai(ar, 'menang');
    elsif t > ar.t_akhir or not exists (select 1 from game.rm_anggota where armada = ar.id and state = 'in') then
      ar := game.rm_selesai(ar, 'kalah');
    end if;
    select * into ar from game.rm_armada where id = ar.id;
    return jsonb_build_object('snap', game.rm_snap(ar, p_pid));
  end if;

  raise exception 'Aksi tidak dikenal.';
end $$;
revoke all on function game.rm_act(uuid, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Alat GM
--   gm_status · gm_gladi '1'|'0' · gm_langkah n (Gladi saja) · gm_batal (lepas Kapten Utama, tanpa pindah kota)
-- ---------------------------------------------------------------------
create or replace function game.rm_gm_status() returns jsonb
language sql stable as $$
  select jsonb_build_object('global', to_jsonb(g) - 'tercoret' || jsonb_build_object('tercoret', (select coalesce(jsonb_agg(game.rm_nama(x)), '[]'::jsonb) from unnest(g.tercoret) x),
           'utamaNama', game.rm_nama(g.utama), 'pemenangNama', game.rm_nama(g.pemenang), 'tenggatMs', game.rm_tenggat_ms()),
         'henti', game.premium_henti('oli_hitam'), 'open', game.cfg('RmOpen'),
         'armada', (select to_jsonb(a) - 'potret' from game.rm_armada a where a.id = g.armada))
    from game.rm_global g where id = 1
$$;

create or replace function game.rm_gm_act(p_pid uuid, a jsonb) returns jsonb
language plpgsql as $$
declare v_act text := lower(coalesce(game.arg(a, 0), '')); v_n int; v_on boolean; ar game.rm_armada;
begin
  if not game.is_gm(p_pid) then raise exception 'Aksi tidak dikenal.'; end if;
  if v_act = 'gm_gladi' then
    v_on := lower(coalesce(game.arg(a, 1), '')) in ('1', 'true', 'on');
    if v_on then
      insert into game.player_quests(player_id, quest_id, step, data) values (p_pid, 'rm', 0, '{"gladi": true}'::jsonb)
      on conflict (player_id, quest_id) do update set step = 0, done_at = null, updated_at = now(), data = '{"gladi": true}'::jsonb;
    else
      for ar in select * from game.rm_armada where utama = p_pid and gladi and status in ('lobi', 'tempur') loop
        update game.rm_armada set status = 'batal', ended_at = now() where id = ar.id;
      end loop;
      delete from game.player_quests where player_id = p_pid and quest_id = 'rm';
    end if;
  elsif v_act = 'gm_langkah' then
    if not game.rm_gladi(p_pid) then raise exception 'Nyalakan Gladi dulu.'; end if;
    v_n := game.arg_int(a, 1);
    if v_n is null or v_n < 1 or v_n > game.rm_ada() + 1 then raise exception 'Langkah 1 sampai %.', game.rm_ada() + 1; end if;
    update game.rm_armada set status = 'batal', ended_at = now() where utama = p_pid and gladi and status in ('lobi', 'tempur');
    update game.player_quests set step = v_n - 1, done_at = null, updated_at = now(), data = '{"gladi": true}'::jsonb where player_id = p_pid and quest_id = 'rm';
    if v_n - 1 >= game.rm_ada() then
      insert into game.rm_anggota(armada, player_id, pub, nama, peran) values (game.rm_buat_armada(p_pid, true), p_pid, game.rm_pub(p_pid), game.rm_nama(p_pid), 'utama');
    end if;
  elsif v_act = 'gm_batal' then
    perform game.rm_lepas('gm');
  elsif v_act <> 'gm_status' then
    raise exception 'Aksi tidak dikenal.';
  end if;
  return jsonb_build_object('ok', true, 'gm', game.rm_gm_status(), 'rm', game.rm_view(p_pid));
end $$;
revoke all on function game.rm_gm_act(uuid, jsonb) from public, anon, authenticated;

create or replace function public.api_rm(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), 'status'));
begin
  if v_pid is null then raise exception 'Aksi tidak dikenal.'; end if;
  if v_act like 'gm\_%' then return game.rm_gm_act(v_pid, a); end if;
  return game.rm_act(v_pid, a);
end $$;
select game.expose('api_rm');

-- Alat SQL GM: buka kembali pemicu (mis. setelah uji); TIDAK mengubah hadiah yang sudah diterima.
create or replace function game.admin_rm(p_aksi text) returns jsonb
language plpgsql as $$
begin
  if p_aksi = 'batal' then perform game.rm_lepas('gm');
  elsif p_aksi = 'reset' then
    update game.rm_armada set status = 'batal', ended_at = now() where status in ('lobi', 'tempur') and not gladi;
    update game.rm_global set status = 'terbuka', utama = null, mulai_at = null, armada = null, tercoret = '{}', pemenang = null, updated_at = now() where id = 1;
  elsif p_aksi <> 'status' then raise exception 'Aksi: status | batal | reset';
  end if;
  return game.rm_gm_status();
end $$;
revoke all on function game.admin_rm(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Realtime: kanal privat 'rm:<armada>' untuk posisi kapten (hanya anggota armada yang sedang tempur)
-- ---------------------------------------------------------------------
create or replace function public.mt_rt_rm_ok(p_topic text) returns boolean
language plpgsql stable security definer set search_path = game, public as $$
begin
  if auth.uid() is null or p_topic is null or p_topic not like 'rm:%' then return false; end if;
  return exists (select 1 from game.rm_armada a join game.rm_anggota m on m.armada = a.id
                  where a.id = substr(p_topic, 4) and a.status = 'tempur' and m.player_id = auth.uid());
end $$;
revoke all on function public.mt_rt_rm_ok(text) from public;
revoke all on function public.mt_rt_rm_ok(text) from anon;
grant execute on function public.mt_rt_rm_ok(text) to authenticated;

create or replace function public.mt_rt_can_read(p_topic text) returns boolean
language plpgsql stable security definer set search_path = game, public as $$
declare v_pub text;
begin
  if auth.uid() is null or p_topic is null then return false; end if;
  if p_topic = 'chat:global' or p_topic like 'chat:city:%' then return true; end if;
  if p_topic like 'player:%' then
    select pub into v_pub from game.mp_presence where player_id = auth.uid();
    return v_pub is not null and p_topic = 'player:' || v_pub;
  end if;
  if p_topic like 'duel:%' then return public.mt_rt_duel_ok(p_topic); end if;
  if p_topic like 'raid:%' then return public.mt_rt_raid_ok(p_topic); end if;
  if p_topic like 'pacu:%' then return public.mt_rt_pacu_ok(p_topic); end if;
  if p_topic like 'rm:%' then return public.mt_rt_rm_ok(p_topic); end if;
  return false;
end $$;
revoke all on function public.mt_rt_can_read(text) from public;
revoke all on function public.mt_rt_can_read(text) from anon;
grant execute on function public.mt_rt_can_read(text) to authenticated;

do $$
begin
  if to_regclass('realtime.messages') is not null then
    execute 'drop policy if exists "marantau kirim rm" on realtime.messages';
    execute 'create policy "marantau kirim rm" on realtime.messages for insert to authenticated '
         || 'with check (realtime.messages.extension = ''broadcast'' and public.mt_rt_rm_ok(realtime.topic()))';
  end if;
exception when others then
  raise warning 'Kebijakan kirim rm tidak terpasang (relay RPC tetap jalan): %', sqlerrm;
end $$;
