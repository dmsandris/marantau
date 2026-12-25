-- =====================================================================
-- 0242 · S6 Bab 10 (langkah 67-75), bab penutup
--   Seluruh bab tanpa jeda gagal: s6_jeda_pasang tidak memasang apa pun selama langkah 67-75.
--   Langkah 69: Kapal Singgasana, tiga fase berantai di kota langkahnya. Fase dan HP tersimpan di data.raja. Kalah atau mundur = tetap berlabuh, kapal pulih, tanpa rugi.
--     Fase 1: enam kapal rantai (satu HP bersama) menembakkan rantai tiap 8 ronde; tembakannya menggores kapal pemain, tidak pernah menenggelamkan.
--     Fase 2 dan 3: sekutu bergiliran menembak. Fase 3 berhenti di 10 persen HP (hpFloor).
--     Bertahan 10 ronde atau lebih di langkah 33 membuat serangan mereka 15 persen lebih lemah.
--   api_s6 nyanyi: nama kapten yang menamatkan Saga 5 (tanpa akun di RekapSembunyi), untuk langkah 72.
--   Langkah 75: hadiah, data.tamat, lalu pemain dipindahkan ke Bjorneo. Kunci titian berakhir dengan sendirinya (s6_terkunci sampai langkah 74).
--   Pembungkus (akhiran _s6j): api_s6, s6_act, s6_jeda_pasang, s6_dengar, mg_listen_build, api_resolvecombat. Aman diulang.
-- =====================================================================
insert into game.config(key, value) values ('S6Gold10', '3300000') on conflict (key) do nothing;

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
    {"n":34,"bab":4, "c":"s5_p5", "gold":"S6Gold4"},

    {"n":35,"bab":5, "c":"s5_p4", "sisip":["timur",3]},
    {"n":36,"bab":5, "c":"s5_p4", "g":"susun"},
    {"n":37,"bab":5, "c":"s5_p4", "mg":["tupai","pesan"]},
    {"n":38,"bab":5, "c":"s5_p4", "mg":["kadet","sel"]},
    {"n":39,"bab":5, "c":"s5_p4", "pilih":["ikut","tinggal"]},
    {"n":40,"bab":5, "c":"s5_p4", "g":"sembunyi"},
    {"n":41,"bab":5, "c":"s5_p3", "sisip":["selatan",2], "gold":"S6Gold5"},

    {"n":42,"bab":6, "c":"s5_p3", "g":"seratus", "sisip":["selatan",3]},
    {"n":43,"bab":6, "laut":"s5_t4", "asal":"s5_p3", "cegat":"fajar"},
    {"n":44,"bab":6, "c":"s5_t4"},
    {"n":45,"bab":6, "c":"s5_t4", "g":"aurora"},
    {"n":46,"bab":6, "c":"s5_t4", "pilih":["tidak"], "tabung":"timur", "item":"surai"},
    {"n":47,"bab":6, "c":"s5_t4", "gold":"S6Gold6"},

    {"n":48,"bab":7, "c":"s5_p1", "g":"sandi", "sisip":["barat",2]},
    {"n":49,"bab":7, "c":"s5_p1", "g":"saksi", "sisip":["barat",1]},
    {"n":50,"bab":7, "c":"s5_t5"},
    {"n":51,"bab":7, "c":"s5_t5"},
    {"n":52,"bab":7, "c":"s5_t5", "pilih":["jujur"], "tabung":"barat", "item":"bulu"},
    {"n":53,"bab":7, "c":"s5_t5", "gold":"S6Gold7"},

    {"n":54,"bab":8, "c":"s5_p3", "g":"susun", "sisip":["selatan",1], "sisip3":"selatan"},
    {"n":55,"bab":8, "c":"s5_t3", "g":"selam"},
    {"n":56,"bab":8, "c":"s5_p6", "g":"sembunyi"},
    {"n":57,"bab":8, "c":"s5_p6", "pilih":["mana"], "benar":"mana"},
    {"n":58,"bab":8, "c":"s5_p6", "mg":["sumur","q58"], "sisip":["utara",2]},
    {"n":59,"bab":8, "c":"s5_t3", "g":"manifest", "tabung":"selatan", "item":"sisik"},
    {"n":60,"bab":8, "c":"s5_t3", "gold":"S6Gold8"},

    {"n":61,"bab":9, "c":"s5_p2", "g":"jejak", "sisip":["utara",1]},
    {"n":62,"bab":9, "laut":"s5_t7", "asal":"s5_p2", "tempur":"taring"},
    {"n":63,"bab":9, "c":"s5_t7", "mg":["listen","napas_utara"], "sisip":["utara",3]},
    {"n":64,"bab":9, "c":"s5_t7", "mg":["tali","sulit"], "sisip":["utara",3]},
    {"n":65,"bab":9, "c":"s5_t7", "tabung":"utara", "item":"pita"},
    {"n":66,"bab":9, "c":"s5_t7", "gold":"S6Gold9"},

    {"n":67,"bab":10, "c":"s5_p6", "mg":["listen","suara_kelima"]},
    {"n":68,"bab":10, "c":"s5_t1", "g":"genderang"},
    {"n":69,"bab":10, "c":"s5_t1", "tempur":"singgasana"},
    {"n":70,"bab":10, "c":"s5_t1", "pilih":["bacakan","serahkan"]},
    {"n":71,"bab":10, "c":"s5_t1"},
    {"n":72,"bab":10, "c":"s5_t1"},
    {"n":73,"bab":10, "c":"s5_t1"},
    {"n":74,"bab":10, "c":"s5_p5", "pilih":["maafkan","keluarga"]},
    {"n":75,"bab":10, "c":"s5_p1", "gold":"S6Gold10"}
  ]'::jsonb
$$;

do $$
begin
  drop function if exists game.s6_act_s6j(uuid, jsonb);
  alter function game.s6_act(uuid, jsonb) rename to s6_act_s6j;
  drop function if exists game.s6_jeda_pasang_s6j(uuid, text);
  alter function game.s6_jeda_pasang(uuid, text) rename to s6_jeda_pasang_s6j;
  drop function if exists game.s6_dengar_s6j(text);
  alter function game.s6_dengar(text) rename to s6_dengar_s6j;
  drop function if exists game.mg_listen_build_s6j(uuid, text, text, int);
  alter function game.mg_listen_build(uuid, text, text, int) rename to mg_listen_build_s6j;
  drop function if exists game.api_resolvecombat_s6j(jsonb);
  alter function public.api_resolvecombat(jsonb) rename to api_resolvecombat_s6j;
  alter function public.api_resolvecombat_s6j(jsonb) set schema game;
  drop function if exists game.api_s6_s6j(jsonb);
  alter function public.api_s6(jsonb) rename to api_s6_s6j;
  alter function public.api_s6_s6j(jsonb) set schema game;
end $$;

-- ---------------------------------------------------------------------
-- 1. Klimaks tidak terputus
-- ---------------------------------------------------------------------
create or replace function game.s6_jeda_pasang(p_pid uuid, p_kode text) returns int
language plpgsql as $$
begin
  if game.s6_step(p_pid) between 66 and 74 then return 0; end if;
  return game.s6_jeda_pasang_s6j(p_pid, p_kode);
end $$;

create or replace function game.s6_dengar(p_preset text) returns boolean
language sql immutable as $$ select coalesce(p_preset = 'suara_kelima', false) or game.s6_dengar_s6j(p_preset) $$;

create or replace function game.mg_listen_build(p_pid uuid, p_ctx text, p_preset text, p_assist int) returns jsonb
language plpgsql volatile as $$
declare r jsonb := game.mg_listen_build_s6j(p_pid, p_ctx, p_preset, p_assist);
begin
  if p_preset = 'suara_kelima' then r := r || jsonb_build_object('beats', 5, 'hits_needed', least(4, (r ->> 'hits_needed')::int), 'interval_ms', 2200, 'tol_ms', greatest(420, (r ->> 'tol_ms')::int)); end if;
  return r;
end $$;

-- ---------------------------------------------------------------------
-- 2. Menahan Sabda
-- ---------------------------------------------------------------------
create or replace function game.s6_raja_sekutu(p_w int, p_ronde int) returns text
language sql immutable as $$
  select (array['Sayap Gudrunita', 'Rakit batu Mak Jotunia', 'Perahu-perahu Kabutheim', 'Kapal tiga penjaga Aula Madu, yang akhirnya menghadap ke arah yang benar,', 'Palu lempar Mpu Eitri', 'Si Batuk, meriam teko Dotty,'])[1 + (p_ronde + p_w) % 6]
$$;

create or replace function game.s6_raja_enc(p_pid uuid, p_w int, p_hp numeric) returns jsonb
language plpgsql stable as $$
declare v_ammo numeric := game.voy_num(coalesce(game.ship_json(p_pid), '{}'::jsonb) -> 'MaxCannonAmmo'); v_hp int := (array[7200, 4000, 10000])[p_w]; v_kena int := (array[480, 400, 420])[p_w]; v_l numeric;
begin
  if v_ammo = 0 then v_ammo := game.cfg_num('CombatBaseAmmo', 3); end if;
  select case when coalesce((data ->> 'ronde')::int, 0) >= 10 then 0.85 else 1 end into v_l from game.player_quests where player_id = p_pid and quest_id = 's6';
  return jsonb_build_object('s6raja', p_w, 'monster', 's6_raja', 's5', true, 'enemyName', (array['Kapal Rantai', 'Perisai Aula', 'Hlidskjara'])[p_w], 'enemyLevel', p_w + 2, 'displayLevel', (array[14, 16, 18])[p_w],
    'rolledAt', game.iso(clock_timestamp()), 'round', 1, 'enemyMaxHp', v_hp, 'enemyHp', greatest(1, least(v_hp, coalesce(p_hp, v_hp))), 'maxAmmo', v_ammo, 'ammoRemaining', v_ammo,
    'atkPct', round((array[3, 3.5, 5])[p_w] * coalesce(v_l, 1), 3), 'dmgTaken', round(v_kena / (v_hp * 0.25), 6),
    'allyDmg', (array[90, 260, 260])[p_w], 'allyNote', game.s6_raja_sekutu(p_w, 1),
    'noTalk', true, 'noTalkMsg', 'Suaramu tidak sampai ke geladak itu. Belum.', 'noRam', true, 'noRamMsg', 'Kita menahannya, Kapten. Bukan menenggelamkannya.',
    'noLoot', true, 'softSink', true, 'softSinkMsg', 'Gudrunita menarik kapalmu keluar dari barisan. Awakmu sudah menambalnya, dan luka di lambung mereka tidak tertutup. Kembalilah saat kau siap.',
    'wonMsg', (array['Rantai keenam putus dan jatuh ke laut. Tak satu pun mengenai mereka berempat.', 'Perisai emas itu retak dari ujung ke ujung. Hlidskjara terbuka.', 'Meriam mereka berhenti. Dua lambung beradu, dan di antara keduanya hanya ada satu lompatan.'])[p_w],
    'greet', (array['Enam kapal membidik ke atas, ke empat kepala yang menunduk.', 'Di balik perisai itu, seseorang belum memberi perintah kedua.', 'Kapal Singgasana. Dua ratus tahun ia tidak pernah berlayar.'])[p_w],
    'shipLook', (array[
      '{"masts":2,"hull":"#2c2a30","trim":"#b08a3a","sail":"#cfc4a4","flag":"#8a1f1a","flagShape":"swallow","emblem":"none","pennant":"#b08a3a","ports":5,"muzzles":true,"rivets":true}',
      '{"khusus":"singgasana","perisai":1,"sizeK":1.12}', '{"khusus":"singgasana","perisai":0,"sizeK":1.12}']::jsonb[])[p_w])
    || case when p_w = 1 then '{"rantai":8}'::jsonb when p_w = 3 then '{"hpFloor":1000}'::jsonb else '{}'::jsonb end;
end $$;

create or replace function game.s6_raja_data(p_pid uuid, p_w int, p_hp numeric) returns void
language sql as $$
  update game.player_quests set data = coalesce(data, '{}'::jsonb) || jsonb_build_object('raja', jsonb_build_object('w', p_w, 'hp', p_hp)) where player_id = p_pid and quest_id = 's6'
$$;

create or replace function public.api_resolveCombat(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); enc jsonb; r jsonb; nx jsonb; w int; v_hasil text; v_c numeric; v_m numeric; v_kurang numeric;
begin
  if v_pid is not null then select pending_encounter into enc from game.player_location where player_id = v_pid for update; end if;
  if enc is null or jsonb_typeof(enc) <> 'object' or not (enc ? 's6raja') then return game.api_resolvecombat_s6j(a); end if;
  w := (enc ->> 's6raja')::int;
  if lower(coalesce(game.arg(a, 0), '')) = 'flee' then
    update game.player_location set pending_encounter = enc || '{"retreat":true,"retreatOk":true,"retreatMsg":"Kau mundur ke balik barisan. Hlidskjara tidak mengejar."}'::jsonb where player_id = v_pid;
  end if;
  r := game.api_resolvecombat_s6j(a); v_hasil := coalesce(r ->> 'result', '');

  if coalesce((r ->> 'ongoing')::boolean, false) then
    select pending_encounter into nx from game.player_location where player_id = v_pid;
    nx := nx || jsonb_build_object('allyNote', game.s6_raja_sekutu(w, coalesce((nx ->> 'round')::int, 1)));
    if w = 1 then
      if (nx ->> 'rantai')::int > 1 then nx := nx || jsonb_build_object('rantai', (nx ->> 'rantai')::int - 1);
      else   -- rantai ditembakkan: pemain memotong jalurnya dengan lambungnya sendiri. Tidak pernah menenggelamkan
        nx := nx || '{"rantai":8}'::jsonb; v_m := game.voy_max_cond(v_pid); select condition into v_c from game.ships where player_id = v_pid;
        v_kurang := floor(least(v_m * 0.12, greatest(0, v_c - 1))); if v_kurang > 0 then perform game.apply_condition_delta(v_pid, -v_kurang); end if;
        r := r || jsonb_build_object('rantaiLepas', v_kurang, 'newCondition', game.ship_json(v_pid) -> 'Condition', 'message', (r ->> 'message') || ' Rantai itu ditembakkan! Kau memotong jalurnya dengan lambungmu sendiri (-' || v_kurang || ' Condition).');
      end if;
    end if;
    update game.player_location set pending_encounter = nx where player_id = v_pid;
    perform game.s6_raja_data(v_pid, w, (nx ->> 'enemyHp')::numeric);
    return r || jsonb_build_object('encounter', nx);
  end if;
  if v_hasil = 'won' and w < 3 then
    nx := game.s6_raja_enc(v_pid, w + 1, null) || case when enc ? 'sk' then jsonb_build_object('sk', enc -> 'sk') else '{}'::jsonb end || case when enc ? 'bljAmmo' then jsonb_build_object('bljAmmo', true, 'maxAmmo', enc -> 'maxAmmo', 'ammoRemaining', enc -> 'maxAmmo') else '{}'::jsonb end;
    perform game.apply_condition_delta(v_pid, game.voy_decay_for_voyage(v_pid));
    perform game.s6_sabda_pasang(v_pid, nx);
    perform game.s6_raja_data(v_pid, w + 1, (nx ->> 'enemyHp')::numeric);
    return r || jsonb_build_object('ongoing', true, 'chained', true, 'encounter', nx, 'newCondition', game.ship_json(v_pid) -> 'Condition');
  end if;
  update game.player_location set destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = v_pid;
  perform game.s6_kapal_pulih(v_pid);
  if v_hasil = 'won' then
    if game.s6_steps() -> game.s6_step(v_pid) ->> 'tempur' = 'singgasana' then perform game.s6_tuntas(v_pid, 69, null); end if;
    update game.player_quests set data = data - 'raja' where player_id = v_pid and quest_id = 's6';
  else perform game.s6_raja_data(v_pid, w, (enc ->> 'enemyHp')::numeric); end if;
  return r || jsonb_build_object('s6raja', v_hasil = 'won', 's6', game.s6_view(v_pid), 'cityId', game.current_city(v_pid), 'newCondition', game.ship_json(v_pid) -> 'Condition');
end $$;
select game.expose('api_resolvecombat');

-- ---------------------------------------------------------------------
-- 3. Cerita
-- ---------------------------------------------------------------------
create or replace function game.s6_act(p_pid uuid, a jsonb) returns jsonb
language plpgsql as $$
declare v_act text := lower(coalesce(game.arg(a, 0), '')); v_n int := game.s6_step(p_pid) + 1; r jsonb; d jsonb; b jsonb; w text;
begin
  if v_n = 69 and v_act in ('maju', 'gagal', 'tempur') and game.s6_boleh(p_pid) then
    if v_act <> 'tempur' then raise exception 'Kapal Singgasana masih di depanmu, Kapten.'; end if;
    if game.arg_int(a, 1) is distinct from 69 then raise exception 'Ceritanya sudah bergeser, Kapten. Dengarkan lagi.'; end if;
    d := game.s6_steps() -> 68; perform 1 from game.player_location where player_id = p_pid for update;
    w := game.s6_di_tempat(p_pid, d); if w is not null then raise exception '%', w; end if;
    select coalesce(data -> 'raja', '{}'::jsonb) into b from game.player_quests where player_id = p_pid and quest_id = 's6';
    perform game.s6_kapal_pulih(p_pid);
    perform game.s6_sabda_pasang(p_pid, game.s6_raja_enc(p_pid, greatest(1, least(3, coalesce((b ->> 'w')::int, 1))), (b ->> 'hp')::numeric));
    return jsonb_build_object('s6', game.s6_view(p_pid), 'tempur', true);
  end if;
  r := game.s6_act_s6j(p_pid, a);
  if v_n = 75 and v_act = 'maju' and coalesce((r ->> 'maju')::boolean, false) then
    update game.player_quests set data = data || '{"tamat":true}'::jsonb where player_id = p_pid and quest_id = 's6';
    perform game.s5_pindah(p_pid, 'mare', 'bjorneo');
    perform game.log(p_pid, 'Titian tujuh warna mengantarmu pulang ke Bjorneo.');
    r := r || jsonb_build_object('s6', game.s6_view(p_pid), 'pulang', true);
  end if;
  return r;
end $$;

-- Nama yang ikut bernyanyi: kapten yang menamatkan Saga 5, urut dari yang pertama. Pemanggilnya sendiri tidak ikut disebut.
create or replace function game.s6_penyanyi(p_pid uuid) returns jsonb
language sql stable as $$
  select coalesce(jsonb_agg(nama order by urut, nama), '[]'::jsonb) from (
    select p.character_name nama, case when q.data ->> 's70' ~ '^[0-9]+$' then (q.data ->> 's70')::numeric else 9e15 end urut
      from game.player_quests q join game.players p using (player_id)
     where q.quest_id = 's5' and coalesce((q.data ->> 'tamat')::boolean, false) and p.player_id <> p_pid and coalesce(p.character_name, '') <> ''
       and not (lower(coalesce(p.username, '')) = any (string_to_array(lower(replace(coalesce(game.cfg('RekapSembunyi'), ''), ' ', '')), ',')))
     order by 2, 1 limit 60) t
$$;

create or replace function public.api_s6(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), '')); r jsonb;
begin
  if v_act = 'nyanyi' then
    if v_pid is null or not (game.is_gm(v_pid) or game.s6_step(v_pid) >= 71) then raise exception 'Aksi tidak dikenal.'; end if;
    return jsonb_build_object('nama', game.s6_penyanyi(v_pid));
  end if;
  r := game.api_s6_s6j(a);
  if v_act = 'gm_langkah' and game.is_gm(v_pid) then
    update game.player_quests set data = data - 'raja' - 'tamat' where player_id = v_pid and quest_id = 's6' and (data ? 'raja' or data ? 'tamat');
    r := r || jsonb_build_object('s6', game.s6_view(v_pid));
  end if;
  return r;
end $$;
select game.expose('api_s6');

revoke all on function game.s6_steps(), game.s6_jeda_pasang(uuid, text), game.s6_jeda_pasang_s6j(uuid, text), game.s6_dengar(text), game.s6_dengar_s6j(text), game.mg_listen_build(uuid, text, text, int), game.mg_listen_build_s6j(uuid, text, text, int),
  game.s6_raja_sekutu(int, int), game.s6_raja_enc(uuid, int, numeric), game.s6_raja_data(uuid, int, numeric), game.api_resolvecombat_s6j(jsonb), game.api_s6_s6j(jsonb), game.s6_act(uuid, jsonb), game.s6_act_s6j(uuid, jsonb), game.s6_penyanyi(uuid)
  from public, anon, authenticated;
