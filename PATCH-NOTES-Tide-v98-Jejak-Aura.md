# Patch Notes Tide v98 · Jejak & Aura lepas (Kedai Rantau, Batch 1)

Enam barang lepas baru di Kedai Rantau (bayar keping rantau saja). Migrasi `0127-jejak-aura-lepas.sql`.

| Barang | Slot | Rarity | Harga | Syarat |
|---|---|---|---|---|
| Jejak Sapuan Kuas | jejak | langka | 1.400 | - |
| Jejak Kunang Laut | jejak | langka | 1.600 | - |
| Jejak Pita Sutra Merah | jejak | biasa | 1.000 | - |
| Lentera Sentir Perunggu | aura | biasa | 1.000 | - |
| Lentera Tujuh Api Obor | aura | langka | 1.500 | Juara Turnamen Obor (obor, mk_step>=30) |
| Rasi Gubug Penceng | aura | agung | 1.800 | Menamatkan Saga 4 (mahkota, mk_step>=40) |

## Klien (KedaiRupa.html)
- Semua animasi dari g.t, partikel lewat NP() (turun otomatis di lowFx), dilewati saat refleksi (kecuali halo samar Sentir).
- Sentir: sprite tudung/kaca di-cache lewat sprDrawQ, api dan halo hidup, ayun +-5 derajat.
- Tujuh Obor: tujuh nyala mengorbit di atas tiang tertinggi, ekor 3 titik, pantulan jingga di dek saat malam.
- Gubug Penceng: lima bintang, garis menyala berurutan (siklus 8 dtk), bintang jatuh tiap 20 dtk, samar di siang.
- Galeri: slot jejak dirender skala 0.5 agar buntut terlihat utuh.

## Server
- 6 baris kd_items (idempotent, on conflict do update); syarat dan hint lewat kolom req.

## Uji
- test/0127-jejak-aura-lepas.test.js; regresi 0126, 0125, 0121, 0120, 0034, 0032 hijau.
- Galeri: tanpa error konsol; sekitar 0.33 ms/kapal (seluruh adegan galeri, bukan per barang), mode ?low=1 stabil.

## Deploy
deploy-db (0127) lalu deploy-web.
