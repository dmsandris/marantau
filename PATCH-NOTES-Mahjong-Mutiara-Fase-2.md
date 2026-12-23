# Mahjong Mutiara · Fase 2: mesin aturan dan simulator

Belum ada yang berubah di game yang dimainkan: tidak ada migrasi, tidak ada perubahan klien, tidak perlu deploy.

## Isi
- `deploy/selfhost/mj/core/aturan.js`: ubin, bentuk menang (termasuk Joker), 35 kombinasi.
- `deploy/selfhost/mj/core/tangan.js`: alur satu tangan, klaim, Kong, salah panggil, bayaran, tampilan per kursi.
- `deploy/selfhost/mj/core/bot.js`: Bandar. Hanya membaca tampilan kursinya sendiri.
- `tools/sim-mahjong.js`: simulasi (`node tools/sim-mahjong.js 4000`).
- `test/0209-mahjong-mesin.test.js`.

## Rincian aturan yang ditetapkan saat coding
- Batas 1 Joker berlaku untuk klaim Chow/Pung/Kong, tidak untuk Hu.
- Kong tambah memakai Joker tidak bisa dirampas.
- Kong tidak bisa dinyatakan saat tembok tinggal 14.
- Sesudah klaim Chow/Pung hanya boleh membuang.
- Tujuh Pasang: 4 ubin sama dihitung 2 pasang; tidak ditambah "menunggu satu ubin" dan "tangan tertutup".

## Hasil simulasi (4.000 meja per skenario, Bandar lawan Bandar)
- Seri 0,5-1%. Sekitar 36 giliran per tangan.
- Poin menang: rata-rata 7,5-7,8, nilai tengah 6, 90% di bawah 13. Batas 40 praktis tidak pernah tercapai.
- Kapten per meja (setoran 10.000, 1 poin = 10 gold): 80% hasil antara sekitar -1.300 dan +1.400. Hampir tidak pernah habis.
- Rake sekitar 30 gold per meja.
- Sekitar 20% tangan: ada pemain yang bentuknya sudah jadi tetapi poinnya di bawah 5.

Keterbatasan: bot tidak bertahan (tidak membaca buangan lawan) dan tidak memburu pola besar, jadi pemain manusia bisa berbeda.

## Catatan untuk Fase 3 (server)
- Meja Mahir: jendela klaim harus punya lama minimum walau tak ada yang bisa mengklaim, supaya lamanya tidak membocorkan isi tangan.
- Kocokan memakai `crypto.randomInt`.
