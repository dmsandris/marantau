-- Panggung Terakhir G3 (skill kitab di laga), 17 Des 2026.
--   Kapten yang membawa skill kitab boleh memakainya di laga Bab 4 (hanya melawan Jhonpeace, damage lewat jalur peluru, batas damage laga tetap).
--   Semua di balik sakelar JdSkillOn (bawaan 0) DAN JdGrandOn: dengan salah satunya 0, laga Bab 4 persis seperti sebelum G3.
--   Daftar skill kapten dibekukan di war_peserta.cfg ('sk') saat laga dibuat; yang membacanya hanya server perang (peran mt_war), dan server
--   hanya meneruskannya ke pemilik kapal itu. Pemain lain tak pernah menerima id, nama, atau jeda skill orang lain.
--   - config baru (do nothing on conflict)
--   - game.jd_laga_cfg (menggantikan 0175): + sakelar dan kenop G3
--   - game.jd_war_cfg (menggantikan 0174): + 'sk' (maks 3, urut slot) bila sakelar menyala dan kapten berhak (game.sk_punya)
--   - game.war_gm_status dan api_gmWar (menggantikan 0175): + status 'jdSkill' dan aksi ['jdskill', 0|1]
--   Aman diulang.

insert into game.config(key, value) values
  ('JdSkillOn',     '0'),     -- 1 = laga Bab 4 baru mengizinkan skill kitab (butuh JdGrandOn = 1; GM uji dulu lewat laga uji)
  ('JdSkillCdKali', '1'),     -- pengali jeda skill di laga (jeda dasar dari stat kapten, lihat game.sk_cd)
  ('JdV1Kali',      '0.1'),   -- v1: damage per sambaran = damage kapal x ini (lalu pengali Jhonpeace seperti peluru)
  ('JdV1Kena',      '85'),    -- v1: persen sambaran yang kena
  ('JdV1N',         '3'),     -- v1: jumlah sambaran
  ('JdV1Jarak',     '480'),   -- v1: jarak maksimal ke Jhonpeace
  ('JdV1Sela',      '0.4'),   -- v1: jeda antar sambaran (dtk)
  ('JdV2Detik',     '6'),     -- v2: lama kubah (dtk), menahan semua peluru ke kapal sendiri
  ('JdV3Kali',      '3'),     -- v3: sekali per laga, pasti kena: damage kapal x ini (dikalibrasi dengan tools/sim-jd.js: skill ±10-19% damage pemilik)
  ('JdV3Jarak',     '650'),   -- v3: jarak maksimal ke Jhonpeace
  ('JdV3Lambat',    '12')     -- v3: Jhonpeace melambat sekian dtk
on conflict (key) do nothing;

create or replace function game.jd_laga_cfg() returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'defKali', game.cfg_num('JdDefKali', 0.06), 'terpesonaKali', game.cfg_num('JdTerpesonaKali', 0.35), 'rentanKali', game.cfg_num('JdRentanKali', 0.7),
    'lagaMaks', game.cfg_num('JdLagaDmgMaks', 25000), 'bossDmg', game.cfg_num('JdBossDmg', 130), 'sorotanDmg', game.cfg_num('JdSorotanDmg', 1500),
    'sorotanJeda', game.cfg_num('JdSorotanJeda', 75), 'tiraiDps', game.cfg_num('JdTiraiDps', 0.03), 'ammoIsi', game.cfg_num('JdAmmoIsi', 0.35),
        'selaHpMaks', game.cfg_num('JdSelaHpMaks', 5000),
    -- Panggung Terakhir G2 (rasa duel): sakelar dan kenop jenis peluru + bar layar/awak Jhonpeace (core/jd.js KAL)
    'grandOn', game.cfg_num('JdGrandOn', 0), 'rantaiDmg', game.cfg_num('JdRantaiDmg', 0.35), 'anggurDmg', game.cfg_num('JdAnggurDmg', 0.3),
    'anggurKroco', game.cfg_num('JdAnggurKroco', 1.8), 'krocoLambat', game.cfg_num('JdKrocoLambat', 3), 'krocoKacau', game.cfg_num('JdKrocoKacau', 3),
    'layarMaks', game.cfg_num('JdLayarMaks', 6000), 'layarDetik', game.cfg_num('JdLayarDetik', 8), 'layarJeda', game.cfg_num('JdLayarJeda', 45),
    'awakMaks', game.cfg_num('JdAwakMaks', 4000), 'awakDetik', game.cfg_num('JdAwakDetik', 8), 'awakJeda', game.cfg_num('JdAwakJeda', 45), 'awakIsi', game.cfg_num('JdAwakIsi', 0.5),
    -- Panggung Terakhir G3 (skill kitab di laga): sakelar dan kenop (core/jd.js KAL). Kunci netral: v1 petir beruntun, v2 kubah, v3 sekali per laga.
    'skillOn', game.cfg_num('JdSkillOn', 0), 'skillCdKali', game.cfg_num('JdSkillCdKali', 1),
    'v1Kali', game.cfg_num('JdV1Kali', 0.1), 'v1Kena', game.cfg_num('JdV1Kena', 85), 'v1N', game.cfg_num('JdV1N', 3), 'v1Jarak', game.cfg_num('JdV1Jarak', 480), 'v1Sela', game.cfg_num('JdV1Sela', 0.4),
    'v2Detik', game.cfg_num('JdV2Detik', 6),
    'v3Kali', game.cfg_num('JdV3Kali', 3), 'v3Jarak', game.cfg_num('JdV3Jarak', 650), 'v3Lambat', game.cfg_num('JdV3Lambat', 12))
$$;
revoke all on function game.jd_laga_cfg() from public, anon, authenticated;


-- jd_war_cfg (menggantikan 0174)
create or replace function game.jd_war_cfg(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare b jsonb := game.jd_cfg_kapal(p_pid); sj jsonb := '{}'::jsonb; sm numeric := 1; am numeric := 3; lk jsonb := null; kp text := ''; sk jsonb := null;
begin
  begin sj := game.ship_json(p_pid); exception when others then sj := '{}'::jsonb; end;
  begin sm := coalesce(nullif(sj ->> 'SpeedMultiplier', '')::numeric, 1); exception when others then sm := 1; end;
  begin am := coalesce(nullif(sj ->> 'MaxCannonAmmo', '')::numeric, 3); exception when others then am := 3; end;
  begin lk := game.ship_visual(p_pid); exception when others then lk := null; end;
  begin select coalesce(nullif(btrim(ship_name), ''), '') into kp from game.ships where player_id = p_pid; exception when others then kp := ''; end;
  -- Panggung Terakhir G3: skill kitab yang dibawa (hanya bila G2 dan G3 menyala dan kapten berhak). Beku di war_peserta.cfg saat laga dibuat;
  -- hanya server perang yang membaca cfg ini, dan server hanya mengirim isinya ke pemilik kapal itu sendiri.
  if game.cfg_num('JdGrandOn', 0) = 1 and game.cfg_num('JdSkillOn', 0) = 1 and game.sk_punya(p_pid) then
    begin
      select jsonb_agg(jsonb_build_object('i', q.n, 'v', q.visual, 'n', left(q.nama, 40), 'cd', game.sk_cd(p_pid, q.skill_id)) order by q.n) into sk
        from (select (row_number() over (order by s.slot))::int n, c.visual, c.nama, c.skill_id
                from game.sk_slot s
                join game.sk_catalog c on c.skill_id = s.skill_id
                join game.player_books pb on pb.book_id = c.book_id and pb.player_id = p_pid
               where s.player_id = p_pid and c.visual in ('v1', 'v2', 'v3')
               order by s.slot limit 3) q;
    exception when others then sk := null; end;
  end if;
  return b || jsonb_build_object(
      'vmax', round(least(80, greatest(30, game.cfg_num('JdVmaxDasar', 55) * (1 + greatest(0, 1 - sm) * 0.6)))::numeric, 1),
      'turn', game.cfg_num('JdBelok', 0.9), 'reload', game.cfg_num('JdReload', 2.6),
      'ammo', greatest(10, round(am * game.cfg_num('JdAmmoKali', 10))))
    || case when lk is null then '{}'::jsonb else jsonb_build_object('look', lk) end
    || case when coalesce(kp, '') = '' then '{}'::jsonb else jsonb_build_object('kapal', left(kp, 40)) end
    || case when sk is null then '{}'::jsonb else jsonb_build_object('sk', sk) end;
end $$;
revoke all on function game.jd_war_cfg(uuid) from public, anon, authenticated;

create or replace function game.war_gm_status() returns jsonb
language sql stable as $$
  select jsonb_build_object('on', game.war_on(), 'maks', game.cfg_num('WarLagaBersamaan', 4)::int, 'durasi', game.cfg_num('WarDurasi', 300)::int,
    'rahasia', game.war_rahasia() <> '',
    'jdOn', coalesce(game.cfg('JdLagaOn'), '0') = '1', 'jdGrand', coalesce(game.cfg('JdGrandOn'), '0') = '1', 'jdSkill', coalesce(game.cfg('JdSkillOn'), '0') = '1', 'jdBuka', game.jd_laga_buka(), 'jdHpPersen', game.jd_hp_persen(),
    'antre', (select coalesce(jsonb_agg(coalesce(nullif(pl.character_name, ''), pl.username) order by a.masuk_at), '[]'::jsonb)
      from game.war_antre a join game.players pl on pl.player_id = a.player_id where a.mode = 'bebas'),
    'antreJd', (select coalesce(jsonb_agg(coalesce(nullif(pl.character_name, ''), pl.username) order by a.masuk_at), '[]'::jsonb)
      from game.war_antre a join game.players pl on pl.player_id = a.player_id where a.mode = 'jd'),
    'laga', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'status', l.status, 'mode', l.mode, 'uji', l.uji, 'tick', l.tick, 'durasi', l.durasi,
      'hbDtk', case when l.hb_at is null then null else floor(extract(epoch from now() - l.hb_at))::int end,
      'peserta', (select count(*) from game.war_peserta p where p.laga = l.id),
      'manusia', (select count(*) from game.war_peserta p where p.laga = l.id and not p.bot)) order by l.id), '[]'::jsonb)
      from game.war_laga l where l.status in ('lobi', 'jalan')))
$$;

create or replace function public.api_gmWar(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_id uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), 'status')); o jsonb; v_ids uuid[]; v_laga bigint; v_mode text;
begin
  if not game.is_gm(v_id) then raise exception 'Perintah ini khusus GM.'; end if;
  if v_act = 'on' then
    perform game.cfg_set('WarOn', case when game.arg(a, 1) in ('1', 'true') then '1' else '0' end);
  elsif v_act = 'jdon' then
    perform game.cfg_set('JdLagaOn', case when game.arg(a, 1) in ('1', 'true') then '1' else '0' end);
  elsif v_act = 'jdgrand' then
    perform game.cfg_set('JdGrandOn', case when game.arg(a, 1) in ('1', 'true') then '1' else '0' end);
  elsif v_act = 'jdskill' then
    perform game.cfg_set('JdSkillOn', case when game.arg(a, 1) in ('1', 'true') then '1' else '0' end);
  elsif v_act = 'uji' then
    o := coalesce(game.arg_json(a, 1), '{}'::jsonb);
    v_mode := case when lower(coalesce(o ->> 'mode', '')) = 'jd' then 'jd' else 'bebas' end;
    if game.war_aktif(v_id) is not null then raise exception 'Kamu sedang berada di sebuah laga.'; end if;
    select coalesce(array_agg(player_id order by masuk_at), '{}') into v_ids from (
      select player_id, masuk_at from game.war_antre where mode = v_mode and game.war_aktif(player_id) is null order by masuk_at limit 32) q;
    if v_mode = 'jd' then
      v_laga := game.war_buat_jd(v_ids, greatest(0, least(coalesce((o ->> 'bot')::int, 0), 31)), true, nullif(o ->> 'hp', '')::bigint);
    else
      v_laga := game.war_buat('bebas', v_ids, greatest(0, least(coalesce((o ->> 'bot')::int, 0), 31)), nullif(o ->> 'durasi', '')::int);
    end if;
    delete from game.war_antre where player_id = any(v_ids);
    return jsonb_build_object('laga', v_laga, 'status', game.war_gm_status());
  elsif v_act = 'batal' then
    perform game.war_batalkan(game.arg_int(a, 1));
  elsif v_act <> 'status' then
    raise exception 'Aksi tidak dikenal.';
  end if;
  return game.war_gm_status();
end $$;
select game.expose('api_gmwar');
