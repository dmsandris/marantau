-- =====================================================================
-- S5 Fase C (awal) - Monster laut: lima tokoh, pertempuran memakai mesin bajak laut.
-- Rancangan: claude/KONSEP-Saga5-Jantung-Bjorneo.md (7, 8.1) dan keputusan 1 Des 2026:
--   monster biasa TIDAK memakai Tombak Laut; ia memakai alur pertempuran yang sama dengan bajak laut
--   (tembak, isi ulang, kabur), hanya dengan tokoh dan gambar baru.
--
-- Lima monster, HP 600-6000. Makin tinggi level, makin sakit serangannya (keputusan 8 Des 2026:
-- 6 / 9 / 12 / 18 / 19 persen; bobot muncul 33 / 25 / 16 / 11 / 15). Scylla dan Leviathan praktis hanya kalah oleh Meriam Warlord:
--   - Damage meriam pemain = nilai MUTLAK (dasar x pengali meriam), bukan persen HP. Jadi HP besar
--     benar-benar butuh lebih banyak tembakan; pengali Meriam Warlord (x5) paling terasa.
--   - Serangan monster = persen kondisi maksimum kapal pemain (bukan angka mutlak), supaya lambung
--     kecil maupun besar sama-sama bisa dikalahkan.
-- Kalah = softSink: gold dan muatan utuh, kapal ditarik ke pelabuhan asal (seperti perang BarSaTi).
-- Menang = tanpa jarahan gold dan tanpa peta harta (gold di seberang hanya dari tugas, bagian 7).
--
-- Gerbang: S5cOpen (+ FiturPenguji), setelah Q24 selesai; mode uji GM (s5_state.data.uji) selalu bertemu.
-- Pembungkus (akhiran _s5m): voy_roll_encounter, voy_resolve_round, treasure_drop, s5_rpc_izin.
-- Aman diulang.
-- =====================================================================

insert into game.config(key, value) values
  ('S5MonsterChance', '22'),          -- peluang (%) dicegat monster per pelayaran antar pulau seberang
  ('S5MonsterLangkahMin', '35')       -- baru muncul setelah langkah ini selesai (akhir Q24)
on conflict (key) do nothing;

create table if not exists game.s5_monsters (
  id      text primary key,
  nama    text not null,
  visual  text not null,                 -- kunci gambar klien (S5Monster)
  hp      int  not null,
  lvl     int  not null,                 -- memengaruhi peluang kena dan peluang kabur (mesin ronde)
  atk     numeric not null,              -- persen kondisi maks kapal pemain per serangan
  dbase   numeric not null,              -- damage mutlak per tembakan kena pada pengali meriam x1
  bobot   int  not null default 10,
  greet   text,
  no_talk text,
  no_ram  text,
  won_msg text,
  sink_msg text,
  sort    int  not null default 0
);
alter table game.s5_monsters enable row level security;

insert into game.s5_monsters(id, nama, visual, hp, lvl, atk, dbase, bobot, greet, no_talk, no_ram, won_msg, sink_msg, sort) values
 ('mn_serpent', 'Sea Serpent', 'serpent', 600, 2, 6.0, 140, 33,
  'Sesuatu yang panjang dan licin melingkar naik dari laut hitam.',
  'Ular laut itu tak mengenal kata, hanya lapar.',
  'Menabrak tubuh licin yang melengkung? Haluanmu hanya akan tergelincir.',
  'Tubuh panjang itu menggeliat sekali, lalu tenggelam ke kedalaman tanpa suara.',
  'Lambungmu jebol di bawah belitan sang ular! Arus menyeretmu kembali ke pelabuhan asal. Muatan dan gold aman; perbaiki kapal, lalu coba lagi.', 10),
 ('mn_megalodon', 'Megalodon', 'megalodon', 1500, 3, 9.0, 140, 25,
  'Sirip setinggi tiang membelah air, lalu rahang selebar dermaga menganga.',
  'Hiu purba itu tidak berunding. Ia hanya menghitung gigi.',
  'Menabrak megalodon sama saja menabrak karang yang hidup.',
  'Rahang raksasa itu mengatup untuk terakhir kali, lalu bayangannya larut ke dasar.',
  'Rahang megalodon merobek lambungmu! Kapalmu terseret mundur ke pelabuhan asal. Muatan dan gold aman; perbaiki kapal, lalu coba lagi.', 20),
 ('mn_kraken', 'Kraken', 'kraken', 3000, 4, 12.0, 140, 16,
  'Lengan-lengan hitam naik dari dasar dan merayap di sepanjang lambung.',
  'Kraken tidak punya telinga, hanya lengan.',
  'Lengan-lengannya melilit lambungmu sebelum haluan sempat menyentuh kepalanya.',
  'Lengan-lengan itu mengendur satu per satu, lalu sang raksasa tenggelam dalam awan tinta.',
  'Lilitan kraken meremukkan lambungmu! Kapalmu ditarik mundur ke pelabuhan asal. Muatan dan gold aman; perbaiki kapal, lalu coba lagi.', 30),
 ('mn_scylla', 'Scylla & Charybdis', 'scylla', 4500, 5, 18.0, 140, 11,
  'Di satu sisi kepala-kepala buas berebut turun; di sisi lain laut berputar menganga.',
  'Satu menggigit, satu menelan. Tak ada yang mau mendengar.',
  'Menabrak salah satunya berarti menyerahkan dirimu pada yang lain.',
  'Kepala-kepala itu terkulai, dan pusaran di sampingnya perlahan menutup seperti luka.',
  'Gigitan Scylla dan tarikan Charybdis mengoyak kapalmu! Kau terlempar kembali ke pelabuhan asal. Muatan dan gold aman; perbaiki kapal, lalu coba lagi.', 40),
 ('mn_leviathan', 'Leviathan', 'leviathan', 6000, 6, 19.0, 140, 15,
  'Laut hitam terangkat. Sesuatu setua dunia membuka matanya yang menyala.',
  'Leviathan tidak berbicara. Dunia yang berbicara melaluinya.',
  'Kau tak menabrak Leviathan. Leviathan membiarkanmu lewat.',
  'Raksasa tua itu menutup mata, dan seluruh laut menghembuskan napas panjang.',
  'Leviathan menyapu kapalmu seperti ranting! Gelombangnya melemparmu kembali ke pelabuhan asal. Muatan dan gold aman; perbaiki kapal, lalu coba lagi.', 50)
on conflict (id) do update set
  nama = excluded.nama, visual = excluded.visual, hp = excluded.hp, lvl = excluded.lvl, atk = excluded.atk, dbase = excluded.dbase,
  bobot = excluded.bobot, greet = excluded.greet, no_talk = excluded.no_talk, no_ram = excluded.no_ram,
  won_msg = excluded.won_msg, sink_msg = excluded.sink_msg, sort = excluded.sort;

-- ---------------------------------------------------------------------
-- Pencegatan monster
-- ---------------------------------------------------------------------
create or replace function game.s5_monster_enc(p_pid uuid, p_id text) returns jsonb
language plpgsql stable as $$
declare m game.s5_monsters; v_ammo numeric;
begin
  select * into m from game.s5_monsters where id = p_id;
  if not found then return null; end if;
  v_ammo := game.voy_num(coalesce(game.ship_json(p_pid), '{}'::jsonb) -> 'MaxCannonAmmo');
  if v_ammo = 0 then v_ammo := game.cfg_num('CombatBaseAmmo', 3); end if;
  return jsonb_build_object(
    'enemyLevel', m.lvl, 'enemyName', m.nama, 'rolledAt', game.iso(now()),
    'enemyMaxHp', m.hp, 'enemyHp', m.hp, 'maxAmmo', v_ammo, 'ammoRemaining', v_ammo, 'round', 1,
    's5', true,                         -- lolos pagar kd_enc di seberang
    'monster', m.id, 'monsterVisual', m.visual, 'atkPct', m.atk,
    'dmgTaken', round(m.dbase / (m.hp * 0.25), 6),   -- mesin: damage = HP maks x (0,18..0,32) x dmgTaken x pengali meriam
    'noTalk', true, 'noTalkMsg', m.no_talk, 'noRam', true, 'noRamMsg', m.no_ram,
    'noLoot', true, 'wonMsg', m.won_msg, 'softSink', true, 'softSinkMsg', m.sink_msg,
    'greet', m.greet);
end $$;

create or replace function game.s5_monster_pick() returns text
language plpgsql volatile as $$
declare v_tot numeric; v_u numeric; r record; v_acc numeric := 0;
begin
  select coalesce(sum(bobot), 0) into v_tot from game.s5_monsters;
  if v_tot <= 0 then return null; end if;
  v_u := random() * v_tot;
  for r in select id, bobot from game.s5_monsters order by sort, id loop
    v_acc := v_acc + r.bobot;
    if v_u < v_acc then return r.id; end if;
  end loop;
  return (select id from game.s5_monsters order by sort desc, id desc limit 1);
end $$;

do $$
begin
  drop function if exists game.voy_roll_encounter_s5m(uuid, text);
  alter function game.voy_roll_encounter(uuid, text) rename to voy_roll_encounter_s5m;
end $$;
revoke all on function game.voy_roll_encounter_s5m(uuid, text) from public, anon, authenticated;

create or replace function game.voy_roll_encounter(p_pid uuid, p_dest text) returns jsonb
language plpgsql volatile as $$
declare v_sd jsonb; v_step int; v_uji boolean; v_ch numeric; v_id text; e jsonb;
begin
  -- gagal-terbuka: kalau penentuan monster error, perilaku sebelumnya tetap jalan
  begin
    if game.s5_di_seberang(p_pid) and game.s5_city(p_dest) and game.fitur_on(p_pid, 'S5cOpen') then
      v_sd := game.s5_sdata(p_pid);
      v_uji := coalesce((v_sd ->> 'uji')::boolean, false);
      -- pencegatan cerita (langkah 22, 26) punya jalurnya sendiri
      if not coalesce(jsonb_typeof(v_sd -> 'cegat') = 'object' and v_sd -> 'cegat' ->> 'dest' = p_dest, false) then
        select coalesce(step, 0) into v_step from game.player_quests where player_id = p_pid and quest_id = 's5';
        if v_uji or coalesce(v_step, 0) >= game.cfg_num('S5MonsterLangkahMin', 35) then
          v_ch := case when v_uji then 100 else game.voy_clamp(game.cfg_num('S5MonsterChance', 22), 0, 100) end;
          if random() * 100 < v_ch then
            v_id := game.s5_monster_pick();
            e := case when v_id is null then null else game.s5_monster_enc(p_pid, v_id) end;
            if e is not null then return e; end if;
          end if;
        end if;
      end if;
    end if;
  exception when others then
    raise warning '[s5 monster] gagal: %', sqlerrm;
  end;
  return game.voy_roll_encounter_s5m(p_pid, p_dest);
end $$;

-- ---------------------------------------------------------------------
-- Mesin ronde: serangan monster = persen kondisi maks kapal pemain
-- ---------------------------------------------------------------------
do $$
begin
  drop function if exists game.voy_resolve_round_s5m(text, jsonb, jsonb, jsonb, bigint);
  alter function game.voy_resolve_round(text, jsonb, jsonb, jsonb, bigint) rename to voy_resolve_round_s5m;
end $$;
revoke all on function game.voy_resolve_round_s5m(text, jsonb, jsonb, jsonb, bigint) from public, anon, authenticated;

create or replace function game.voy_resolve_round(p_tactic text, enc jsonb, stats jsonb, ship jsonb, p_gold bigint) returns jsonb
language plpgsql volatile as $$
declare r jsonb; mx numeric; cd numeric; nm text; msg text; old numeric;
begin
  r := game.voy_resolve_round_s5m(p_tactic, enc, stats, ship, p_gold);
  if coalesce(enc ->> 'monster', '') = '' or r is null then return r; end if;
  old := coalesce((r ->> 'conditionDelta')::numeric, 0);
  if old >= 0 or p_tactic not in ('fire', 'reload', 'flee') then return r; end if;
  mx := coalesce(nullif(game.voy_num(ship -> 'EffectiveMaxCondition'), 0), nullif(game.voy_num(ship -> 'MaxCondition'), 0), 100);
  cd := -greatest(1, game.voy_round(mx * coalesce((enc ->> 'atkPct')::numeric, 3) / 100 * (0.7 + random() * 0.6)));
  nm := coalesce(enc ->> 'enemyName', 'monster itu');
  msg := regexp_replace(coalesce(r ->> 'message', ''), '\(-?\d+ Condition\)', '(' || cd || ' Condition)');
  msg := replace(msg, 'Balasan tembakan mereka merobek lambung kapal', 'Serangan balasan ' || nm || ' merobek lambung kapal');
  msg := replace(msg, 'tembakan musuh menghantam kapal', 'serangan ' || nm || ' menghantam kapal');
  msg := replace(msg, 'mengejar dan sempat menembak', 'mengejar dan sempat menyerang');
  return r || jsonb_build_object('conditionDelta', cd, 'message', msg);
end $$;

-- ---------------------------------------------------------------------
-- Tanpa peta harta di seberang; endpoint pertempuran diizinkan di seberang
-- ---------------------------------------------------------------------
do $$
begin
  drop function if exists game.treasure_drop_s5m(uuid, int);
  alter function game.treasure_drop(uuid, int) rename to treasure_drop_s5m;
  drop function if exists game.s5_rpc_izin_s5m(text);
  alter function game.s5_rpc_izin(text) rename to s5_rpc_izin_s5m;
end $$;
revoke all on function game.treasure_drop_s5m(uuid, int) from public, anon, authenticated;

create or replace function game.treasure_drop(p_pid uuid, p_enemy_level int) returns jsonb
language plpgsql as $$
begin
  begin
    if game.s5_di_seberang(p_pid) then return null; end if;
  exception when others then null;
  end;
  return game.treasure_drop_s5m(p_pid, p_enemy_level);
end $$;

create or replace function game.s5_rpc_izin(p_fn text) returns boolean
language sql immutable as $$
  select game.s5_rpc_izin_s5m(p_fn) or lower(coalesce(p_fn, '')) = 'api_resolvecombat'
$$;
