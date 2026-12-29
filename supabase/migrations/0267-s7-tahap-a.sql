-- =====================================================================
-- 0267 · Saga 7, Tahap A (langkah 1-25)
--   Tertutup untuk umum: S7aOpen = '0', hanya akun FiturPenguji. Syarat: Saga 6 tamat (langkah 75).
--   player_quests: 's7p' = tiga pertanda (step 0-3), 's7' = cerita (step = langkah terakhir yang selesai).
--   api_s7: status, pertanda, laut, robot, kirim, gagal, maju, dan gm_*.
--   Pembungkus (akhiran _s7a): s5_view, voy_roll_encounter, api_resolveCombat, s6_mg_izin, s6_mg_menang, s6_jeda_pasang, kd_req_ok, kd_list. Aman diulang.
--   Tidak ada gold di tahap ini. Setoran langkah 5 tersimpan di server dan boleh dicicil. Pertempuran langkah 19 tidak merugikan apa pun.
-- =====================================================================
insert into game.config(key, value) values ('S7aOpen', '0'), ('S7JedaMenit', '8') on conflict (key) do nothing;

insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort)
values ('bentuk_airship', 'rupa', 'bentuk', null, 'Steampunk Airship', 'legenda', 0, null,
        'Layar-layar lamamu dijahit menjadi balon, cerobongnya di belakang, jangkarnya tetap ikut. Saat berlayar, laut hanya menyentuh bayangannya.', 'Teplon Mask',
        '{"s7":true,"hint":"Belum terbuka."}'::jsonb, true, true, 355)
on conflict (id) do update set rak = excluded.rak, slot = excluded.slot, set_id = excluded.set_id, name = excluded.name, rarity = excluded.rarity, price = excluded.price,
  info = excluded.info, tokoh = excluded.tokoh, req = excluded.req, exclusive = excluded.exclusive, active = excluded.active, sort = excluded.sort;

-- ---------------------------------------------------------------------
-- Pembungkus: simpan versi sebelumnya. Aman diulang, sendirian maupun bersama berkas-berkas sebelumnya
-- ---------------------------------------------------------------------
do $$
declare k record;
begin
  for k in select * from (values
      ('game.s5_view', 'uuid'), ('game.voy_roll_encounter', 'uuid, text'), ('game.s6_mg_izin', 'uuid, text, text, int'), ('game.s6_mg_menang', 'uuid, game.mg_session'),
      ('game.s6_jeda_pasang', 'uuid, text'), ('game.kd_req_ok', 'uuid, text'), ('game.kd_list', 'uuid'), ('public.api_resolvecombat', 'jsonb')) v(f, arg) loop
    if position('_s7a(' in pg_get_functiondef(to_regprocedure(k.f || '(' || k.arg || ')'))) > 0 then continue; end if;   -- berkas ini diulang sendirian: sudah terbungkus
    execute format('drop function if exists game.%I(%s)', split_part(k.f, '.', 2) || '_s7a', k.arg);
    execute format('alter function %s(%s) rename to %I', k.f, k.arg, split_part(k.f, '.', 2) || '_s7a');
    if k.f like 'public.%' then execute format('alter function public.%I(%s) set schema game', split_part(k.f, '.', 2) || '_s7a', k.arg); end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Langkah. c = kota; laut = selesai di tengah pelayaran; g = mini game dinilai klien; mg = dinilai server; pilih/benar = jawaban;
--   kirim = setoran; robot = tiga saksi; tempur = pertempuran pasti; cari = kartunya baru terbuka di bangunan yang benar
-- ---------------------------------------------------------------------
create or replace function game.s7_steps() returns jsonb
language sql immutable as $$ select '[
  {"n":1,"bab":1,"at":"tavern","pilih":["tua","muda","keduanya","tidak_ada"],"benar":"tidak_ada"},
  {"n":2,"bab":1,"laut":true,"g":true,"item":"gigi"},
  {"n":3,"bab":1,"c":"rantai_lama","at":"balaikongsi","cari":true},
  {"n":4,"bab":1,"c":"rantai_lama","at":"balaikongsi"},
  {"n":5,"bab":1,"c":"rantai_lama","at":"balaikongsi","kirim":{"besi":40,"silk":30,"oli_hitam":20,"kayu_cendana":10,"emas":5,"beras":20}},
  {"n":6,"bab":1,"c":"rantai_lama","at":"balaikongsi","g":true},
  {"n":7,"bab":1,"c":"rantai_lama","at":"balaikongsi"},
  {"n":8,"bab":1,"c":"rantai_lama","at":"balaikongsi"},
  {"n":9,"bab":2,"c":"marie_regal"},
  {"n":10,"bab":2,"c":"marie_regal","cari":true,"robot":["ship","market","tavern"],"pilih":["r02","p14","k11","tidak_ada"],"benar":"tidak_ada"},
  {"n":11,"bab":2,"c":"marie_regal","at":"tasks","cari":true},
  {"n":12,"bab":2,"c":"toogood","at":"tavern","cari":true},
  {"n":13,"bab":2,"c":"marie_regal","at":"ship","cari":true,"g":true},
  {"n":14,"bab":2,"c":"marie_regal","at":"market","cari":true},
  {"n":15,"bab":2,"c":"marie_regal","at":"warehouse","cari":true,"g":true},
  {"n":16,"bab":2,"c":"marie_regal","at":"bank","cari":true,"g":true},
  {"n":17,"bab":2,"c":"marie_regal","at":"library","cari":true,"g":true},
  {"n":18,"bab":2,"c":"marie_regal","at":"market","item":"flux"},
  {"n":19,"bab":3,"c":"rantai_lama","tempur":true,"g":true},
  {"n":20,"bab":3,"c":"rantai_lama","at":"balaikongsi"},
  {"n":21,"bab":3,"c":"rantai_lama","at":"balaikongsi","rupa":"bentuk_airship"},
  {"n":22,"bab":3,"c":"rantai_lama","at":"balaikongsi","mg":["tali","layar"]},
  {"n":23,"bab":3,"c":"rantai_lama","at":"balaikongsi","mg":["batu","geladak"]},
  {"n":24,"bab":3,"c":"rantai_lama","at":"balaikongsi","g":true},
  {"n":25,"bab":3,"c":"rantai_lama","at":"balaikongsi","cari":true,"item":"halaman"}
]'::jsonb $$;
create or replace function game.s7_ada() returns int language sql immutable as $$ select jsonb_array_length(game.s7_steps()) $$;

create or replace function game.s7_step(p_pid uuid) returns int
language sql stable as $$ select coalesce((select step from game.player_quests where player_id = p_pid and quest_id = 's7'), 0) $$;
create or replace function game.s7_pertanda(p_pid uuid) returns int
language sql stable as $$ select coalesce((select step from game.player_quests where player_id = p_pid and quest_id = 's7p'), 0) $$;
-- GM boleh menguji tanpa menamatkan Saga 6, tapi hanya sesudah memakai alat GM (barisnya sudah ada)
create or replace function game.s7_eligible(p_pid uuid) returns boolean
language sql stable as $$
  select p_pid is not null and game.fitur_on(p_pid, 'S7aOpen')
    and (game.s6_step(p_pid) >= 75 or (game.is_gm(p_pid) and exists (select 1 from game.player_quests where player_id = p_pid and quest_id in ('s7', 's7p'))))
$$;
-- langkah aktif, atau null (belum berhak, pertanda belum lengkap, atau langkah yang tersedia sudah habis)
create or replace function game.s7_kini(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v int;
begin
  if not game.s7_eligible(p_pid) then return null; end if;
  v := game.s7_step(p_pid);
  if v = 0 and game.s7_pertanda(p_pid) < 3 then return null; end if;
  return game.s7_steps() -> v;
end $$;

create or replace function game.s7_jeda_pasang(p_pid uuid, p_kode text) returns int
language plpgsql as $$
declare v numeric := greatest(0, game.cfg_num('S7JedaMenit', 8));
begin
  if v <= 0 then return 0; end if;
  insert into game.s6_jeda(player_id, kode, sampai) values (p_pid, p_kode, clock_timestamp() + make_interval(secs => v * 60))
  on conflict (player_id, kode) do update set sampai = excluded.sampai;
  return game.s6_jeda_sisa(p_pid, p_kode);
end $$;
-- jeda langkah ini: gagal di kartu, atau gagal di mini game yang dinilai server
create or replace function game.s7_jeda(p_pid uuid, d jsonb) returns int
language sql stable as $$
  select greatest(game.s6_jeda_sisa(p_pid, 's7:' || (d ->> 'n')),
    case when d ? 'mg' then game.s6_jeda_sisa(p_pid, 'mg:' || (d -> 'mg' ->> 0) || ':' || (d -> 'mg' ->> 1)) else 0 end)
$$;

create or replace function game.s7_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v_step int; d jsonb; dt jsonb; v jsonb; v_p int;
begin
  if not game.s7_eligible(p_pid) then return null; end if;
  v_step := game.s7_step(p_pid); v_p := case when v_step > 0 then 3 else game.s7_pertanda(p_pid) end; d := game.s7_kini(p_pid);
  select data into dt from game.player_quests where player_id = p_pid and quest_id = 's7'; dt := coalesce(dt, '{}'::jsonb);
  v := jsonb_build_object('p', v_p, 'step', v_step, 'ada', game.s7_ada(), 'd', d, 'jeda', case when d is null then 0 else game.s7_jeda(p_pid, d) end,
    'data', (select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) from jsonb_each(dt) where key ~ '^(item_|r_|mg[0-9]+$)' or key in ('laut', 'langit')));
  if d ? 'kirim' then
    v := v || jsonb_build_object('kirim', (select jsonb_agg(jsonb_build_object('id', k.key, 'nama', c.name, 'perlu', (k.value)::int,
        'ada', coalesce((dt -> 'kirim' ->> k.key)::int, 0), 'palka', coalesce((select qty from game.inventory where player_id = p_pid and item_id = k.key), 0)) order by (k.value)::int desc, k.key)
      from jsonb_each_text(d -> 'kirim') k join game.commodities c on c.id = k.key));
  end if;
  return v;
end $$;

create or replace function game.s7_tuntas(p_pid uuid, p_n int, p_tambah jsonb) returns void
language plpgsql as $$
declare v_step int; d jsonb; v_id text; v_lama jsonb;
begin
  select step into v_step from game.player_quests where player_id = p_pid and quest_id = 's7' for update;
  if v_step is null or v_step + 1 <> p_n then raise exception 'Ceritanya sudah bergeser, Kapten. Dengarkan lagi.'; end if;
  d := game.s7_steps() -> v_step;
  if d ? 'rupa' then   -- semua rupa dilepas (tetap milik kapten), lalu kapalnya memakai rupa baru
    v_id := d ->> 'rupa';
    insert into game.kd_loadout(player_id) values (p_pid) on conflict (player_id) do nothing;
    select equipped into v_lama from game.kd_loadout where player_id = p_pid for update;
    perform game.kd_grant(p_pid, v_id, 1, 's7');
    update game.kd_loadout set equipped = jsonb_build_object('bentuk', v_id) where player_id = p_pid;
    p_tambah := coalesce(p_tambah, '{}'::jsonb) || jsonb_build_object('rupa_lama', coalesce(v_lama, '{}'::jsonb));
  end if;
  update game.player_quests set step = v_step + 1, updated_at = now(),
    data = coalesce(data, '{}'::jsonb) || coalesce(p_tambah, '{}'::jsonb) || jsonb_build_object('s' || p_n, game.now_ms())
      || case when d ? 'item' then jsonb_build_object('item_' || (d ->> 'item'), true) else '{}'::jsonb end
   where player_id = p_pid and quest_id = 's7';
  perform game.log(p_pid, 'Langit berasap: langkah ' || p_n || ' selesai.');
end $$;

-- Langkah ini boleh dikerjakan di sini? null = boleh
create or replace function game.s7_di_tempat(p_pid uuid, d jsonb) returns text
language plpgsql stable as $$
declare dt jsonb; l game.player_location;
begin
  if game.s5_di_seberang(p_pid) then return 'Ceritanya menunggu di Mare, Kapten.'; end if;
  select data into dt from game.player_quests where player_id = p_pid and quest_id = 's7'; dt := coalesce(dt, '{}'::jsonb);
  select * into l from game.player_location where player_id = p_pid;
  if coalesce((d ->> 'laut')::boolean, false) then
    if jsonb_typeof(l.pending_encounter) = 'object' then return 'Hadapi dulu yang menghadang, Kapten.'; end if;
    if game.in_transit(p_pid) or dt ? 'laut' or coalesce(dt ->> 'k1', '') is distinct from game.current_city(p_pid) then return null; end if;
    return 'Belum ada apa-apa di geladak. Berlayarlah dulu, Kapten.';
  end if;
  if game.in_transit(p_pid) then return 'Merapat dulu di pelabuhan, Kapten.'; end if;
  if d ? 'c' and game.current_city(p_pid) is distinct from (d ->> 'c') then return 'Tidak ada yang perlu dibicarakan di sini, Kapten.'; end if;
  if coalesce((d ->> 'tempur')::boolean, false) and not (dt ? 'langit') then return 'Langit masih tenang, Kapten.'; end if;
  return null;
end $$;

create or replace function game.s7_act(p_pid uuid, a jsonb) returns jsonb
language plpgsql as $$
declare v_act text := lower(coalesce(game.arg(a, 0), '')); v_n int; v_res text; d jsonb; dt jsonb; w text; l game.player_location; v_v text; v_step int; k record; v_q int; v_i int; v_habis boolean; v_kirim jsonb; v_baru jsonb := '{}'::jsonb;
begin
  if not game.s7_eligible(p_pid) then raise exception 'Aksi tidak dikenal.'; end if;
  if v_act = 'status' then return jsonb_build_object('s7', game.s7_view(p_pid)); end if;

  if v_act = 'pertanda' then   -- dicatat hanya bila benar-benar melintas di layar; satu pelayaran satu kali
    select * into l from game.player_location where player_id = p_pid;
    if game.s7_step(p_pid) > 0 or coalesce(l.destination_city_id, '') = '' or l.depart_at is null or jsonb_typeof(l.pending_encounter) = 'object' or game.s5_di_seberang(p_pid) then
      return jsonb_build_object('s7', game.s7_view(p_pid)); end if;
    v_v := floor(extract(epoch from l.depart_at) * 1000)::bigint::text;
    insert into game.player_quests(player_id, quest_id, step, data) values (p_pid, 's7p', 0, '{}'::jsonb) on conflict (player_id, quest_id) do nothing;
    update game.player_quests set step = step + 1, updated_at = now(), data = coalesce(data, '{}'::jsonb) || jsonb_build_object('v', v_v)
     where player_id = p_pid and quest_id = 's7p' and step < 3 and coalesce(data ->> 'v', '') <> v_v;
    return jsonb_build_object('s7', game.s7_view(p_pid));
  end if;

  d := game.s7_kini(p_pid);
  if d is null then raise exception 'Belum ada yang menunggu di sini, Kapten.'; end if;
  insert into game.player_quests(player_id, quest_id, step, data) values (p_pid, 's7', 0, '{}'::jsonb) on conflict (player_id, quest_id) do nothing;
  select step, coalesce(data, '{}'::jsonb) into v_step, dt from game.player_quests where player_id = p_pid and quest_id = 's7' for update;
  d := game.s7_steps() -> v_step;
  if d is null then raise exception 'Belum ada yang menunggu di sini, Kapten.'; end if;

  if v_act = 'laut' then   -- jelaga sudah terlihat di pelayaran ini; kartunya boleh dibuka lagi sesudah merapat
    if coalesce((d ->> 'laut')::boolean, false) and game.in_transit(p_pid) and not game.s5_di_seberang(p_pid) and not (dt ? 'laut') then
      update game.player_quests set data = coalesce(data, '{}'::jsonb) || '{"laut":true}'::jsonb where player_id = p_pid and quest_id = 's7'; end if;
    return jsonb_build_object('s7', game.s7_view(p_pid));
  end if;
  if v_act not in ('robot', 'kirim', 'gagal', 'maju') then raise exception 'Aksi tidak dikenal.'; end if;
  v_n := game.arg_int(a, 1); v_res := lower(btrim(coalesce(game.arg(a, 2), '')));
  if v_n is null or v_n <> (d ->> 'n')::int then raise exception 'Ceritanya sudah bergeser, Kapten. Dengarkan lagi.'; end if;
  w := game.s7_di_tempat(p_pid, d); if w is not null then raise exception '%', w; end if;

  if v_act = 'robot' then
    if not (d ? 'robot') or not (d -> 'robot' @> to_jsonb(v_res)) then raise exception 'Aksi tidak dikenal.'; end if;
    update game.player_quests set data = coalesce(data, '{}'::jsonb) || jsonb_build_object('r_' || v_res, true) where player_id = p_pid and quest_id = 's7';
    return jsonb_build_object('s7', game.s7_view(p_pid));
  end if;

  if v_act = 'kirim' then
    if not (d ? 'kirim') then raise exception 'Aksi tidak dikenal.'; end if;
    v_kirim := coalesce(dt -> 'kirim', '{}'::jsonb);
    for k in select key, value::int as perlu from jsonb_each_text(d -> 'kirim') order by key loop
      select qty into v_q from game.inventory where player_id = p_pid and item_id = k.key for update;
      v_i := least(coalesce(v_q, 0), k.perlu - coalesce((v_kirim ->> k.key)::int, 0));
      if v_i > 0 then
        perform game.adjust_inventory(p_pid, k.key, -v_i);
        v_kirim := v_kirim || jsonb_build_object(k.key, coalesce((v_kirim ->> k.key)::int, 0) + v_i); v_baru := v_baru || jsonb_build_object(k.key, v_i);
      end if;
    end loop;
    if v_baru = '{}'::jsonb then raise exception 'Belum ada barang yang ia cari di palkamu, Kapten.'; end if;
    update game.player_quests set data = coalesce(data, '{}'::jsonb) || jsonb_build_object('kirim', v_kirim), updated_at = now() where player_id = p_pid and quest_id = 's7';
    select bool_and(coalesce((v_kirim ->> key)::int, 0) >= value::int) into v_habis from jsonb_each_text(d -> 'kirim');
    if v_habis then perform game.s7_tuntas(p_pid, v_n, null); end if;
    return jsonb_build_object('s7', game.s7_view(p_pid), 'masuk', v_baru, 'maju', v_habis);
  end if;

  if v_act = 'gagal' then   -- mini game yang dinilai klien: melapor kalah
    if not (d ? 'g') then raise exception 'Aksi tidak dikenal.'; end if;
    if game.s7_jeda(p_pid, d) = 0 then perform game.s7_jeda_pasang(p_pid, 's7:' || v_n); end if;
    return jsonb_build_object('s7', game.s7_view(p_pid));
  end if;

  -- maju
  if game.s7_jeda(p_pid, d) > 0 then raise exception 'Istirahat dulu, Kapten.'; end if;
  if d ? 'kirim' then raise exception 'Barangnya belum lengkap, Kapten.'; end if;
  if d ? 'mg' and not (dt ? ('mg' || v_n)) then raise exception 'Belum berhasil, Kapten. Coba lagi.'; end if;
  if d ? 'robot' and exists (select 1 from jsonb_array_elements_text(d -> 'robot') r where not (dt ? ('r_' || r))) then raise exception 'Masih ada yang belum kau tanya, Kapten.'; end if;
  if d ? 'pilih' then
    if not (d -> 'pilih' @> to_jsonb(v_res)) then raise exception 'Pilihan tidak dikenali.'; end if;
    if v_res <> d ->> 'benar' then
      perform game.s7_jeda_pasang(p_pid, 's7:' || v_n);
      return jsonb_build_object('s7', game.s7_view(p_pid), 'salah', true);
    end if;
  elsif v_res <> 'ok' then raise exception 'Belum berhasil, Kapten. Coba lagi.'; end if;
  perform game.s7_tuntas(p_pid, v_n, case when v_n = 1 then jsonb_build_object('k1', game.current_city(p_pid)) end);
  return jsonb_build_object('s7', game.s7_view(p_pid), 'maju', true, 'rupa', d ->> 'rupa');
end $$;

-- ---------------------------------------------------------------------
-- Langkah 19: yang datang tidak menyalakan lampu. Tiga ronde, meriam tidak sampai ke langit, tidak ada yang hilang.
-- ---------------------------------------------------------------------
create or replace function game.s7_langit_enc(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v_ammo numeric := game.voy_num(coalesce(game.ship_json(p_pid), '{}'::jsonb) -> 'MaxCannonAmmo');
begin
  if v_ammo = 0 then v_ammo := game.cfg_num('CombatBaseAmmo', 3); end if;
  return jsonb_build_object('s7langit', true, 'enemyName', 'Yang Tidak Menyalakan Lampu', 'enemyLevel', 9, 'displayLevel', 9,
    'rolledAt', game.iso(clock_timestamp()), 'round', 1, 'enemyMaxHp', 9000, 'enemyHp', 9000, 'maxAmmo', v_ammo, 'ammoRemaining', v_ammo,
    'atkPct', 0, 'dmgTaken', 0, 'noTalk', true, 'noTalkMsg', 'Tidak ada yang menjawab dari atas sana.', 'noRam', true, 'noRamMsg', 'Yang di atas sana tidak bisa ditabrak.',
    'noLoot', true, 'softSink', true, 'greet', 'Bintang di atas kapalmu padam sepetak demi sepetak.', 'bossTitle', 'Bintang di atas kapalmu padam sepetak demi sepetak',
    'shipLook', jsonb_build_object('khusus', 'airship_gelap', 'hull', '#17130f', 'trim', '#6a4a26', 'sail', '#241d18', 'flag', '#0c0a08'));
end $$;
create or replace function game.s7_langit_di(p_pid uuid, p_dest text) returns boolean
language plpgsql stable as $$
begin
  if p_dest is distinct from 'rantai_lama' or game.s7_step(p_pid) <> 18 or not game.s7_eligible(p_pid) or game.s5_di_seberang(p_pid) then return false; end if;
  return not exists (select 1 from game.player_quests where player_id = p_pid and quest_id = 's7' and data ? 'langit');
end $$;

create or replace function game.voy_roll_encounter(p_pid uuid, p_dest text) returns jsonb
language plpgsql as $$
begin
  if game.s7_langit_di(p_pid, p_dest) then return game.s7_langit_enc(p_pid); end if;
  return game.voy_roll_encounter_s7a(p_pid, p_dest);   -- di dalamnya tetap voy_roll_encounter_bay (dibaca 0202)
end $$;

create or replace function public.api_resolveCombat(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_t text := lower(coalesce(game.arg(a, 0), '')); enc jsonb; v_dest text; v_r int; v_ammo int; v_msg text; r jsonb;
begin
  if v_pid is not null then select pending_encounter, destination_city_id into enc, v_dest from game.player_location where player_id = v_pid for update; end if;
  if enc is null or jsonb_typeof(enc) <> 'object' or not (enc ? 's7langit') then return game.api_resolvecombat_s7a(a); end if;
  if v_t not in ('fire', 'reload', 'flee', 'bribe', 'negotiate', 'ram', 'skill') then raise exception 'Taktik tidak dikenali: %', v_t; end if;
  if v_t in ('bribe', 'negotiate') then raise exception '%', enc ->> 'noTalkMsg'; end if;
  if v_t = 'ram' then raise exception '%', enc ->> 'noRamMsg'; end if;
  v_r := greatest(1, coalesce((enc ->> 'round')::int, 1)); v_ammo := coalesce((enc ->> 'ammoRemaining')::numeric::int, 0);
  if v_t = 'fire' and v_ammo <= 0 then raise exception 'Meriam kosong, Kapten. Isi ulang dulu.'; end if;
  v_msg := case v_t when 'fire' then 'Peluru-peluru itu naik, melambat, lalu jatuh kembali ke laut. ' when 'skill' then 'Cahayanya habis sebelum sampai ke atas. ' when 'reload' then 'Meriam terisi. ' else 'Kau membanting kemudi. Sorot lampu itu ikut berbelok. ' end
    || (array['"Meriam kita tidak sampai, Kapten! Langitnya terlalu tinggi!"', '"Tombak berkait di geladak! Seperti yang di turbin itu!"', '"Kabut di kanan! Kalau mereka mengandalkan mata, kita andalkan gelap!"'])[least(3, v_r)];
  if v_t in ('fire', 'skill') then v_ammo := greatest(0, v_ammo - 1); elsif v_t = 'reload' then v_ammo := coalesce((enc ->> 'maxAmmo')::numeric::int, 3); end if;
  if v_r < 3 then
    enc := enc || jsonb_build_object('round', v_r + 1, 'ammoRemaining', v_ammo);
    update game.player_location set pending_encounter = enc where player_id = v_pid;
    return jsonb_build_object('ongoing', true, 'message', 'Ronde ' || v_r || ': ' || v_msg, 'encounter', enc, 'newCondition', game.ship_json(v_pid) -> 'Condition', 'newGold', (select gold from game.players where player_id = v_pid));
  end if;
  update game.player_quests set data = coalesce(data, '{}'::jsonb) || '{"langit":true}'::jsonb, updated_at = now() where player_id = v_pid and quest_id = 's7';
  r := game.voy_complete_arrival(v_pid, v_dest, 'Kabut menelan kapalmu, dan sorot lampu itu kehilangan jejak.');
  return coalesce(r, '{}'::jsonb) || jsonb_build_object('ongoing', false, 'result', 'usai', 's7langit', true, 'message', 'Ronde 3: ' || v_msg, 's7', game.s7_view(v_pid),
    'newCondition', game.ship_json(v_pid) -> 'Condition', 'newGold', (select gold from game.players where player_id = v_pid));
end $$;
select game.expose('api_resolvecombat');

-- ---------------------------------------------------------------------
-- Mini game yang dinilai server (Jalin Tali, Timbang Batu): step_ref 700 + langkah
-- ---------------------------------------------------------------------
create or replace function game.s6_mg_izin(p_pid uuid, p_kind text, p_preset text, p_step int) returns text
language plpgsql stable as $$
declare d jsonb;
begin
  if p_step is null or p_step not between 701 and 799 then return game.s6_mg_izin_s7a(p_pid, p_kind, p_preset, p_step); end if;
  d := game.s7_kini(p_pid);
  if d is null or not (d ? 'mg') or p_step - 700 <> (d ->> 'n')::int or d -> 'mg' ->> 0 <> p_kind or d -> 'mg' ->> 1 <> p_preset then return 'Belum ada yang menunggu di sini, Kapten.'; end if;
  return game.s7_di_tempat(p_pid, d);
end $$;
create or replace function game.s6_mg_menang(p_pid uuid, p_s game.mg_session) returns jsonb
language plpgsql as $$
begin
  if p_s.step_ref is null or p_s.step_ref not between 701 and 799 then return game.s6_mg_menang_s7a(p_pid, p_s); end if;
  update game.player_quests set data = coalesce(data, '{}'::jsonb) || jsonb_build_object('mg' || (p_s.step_ref - 700), p_s.id::text), updated_at = now()
   where player_id = p_pid and quest_id = 's7' and step + 1 = p_s.step_ref - 700;
  return jsonb_build_object('langkah', p_s.step_ref - 700, 'siap', found);
end $$;
-- kapten yang tamat Saga 6 tidak lagi kena jeda di sana; mini game milik Saga 7 tetap punya jedanya sendiri
create or replace function game.s6_jeda_pasang(p_pid uuid, p_kode text) returns int
language plpgsql as $$
begin
  if p_kode in ('mg:tali:layar', 'mg:batu:geladak') then return game.s7_jeda_pasang(p_pid, p_kode); end if;
  return game.s6_jeda_pasang_s7a(p_pid, p_kode);
end $$;

-- ---------------------------------------------------------------------
-- Rupa: tidak terlihat di Kedai sampai dimiliki
-- ---------------------------------------------------------------------
create or replace function game.kd_req_ok(p_pid uuid, p_id text) returns boolean
language plpgsql stable as $$
begin
  if exists (select 1 from game.kd_items i where i.id = p_id and coalesce(i.req ? 's7', false)) then return game.kd_qty(p_pid, p_id) > 0; end if;
  return game.kd_req_ok_s7a(p_pid, p_id);
end $$;
create or replace function game.kd_list(p_pid uuid) returns jsonb
language plpgsql as $$
declare v jsonb := game.kd_list_s7a(p_pid);
begin
  if jsonb_typeof(v -> 'items') is distinct from 'array' then return v; end if;
  return v || jsonb_build_object('items', (select coalesce(jsonb_agg(x order by n), '[]'::jsonb) from jsonb_array_elements(v -> 'items') with ordinality t(x, n)
    where not coalesce((x -> 'req') ? 's7', false) or coalesce((x ->> 'qty')::int, 0) > 0));
end $$;

create or replace function game.s5_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb := game.s5_view_s7a(p_pid); p jsonb;
begin
  if v is null then return null; end if;
  p := game.s7_view(p_pid);
  return case when p is null then v else v || jsonb_build_object('s7', p) end;
end $$;

-- ---------------------------------------------------------------------
-- Pintu
-- ---------------------------------------------------------------------
create or replace function game.s7_gm_status(p_pid uuid) returns jsonb
language sql stable as $$
  select jsonb_build_object('buka', coalesce(game.cfg('S7aOpen'), '0'), 'jedaMenit', game.cfg_num('S7JedaMenit', 8), 'langkah', least(game.s7_ada() + 1, game.s7_step(p_pid) + 1), 'ada', game.s7_ada(), 'pertanda', game.s7_pertanda(p_pid),
    'kapten', (select coalesce(jsonb_agg(jsonb_build_object('nama', coalesce(nullif(p.character_name, ''), p.username), 'langkah', q.step) order by q.step desc, p.username), '[]'::jsonb)
      from (select player_id, step from game.player_quests where quest_id = 's7' order by step desc, player_id limit 12) q join game.players p using (player_id)))
$$;

create or replace function public.api_s7(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), '')); v_n int; v_c text;
begin
  if v_pid is null then raise exception 'Aksi tidak dikenal.'; end if;
  if v_act not like 'gm\_%' then return game.s7_act(v_pid, a); end if;
  if not game.is_gm(v_pid) then raise exception 'Aksi tidak dikenal.'; end if;
  if v_act = 'gm_gerbang' then perform game.cfg_set('S7aOpen', case when game.arg(a, 1) = '1' then '1' else '0' end);
  elsif v_act = 'gm_jeda_menit' then
    v_n := game.arg_int(a, 1); if v_n is null or v_n < 0 or v_n > 120 then raise exception 'Isi 0 sampai 120 menit.'; end if; perform game.cfg_set('S7JedaMenit', v_n::text);
  elsif v_act = 'gm_jeda_hapus' then delete from game.s6_jeda where player_id = v_pid and (kode like 's7:%' or kode in ('mg:tali:layar', 'mg:batu:geladak'));
  elsif v_act = 'gm_pertanda' then   -- mengulang dari pertanda pertama, hanya akun GM ini
    delete from game.player_quests where player_id = v_pid and quest_id = 's7';
    insert into game.player_quests(player_id, quest_id, step, data) values (v_pid, 's7p', least(3, greatest(0, coalesce(game.arg_int(a, 1), 0))), '{}'::jsonb)
    on conflict (player_id, quest_id) do update set step = excluded.step, data = excluded.data, updated_at = now();
  elsif v_act = 'gm_langkah' then   -- lompat dan pindah ke kotanya
    v_n := game.arg_int(a, 1);
    if v_n is null or v_n < 1 or v_n > game.s7_ada() + 1 then raise exception 'Langkah 1 sampai %.', game.s7_ada() + 1; end if;
    insert into game.player_quests(player_id, quest_id, step, data) values (v_pid, 's7p', 3, '{}'::jsonb) on conflict (player_id, quest_id) do update set step = 3;
    insert into game.player_quests(player_id, quest_id, step, data) values (v_pid, 's7', v_n - 1, '{}'::jsonb)
    on conflict (player_id, quest_id) do update set step = excluded.step, updated_at = now(), data = coalesce((select jsonb_object_agg(key, value) from jsonb_each(coalesce(game.player_quests.data, '{}'::jsonb))
      where (key ~ '^(mg|s)[0-9]+$' and (regexp_replace(key, '[^0-9]', '', 'g'))::int < v_n) or key = 'rupa_lama'), '{}'::jsonb);
    update game.player_quests set data = data || case when v_n > 2 then '{"laut":true,"item_gigi":true}'::jsonb else '{}'::jsonb end || case when v_n > 18 then '{"item_flux":true}'::jsonb else '{}'::jsonb end
      || case when v_n > 19 then '{"langit":true}'::jsonb else '{}'::jsonb end || case when v_n > 25 then '{"item_halaman":true}'::jsonb else '{}'::jsonb end where player_id = v_pid and quest_id = 's7';
    delete from game.s6_jeda where player_id = v_pid and (kode like 's7:%' or kode in ('mg:tali:layar', 'mg:batu:geladak'));
    v_c := case when v_n = 19 then 'marie_regal' when v_n = 2 then 'sunda_empire' else game.s7_steps() -> least(v_n, game.s7_ada()) - 1 ->> 'c' end;   -- langkah 19 terjadi di jalan
    if v_n <> 1 or game.s5_di_seberang(v_pid) then perform game.s5_pindah(v_pid, 'mare', coalesce(v_c, 'sunda_empire')); end if;
  elsif v_act <> 'gm_status' then raise exception 'Aksi tidak dikenal.'; end if;
  return jsonb_build_object('gm', game.s7_gm_status(v_pid), 's7', game.s7_view(v_pid));
end $$;
select game.expose('api_s7');

revoke all on function game.s7_steps(), game.s7_ada(), game.s7_step(uuid), game.s7_pertanda(uuid), game.s7_eligible(uuid), game.s7_kini(uuid), game.s7_jeda_pasang(uuid, text), game.s7_jeda(uuid, jsonb), game.s7_view(uuid),
  game.s7_tuntas(uuid, int, jsonb), game.s7_di_tempat(uuid, jsonb), game.s7_act(uuid, jsonb), game.s7_langit_enc(uuid), game.s7_langit_di(uuid, text), game.s7_gm_status(uuid),
  game.s5_view_s7a(uuid), game.voy_roll_encounter_s7a(uuid, text), game.s6_mg_izin_s7a(uuid, text, text, int), game.s6_mg_menang_s7a(uuid, game.mg_session), game.s6_jeda_pasang_s7a(uuid, text),
  game.kd_req_ok_s7a(uuid, text), game.kd_list_s7a(uuid), game.api_resolvecombat_s7a(jsonb),
  game.s5_view(uuid), game.voy_roll_encounter(uuid, text), game.s6_mg_izin(uuid, text, text, int), game.s6_mg_menang(uuid, game.mg_session), game.s6_jeda_pasang(uuid, text), game.kd_req_ok(uuid, text), game.kd_list(uuid)
  from public, anon, authenticated;
