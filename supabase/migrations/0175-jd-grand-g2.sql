-- Panggung Terakhir G2 (rasa duel), 17 Des 2026.
--   Peluru berjenis (Bola / Rantai / Anggur) dan bar layar + awak Jhonpeace di laga Bab 4. Semua di balik sakelar JdGrandOn (bawaan 0):
--   dengan 0 laga Bab 4 persis seperti sebelum G2. Sakelar dan kenop dibekukan di war_laga.jd_cfg saat laga dibuat (laga yang sudah jalan tidak berubah).
--   - config baru (do nothing on conflict)
--   - game.jd_laga_cfg (menggantikan 0173): + kenop G2
--   - game.war_gm_status dan api_gmWar (menggantikan 0173): + status 'jdGrand' dan aksi ['jdgrand', 0|1]
--   Aman diulang.

insert into game.config(key, value) values
  ('JdGrandOn',      '0'),     -- 1 = laga Bab 4 baru memakai jenis peluru dan bar layar/awak (GM uji dulu lewat laga uji)
  ('JdRantaiDmg',    '0.35'),  -- pengali damage lambung per peluru Rantai (Bola = 1)
  ('JdAnggurDmg',    '0.3'),   -- ... per butir Anggur (7 butir per salvo)
  ('JdAnggurKroco',  '1.8'),   -- Anggur ke kroco: pengali tambahan
  ('JdKrocoLambat',  '3'),     -- dtk kroco melambat sesudah terkena Rantai
  ('JdKrocoKacau',   '3'),     -- dtk isi ulang kroco terganggu sesudah terkena Anggur
  ('JdLayarMaks',    '6000'),  -- bar layar Jhonpeace (damage mentah Rantai) penuh -> layar patah
  ('JdLayarDetik',   '8'),     -- lama Jhonpeace melambat
  ('JdLayarJeda',    '45'),    -- jeda sebelum bar layar terisi lagi
  ('JdAwakMaks',     '4000'),  -- bar awak (damage mentah Anggur x JdAwakIsi) penuh -> awak kacau
  ('JdAwakDetik',    '8'),     -- lama isi ulang Jhonpeace x1,8
  ('JdAwakJeda',     '45'),
  ('JdAwakIsi',      '0.5')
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
    'awakMaks', game.cfg_num('JdAwakMaks', 4000), 'awakDetik', game.cfg_num('JdAwakDetik', 8), 'awakJeda', game.cfg_num('JdAwakJeda', 45), 'awakIsi', game.cfg_num('JdAwakIsi', 0.5))
$$;
revoke all on function game.jd_laga_cfg() from public, anon, authenticated;

create or replace function game.war_gm_status() returns jsonb
language sql stable as $$
  select jsonb_build_object('on', game.war_on(), 'maks', game.cfg_num('WarLagaBersamaan', 4)::int, 'durasi', game.cfg_num('WarDurasi', 300)::int,
    'rahasia', game.war_rahasia() <> '',
    'jdOn', coalesce(game.cfg('JdLagaOn'), '0') = '1', 'jdGrand', coalesce(game.cfg('JdGrandOn'), '0') = '1', 'jdBuka', game.jd_laga_buka(), 'jdHpPersen', game.jd_hp_persen(),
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
