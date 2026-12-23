# Patch notes · Mahjong Mutiara Fase 3 (server, database, GM) · 23 Des 2026

Meja **masih tertutup** untuk pemain. Layar permainan dikerjakan di Fase 4.

## Yang ditambahkan
- **Database (`0207-kasino-mahjong.sql`)**: meja, kursi, catatan tiap tangan. Setoran dipotong saat duduk, sisa kembali saat
  ronde selesai. Database menolak tangan yang jumlah gold-nya tidak pas. Lobi macet 90 dtk atau server diam 60 dtk:
  meja ditutup, gold dikembalikan menurut tangan terakhir yang tersimpan.
- **Server Mahjong (`deploy/selfhost/mj`, container `marantau-mj`, `/mj/ws`)**: giliran, waktu habis, Bandar, pengganti
  kapten yang diam, kocokan bersegel. Server dimatikan atau di-deploy: gold di meja langsung dikembalikan.
- **GM**: sakelar "Mahjong Mutiara", rake, gaya Bandar, tutup sementara sebelum perbarui server.
- **Panel Ops & Penjaga**: Mahjong di tab Kasino; tanda aliran gold satu arah, disuapi buangan, reaksi seperti mesin,
  menang tak wajar.

## Aturan main yang dipakai server
- Sesudah buangan selalu ada jeda 1 dtk. Bila ada yang bisa klaim, ditunggu sampai 8 dtk (Pemula) / 5 dtk (Mahir).
  Salah panggil di Mahir hanya terjadi bila tombol ditekan selama jendela itu terbuka.
- Waktu habis: ubin yang baru diambil dibuang. Dua kali dalam satu tangan: Bandar memainkan sampai kapten menekan lagi.
  Tiga tangan diam: dikeluarkan.
- Berdiri di tengah tangan: tangan itu diselesaikan otomatis (tetap menang bila bisa). Berdiri di antara tangan: langsung keluar.
- **Beda dari konsep**: kapten yang datang saat meja sudah bermain menunggu di meja baru (bukan menggantikan Bandar).

## Setelan (game.config)
`KasinoOpenMahjong`=0 · `KasinoRakeMahjong`=0.03 · `KasinoMjTangan`=8 · `KasinoMjDetikPemula`=8 · `KasinoMjDetikMahir`=5 ·
`KasinoMjJeda`=1 · `KasinoMjTunggu`=20 (tunggu teman sebelum mulai) · `KasinoMjBandarGaya`=cermat · `KasinoMjDrain`=0

## Catatan teknis
- Migrasi 0141–0143 dan tes 0147 ikut memuat `mahjong` pada daftar jenis meja. Tanpa itu, deploy berikutnya gagal begitu
  sudah ada ronde mahjong (semua migrasi dijalankan ulang tiap deploy).
- Mesin aturan mendapat opsi `tahan` (jendela klaim tetap terbuka) dan rake dari setelan.
