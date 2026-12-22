# PATCH-NOTES Rekap Pelayaran 2026 · PR 5: tab Rekap di Panel Ops

Hanya Panel Ops (tanpa migrasi, tanpa perubahan game). Hanya baca: tab ini tidak bisa membekukan, mengubah, atau menghapus data rekap.

## Isi
- **Tab "Rekap"** (menu Game, sesudah Kedai Rantau):
  - Papan status: kapten beku / total pemain, yang belum dibekukan (sisa), Hall of Fame sudah disusun atau belum, jumlah pemain yang sudah melihat dan yang sampai halaman terakhir, gerbang `RekapOpen`.
  - Ekspor: **Semua kapten (CSV)**, **Hall of Fame (CSV)**, **Arsip lengkap (JSON)**.
  - Tabel Hall of Fame (nama yang ada di `RekapSembunyi` tetap terlihat di sini, hanya disembunyikan dari papan pemain), tabel kapten dengan kolom saring, dan tabel setelan `Rekap*` dari `game.config`.
- **Nama berkas** memakai tanda hubung (bukan garis bawah): `rekap-pelayaran-2026-semua-kapten.csv`, `rekap-pelayaran-2026-hall-of-fame.csv`, `rekap-pelayaran-2026-arsip-lengkap.json`.
- **Keamanan ekspor:**
  - Setiap unduhan dicatat di Audit (`rekap ekspor <jenis> <berkas> <n> baris`).
  - Sel CSV yang diawali `=`, `+`, `-`, `@` atau tab diberi `'` di depannya (nama kapten diisi pemain, jangan sampai jadi rumus di Excel/Sheets). Angka negatif tetap angka.
  - CSV memakai UTF-8 dengan BOM dan CRLF.
  - Ekspor selalu diambil segar (tanpa cache) dan gagal utuh bila satu query gagal; berkas tidak pernah terpotong diam-diam. Galat tampil sebagai pesan, bukan berkas rusak.
- Semua query lewat role `mt_ops_ro` (izin `select` pada `rekap_snapshot` dan `rekap_global` sudah ada di migrasi 0202).

## Berkas
- `deploy/selfhost/ops/rekap.js` (query + bagian murni CSV/nama berkas/ekspor), `server.js` (rute `GET /api/rekap`, `GET /api/rekap/ekspor`, berkas statis), `public/rekap.js`, `public/index.html`, `public/app.js` (tab).
- **`deploy/selfhost/ops/Dockerfile`: `rekap.js` ditambahkan ke daftar `COPY`.** Tanpa ini image panel gagal start (`Cannot find module './rekap'`). Tes menjaga agar setiap modul yang di-`require` server ada di `COPY`.

## Tes
- `test/0205-ops-rekap.test.js` (3/3): CSV (kutip, BOM, CRLF, netralisasi rumus, angka negatif), nama berkas (tanpa garis bawah, tahun dan jenis tidak bisa menyelipkan karakter), ekspor, pemasangan berkas (Dockerfile, rute statis, tab, tidak ada rute tulis), dan seluruh query dijalankan sebagai `mt_ops_ro` terhadap data hasil pembekuan sungguhan oleh GM (`api_gmRekap`), sebelum dan sesudah pembekuan.
- Tiga mutasi tertangkap: `rekap.js` dihapus dari Dockerfile, penetral rumus dilepas, izin 0202 tidak dijalankan (query gagal izin).
- Tampilan tab dirender di Chrome dengan API tiruan (papan, ekspor, Hall of Fame). Belum diuji terhadap server asli.

## Pasang di server
Panel Ops berubah, jadi perlu **Run workflow `vps-deploy.yml`** (manual). Migrasi tidak ada.
Sesudah itu: buka `ops.marantau.web.id` lalu tab **Rekap**. Sebelum pembekuan: semua angka 0, tabel kosong (normal). Pembekuan dilakukan GM dari panel GM di game pada 31 Des sesudah 00:00 WIB.
