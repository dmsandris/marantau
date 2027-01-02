-- =====================================================================
-- 0284: skill di pencegatan. Tertutup sampai SkTonyOpen (akun di FiturPenguji selalu bisa menguji).
--   game.tony_act dibuat ulang utuh (salinan 0087 + ronde skill, perisai, jerat).
--   Pembungkus (akhiran _tn): sk_view, api_resolveCombat, api_skill. Aman diulang.
-- =====================================================================
insert into game.config(key, value) values ('SkTonyOpen', '0') on conflict (key) do nothing;

create or replace function game.sk_tony_boleh(p_pid uuid) returns boolean
language plpgsql stable as $$
begin
  return game.fitur_on(p_pid, 'SkTonyOpen') and game.sk_punya(p_pid);
exception when others then return false;
end $$;
revoke all on function game.sk_tony_boleh(uuid) from public, anon, authenticated;

create or replace function game.tony_act(p_pid uuid, p_tactic text) returns jsonb
language plpgsql as $$
declare l game.player_location; enc jsonb; stats jsonb; ship jsonb;
  lvl numeric; mhp numeric; hp numeric; ammo numeric; mammo numeric; rnd int;
  chance numeric; dmg numeric := 0; hit boolean := false; powder boolean := false;
  mx numeric; cd numeric := 0; newc numeric; lbl text; msg text; tgt text; rob jsonb; fin jsonb; win bigint; v_name text;
  v_kabur numeric;
  -- skill: enc.sk = {awal, jam, siap, habis, tameng, tamengId, jerat}
  v_skill boolean := false; v_buka boolean; v_slot int; k game.sk_catalog; sk jsonb;
  v_cur numeric; v_jam numeric; v_siap numeric; v_cd int; v_tam int := 0; v_tamid text; v_perisai text; v_jerat int := 0;
  v_pasti boolean := false; v_asli boolean; v_tambah numeric := 1; v_pulih numeric := 0; v_ditahan numeric := 0; v_serang boolean := true;
  n int; i int; d numeric; v_kena numeric; v_kali numeric; v_list text[] := array[]::text[]; v_arr jsonb := '[]'::jsonb; v_ekstra jsonb := '{}'::jsonb;
begin
  select * into l from game.player_location where player_id = p_pid for update;
  enc := l.pending_encounter;
  if not found or jsonb_typeof(enc) <> 'object' or coalesce(enc ->> 'kind', '') <> 'tony' then
    raise exception 'Tidak ada pertempuran yang sedang menunggu.';
  end if;
  p_tactic := lower(coalesce(p_tactic, ''));
  if p_tactic = 'flee' then raise exception 'Tony tersenyum tipis: "Kabur? Ke mana? Empat arah sudah kami tutup."'; end if;
  if p_tactic in ('bribe', 'negotiate') then raise exception '%', enc ->> 'noTalkMsg'; end if;
  if p_tactic = 'ram' then raise exception 'Menabrak empat kapal sekaligus? Lambungmu yang hancur duluan, Kapten.'; end if;

  -- Menyerah (kapan saja)
  if p_tactic in ('surrender', 'serah') then
    rob := game.tony_rob(p_pid, enc, 'serah');
    msg := case when coalesce((enc ->> 'fought')::boolean, false)
      then 'Kapten mengibarkan bendera putih. Tony mencatat: "Muatanmu: semua. Gold-mu: ' || (rob ->> 'pct') || ' dari seratus. Kami bukan binatang."'
      else 'Kapten menurunkan layar tanpa perlawanan. Tony mencatat: "Muatanmu: semua. Gold-mu: ' || (rob ->> 'pct') || ' dari seratus. Sisanya untuk ongkos pulang."' end;
    fin := game.tony_finish(p_pid, msg);
    perform game.voy_log_combat(p_pid, game.voy_num(enc -> 'enemyLevel')::int, 'surrender', 'robbed', '');
    return jsonb_build_object('ongoing', false, 'tony', true, 'success', false, 'result', 'robbed', 'how', 'serah',
      'message', msg, 'rob', rob, 'cityId', fin -> 'cityId',
      'newCondition', game.ship_json(p_pid) -> 'Condition', 'newGold', (select gold from game.players where player_id = p_pid));
  end if;

  v_buka := game.sk_tony_boleh(p_pid);
  if p_tactic = 'skill' and v_buka then
    v_slot := nullif(current_setting('mt.tn_slot', true), '')::int;
    v_skill := v_slot is not null;
  end if;
  if p_tactic not in ('fire', 'reload') and not v_skill then raise exception 'Taktik tidak dikenali: %', p_tactic; end if;

  stats := coalesce(game.stats_json(p_pid), '{}'::jsonb);
  ship := coalesce(game.ship_json(p_pid), '{}'::jsonb);
  if game.ship_book_effect(p_pid, 'fy_tungku') then
    ship := ship || jsonb_build_object('CannonBonusPercent', game.voy_num(ship -> 'CannonBonusPercent') + 8);
  end if;
  enc := game.voy_enc_book(p_pid, enc);
  lvl := game.voy_num(enc -> 'enemyLevel');
  mhp := game.voy_num(enc -> 'enemyMaxHp');
  hp := game.voy_num(enc -> 'enemyHp');
  ammo := game.voy_num(enc -> 'ammoRemaining');
  mammo := game.voy_num(enc -> 'maxAmmo');
  rnd := coalesce(nullif(game.voy_num(enc -> 'round'), 0), 1)::int;
  lbl := 'Ronde ' || rnd || ': ';

  -- keadaan skill: hanya untuk pemilik buku dan bila gerbang terbuka baginya
  if v_buka then
    sk := coalesce(enc -> 'sk', '{}'::jsonb);
    select coalesce(condition, game.voy_max_cond(p_pid)) into v_cur from game.ships where player_id = p_pid;
    if not (sk ? 'awal') then sk := sk || jsonb_build_object('awal', v_cur); end if;
    v_jam := coalesce((sk ->> 'jam')::numeric, 0);
    v_tam := coalesce((sk ->> 'tameng')::int, 0); v_tamid := sk ->> 'tamengId';
    v_jerat := coalesce((sk ->> 'jerat')::int, 0);
    if v_tam > 0 then v_perisai := v_tamid; v_tam := v_tam - 1; end if;
    if v_skill then
      select c.* into k from game.sk_slot s join game.sk_catalog c using (skill_id) where s.player_id = p_pid and s.slot = v_slot;
      if not found or not (k.skill_id = any (game.sk_milik(p_pid))) then raise exception 'Slot itu kosong, Kapten.'; end if;
      v_siap := coalesce((sk -> 'siap' ->> k.skill_id)::numeric, 0);
      if v_jam < v_siap then raise exception '% belum siap (% dtk lagi).', k.nama, ceil(v_siap - v_jam)::int; end if;
      if coalesce((k.param ->> 'Sekali')::boolean, false) then
        if coalesce(sk -> 'habis', '[]'::jsonb) ? k.skill_id then raise exception '% sudah dipakai di pertempuran ini.', k.nama; end if;
        sk := sk || jsonb_build_object('habis', coalesce(sk -> 'habis', '[]'::jsonb) || to_jsonb(k.skill_id));
      end if;
      if k.jenis = 'sembuh' then
        v_pulih := game.voy_round(greatest(0, (sk ->> 'awal')::numeric - v_cur) * game.voy_clamp(game.sk_p(k.skill_id, 'Pulih', 60), 0, 100) / 100);
        if v_pulih <= 0 then raise exception 'Lambungmu belum terluka di pertempuran ini, Kapten.'; end if;
      elsif k.jenis = 'tameng' then
        v_tam := greatest(1, game.sk_p(k.skill_id, 'Giliran', 2)::int); v_tamid := k.skill_id; v_serang := false;
      elsif k.jenis = 'jerat' then
        v_jerat := greatest(1, game.sk_p(k.skill_id, 'Giliran', 3)::int); v_serang := false;
      end if;
      v_cd := game.sk_cd(p_pid, k.skill_id);
      v_jam := v_jam + game.cfg_num('SkJamSkill', 3);
      sk := sk || jsonb_build_object('siap', coalesce(sk -> 'siap', '{}'::jsonb) || jsonb_build_object(k.skill_id, v_jam + v_cd));
    else
      v_jam := v_jam + game.cfg_num(game.sk_jam_kunci(p_tactic), 2);
      -- jerat = tembakan: isi ulang tidak menghabiskan jatahnya
      if p_tactic = 'fire' and v_jerat > 0 then
        v_pasti := true; v_jerat := v_jerat - 1;
        v_tambah := 1 + greatest(0, game.sk_p('sk_ariadne', 'Tambah', 50)) / 100;
      end if;
    end if;
    sk := sk || jsonb_build_object('jam', v_jam, 'tameng', v_tam, 'jerat', v_jerat) || jsonb_strip_nulls(jsonb_build_object('tamengId', v_tamid));
    enc := enc || jsonb_build_object('sk', sk);
  end if;

  if p_tactic = 'fire' then
    if ammo <= 0 then raise exception 'Meriam kosong - isi ulang dulu sebelum menembak lagi.'; end if;
    ammo := ammo - 1;
    tgt := game.tony_target(mhp, hp);
    chance := game.voy_clamp(50 + game.voy_stat_bonus(stats -> 'Combat') * 2 + game.voy_num(ship -> 'CannonBonusPercent') - lvl * 5, 10, game.voy_hit_max(ship));
    v_asli := random() * 100 < chance;
    hit := v_asli or v_pasti;
    if hit then
      -- Tide v67: damage ikut upgrade Cannons / Meriam Warlord, dikali kenop pencegatan
      dmg := greatest(1, game.voy_round(mhp * (0.18 + random() * 0.14) * coalesce(nullif(game.voy_num(enc -> 'dmgTaken'), 0), 0.04)
        * coalesce(nullif(game.voy_num(ship -> 'CannonDmgMul'), 0), 1)
        * greatest(0.01, game.cfg_num('TonyCegatDmgKali', 2.8)) * v_tambah));
      -- gudang mesiu hanya diundi bila tembakan itu memang kena tanpa jerat (peluangnya tidak bertambah)
      powder := v_asli and random() * 100 < game.cfg_num('TonyPowderChance', 0.5);
      if powder then
        hp := 0;
        msg := lbl || 'peluru menembus buritan Tangan Panjang dan masuk ke gudang mesiu... LEDAKAN! Api menjilat layar abu-abu, armada Tony panik.';
      else
        hp := greatest(1, hp - dmg);
        msg := lbl || 'tembakan menghantam ' || tgt || ' (-' || dmg || ' HP armada).';
      end if;
    else
      msg := lbl || 'tembakan meleset ke kabut di antara ' || tgt || ' dan Kantong Bolong.';
    end if;
  elsif v_skill then
    if k.jenis = 'damage' then
      -- tiap sambaran = satu tembakan biasa x Kali; tanpa amunisi, tanpa undian gudang mesiu
      n := greatest(1, least(9, game.sk_p(k.skill_id, 'Sambaran', 3)::int));
      v_kena := game.voy_clamp(game.sk_p(k.skill_id, 'Kena', 85), 0, 100);
      v_kali := greatest(0, game.sk_p(k.skill_id, 'Kali', 0.8));
      for i in 1..n loop
        d := 0;
        if random() * 100 < v_kena then
          d := greatest(1, game.voy_round(mhp * (0.18 + random() * 0.14) * coalesce(nullif(game.voy_num(enc -> 'dmgTaken'), 0), 0.04)
            * coalesce(nullif(game.voy_num(ship -> 'CannonDmgMul'), 0), 1)
            * greatest(0.01, game.cfg_num('TonyCegatDmgKali', 2.8)) * v_kali));
        end if;
        dmg := dmg + d;
        v_arr := v_arr || to_jsonb(d);
        v_list := v_list || case when d > 0 then '-' || d::text else 'meleset' end;
      end loop;
      hit := dmg > 0;
      hp := greatest(1, hp - dmg);
      msg := lbl || replace(replace(k.log, '{musuh}', enc ->> 'enemyName'), '{sambaran}', array_to_string(v_list, ', '));
    else
      msg := lbl || replace(replace(k.log, '{musuh}', enc ->> 'enemyName'), '{nilai}', v_pulih::text);
    end if;
  else
    ammo := mammo;
    msg := lbl || 'kru mengisi ulang meriam di bawah hujan peluru.';
  end if;
  if v_skill then
    v_ekstra := jsonb_build_object('skillUsed', jsonb_build_object('id', k.skill_id, 'slot', v_slot, 'cd', v_cd, 'jenis', k.jenis, 'sambaran', v_arr));
  end if;

  -- Menang: gudang mesiu meledak, armada mundur
  if powder then
    win := game.cfg_num('TonyWinGold', 25000)::bigint;
    update game.players set gold = gold + win where player_id = p_pid;
    select coalesce(nullif(btrim(character_name), ''), username, 'Tanpa Nama') into v_name from game.players where player_id = p_pid;
    insert into game.tony_victims(raid_id, player_id, result, rounds, gold_before, gold_taken)
    values (coalesce((enc ->> 'raidId')::bigint, 0), p_pid, 'menang', rnd, (select gold from game.players where player_id = p_pid) - win, 0);
    perform game.sys_chat('Kabar Laut', 'Kapten ' || v_name || ' meledakkan gudang mesiu Tangan Panjang! Tony and Gank mundur ke kabut.');
    begin perform game.quest_combat_won(p_pid); exception when others then null; end;
    perform game.hr_hook(p_pid, 'combat_win', 1, jsonb_build_object('level', lvl, 'tony', true));
    msg := msg || ' Tony and Gank mundur ke kabut. Dari puing yang hanyut, kru memungut ' || win || ' gold.';
    fin := game.tony_finish(p_pid, msg);
    perform game.voy_log_combat(p_pid, lvl::int, p_tactic, 'won', win || ' gold (gudang mesiu)');
    return jsonb_build_object('ongoing', false, 'tony', true, 'success', true, 'result', 'won', 'how', 'mesiu',
      'message', msg, 'gold', win, 'cityId', fin -> 'cityId',
      'newCondition', game.ship_json(p_pid) -> 'Condition', 'newGold', (select gold from game.players where player_id = p_pid));
  end if;

  -- Tide v67: armada tinggal <= TonyKaburPct% -> Tony melarikan diri sebelum sempat membalas.
  -- Pemain selamat: tidak dirampas, tanpa hadiah, tanpa kabar dunia, tanpa catatan tony_victims.
  v_kabur := game.cfg_num('TonyKaburPct', 10);
  if v_kabur > 0 and mhp > 0 and hp <= mhp * v_kabur / 100 then
    msg := msg || ' Tiga lambung abu-abu sudah miring, dan Tangan Panjang mulai kemasukan air. Tony menutup bukunya pelan-pelan: "Hari ini rugi. Rugi juga dicatat." Empat layar abu-abu berputar dan hilang ke kabut. Muatan dan gold-mu utuh.';
    fin := game.tony_finish(p_pid, msg);
    perform game.log(p_pid, 'Memukul mundur Tony and Gank: muatan dan gold utuh.');
    perform game.voy_log_combat(p_pid, lvl::int, p_tactic, 'repelled', '');
    return jsonb_build_object('ongoing', false, 'tony', true, 'success', true, 'result', 'repelled', 'how', 'kabur',
      'message', msg, 'hit', hit, 'damage', dmg, 'enemyHp', hp, 'cityId', fin -> 'cityId',
      'newCondition', game.ship_json(p_pid) -> 'Condition', 'newGold', (select gold from game.players where player_id = p_pid)) || v_ekstra;
  end if;

  -- Balasan empat kapal: pasti kena setiap ronde (kecuali ronde memanggil perisai / jerat)
  mx := game.voy_max_cond(p_pid);
  if v_pulih > 0 then perform game.apply_condition_delta(p_pid, v_pulih); end if;
  select coalesce(condition, mx) into newc from game.ships where player_id = p_pid;
  if v_serang then
    cd := game.voy_round(mx * (game.cfg_num('TonyHitPctMin', 12)
          + random() * (game.cfg_num('TonyHitPctMax', 18) - game.cfg_num('TonyHitPctMin', 12))) / 100);
    if v_perisai is not null then
      v_ditahan := cd; cd := 0;
      msg := msg || ' Empat kapal membalas serentak (ditahan). ' || coalesce((
        select replace(replace(c.param ->> 'TahanLog', '{musuh}', enc ->> 'enemyName'), '{nilai}', v_ditahan::text)
          from game.sk_catalog c where c.skill_id = v_perisai), '');
    else
      newc := game.apply_condition_delta(p_pid, -cd);
      msg := msg || ' Empat kapal membalas serentak (-' || cd || ' Condition).';
    end if;
  end if;

  enc := enc || jsonb_build_object('enemyHp', hp, 'ammoRemaining', ammo, 'round', rnd + 1, 'fought', true, 'lastAt', game.now_ms());

  -- Kalah: kapal tidak tenggelam, kondisi dipulihkan ke TonyLoseCondPct, dirampas
  if v_serang and coalesce(newc, 0) <= 0 then
    perform game.apply_condition_delta(p_pid, mx * game.cfg_num('TonyLoseCondPct', 10) / 100);
    update game.player_location set pending_encounter = enc where player_id = p_pid;
    rob := game.tony_rob(p_pid, enc, 'kalah');
    msg := msg || ' Lambungmu tak sanggup lagi. Pengait Si Jepit menancap di pagar kapal. Tony: "Berani. Tapi berani tidak masuk pembukuan." Seluruh muatan dan ' || (rob ->> 'gold') || ' gold berpindah ke Kantong Bolong.';
    fin := game.tony_finish(p_pid, msg);
    -- kerusakan pelayaran saat merapat tidak boleh membuat kapal di bawah batas kalah
    update game.ships set condition = greatest(condition, game.voy_round(mx * game.cfg_num('TonyLoseCondPct', 10) / 100))
     where player_id = p_pid;
    perform game.voy_log_combat(p_pid, lvl::int, p_tactic, 'robbed', '');
    return jsonb_build_object('ongoing', false, 'tony', true, 'success', false, 'result', 'robbed', 'how', 'kalah',
      'message', msg, 'rob', rob, 'cityId', fin -> 'cityId',
      'newCondition', game.ship_json(p_pid) -> 'Condition', 'newGold', (select gold from game.players where player_id = p_pid)) || v_ekstra;
  end if;

  update game.player_location set pending_encounter = enc where player_id = p_pid;
  perform game.voy_log_combat(p_pid, lvl::int, p_tactic, 'round', '');
  if v_ditahan > 0 then v_ekstra := v_ekstra || jsonb_build_object('ditahan', v_ditahan); end if;
  return jsonb_build_object('ongoing', true, 'tony', true, 'message', msg, 'encounter', enc,
    'hit', hit, 'damage', dmg, 'conditionDelta', v_pulih - cd,
    'newCondition', game.ship_json(p_pid) -> 'Condition', 'newGold', (select gold from game.players where player_id = p_pid)) || v_ekstra;
end $$;
revoke all on function game.tony_act(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- state.sk: penanda "skill berlaku di pencegatan" untuk klien
-- ---------------------------------------------------------------------
do $$
begin
  drop function if exists game.sk_view_tn(uuid);
  alter function game.sk_view(uuid) rename to sk_view_tn;
end $$;
revoke all on function game.sk_view_tn(uuid) from public, anon, authenticated;

create or replace function game.sk_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb := game.sk_view_tn(p_pid);
begin
  if v is not null and game.sk_tony_boleh(p_pid) then v := v || '{"tony":true}'::jsonb; end if;
  return v;
end $$;
revoke all on function game.sk_view(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- api_resolveCombat: ['skill', slot] di pencegatan. Yang tidak berhak diteruskan ke jalur lama (pesan lama).
-- ---------------------------------------------------------------------
do $$
begin
  drop function if exists game.api_resolvecombat_tn(jsonb);
  alter function public.api_resolvecombat(jsonb) rename to api_resolvecombat_tn;
  alter function public.api_resolvecombat_tn(jsonb) set schema game;
end $$;
revoke all on function game.api_resolvecombat_tn(jsonb) from public, anon, authenticated;

create or replace function public.api_resolveCombat(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); enc jsonb; r jsonb;
begin
  perform set_config('mt.tn_slot', '', true);
  if coalesce(game.arg(a, 0), '') = 'skill' and v_pid is not null then
    select pending_encounter into enc from game.player_location where player_id = v_pid for update;
    if jsonb_typeof(enc) = 'object' and coalesce(enc ->> 'kind', '') = 'tony' and game.sk_tony_boleh(v_pid) then
      perform game.me(true);
      perform set_config('mt.tn_slot', coalesce(nullif(game.arg(a, 1), ''), '1'), true);
      r := game.tony_act(v_pid, 'skill');
      perform set_config('mt.tn_slot', '', true);
      return r;
    end if;
  end if;
  return game.api_resolvecombat_tn(a);
end $$;
select game.expose('api_resolvecombat');

-- ---------------------------------------------------------------------
-- Panel GM: buka/tutup
-- ---------------------------------------------------------------------
do $$
begin
  drop function if exists game.api_skill_tn(jsonb);
  alter function public.api_skill(jsonb) rename to api_skill_tn;
  alter function public.api_skill_tn(jsonb) set schema game;
end $$;
revoke all on function game.api_skill_tn(jsonb) from public, anon, authenticated;

create or replace function public.api_skill(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), '')); r jsonb;
begin
  if v_act not like 'gm\_%' then return game.api_skill_tn(a); end if;
  if v_pid is null or not game.is_gm(v_pid) then raise exception 'Aksi tidak dikenal.'; end if;
  if v_act = 'gm_tony' then
    perform game.cfg_set('SkTonyOpen', case when game.arg(a, 1) = '1' then '1' else '0' end);
    r := game.api_skill_tn(jsonb_build_array('gm_status'));
  else
    r := game.api_skill_tn(a);
  end if;
  return r || jsonb_build_object('gm', coalesce(r -> 'gm', '{}'::jsonb) || jsonb_build_object('tony', coalesce(game.cfg('SkTonyOpen'), '0')));
end $$;
select game.expose('api_skill');
