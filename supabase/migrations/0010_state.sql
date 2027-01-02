-- =====================================================================
-- Marantau (Supabase) - 0010 STATE
-- Endpoint gabungan: api_getGameState, api_pollVoyage, api_getCityBundle
-- (sama dengan versi Code.gs). Dijalankan setelah semua modul.
-- =====================================================================

create or replace function public.api_getGameState(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare
  v_me game.players := game.me();
  v_pid uuid := v_me.player_id;
  v_city text; v_city_json jsonb; v_ver text; r jsonb; v_ps jsonb; v_s5 jsonb; v_sv jsonb;
begin
  if v_me.archetype = '' then
    return jsonb_build_object('needsCharacter', true, 'username', coalesce(v_me.username, game.auth_username()));
  end if;

  -- Selesaikan kedatangan yang sudah waktunya dulu (sama seperti versi .gs)
  perform game.resolve_arrival_if_due(v_pid);
  perform game.tony_auto(v_pid);   -- Tide v45: pertempuran Tony yang ditinggal terlalu lama = menyerah
  perform game.paradiso_tick(v_pid);
  select * into v_me from game.players where player_id = v_pid;

  v_city := game.current_city(v_pid);
  v_city_json := game.city(v_city);
  if v_city_json is null then v_city := 'sunda_empire'; v_city_json := game.city(v_city); end if;
  v_ver := game.cities_version();

  r := jsonb_build_object(
    'player', game.player_json(v_me),
    'stats', game.stats_json(v_pid),
    'ship', game.ship_json(v_pid),
    'shipVisual', game.ship_visual(v_pid),
    'city', v_city_json,
    'citiesVersion', v_ver,
    'voyage', game.voyage_state(v_pid),
    'bank', game.bank_state(v_pid),
    'mission', game.mission_state(v_pid),
    'reputationHere', game.reputation_for(v_pid, v_city),
    'cityEvent', game.city_event(v_city),
    'gameDay', game.game_day(),
    'minutesUntilNextGameDay', game.minutes_to_next_day(),
    'dayLengthMinutes', game.cfg_num('GameDayLengthRealMinutes', 60),
    'audio', game.audio_config(),
    'logs', game.recent_logs(v_pid, 30),
    'appearance', v_me.appearance,
    'meta', v_me.meta,
    'username', coalesce(v_me.username, ''),
    'unlocks', game.player_unlocks(v_pid),
    'gala', game.gala_state(v_pid),
    'perantau', game.perantau_state(v_pid),
    'toogood', game.toogood_state(v_pid),
    'warwerwor', game.ww_state(v_pid),
    'barsati', game.bx_state(v_pid),
    'kompas', game.kp_state(v_pid),
    'cocoepan', game.cb_state(v_pid),
    'tigasilang', game.ts_state(v_pid),
    'limatangan', game.lt_state(v_pid),
    'duatangan', game.dt_state(v_pid),
    'harian', game.harian_state(v_pid),
    'gotong', game.gotong_state(v_pid),
    'pacu', game.pacu_state(v_pid),
    'kisah', game.kisah_state(v_pid),
    'honor', game.honor_state(v_pid),
    'tony', game.tony_state(v_pid),
    'tonyHunt', game.th_state(v_pid),
    'kongsi', game.kongsi_state(v_pid),
    'peregrin', game.pg_state(v_pid),
    'duneks', game.dn_state(v_pid),
    'jtq', game.jt_state(v_pid),
    'surat', game.sp_state(v_pid),
    'cukai', game.mh_state(v_pid),  -- Saga 4: Krisis Monopoli (null bila tidak berlaku)
    'mahkota', game.mk_state(v_pid),
    'warlord', game.wl_state(v_pid),
    'kasino', game.ks_state(v_pid)  -- Tide v84: Kasino Mutiara (null bila tertutup; tanpa angka)
  );

  -- Tide v41: key 'pasir' hanya ada bila terbuka untuk pemain ini (tidak dikirim sebagai null)
  begin
    v_ps := game.pasir_state(v_pid);
    if v_ps is not null then r := r || jsonb_build_object('pasir', v_ps); end if;
    -- Di zaman lain kisah lama tidak pernah terjadi untuk pemain ini
    if v_ps is not null and coalesce(v_ps ->> 'era', 'kini') <> 'kini' then
      r := r || jsonb_build_object('gala', null, 'toogood', null, 'warwerwor', null, 'barsati', null, 'kompas', null,
        'cocoepan', null, 'tigasilang', null, 'limatangan', null, 'duatangan', null, 'gotong', null, 'pacu', null, 'tony', null, 'kongsi', null, 'tonyHunt', null, 'peregrin', null, 'duneks', null, 'jtq', null, 'surat', null, 'cukai', null, 'mahkota', null, 'warlord', null, 'kasino', null);
    end if;
  exception when others then raise warning '[pasir] state: %', sqlerrm;
  end;

  -- S5: key 's5' hanya ada bila pemain berhak (tidak dikirim sebagai null; fungsi didefinisikan 0107)
  begin
    v_s5 := game.s5_view(v_pid);
    if v_s5 is not null then r := r || jsonb_build_object('s5', v_s5); end if;
  exception when others then null;
  end;

  -- Kelangkaan premium (0135): key 'langka' = daftar komoditas premium yang pasokannya dihentikan GM
  begin
    v_sv := game.premium_henti_list();
    if v_sv is not null and jsonb_array_length(v_sv) > 0 then r := r || jsonb_build_object('langka', v_sv); end if;
  exception when others then null;
  end;

  -- Event Natal Mr. Klaas (0137): key 'klaas' hanya selama musim event
  begin
    v_sv := game.klaas_view(v_pid);
    if v_sv is not null then r := r || jsonb_build_object('klaas', v_sv); end if;
  exception when others then null;
  end;

  -- Murka Jhonpeace dandy (0161): key 'jd' hanya selama event (tanpa hadiah / petunjuk hadiah)
  begin
    v_sv := game.jd_view(v_pid);
    if v_sv is not null then r := r || jsonb_build_object('jd', v_sv); end if;
  exception when others then null;
  end;

  -- Buku Miss Nansy (0133): key 'nansy' hanya bila mini quest sudah dimulai
  begin
    v_sv := game.lgn_view(v_pid);
    if v_sv is not null then r := r || jsonb_build_object('nansy', v_sv); end if;
  exception when others then null;
  end;

  -- Side quest veteran (sv): titipan Syahbandar diserahkan malas bila ada; key 'sv' hanya untuk yang berhak (fungsi 0118)
  begin
    if exists (select 1 from game.sv_titip where player_id = v_pid) then perform game.sv_titip_cairkan(v_pid); end if;
    v_sv := game.sv_view(v_pid);
    if v_sv is not null then r := r || jsonb_build_object('sv', v_sv); end if;
  exception when others then null;
  end;

  -- Panggilan Ratu Marlya (0213): key 'marlya' hanya selama quest & untuk peserta, di zaman kini
  begin
    if v_ps is null or coalesce(v_ps ->> 'era', 'kini') = 'kini' then
      v_sv := game.mr_view(v_pid);
      if v_sv is not null then r := r || jsonb_build_object('marlya', v_sv); end if;
    end if;
  exception when others then raise warning '[marlya] state: %', sqlerrm;
  end;

  -- Buru Mata-mata JD (0217): key 'matamata' hanya selama quest & untuk peserta, di zaman kini
  begin
    if v_ps is null or coalesce(v_ps ->> 'era', 'kini') = 'kini' then
      v_sv := game.mm_view(v_pid);
      if v_sv is not null then r := r || jsonb_build_object('matamata', v_sv); end if;
    end if;
  exception when others then raise warning '[matamata] state: %', sqlerrm;
  end;
  -- Perintah Darurat Istana (0218): key 'perintah' hanya selama quest & untuk peserta, di zaman kini
  begin
    if v_ps is null or coalesce(v_ps ->> 'era', 'kini') = 'kini' then
      v_sv := game.pd_view(v_pid);
      if v_sv is not null then r := r || jsonb_build_object('perintah', v_sv); end if;
    end if;
  exception when others then raise warning '[perintah] state: %', sqlerrm;
  end;
  -- Besi yang Belum Dingin (0230): key 'besi' hanya selama quest, di zaman kini
  begin
    if v_ps is null or coalesce(v_ps ->> 'era', 'kini') = 'kini' then
      v_sv := game.bd_view(v_pid);
      if v_sv is not null then r := r || jsonb_build_object('besi', v_sv); end if;
    end if;
  exception when others then raise warning '[besi] state: %', sqlerrm;
  end;
  -- Mencari Dua Belas Bulan (0279): key 'bulan' hanya selama event & untuk peserta, di zaman kini
  begin
    v_sv := game.bl_view(v_pid);
    if v_sv is not null then r := r || jsonb_build_object('bulan', v_sv); end if;
  exception when others then raise warning '[bulan] state: %', sqlerrm;
  end;
  -- BroomBack Island (0280): key 'pulau' hanya selama pulaunya ada, di Mare masa kini
  begin
    v_sv := game.pm_view(v_pid);
    if v_sv is not null then r := r || jsonb_build_object('pulau', v_sv); end if;
  exception when others then raise warning '[pulau] state: %', sqlerrm;
  end;
  -- Pria di Pojok (0256): key 'aldilah' hanya untuk yang berhak dan belum selesai
  begin
    v_sv := game.ald_view(v_pid);
    if v_sv is not null then r := r || jsonb_build_object('aldilah', v_sv); end if;
  exception when others then null;
  end;
  -- Pria di Pojok bagian kedua (0281): key 'aldilah2'; hanya sesudah bagian pertama selesai
  begin
    v_sv := game.ald2_view(v_pid);
    if v_sv is not null then r := r || jsonb_build_object('aldilah2', v_sv); end if;
  exception when others then null;
  end;
  -- Saga 8 (0287): key 's8' hanya untuk yang berhak, di Mare masa kini. Ringkas; rinciannya diambil lewat api_s8
  begin
    v_sv := game.s8_ringkas(v_pid);
    if v_sv is not null then r := r || jsonb_build_object('s8', v_sv); end if;
  exception when others then null;
  end;
  -- Raja Minyak (0139): key 'rm' hanya bila pemain terlibat (calon, Kapten Utama, armada, hasil, Raja Minyak)
  begin
    v_sv := game.rm_view(v_pid);
    if v_sv is not null then r := r || jsonb_build_object('rm', v_sv); end if;
  exception when others then null;
  end;

  -- Kitab Dewa (0148): key 'sk' hanya bila pemain memiliki kitab (tidak dikirim sebagai null)
  begin
    v_sv := game.sk_view(v_pid);
    if v_sv is not null then r := r || jsonb_build_object('sk', v_sv); end if;
  exception when others then null;
  end;

  -- Kirim daftar kota sekalian kalau cache client belum versi terbaru
  if jsonb_typeof(a) = 'array' and jsonb_array_length(a) > 0
     and (jsonb_typeof(a -> 0) = 'null' or a ->> 0 is distinct from v_ver) then
    r := r || jsonb_build_object('cities', game.cities_json());
  end if;

  -- 0088 Buku Adegan: penanda adegan milik pemain ini, hanya bila klien memintanya (a[1] = 'seen',
  -- sekali per muat halaman oleh mt-supabase.js) supaya getGameState biasa tetap ringan.
  if game.arg(a, 1) = 'seen' then
    r := r || jsonb_build_object('seen', game.seen_state(v_pid));
  end if;

  begin
    perform game.mp_touch(v_pid);
  exception when others then null;
  end;
  return r;
end $$;
select game.expose('api_getgamestate');

create or replace function public.api_pollVoyage(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_me game.players := game.me();
begin
  perform game.resolve_arrival_if_due(v_me.player_id);
  perform game.tony_auto(v_me.player_id);   -- Tide v45
  return jsonb_build_object('voyage', game.voyage_state(v_me.player_id));
end $$;
select game.expose('api_pollvoyage');

-- Satu panggilan untuk semua data panel kota (tiap bagian aman sendiri-sendiri)
create or replace function public.api_getCityBundle(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare
  v_me game.players := game.me();
  v_here text := game.current_city(v_me.player_id);
  v_city text := coalesce(nullif(game.arg(a, 0), ''), v_here);
  v_transit boolean := game.in_transit(v_me.player_id);
  o jsonb := jsonb_build_object('cityId', v_city);
  v jsonb; k text; fn text;
  parts text[][];
begin
  -- Tide v35 (hemat RAM/CPU): jalur cepat = panggilan langsung (rencana query tersimpan, tanpa SQL dinamis)
  -- dalam SATU sub-transaksi. Bila ada bagian yang gagal, semuanya dibatalkan lalu jatuh ke jalur lama
  -- di bawah (tiap bagian terisolasi, error per bagian) -> hasil untuk klien identik.
  begin
    o := o || jsonb_build_object('cargoState', public.api_getcargostate(jsonb_build_array(v_city)));
    -- bundle hanya memakai 'affordable' (isi sama dengan api_getShipUpgrades -> 'affordable', tanpa membangun katalog lengkap)
    o := o || jsonb_build_object('upgrades', jsonb_build_object('affordable',
      game.voy_affordable(v_me.player_id, (select p.gold from game.players p where p.player_id = v_me.player_id))));
    o := o || jsonb_build_object('items', public.api_getitems('[]'::jsonb));
    if not v_transit then
      o := o || jsonb_build_object('market', public.api_getmarket(jsonb_build_array(v_city)));
      o := o || jsonb_build_object('library', public.api_getlibrary('[]'::jsonb));
      o := o || jsonb_build_object('missionBoard', public.api_getmissionboard(jsonb_build_array(v_city)));
      o := o || jsonb_build_object('sailOptions', public.api_getsailoptions('[]'::jsonb));
      o := o || jsonb_build_object('repairQuote', public.api_getrepairquote(jsonb_build_array(v_city)));
    end if;
    return o;
  exception when others then
    o := jsonb_build_object('cityId', v_city);
  end;
  parts := array[
    array['cargoState', 'api_getcargostate', v_city],
    array['upgrades', 'api_getshipupgrades', ''],
    array['items', 'api_getitems', '']
  ];
  if not v_transit then
    parts := parts || array[
      array['market', 'api_getmarket', v_city],
      array['library', 'api_getlibrary', ''],
      array['missionBoard', 'api_getmissionboard', v_city],
      array['sailOptions', 'api_getsailoptions', ''],
      array['repairQuote', 'api_getrepairquote', v_city]
    ];
  end if;
  for i in 1 .. array_length(parts, 1) loop
    k := parts[i][1]; fn := parts[i][2];
    begin
      execute format('select public.%I($1)', fn) into v
        using case when parts[i][3] = '' then '[]'::jsonb else jsonb_build_array(parts[i][3]) end;
      if k = 'upgrades' then v := jsonb_build_object('affordable', v -> 'affordable'); end if;
      o := o || jsonb_build_object(k, v);
    exception when others then
      o := o || jsonb_build_object(k, null, k || 'Error', sqlerrm);
    end;
  end loop;
  return o;
end $$;
select game.expose('api_getcitybundle');

-- Siapa aku? (dipakai client saat boot)
create or replace function public.api_authWhoAmI(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_me game.players;
begin
  if auth.uid() is null then return jsonb_build_object('loggedIn', false, 'mode', 'account'); end if;
  v_me := game.me();
  return jsonb_build_object('loggedIn', true, 'username', coalesce(v_me.username, ''), 'viaGoogle', false,
    'hasCharacter', v_me.archetype <> '', 'name', v_me.character_name);
end $$;
select game.expose('api_authwhoami', true);

-- Cek ketersediaan username sebelum daftar (boleh tanpa login)
create or replace function public.api_usernameAvailable(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare u text := lower(btrim(coalesce(game.arg(a, 0), '')));
begin
  if u !~ '^[a-z0-9_]{3,16}$' then
    raise exception 'Username 3-16 karakter: huruf kecil, angka, atau garis bawah (_).';
  end if;
  return jsonb_build_object('available', not exists (select 1 from game.players where username = u)
    and not exists (select 1 from auth.users where lower(email) = u || '@marantau.game'));
end $$;
select game.expose('api_usernameavailable', true);
