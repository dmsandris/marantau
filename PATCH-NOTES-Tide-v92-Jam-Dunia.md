# PATCH NOTES — Tide v92 · Jam Dunia

*1 Des 2026 · branch `tide-v92-jam-dunia` · hanya klien, tanpa migrasi · konsep: `claude/KONSEP-Jam-Dunia.md`*

## Untuk pemain
Ketuk **plat jam** di HUD (ikon matahari/bulan + "Hari N") untuk membuka lembar **Jam Dunia**.

- Isinya empat fase hari, berurutan mulai dari fase sekarang: **Fajar, Siang, Senja, Malam**.
- Fase sekarang disorot, dengan bilah kemajuan dan **sisa menit** ("sisa 15m"). Tiga fase berikutnya menampilkan "dalam 26m" (menit nyata).
- Menit dihitung ke atas, jadi hitungan tidak pernah menampilkan 0m sebelum fase berganti. Lebih dari 60 menit tampil sebagai "1j 04m".
- **PC:** popover kecil di bawah plat jam. Tutup dengan Esc, klik di luar, atau tombol ✕.
- **HP:** lembar dari bawah (gaya lembar Menu), di atas dock. Tutup dengan geser ke bawah, ketuk di luar, atau ✕.
- **HP miring (tinggi ≤ 500 px):** lembar kecil di pojok kanan bawah, di sebelah kanan rel ikon.
- Hitungan jalan tiap detik hanya selama lembar terbuka.

## Yang berubah dari sebelumnya
- Ketuk plat jam **tidak lagi membuka Log**. Log tetap bisa dibuka lewat tombol **J**, tombol Log di Menu, dan tombol Log di lembar Info Kota saat berlayar.

## Teknis
- **File baru:** `web/src/JamDunia.html` (CSS + skrip, dibungkus IIFE), di-include di `Index.html` tepat sebelum `MobileUI`.
- **`JavaScript.html`:** label jam dipindah ke satu sumber, `DAY_PHASES_` (`Fajar 0`, `Siang 0,07`, `Senja 0,55`, `Malam 0,72`) dan `dayPhaseIndex_(f)`. `updateClockHud_()` memakainya, hasilnya sama persis dengan sebelumnya. Lembar memakai sumber yang sama, jadi plat dan lembar tidak bisa berbeda.
- **`Index.html`:** plat jam kehilangan `data-go="log"`, diganti `data-jam="1"` (plus `aria-haspopup="dialog"`). Gaya hover/tekan/fokus plat jam dipindah ke `JamDunia.html`.
- Waktu dihitung dari `dayFrac_()` (jam server + selisih lokal sejak state dimuat), jadi jam perangkat pemain yang meleset tidak berpengaruh.
- `openPanel` / `closeModal` tidak disentuh. Lembar punya lapisan sendiri (`#jamSheet`, z-index 1300, di bawah sinematik dan layar penuh).
- Tidak bisa dibuka saat tempur.
- `window.__jamDunia` (`open`, `close`, `compute`) disediakan untuk uji.
- Server Biznet tidak terpengaruh (tanpa endpoint, migrasi, atau polling baru).

## Catatan
- Batas "malam" untuk quest dan ikan tetap `f >= 0,72 || f < 0,04` (`game.fish_is_night()`), sedangkan label plat jam memakai batas Fajar `f < 0,07`. Jadi 0,04–0,07 tampil "Fajar" di plat dan lembar, tapi masih dihitung malam oleh quest dan ikan. Perilaku lama, tidak diubah.
- Lembar tidak menampilkan jadwal event, quest, Tony, kolam IKN, atau Saga 3.

## Uji
- Build `npm run build` bersih. `test/trek-sim.js` dan `test/pacu-selat-sim.js` tetap sama (tidak menyentuh kode ini).
- Playwright di devserver, tiga ukuran: 1366×768, 390×844 (sentuh), 844×390 (sentuh, miring). Hasilnya sama di ketiganya:
  - Fase diatur ke 0,30 (Siang), 0,90 (Malam), 0,03 (Fajar). Urutan dan menitnya benar, dan fase sekarang disorot.
  - Lembar buka dan tutup lewat klik/ketuk, Esc, dan klik di luar.
  - Menit sesuai rumus (contoh hari 60 menit nyata: Siang sisa 15m, Senja dalam 15m, Malam dalam 26m, Fajar dalam 42m).
  - Tanpa error JavaScript.
- Belum diuji di perangkat sungguhan (Android Chrome, Safari iPhone). Uji cepat yang disarankan: ketuk jam, geser ke bawah, rotasi layar saat lembar terbuka.

## Deploy
Merge PR, lalu `deploy-web` membangun game. Tidak ada migrasi dan tidak ada kenop `game.config` baru.
