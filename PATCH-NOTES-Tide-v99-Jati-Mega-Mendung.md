# Patch Notes Tide v99 · Set Jati Mega Mendung (Kedai Rantau, Batch 2)

Set Langka tanpa syarat, dibayar keping rantau. Migrasi `0128-jati-mega-mendung.sql`.

| Barang | Slot | Harga |
|---|---|---|
| Jati Ukir Sulur | lambung | 1.200 |
| Layar Mega Mendung | layar | 1.400 |
| Enggang Gading | haluan | 1.500 |
| Panji Lontar Sembilan | panji | 1.200 |
| Tabuhan Gamelan | kedatangan | 1.200 |

Kesaktian Set "Selendang Mendung" (otomatis saat kelima slot terpasang): dua gumpal awan lewat di belakang lambung (SAKTI_U), gerimis emas saat merapat.

## Klien (KedaiRupa.html)
- Lambung: relief sulur, pita prada, kilau prada lintas (hullSplit).
- Layar: dasar ter-cache, 6 lapis strip awan batik ter-cache (sprDrawQ) bergeser paralaks. Dibuat dengan satu strip selebar layar yang disambung dua kali.
- Enggang: sprite ter-cache, kepala menoleh +-3 derajat, kedip tiap 6 dtk.
- Panji Lontar: 9 pita berkibar dengan keterlambatan.
- Gamelan: tiga cincin emas + kelopak melati (NP, lowFx otomatis).
- SAIL_BASE dan SAIL_MINI diisi (layar tampil di kapal Bentuk).

## Penyimpangan dari spek
- Lambung memakai 4 panel sulur di antara 3 pita prada (spek: 5 panel; panel ke-3 bertabrakan dengan pita tengah).
- Strip awan selebar 1 layar (bukan 2x) yang disambung dua kali, hasil sama dengan memori lebih kecil.

## Uji
test/0128-jati-mega-mendung.test.js (5 item, nama set, 4 item belum sakti, 5 item sakti, beli ulang ditolak, migrasi dijalankan 2x).

---

# Patch Notes Tide v100 · Set Syahbandar Emas (Kedai Rantau, Batch 3)

Set Langka untuk saudagar golongan Pinisi ke atas (req `gol: 2`, hint "Untuk saudagar golongan Pinisi ke atas."). Migrasi `0129-syahbandar-emas.sql`.

| Barang | Slot | Harga |
|---|---|---|
| Mahoni Garis Emas | lambung | 1.400 |
| Brokat Saudagar | layar | 1.600 |
| Kuda Laut Emas | haluan | 1.400 |
| Panji Lambang Keluarga | panji | 1.200 |
| Karpet Merah | kedatangan | 1.400 |

Kesaktian "Tamu Agung": dua lentera kristal di tiang depan dan belakang dengan kilau bergantian; pelitur lambung +15% (siklus 6 dtk).

## Klien
- Lambung: pelitur mahoni, garis emas, 7 jendela berbingkai kuningan (menyala malam), pantulan pelitur lintas.
- Layar: damask + renda emas + monogram abstrak + pita anggur (ter-cache), kilau diagonal tiap 7 dtk.
- Kuda Laut: sprite ter-cache, sirip bergetar, gelembung.
- Panji Lambang Keluarga: perisai empat, jangkar dan dua kunci, rumbai ayun.
- Karpet Merah: menggelinding ke `dockPt` (fallback 40 px ke kanan), kelopak NP, bintang kilau.

## Uji
test/0129-syahbandar-emas.test.js (golongan 1 ditolak dengan hint Pinisi, golongan 2 bisa beli, set lengkap = sakti, migrasi 2x).

## Ukur (galeri, seluruh adegan)
Jati sekitar 0,34-0,51 ms/kapal, Syahbandar sekitar 0,33-0,37 ms/kapal, full set + sakti 0,75 ms/kapal (batas 1,2). Tanpa error konsol.

## Deploy
deploy-db (0128, 0129) lalu deploy-web. Cabang ini bertumpuk di atas #157 (v98): merge #157 dulu.
