-- 0206-laga-kapal-sendiri.sql: Laga Bebas memakai kapal masing-masing (tanpa Peran). Idempoten, dijalankan ulang tiap deploy.
--   Menggantikan (0202/0205): game.wb_cfg, game.wb_mulai, game.wb_view, game.wb_cocok, game.wb_hasil. Fungsi baru: game.wb_kekuatan.
--   api_laga 'peran' tetap dipakai sebagai tombol "Siap!" (argumen ke-2 = siap); nilai Peran diabaikan.

create or replace function game.wb_cfg(p_pid uuid, p_peran text) returns jsonb
language plpgsql stable as $$
declare
  b jsonb; sk jsonb := null;
begin
  -- kapal asli kapten (sama dengan laga Jhonpeace): lambung, meriam, laju, rupa, nama kapal. Bot laga uji (null): kapal dasar.
  if p_pid is not null then
    b := game.jd_war_cfg(p_pid) - 'sk';
    sk := game.wb_sk(p_pid);
  else
    b := jsonb_build_object('hp', game.cfg_num('JdHpDasar', 3000), 'dmg', game.cfg_num('RmDmgKu', 88),
      'vmax', game.cfg_num('JdVmaxDasar', 55), 'turn', game.cfg_num('WarBelok', 0.9), 'reload', game.cfg_num('JdReload', 2.6));
  end if;
  return b || jsonb_build_object(
      'ammo', game.cfg_num('WbAmmo', 600), 'jk', 1, 'peran', '',
      'wb', jsonb_build_object('sembuh', game.cfg_num('WbSembuh', 600),
        'kabutDps', game.cfg_num('WbKabutDps', 0.03), 'tabrak', game.cfg_num('WbTabrak', 40), 'putusDetik', game.cfg_num('WbPutusDetik', 60),
        'skOn', game.cfg_num('WbSkillOn', 1), 'skCdKali', game.cfg_num('WbSkillCdKali', 2), 'skBuka', game.cfg_num('WbSkillBuka', 8),
        'skV1Kali', game.cfg_num('WbV1Kali', 2.5), 'skV1Kena', game.cfg_num('WbV1Kena', 85), 'skV1N', game.cfg_num('WbV1N', 3),
        'skV1Jarak', game.cfg_num('WbV1Jarak', 420), 'skV2Detik', game.cfg_num('WbV2Detik', 4),
        'skV3Kali', game.cfg_num('WbV3Kali', 10), 'skV3Jarak', game.cfg_num('WbV3Jarak', 560)))
    || case when sk is null then '{}'::jsonb else jsonb_build_object('sk', sk) end;
end $$;

-- kekuatan kapal untuk menyeimbangkan tim: lambung x meriam
create or replace function game.wb_kekuatan(p_pid uuid) returns numeric
language plpgsql stable as $$
declare j jsonb;
begin
  j := game.jd_cfg_kapal(p_pid);
  return coalesce((j ->> 'hp')::numeric, 3000) * coalesce((j ->> 'dmg')::numeric, 88);
end $$;

create or replace function game.wb_mulai(p_ruang bigint) returns bigint
language plpgsql as $$
declare r game.wb_ruang; v_laga bigint; a game.wb_anggota; v_cfg jsonb; v_rata jsonb;
begin
  select * into r from game.wb_ruang where id = p_ruang for update;
  if not found or r.status <> 'pilih' then return r.laga; end if;
  insert into game.war_laga(mode, status, mulai_at, seed, durasi)
  values ('bebas', 'lobi', now() + make_interval(secs => game.cfg_num('WbHitungMundur', 8)),
    floor(random() * 2147483646)::int + 1, greatest(60, least(r.durasi, 1800)))
  returning id into v_laga;
  -- laga uji: bot memakai rata-rata kapal kapten di ruang itu, supaya ujiannya seimbang
  select jsonb_build_object('hp', round(avg((c ->> 'hp')::numeric)), 'dmg', round(avg((c ->> 'dmg')::numeric)), 'vmax', round(avg((c ->> 'vmax')::numeric), 1))
    into v_rata from (select game.wb_cfg(player_id, '') c from game.wb_anggota where ruang = p_ruang and not bot and player_id is not null) x;
  for a in select * from game.wb_anggota where ruang = p_ruang order by slot loop
    v_cfg := game.wb_cfg(a.player_id, '');
    if a.bot and v_rata ->> 'hp' is not null then v_cfg := v_cfg || v_rata; end if;
    if r.uji and a.bot and game.cfg_num('WbSkillOn', 1) = 1 and a.slot in (2, 6, 7, 8) then
      v_cfg := v_cfg || jsonb_build_object('sk', jsonb_build_array(jsonb_build_object('i', 1,
        'v', case a.slot when 6 then 'v1' when 8 then 'v3' else 'v2' end, 'cd', case a.slot when 6 then 15 when 8 then 0 else 24 end)));
      if a.slot = 7 then v_cfg := v_cfg || jsonb_build_object('sk', jsonb_build_array(jsonb_build_object('i', 1, 'v', 'v1', 'cd', 18))); end if;
    end if;
    insert into game.war_peserta(laga, slot, player_id, nama, tim, bot, peran, cfg)
    values (v_laga, a.slot, a.player_id, a.nama, a.tim, a.bot, '', v_cfg);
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
      'anggota', (select jsonb_agg(jsonb_build_object('nama', a.nama, 'tim', a.tim, 'bot', a.bot, 'kunci', a.kunci or a.bot,
        'me', coalesce(a.player_id = p_pid, false), 'kapal', k.c ->> 'kapal', 'hp', k.c -> 'hp', 'dmg', k.c -> 'dmg', 'vmax', k.c -> 'vmax') order by a.slot)
        from game.wb_anggota a
        left join lateral (select game.wb_cfg(a.player_id, '') as c where not a.bot and a.player_id is not null) k on true
        where a.ruang = r.id)) end,
    'laga', case when l.id is null or l.status not in ('lobi', 'jalan') then null else jsonb_build_object(
      'id', l.id, 'uji', r.uji, 'mulaiMs', game.wb_ms(l.mulai_at), 'durasi', l.durasi,
      'peserta', (select jsonb_agg(jsonb_build_object('nama', a.nama, 'tim', a.tim, 'bot', a.bot,
        'me', coalesce(a.player_id = p_pid, false)) order by a.slot) from game.wb_anggota a where a.ruang = r.id)) end,
    'sekarang', game.wb_ms(now()))
    -- skill kitab yang dibawa: kunci ini HANYA ada untuk pemiliknya (pemain lain tidak menerima apa pun)
    || case when v_kit is null then '{}'::jsonb else jsonb_build_object('kitab', v_kit) end;
end $$;

create or replace function game.wb_cocok() returns bigint
language plpgsql as $$
declare
  v_fee bigint := greatest(0, game.cfg_num('WbOngkos', 15000))::bigint; v_ids uuid[]; v_ruang bigint; c record;
  v_t int[] := array[0, 0]; v_r numeric[] := array[0, 0]; v_tim int; v_slot int := 0;
begin
  delete from game.wb_antre a where a.lihat_at < now() - interval '20 seconds';
  if not game.wb_on() or not game.valodoom_umum() or game.maint_active() then return null; end if;
  -- yang sudah tidak memenuhi syarat keluar dari antrean
  delete from game.wb_antre a where game.wb_ruangku(a.player_id) is not null or game.war_aktif(a.player_id) is not null
    or not game.wb_di_valodoom(a.player_id) or (select gold from game.players p where p.player_id = a.player_id) < v_fee;
  if (select count(*) from game.war_laga where status in ('lobi', 'jalan')) + (select count(*) from game.wb_ruang where status = 'pilih')
     >= game.cfg_num('WarLagaBersamaan', 4) then return null; end if;
  select coalesce(array_agg(player_id order by masuk_at, player_id), '{}') into v_ids from (
    select player_id, masuk_at from game.wb_antre order by masuk_at, player_id limit 10) q;
  if coalesce(array_length(v_ids, 1), 0) < 10 then return null; end if;

  insert into game.wb_ruang(durasi, pilih_sampai)
  values (game.cfg_num('WbDurasi', 900)::int, now() + make_interval(secs => game.cfg_num('WbPilihDetik', 30)))
  returning id into v_ruang;
  -- tim diseimbangkan menurut kekuatan kapal (lambung x meriam): yang terkuat dibagi dulu ke tim yang lebih lemah
  for c in select u.pid, game.wb_kekuatan(u.pid) as kuat, a.lihat_at from unnest(v_ids) u(pid)
           join game.wb_antre a on a.player_id = u.pid
           order by 2 desc, a.masuk_at loop
    v_tim := case when v_t[1] >= 5 then 1 when v_t[2] >= 5 then 0 when v_r[1] <= v_r[2] then 0 else 1 end;
    v_t[v_tim + 1] := v_t[v_tim + 1] + 1; v_r[v_tim + 1] := v_r[v_tim + 1] + c.kuat; v_slot := v_slot + 1;
    update game.players set gold = gold - v_fee where player_id = c.pid and gold >= v_fee;
    if not found then raise exception 'wb: gold % tidak cukup', c.pid; end if;    -- batalkan seluruh pembentukan, coba lagi nanti
    if v_fee > 0 then perform game.log(c.pid, 'Ongkos Laga Bebas ' || v_fee || ' gold.'); end if;
    insert into game.wb_anggota(ruang, slot, player_id, nama, tim, bayar, lihat_at)
    values (v_ruang, v_slot, c.pid, game.wb_nama(c.pid), v_tim, v_fee, c.lihat_at);
  end loop;
  delete from game.wb_antre where player_id = any(v_ids);
  delete from game.war_antre where player_id = any(v_ids);
  return v_ruang;
end $$;

create or replace function game.wb_hasil(p_pid uuid, p_laga bigint) returns jsonb
language plpgsql stable as $$
declare r game.wb_ruang; l game.war_laga; me game.wb_anggota; v_menang int; v_baris jsonb; v_h jsonb;
begin
  select * into r from game.wb_ruang where laga = p_laga;
  if not found then raise exception 'Laga itu tidak ditemukan.'; end if;
  select * into me from game.wb_anggota where ruang = r.id and player_id = p_pid;
  if not found then raise exception 'Kamu tidak ikut laga itu.'; end if;
  select * into l from game.war_laga where id = p_laga;
  if l.status in ('lobi', 'jalan') then return jsonb_build_object('siap', false); end if;
  if l.status <> 'selesai' then
    return jsonb_build_object('siap', true, 'batal', true, 'kembali', case when me.kembali then me.bayar else 0 end);
  end if;
  v_menang := coalesce((l.hasil ->> 'timMenang')::int, -1);
  select jsonb_agg(x.o order by x.tim, x.skor desc) into v_baris from (
    select p.tim, p.dmg + 400 * p.tenggelamkan + 250 * coalesce((e ->> 'bantu')::int, 0) + 0.5 * coalesce((e ->> 'sembuh')::bigint, 0)
        + case when p.tim = v_menang then 500 else 0 end as skor,
      jsonb_build_object('slot', p.slot, 'nama', p.nama, 'tim', p.tim, 'peran', p.peran, 'bot', p.bot, 'me', p.slot = me.slot,
        'dmg', p.dmg, 'ditahan', p.ditahan, 'tenggelamkan', p.tenggelamkan, 'bantu', coalesce((e ->> 'bantu')::int, 0),
        'sembuh', coalesce((e ->> 'sembuh')::bigint, 0), 'selamat', coalesce(p.selamat, false), 'tenggelamMs', p.tenggelam_ms,
        'skor', round(p.dmg + 400 * p.tenggelamkan + 250 * coalesce((e ->> 'bantu')::int, 0) + 0.5 * coalesce((e ->> 'sembuh')::bigint, 0)
          + case when p.tim = v_menang then 500 else 0 end)) as o
    from game.war_peserta p
    left join lateral (select y as e from jsonb_array_elements(coalesce(l.hasil -> 'peserta', '[]'::jsonb)) y where (y ->> 'slot')::int = p.slot limit 1) h on true
    where p.laga = p_laga) x;
  -- penghargaan: nama pemilik angka terbesar (angka 0 = tidak diberikan)
  select jsonb_agg(jsonb_build_object('kunci', g.kunci, 'nama', t.nama, 'angka', t.n, 'me', t.me) order by g.urut) into v_h
  from (values (1, 'mvp', 'skor', ''), (2, 'dmg', 'dmg', ''), (3, 'tenggelamkan', 'tenggelamkan', ''), (4, 'bantu', 'bantu', ''),
    (5, 'benteng', 'ditahan', '')) g(urut, kunci, kolom, peran)
  join lateral (
    select o ->> 'nama' as nama, (o ->> g.kolom)::numeric as n, (o ->> 'me')::boolean as me
    from jsonb_array_elements(v_baris) o
    where (g.peran = '' or o ->> 'peran' = g.peran) and (o ->> g.kolom)::numeric > 0
    order by (o ->> g.kolom)::numeric desc, (o ->> 'slot')::int limit 1) t on true;
  return jsonb_build_object('siap', true, 'batal', false, 'uji', r.uji, 'timMenang', v_menang, 'sebab', l.hasil ->> 'sebab',
    'durasiMs', (l.hasil ->> 'durasiMs')::bigint, 'timSaya', me.tim, 'peserta', coalesce(v_baris, '[]'::jsonb),
    'penghargaan', coalesce(v_h, '[]'::jsonb), 'keping', me.keping, 'kembali', case when me.kembali then me.bayar else 0 end,
    'ongkos', me.bayar, 'ratingLama', me.rating_lama, 'ratingBaru', me.rating_baru);
end $$;

do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'game' and p.proname like 'wb\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end $$;
