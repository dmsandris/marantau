# PATCH NOTES · Perintah Darurat Istana (0218)

*23 Des 2026. Quest singkat 24 dan 25 Des. Konsep: claude/KONSEP-Perintah-Darurat-Istana.md.*

## Untuk pemain
- Gosip lapau mulai 24 Des 08.00: Ratu memanggil kembali para captain.
- Pesanan diumumkan Ratu Marlya hanya di Marie Regal (kartu otomatis, juga di panel Misi).
- Serahkan penuh dari palka kepada gubernur di pulau tujuan. Barang habis, tanpa gold.
- Lima tercepat: 1.000 / 800 / 600 / 400 / 250 Keping Rantau, dibayar langsung.
- Tiga kali tercepat pertama: tambahan 1.500 (sekali).
- Daftar Jasa Istana di Marie Regal. Quest ini tidak menulis ke chat.

## Jadwal (WIB)
- 24 Des: 10, 12, 14, 16, 20. Barang: Tuak, Arak, Besi, Mesiu, Senjata.
- 25 Des: 08, 11, 12, 16, 20. Barang: Beras, Gula, Besi, Mesiu, Senjata.
- Tiap pesanan 60 menit atau sampai 5 kapten. Jumlah 200-400 (kelipatan 50). Tujuan diundi dari 6 pulau utama.

## Untuk GM
- Uji sebelum 24 Des 10.00: berlayar ke Marie Regal, pesanan uji (200 barang) muncul. Barang benar-benar terpakai, tanpa hadiah.
- Matikan: config `PdOn` = 0. Jadwal: `PdJadwal`; barang: `PdBarang1`/`PdBarang2`; lama: `PdMenit`; gosip mulai: `PdGosip`.

## Teknis
- Migrasi `0218-perintah-darurat.sql` (tabel `pd_pesanan`, `pd_tahu`, `pd_antar`; `api_perintah`; key state `perintah`).
- Klien `web/src/PerintahDarurat.html`. Tes `test/0218-perintah-darurat.test.js`.
- Terpisah dari Panggilan Ratu Marlya (0213).

## Ikut di PR yang sama (0219)
- Panggilan Ratu Marlya ditutup **23 Des 23.59** (sebelumnya 24 Des). Tiga teratas dibayar otomatis sesudahnya. Merge sebelum jam itu.
- Perintah Darurat sepenuhnya otomatis: tidak ada yang perlu dibuka atau ditutup dari menu GM.
