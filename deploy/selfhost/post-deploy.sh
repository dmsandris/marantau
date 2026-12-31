#!/bin/sh
# Dijalankan di VM setelah `docker compose up`. Aman diulang.
# 1) setelan role Marantau  2) sandi role hanya-baca  3) uji asap lewat Envoy.
set -eu
cd "$(dirname "$0")"
set -a; . ./.env; set +a

psql_admin() { docker exec -i supabase-db psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -q "$@"; }

echo "--- Setelan role"
psql_admin < volumes/db/marantau.sql
printf "alter role mt_ops_ro password '%s';\n" "$MT_OPS_RO_PASSWORD" | psql_admin
[ -n "${MT_OPS_SANKSI_PASSWORD:-}" ] && printf "alter role mt_ops_sanksi password '%s';\n" "$MT_OPS_SANKSI_PASSWORD" | psql_admin
# Server Gelanggang: sandi peran mt_war + rahasia tiket sebagai setelan database (app.war_tiket_secret; dibaca game.war_rahasia()).
# Setelan database hanya terbaca koneksi BARU, jadi PostgREST dimulai ulang sekali bila nilainya berubah (aman diulang).
[ -n "${MT_WAR_PASSWORD:-}" ] && printf "alter role mt_war password '%s';\n" "$MT_WAR_PASSWORD" | psql_admin
if [ -n "${WAR_TIKET_SECRET:-}" ]; then
  ada=$(psql_admin -At -c "select coalesce(current_setting('app.war_tiket_secret', true), '')")
  if [ "$ada" != "$WAR_TIKET_SECRET" ]; then
    printf "alter database postgres set app.war_tiket_secret = '%s';\n" "$WAR_TIKET_SECRET" | psql_admin
    docker restart supabase-rest >/dev/null && echo "Rahasia tiket Gelanggang dipasang; PostgREST dimulai ulang."
  fi
fi
# Penghitung nilai BroomBack Island: sandi peran mt_pm.
[ -n "${MT_PM_PASSWORD:-}" ] && printf "alter role mt_pm password '%s';\n" "$MT_PM_PASSWORD" | psql_admin
# Server Mahjong: pola yang sama (mt_mj + app.mj_tiket_secret, dibaca game.ks_mj_tiket()).
[ -n "${MT_MJ_PASSWORD:-}" ] && printf "alter role mt_mj password '%s';\n" "$MT_MJ_PASSWORD" | psql_admin
if [ -n "${MJ_TIKET_SECRET:-}" ]; then
  ada=$(psql_admin -At -c "select coalesce(current_setting('app.mj_tiket_secret', true), '')")
  if [ "$ada" != "$MJ_TIKET_SECRET" ]; then
    printf "alter database postgres set app.mj_tiket_secret = '%s';\n" "$MJ_TIKET_SECRET" | psql_admin
    docker restart supabase-rest >/dev/null && echo "Rahasia tiket Mahjong dipasang; PostgREST dimulai ulang."
  fi
fi
psql_admin -At -c "select 'Postgres ' || current_setting('server_version') || ' | shared_buffers ' || current_setting('shared_buffers') || ' | max_connections ' || current_setting('max_connections')"
psql_admin -At -c "select 'timeout authenticated: ' || coalesce((select array_to_string(setconfig, ',') from pg_db_role_setting s join pg_roles r on r.oid = s.setrole where r.rolname = 'authenticated'), '-')"

echo "--- Uji asap (jaringan internal Docker)"
curl_in() { docker run --rm --network marantau_default curlimages/curl:8.11.1 -s -o /dev/null -w '%{http_code}' "$@"; }
a=$(curl_in -H "apikey: $ANON_KEY" http://api-gw:8000/auth/v1/health)
r=$(curl_in -H "apikey: $ANON_KEY" -H "Authorization: Bearer $ANON_KEY" -X POST -H 'Content-Type: application/json' -d '{}' http://api-gw:8000/rest/v1/rpc/api_ping)
echo "auth/v1/health        : $a (harus 200)"
echo "rest/v1/rpc/api_ping  : $r (404 wajar sebelum data dipindah di Fase 2)"
[ "$a" = 200 ] || { echo "Auth tidak sehat"; exit 1; }

echo "--- ANON_KEY (publik, untuk config.js versi uji Fase 2)"
echo "$ANON_KEY"
