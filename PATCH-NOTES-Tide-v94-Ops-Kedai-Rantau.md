# Tide v94 · Panel Ops: tab Kedai Rantau (rupa Seri Tribun + info Kedai)

Bertumpuk di atas PR #142 (Seri Tribun v93). Perlu `vps-deploy` setelah merge.

## Yang baru
- **Tab "Kedai Rantau"** di Panel Ops (menu Game, di bawah Kasino).
  - **Saklar utama**: matikan semua logo & warna kustom Seri Tribun sekaligus (game kembali ke emblem orisinal + warna bawaan).
  - **Per layar (5 klub)**: saklar aktif, **color picker** warna atas & bawah, **upload PNG** logo (maks 300 KB, sisi terpanjang 1024 px, divalidasi tanda tangan PNG), **ukuran logo** 30–160 %, geser X/Y, tombol "Warna & ukuran bawaan", "Hapus logo", pratinjau kasar.
  - **Informasi Kedai** (hanya baca, cache 20 dtk): item aktif/nonaktif/hadiah, kepemilikan, Keping beredar, Keping keluar lewat Kedai (24 jam/7 hari/30 hari), per hari 14 hari, kepemilikan & yang sedang dipasang per layar Tribun, rak per slot, 40 item terlaris.
- **Penyimpanan di VPS**: `/opt/marantau/kedai/` (`tribun.json` + `<id>-<stempel>.png`). Dibuat oleh `vps-deploy`, ditulis hanya oleh Panel Ops (login + 2FA), dibaca Caddy hanya-baca.
- **Caddy**: `https://<api>/kedai/*.json|png` (CORS `*`, no-cache). Selain .json/.png = 404. Tanpa daftar direktori.
- **Game** (`KedaiRupa.html`): membaca `<api>/kedai/tribun.json` sekali saat dibuka; warna, logo, ukuran, geser dari sana. Gagal/kosong/nonaktif = emblem orisinal + warna bawaan. `window.MTKD_LOGO` tetap jadi cadangan.

## Cara mematikan bila ada masalah
1. Ops → Kedai Rantau → matikan **saklar utama** (atau saklar satu layar / Hapus logo). Pemain melihatnya setelah memuat ulang game.
2. Darurat tanpa Ops: kosongkan `/opt/marantau/kedai/` di VPS (`rm /opt/marantau/kedai/*`); game otomatis kembali ke emblem orisinal.

## Batasan
- Panel Ops memakai role DB baca-saja, jadi **tidak bisa** menghentikan penjualan item dari tab ini; layar tetap dijual 1.500 keping (ubah lewat `price_admin`/`active` di DB seperti biasa).
- Pemain yang sedang membuka game tidak ikut berubah sampai memuat ulang.
- Hak pakai logo klub adalah tanggung jawab pemilik.

## Berkas
`deploy/selfhost/ops/kedai.js` (baru), `ops/public/kedai.js` (baru), `ops/server.js`, `ops/public/{index.html,app.js,app.css}`, `ops/Dockerfile`, `Caddyfile`, `docker-compose.yml`, `.github/workflows/vps-deploy.yml`, `web/src/KedaiRupa.html`, `test/0121-ops-kedai.test.js`.
