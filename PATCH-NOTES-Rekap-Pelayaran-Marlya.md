# Rekap Pelayaran: sidequest menjadi 24

- Halaman sidequest sekarang "x dari **24**" (sebelumnya 34), migrasi 0215.
- Yang ikut dihitung, selain sidequest dan bab Kisah Lapau yang sudah ada: Panggilan Ratu Marlya, Mr. Klaas,
  Sumbangan Restorasi IKN, dan 7 quest dari server lama (Hari Baru, Undangan Uda Gala, Permohonan Maaf JT,
  Kapal yang Tak Lagi Tenggelam, Hidangan untuk Nenek Ulin, Berangkat dan Pulang Lagi, Harta Nusantara).
- Catatan server lama diisi dari tabel validasi Sansan ke tabel `game.rekap_lama`, tanpa nama kapten di repo.
- Undangan Syahbandar kini menyapa nama kapten (sebelumnya nama kapal).
- Tidak perlu deploy VPS. Migrasi jalan otomatis saat merge.
