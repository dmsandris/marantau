# Penghuni Naga Langit (migrasi 0227)

**Apa:** 6 penghuni baru di Kedai Rantau, 2.500 keping per ekor. Semuanya terbang di langit, bukan di dek atau dermaga.

- Naga Eropa Hitam, Biru, Merah: mengepak, sesekali menyembur api merah / plasma biru (Hitam bergantian).
- Shenlong Merah Biru Emas, Hitam Emas, Perak Biru: badan panjang melilit dan meliuk, mengejar mutiara.

**Gerbang:** `RupaNagaLangitOpen = 0` — hanya akun penguji GM. Buka untuk semua dengan mengubahnya ke `1` (Ubahan GM tidak tertimpa migrasi).

**Tampilan:** di pelabuhan naga naik ke langit di atas kota; saat berlayar terbang di atas kapal. Pemakai Pari Besi tetap membawa beruangnya.

**Berkas:** gambar di `web/gambar/naga/` (dibuat `tools/render-naga-langit.py`), diunduh hanya bila ada kapal yang membawa naganya (± 0,2–0,7 MB per naga). Tab Penghuni di Kedai memuat keenamnya.

**Tes:** `test/0227-penghuni-naga-langit.test.js` (baru), `test/0035_kisah_set.test.js` (hitungan penghuni mengecualikan naga langit).

**Sesudah merge:** tunggu ± 35 menit sampai deploy database selesai sebelum merge PR lain.

## Dibuka untuk semua (migrasi 0230)

Atas permintaan pemilik (24 Des), keenam naga terbuka untuk semua pemain. Gerbang hanya disetel sekali; kalau GM menutupnya lagi (`RupaNagaLangitOpen = 0`), deploy berikutnya tidak membukanya kembali.

## 24 Des 2026: naga lebih dekat ke kapal
- Di pelabuhan, naga tidak lagi diangkat ke ketinggian tetap: kini melayang tepat di atas tiang kapalnya (di laut juga sedikit lebih rendah).
- Naga hanya digeser sejauh perlu agar tidak terpotong tepi layar; naga Eropa di tepi kanan menghadap kiri supaya semburannya terlihat.
- Untuk kapal ber-naga, tombol "Kapalmu" turun ke bawah lambung agar tidak menimpa naga. Tanpa migrasi database.

## 26 Des 2026: naga ikut bergerak bersama kapal
- Perbaikan: naga tertinggal di tepi layar saat kapal berangkat, dan sudah menunggu di tengah saat kapal baru masuk layar. Sebabnya batas "tidak terpotong tepi layar" (24 Des) dihitung terus-menerus. Kini batas itu hanya berlaku saat kapal bersandar dan dilepas halus sambil layar dikembangkan; selama bergerak naga menempel pada kapalnya (kapal sendiri dan kapal tamu).
- Saat melaju, naga Eropa terbang sedikit di depan kapal. Berbalik arah kini mulus 0,7 detik.
- Kartu dan pratinjau naga di Kedai dibingkai ulang. Tanpa migrasi database.
