# Bentuk Kapal baru: Pari Besi (24 Des)

**Yang pemain lihat**
- Di Kedai Rantau, bagian Bentuk kapal: **Pari Besi**, kapal selam kuning berbentuk ikan pari (edisi khusus).
- Harga **12.000 keping**, terbuka untuk semua kapten.
- Gaya gambar Marantau: satu layar besar (memakai desain layar milik pemain), tulisan **DWP** di lambung, dua lampu sorot, beruang kutub berdiri di dek.
- Saat berlayar menyelam sampai tulisan DWP tertutup air; muncul ketika tiba, mengapung penuh saat merapat.
- Di pratinjau besar Kedai, gerakan menyelam dan muncul diperagakan bergantian.

**Catatan**
- Kalau pemain memakai rupa **penghuni** sendiri, penghuni itu menggantikan beruang di dek.
- Rupa lain (meriam, jejak, aura, dll.) tetap bisa dipakai. "Lambung" tidak berpengaruh karena kapal ini punya badan sendiri.
- Desain asli Marantau.

**Teknis**
- Migrasi `0223-bentuk-pari-besi.sql`; gerbang config `RupaPariBesiOpen` (bawaan `1`, isi `0` untuk menutup).
- Digambar langsung di `web/src/KedaiRupa.html` (tanpa file gambar tambahan).
- `SceneEngine.html`: pantulan air ikut kedalaman kapal; di pelabuhan HP kapal ini boleh sedikit lebih kecil karena ekornya panjang.
- Tes `0223-bentuk-pari-besi`; hitungan bentuk di tes `0035` mengecualikan `bentuk_pari`.
- Sudah dicoba di game uji lokal ukuran 360 px (Kedai, pelabuhan, berlayar). Belum dicoba di HP asli.
