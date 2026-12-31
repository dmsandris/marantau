# Patch notes: Mencari Dua Belas Bulan (0279)

Event Tahun Baru, 1 Januari 2027 00.01 sampai 4 Januari 2027 07.00 WIB. Mare saja, untuk kapten yang sudah menamatkan Harta Uda Gala.

## Untuk pemain
- Gosip lapau menyebut seseorang di Bjorneo. Sesudah check in ke Nenek Ulin, gosipnya berhenti.
- Empat bulan per hari: 08.00, 12.00, 16.00, 20.00 WIB. Tiap bulan punya satu teka-teki dan tiga petunjuk, berjarak 10 menit.
- HP: satu ikon bulan kecil di kiri ikon obrolan. Ketuk untuk membuka nama bulan, hitung mundur, dan tombol Tatap langit; mengecil sendiri sesudah 6 detik atau saat permainan diketuk. Ikon menyala bila ada bulan yang bisa dicari, titik merah bila ada petunjuk baru. Hitungan sumpah bersama tetap terbuka sampai selesai.
- PC: bilah di atas Set Sail (dan di atas kartu pelayaran). Ketuk nama bulannya untuk membuka almanak.
- Kabar masuk 10 menit sebelum bulan berikutnya. Teka-teki dan petunjuk datang sebagai surat saat kapal merapat; di laut cukup kabar singkat.
- Salah menatap: tunggu 15 menit. Tempat dan waktunya benar tapi syaratnya kurang: 5 menit.
- Sinematik bulan ditemukan tayang sekali, saat bulannya ditemukan. Masuk lagi atau pindah perangkat tidak memutarnya ulang.
- Setiap bulan hanya untuk 12 kapten pertama. 1 bulan = 1.000 keping.
- Papan 8 teratas ada di Nenek Ulin. Keping semua penemu dibagikan sekaligus 4 Januari 07.00.

## Saat event berakhir
Tepat 07.00, tanpa menunggu server: bilah, tombol, almanak, kartu Nenek Ulin yang sedang terbuka, kotak di panel Misi, gosip, dan penanda di perangkat dibuang. Langit kembali berbulan.

## Untuk GM
- Teka-teki dan jawabannya TIDAK ada di repo. Tempel lewat Panel GM > Event dan laga > Mencari Dua Belas Bulan.
- Sebelum event mulai, GM yang menemui Nenek Ulin mendapat semua bulan sekaligus. Hasil uji tidak dihitung dan hangus saat event mulai.
- Config: BlOn, BlMulai, BlTutup, BlJadwal, BlMenitPetunjuk, BlKunciMenit, BlDekatMenit, BlJatah, BlKeping.

## Berkas
`0279-dua-belas-bulan.sql`, `0010_state.sql` (key `bulan`), `Bulan.html`, `CinemaBulan.html`, `GmBulan.html`; kait kecil di `Fishing.html`, `SceneEngine.html`, `FajarPertama.html`, `GmMaint.html`. Tes: `test/0279-*`.
