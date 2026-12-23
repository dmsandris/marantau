# PATCH NOTES · Buru Mata-mata JD (0217)

*23 Des 2026. Quest singkat 24 Des. Konsep: claude/KONSEP-Buru-Mata-Mata-JD.md.*

## Untuk pemain (cara main sengaja tidak diumumkan)
- Gosip lapau: temui Kepala Intelijen Mare (Paman Ocid, Gedung Kubah).
- Empat mata-mata: 09.00, 11.00, 13.00, 15.00 WIB, masing-masing 45 menit.
- Petunjuk makin jelas tiap 10 menit lewat "surat Paman Ocid" dan jurnal di panel Misi.
- Tombol **Geledah** di Pasar, Galangan, Perpustakaan, Gudang. Salah: coba lagi 30 menit.
- Benar: kejar-kejaran singkat (tidak bisa suap, nego, tabrak; kalah tidak tenggelam).
- Daftar Pemburu (nama, poin) di em pe'er de pe'er.

## Untuk GM
- Hadiah per gelombang 1.200 / 800 / 500, sisanya 200. Akhir: Mata Elang 2.000 / 1.500 / 900, Tercepat 1.000, Paling Jeli 1.000. Cair otomatis sesudah 15.55 (saat ada pemain memuat game).
- Uji sebelum 09.00: akun GM berlayar ke em pe'er de pe'er, tekan "Saya cari". GM mendapat gelombang uji 45 menit (sekali), tidak dihitung dan tidak terlihat pemain.
- Lokasi diundi server saat gelombang mulai (tabel `game.mm_gelombang`).
- Matikan: config `MmOn` = 0. Jadwal: `MmGelombang`; lama: `MmMenit`; kunci: `MmKunciMenit`.

## Teknis
- Migrasi `0217-buru-matamata.sql` (tabel `mm_gelombang`, `mm_tangkap`; `api_mata`; key state `matamata`).
- Klien `web/src/BuruMataMata.html`; dua baris di `JavaScript.html` (layar tempur).
- Tes `test/0217-buru-matamata.test.js`.
