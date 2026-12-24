-- =====================================================================
-- 0236 · S6 Bab 4 (langkah 27-34)
--   Gerbang kedua: langkah 27 ke atas hanya terbuka bila S6bOpen (atau penguji). Selama tertutup, cerita berhenti sejenak sesudah langkah 26.
--   Titian terkunci: sesudah langkah 28 sampai langkah 75, pulang ke Mare ditolak. Tidak berlaku bila gerbang ditutup lagi atau kunci dilepas GM.
--   Runtunan Pesanan Harian dibekukan selama terkunci: hari-hari terkunci tidak dihitung bolong.
--   Langkah 33: tiga gelombang pertempuran beruntun yang selalu berakhir kalah tanpa rugi. Gelombang ketiga tak ada habisnya dan makin keras;
--     ronde yang ditahan dicatat (data.ronde). Kondisi kapal penuh sebelum dan sesudahnya. Kitab dewa berlaku (jenis monster).
--   Pembungkus (akhiran _s6e): s6_view, s6_act, s6_mg_izin, s6_gm_status, s5_act, hr_streak_tick, hr_streak_json, api_resolveCombat, api_s6. Aman diulang.
-- =====================================================================
insert into game.config(key, value) values ('S6Gold4', '1050000') on conflict (key) do nothing;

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
    {"n":18,"bab":2, "c":"s5_p6", "gold":"S6Gold2"},

    {"n":19,"bab":3, "c":"s5_p6", "pilih":["bayangan","sunyi","angin"], "benar":"sunyi", "g":"tempa", "item":"lentera"},
    {"n":20,"bab":3, "c":"s5_t4", "g":"angin"},
    {"n":21,"bab":3, "c":"s5_t5", "g":"pusaran"},
    {"n":22,"bab":3, "c":"s5_t6", "g":"selam"},
    {"n":23,"bab":3, "c":"s5_t7", "mg":["listen","napas_utara"]},
    {"n":24,"bab":3, "laut":"s5_p6", "asal":"s5_t7", "cegat":"dua_raksasa"},
    {"n":25,"bab":3, "c":"s5_p6", "g":"manifest"},
    {"n":26,"bab":3, "c":"s5_p5", "item":"hikayat", "sisip":["barat",3], "gold":"S6Gold3"},

    {"n":27,"bab":4, "c":"s5_p5", "mg":["pesta","biasa"]},
    {"n":28,"bab":4, "c":"s5_p5", "pilih":["siap","belum"]},
    {"n":29,"bab":4, "c":"s5_p5", "pilih":["aku","sejak"], "g":"pantun"},
    {"n":30,"bab":4, "c":"s5_p5"},
    {"n":31,"bab":4, "c":"s5_p5", "pilih":["panggil","tahu","tolong"]},
    {"n":32,"bab":4, "c":"s5_p5", "g":"sembunyi", "sisip":["barat",3]},
    {"n":33,"bab":4, "c":"s5_p5", "tempur":"sabda"},
    {"n":34,"bab":4, "c":"s5_p5", "gold":"S6Gold4"}
  ]'::jsonb
$$;

do $$
begin
  drop function if exists game.s6_view_s6e(uuid);
  alter function game.s6_view(uuid) rename to s6_view_s6e;
  drop function if exists game.s6_act_s6e(uuid, jsonb);
  alter function game.s6_act(uuid, jsonb) rename to s6_act_s6e;
  drop function if exists game.s6_mg_izin_s6e(uuid, text, text, int);
  alter function game.s6_mg_izin(uuid, text, text, int) rename to s6_mg_izin_s6e;
  drop function if exists game.s6_gm_status_s6e(uuid);
  alter function game.s6_gm_status(uuid) rename to s6_gm_status_s6e;
  drop function if exists game.s5_act_s6e(uuid, jsonb);
  alter function game.s5_act(uuid, jsonb) rename to s5_act_s6e;
  drop function if exists game.hr_streak_tick_s6e(uuid, date);
  alter function game.hr_streak_tick(uuid, date) rename to hr_streak_tick_s6e;
  drop function if exists game.hr_streak_json_s6e(uuid);
  alter function game.hr_streak_json(uuid) rename to hr_streak_json_s6e;
  drop function if exists game.api_resolvecombat_s6e(jsonb);
  alter function public.api_resolvecombat(jsonb) rename to api_resolvecombat_s6e;
  alter function public.api_resolvecombat_s6e(jsonb) set schema game;
  drop function if exists game.api_s6_s6e(jsonb);
  alter function public.api_s6(jsonb) rename to api_s6_s6e;
  alter function public.api_s6_s6e(jsonb) set schema game;
end $$;

-- ---------------------------------------------------------------------
-- 1. Gerbang kedua
-- ---------------------------------------------------------------------
create or replace function game.s6_boleh(p_pid uuid) returns boolean
language sql stable as $$ select game.s6_step(p_pid) < 26 or game.fitur_on(p_pid, 'S6bOpen') $$;

-- ---------------------------------------------------------------------
-- 2. Kunci titian. Dihitung dari langkah, bukan penanda tersendiri, supaya tidak pernah tertinggal menyala.
-- ---------------------------------------------------------------------
create or replace function game.s6_terkunci(p_pid uuid) returns boolean
language sql stable as $$
  select exists (select 1 from game.player_quests where player_id = p_pid and quest_id = 's6' and step between 28 and 74 and not (coalesce(data, '{}'::jsonb) ? 'lepas'))
     and game.fitur_on(p_pid, 'S6aOpen') and game.fitur_on(p_pid, 'S6bOpen')
$$;

create or replace function game.s5_act(p_pid uuid, a jsonb) returns jsonb
language plpgsql as $$
begin
  if lower(coalesce(game.arg(a, 0), '')) = 'pulang' and game.s6_terkunci(p_pid) then
    raise exception '%', case when game.s6_step(p_pid) < 31 then 'Kau sudah memilih menghadap Raja, Kapten. Selesaikan dulu di Valhalalo.'
                              else 'Titian sudah padam, Kapten. Malam ini tak ada jalan pulang.' end;
  end if;
  return game.s5_act_s6e(p_pid, a);
end $$;

create or replace function game.s6_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb := game.s6_view_s6e(p_pid);
begin
  if v is null then return null; end if;
  if not game.s6_boleh(p_pid) then v := v || '{"d":null,"sisip":null,"jeda":0}'::jsonb; end if;
  return v || jsonb_build_object('kunci', game.s6_terkunci(p_pid));
end $$;

create or replace function game.s6_mg_izin(p_pid uuid, p_kind text, p_preset text, p_step int) returns text
language plpgsql stable as $$
begin
  if not game.s6_boleh(p_pid) then return 'Belum ada yang menunggu di sini, Kapten.'; end if;
  return game.s6_mg_izin_s6e(p_pid, p_kind, p_preset, p_step);
end $$;

-- ---------------------------------------------------------------------
-- 3. Runtunan Pesanan Harian beku selama terkunci
--    Hari terkunci = dari hari langkah 28 sampai hari langkah 75 (atau hari ini). Runtunan yang masih hidup saat terkunci dianggap terisi sampai hari itu.
-- ---------------------------------------------------------------------
create or replace function game.s6_beku(p_pid uuid, p_last date, p_day date) returns date
language plpgsql stable as $$
declare dt jsonb; v_a date; v_b date;
begin
  if p_last is null or p_last >= p_day - 1 then return p_last; end if;
  select data into dt from game.player_quests where player_id = p_pid and quest_id = 's6' and step >= 28;
  if dt is null or not (dt ? 's28') then return p_last; end if;
  v_a := ((to_timestamp((dt ->> 's28')::numeric / 1000) at time zone 'UTC') + interval '7 hours')::date;
  v_b := case when game.s6_terkunci(p_pid) then p_day
              when coalesce(dt ->> 's75', dt ->> 'lepas') ~ '^[0-9]+$' then ((to_timestamp(coalesce(dt ->> 's75', dt ->> 'lepas')::numeric / 1000) at time zone 'UTC') + interval '7 hours')::date end;
  if v_b is null or p_last < v_a - 1 then return p_last; end if;
  return greatest(p_last, least(p_day - 1, v_b));
exception when others then return p_last;
end $$;

create or replace function game.hr_streak_tick(p_pid uuid, p_day date) returns jsonb
language plpgsql as $$
begin
  update game.hr_streak set last_day = game.s6_beku(p_pid, last_day, p_day) where player_id = p_pid and last_day < p_day - 1 and game.s6_beku(p_pid, last_day, p_day) > last_day;
  return game.hr_streak_tick_s6e(p_pid, p_day);
end $$;

create or replace function game.hr_streak_json(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare r jsonb := game.hr_streak_json_s6e(p_pid); s game.hr_streak; d date := game.hr_today();
begin
  select * into s from game.hr_streak where player_id = p_pid;
  if not found or s.last_day is null or game.s6_beku(p_pid, s.last_day, d) = s.last_day then return r; end if;
  return r || jsonb_build_object('cur', s.cur, 'alive', true, 'filled', s.cur % 7, 'pending', false, 'beku', true);
end $$;

-- ---------------------------------------------------------------------
-- 4. Tiga Gelombang Sabda
-- ---------------------------------------------------------------------
create or replace function game.s6_sabda_enc(p_pid uuid, p_w int) returns jsonb
language plpgsql stable as $$
declare v_ammo numeric := game.voy_num(coalesce(game.ship_json(p_pid), '{}'::jsonb) -> 'MaxCannonAmmo'); v_hp int := (array[1600, 2600, 9000])[p_w]; v_kena int := (array[330, 380, 420])[p_w];
begin
  if v_ammo = 0 then v_ammo := game.cfg_num('CombatBaseAmmo', 3); end if;
  return jsonb_build_object('s6sabda', p_w, 'monster', 's6_sabda', 's5', true, 'enemyName', (array['Barisan Obor', 'Sayap Perak', 'Gudrunita'])[p_w], 'enemyLevel', p_w + 2, 'displayLevel', p_w + 7,
    'rolledAt', game.iso(clock_timestamp()), 'round', 1, 'enemyMaxHp', v_hp, 'enemyHp', v_hp, 'maxAmmo', v_ammo, 'ammoRemaining', v_ammo,
    'atkPct', (array[3, 4, 6])[p_w], 'dmgTaken', round(v_kena / (v_hp * 0.25), 6),
    'noTalk', true, 'noTalkMsg', 'Sabda sudah dijatuhkan. Tak ada yang bisa ditawar malam ini.', 'noRam', true, 'noRamMsg', 'Mereka membuka barisan dan menutupnya lagi di belakangmu.',
    'noLoot', true, 'softSink', true, 'softSinkMsg', 'Meriammu diam. Laut penuh pecahan tombak.',
    'wonMsg', (array['Barisan pertama pecah. Di belakangnya, obor yang lebih tinggi menyala.', 'Sayap perak itu mundur dan membuka jalan untuk satu kapal.', 'Yang jatuh digantikan yang baru. Ia tidak berhenti datang.'])[p_w],
    'greet', (array['Kapten, padamkan lampumu. Atas nama sabda Raja.', 'Turunkan layar. Ini peringatan terakhir.', 'Berhentilah, Kapten. Kumohon.'])[p_w],
    'shipLook', (array[
      '{"masts":2,"hull":"#3a3026","trim":"#c9a24b","sail":"#d8cfb8","flag":"#8a1f1a","flagShape":"swallow","emblem":"none","pennant":"#c9a24b","ports":4,"rivets":true}',
      '{"masts":3,"hull":"#5a6070","trim":"#dfe6f2","sail":"#e8edf6","flag":"#dfe6f2","flagShape":"swallow","emblem":"crest","emblemColor":"#3a4a6a","pennant":"#9fb4d8","ports":6,"muzzles":true,"rivets":true}',
      '{"masts":3,"hull":"#e8e2d2","trim":"#e0b84a","sail":"#fbf7ea","flag":"#e0b84a","flagShape":"flame","emblem":"crest","emblemColor":"#fff6d8","pennant":"#e0b84a","ports":8,"muzzles":true,"railGuns":true,"gilded":true,"rivets":true,"sizeK":1.18,"streamers":true}'
    ]::jsonb[])[p_w]);
end $$;

create or replace function game.s6_sabda_pasang(p_pid uuid, p_enc jsonb) returns void
language sql as $$
  update game.player_location set destination_city_id = city_id, depart_at = now() - interval '1 second', arrive_at = now(), pending_encounter = p_enc where player_id = p_pid
$$;

create or replace function game.s6_kapal_pulih(p_pid uuid) returns void
language sql as $$ select game.apply_condition_delta(p_pid, 1000000) $$;

create or replace function game.s6_act(p_pid uuid, a jsonb) returns jsonb
language plpgsql as $$
declare v_act text := lower(coalesce(game.arg(a, 0), '')); d jsonb; w text;
begin
  if v_act in ('maju', 'gagal', 'tempur') and game.s6_eligible(p_pid) then
    d := game.s6_steps() -> game.s6_step(p_pid);
    if d is null or not game.s6_boleh(p_pid) then raise exception 'Bersambung, Kapten. Dengarkan laut dulu.'; end if;
    if d ? 'tempur' and v_act <> 'tempur' then raise exception 'Belum selesai, Kapten. Obornya masih menyala.'; end if;
    if (d ->> 'n')::int = 28 and v_act = 'maju' and lower(coalesce(game.arg(a, 2), '')) <> 'siap' then return jsonb_build_object('s6', game.s6_view(p_pid)); end if;   -- belum siap: tidak ada yang berubah
    if v_act = 'tempur' then
      if not (d ? 'tempur') or game.arg_int(a, 1) is distinct from (d ->> 'n')::int then raise exception 'Ceritanya sudah bergeser, Kapten. Dengarkan lagi.'; end if;
      perform 1 from game.player_location where player_id = p_pid for update;
      w := game.s6_di_tempat(p_pid, d); if w is not null then raise exception '%', w; end if;
      perform game.s6_kapal_pulih(p_pid);
      perform game.s6_sabda_pasang(p_pid, game.s6_sabda_enc(p_pid, 1) || '{"rTot":0,"r3":0}'::jsonb);
      return jsonb_build_object('s6', game.s6_view(p_pid), 'tempur', true);
    end if;
  end if;
  return game.s6_act_s6e(p_pid, a);
end $$;

create or replace function public.api_resolveCombat(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); enc jsonb; r jsonb; nx jsonb; w int; v_tot int; v_r3 int; v_kalah boolean;
begin
  if v_pid is not null then select pending_encounter into enc from game.player_location where player_id = v_pid for update; end if;
  if enc is null or jsonb_typeof(enc) <> 'object' or not (enc ? 's6sabda') then return game.api_resolvecombat_s6e(a); end if;
  if lower(coalesce(game.arg(a, 0), '')) = 'flee' then raise exception 'Obor di semua arah, Kapten. Tak ada celah untuk lari.'; end if;
  r := game.api_resolvecombat_s6e(a);
  w := (enc ->> 's6sabda')::int; v_tot := coalesce((enc ->> 'rTot')::int, 0) + 1; v_r3 := coalesce((enc ->> 'r3')::int, 0) + case when w = 3 then 1 else 0 end;
  v_kalah := coalesce(r ->> 'result', '') = 'sunk';
  if not v_kalah and w = 3 and v_r3 >= 25 then v_kalah := true; end if;   -- sekuat apa pun kapalnya, malam itu berakhir

  if not v_kalah and r ->> 'result' = 'won' then
    nx := game.s6_sabda_enc(v_pid, least(3, w + 1)) || jsonb_build_object('rTot', v_tot, 'r3', v_r3) || case when enc ? 'sk' then jsonb_build_object('sk', enc -> 'sk') else '{}'::jsonb end;
    if v_r3 > 0 then nx := nx || jsonb_build_object('atkPct', 6 + 2 * v_r3); end if;
    perform game.s6_sabda_pasang(v_pid, nx);
    return r || jsonb_build_object('ongoing', true, 'chained', true, 'encounter', nx);
  end if;
  if not v_kalah then
    select pending_encounter into nx from game.player_location where player_id = v_pid;
    if jsonb_typeof(nx) is distinct from 'object' then return r; end if;
    nx := nx || jsonb_build_object('rTot', v_tot, 'r3', v_r3);
    if w = 3 then nx := nx || jsonb_build_object('atkPct', 6 + 2 * v_r3, 'enemyHp', greatest((nx ->> 'enemyHp')::numeric, round((nx ->> 'enemyMaxHp')::numeric * 0.3))); end if;
    update game.player_location set pending_encounter = nx where player_id = v_pid;
    return r || jsonb_build_object('encounter', nx);
  end if;

  -- malam itu selalu berakhir di sini: tanpa rugi apa pun
  update game.player_location set destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = v_pid;
  perform game.s6_kapal_pulih(v_pid);
  if game.s6_steps() -> game.s6_step(v_pid) ->> 'tempur' = 'sabda' then
    perform game.s6_tuntas(v_pid, 33, jsonb_build_object('ronde', v_r3, 'rondeTotal', v_tot, 'gelombang', w));
  end if;
  return r || jsonb_build_object('ongoing', false, 'chained', false, 'success', false, 'result', 'usai', 's6sabda', jsonb_build_object('gelombang', w, 'ronde', v_r3, 'total', v_tot),
    's6', game.s6_view(v_pid), 'cityId', game.current_city(v_pid), 'newCondition', game.ship_json(v_pid) -> 'Condition');
end $$;
select game.expose('api_resolvecombat');

-- ---------------------------------------------------------------------
-- 5. GM: lihat dan lepas kunci (pintu darurat)
-- ---------------------------------------------------------------------
create or replace function game.s6_gm_status(p_pid uuid) returns jsonb
language sql stable as $$
  select game.s6_gm_status_s6e(p_pid) || jsonb_build_object('kunci', jsonb_build_object('saya', game.s6_terkunci(p_pid),
    'daftar', (select coalesce(jsonb_agg(jsonb_build_object('nama', p.character_name, 'langkah', q.step + 1) order by p.character_name), '[]'::jsonb)
      from game.player_quests q join game.players p using (player_id) where q.quest_id = 's6' and q.step between 28 and 74 and game.s6_terkunci(q.player_id))))
$$;

create or replace function public.api_s6(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), '')); v_nama text := lower(btrim(coalesce(game.arg(a, 1), ''))); v_id uuid; r jsonb;
begin
  if v_pid is null then raise exception 'Aksi tidak dikenal.'; end if;
  if v_act = 'tempur' then return game.s6_act(v_pid, a); end if;
  if v_act = 'gm_lepas' then   -- nama kosong = akun GM sendiri
    if not game.is_gm(v_pid) then raise exception 'Aksi tidak dikenal.'; end if;
    if v_nama = '' then v_id := v_pid; else
      select player_id into v_id from game.players where lower(character_name) = v_nama or lower(username) = v_nama order by (lower(character_name) = v_nama) desc limit 1;
      if v_id is null then raise exception 'Kapten itu tidak ditemukan.'; end if;
    end if;
    if not game.s6_terkunci(v_id) then raise exception 'Kapten itu tidak sedang terkunci.'; end if;
    update game.player_quests set data = coalesce(data, '{}'::jsonb) || jsonb_build_object('lepas', game.now_ms()), updated_at = now() where player_id = v_id and quest_id = 's6';
    perform game.log(v_id, 'Titian menyala sebentar untukmu. Kau boleh pulang ke Mare.');
    return game.api_s6_s6e('["gm_status"]'::jsonb) || jsonb_build_object('s6', game.s6_view(v_pid));
  end if;
  if v_act = 'gm_langkah' and game.is_gm(v_pid) then   -- lompatan langkah memulai cerita dari keadaan bersih
    update game.player_quests set data = data - 'lepas' - 'ronde' - 'rondeTotal' - 'gelombang' where player_id = v_pid and quest_id = 's6';
  end if;
  r := game.api_s6_s6e(a);
  if v_act = 'gm_langkah' and game.s6_step(v_pid) >= 28 then
    update game.player_quests set data = jsonb_build_object('s28', game.now_ms()) || data where player_id = v_pid and quest_id = 's6';
  end if;
  return r;
end $$;
select game.expose('api_s6');

revoke all on function game.s6_view_s6e(uuid), game.s6_act_s6e(uuid, jsonb), game.s6_mg_izin_s6e(uuid, text, text, int), game.s6_gm_status_s6e(uuid), game.s5_act_s6e(uuid, jsonb), game.hr_streak_tick_s6e(uuid, date),
  game.hr_streak_json_s6e(uuid), game.api_resolvecombat_s6e(jsonb), game.api_s6_s6e(jsonb), game.s6_view(uuid), game.s6_act(uuid, jsonb), game.s6_mg_izin(uuid, text, text, int), game.s6_gm_status(uuid), game.s5_act(uuid, jsonb),
  game.hr_streak_tick(uuid, date), game.hr_streak_json(uuid), game.s6_boleh(uuid), game.s6_terkunci(uuid), game.s6_beku(uuid, date, date), game.s6_sabda_enc(uuid, int), game.s6_sabda_pasang(uuid, jsonb), game.s6_kapal_pulih(uuid)
  from public, anon, authenticated;
