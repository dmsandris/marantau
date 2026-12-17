# Panel Ops: tab Ekonomi & Audit tidak lagi "Gagal memuat"

- **Kesehatan stok barang** (`permission denied for function spot_city_jd`): migrasi `0180-ops-izin-spot-city.sql` memberi role baca-saja `mt_ops_ro` hak menjalankan fungsi yang ditutup oleh 0163.
- **Hak Lot 14 hari** (`could not determine data type of parameter $1`): query di `ops/audit.js` kini menyebut `$1`.
- Tes `0180-ops-baca-saja` menjalankan semua query Ekonomi & Audit sebagai `mt_ops_ro`.
- Setelah merge: migrasi terkirim otomatis; kode panel perlu **Actions > VPS deploy > Run workflow**.
