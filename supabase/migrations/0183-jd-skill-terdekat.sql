-- Panggung Terakhir G6 (skill menyerang kapal musuh terdekat), 18 Des 2026.
--   Sebelumnya skill kitab di laga Bab 4 hanya mengenai Jhonpeace. Kini skill memilih kapal musuh TERDEKAT dalam jangkauan (Jhonpeace, laksamana, atau pengawal).
--   Ke Jhonpeace damage tidak berubah. Ke kapal lain: damage kapal x JdV1Kapal (petir, per sambaran) atau x JdV3Kapal (sekali per laga).
--   Sakelar JdSkTerdekat: 1 = kapal terdekat (bawaan), 0 = kembali ke G3 (hanya Jhonpeace). Skill sendiri tetap di balik JdSkillOn dan JdGrandOn.
--   Tidak ada tabel atau kolom baru. Yang berubah:
--   - config baru (do nothing on conflict)
--   - game.jd_laga_cfg (menggantikan 0179): + skTerdekat, v1Kapal, v3Kapal
--   - game.war_gm_status dan api_gmWar (menggantikan 0179): + status 'jdSkTerdekat' dan aksi ['jdskterdekat', 0|1]
--   Aman diulang.

insert into game.config(key, value) values
  ('JdSkTerdekat', '1'),    -- 1 = skill memilih kapal musuh terdekat; 0 = hanya Jhonpeace (G3)
  ('JdV1Kapal',    '1'),    -- pengali damage kapal untuk sambaran petir ke kapal selain Jhonpeace
  ('JdV3Kapal',    '6')     -- pengali damage kapal untuk tombak (sekali per laga) ke kapal selain Jhonpeace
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
    -- Panggung Terakhir G6: skill memilih kapal musuh terdekat (JdSkTerdekat=0: hanya Jhonpeace seperti G3); pengali damage kapal untuk sasaran selain Jhonpeace
    'skTerdekat', game.cfg_num('JdSkTerdekat', 1), 'v1Kapal', game.cfg_num('JdV1Kapal', 1), 'v3Kapal', game.cfg_num('JdV3Kapal', 6),
    'v3Kali', game.cfg_num('JdV3Kali', 3), 'v3Jarak', game.cfg_num('JdV3Jarak', 650), 'v3Lambat', game.cfg_num('JdV3Lambat', 12),
    -- Panggung Terakhir G4 (armada 20 kapal): sakelar dan kenop (core/jd.js KAL). Nilai bawaan = hasil kalibrasi tools/sim-jd.js.
    'armadaOn', game.cfg_num('JdArmadaOn', 0), 'laksN', game.cfg_num('JdLaksN', 3), 'laksHpKali', game.cfg_num('JdLaksHpKali', 1), 'laksDmgKali', game.cfg_num('JdLaksDmgKali', 1),
    'armAwal', game.cfg_num('JdArmAwal', 9), 'armMaks', game.cfg_num('JdArmMaks', 16), 'armNaik', game.cfg_num('JdArmNaik', 25), 'armIsi', game.cfg_num('JdArmIsi', 3),
    'armHp', game.cfg_num('JdArmHp', 500), 'armDmg', game.cfg_num('JdArmDmg', 15), 'armCadangan', game.cfg_num('JdArmCadangan', 20))
$$;
revoke all on function game.jd_laga_cfg() from public, anon, authenticated;

create or replace function game.war_gm_status() returns jsonb
language sql stable as $$
  select jsonb_build_object('on', game.war_on(), 'maks', game.cfg_num('WarLagaBersamaan', 4)::int, 'durasi', game.cfg_num('WarDurasi', 300)::int,
    'rahasia', game.war_rahasia() <> '',
    'jdOn', coalesce(game.cfg('JdLagaOn'), '0') = '1', 'jdGrand', coalesce(game.cfg('JdGrandOn'), '0') = '1', 'jdSkill', coalesce(game.cfg('JdSkillOn'), '0') = '1', 'jdArmada', coalesce(game.cfg('JdArmadaOn'), '0') = '1', 'jdSkTerdekat', coalesce(game.cfg('JdSkTerdekat'), '1') = '1', 'jdBuka', game.jd_laga_buka(), 'jdHpPersen', game.jd_hp_persen(),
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
  elsif v_act = 'jdarmada' then
    perform game.cfg_set('JdArmadaOn', case when game.arg(a, 1) in ('1', 'true') then '1' else '0' end);
  elsif v_act = 'jdskterdekat' then
    perform game.cfg_set('JdSkTerdekat', case when game.arg(a, 1) in ('1', 'true') then '1' else '0' end);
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
