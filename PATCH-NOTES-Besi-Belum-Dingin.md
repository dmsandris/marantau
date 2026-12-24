# PATCH NOTES · Besi yang Belum Dingin (0230)

*24 Des 2026. Quest singkat 25 Des, 10.00 sampai 17.30 WIB.*

## Untuk pemain
- Gosip lapau mulai 25 Des 05.00: "Tungku FreeYork menyala sejak subuh, mereka butuh bantuan untuk persiapan perang!"
- FreeYork: Tassyaaa menyapa sendiri saat kapal merapat (juga di panel Misi, Galangan, dan Bengkel). Datang awal: "Tungkunya belum panas. Kembalilah pukul 10.00 WIB."
- Tempa pengait, tiga batang. Batang yang ditinggal di tengah jalan tetap terhitung.
- Skor dan waktu sendiri langsung terlihat. Peringkat semua kapten dibuka 17.30.
- Mutu tertinggi menang; bila sama, yang lebih awal.
- Hadiah: 2.500 / 1.800 / 1.000 Keping Rantau. Tambahan 1.000 untuk mutu tertinggi, dan 1.000 untuk palu tercepat (mutu minimal 70).
- Kapten yang belum bisa ke FreeYork: titip 20 Besi di galangan Sunda Empire, sekali, 200 Keping.
- 25 Des laut benar-benar tenang: bajak laut acak ikut libur bersama perwira JD dan Bayangan Panggung. Bos dan pencegatan quest tidak berubah.

## Untuk GM
- Semua otomatis. Hadiah cair sekali sesudah 17.30, saat ada pemain memuat game. Satu kabar pemenang di chat Dunia. Papan hilang 26 Des 00.00.
- Uji sebelum 10.00: akun GM ke FreeYork, tekan "Ambil palu". Boleh berulang, tidak dihitung. GM tidak ikut peringkat.
- Darurat: config `BdOn` = 0. Jadwal: `BdGosip`, `BdMulai`, `BdTutup`, `BdAkhir`. Hadiah: `BdHadiah`, `BdBonusTinggi`, `BdBonusCepat`, `BdCepatMin`, `BdSetorKeping`.

## Teknis
- Migrasi `0230-besi-belum-dingin.sql` (tabel `bd_tempa`, `bd_setor`; `api_besi`; key state `besi`). `voy_roll_encounter` = salinan 0214 + penjaga hari tenang.
- Skor tidak dipercaya dari klien: mini game tempa punya mode `catat` (langkah tetap 10 ms), klien mengirim catatan ketukan, server menghitung ulang (`game.bd_hitung`). Ketukan berjarak kurang dari 0,3 dtk diabaikan. Tempa di quest lain tidak berubah.
- Catatan yang gagal terkirim disimpan di perangkat dan dikirim ulang.
- Klien `web/src/BesiBelumDingin.html`. Tes `test/0230-besi-belum-dingin.test.js`.
