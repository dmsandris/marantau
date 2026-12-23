# Set Penyihir Besi (Kedai Rantau)

10 rupa dari Layar sampai Penghuni, total **12.000 keping**. Desain asli: besi tempa gelap beraksen kuningan, beludru zamrud, api sihir hijau.

| Slot | Nama | Keping |
|---|---|---|
| Aura | Lima Lentera Arwah (5 lentera berapi mengitari kapal) | 2.000 |
| Layar | Layar Mantra Zamrud | 1.600 |
| Lambung | Lambung Zirah Rune | 1.600 |
| Haluan | Naga Besi | 1.400 |
| Penghuni | Ksatria Sihir Baja | 1.400 |
| Panji | Panji Segel Tengkorak | 900 |
| Lambang | Mata Terkutuk | 900 |
| Jejak | Jejak Api Arwah | 800 |
| Meriam | Meriam Kutukan | 700 |
| Kedatangan | Lingkaran Pemanggilan | 700 |

Lengkap 10 slot: Kesaktian **Ritual Lima Api** (segel tengkorak raksasa di langit + petir menyambung kelima lentera). Harga tidak kena diskon Etalase.

Saat Lambung / Layar set ini terpasang, warna cat kapal tertutup warna set (cat pemain tetap tersimpan, kembali saat rupa dilepas).

## Gambar baru
- Logam (lentera, naga, ksatria, lambang, zirah, mata) dirender 3D dengan `tools/render-penyihir.py`; api dan asap dengan `tools/render-penyihir-api.py`.
- Disimpan di `web/gambar/penyihir/` (sekitar 400 KB), diunduh hanya bila ada kapal yang memakai set ini. `tools/build.js` kini ikut menyalin `web/gambar`.

## Uji dulu, baru buka
- Migrasi `0212`: `RupaSihirBesiOpen = '0'`, jadi hanya akun di `FiturPenguji` yang melihat dan bisa membeli.
- Buka untuk semua: ubah `RupaSihirBesiOpen` jadi `'1'`.

## Berat gambar
Di browser uji tanpa GPU, set penuh sekitar 1,7-2x Christmas Set per kapal. Belum diukur di HP: cek saat uji GM.
