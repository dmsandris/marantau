# PATCH NOTES · Set Akademi Bintang (23 Des 2026)

Set rupa baru di Kedai Rantau, tema akademi penyihir rancangan sendiri. 10 slot, total 10.000 keping.

| Slot | Nama | Harga |
|---|---|---|
| Layar | Layar Peta Rasi | 1.300 |
| Lambung | Lambung Menara Akademi | 1.300 |
| Haluan | Burung Hantu Astrolab | 1.200 |
| Panji | Panji Bulan Sabit | 700 |
| Aura | Lima Kitab Terbang | 1.600 |
| Lambang | Bola Ramal | 700 |
| Jejak | Jejak Debu Bintang | 700 |
| Meriam | Meriam Kristal Mantra | 600 |
| Kedatangan | Gerbang Rasi | 800 |
| Penghuni | Penyihir Rasi | 1.100 |

Lengkap 10 slot: kesaktian **Paus Bintang** (paus cahaya di langit kapal, rasi pelindung berkala).

- **Uji GM dulu:** config `RupaAkademiBintangOpen` = `0` (hanya FiturPenguji). `1` = semua pemain.
- Migrasi `0220-set-akademi-bintang.sql` (idempoten; hanya menambah barang).
- Gambar `web/gambar/akademi/` (±550 KB), diunduh hanya bila set ini dipakai atau dilihat. Dibuat `tools/render-akademi.py`.
- Sudah diuji: tes terkait Kedai + 0099; potret kapal di Chrome komputer (siang, malam, kedatangan).
- Belum diuji: di HP (tampilan Kedai dan kelancaran animasi).
