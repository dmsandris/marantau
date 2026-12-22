# PATCH-NOTES · Rekap Pelayaran 2026 · PR 3 (klien pemain)

Hanya klien. Tidak ada migrasi. Tetap di balik `RekapOpen` (bawaan 0): pemain biasa tidak melihat apa pun sampai Sansan menyalakannya; akun di `FiturPenguji` bisa mencoba lebih dulu (pratinjau).
Butuh PR 1 dan PR 2 (server) sudah di-merge dan ter-deploy.

## Yang ditambah
- `web/src/Rekap.html` (dimuat sesudah `JdAkhir` di `Index.html`):
  - **Pemutar:** layar penuh, ketuk atau tombol Lanjut/Balik, crossfade 0,5 dtk tanpa layar hitam, tombol Lewati muncul sesudah 1 dtk, Esc dan panah keyboard. Suara memakai SFX game (`au_('page')`, `au_('success')`). Huruf memakai variabel font game (sudah lokal). Cek di 360 px.
  - **Halaman** disusun dari data server dan **disembunyikan bila tanpa data** (tidak ada halaman kosong atau berisi 0). Maksimal 16: sampul, pelayaran, dermaga langganan, jejak (rute terjauh dan hari tersibuk), galangan, neraca dagang, barang andalan, tempur, duel, pancing, Hikayat Pertama (Saga 1), Pacu Selat, jam di geladak, peringkat, Hall of Fame, surat penutup Syahbandar. Prototipe 22 halaman punya halaman yang datanya memang tidak tercatat (kasino, Kedai, Saga 5, Kitab Dewa, momen lambung kritis); halaman itu tidak dibuat dan tidak diisi data palsu. Halaman kapal dan poster menyusul di PR 4.
  - Catatan jujur di layar: selisih kas dagang bukan laba, log jual-beli/perbaikan/pancing sejak 29 Sep, jam di geladak dihitung dari jam yang punya catatan.
  - Surat penutup memuat tanggal penutupan dari config `RekapTanggalTutup` (15 Januari 2027).
  - Halaman peringkat dan Hall of Fame hanya muncul bila server mengirim `global`; pemain tanpa peringkat tidak melihat halaman peringkat. Tidak ada nama quest di luar Saga 1 dan tidak ada JD.
- **Undangan otomatis** (kartu Syahbandar, satu pembicara, 2 halaman ≤220 karakter, tombol Tonton Rekap dan Tutup, tanpa timer):
  - Hanya bila server melapor `auto`.
  - Pemicu utama: event `jd:akhir-selesai` (rantai S7, S8, kartu penutup selesai); cukup 1 detik layar sepi.
  - Cadangan untuk pemain yang rantainya tidak jalan (bukan peserta lewat 24 jam, kartu penutup tak ada, setelah 10 Jan tanpa `state.jd`): layar sepi 3 detik berturut-turut. Tidak mengundang saat modal, kartu lain, sinematik, Gelanggang, pelayaran, pertemuan, layar judul, era lampau, atau saat S7/S8 masih akan tayang.
  - Status diperiksa ulang ke server tepat sebelum kartu tampil. Tutup = Nanti: tidak muncul lagi di sesi itu, muncul lagi saat masuk berikutnya. Penanda "dilihat" disimpan di server.
- `JdAkhir.html`: satu baris, `onTutup` kartu penutup kini ikut mengirim `jd:akhir-selesai` (sebelumnya event hanya terkirim bila bagian diterima). Tidak mengubah isi S7, S8, atau kartu penutup.
- **Tanda Jasa:** tombol "Tonton Rekap" di bagian Tanda Jasa di Kartu Kapten (tanpa medali baru), tampil sesudah Rekap pernah ditawarkan atau dilihat; penguji selalu melihatnya.
- `web/src/GmRekap.html`: bagian "Rekap Pelayaran 2026" di panel GM: status dan tombol **Bekukan Rekap** (dua ketukan, 3 pemain per panggilan sampai selesai, aman diulang).

## Tes
- `test/0203-rekap-klien.test.js` (3/3): penyusun halaman (urutan, sembunyi bila kosong, escape nama, label 30 Desember, global opsional, pemain kosong, pratinjau) dan pemicu (3 detik sepi, event JD, rantai JD menunggu atau berjalan, modal atau kartu lain, server menolak, Nanti, ≤220 karakter, tanpa timer).
- Dua mutasi tertangkap (ambang sepi 3 detik, pengecekan rantai JD yang masih menunggu).
- `tools/build.js` berhasil.
- Belum diuji di browser dengan server sungguhan; tampilan dicek lewat render 360 px dengan data contoh.

## Belum
- Halaman kapal, kartu kolektor, dan poster PNG (PR 4). Tab Ops (PR 5).
- Uji GM 28–29 Des lewat `FiturPenguji`.
