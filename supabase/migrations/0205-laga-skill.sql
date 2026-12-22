-- Laga Bebas: skill kitab (dibeli di Asgard) bisa dipakai di laga, 22 Des 2026.
--   Skill diambil dari slot kapten (game.sk_slot), dibekukan di war_peserta.cfg saat laga dibuat. Hanya server perang yang membaca cfg,
--   dan server hanya mengirim daftarnya ke pemilik kapal. Efeknya terlihat semua pemain, tanpa nama skill dan pemilik.
--   Fungsi baru: game.wb_sk. Menggantikan (0202): game.wb_cfg, game.wb_mulai, game.wb_view.

insert into game.config(key, value) values
  ('WbSkillOn',     '1'),     -- 0 = skill kitab tidak bisa dipakai di Laga Bebas (laganya sendiri masih digerbangi LagaBebasOn)
  ('WbSkillCdKali', '2'),     -- pengali jeda skill (jeda dasar dari stat kapten, game.sk_cd); laga antarpemain dibuat lebih jarang
  ('WbSkillBuka',   '8'),     -- detik pertama laga: skill belum bisa dipakai
  ('WbV1Kali',      '2.5'),   -- v1: damage tiap sambaran = damage Peran x ini
  ('WbV1Kena',      '85'),    -- v1: peluang kena tiap sambaran (%)
  ('WbV1N',         '3'),     -- v1: jumlah sambaran
  ('WbV1Jarak',     '420'),
  ('WbV2Detik',     '4'),     -- v2: lama kubah (detik)
  ('WbV3Kali',      '10'),    -- v3: sekali per laga, pasti kena: damage Peran x ini
  ('WbV3Jarak',     '560')
on conflict (key) do nothing;

-- skill kitab yang dibawa kapten untuk Laga Bebas; null = tidak punya (atau gerbang tutup)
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
           where s.player_id = p_pid and c.visual in ('v1', 'v2', 'v3')
           order by s.slot limit 3) q;
  return sk;
exception when others then return null;
end $$;

create or replace function game.wb_cfg(p_pid uuid, p_peran text) returns jsonb
language plpgsql stable as $$
declare
  v_p text := game.wb_peran(p_peran); s text; lk jsonb := null; sk jsonb := null;
begin
  s := case v_p when 'pemburu' then 'Pemburu' when 'benteng' then 'Benteng' when 'rawat' then 'Rawat' else 'Penggempur' end;
  if p_pid is not null then begin lk := game.ship_visual(p_pid); exception when others then lk := null; end; end if;
  if p_pid is not null then sk := game.wb_sk(p_pid); end if;
  return jsonb_build_object(
      'hp', game.cfg_num('WbHp' || s, 3000), 'dmg', game.cfg_num('WbDmg' || s, 88), 'vmax', game.cfg_num('WbVmax' || s, 55),
      'turn', game.cfg_num('WarBelok', 0.9), 'reload', game.cfg_num('WbReload' || s, 2.6), 'jk', game.cfg_num('WbJk' || s, 1),
      'ammo', game.cfg_num('WbAmmo', 600), 'peran', v_p,
      'wb', jsonb_build_object('cdPenggempur', game.cfg_num('WbCdPenggempur', 25), 'cdPemburu', game.cfg_num('WbCdPemburu', 20),
        'cdBenteng', game.cfg_num('WbCdBenteng', 30), 'cdRawat', game.cfg_num('WbCdRawat', 35), 'sembuh', game.cfg_num('WbSembuh', 600),
        'kabutDps', game.cfg_num('WbKabutDps', 0.03), 'tabrak', game.cfg_num('WbTabrak', 40), 'putusDetik', game.cfg_num('WbPutusDetik', 60),
        'skOn', game.cfg_num('WbSkillOn', 1), 'skCdKali', game.cfg_num('WbSkillCdKali', 2), 'skBuka', game.cfg_num('WbSkillBuka', 8),
        'skV1Kali', game.cfg_num('WbV1Kali', 2.5), 'skV1Kena', game.cfg_num('WbV1Kena', 85), 'skV1N', game.cfg_num('WbV1N', 3),
        'skV1Jarak', game.cfg_num('WbV1Jarak', 420), 'skV2Detik', game.cfg_num('WbV2Detik', 4),
        'skV3Kali', game.cfg_num('WbV3Kali', 10), 'skV3Jarak', game.cfg_num('WbV3Jarak', 560)))
    || case when lk is null then '{}'::jsonb else jsonb_build_object('look', lk) end
    || case when sk is null then '{}'::jsonb else jsonb_build_object('sk', sk) end;
end $$;

create or replace function game.wb_mulai(p_ruang bigint) returns bigint
language plpgsql as $$
declare r game.wb_ruang; v_laga bigint; a game.wb_anggota; v_cfg jsonb;
begin
  select * into r from game.wb_ruang where id = p_ruang for update;
  if not found or r.status <> 'pilih' then return r.laga; end if;
  insert into game.war_laga(mode, status, mulai_at, seed, durasi)
  values ('bebas', 'lobi', now() + make_interval(secs => game.cfg_num('WbHitungMundur', 8)),
    floor(random() * 2147483646)::int + 1, greatest(60, least(r.durasi, 1800)))
  returning id into v_laga;
  for a in select * from game.wb_anggota where ruang = p_ruang order by slot loop
    v_cfg := game.wb_cfg(a.player_id, a.peran);
    if r.uji and a.bot and game.cfg_num('WbSkillOn', 1) = 1 and a.slot in (2, 6, 7, 8) then
      v_cfg := v_cfg || jsonb_build_object('sk', jsonb_build_array(jsonb_build_object('i', 1,
        'v', case a.slot when 6 then 'v1' when 8 then 'v3' else 'v2' end, 'cd', case a.slot when 6 then 15 when 8 then 0 else 24 end)));
      if a.slot = 7 then v_cfg := v_cfg || jsonb_build_object('sk', jsonb_build_array(jsonb_build_object('i', 1, 'v', 'v1', 'cd', 18))); end if;
    end if;
    insert into game.war_peserta(laga, slot, player_id, nama, tim, bot, peran, cfg)
    values (v_laga, a.slot, a.player_id, a.nama, a.tim, a.bot, a.peran, v_cfg);
  end loop;
  update game.wb_ruang set status = 'laga', laga = v_laga where id = p_ruang;
  return v_laga;
end $$;

create or replace function game.wb_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare
  v_gm boolean := game.is_gm(p_pid); v_rid bigint := game.wb_ruangku(p_pid); r game.wb_ruang; l game.war_laga; s game.wb_stat;
  v_fee bigint := greatest(0, game.cfg_num('WbOngkos', 15000))::bigint; v_alasan text := ''; v_gold bigint;
  v_hari date := (now() at time zone 'Asia/Jakarta')::date; q game.wb_antre; v_kit jsonb := game.wb_sk(p_pid);
begin
  if v_rid is not null then
    select * into r from game.wb_ruang where id = v_rid;
    if r.laga is not null then select * into l from game.war_laga where id = r.laga; end if;
  end if;
  select * into s from game.wb_stat where player_id = p_pid;
  select * into q from game.wb_antre where player_id = p_pid;
  select gold into v_gold from game.players where player_id = p_pid;
  if not (game.wb_on() and game.valodoom_umum()) then v_alasan := 'tutup';
  elsif game.maint_active() then v_alasan := 'pemeliharaan';
  elsif s.larang_sampai > now() then v_alasan := 'larang';
  elsif not game.wb_di_valodoom(p_pid) then v_alasan := 'berlabuh';
  elsif v_gold < v_fee then v_alasan := 'gold';
  end if;
  return jsonb_build_object(
    'on', game.wb_on(), 'gm', v_gm, 'boleh', v_alasan = '', 'alasan', v_alasan,
    'ongkos', v_fee, 'keping', game.cfg_num('WbKeping', 150)::int,
    'kepingSisa', greatest(0, game.cfg_num('WbKepingHarian', 5)::int - case when s.hari = v_hari then s.keping_hari else 0 end),
    'rating', coalesce(s.rating, 1000), 'main', coalesce(s.main, 0), 'menang', coalesce(s.menang, 0),
    'larangSampai', case when s.larang_sampai > now() then game.wb_ms(s.larang_sampai) end,
    'antre', case when q.player_id is null then null else jsonb_build_object('sejak', game.wb_ms(q.masuk_at)) end,
    'nAntre', (select count(*) from game.wb_antre where lihat_at > now() - interval '20 seconds'),
    'ruang', case when v_rid is null or r.status <> 'pilih' then null else jsonb_build_object(
      'id', r.id, 'uji', r.uji, 'sampai', game.wb_ms(r.pilih_sampai),
      'stat', (select jsonb_object_agg(x, game.wb_cfg(null, x) - 'wb') from unnest(array['penggempur', 'pemburu', 'benteng', 'rawat']) x),
      'anggota', (select jsonb_agg(jsonb_build_object('nama', a.nama, 'tim', a.tim, 'peran', a.peran, 'bot', a.bot, 'kunci', a.kunci or a.bot,
        'me', coalesce(a.player_id = p_pid, false)) order by a.slot) from game.wb_anggota a where a.ruang = r.id)) end,
    'laga', case when l.id is null or l.status not in ('lobi', 'jalan') then null else jsonb_build_object(
      'id', l.id, 'uji', r.uji, 'mulaiMs', game.wb_ms(l.mulai_at), 'durasi', l.durasi,
      'peserta', (select jsonb_agg(jsonb_build_object('nama', a.nama, 'tim', a.tim, 'peran', a.peran, 'bot', a.bot,
        'me', coalesce(a.player_id = p_pid, false)) order by a.slot) from game.wb_anggota a where a.ruang = r.id)) end,
    'sekarang', game.wb_ms(now()))
    -- skill kitab yang dibawa: kunci ini HANYA ada untuk pemiliknya (pemain lain tidak menerima apa pun)
    || case when v_kit is null then '{}'::jsonb else jsonb_build_object('kitab', v_kit) end;
end $$;

do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'game' and p.proname like 'wb\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end $$;
