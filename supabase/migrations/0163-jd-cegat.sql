-- =====================================================================
-- 0163 · Murka Jhonpeace dandy · Fase B: cegatan perwira + titik Colosseum
--   Rancangan: KONSEP-Murka-Jhonpeace-Dandy.md §7 (cegatan), §3 (fase), §6 (titik peta); NASKAH §7 (S1, S2) dan §10 (perwira).
--
--   Cegatan:
--     game.voy_roll_encounter  -> pembungkus terluar (_jd). Urutan: bos quest dulu (tidak disentuh) -> cegatan JD -> rantai lama.
--       Bila JD mencegat, rantai lama (Ragam Lawan, monster S5, ...) tidak dijalankan: satu encounter per kedatangan.
--     game.voy_resolve_round   -> pembungkus (_jd), hanya untuk encounter jd:true:
--       suap (harga JD, Tuan Ruyung menolak, Madam Rante + denda muatan 10%), runding (hanya peserta),
--       serangan balasan = % kondisi maks (pola 0114) dan PAGAR HARIAN keras (jd_cegat_hari).
--     game.treasure_drop       -> pembungkus (_jd): kemenangan atas perwira tanpa peta harta.
--     game.quest_combat_end    -> pembungkus (_jd): mencatat cegat/menang/kalah per hari (kait untuk Papan Buruan, Fase C).
--   Titik peta:
--     jd_colosseum "Panggung Agung" (tersembunyi, tampil untuk semua sejak JdMulai). Berlayar boleh; tanpa izin kapal diusir
--     ke pelabuhan asal (S2). Izin = game.jd_izin_col(pid), baru dipasang Fase C+ (sekarang selalu false).
--     game.spot_city / city_open / player_unlocks / quest_arrival_redirect -> pembungkus (_jd), pola 0139.
--   jd_view diperluas: cine.muncul (S1), usirAt (S2), cukup (pagar harian tercapai). Tanpa hadiah, jumlah, atau petunjuk hadiah.
--
--   Aturan: semua jam lewat game.jd_now(); tanggal dan angka di game.config; JdOn=0 mematikan semuanya (gagal-terbuka).
--   Aman diulang (penjaga: rename hanya bila fungsi yang ada bukan pembungkus kita).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Konfigurasi (nilai awal; disetel simulasi tools/sim-jd-cegat.js)
-- ---------------------------------------------------------------------
insert into game.config(key, value) values
  ('JdCegatTinggi',  '80'),                                          -- % dasar fase cegat1 (20-24 Des, 26 Des sampai lumbung putus)
  ('JdCegatRendah',  '50'),                                          -- % dasar fase cegat2 dan serbu
  ('JdCegatTier',    '0:0.3,1:0.5,2:0.75,3:0.9,4:1,5:1,6:1'),       -- pengali peluang menurut tier kapal (0..6)
  ('JdBatasKondisi', '0:15,1:25,2:35,3:50,4:50,5:50,6:50'),         -- pagar harian: % kondisi maks yang boleh hilang per hari WIB
  ('JdRuteAman',     'rm_kabut'),                                   -- kota yang tidak dijaga (asal atau tujuan); Black Pearl TooGood dicek terpisah
  ('JdSuapDasar',    '2000'),                                       -- harga suap dasar (gold)
  ('JdHpTier',       '0:0.6,1:0.7,2:0.8,3:0.9,4:1,5:1,6:1'),        -- pengali HP perwira menurut tier
  ('JdBobotGs',      '0:100,1:100,2:70,3:40,4:20,5:20,6:10'),       -- bobot kemunculan Gagak Sorak menurut tier
  ('JdBobotMr',      '0:0,1:0,2:30,3:45,4:45,5:45,6:35'),           -- Madam Rante
  ('JdBobotTr',      '0:0,1:0,2:0,3:15,4:35,5:35,6:55'),            -- Tuan Ruyung
  ('JdDmgDasar',     '140'),                                        -- damage rata-rata satu tembakan kapal tier 1 (x pengali meriam)
  ('JdPerwiraPaksa', ''),                                           -- '' acak berbobot · gs / mr / tr paksa satu perwira (uji & darurat)
  ('JdSalt',         md5('jd-' || clock_timestamp()::text || random()::text))  -- garam hash pemilihan perwira
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- Tabel
-- ---------------------------------------------------------------------
create table if not exists game.jd_perwira (
  id          text primary key,
  nama        text not null,
  pangkat_nama text not null,
  kapal       text not null,
  pangkat     int  not null,        -- 1 Squadron Commander · 2 Rear-Admiral · 3 Vice-Admiral (juga poin Papan Buruan, Fase C)
  hp          int  not null,        -- HP dasar (dikali JdHpTier)
  atk         numeric not null,     -- % kondisi maks per ronde
  suap        numeric not null,     -- pengali JdSuapDasar; 0 = menolak
  pembuka     text not null,        -- NASKAH §10
  menang_atas text not null,        -- perwira menang atas pemain
  kalah       text not null         -- perwira kalah
);
alter table game.jd_perwira enable row level security;

insert into game.jd_perwira(id, nama, pangkat_nama, kapal, pangkat, hp, atk, suap, pembuka, menang_atas, kalah) values
  ('gs', 'Gagak Sorak', 'Squadron Commander', 'Gagak Kelabu', 1, 450, 5, 1,
    'Tepuk tangan buat Gagak!',
    'Tuan Dandy bilang tiap kapal rusak itu satu sorak. Kau memberiku banyak.',
    'Aduh! Tuan Dandy... ia tak akan suka ini.'),
  ('mr', 'Madam Rante', 'Rear-Admiral', 'Rantai Kelabu', 2, 1100, 8, 2,
    'Aku tak suka berteriak. Menyerahlah dengan tenang.',
    'Dengan tenang, bukan?',
    'Rantai pun bisa putus. Aku baru tahu.'),
  ('tr', 'Tuan Ruyung', 'Vice-Admiral', 'Taring Utara', 3, 2300, 12, 0,
    'Maaf, Kapten. Aku punya majikan.',
    'Maaf.',
    'Cabis... turunlah dari panggung. Kami sudah melihatmu.')
on conflict (id) do nothing;

-- pagar harian + hitungan cegatan per kapten per hari WIB
create table if not exists game.jd_cegat_hari (
  player_id     uuid not null references game.players(player_id) on delete cascade on update cascade,
  hari          date not null,
  kondisi_hilang numeric not null default 0,
  cegat         int not null default 0,
  menang        int not null default 0,
  kalah         int not null default 0,
  primary key (player_id, hari)
);
alter table game.jd_cegat_hari enable row level security;

-- terakhir kali kapten diusir dari Panggung Agung (pemicu S2 di klien)
create table if not exists game.jd_usir (
  player_id uuid primary key references game.players(player_id) on delete cascade on update cascade,
  at_ms     bigint not null,
  n         int not null default 1
);
alter table game.jd_usir enable row level security;

-- ---------------------------------------------------------------------
-- Bantu: peta "k:v,k:v" dari config, tier kapal 0..6, peserta
-- ---------------------------------------------------------------------
create or replace function game.jd_peta(p_key text, p_def text, p_k int) returns numeric
language plpgsql stable as $$
declare t text; x text; r numeric;
begin
  foreach t in array array[coalesce(game.cfg(p_key), ''), p_def] loop
    begin
      for x in select unnest(string_to_array(replace(t, ' ', ''), ',')) loop
        if split_part(x, ':', 1) = p_k::text then
          r := split_part(x, ':', 2)::numeric;
          return r;
        end if;
      end loop;
    exception when others then null;   -- teks config rusak: pakai bawaan
    end;
  end loop;
  return 0;
end $$;

-- tier 0..6: 0 = kapal belum ber-upgrade (jumlah level < 4) · 1..5 = Tier kapal · Black Pearl = 5 · Warlord lengkap = 6
create or replace function game.jd_tier(p_pid uuid) returns int
language plpgsql stable as $$
declare j jsonb; tn int; s int;
begin
  if game.ship_legend(p_pid) = 'pearl' then return 5; end if;
  j := game.ship_json(p_pid);
  if j is null then return 0; end if;
  tn := coalesce((j ->> 'TierNum')::int, 1);
  if tn >= 6 then return 6; end if;
  s := coalesce((j ->> 'UpgradeLevelSum')::int, 0);
  if s < 4 then return 0; end if;
  return least(5, tn);
end $$;

-- peserta = sudah menekan "Dengar kabar dari utara" (Bab 1.1, Fase C). Sebelum itu tak ada baris, jadi false.
create or replace function game.jd_peserta_ya(p_pid uuid) returns boolean
language sql stable as $$
  select exists (select 1 from game.player_quests where player_id = p_pid and quest_id = 'jd' and step >= 1)
$$;

-- pagar harian mutlak (poin kondisi, bilangan bulat) untuk kapten ini
create or replace function game.jd_pagar(p_pid uuid) returns numeric
language sql stable as $$
  select floor(game.jd_peta('JdBatasKondisi', '0:15,1:25,2:35,3:50,4:50,5:50,6:50', game.jd_tier(p_pid)) / 100.0
               * game.voy_max_cond(p_pid))
$$;

create or replace function game.jd_hilang_hari(p_pid uuid) returns numeric
language sql stable as $$
  select coalesce((select kondisi_hilang from game.jd_cegat_hari where player_id = p_pid and hari = game.jd_hari()), 0)
$$;

-- pagar hari ini sudah tercapai? (klien menampilkan satu baris, tanpa angka)
create or replace function game.jd_cukup(p_pid uuid) returns boolean
language plpgsql stable as $$
begin
  if game.jd_fase() not in ('cegat1', 'cegat2', 'serbu') then return false; end if;
  return game.jd_hilang_hari(p_pid) >= game.jd_pagar(p_pid);
exception when others then
  return false;
end $$;

-- rute yang tidak dijaga: asal/tujuan di JdRuteAman (Kabut Genderang), Black Pearl TooGood (kapal pinjaman), titik laut quest, era lampau
create or replace function game.jd_rute_aman(p_pid uuid, p_asal text, p_tujuan text) returns boolean
language plpgsql stable as $$
declare lst text[] := string_to_array(replace(coalesce(game.cfg('JdRuteAman'), 'rm_kabut'), ' ', ''), ',');
begin
  if p_asal = any (lst) or p_tujuan = any (lst) then return true; end if;
  if game.ship_legend(p_pid) = 'pearl' then return true; end if;
  if game.spot_city(p_tujuan) then return true; end if;
  begin
    if coalesce(game.pasir_era(p_pid), 'kini') <> 'kini' then return true; end if;
  exception when others then null;
  end;
  begin
    if game.dt_spot(p_pid, p_tujuan) then return true; end if;
  exception when others then null;
  end;
  return false;
end $$;

-- boleh dicegat? (KONSEP §7.2). Peluang dihitung terpisah.
create or replace function game.jd_boleh_cegat(p_pid uuid, p_asal text, p_tujuan text) returns boolean
language plpgsql stable as $$
begin
  if game.jd_fase() not in ('cegat1', 'cegat2', 'serbu') then return false; end if;   -- 25 Des (tenang) ikut tersaring di sini
  if p_asal is not distinct from p_tujuan then return false; end if;                  -- kapal dibelokkan kembali ke asal (tujuan tertutup): tidak ada pelayaran untuk dicegat
  if game.s5_di_seberang(p_pid) or game.s5_city(p_tujuan) then return false; end if;
  if game.jd_rute_aman(p_pid, p_asal, p_tujuan) then return false; end if;
  if game.jd_hilang_hari(p_pid) >= game.jd_pagar(p_pid) then return false; end if;    -- pagar harian
  return true;
end $$;

-- peluang cegat (persen) = dasar fase x pengali tier
create or replace function game.jd_peluang(p_pid uuid) returns numeric
language plpgsql stable as $$
declare f text := game.jd_fase(); dasar numeric;
begin
  if f = 'cegat1' then dasar := game.cfg_num('JdCegatTinggi', 80);
  elsif f in ('cegat2', 'serbu') then dasar := game.cfg_num('JdCegatRendah', 50);
  else return 0;
  end if;
  return dasar * game.jd_peta('JdCegatTier', '0:0.3,1:0.5,2:0.75,3:0.9,4:1,5:1,6:1', game.jd_tier(p_pid));
end $$;

-- pilih perwira: bobot menurut tier + hash deterministik bergaram (pola ragam_hash)
create or replace function game.jd_pilih_perwira(p_pid uuid, p_tujuan text, p_tier int) returns text
language plpgsql stable as $$
declare f text := lower(btrim(coalesce(game.cfg('JdPerwiraPaksa'), ''))); a numeric; b numeric; c numeric; tot numeric; u numeric;
begin
  if f in ('gs', 'mr', 'tr') then return f; end if;
  a := game.jd_peta('JdBobotGs', '0:100,1:100,2:70,3:40,4:20,5:20,6:10', p_tier);
  b := game.jd_peta('JdBobotMr', '0:0,1:0,2:30,3:45,4:45,5:45,6:35', p_tier);
  c := game.jd_peta('JdBobotTr', '0:0,1:0,2:0,3:15,4:35,5:35,6:55', p_tier);
  tot := a + b + c;
  if tot <= 0 then return 'gs'; end if;
  u := game.ragam_hash(coalesce(game.cfg('JdSalt'), 'jd'), p_pid, p_tujuan, game.jd_now() / 1000, 'jd-perwira') * tot;
  return case when u < a then 'gs' when u < a + b then 'mr' else 'tr' end;
end $$;

-- ---------------------------------------------------------------------
-- Bentuk encounter (pola s5_monster_enc, 0114)
-- ---------------------------------------------------------------------
create or replace function game.jd_enc(p_pid uuid, p_id text) returns jsonb
language plpgsql stable as $$
declare p game.jd_perwira; t int := game.jd_tier(p_pid); ship jsonb; mhp numeric; amm numeric; dbase numeric;
begin
  select * into p from game.jd_perwira where id = p_id;
  if not found then return null; end if;
  ship := coalesce(game.ship_json(p_pid), '{}'::jsonb);
  mhp := greatest(1, round(p.hp * game.jd_peta('JdHpTier', '0:0.6,1:0.7,2:0.8,3:0.9,4:1,5:1,6:1', t)));
  amm := game.voy_num(ship -> 'MaxCannonAmmo');
  if amm = 0 then amm := game.cfg_num('CombatBaseAmmo', 3); end if;
  dbase := game.cfg_num('JdDmgDasar', 140);
  return jsonb_build_object(
    'jd', true, 'perwira', p.id, 'jdTier', t,
    'enemyLevel', p.pangkat,
    'enemyName', p.nama || ' · ' || p.kapal,
    'rolledAt', game.iso(now()),
    'enemyMaxHp', mhp, 'enemyHp', mhp,
    'maxAmmo', amm, 'ammoRemaining', amm,
    'round', 1,
    'atkPct', p.atk,
    -- satu tembakan rata-rata menggores dbase HP (x pengali meriam), berapa pun HP perwira
    'dmgTaken', round(dbase / (mhp * 0.25), 6),
    'greet', p.pembuka,
    'noLoot', true,
    'wonMsg', case when p.id = 'tr'
      then 'Tuan Ruyung berbisik pelan, bukan untukmu: "' || p.kalah || '"'
      else p.nama || ': "' || p.kalah || '"' end,
    'softSink', true,
    'softSinkMsg', p.nama || ': "' || p.menang_atas || '" Kapalmu ditarik pulang ke pelabuhan asal, tanpa kehilangan muatan.',
    'noRam', p.id = 'tr',
    'suapTolak', case when p.suap <= 0 then p.nama || ' menunduk hormat: "' || p.pembuka || '"' else null end);
end $$;

-- ---------------------------------------------------------------------
-- voy_roll_encounter -> pembungkus terluar
-- ---------------------------------------------------------------------
do $$
begin
  if position('voy_roll_encounter_jd' in pg_get_functiondef('game.voy_roll_encounter(uuid,text)'::regprocedure)) = 0 then
    drop function if exists game.voy_roll_encounter_jd(uuid, text);
    alter function game.voy_roll_encounter(uuid, text) rename to voy_roll_encounter_jd;
  end if;
end $$;
revoke all on function game.voy_roll_encounter_jd(uuid, text) from public, anon, authenticated;

create or replace function game.voy_roll_encounter(p_pid uuid, p_dest text) returns jsonb
language plpgsql volatile as $$
declare l game.player_location; v_enc jsonb;
begin
  -- gagal-terbuka: bila cegatan JD error, rantai lama tetap jalan apa adanya
  begin
    if game.jd_fase() in ('cegat1', 'cegat2', 'serbu')
       and game.quest_boss_encounter(p_pid, p_dest) is null then              -- bos quest tidak disentuh
      select * into l from game.player_location where player_id = p_pid;
      if found and game.jd_boleh_cegat(p_pid, l.city_id, p_dest)
         and random() * 100 < game.jd_peluang(p_pid) then
        v_enc := game.jd_enc(p_pid, game.jd_pilih_perwira(p_pid, p_dest, game.jd_tier(p_pid)));
        if v_enc is not null then
          insert into game.jd_cegat_hari as h (player_id, hari, cegat) values (p_pid, game.jd_hari(), 1)
          on conflict (player_id, hari) do update set cegat = h.cegat + 1;
          return v_enc;
        end if;
      end if;
    end if;
  exception when others then
    raise warning '[jd cegat] gagal: %', sqlerrm;
  end;
  return game.voy_roll_encounter_jd(p_pid, p_dest);
end $$;

-- ---------------------------------------------------------------------
-- voy_resolve_round -> pembungkus (hanya encounter jd:true)
-- ---------------------------------------------------------------------
do $$
begin
  if position('voy_resolve_round_jd' in pg_get_functiondef('game.voy_resolve_round(text,jsonb,jsonb,jsonb,bigint)'::regprocedure)) = 0 then
    drop function if exists game.voy_resolve_round_jd(text, jsonb, jsonb, jsonb, bigint);
    alter function game.voy_resolve_round(text, jsonb, jsonb, jsonb, bigint) rename to voy_resolve_round_jd;
  end if;
end $$;
revoke all on function game.voy_resolve_round_jd(text, jsonb, jsonb, jsonb, bigint) from public, anon, authenticated;

create or replace function game.voy_resolve_round(p_tactic text, enc jsonb, stats jsonb, ship jsonb, p_gold bigint) returns jsonb
language plpgsql volatile as $$
declare
  r jsonb; pid uuid; p game.jd_perwira; nm text; rn text;
  harga numeric; mx numeric; cd numeric; cd2 numeric; sisa numeric; msg text;
begin
  if coalesce(enc ->> 'jd', '') <> 'true' then
    return game.voy_resolve_round_jd(p_tactic, enc, stats, ship, p_gold);
  end if;
  nm := coalesce(enc ->> 'enemyName', 'perwira itu');
  rn := coalesce(enc ->> 'round', '1');
  begin
    pid := game.uid();
    select * into p from game.jd_perwira where id = enc ->> 'perwira';
  exception when others then
    pid := null;
  end;

  -- Suap: harga JD; Tuan Ruyung menolak dengan hormat; Madam Rante menambah denda muatan 10%
  if p_tactic = 'bribe' and p.id is not null then
    if p.suap <= 0 then
      raise exception '%', coalesce(enc ->> 'suapTolak', nm || ' menolak suapmu dengan hormat.');
    end if;
    harga := round(game.cfg_num('JdSuapDasar', 2000) * p.suap * (1 + coalesce((enc ->> 'jdTier')::numeric, 0) * 0.2));
    if p_gold < harga then
      return jsonb_build_object('insufficientGold', true,
        'message', 'Gold-mu tidak cukup untuk menyuap ' || nm || ' (' || harga || ' gold).');
    end if;
    if p.id = 'mr' and pid is not null then perform game.voy_lose_cargo(pid, 0.1); end if;
    return jsonb_build_object('ends', true, 'endResult', 'bribed', 'goldDelta', -harga,
      'message', 'Ronde ' || rn || ': ' || nm || ' menerima ' || harga || ' gold dan membiarkan kapalmu lewat.'
        || case when p.id = 'mr' then ' Sepersepuluh muatanmu ikut disita sebagai denda.' else '' end);
  end if;

  -- Runding: hanya peserta (sudah memulai Bab 1). Selebihnya memakai mesin ronde lama.
  if p_tactic = 'negotiate' and not coalesce(game.jd_peserta_ya(pid), false) then
    raise exception '% tidak menjawab tawaranmu. Kau belum punya urusan dengan panggung itu.', nm;
  end if;

  r := game.voy_resolve_round_jd(p_tactic, enc, stats, ship, p_gold);
  if r is null then return r; end if;
  cd := coalesce((r ->> 'conditionDelta')::numeric, 0);
  if cd >= 0 then return r; end if;

  -- Serangan balasan = persen kondisi maks kapal (pola 0114), bukan angka tetap
  if p_tactic in ('fire', 'reload', 'flee') and enc ? 'atkPct' then
    mx := coalesce(nullif(game.voy_num(ship -> 'EffectiveMaxCondition'), 0), nullif(game.voy_num(ship -> 'MaxCondition'), 0), 100);
    cd := -greatest(1, game.voy_round(mx * coalesce((enc ->> 'atkPct')::numeric, 5) / 100 * (0.7 + random() * 0.6)));
  end if;

  -- Pagar harian keras: kerugian hari ini tidak pernah melewati JdBatasKondisi[tier] x kondisi maks.
  cd2 := cd;
  if pid is not null then
    begin
      sisa := greatest(0, floor(game.jd_pagar(pid) - game.jd_hilang_hari(pid)));
      cd2 := -least(-cd, sisa);
      if cd2 <> 0 then
        insert into game.jd_cegat_hari as h (player_id, hari, kondisi_hilang) values (pid, game.jd_hari(), -cd2)
        on conflict (player_id, hari) do update set kondisi_hilang = h.kondisi_hilang + excluded.kondisi_hilang;
      end if;
    exception when others then
      raise warning '[jd cegat] pagar gagal: %', sqlerrm;
      cd2 := cd;
    end;
  end if;

  msg := regexp_replace(coalesce(r ->> 'message', ''), '\(-?\d+ Condition\)', '(' || cd2 || ' Condition)');
  msg := replace(msg, 'Balasan tembakan mereka merobek lambung kapal', 'Serangan balasan ' || nm || ' merobek lambung kapal');
  msg := replace(msg, 'tembakan musuh menghantam kapal', 'serangan ' || nm || ' menghantam kapal');
  msg := replace(msg, 'mengejar dan sempat menembak', 'mengejar dan sempat menyerang');
  return r || jsonb_build_object('conditionDelta', cd2, 'message', msg);
end $$;

-- ---------------------------------------------------------------------
-- treasure_drop -> pembungkus: tanpa peta harta dari perwira
-- ---------------------------------------------------------------------
do $$
begin
  if position('treasure_drop_jd' in pg_get_functiondef('game.treasure_drop(uuid,integer)'::regprocedure)) = 0 then
    drop function if exists game.treasure_drop_jd(uuid, int);
    alter function game.treasure_drop(uuid, int) rename to treasure_drop_jd;
  end if;
end $$;
revoke all on function game.treasure_drop_jd(uuid, int) from public, anon, authenticated;

create or replace function game.treasure_drop(p_pid uuid, p_enemy_level int) returns jsonb
language plpgsql as $$
begin
  begin
    if exists (select 1 from game.player_location where player_id = p_pid
                and coalesce(pending_encounter ->> 'jd', '') = 'true') then
      return null;
    end if;
  exception when others then null;
  end;
  return game.treasure_drop_jd(p_pid, p_enemy_level);
end $$;

-- ---------------------------------------------------------------------
-- quest_combat_end -> pembungkus: catat hasil cegatan per hari (kait Papan Buruan, Fase C)
-- ---------------------------------------------------------------------
do $$
begin
  if position('quest_combat_end_jd' in pg_get_functiondef('game.quest_combat_end(uuid,jsonb,text)'::regprocedure)) = 0 then
    drop function if exists game.quest_combat_end_jd(uuid, jsonb, text);
    alter function game.quest_combat_end(uuid, jsonb, text) rename to quest_combat_end_jd;
  end if;
end $$;
revoke all on function game.quest_combat_end_jd(uuid, jsonb, text) from public, anon, authenticated;

create or replace function game.quest_combat_end(p_pid uuid, p_enc jsonb, p_result text) returns void
language plpgsql as $$
begin
  perform game.quest_combat_end_jd(p_pid, p_enc, p_result);
  begin
    if coalesce(p_enc ->> 'jd', '') = 'true' then
      insert into game.jd_cegat_hari as h (player_id, hari, menang, kalah)
      values (p_pid, game.jd_hari(), case when p_result = 'won' then 1 else 0 end, case when p_result = 'sunk' then 1 else 0 end)
      on conflict (player_id, hari) do update
        set menang = h.menang + excluded.menang, kalah = h.kalah + excluded.kalah;
    end if;
  exception when others then
    raise warning '[jd cegat] catat hasil gagal: %', sqlerrm;
  end;
end $$;

-- ---------------------------------------------------------------------
-- Titik Panggung Agung (tersembunyi; tampil untuk semua sejak JdMulai)
-- ---------------------------------------------------------------------
insert into game.cities(city_id, name, type, repair_cost_rate, image_url, map_x, map_y, sort, hidden) values
  ('jd_colosseum', 'Panggung Agung', 'JdColosseum', 1.0, '', 112, 74, 44, true)
on conflict (city_id) do update set name = excluded.name, type = excluded.type, repair_cost_rate = excluded.repair_cost_rate,
  map_x = excluded.map_x, map_y = excluded.map_y, sort = excluded.sort, hidden = true;
select game.cfg_set('CitiesVersion', '14-panggung-agung');

-- titik terlihat dan boleh dituju sejak JdMulai sampai JdAkhir
create or replace function game.jd_col_terbuka() returns boolean
language plpgsql stable as $$
begin
  return game.jd_fase() not in ('off', 'gosipA', 'gosipB');
exception when others then
  return false;
end $$;

-- izin merapat di Panggung Agung. Fase C+ menggantinya (Bab 3.1 selesai). Sekarang selalu ditolak: kapal diusir (S2).
create or replace function game.jd_izin_col(p_pid uuid) returns boolean
language sql stable as $$ select false $$;

do $$
begin
  if position('spot_city_jd' in pg_get_functiondef('game.spot_city(text)'::regprocedure)) = 0 then
    drop function if exists game.spot_city_jd(text);
    alter function game.spot_city(text) rename to spot_city_jd;
  end if;
  if position('city_open_jd' in pg_get_functiondef('game.city_open(uuid,text)'::regprocedure)) = 0 then
    drop function if exists game.city_open_jd(uuid, text);
    alter function game.city_open(uuid, text) rename to city_open_jd;
  end if;
  if position('player_unlocks_jd' in pg_get_functiondef('game.player_unlocks(uuid)'::regprocedure)) = 0 then
    drop function if exists game.player_unlocks_jd(uuid);
    alter function game.player_unlocks(uuid) rename to player_unlocks_jd;
  end if;
  if position('quest_arrival_redirect_jd' in pg_get_functiondef('game.quest_arrival_redirect(uuid,text,text)'::regprocedure)) = 0 then
    drop function if exists game.quest_arrival_redirect_jd(uuid, text, text);
    alter function game.quest_arrival_redirect(uuid, text, text) rename to quest_arrival_redirect_jd;
  end if;
end $$;
revoke all on function game.spot_city_jd(text) from public, anon, authenticated;
revoke all on function game.city_open_jd(uuid, text) from public, anon, authenticated;
revoke all on function game.player_unlocks_jd(uuid) from public, anon, authenticated;
revoke all on function game.quest_arrival_redirect_jd(uuid, text, text) from public, anon, authenticated;

create or replace function game.spot_city(p_city text) returns boolean
language sql immutable as $$ select p_city = 'jd_colosseum' or game.spot_city_jd(p_city) $$;

create or replace function game.city_open(p_pid uuid, p_city text) returns boolean
language plpgsql stable as $$
begin
  if p_city = 'jd_colosseum' then return game.jd_col_terbuka(); end if;
  return game.city_open_jd(p_pid, p_city);
end $$;

create or replace function game.player_unlocks(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare u jsonb := game.player_unlocks_jd(p_pid);
begin
  begin
    if game.jd_col_terbuka() and not (coalesce(u, '[]'::jsonb) ? 'jd_colosseum') then
      u := coalesce(u, '[]'::jsonb) || '["jd_colosseum"]'::jsonb;
    end if;
  exception when others then null;
  end;
  return u;
end $$;

-- Tiba di Panggung Agung tanpa izin: diusir ke pelabuhan asal (S2). Dicatat supaya klien menayangkannya.
create or replace function game.quest_arrival_redirect(p_pid uuid, p_origin text, p_dest text) returns jsonb
language plpgsql as $$
begin
  if p_dest = 'jd_colosseum' and p_origin is distinct from 'jd_colosseum' then
    begin
      if game.jd_col_terbuka() and not game.jd_izin_col(p_pid) then
        insert into game.jd_usir as u (player_id, at_ms, n) values (p_pid, game.jd_now(), 1)
        on conflict (player_id) do update set at_ms = excluded.at_ms, n = u.n + 1;
        return jsonb_build_object('city', p_origin, 'quiet', true, 'jdUsir', true,
          'message', 'Jhonpeace dandy: "Belum waktunya, Kapten. Pulanglah. Ceritakan pada semua orang bahwa panggungku sudah buka."');
      end if;
    exception when others then
      raise warning '[jd usir] gagal: %', sqlerrm;
    end;
  end if;
  return game.quest_arrival_redirect_jd(p_pid, p_origin, p_dest);
end $$;

-- ---------------------------------------------------------------------
-- jd_view (menggantikan 0161): + cine.muncul (S1), usirAt (S2), cukup (pagar harian). Tanpa hadiah.
-- ---------------------------------------------------------------------
create or replace function game.jd_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare f text := game.jd_fase(); gug boolean := game.jd_mb_gugur(); bob boolean; v jsonb; mulai bigint; usir bigint;
begin
  bob := gug and game.jd_now() >= game.jd_cfg_ms('JdBobby', '2026-12-27');
  if f = 'off' then
    if gug and coalesce(game.cfg('JdOn'), '1') = '1' then
      return jsonb_build_object('fase', f, 'now', game.jd_now(), 'gosip', 0, 'mbGugur', true, 'bobby', bob, 'tenang', false);
    end if;
    return null;
  end if;
  v := jsonb_build_object('fase', f, 'now', game.jd_now(), 'gosip', game.jd_gosip(),
    'mbGugur', gug, 'bobby', bob, 'tenang', f = 'tenang');
  begin
    if f not in ('gosipA', 'gosipB') then
      mulai := game.jd_cfg_ms('JdMulai', '2026-12-20T10:00:00+07:00');
      select u.at_ms into usir from game.jd_usir u where u.player_id = p_pid;
      v := v || jsonb_build_object('cine', jsonb_build_object('muncul', mulai),
                                   'usirAt', coalesce(usir, 0),
                                   'cukup', game.jd_cukup(p_pid));
    end if;
  exception when others then null;
  end;
  return v;
exception when others then
  return null;
end $$;
