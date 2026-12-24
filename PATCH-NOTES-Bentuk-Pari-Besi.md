# Bentuk Kapal baru: Pari Besi (24 Des)

**Yang pemain lihat**
- Di Kedai Rantau, bagian Bentuk kapal: **Pari Besi**, kapal selam berbentuk ikan pari (edisi khusus).
- Harga **12.000 keping**, terbuka untuk semua kapten.
- Badan **kuning**. Saat berlayar setengah tenggelam; menyelam ketika berangkat, muncul ketika tiba, mengapung penuh saat merapat.
- Baling-baling berputar, gelembung, lampu sorot di malam hari, meriam keluar dari lubang torpedo.
- Di pratinjau besar Kedai, gerakan menyelam dan muncul diperagakan bergantian.

**Catatan**
- Rupa lain (meriam, jejak, penghuni, aura, dll.) tetap bisa dipakai. "Lambung" tidak berpengaruh karena kapal ini punya badan sendiri.
- Desain asli Marantau.

**Teknis**
- Migrasi `0223-bentuk-pari-besi.sql`; gerbang config `RupaPariBesiOpen` (bawaan `1`, isi `0` untuk menutup).
- Gambar `web/gambar/pari/badan.webp` (±105 KB, diunduh hanya bila dipakai), dibuat `tools/render-pari.py`.
- Tes `0223-bentuk-pari-besi`; hitungan bentuk di tes `0035` mengecualikan `bentuk_pari`.
- Belum dicoba di HP asli.
