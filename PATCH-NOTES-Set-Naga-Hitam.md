# PATCH NOTES · Set Naga Hitam (23 Des 2026)

Set rupa baru di Kedai Rantau: naga hitam, napas api biru, aura api biru. 10 slot, total 10.000 keping.

| Slot | Nama | Harga |
|---|---|---|
| Layar | Layar Sayap Naga | 1.300 |
| Lambung | Lambung Sisik Obsidian | 1.300 |
| Haluan | Kepala Naga Hitam | 1.600 |
| Panji | Panji Cakar Naga | 600 |
| Aura | Aura Api Biru | 1.500 |
| Lambang | Cakar Penggenggam Api | 600 |
| Jejak | Jejak Api Biru | 700 |
| Meriam | Meriam Rahang Naga | 700 |
| Kedatangan | Pilar Api Biru | 800 |
| Penghuni | Penunggang Naga | 900 |

Lengkap 10 slot: kesaktian **Naga Langit Hitam** (naga bersayap terbang di atas kapal, sesekali menyembur api).

- **Uji GM dulu:** config `RupaNagaHitamOpen` = `0` (hanya FiturPenguji). `1` = semua pemain.
- Migrasi `0221-set-naga-hitam.sql` (idempoten; hanya menambah barang).
- Gambar `web/gambar/naga/` (±600 KB), diunduh hanya bila set ini dipakai atau dilihat. Dibuat `tools/render-naga.py`.
- Sudah diuji: tes terkait Kedai + 0099; potret kapal di Chrome komputer (siang, malam, kedatangan).
- Belum diuji: di HP (tampilan Kedai dan kelancaran animasi).
