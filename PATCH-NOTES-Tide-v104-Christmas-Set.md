# Patch Notes Tide v104 · Christmas Set (Kedai Rantau)

Enam rupa eksklusif musim Natal. Migrasi `0136-christmas-set.sql`. Barang **tidak dijual** di rak; di Kedai hanya tertulis **"Special Event Only"** (label kartu "Event"). Cara mendapatkannya (event Mr. Klaas) dikerjakan terpisah.

| Barang | Slot | Rarity |
|---|---|---|
| Layar Bintang Natal | layar | langka |
| Lambung Pita Kado | lambung | langka |
| Aura Salju Pertama | aura | langka |
| Jejak Kristal Es | jejak | langka |
| Lambang Cemara Berlampu | lambang | langka |
| Pak Salju | penghuni | agung |

Kesaktian Set **"Holly Night"** (keenam slot terpasang): bintang emas besar di atas tiang tertinggi; salju +8 butir; semua lampu set menyala serempak tiap 12 dtk; Pak Salju memegang lentera saat malam; malam hari lonceng emas berayun + gelombang cahaya tiap 45 dtk; siluet kereta terbang Rudooff melintas di langit tiap 40 dtk (malam).

## Klien (KedaiRupa.html)
- Layar: bintang kertas 8 sudut berlipat, untaian holly, salju tercetak (ter-cache); pendar + kilau ujung bintang bergiliran.
- Lambung: pita kado merah + simpul besar, 14 bohlam berkejar di kabel melengkung; glow hanya malam.
- Aura: salju berlapis (sepertiga di AURA_U, di belakang lambung), kristal 6 lengan berputar, salju di pucuk tiang.
- Jejak: keping es ter-cache (4 bentuk) memudar ke belakang + lapisan beku tipis.
- Lambang: cemara ter-cache (bak kayu, rumbai emas, bola hias, salju), 10 lampu berkelip, bintang puncak, 2 kado bergoyang saat laju.
- Pak Salju: dua sprite (leleh siang / beku malam) dipadukan menurut o.lanterns; lengan kanan melambai, syal berkibar mengikuti laju, tetes leleh siang, kilau es malam.
- Bintang yang bercahaya memakai warna mentah (tidak digelapkan malam).
- Kedai.html: EXCL "Special Event Only", label kartu "Event".

## Uji
test/0136-christmas-set.test.js: 6 item eksklusif, tidak bisa dibeli, 5 item belum sakti, 6 item = sakti `christmas`, migrasi 2x. Regresi 0131, 0126 hijau.
Galeri (seluruh adegan, 5 kapal): satu barang 0,51-0,68 ms/kapal; set lengkap + Holly Night 0,82-0,93 ms/kapal (batas 1,2); `?low=1` 0,85. Tanpa error konsol.

## Deploy
deploy-db (0136) lalu deploy-web. Aman dipasang sekarang: tidak ada pemain yang memiliki barang ini sampai event berjalan.
