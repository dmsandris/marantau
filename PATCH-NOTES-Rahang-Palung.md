# Bentuk Kapal baru: Rahang Palung (0264, 29 Des 2026)

Bangkai kapal hidup dari palung laut. Kedai Rantau, bagian Bentuk kapal, **15.000 keping**. Tertutup untuk umum (`RupaRahangOpen` = 0): hanya akun `FiturPenguji` yang melihat.

**Yang pemain lihat**
- Berlayar: kira-kira tiap 15 detik haluannya membelah, menyedot perahu karam, menggigit tiga kali, lalu cahaya bara menjalar di dalam lambung. Hanya hiasan: tidak memengaruhi kapal pemain lain atau pertempuran.
- Bersandar: rahangnya bernapas pelan dan sesekali menguap.
- Lima layar compang-camping yang berkibar; memakai motif layar milik pemain bila ada.
- Dua awak tengkorak berjalan pelan di geladak, satu pengintai di sarang tiang. Bila pemain memasang penghuni, awak menyingkir ke buritan.
- Kabut gelap, asap, bara karat, lentera umpan di ujung cucur.

**Catatan**
- Desain orisinal Marantau, bukan tiruan kapal film.
- Rupa Lambung dan Haluan tidak tampil pada bentuk ini (kapalnya punya badan sendiri dan haluannya bergerak).
- Di HP, posisi sandar khusus bentuk ini dihitung setinggi garis air supaya rahangnya tidak terpotong tepi layar.

**Teknis**
- `BENTUK.bentuk_rahang` di `web/src/KedaiRupa.html`; gambar `web/gambar/rahang/` (±320 KB, diunduh hanya bila ada kapal yang memakainya); model `tools/render-rahang.py`.
- Tes `test/0264-bentuk-rahang-palung.test.js`.
