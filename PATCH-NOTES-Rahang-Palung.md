# Bentuk Kapal baru: Rahang Palung (0265, 29 Des 2026)

Bangkai kapal hidup dari palung laut. Kedai Rantau, bagian Bentuk kapal, **15.000 keping**. Dibuka untuk semua kapten lewat migrasi 0266 (29 Des 2026, sekali jalan); `RupaRahangOpen` = 0 menutupnya lagi.

**Yang pemain lihat**
- Kapal hitam berlapis tulang: haluan tengkorak raksasa bertanduk, pagar tulang belakang, tengkorak menjerit di lubang meriam, lengan-lengan yang meraih keluar dari lambung.
- Berlayar: kira-kira tiap 15 detik haluannya menganga, matanya memerah, cahaya layar meredup, lalu perahu karam tersedot dan digigit tiga kali. Arwah mangsanya ditarik ke buritan. Hanya hiasan: tidak memengaruhi kapal pemain lain atau pertempuran.
- Bersandar: rahangnya bernapas pelan dan sesekali menguap; layar tidak meredup.
- Lima layar hitam koyak; memakai motif layar milik pemain bila ada.
- Awak: satu berkerudung hitam membawa lentera arwah, satu menyeret pedang, satu mengintai di sarang tiang. Bila pemain memasang penghuni, awak menyingkir ke buritan.
- Kegelapan di sekeliling kapal, arwah menjerit yang merembes naik, tangan tulang yang meraih dari laut.

**Catatan**
- Desain orisinal Marantau, bukan tiruan kapal film.
- Rupa Lambung dan Haluan tidak tampil pada bentuk ini (kapalnya punya badan sendiri dan haluannya bergerak).
- Di HP, posisi sandar khusus bentuk ini dihitung setinggi garis air supaya rahangnya tidak terpotong tepi layar.

**Teknis**
- `BENTUK.bentuk_rahang` di `web/src/KedaiRupa.html`; gambar `web/gambar/rahang/` (±330 KB, diunduh hanya bila ada kapal yang memakainya); model `tools/render-rahang.py`.
- Tes `test/0265-bentuk-rahang-palung.test.js`.
