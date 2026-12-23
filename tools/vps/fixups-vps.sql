-- Dijalankan sebagai supabase_admin SETELAH migrasi di VM (tools/vps/migrate-vps.sh). Aman diulang.
-- Di cloud, role postgres boleh melakukan dua hal di bawah; di self-host belum tentu
-- (migrasi menangkap errornya sebagai WARNING). Di sini dipastikan dengan superuser.

-- 1) Gerbang pemeliharaan PostgREST (0036)
do $$
begin
  if to_regprocedure('public.mt_pre_request()') is not null then
    alter role authenticator set pgrst.db_pre_request = 'public.mt_pre_request';
  end if;
end $$;

-- 2) Kebijakan Realtime (0023b, 0026, 0030, 0109, 0139) - hanya bila fungsinya ada
do $$
begin
  if to_regclass('realtime.messages') is null then return; end if;
  if to_regprocedure('public.mt_rt_can_read(text)') is not null then
    drop policy if exists "marantau baca siaran" on realtime.messages;
    create policy "marantau baca siaran" on realtime.messages for select to authenticated
      using (realtime.messages.extension = 'broadcast' and public.mt_rt_can_read(realtime.topic()));
  end if;
  if to_regprocedure('public.mt_rt_duel_ok(text)') is not null then
    drop policy if exists "marantau kirim duel" on realtime.messages;
    create policy "marantau kirim duel" on realtime.messages for insert to authenticated
      with check (realtime.messages.extension = 'broadcast' and public.mt_rt_duel_ok(realtime.topic()));
  end if;
  if to_regprocedure('public.mt_rt_pacu_ok(text)') is not null then
    drop policy if exists "marantau kirim pacu" on realtime.messages;
    create policy "marantau kirim pacu" on realtime.messages for insert to authenticated
      with check (realtime.messages.extension = 'broadcast' and public.mt_rt_pacu_ok(realtime.topic()));
  end if;
  if to_regprocedure('public.mt_rt_rm_ok(text)') is not null then
    drop policy if exists "marantau kirim rm" on realtime.messages;
    create policy "marantau kirim rm" on realtime.messages for insert to authenticated
      with check (realtime.messages.extension = 'broadcast' and public.mt_rt_rm_ok(realtime.topic()));
  end if;
  if to_regprocedure('public.mt_rt_raid_ok(text)') is not null then
    drop policy if exists "marantau kirim serbuan" on realtime.messages;
    create policy "marantau kirim serbuan" on realtime.messages for insert to authenticated
      with check (realtime.messages.extension = 'broadcast' and public.mt_rt_raid_ok(realtime.topic()));
  end if;
end $$;

-- 3) Role hanya-baca connector/Panel Ops ikut membaca tabel game yang baru dibuat
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'mt_ops_ro') and to_regnamespace('game') is not null then
    grant usage on schema game to mt_ops_ro;
    grant select on all tables in schema game to mt_ops_ro;
  end if;
end $$;

select pg_notify('pgrst', 'reload config');
select pg_notify('pgrst', 'reload schema');

select 'Kebijakan Realtime: ' || count(*) from pg_policies where schemaname = 'realtime' and tablename = 'messages';
select 'pre-request: ' || coalesce((select array_to_string(setconfig, ',') from pg_db_role_setting s
  join pg_roles r on r.oid = s.setrole where r.rolname = 'authenticator'), '-');

-- 0132 Sanksi Kapten: role mt_ops_sanksi hanya boleh memanggil game.ops_sanksi
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'mt_ops_sanksi') and to_regprocedure('game.ops_sanksi(jsonb)') is not null then
    grant usage on schema game to mt_ops_sanksi;
    grant execute on function game.ops_sanksi(jsonb) to mt_ops_sanksi;
  end if;
end $$;

-- 0166 Server Gelanggang: role mt_war hanya boleh memanggil empat fungsi game.war_* (pola 0132)
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'mt_war') and to_regprocedure('game.war_heartbeat(text,bigint[])') is not null then
    grant usage on schema game to mt_war;
    grant execute on function game.war_heartbeat(text,bigint[]), game.war_laga_ambil(bigint), game.war_simpan_hp(bigint,bigint,int), game.war_selesai(bigint,jsonb) to mt_war;
  end if;
end $$;

-- 0207 Server Mahjong: role mt_mj hanya boleh memanggil fungsi meja game.ks_mj_*
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'mt_mj') and to_regprocedure('game.ks_mj_heartbeat(text,bigint[])') is not null then
    grant usage on schema game to mt_mj;
    grant execute on function game.ks_mj_heartbeat(text,bigint[]), game.ks_mj_ambil(bigint,text), game.ks_mj_lepas(bigint,text), game.ks_mj_simpan(bigint,text,int,jsonb), game.ks_mj_tutup(bigint,text,text) to mt_mj;
  end if;
end $$;

-- 0144 Raja Minyak: batas pesan Realtime. Bawaan self-host 100 pesan/dtk untuk SELURUH server
-- (kirim + terima). Tempur 8 kapten menembusnya ("MessagePerSecondRateLimitReached", 8 Des 2026),
-- siaran posisi berhenti dan kapten lain tampak diam. Naikkan; Realtime perlu restart agar terbaca.
do $$
begin
  if to_regclass('_realtime.tenants') is null then return; end if;
  update _realtime.tenants set max_events_per_second = 1000 where max_events_per_second < 1000;
  if found then raise notice 'REALTIME_RESTART'; end if;
  raise notice 'Realtime pesan/dtk: %', (select string_agg(external_id || '=' || max_events_per_second, ', ') from _realtime.tenants);
end $$;
