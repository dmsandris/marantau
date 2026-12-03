# Patch Notes · Event Natal "Tamu Berjubah Merah dari Balik Kabut" (event_klaas_nusantara)

Migrasi `0137-event-klaas.sql`. Klien `EventKlaas.html` (kartu & alur) + `CinemaKlaas.html` (sinematik). Bergantung pada Christmas Set (0136, PR #172).

## Jadwal (tanggal server WIB, config)
| Fase | Tanggal | Isi |
|---|---|---|
| Rumor | 5–9 Des | Gosip lapau bertahap (5–6: Bayangan di Atas Awan · 7–9: Gerobak di Atas Ombak) |
| Quest aktif | 10–25 Des | Gosip "Terdampar di Kepulauan Gading" (10–24), penutup (25 + 3 hari) |
| Selesai | 26 Des → | Aksi ditolak, hadiah tetap milik |
Config: `KlaasOn` (sakelar darurat), `KlaasMulai`, `KlaasQuest`, `KlaasAkhir`, `KlaasEmasTgl`, `KlaasEmasLempar` (15).

## Aturan
- Khusus pemain yang sudah membuka **Gading Island**. Pemain lain hanya mendengar gosip.
- **Tanpa jurnal, tanpa penanda, tanpa Tanda Jasa.** Peti hanya muncul bila pemain menekan **"Tanya soal barang aneh"** di lapau. Tombol ini ada di **semua lapau** (selain Gading), jadi lokasinya tidak bocor; lapau yang tidak menyimpan peti menjawab sambil lalu.
- Lima Peti Klaas (barter dipotong persis dari palka):
  | Peti | Lapau | Tokoh | Tukar |
  |---|---|---|---|
  | Merah | Sunda Empire | Mas Bhims | 6 JackDaniels |
  | Biru | Skitraw | Uni Ros | 11 Gaharu |
  | Hitam | Bjorneo | Nenek Ulin | 12 Sarang Walet |
  | Hijau | IKN | Anak-anak Kamp Pemulung | 77 Senjata (benih branch story: `data.hijauIkn`, `hijauSenjata`) |
  | Emas | Pancingan malam di dermaga mana pun | – | Hanya tanggal 11, 13, 15, 17, 19, 21, 23, 25 Des; keluar **persis di lemparan ke-15** malam itu |
- Peti Emas: lemparan malam pada tanggal valid dihitung di server; lemparan ke-15 ditandai, hasil reel-nya (dapat atau lepas) membawa peti. Bila cast bertanda ditinggal (panel ditutup), tanda pindah ke lemparan berikutnya. Sekali per pemain.
- Penyerahan ke Mr. Klaas (Rumah Mahjong, Gading), satu per satu atau sekaligus, setelah bertemu dulu. Hadiah Christmas Set bertahap: 1 Lambung · 2 Aura · 3 Jejak · 4 Lambang · 5 Layar + Pak Salju (+ Holly Night).
- Peti yang belum diserahkan saat event usai ikut hilang; Mr. Klaas & Cik Lili mengingatkan mulai 3 hari terakhir.

## Klien (standar Saga 5)
- Kartu: **S5Kartu** (halaman ±4, ketik ≤1,2 dtk, Lanjut/Tutup, tombol aksi menutup kartu lalu memulai sinematik).
- Sinematik layar penuh **MTCine** + keterangan, **Lewati setelah 1 dtk**, sekali tayang per kapten (kunci `mt_seen_klaas_*`, ikut Buku Adegan), adegan berpindah mengikuti keterangan:
  - `kl_temu` (kedatangan pertama di Rumah Mahjong): Dermaga Lampion malam, kereta & Rudooff dengan lentera padam, **salju turun hanya di atas kereta**.
  - `kl_emas`: Peti Klaas Emas naik dari laut malam, bercahaya.
  - `kl_pulang` (penutup): bintang penunjuk menyalakan lentera Rudooff → kereta melaju di atas ombak → terangkat, aurora, salju turun di Gading.
- Gosip lapau mengikuti `state.klaas.gosip` dari server.
- Fishing.html: kait `klaasEmas` pada hasil reel.

## Server
- `api_klaas(['status'|'temu'|'ambil', warna|'serah'])`, `klaas_view` (key `klaas` di getGameState hanya selama musim), pembungkus `api_mgFishCast`/`api_mgFishReel` (suffix `_kl`, guard rerun).
- Stub `klaas_view` di 0001b, sisipan state di 0010.

## Uji
`test/0137-event-klaas.test.js`: fase & gosip per tanggal, sakelar, gerbang Gading, kota/jumlah barter, serah sebelum bertemu ditolak, hadiah bertahap, benih peti hijau, Peti Emas (bukan tanggal valid, siang, lemparan 1–14, ke-15 dibawa ke cast berikutnya, hanya sekali), set lengkap = Holly Night, event selesai.
Regresi hijau: 0013 mancing, 0022 Barsati, 0071 Surat Pulang, 0083 Legenda, 0088 Buku Adegan, 0104 Kasino, 0133 Nansy, 0136 Christmas.

## Belum
- Ringkasan event di Panel Ops (peserta, peti per warna) belum dibuat.

## Deploy
Merge #172 dulu. Lalu deploy-db (0137) + deploy-web **paling lambat 4 Des** agar gosip 5 Des tampil.
