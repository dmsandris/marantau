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

## Arah visual: kemewahan kerajaan musim dingin
Palet: beludru merah anggur, emas berfaset (gradien 5 titik), zamrud berpernis, bulu ermine, mutiara gading, lampu putih-hangat (bukan warna-warni).

## Klien (KedaiRupa.html)
- **Layar Bintang Natal:** beludru merah anggur berkilap, damask benang emas, bintang emas berfaset 8 sudut dalam cincin emas bertabur 16 mutiara + pancaran tipis, bingkai emas ganda, untaian cemara dengan bola hias & pita beludru, tepi **bulu ermine** berbintik. Pendar, kilau ujung bintang, sapuan kilau diagonal tiap 6,5 dtk.
- **Lambung Pita Kado:** zamrud berpernis, ukiran sulur barok emas, lis emas atas & garis air, paku wajik emas, pita beludru berlis emas, **medali bintang emas bertabur mutiara** di tengah, simpul satin besar berpotongan V, untaian cemara dengan mutiara emas di kait, 16 lampu putih-hangat; kilau berjalan di lis emas tiap 7 dtk.
- **Aura Salju Pertama:** salju berlapis (sepertiga di belakang lambung), kristal 6 lengan, salju di pucuk tiang, **serbuk emas** melayang naik, embun beku berpendar di garis air saat malam.
- **Jejak Kristal Es:** keping es berkilau + aliran serbuk emas.
- **Lambang Cemara Berlampu:** cemara agung 4 susun dalam **guci emas** berpita beludru, pita emas melilit, 11 bola hias (emas/merah/gading), 14 lampu hangat, **bintang emas berpancar** berputar pelan, tiga kado mewah.
- **Pak Salju:** tuan salju **bertopi tinggi hitam** berpita beludru + gesper emas + ranting holly, **monokel emas**, kancing emas, syal beludru berumbai emas, **lentera emas** di tangan kiri (menyala malam). Meleleh siang, membeku berkilau malam.
- **Holly Night:** **pancaran cahaya agung** berputar di bintang utama, hujan serbuk emas, **aurora** (tirai hijau-toska-ungu) di belakang kapal saat malam, lonceng emas + gelombang cahaya, kereta Rudooff dengan jejak kilau emas.
- Bintang & cahaya memakai warna mentah (tidak digelapkan malam).
- Kedai.html: EXCL "Special Event Only", label kartu "Event".

## Uji
test/0136-christmas-set.test.js: 6 item eksklusif, tidak bisa dibeli, 5 item belum sakti, 6 item = sakti `christmas`, migrasi 2x. Regresi 0131, 0126 hijau.
Galeri (seluruh adegan, 5 kapal): satu barang 0,46-0,64 ms/kapal; set lengkap + Holly Night 0,78-1,1 ms/kapal (batas 1,2; Bandar Ungu di putaran yang sama sekitar 0,72). Angka galeri berfluktuasi ±0,3 ms antar putaran; diukur selang-seling dengan set lain. Tanpa error konsol.

## Deploy
deploy-db (0136) lalu deploy-web. Aman dipasang sekarang: tidak ada pemain yang memiliki barang ini sampai event berjalan.
