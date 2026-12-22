# PATCH-NOTES · Rekap Pelayaran 2026 · PR 2 (server lengkap)

Migrasi `0202-rekap-lengkap.sql` + tes `test/0202-rekap-lengkap.test.js`. Belum ada tampilan: tetap di balik `RekapOpen` (bawaan 0). Tidak mengubah data pemain.

## Yang ditambah
- **Isi rekap** (`rekap_hitung_b`, digabung dengan bagian A di `rekap_hitung`, `versi` jadi 2):
  - `tempur`: pertemuan, menang, tenggelam, kabur, damai, dirampok, ronde, emas jarahan (dari teks pendaratan).
  - `duel`: selesai saja; menang/kalah/seri, emas menang/kalah, taruhan terbesar, per jenis (dadu, lambung, kapal).
  - `pancing`: spesies ikan, jumlah tangkapan, ikan terberat, hasil termahal.
  - `quest`: hanya empat quest Saga 1 (`RekapSaga1`) dan hanya yang sudah selesai. Quest lain, termasuk JD, tidak pernah ikut.
  - `pacu`: rekor Pacu Selat terbaik per jarak.
  - `aktivitas`: jam aktif (jumlah jam kalender WIB yang punya log) dan jam favorit. Dasar penghargaan "Si Paling No Life".
- **Hall of Fame + peringkat** (`rekap_susun_global`, disimpan di `rekap_global`, sekali saja, tidak menimpa):
  - Kategori: Jarak Terjauh (`jarak`), Si Paling No Life (`nolife`), Pedagang TooGood (`kas`, selisih kas dagang), Paling Rajin Tambat (`tambat`, jumlah perbaikan), Paling Berani Bertaruh (`taruhan`, taruhan duel terbesar). Tiga teratas per kategori; kategori tanpa data tidak muncul.
  - Peringkat "#N dari M kapten" per pemain, juga per jarak Pacu Selat (`pacu:<jarak>`). M = jumlah kapten yang punya nilai untuk hal itu.
  - Tidak ikut peringkat: GM, pemain dengan sanksi aktif suspend/bekukan/banned (peringatan tidak menghalangi), pemain tanpa aktivitas.
  - Nama di `RekapSembunyi` (username, dipisah koma) tetap dihitung di peringkat tetapi tidak tampil di Hall of Fame.
- **`api_gmRekap`** (khusus GM): `['status']` dan `['bekukan', n]`. Hanya sesudah cutoff. Membekukan paling banyak 5 pemain per panggilan (bawaan 3, supaya aman dari batas waktu 8 detik); saat `sisa` = 0 otomatis menyusun `rekap_global`. Dipanggil berulang sampai `sisa` 0. Tidak pernah menimpa snapshot atau global. Menyusun ulang butuh persetujuan Sansan dan belum disediakan.
- `api_rekap('muat')` kini menyertakan `global` (`hof` dan `peringkat` milik pemain itu saja; id pemain lain tidak keluar). Bila pemain tidak punya peringkat, klien menyembunyikan halaman peringkat.
- Hak baca untuk role `mt_ops_ro` (bila role-nya ada) atas dua tabel rekap dan `rekap_hitung`, untuk tab Ops (PR 5).
- 0200 diubah kecil: bagian A pindah ke `rekap_hitung_a`, `rekap_hitung` hanya meneruskan, supaya 0202 bisa menggantinya tanpa menyalin kode (migrasi dijalankan ulang berurutan tiap deploy).

## Batas yang disengaja
- Jumlah tangkapan pancing diambil dari buku ikan (total, bukan per tanggal): akurat selama pembekuan dilakukan tepat sesudah cutoff.
- Jam aktif adalah pendekatan dari log (tidak ada tabel sesi).
- Laba dagang tetap tidak dihitung (seperti PR 1).

## Tes
- `0202-rekap-lengkap` 3/3, `0200-rekap-dasar` 3/3, `0099` lulus.
- Dua mutasi tertangkap tes (batas cutoff duel `<=`, sanksi peringatan ikut menyingkirkan).
- Asersi versi di tes 0200 disesuaikan (hasil kini versi 2).
- Perkiraan beban: satu pemain terberat sekitar 2 dtk (belum diukur pada fungsi akhir, hanya dari EXPLAIN bagian A).
