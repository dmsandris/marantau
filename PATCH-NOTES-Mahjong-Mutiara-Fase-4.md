# Patch notes · Mahjong Mutiara Fase 4 (layar meja + efek) · 23 Des 2026

Meja **masih tertutup** untuk pemain. Kartu Mahjong di lobi kasino hanya tampak bagi penguji (`FiturPenguji`) selama
`KasinoOpenMahjong` = 0, dan bagi semua kapten sesudah dibuka. Tidak ditaruh di "Segera Hadir".

## Yang ditambahkan
- **Lobi meja**: pilih Pemula/Mahir, tiga setoran, hitung mundur mulai, berdiri (setoran kembali), Cara Main.
- **Meja HP 360 px** (PC ikut pas): tangan dua baris, ketuk untuk angkat lalu ketuk lagi untuk buang, tombol
  CHOW/PUNG/KONG/HU/LEWAT, hitung mundur, ucapan cepat, petunjuk "Layar terkembang" untuk Pemula.
- **Huruf ubin digambar sebagai kurva**, jadi tidak bergantung font HP.
- **Efek**: riak buangan, Arus (Chow), Ombak (Pung), Naga Laut (Pung naga), Petir (Kong), kilau Joker, Pasang Naik saat
  tembok hampir habis; menang bertingkat Riak / Gelombang (8+) / Badai (12+) / Dewa Laut (20+), mutiara untuk Zi-Mo.
  Ada tombol Lewati, tombol suara meja, dan mode hemat mengikuti setelan HP.
- Kartu hasil (pola poin, bayaran, rake, bukti kocokan) dan rangkuman saat meja selesai.
- Sambung ulang otomatis bila sinyal putus.

## Perubahan server meja (perlu "VPS deploy")
- Layar hasil 9 → 15 detik; tombol **Lanjut** mempercepat bila semua kapten sudah menekan.
- **Ambil alih**: kapten yang diambil alih Bandar karena diam bisa memegang tangannya lagi.

## Catatan teknis
- `web/src/MahjongCore.html` dibuat oleh `node tools/sync-mahjong.js` dari `deploy/selfhost/mj/core/aturan.js`
  (tes 0212 gagal bila keduanya berbeda).
- `tools/devserver.js` ikut menjalankan server meja untuk uji lokal (butuh `npm ci` di `deploy/selfhost/mj`).
- Tidak ada migrasi database.
