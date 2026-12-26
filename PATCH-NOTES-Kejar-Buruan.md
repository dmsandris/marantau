# Patch Notes: Murka JD - Kejar Buruan (26 Des 2026)

Migrasi: `0250-jd-kejar.sql`. Bawaan **mati** (`JdKejarOn=0`, `JdKejarUji=0`).

## Untuk pemain
- Selama Papan Buruan belum tuntas, tiap pelayaran **TooGood → Panggung Agung** pasti dicegat perwira, walau batas kerusakan harian sudah habis.
- Kerusakan dari serangan tetap dibatasi pagar harian. Aus pelayaran biasa tetap berlaku.
- Kapten yang belum berizin: di jalan pulang dicegat, lalu kembali ke TooGood.
- Berhenti sendiri begitu target tercapai.

## Temuan
Sebelumnya pelayaran ke Panggung Agung tanpa izin tidak pernah dicegat (kapal dipulangkan sebelum cegatan diundi).

## Untuk GM
Panel GM → Event dan laga → **Kejar Buruan** → Mode uji, lalu Nyalakan.

## Sudah / belum diuji
- Sudah: `0250-jd-kejar` 3x, `0099`, tes JD dan GM terkait, build.
- Belum: suite penuh (CI), tampilan di HP, server asli.

## Lumbung Tengah diperkuat (`0251-jd-lumbung-tengah.sql`)
HP Lumbung Tengah dikali 3 (30.000 → 90.000). Persen di layar tidak berubah. Barat dan Timur tetap. Berlaku langsung saat deploy, tanpa tombol.
