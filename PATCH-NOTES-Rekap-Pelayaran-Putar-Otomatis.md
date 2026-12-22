# PATCH-NOTES Rekap Pelayaran 2026 · posisi kisah dan putar otomatis

## Isi
- Halaman "Kisah yang Sudah Kamu Tamatkan" diganti: posisi kisah utama (saga, quest, tamat atau sedang dijalani) dan "x dari 34 Sidequest ditemukan".
- Halaman berpindah sendiri tiap 7 detik. Ketuk kiri = kembali, kanan = lanjut, tahan atau gulir = jeda. Tombol Balik/Lanjut dibuang; titik halaman menjadi garis waktu.
- Kartu Kapten (ada tombol Unduh Poster) dan halaman terakhir tidak berpindah sendiri.

## Server
- Migrasi `0204-rekap-posisi.sql`: `game.rekap_hitung_c`, key `posisi`. Hanya baca; idempoten.
- Config: `RekapSideTotal` = 34 (termasuk sidequest dari masa sebelum pindah ke Supabase), `RekapSideIds`, `RekapSideKisah`.
- Yang dapat dihitung dari database sekarang paling banyak 14: 8 quest rahasia/veteran, Buku Pancing (nansy), 5 bab Kisah Lapau. JD dan event tidak dihitung.
- Perlu sudah berjalan sebelum pembekuan 31 Des.

## Tes
`0207-rekap-posisi`, `0200`, `0202`, `0203`, `0204`, `0206`, `0099` (3/3), build. Putar otomatis dan ketukan diuji di Chrome 360×640 dengan server tiruan. Belum diuji di HP asli.
