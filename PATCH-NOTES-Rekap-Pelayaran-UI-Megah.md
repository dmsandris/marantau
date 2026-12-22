# PATCH-NOTES Rekap Pelayaran 2026 · tampilan megah

Hanya klien (tanpa migrasi, tanpa perubahan data atau isi halaman).

## Isi
- Latar laut dan langit hidup per bab (renderer game `MTSky`, armada jauh di cakrawala), bingkai emas berukir, bara emas yang naik pelan.
- Lencana bergambar di tiap bab, judul dan angka bergradasi emas, angka utama diapit daun laurel dan menghitung naik.
- Plakat angka, daftar bermedali emas/perak/perunggu dengan batang perbandingan, surat penutup di perkamen bersegel.
- Poster PNG: bingkai berukir, judul dan nama bergradasi emas, plakat angka berbingkai.
- `web/src/RekapHias.html` berdiri sendiri; bila gagal, rekap tetap tampil dengan gaya lama. Gerak dimatikan bila perangkat meminta `prefers-reduced-motion`.

## Tes
`0206-rekap-hias` (3/3), `0203-rekap-klien` (3/3), `0204-rekap-kapal` (3/3), build. Dirender di Chrome 360×740 dengan data akun abuy. Belum diuji di HP asli.
