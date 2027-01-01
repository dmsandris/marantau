# PATCH NOTES: Set Osiris "Raja Gurun" (1 Jan 2027)

Sepuluh rupa di Kedai Rantau, total **15.000 keping**. **Tertutup untuk umum**: baru terlihat oleh akun di `FiturPenguji` (abuy).

| Slot | Nama | Keping |
|---|---|---|
| Aura | Aura Badai Pasir | 2.400 |
| Layar | Layar Papirus Raja | 2.000 |
| Lambung | Lambung Bahtera Surya | 2.000 |
| Haluan | Haluan Kobra Raja | 1.800 |
| Kedatangan | Kebangkitan Raja Pasir | 1.700 |
| Lambang | Lambang Kumbang Surya | 1.100 |
| Penghuni | Jakal Penjaga | 1.100 |
| Panji | Panji Maat | 1.000 |
| Jejak | Jejak Gelombang Pasir | 1.000 |
| Meriam | Meriam Mata Surya | 900 |

- **Kedatangan (7 detik):** langit menguning, piramida dan raja bangkit dari pasir, pusaran turun, butiran pasir menyusun patung kapal dari air sampai puncak tiang, lalu patung tersapu angin dan kapal asli terlihat. Patungnya dibuat dari kapal pemain sendiri, jadi jalan untuk semua bentuk dan golongan kapal.
- **Set lengkap:** raja raksasa, matahari, piramida, dan obelisk menetap di belakang kapal; Lambang Kumbang pindah terbang di atas panji agar wajah raja tidak tertutup.
- Hanya tampilan, tidak mengubah kemampuan kapal.
- Gerbang `RupaOsirisOpen` ('1' = buka untuk semua). Migrasi 0283 tidak menimpanya.
- Gambar `web/gambar/osiris/` (sekitar 0,6 MB, diunduh hanya bila dipakai), dibuat dengan `tools/render-osiris.py`. Bahan dari mitologi Mesir kuno, modelnya dibuat sendiri.
- Teknis: `H.lamaDatang` di KedaiRupa kini satu-satunya daftar kedatangan yang memanggil kapal di tempat (Drakula dan Osiris), dipakai SceneEngine dan Kedai.
- Berat gambar (uji tanpa GPU): set lengkap sekitar 2,3 kali Set Drakula. Belum diukur di HP asli: cek kelancaran saat uji abuy.
