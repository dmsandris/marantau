-- =====================================================================
-- 0248 · Kitab Dewa #4-#6 untuk tiga rak Asgard yang belum punya (kode netral: sk).
--   s5_p1 Menara Gerbang  : Apollo’s Bow      → visual v4, jenis 'damage' (laut) / hujan panah area (Laga Bebas)
--   s5_p2 Lumbung Hikayat : Hephaestus’ Anvil → visual v5, jenis 'sembuh' (laut) / pulihkan seluruh tim (Laga Bebas)
--   s5_p3 Rak Tali        : Ariadne’s Net     → visual v6, jenis 'jerat'  (laut) / ikat lawan di area (Laga Bebas)
--   Syarat beli sama dengan 0148: tamat Saga 5 + semua buku DG rak itu. Harga 15 jt.
-- Gerbang: SkRak3Open (+ FiturPenguji). Tertutup = kartu tidak tampil di rak dan tidak bisa dibeli.
--   GM membuka/menutup lewat api_skill('gm_rak3', '1'|'0') (tombol di Panel GM > Uji Kitab GOD).
-- Pembungkus (akhiran _bk3): api_resolveCombat, voy_resolve_round, api_skill, wb_cfg.
--   Didefinisikan ulang: book_buy_block, api_getLibrary (salinan 0148 + gerbang), wb_sk (0205, + v4-v6).
-- Aman diulang.
-- =====================================================================

insert into game.config(key, value) values
  ('SkRak3Open', '0'),
  ('SkApolloSambaran', '1'), ('SkApolloKena', '100'), ('SkApolloKali', '3'),
  ('SkApolloCdDasar', '30'), ('SkApolloCdMin', '20'), ('SkApolloCdMaks', '30'), ('SkApolloCdPembagi', '40'), ('SkApolloCdOffset', '200'),
  ('SkForgePulih', '60'),
  ('SkJeratGiliran', '3'), ('SkJeratTambah', '50'),
  ('SkJeratCdDasar', '30'), ('SkJeratCdMin', '20'), ('SkJeratCdMaks', '30'), ('SkJeratCdPembagi', '40'), ('SkJeratCdOffset', '200'),
  -- Laga Bebas
  ('WbV4Kali', '3'), ('WbV4Jarak', '500'), ('WbV4Radius', '220'),
  ('WbV5Pulih', '25'),
  ('WbV6Jarak', '500'), ('WbV6Radius', '220'), ('WbV6Detik', '4')
on conflict (key) do nothing;

insert into game.book_catalog(book_id, name, tier, stat_effects, special_effect, price, source, sort, deskripsi, ucapan, lore) values
  ('bk_god_apollo', 'Apollo’s Bow: Arrows of the Unerring Sun', 'GOD', '{}', '', 15000000, 's5_p1', 903,
   'Apóllon: Ta Véli tou Ilíou',
   'Setiap bait butuh akhir yang tepat, Kapten. Panahmu juga. - Bragitha',
   'Gulungan bersampul kulit putih dan lembaran emas tipis yang hangat saat disentuh, seperti baru dijemur matahari pagi. '
   'Isinya bukan cara membidik, melainkan cara menunggu: diam sampai fajar menyentuh sasaran, lalu melepas sekali. '
   'Bragitha menyimpannya di anak tangga teratas, tempat cahaya pertama selalu jatuh.'),
  ('bk_god_forge', 'Hephaestus’ Anvil: Forge of the Undying Hull', 'GOD', '{}', '', 15000000, 's5_p2', 904,
   'Íphaistos: To Amóni tou Athanátou',
   'Lambung yang retak bukan tamat. Itu cuma belum ditempa. - Tante Gerdana',
   'Kitab berlempeng besi hitam, berbau arang dan garam. Di tiap halamannya ada bekas pukulan palu kecil. '
   'Ia mengajarkan bahwa kapal tidak pernah benar-benar patah selama masih ada yang mau memanaskan besinya kembali. '
   'Tante Gerdana menaruhnya jauh dari rak kayu, karena sampulnya kadang masih membara.'),
  ('bk_god_ariadne', 'Ariadne’s Net: The Thread That Binds', 'GOD', '{}', '', 15000000, 's5_p3', 905,
   'Ariádni: To Díchty tou Lavyrínthou',
   'Simpul yang baik tidak melukai, Kapten. Ia hanya tidak melepaskan. - Mbak Snotrani',
   'Kitab tipis yang dijilid dengan seutas benang merah yang tidak ada ujungnya. '
   'Benang itu dulu dipakai untuk menemukan jalan pulang; di tangan pelaut, ia juga bisa membuat orang lain kehilangan jalan. '
   'Mbak Snotrani selalu menghitung ulang simpulnya setiap kali kitab ini dibuka.')
on conflict (book_id) do update set name = excluded.name, tier = excluded.tier, stat_effects = excluded.stat_effects,
  special_effect = excluded.special_effect, price = excluded.price, source = excluded.source, sort = excluded.sort,
  deskripsi = excluded.deskripsi, ucapan = excluded.ucapan, lore = excluded.lore;

insert into game.sk_catalog(skill_id, nama, teks, log, book_id, visual, konteks, jenis, cfg, param, sort) values
  ('sk_apollo', 'Arrows of Delos',
   'Busur emas terentang di langit fajar. Panahmu tak mungkin meleset dan menghantam tiga kali lipat. Di Laga Bebas, hujan panah mengenai semua lawan di sekitar sasaran.',
   'fajar merekah di atas {musuh}. Arrows of Delos turun bagai hujan emas ({sambaran}).',
   'bk_god_apollo', 'v4', array['pirate', 'monster'], 'damage', 'SkApollo',
   '{"Sambaran":1,"Kena":100,"Kali":3,"CdDasar":30,"CdMin":20,"CdMaks":30,"CdPembagi":40,"CdOffset":200,"CdStat":["Navigation","Combat"]}', 40),
  ('sk_forge', 'Forge of Lemnos',
   'Bara Lemnos menempa ulang lambungmu di tengah laut: sebagian besar luka pertempuran ini tertutup. Sekali per pertempuran. Di Laga Bebas, seluruh timmu ikut dipulihkan.',
   'bara Lemnos menyusuri setiap retakan. Lambungmu tertempa ulang (+{nilai} Condition).',
   'bk_god_forge', 'v5', array['pirate', 'monster'], 'sembuh', 'SkForge',
   '{"Pulih":60,"Sekali":true,"CdDasar":0,"CdMin":0,"CdMaks":0}', 50),
  ('sk_ariadne', 'Labyrinth Knot',
   'Jaring benang merah jatuh dari langit dan mengikat lawan. Selama tiga giliran tembakanmu tak meleset dan menghantam lebih keras. Di Laga Bebas, semua lawan di area terpaku.',
   'benang merah menyambar {musuh} dari segala arah. Jaring Ariadne mengunci lawan.',
   'bk_god_ariadne', 'v6', array['pirate', 'monster'], 'jerat', 'SkJerat',
   '{"Giliran":3,"Tambah":50,"Sambaran":1,"Kena":100,"Kali":1,"CdDasar":30,"CdMin":20,"CdMaks":30,"CdPembagi":40,"CdOffset":200,"CdStat":["Sailing","Luck"]}', 60)
on conflict (skill_id) do update set nama = excluded.nama, teks = excluded.teks, log = excluded.log, book_id = excluded.book_id,
  visual = excluded.visual, konteks = excluded.konteks, jenis = excluded.jenis, cfg = excluded.cfg, param = excluded.param, sort = excluded.sort;

-- ---------------------------------------------------------------------
-- Gerbang tiga buku baru
-- ---------------------------------------------------------------------
create or replace function game.sk_buku_buka(p_pid uuid, p_book text) returns boolean
language plpgsql stable as $$
begin
  if p_book not in ('bk_god_apollo', 'bk_god_forge', 'bk_god_ariadne') then return true; end if;
  return game.fitur_on(p_pid, 'SkRak3Open');
end $$;
revoke all on function game.sk_buku_buka(uuid, text) from public, anon, authenticated;

create or replace function game.book_buy_block(p_pid uuid, p_book text) returns text
language plpgsql stable as $$
declare v_tier text; v_src text; v_need int; v_have int;
begin
  select tier, source into v_tier, v_src from game.book_catalog where book_id = p_book;
  if v_tier = 'GOD' then
    if not game.fitur_on(p_pid, 'SkDewaOpen') or not game.sk_buku_buka(p_pid, p_book) then return 'Pustaka ini belum dibuka, Kapten.'; end if;
    if not game.s5_tamat(p_pid) then return 'Pustaka ini hanya melayani kapten yang sudah menamatkan Saga Kelima.'; end if;
    select count(*) into v_need from game.book_catalog where tier = 'DG' and source = v_src;
    select count(*) into v_have from game.player_books pb join game.book_catalog c on c.book_id = pb.book_id
     where pb.player_id = p_pid and c.tier = 'DG' and c.source = v_src;
    if v_have < v_need then
      return case v_src when 's5_p1' then 'Bragitha' when 's5_p2' then 'Tante Gerdana' when 's5_p3' then 'Mbak Snotrani'
          when 's5_p4' then 'Eirawati' when 's5_p5' then 'Nyai Sagawati' when 's5_p6' then 'Vorindah' else 'Penjaga rak' end
        || ' menahan buku itu: "Bacalah dulu semua buku lain di rak ini, Kapten." (' || v_have || '/' || v_need || ')';
    end if;
    return null;
  end if;
  return game.book_buy_block_sk(p_pid, p_book);
end $$;

create or replace function public.api_getLibrary(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); r jsonb; v_city text; v_god jsonb;
begin
  r := game.api_getlibrary_sk(a);
  r := r || jsonb_build_object('owned', coalesce((select jsonb_agg(case when c.deskripsi <> ''
        then x || jsonb_build_object('Desc', c.deskripsi) || jsonb_strip_nulls(jsonb_build_object('Lore', nullif(c.lore, ''))) else x end)
    from jsonb_array_elements(r -> 'owned') x left join game.book_catalog c on c.book_id = x ->> 'BookId'), '[]'::jsonb));
  if v_pid is not null and game.s5_di_seberang(v_pid) and game.s5_tamat(v_pid) and game.fitur_on(v_pid, 'SkDewaOpen') then
    v_city := game.current_city(v_pid);
    select jsonb_agg(game.book_json(c) || jsonb_build_object('Desc', c.deskripsi, 'Ucapan', c.ucapan)
             || jsonb_strip_nulls(jsonb_build_object('Locked', game.book_buy_block(v_pid, c.book_id))) order by c.sort, c.book_id)
      into v_god
      from game.book_catalog c
     where c.tier = 'GOD' and c.source = v_city and game.sk_buku_buka(v_pid, c.book_id)
       and not exists (select 1 from game.player_books pb where pb.player_id = v_pid and pb.book_id = c.book_id);
    if v_god is not null then r := r || jsonb_build_object('available', coalesce(r -> 'available', '[]'::jsonb) || v_god); end if;
  end if;
  return r;
end $$;
select game.expose('api_getlibrary');

-- ---------------------------------------------------------------------
-- Mesin ronde: jenis 'sembuh' dan 'jerat', serta bonus tembakan selagi lawan terjerat
--   mt.sk        = skill yang ditekan (0148)        mt.sk_luka  = Condition yang hilang di pertempuran ini
--   mt.sk_jerat  = '1' bila ronde ini lawan terjerat
-- ---------------------------------------------------------------------
do $$
begin
  drop function if exists game.voy_resolve_round_bk3(text, jsonb, jsonb, jsonb, bigint);
  alter function game.voy_resolve_round(text, jsonb, jsonb, jsonb, bigint) rename to voy_resolve_round_bk3;
end $$;
revoke all on function game.voy_resolve_round_bk3(text, jsonb, jsonb, jsonb, bigint) from public, anon, authenticated;

create or replace function game.voy_resolve_round(p_tactic text, enc jsonb, stats jsonb, ship jsonb, p_gold bigint) returns jsonb
language plpgsql volatile as $$
declare
  v_sk text := nullif(current_setting('mt.sk', true), '');
  c game.sk_catalog; r jsonb; msg text; ename text := coalesce(enc ->> 'enemyName', 'lawan');
  lbl text := 'Ronde ' || coalesce(enc ->> 'round', '1') || ': ';
  v_luka numeric; v_pulih numeric; mx numeric; cd numeric := 0; emul numeric;
  d numeric; d2 numeric; hp numeric; kali numeric; h jsonb; v_tameng text;
begin
  if v_sk is not null and p_tactic = 'fire' then
    select * into c from game.sk_catalog where skill_id = v_sk;
    if c.jenis = 'jerat' then
      -- ronde pemanggilan jaring: tanpa tembakan, lawan tidak sempat menyerang
      perform set_config('mt.sk_hasil', '[]', true);
      return jsonb_build_object('message', lbl || replace(c.log, '{musuh}', ename),
        'enemyDamage', 0, 'conditionDelta', 0, 'ammoDelta', 0, 'skill', jsonb_build_object('id', v_sk, 'visual', c.visual));
    end if;
    if c.jenis = 'sembuh' then
      v_luka := greatest(0, coalesce(nullif(current_setting('mt.sk_luka', true), '')::numeric, 0));
      -- belum terluka: ditolak, jatah sekali pakainya tidak terbuang (transaksi dibatalkan inti)
      if v_luka <= 0 then
        return jsonb_build_object('invalidAction', true, 'message', 'Lambungmu belum terluka di pertempuran ini, Kapten.');
      end if;
      v_pulih := game.voy_round(v_luka * game.voy_clamp(game.sk_p(v_sk, 'Pulih', 60), 0, 100) / 100);
      msg := lbl || replace(replace(c.log, '{musuh}', ename), '{nilai}', v_pulih::text);
      if random() * 100 < game.voy_clamp(game.cfg_num('SkBalasPersen', 55), 0, 100) then
        if coalesce(enc ->> 'monster', '') <> '' then
          mx := coalesce(nullif(game.voy_num(ship -> 'EffectiveMaxCondition'), 0), nullif(game.voy_num(ship -> 'MaxCondition'), 0), 100);
          cd := -greatest(1, game.voy_round(mx * coalesce((enc ->> 'atkPct')::numeric, 3) / 100 * (0.7 + random() * 0.6)));
          msg := msg || ' Serangan balasan ' || ename || ' merobek lambung kapal (' || cd || ' Condition).';
        else
          emul := coalesce(nullif(game.voy_num(enc -> 'enemyDmgMul'), 0), 1);
          cd := -game.voy_round((4 + floor(random() * 6) + game.voy_num(enc -> 'enemyLevel')) * emul);
          msg := msg || ' Balasan tembakan mereka merobek lambung kapal (' || cd || ' Condition).';
        end if;
      end if;
      perform set_config('mt.sk_hasil', '[]', true);
      -- perisai aktif hanya menahan balasan; pemulihan ditambahkan sesudahnya
      r := game.sk_tahan(jsonb_build_object('message', msg, 'enemyDamage', 0, 'conditionDelta', cd, 'ammoDelta', 0,
        'skill', jsonb_build_object('id', v_sk, 'visual', c.visual, 'pulih', v_pulih)), enc);
      return r || jsonb_build_object('conditionDelta', v_pulih + coalesce((r ->> 'conditionDelta')::numeric, 0));
    end if;
  end if;

  r := game.voy_resolve_round_bk3(p_tactic, enc, stats, ship, p_gold);
  if v_sk is not null or p_tactic <> 'fire' or coalesce(current_setting('mt.sk_jerat', true), '') <> '1' or r is null
     or coalesce((r ->> 'invalidAction')::boolean, false) or coalesce((r ->> 'immuneUsed')::boolean, false) then
    return r;
  end if;

  -- lawan terjerat: tembakan pasti kena dan lebih keras
  kali := 1 + greatest(0, game.sk_p('sk_ariadne', 'Tambah', 50)) / 100;
  hp := game.voy_num(enc -> 'enemyHp');
  d := coalesce((r ->> 'enemyDamage')::numeric, 0);
  msg := coalesce(r ->> 'message', '');
  if d > 0 then
    d2 := game.voy_round(d * kali);
    msg := replace(msg, '(-' || d::text || ' HP musuh)', '(-' || d2::text || ' HP musuh)');
  else
    -- meleset: minta satu tembakan pasti kena dari mesin ronde yang sama (jalur kitab, Kali 1), tanpa menyentuh perisai
    v_tameng := coalesce(current_setting('mt.sk_tameng', true), '');
    perform set_config('mt.sk_tameng', '', true);
    perform set_config('mt.sk', 'sk_ariadne', true);
    h := game.voy_resolve_round_bk3('fire', enc, stats, ship, p_gold);
    perform set_config('mt.sk', '', true);
    perform set_config('mt.sk_hasil', '', true);
    perform set_config('mt.sk_tameng', v_tameng, true);
    d2 := greatest(1, game.voy_round(coalesce((h -> 'skill' -> 'sambaran' ->> 0)::numeric, 0) * kali));
    msg := replace(msg, 'tembakan meriam meleset dari ' || coalesce(enc ->> 'enemyName', '') || '.',
      'tembakan meriam menghantam ' || ename || ' telak (-' || d2::text || ' HP musuh).');
    msg := replace(msg, ' Asap tebal menutupi sasaran.', '');
  end if;
  if d2 >= hp then   -- lawan tumbang oleh tembakan ini: tidak ada balasan
    msg := regexp_replace(msg, ' (Balasan tembakan mereka|Serangan balasan [^.]*?) merobek lambung kapal \([^)]*\)\.', '');
    r := r || jsonb_build_object('conditionDelta', 0);
  end if;
  return r || jsonb_build_object('enemyDamage', d2, 'message', msg);
end $$;
revoke all on function game.voy_resolve_round(text, jsonb, jsonb, jsonb, bigint) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- api_resolveCombat: catat kondisi awal pertempuran (untuk Forge) dan giliran jerat (Ariadne)
-- ---------------------------------------------------------------------
do $$
begin
  drop function if exists game.api_resolvecombat_bk3(jsonb);
  alter function public.api_resolvecombat(jsonb) rename to api_resolvecombat_bk3;
  alter function public.api_resolvecombat_bk3(jsonb) set schema game;
end $$;
revoke all on function game.api_resolvecombat_bk3(jsonb) from public, anon, authenticated;

create or replace function public.api_resolveCombat(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare
  v_pid uuid := game.uid(); v_t text := coalesce(game.arg(a, 0), ''); enc jsonb; sk jsonb; v_cur numeric; v_j int; v_id text; v_jenis text;
begin
  perform set_config('mt.sk_jerat', '', true);
  perform set_config('mt.sk_luka', '', true);
  if game.sk_punya(v_pid) then
    select pending_encounter into enc from game.player_location where player_id = v_pid for update;
    if game.sk_konteks(enc) is not null then
      sk := coalesce(enc -> 'sk', '{}'::jsonb);
      select coalesce(condition, game.voy_max_cond(v_pid)) into v_cur from game.ships where player_id = v_pid;
      if not (sk ? 'awal') then sk := sk || jsonb_build_object('awal', v_cur); end if;
      perform set_config('mt.sk_luka', greatest(0, (sk ->> 'awal')::numeric - v_cur)::text, true);
      v_j := coalesce((sk ->> 'jerat')::int, 0);
      if v_j > 0 then
        perform set_config('mt.sk_jerat', '1', true);
        sk := sk || jsonb_build_object('jerat', v_j - 1);
      end if;
      if v_t = 'skill' then
        select s.skill_id, c.jenis into v_id, v_jenis from game.sk_slot s join game.sk_catalog c using (skill_id)
         where s.player_id = v_pid and s.slot = coalesce(nullif(game.arg(a, 1), '')::int, 1);
        -- ditolak di bawah (belum siap, dsb.) = seluruh transaksi batal, termasuk catatan ini
        if v_jenis = 'jerat' then sk := sk || jsonb_build_object('jerat', greatest(1, game.sk_p(v_id, 'Giliran', 3)::int)); end if;
      end if;
      update game.player_location set pending_encounter = enc || jsonb_build_object('sk', sk) where player_id = v_pid;
    end if;
  end if;
  return game.api_resolvecombat_bk3(a);
end $$;
select game.expose('api_resolvecombat');

-- ---------------------------------------------------------------------
-- Panel GM: buka/tutup tiga buku baru
-- ---------------------------------------------------------------------
do $$
begin
  drop function if exists game.api_skill_bk3(jsonb);
  alter function public.api_skill(jsonb) rename to api_skill_bk3;
  alter function public.api_skill_bk3(jsonb) set schema game;
end $$;
revoke all on function game.api_skill_bk3(jsonb) from public, anon, authenticated;

create or replace function public.api_skill(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), '')); r jsonb;
begin
  if v_act not like 'gm\_%' then return game.api_skill_bk3(a); end if;
  if v_pid is null or not game.is_gm(v_pid) then raise exception 'Aksi tidak dikenal.'; end if;
  if v_act = 'gm_rak3' then
    perform game.cfg_set('SkRak3Open', case when game.arg(a, 1) = '1' then '1' else '0' end);
    r := game.api_skill_bk3(jsonb_build_array('gm_status'));
  else
    r := game.api_skill_bk3(a);
  end if;
  -- pratinjau: bahan sinematik tiga buku baru, hanya untuk GM
  return r || jsonb_build_object('gm', (r -> 'gm') || jsonb_build_object('rak3', coalesce(game.cfg('SkRak3Open'), '0'),
    'pratinjau', (select jsonb_agg(jsonb_build_object('visual', c.visual, 'nama', c.nama, 'buku', b.name, 'kata', b.ucapan) order by c.sort)
                    from game.sk_catalog c join game.book_catalog b on b.book_id = c.book_id where c.visual in ('v4', 'v5', 'v6'))));
end $$;
select game.expose('api_skill');

-- ---------------------------------------------------------------------
-- Laga Bebas: skill v4-v6 ikut dibawa, dengan kenopnya
-- ---------------------------------------------------------------------
create or replace function game.wb_sk(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare sk jsonb := null;
begin
  if p_pid is null or game.cfg_num('WbSkillOn', 1) <> 1 or not game.sk_punya(p_pid) then return null; end if;
  select jsonb_agg(jsonb_build_object('i', q.n, 'v', q.visual, 'n', left(q.nama, 40), 'cd', game.sk_cd(p_pid, q.skill_id)) order by q.n) into sk
    from (select (row_number() over (order by s.slot))::int n, c.visual, c.nama, c.skill_id
            from game.sk_slot s
            join game.sk_catalog c on c.skill_id = s.skill_id
            join game.player_books pb on pb.book_id = c.book_id and pb.player_id = p_pid
           where s.player_id = p_pid and c.visual in ('v1', 'v2', 'v3', 'v4', 'v5', 'v6')
           order by s.slot limit 3) q;
  return sk;
exception when others then return null;
end $$;
revoke all on function game.wb_sk(uuid) from public, anon, authenticated;

do $$
begin
  drop function if exists game.wb_cfg_bk3(uuid, text);
  alter function game.wb_cfg(uuid, text) rename to wb_cfg_bk3;
end $$;
revoke all on function game.wb_cfg_bk3(uuid, text) from public, anon, authenticated;

create or replace function game.wb_cfg(p_pid uuid, p_peran text) returns jsonb
language plpgsql stable as $$
declare b jsonb := game.wb_cfg_bk3(p_pid, p_peran);
begin
  return b || jsonb_build_object('wb', coalesce(b -> 'wb', '{}'::jsonb) || jsonb_build_object(
    'skV4Kali', game.cfg_num('WbV4Kali', 3), 'skV4Jarak', game.cfg_num('WbV4Jarak', 500), 'skV4Radius', game.cfg_num('WbV4Radius', 220),
    'skV5Pulih', game.cfg_num('WbV5Pulih', 25),
    'skV6Jarak', game.cfg_num('WbV6Jarak', 500), 'skV6Radius', game.cfg_num('WbV6Radius', 220), 'skV6Detik', game.cfg_num('WbV6Detik', 4)));
end $$;
revoke all on function game.wb_cfg(uuid, text) from public, anon, authenticated;
