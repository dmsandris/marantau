-- Marantau: setelan role yang di Supabase cloud sudah bawaan, tapi tidak ikut pg_dump.
-- Hanya jalan sekali saat data Postgres masih kosong (docker-entrypoint-initdb.d).
-- Untuk server yang sudah jalan, workflow vps-deploy menjalankan ulang file ini (aman diulang).

alter role authenticated set statement_timeout = '8s';
alter role anon set statement_timeout = '3s';
alter role authenticator set statement_timeout = '8s';
alter role authenticator set lock_timeout = '8s';

create extension if not exists pg_stat_statements with schema extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists "uuid-ossp" with schema extensions;

-- Role hanya-baca untuk connector Claude marantau-ops (1.6). Sandi diatur oleh vps-deploy.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'mt_ops_ro') then
    create role mt_ops_ro login nosuperuser nocreatedb nocreaterole inherit;
  end if;
end $$;
-- Sengaja TANPA pg_read_all_data: schema auth (hash sandi, token) tidak boleh terbaca.
alter role mt_ops_ro inherit;
grant pg_read_all_stats to mt_ops_ro with inherit true;
grant usage on schema extensions to mt_ops_ro;
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'game') then
    execute 'grant usage on schema game to mt_ops_ro';
    execute 'grant select on all tables in schema game to mt_ops_ro';
  end if;
end $$;
-- Tabel game memakai RLS (tanpa kebijakan untuk role ini) -> tanpa BYPASSRLS semua tabel terbaca 0 baris.
-- Tetap aman: role ini read only, timeout 5 dtk, dan tidak punya akses ke schema auth.
alter role mt_ops_ro bypassrls;
alter role mt_ops_ro set statement_timeout = '5s';
alter role mt_ops_ro set default_transaction_read_only = on;

-- Role tulis sempit untuk Sanksi Kapten (Guardian, migrasi 0132): HANYA boleh memanggil game.ops_sanksi(jsonb).
-- Tanpa akses tabel, tanpa BYPASSRLS. Sandi diatur post-deploy.sh (MT_OPS_SANKSI_PASSWORD).
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'mt_ops_sanksi') then
    create role mt_ops_sanksi login nosuperuser nocreatedb nocreaterole noinherit;
  end if;
end $$;
alter role mt_ops_sanksi set statement_timeout = '8s';
do $$
begin
  if to_regprocedure('game.ops_sanksi(jsonb)') is not null then
    execute 'grant usage on schema game to mt_ops_sanksi';
    execute 'grant execute on function game.ops_sanksi(jsonb) to mt_ops_sanksi';
  end if;
end $$;

-- Server Gelanggang (migrasi 0166): role tulis sempit, HANYA boleh memanggil fungsi game.war_* yang dipakainya.
-- Tanpa akses tabel, tanpa BYPASSRLS. Sandi diatur post-deploy.sh (MT_WAR_PASSWORD).
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'mt_war') then
    create role mt_war login nosuperuser nocreatedb nocreaterole noinherit;
  end if;
end $$;
alter role mt_war set statement_timeout = '5s';
alter role mt_war connection limit 4;
do $$
begin
  if to_regprocedure('game.war_heartbeat(text,bigint[])') is not null then
    execute 'grant usage on schema game to mt_war';
    execute 'grant execute on function game.war_heartbeat(text,bigint[]), game.war_laga_ambil(bigint), game.war_simpan_hp(bigint,bigint,int), game.war_selesai(bigint,jsonb) to mt_war';
  end if;
end $$;

-- Server Mahjong (migrasi 0207): role tulis sempit, HANYA boleh memanggil fungsi game.ks_mj_* yang dipakainya.
-- Tanpa akses tabel, tanpa BYPASSRLS. Sandi diatur post-deploy.sh (MT_MJ_PASSWORD).
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'mt_mj') then
    create role mt_mj login nosuperuser nocreatedb nocreaterole noinherit;
  end if;
end $$;
alter role mt_mj set statement_timeout = '5s';
alter role mt_mj connection limit 4;
do $$
begin
  if to_regprocedure('game.ks_mj_heartbeat(text,bigint[])') is not null then
    execute 'grant usage on schema game to mt_mj';
    execute 'grant execute on function game.ks_mj_heartbeat(text,bigint[]), game.ks_mj_ambil(bigint,text), game.ks_mj_lepas(bigint,text), game.ks_mj_simpan(bigint,text,int,jsonb), game.ks_mj_tutup(bigint,text,text) to mt_mj';
  end if;
end $$;

-- Penghitung nilai BroomBack Island (layanan marantau-pm): hanya game.pm_ambil dan game.pm_nilai (security definer).
-- Tanpa akses tabel, tanpa BYPASSRLS. Sandi diatur post-deploy.sh (MT_PM_PASSWORD).
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'mt_pm') then
    create role mt_pm login nosuperuser nocreatedb nocreaterole noinherit;
  end if;
end $$;
alter role mt_pm set statement_timeout = '8s';
alter role mt_pm connection limit 3;
do $$
begin
  if to_regprocedure('game.pm_ambil(int,int)') is not null then
    execute 'grant usage on schema game to mt_pm';
    execute 'grant execute on function game.pm_ambil(int,int), game.pm_nilai(uuid,jsonb) to mt_pm';
  end if;
end $$;
