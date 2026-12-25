-- =====================================================================
-- 0241 · S6 Bab 9 (langkah 61-66)
--   Langkah 62 = laut + tempur: berlayar ke tujuannya memasang tiga gelombang berantai di detik kedatangan (voy_roll_encounter).
--     Gelombang dan HP lawan tersimpan di data.taring antar serangan. Kalah atau mundur = kembali ke pulau asal, kapal dipulihkan, tidak ada yang hilang.
--     Menang gelombang terakhir = langkah selesai dan kapal merapat di tujuan.
--   Langkah 64: gagal tidak memasang jeda. Langkah 65: tabung utara (aturan tabung: 0238).
--   Pembungkus (akhiran _s6i): api_s6, s6_act, s5_mg_efek, api_setsail, api_resolvecombat. voy_roll_encounter didefinisikan ulang (salinan 0237 + satu cabang). Aman diulang.
-- =====================================================================
insert into game.config(key, value) values ('S6Gold9', '1800000') on conflict (key) do nothing;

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
    {"n":66,"bab":9, "c":"s5_t7", "gold":"S6Gold9"}
  ]'::jsonb
$$;

do $$
begin
  drop function if exists game.s6_act_s6i(uuid, jsonb);
  alter function game.s6_act(uuid, jsonb) rename to s6_act_s6i;
  drop function if exists game.s5_mg_efek_s6i(uuid, game.mg_session, boolean);
  alter function game.s5_mg_efek(uuid, game.mg_session, boolean) rename to s5_mg_efek_s6i;
  drop function if exists game.api_setsail_s6i(jsonb);
  alter function public.api_setsail(jsonb) rename to api_setsail_s6i;
  alter function public.api_setsail_s6i(jsonb) set schema game;
  drop function if exists game.api_resolvecombat_s6i(jsonb);
  alter function public.api_resolvecombat(jsonb) rename to api_resolvecombat_s6i;
  alter function public.api_resolvecombat_s6i(jsonb) set schema game;
  drop function if exists game.api_s6_s6i(jsonb);
  alter function public.api_s6(jsonb) rename to api_s6_s6i;
  alter function public.api_s6_s6i(jsonb) set schema game;
end $$;

-- ---------------------------------------------------------------------
-- 1. Kawanan Taring Es
-- ---------------------------------------------------------------------
create or replace function game.s6_taring_enc(p_pid uuid, p_w int, p_hp numeric) returns jsonb
language plpgsql stable as $$
declare v_ammo numeric := game.voy_num(coalesce(game.ship_json(p_pid), '{}'::jsonb) -> 'MaxCannonAmmo'); v_hp int := (array[2500, 4000, 6000])[p_w]; v_kena int := (array[330, 360, 400])[p_w];
begin
  if v_ammo = 0 then v_ammo := game.cfg_num('CombatBaseAmmo', 3); end if;
  return jsonb_build_object('s6taring', p_w, 'monster', 's6_taring', 's5', true, 'monsterVisual', (array['taring_muda', 'taring_tua', 'taring_induk'])[p_w],
    'enemyName', (array['Taring Muda', 'Taring Tua', 'Induk Lolongan'])[p_w], 'enemyLevel', p_w + 1, 'displayLevel', p_w + 8,
    'rolledAt', game.iso(clock_timestamp()), 'round', 1, 'enemyMaxHp', v_hp, 'enemyHp', greatest(1, least(v_hp, coalesce(p_hp, v_hp))), 'maxAmmo', v_ammo, 'ammoRemaining', v_ammo,
    'atkPct', (array[4, 5, 7])[p_w], 'dmgTaken', round(v_kena / (v_hp * 0.25), 6),
    'noTalk', true, 'noTalkMsg', 'Lolongan tidak bisa ditawar.', 'noRam', true, 'noRamMsg', 'Es itu lebih keras dari haluanmu.',
    'noLoot', true, 'softSink', true, 'softSinkMsg', 'Kawanan itu menyeret kapalmu kembali ke selatan. Awakmu sudah menambal semuanya, dan luka di tubuh es itu tidak menutup. Kembalilah saat kau siap.',
    'wonMsg', (array['Kawanan muda itu pecah menjadi serpihan. Di belakangnya, sesuatu yang lebih tua mengangkat kepala.', 'Yang tua retak dari dahi sampai ekor. Lalu semua lolongan berhenti, tinggal satu.', 'Lolongan terakhir itu putus di tengah.'])[p_w],
    'greet', (array['Lolongan itu membeku di udara, lalu melompat ke laut.', 'Bekas lukanya terbuat dari retakan. Ia sudah lama berjaga di sini.', 'Setiap serigala di kawanan ini lahir dari tenggorokannya.'])[p_w]);
end $$;

create or replace function game.s6_taring_data(p_pid uuid, p_w int, p_hp numeric) returns void
language sql as $$
  update game.player_quests set data = coalesce(data, '{}'::jsonb) || jsonb_build_object('taring', jsonb_build_object('w', p_w, 'hp', p_hp)) where player_id = p_pid and quest_id = 's6'
$$;

-- Langkah kawanan sedang menunggu di jalur ke p_dest?
create or replace function game.s6_taring_di(p_pid uuid, p_dest text) returns boolean
language plpgsql stable as $$
declare d jsonb := game.s6_steps() -> game.s6_step(p_pid);
begin
  return coalesce(d ->> 'tempur' = 'taring' and d ->> 'laut' = p_dest, false) and game.s6_eligible(p_pid) and game.s6_boleh(p_pid);
exception when others then return false;
end $$;

-- Salinan 0237 + satu cabang di awal. Harus tetap memanggil voy_roll_encounter_bay (dibaca 0202).
create or replace function game.voy_roll_encounter(p_pid uuid, p_dest text) returns jsonb
language plpgsql volatile as $$
declare v jsonb; b jsonb; asal text;
begin
  if game.s6_sita(p_pid) then return null; end if;
  if game.s6_taring_di(p_pid, p_dest) then
    select coalesce(data -> 'taring', '{}'::jsonb) into b from game.player_quests where player_id = p_pid and quest_id = 's6';
    return game.s6_taring_enc(p_pid, greatest(1, least(3, coalesce((b ->> 'w')::int, 1))), (b ->> 'hp')::numeric);
  end if;
  v := game.voy_roll_encounter_bay(p_pid, p_dest);
  begin
    if jsonb_typeof(v) = 'object' and v ->> 'randomPirate' = 'true' and game.jd_fase() = 'tenang' then return null; end if;
    if game.jd_fase() in ('cegat1', 'cegat2', 'serbu', 'gelanggang')
       and (v is null or jsonb_typeof(v) <> 'object' or v ->> 'jd' = 'true' or v ->> 'randomPirate' = 'true') then
      select city_id into asal from game.player_location where player_id = p_pid;
      if asal is distinct from p_dest and not game.jd_rute_aman(p_pid, asal, p_dest) and game.jd_bay_muncul(p_pid) then
        b := game.jd_bay_enc(p_pid);
        if b is not null then
          insert into game.jd_bayangan as t (player_id, temu, hari, hari_game) values (p_pid, 1, game.jd_hari(), game.game_day())
          on conflict (player_id) do update set temu = t.temu + 1, hari = excluded.hari, hari_game = excluded.hari_game;
          return b;
        end if;
      end if;
    end if;
  exception when others then
    raise warning '[jd bayangan] gagal: %', sqlerrm;
  end;
  return v;
end $$;

-- Jalur kawanan tidak memakai pencegatan ombak
create or replace function public.api_setSail(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); r jsonb;
begin
  r := game.api_setsail_s6i(a);
  if v_pid is not null and game.s6_taring_di(v_pid, game.arg(a, 0)) then perform game.s5_sdata_set(v_pid, null, array['cegat']); end if;
  return r;
end $$;
select game.expose('api_setsail');

create or replace function public.api_resolveCombat(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); l game.player_location; enc jsonb; r jsonb; nx jsonb; w int; v_hasil text;
begin
  if v_pid is not null then select * into l from game.player_location where player_id = v_pid for update; enc := l.pending_encounter; end if;
  if enc is null or jsonb_typeof(enc) <> 'object' or not (enc ? 's6taring') then return game.api_resolvecombat_s6i(a); end if;
  w := (enc ->> 's6taring')::int;
  if lower(coalesce(game.arg(a, 0), '')) = 'flee' then
    update game.player_location set pending_encounter = enc || '{"retreat":true,"retreatOk":true,"retreatMsg":"Kau memutar haluan. Kawanan itu tidak mengejar, dan luka di tubuh es mereka tidak menutup."}'::jsonb where player_id = v_pid;   -- mundur selalu berhasil, dan selalu ke pulau asal. Tidak dipasang sejak awal: sk_konteks menolak kitab dewa bila ada retreatOk
  elsif w < 3 then
    update game.player_location set destination_city_id = l.city_id where player_id = v_pid;   -- menang di tengah rantai tidak boleh membuat kapal merapat di tujuan
  end if;
  r := game.api_resolvecombat_s6i(a);
  v_hasil := coalesce(r ->> 'result', '');

  if coalesce((r ->> 'ongoing')::boolean, false) then
    update game.player_location set destination_city_id = l.destination_city_id where player_id = v_pid returning pending_encounter into nx;
    perform game.s6_taring_data(v_pid, w, (nx ->> 'enemyHp')::numeric);
    return r;
  end if;
  if v_hasil = 'won' and w < 3 then
    nx := game.s6_taring_enc(v_pid, w + 1, null) || case when enc ? 'sk' then jsonb_build_object('sk', enc -> 'sk') else '{}'::jsonb end || case when enc ? 'bljAmmo' then jsonb_build_object('bljAmmo', true, 'maxAmmo', enc -> 'maxAmmo', 'ammoRemaining', enc -> 'maxAmmo') else '{}'::jsonb end;
    perform game.apply_condition_delta(v_pid, game.voy_decay_for_voyage(v_pid));   -- belum merapat: penyusutan pelayaran dikembalikan
    update game.player_location set city_id = l.city_id, destination_city_id = l.destination_city_id, depart_at = l.depart_at, arrive_at = l.arrive_at, arrived_game_day = l.arrived_game_day, pending_encounter = nx where player_id = v_pid;
    perform game.s6_taring_data(v_pid, w + 1, (nx ->> 'enemyHp')::numeric);
    return r || jsonb_build_object('ongoing', true, 'chained', true, 'encounter', nx, 'newCondition', game.ship_json(v_pid) -> 'Condition');
  end if;
  if v_hasil = 'won' then
    if game.s6_steps() -> game.s6_step(v_pid) ->> 'tempur' = 'taring' then perform game.s6_tuntas(v_pid, 62, null); end if;
    update game.player_quests set data = data - 'taring' where player_id = v_pid and quest_id = 's6';
    return r || jsonb_build_object('s6taring', true, 's6', game.s6_view(v_pid));
  end if;
  perform game.s6_taring_data(v_pid, w, (enc ->> 'enemyHp')::numeric);
  perform game.s6_kapal_pulih(v_pid);
  return r || jsonb_build_object('s6taring', false, 'newCondition', game.ship_json(v_pid) -> 'Condition', 's6', game.s6_view(v_pid));
end $$;
select game.expose('api_resolvecombat');

-- ---------------------------------------------------------------------
-- 2. Cerita
-- ---------------------------------------------------------------------
create or replace function game.s6_act(p_pid uuid, a jsonb) returns jsonb
language plpgsql as $$
begin
  if lower(coalesce(game.arg(a, 0), '')) in ('maju', 'gagal', 'tempur') and coalesce(game.s6_steps() -> game.s6_step(p_pid) ->> 'tempur', '') = 'taring' and game.s6_boleh(p_pid) then
    raise exception 'Kawanan itu menunggu di jalur ke utara, Kapten. Berlayarlah.';
  end if;
  return game.s6_act_s6i(p_pid, a);
end $$;

-- Lompatan GM memulai kawanan dan interaksi dari keadaan segar
create or replace function public.api_s6(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); r jsonb := game.api_s6_s6i(a);
begin
  if lower(coalesce(game.arg(a, 0), '')) = 'gm_langkah' and game.is_gm(v_pid) then   -- s<langkah> baru = klien tidak mengira interaksi lompatan sebelumnya masih berlaku
    update game.player_quests set data = (coalesce(data, '{}'::jsonb) - 'taring') || case when step > 0 then jsonb_build_object('s' || step, game.now_ms()) else '{}'::jsonb end where player_id = v_pid and quest_id = 's6';
    r := r || jsonb_build_object('s6', game.s6_view(v_pid));
  end if;
  return r;
end $$;
select game.expose('api_s6');

create or replace function game.s5_mg_efek(p_pid uuid, p_s game.mg_session, p_won boolean) returns jsonb
language plpgsql as $$
declare r jsonb := game.s5_mg_efek_s6i(p_pid, p_s, p_won);
begin
  if p_won or p_s.kind <> 'tali' or p_s.context <> 'quest' or game.s6_step(p_pid) <> 63 then return r; end if;
  delete from game.s6_jeda where player_id = p_pid and kode = 'mg:tali:' || p_s.preset;   -- gurunya hanya berkata: lagi
  return r || '{"jeda":0}'::jsonb;
end $$;

revoke all on function game.s6_steps(), game.s6_taring_enc(uuid, int, numeric), game.s6_taring_data(uuid, int, numeric), game.s6_taring_di(uuid, text), game.voy_roll_encounter(uuid, text),
  game.api_s6_s6i(jsonb), game.api_setsail_s6i(jsonb), game.api_resolvecombat_s6i(jsonb), game.s6_act_s6i(uuid, jsonb), game.s6_act(uuid, jsonb), game.s5_mg_efek_s6i(uuid, game.mg_session, boolean), game.s5_mg_efek(uuid, game.mg_session, boolean)
  from public, anon, authenticated;
