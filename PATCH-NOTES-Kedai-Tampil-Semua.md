# Kedai Rantau: semua rupa tampil

## Yang berubah
- **Set Penyihir Besi dibuka untuk semua pemain** (`RupaSihirBesiOpen = '1'`), bisa dibeli (12.000 keping).
- Rupa yang dulu disembunyikan kini **tampil dalam keadaan terkunci**. Syarat beli dan pakai tidak berubah.

| Kelompok | Jumlah | Keterangan gembok |
|---|---|---|
| Saga 3 (Zaman Gemilang, Benang Merah, Pasir Waktu) | 11 | di tengah / menamatkan Saga Ketiga |
| Saga 4 (Besi Uap, Jaring Putus, Rasi Gubug Penceng) | 11 | menamatkan Saga Keempat / Monopoli dan Mahkota |
| Yaptob (Garis Api Jolt) | 1 | hadiah Yaptob |
| Kisah Lapau Bab II-V (4 pelengkap + 4 hadiah) | 8 | nomor bab saja, tanpa judul |
| Layar Emas pinjaman Pacu | 1 | pinjaman juara 1 |

- Tombol "Buka rak Kisah" hanya muncul pada barang yang syaratnya Kisah.
- Catatan: nama barang dan set Saga 3/4 kini terlihat oleh pemain yang belum sampai di sana.

## Teknis
- Migrasi `0216`. Gerbang `KedaiTampilSemua`: `'1'` tampil semua, `'0'` kembali tersembunyi.
- Gerbang hanya disetel saat migrasi pertama kali jalan; ubahan sesudahnya tidak tertimpa deploy.
- Tes aturan sembunyi lama (0057, 0079, 0080, 0089, 0115, 0127, 0130) dan gerbang uji 0212 kini mematikan gerbang di awal; isi pemeriksaannya tidak diubah. Tes baru: `test/0216`.
