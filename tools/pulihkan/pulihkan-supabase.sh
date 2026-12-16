#!/usr/bin/env bash
# Pulihkan isi backup VM Biznet ke Supabase cloud. Dipakai workflow "Pulihkan ke Supabase".
# Dijalankan dari runner, di root repo. Butuh:
#   DB   connection string Supabase (secret SUPABASE_DB_URL)
#   ISI  folder hasil bongkar backup: db.dump, counts.tsv, manifest.txt
#   MAINT=1 (baku) nyalakan mode pemeliharaan di akhir, supaya hanya GM yang bisa masuk sampai dites.
#
# Beda dengan sync-cloud-to-vps.sh: schema auth di Supabase dikelola Supabase sendiri, jadi schema TIDAK dihapus.
# Yang dilakukan: migrasi main -> kosongkan tabel game + 4 tabel akun -> muat DATA saja dari backup
#   (dalam satu transaksi: gagal = isi lama tetap) -> cocokkan jumlah baris tepat -> migrasi lagi
#   -> hapus PindahKe -> mode pemeliharaan -> analyze.
# Tidak mencetak data apa pun (repo publik) - hanya nama tabel & jumlah baris.
set -euo pipefail
: "${DB:?}" "${ISI:?}"
MAINT="${MAINT:-1}"
cd "$(dirname "$0")/../.."
P()  { psql "$DB" -X -q -v ON_ERROR_STOP=1 "$@"; }
PA() { P -At "$@"; }

# Repo publik: log Actions terbuka. DETAIL ("Failing row contains ...", "Key (...)=(...)") dan kutipan baris di CONTEXT
# bisa memuat isi data pemain, jadi hanya baris ERROR/FATAL dan nama tabel+nomor baris yang dicetak.
galat() {
  grep -E "^(ERROR|FATAL|psql:.*(ERROR|FATAL))" "$1" | head -6 | cut -c1-300 | while IFS= read -r l; do echo "::error::$l"; done || true
  grep -E "CONTEXT" "$1" | sed -E 's/: ".*$//' | head -3 | cut -c1-200 | while IFS= read -r l; do echo "::error::$l"; done || true
}

migrasi() {
  local args="" f ok=0 try
  for f in $(ls supabase/migrations/*.sql | sort); do args="$args -f $f"; done
  for try in 1 2 3; do
    # shellcheck disable=SC2086
    if psql "$DB" -X -v ON_ERROR_STOP=1 --single-transaction -q -c "set lock_timeout = '8s'" -c "set statement_timeout = 0" $args > /dev/null 2> "$ISI/migrasi-err.txt"; then ok=1; break; fi
    galat "$ISI/migrasi-err.txt"
    grep -qiE "lock timeout|deadlock|could not obtain lock" "$ISI/migrasi-err.txt" || break
    echo "::warning::Percobaan $try bentrok kunci, ulangi..."; sleep $((try * 10))
  done
  [ "$ok" = 1 ] || { echo "::error::Migrasi ke Supabase gagal (tidak ada yang berubah)."; exit 1; }
  PA -c "select 'Endpoint aktif: ' || count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'api_%'"
}

echo "--- 0. Cek koneksi & isi backup"
PA -c "select 'Supabase: Postgres ' || current_setting('server_version') || ' sebagai ' || current_user"
[ -s "$ISI/db.dump" ] && [ -s "$ISI/counts.tsv" ] || { echo "::error::ISI harus berisi db.dump dan counts.tsv"; exit 1; }
[ -f "$ISI/manifest.txt" ] && grep -E '^(tanggal_wib|dibuat_utc|server|tabel|baris|kebijakan_realtime)=' "$ISI/manifest.txt" | sed 's/^/  backup: /'

echo "--- 1. Migrasi main ke Supabase (schema & fungsi sama dengan Biznet)"
migrasi

echo "--- 2. Siapkan data backup (hanya TABLE DATA + nilai sequence)"
pg_restore -l "$ISI/db.dump" > "$ISI/toc.txt"
awk '
  /^;/ { next }
  { jenis = $4 " " $5; skema = $6; nama = $7 }
  jenis == "TABLE DATA"   && (skema == "game" || skema == "public") { print; next }
  jenis == "TABLE DATA"   && skema == "auth" && nama ~ /^(users|identities|sessions|refresh_tokens)$/ { print; next }
  jenis == "SEQUENCE SET" && (skema == "game" || skema == "public") { print; next }
  jenis == "SEQUENCE SET" && skema == "auth" && nama == "refresh_tokens_id_seq" { print }
' "$ISI/toc.txt" > "$ISI/daftar.txt"
ntbl=$(grep -c ' TABLE DATA game ' "$ISI/daftar.txt" || true)
[ "$ntbl" -gt 0 ] || { echo "::error::Backup tidak berisi data schema game (format tidak dikenali)."; exit 1; }
nauth=$(grep -c ' TABLE DATA auth ' "$ISI/daftar.txt" || true)
echo "  tabel game: $ntbl, tabel akun: $nauth"
pg_restore -a -L "$ISI/daftar.txt" --no-owner --no-privileges -f "$ISI/data.sql" "$ISI/db.dump"

echo "--- 3. Cek kolom: backup vs Supabase (supaya gagal SEBELUM ada yang dikosongkan)"
PA -F'|' -c "select table_schema || '.' || table_name, column_name from information_schema.columns where table_schema in ('game','public','auth')" > "$ISI/kolom-target.txt"
grep -E '^COPY ' "$ISI/data.sql" | sed -E 's/^COPY ([^ ]+) \((.*)\) FROM stdin;.*$/\1|\2/' | tr -d '"' > "$ISI/kolom-backup.txt"
awk -F'|' '
  NR == FNR { ada[$1 "|" $2] = 1; tbl[$1] = 1; next }
  { n = split($2, k, /, */)
    if (!($1 in tbl)) { print "::error::Tabel tidak ada di Supabase: " $1; bad++; next }
    for (i = 1; i <= n; i++) if (!(($1 "|" k[i]) in ada)) { print "::error::Kolom tidak ada di Supabase: " $1 "." k[i]; bad++ } }
  END { exit (bad > 0 ? 1 : 0) }' "$ISI/kolom-target.txt" "$ISI/kolom-backup.txt" \
  || { echo "::error::Skema backup tidak cocok dengan Supabase. Belum ada yang dikosongkan."; exit 1; }
echo "  kolom cocok ($(wc -l < "$ISI/kolom-backup.txt") tabel)"

echo "--- 4. Kosongkan & muat data (satu transaksi - gagal = isi lama utuh)"
{
  echo "set lock_timeout = '30s'; set statement_timeout = 0; set idle_in_transaction_session_timeout = 0;"
  echo "set session_replication_role = replica;"
  cat <<'SQL'
do $$ declare r record; begin
  for r in select format('%I.%I', n.nspname, c.relname) as t
           from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where c.relkind in ('r', 'p') and not c.relispartition and n.nspname in ('game', 'public') loop
    execute 'truncate table ' || r.t || ' cascade';
  end loop;
end $$;
truncate table auth.users, auth.identities, auth.sessions, auth.refresh_tokens cascade;
SQL
  cat "$ISI/data.sql"
} | psql "$DB" -X -q --single-transaction -v ON_ERROR_STOP=1 > /dev/null 2> "$ISI/muat-err.txt" || {
  galat "$ISI/muat-err.txt"
  echo "::error::Muat data gagal. Transaksi dibatalkan: isi Supabase tidak berubah."; exit 1
}
echo "  data dimuat"

echo "--- 5. Cocokkan jumlah baris TEPAT (backup count(*) vs Supabase count(*))"
PA -F $'\t' > "$ISI/supabase-counts.tsv" <<'SQL'
select n.nspname || '.' || c.relname,
       (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I', n.nspname, c.relname), false, true, '')))[1]::text::bigint
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where c.relkind in ('r', 'p') and not c.relispartition
  and (n.nspname in ('game', 'public') or (n.nspname = 'auth' and c.relname in ('users', 'identities', 'refresh_tokens', 'sessions')))
order by 1
SQL
awk -F'\t' '
  NR == FNR { sb[$1] = $2; next }
  { t++; src += $2
    if (!($1 in sb)) { print "::error::Tabel hilang di Supabase: " $1; bad++; next }
    dst += sb[$1]
    if (sb[$1] != $2) { print "::error::" $1 ": Supabase " sb[$1] " baris, backup " $2; bad++ } }
  END { printf "::notice::Cocok: %d tabel, baris backup %d / Supabase %d, bermasalah %d\n", t, src, dst, bad
        exit (bad > 0 ? 1 : 0) }' "$ISI/supabase-counts.tsv" "$ISI/counts.tsv" \
  || { echo "::error::Jumlah baris tidak cocok. JANGAN lanjut Deploy web; kabari Claude."; exit 1; }

echo "--- 6. Migrasi lagi (kunci config baru bila ada; aman diulang)"
migrasi

echo "--- 7. PindahKe, mode pemeliharaan"
hapus=$(PA -c "with d as (delete from game.config where key = 'PindahKe' returning 1) select count(*) from d")
echo "  PindahKe dihapus: $hapus baris (0 = memang tidak ada)"
if [ "$MAINT" = 1 ]; then
  P -c "insert into game.config (key, value) values ('MaintenanceMode', 'on'), ('MaintenanceMessage', 'Pelabuhan sedang disiapkan. Buka sebentar lagi.'), ('MaintenanceStartAt', '0'), ('MaintenanceEndAt', '0')
        on conflict (key) do update set value = excluded.value"
  echo "  mode pemeliharaan ON (hanya GM yang bisa masuk)"
else
  echo "  mode pemeliharaan tidak diubah: MaintenanceMode = $(PA -c "select coalesce((select value from game.config where key = 'MaintenanceMode'), '-')")"
fi

echo "--- 8. ANALYZE + muat ulang PostgREST"
P -c "analyze"
P -c "notify pgrst, 'reload schema'" -c "notify pgrst, 'reload config'"

echo "--- 9. Ringkasan"
pol=$(PA -c "select count(*) from pg_policies where schemaname = 'realtime' and tablename = 'messages'" 2>/dev/null || echo 0)
polb=$(sed -n 's/^kebijakan_realtime=//p' "$ISI/manifest.txt" 2>/dev/null | head -1)
echo "  kebijakan Realtime: Supabase $pol, backup ${polb:--}"
if [ -n "${polb:-}" ] && [ "$pol" -lt "$polb" ]; then echo "::warning::Kebijakan Realtime di Supabase ($pol) lebih sedikit dari backup ($polb): chat/duel realtime bisa gagal. Kabari Claude."; fi
awk -F'\t' '$1 ~ /^auth\.(users|refresh_tokens)$|^game\.(players|ships|inventory|player_quests)$/ { printf "  %-26s %s\n", $1, $2 }' "$ISI/supabase-counts.tsv"
echo "::notice::Pemulihan selesai. Berikutnya: DB_TARGET diganti, Deploy web, GM uji, lalu Pemeliharaan OFF."
