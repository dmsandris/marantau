# PATCH NOTES: Perahu Satu Orang (30 Des 2026)

Empat Bentuk Kapal kecil di Kedai Rantau. **Tertutup untuk umum**: baru terlihat oleh akun di `FiturPenguji` (abuy).

| Perahu | Harga | Gerbang |
|---|---|---|
| Gondola Gerhana | 6.000 keping | `RupaGondolaOpen` |
| Sandeq Kilat | 6.000 keping | `RupaSandeqOpen` |
| Gagak Maut | 7.500 keping | `RupaGagakOpen` |
| Jet Bara | 7.500 keping | `RupaJetOpen` |

- Hanya tampilan, tidak mengubah kemampuan kapal. Isi gerbang '1' untuk membuka satu perahu ke semua pemain; migrasi 0277 tidak menimpanya.
- Ukurannya sekitar separuh kapal biasa di dermaga, laut, dan laga.
- Penghuni yang dibeli dikecilkan dan duduk di tempat kosong; panji bertiang pindah ke buritan perahu; hiasan haluan tidak digambar (sama seperti Rahang Palung).
- Percik haluan di laut kini mengikuti panjang perahu kecil.
- Gambar: `web/gambar/perahu/` (sekitar 2,1 MB untuk empat, diunduh hanya bila ada kapal yang memakainya), dibuat dengan `tools/render-perahu.py`.
- Tes: `test/0277-perahu-satu-orang.test.js`. Tes 0035 mengecualikan empat bentuk baru dari hitungan bentuk lama.
