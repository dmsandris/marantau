# PATCH NOTES — Tide v103 · Potret kapal muat + font di-host sendiri

*3 Des 2026 · klien saja (tanpa migrasi) · lapor pemain via screenshot HP*

## 1. Potret kapal di Galangan terpotong (HP dan PC)
- **Gejala:** di panel Ship (Galangan Kapal) hanya tiang dan layar terlihat; lambung dan Sayap Garuda keluar bingkai, terutama kapal Tier V / Warlord.
- **Penyebab:** `startShipHero_()` menghitung skala hanya dari lebar/tinggi kotak, tanpa tinggi kapal. Kapal terbesar ±330 px tinggi, ruang di atas garis air di kotak (210 px) hanya ±176 px. Perbaikan v77 (`fitScale`) hanya untuk adegan PC.
- **Perbaikan:** skala dibatasi `shipFitScale_()` = ruang di atas garis air ÷ tinggi kapal (`MTShip.extent().up` × `sizeK`, +112 unit bila Sayap Garuda terpasang). Berlaku juga untuk pratinjau kecil `shipLookPreview`. Kapal kecil (Tier I) tidak berubah ukuran. Tinggi kotak `.ship-hero` di HP 210 → 250 px.

## 2. Prompt "access other devices on your local network"
- **Penyebab:** bukan kode game (tidak ada alamat lokal/WebRTC di klien). Chrome memunculkan prompt bila halaman publik meminta alamat lokal; satu-satunya domain pihak ketiga yang dipanggil adalah Google Fonts. Di HP yang DNS-nya menyaring domain itu (Private DNS filter iklan, Pi-hole, VPN), domain bisa di-resolve ke alamat lokal.
- **Perbaikan:** Google Fonts dihapus. Font (Pirata One, Cinzel, Cinzel Decorative, EB Garamond, Special Elite; subset latin woff2, ±300 KB) ada di `web/fonts/`, di-`@font-face` dari `Stylesheet.html`, disalin `tools/build.js` ke `dist/fonts/`. Klien kini hanya memanggil `api.marantau.web.id`.
- Pemain yang sudah terlanjur melihat prompt: pilih **Block**, game tidak terpengaruh.

## Teknis
- `tools/devserver.js`: MIME `font/woff2`.
- Diuji: build `dist/` + render Chromium (Tier V + Garuda, Tier I, viewport 360 px), tanpa error JS; font termuat dari `fonts/`.
- **Belum diuji di HP sungguhan.** Prompt local network hanya bisa dipastikan hilang setelah dicoba pemain yang kena.

## Cara membatalkan
Revert merge PR. Tidak ada migrasi.
