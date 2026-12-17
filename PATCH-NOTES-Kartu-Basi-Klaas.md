# PATCH-NOTES · Kartu basi event Natal (PR 1 dari 4)

Sumber: `claude/AUDIT-Kartu-Percakapan.md` no. 1, 2, 14, 15.

## Yang berubah
- Tombol "Tanya soal barang aneh" hilang bila kelima peti sudah kembali, atau peti pulau itu sudah diambil. Pulau tanpa peti tetap bertombol selama belum 5/5 (letak peti tidak bocor).
- Kartu "cangkir kosong" Cik Lili tampil sampai ditekan Tutup, lalu tidak muncul lagi (HP dan PC sama, lewat Buku Adegan). Sapaan Cik Lili tidak tampil dobel.
- Gosip "tamu termenung di Rumah Mahjong" hilang bagi yang sudah 5/5.
- "Laut tenang sepekan ini" (Tony) tidak muncul selama Murka Jhonpeace Dandy. Ajakan Perburuan Tony tetap ada.

## Tidak berubah
- Server, database, config, hadiah, progres pemain: tidak disentuh (tanpa migrasi).
- Alur peti, sinematik, peti emas dari memancing, gosip penutup 25 Desember, event Murka JD.

## Catatan
- Pemain yang sudah pernah melihat kartu "cangkir kosong" akan melihatnya satu kali lagi, lalu selesai.

## Tes
- Baru: `test/0184-klaas-kartu-basi.test.js` (3/3).
- Terkait: 0137, 0063, 0162, 0161, 0088 lulus.
