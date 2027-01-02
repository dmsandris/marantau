# PATCH NOTES: Set Sang Dalang, khusus GM (2 Jan 2027)

Rupa kapal terakhir dan tertinggi di Marantau. **Tidak dijual.** Hanya akun GM (`GmUsernames`) yang memilikinya, sebagai tanda bahwa GM hadir.

Gagasannya: GM adalah dalang yang menggerakkan seluruh laut ini. Gunungan dipakai untuk membuka dan menutup pertunjukan wayang, jadi pas untuk rupa penutup.

| Slot | Nama |
|---|---|
| Layar | Layar Kelir Semesta (bayangan wayang lewat di kainnya) |
| Lambung | Lambung Prada Agung, dengan lampu blencong di buritan |
| Haluan | Haluan Makara Agung |
| Panji | Panji Agung GM |
| Aura | Aura Dunia di Ujung Benang |
| Lambang | Lambang Mahkota GM |
| Jejak | Jejak Prada |
| Meriam | Meriam Blencong |
| Kedatangan | Sang Dalang Membuka Kelir |
| Penghuni | Abdi Dalang |

- **Kedatangan (8 detik):** langit gelap, blencong menyala, gunungan berputar turun dan tertancap di laut, gerbangnya terbelah, dua tangan raksasa menurunkan kapal sebagai wayang emas, lalu benangnya putus dan kapal menjadi nyata.
- **Set lengkap:** gunungan berwajah Kala, cakra kompas berputar, dan dua naga penjaga menetap di belakang kapal.
- **Yang dilihat pemain lain di pelabuhan yang sama:** adegan kedatangan penuh, gong dan saron, pita "GM telah datang", papan nama merah "GM · nama" yang selalu tampil, dan kapal yang lebih besar di tempat terdekat dermaga. Pemain yang merapat belakangan mendapat pita "GM ada di sini".
- **Panel GM, bagian Wujud GM:** satu tombol untuk memakai set lengkap, satu ketukan lagi untuk kembali ke rupa lama (diingat per perangkat).
- **Keamanan:** pemain biasa tidak bisa melihat, membeli, atau memasangnya. Bila akun berhenti jadi GM, rupanya langsung hilang dari kapalnya (diperiksa server).
- Migrasi 0286 memberi setnya otomatis ke akun GM tanpa mengubah rupa yang sedang terpasang. Tanpa gerbang config.
- Gambar `web/gambar/dalang/` (sekitar 0,7 MB, diunduh hanya bila dibutuhkan), dibuat dengan `tools/render-dalang.py`. Klien baru: `GmHadir.html`.
- Berat gambar (uji tanpa GPU): sekitar sepertiga lebih berat dari Set Osiris. Belum diukur di HP asli.
