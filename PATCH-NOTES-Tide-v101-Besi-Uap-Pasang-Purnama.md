# Patch Notes Tide v101 · Besi Uap Dok Karat + Pasang Purnama (Kedai Rantau, Batch 4)

Dua set Agung (10 barang), dibayar keping rantau. Migrasi `0130-besi-uap-pasang-purnama.sql`.

## Set Besi Uap Dok Karat (req `mahkota`: tersembunyi sampai Saga 4 tamat)
| Barang | Slot | Harga |
|---|---|---|
| Pelat Keling Baja | lambung | 1.800 |
| Kipas Bilah Tembaga | layar | 1.800 |
| Gigi Pemecah Ombak | haluan | 1.800 |
| Cerobong dan Gigi Kait | lambang | 1.800 |
| Peluit Uap Dermaga | kedatangan | 1.800 |

Kesaktian "Tekanan Penuh": jarum manometer naik tiap 8 dtk; saat penuh keempat katup lambung menyembur bersamaan, roda haluan berputar 2x, cerobong menyembur ekstra.

## Set Pasang Purnama (req `ikan`: terkunci + petunjuk sampai Buku Ikan lengkap)
| Barang | Slot | Harga |
|---|---|---|
| Pari Manta | haluan | 2.000 |
| Karang Hidup | lambung | 1.800 |
| Riak Bulan | layar | 1.800 |
| Cincin Pasang | aura | 1.800 |
| Pasang Naik | kedatangan | 1.600 |

Kesaktian "Bulan Menuntun" (SAKTI_U): pantulan bulan dan jalur perak di belakang kapal, tiga kunang laut mengiring.

## Klien (KedaiRupa.html)
- Uap memakai bulatan polos (tanpa gradien); roda gigi dan cerobong ter-cache lewat sprDrawQ, berputar lewat rotasi.
- Kipas tembaga: tujuh bilah, satu sprite dipakai ulang tujuh kali, ayunan mengikuti g.mv.
- Cincin Pasang memakai AURA_U (setengah jauh, di belakang lambung) dan AURA (setengah dekat).
- Pasang Naik memakai LIFT (kapal terangkat sampai 6 px) dari Batch 0.
- SAIL_BASE dan SAIL_MINI diisi untuk kedua layar.
- Pari Manta diskalakan 1,55x (spek: 1x) karena tidak terbaca di malam hari.

## Uji
test/0130-besi-uap-pasang-purnama.test.js: 10 item Agung, nama set, besi uap tersembunyi lalu muncul setelah mk_step 40, pasang purnama terkunci dengan petunjuk saat buku ikan kurang satu lalu terbuka saat lengkap, dua kesaktian, migrasi 2x.
Galeri: tanpa error konsol; sekitar 0,42-0,50 ms/kapal untuk satu barang, 0,73 ms/kapal set lengkap + kesaktian (seluruh adegan galeri).

## Deploy
deploy-db (0130) lalu deploy-web. Cabang bertumpuk di atas #157 dan #158: merge keduanya dulu.
