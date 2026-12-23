# PATCH NOTES · Akademi Bintang & Naga Hitam dibuka (23 Des 2026)

- Set Akademi Bintang dan Set Naga Hitam (masing-masing 10 slot, 10.000 keping) kini tampil dan bisa dibeli semua pemain di Kedai Rantau.
- Migrasi `0222-buka-akademi-naga.sql`: menyetel `RupaAkademiBintangOpen` dan `RupaNagaHitamOpen` = `1`, sekali saja.
  Kalau GM menutupnya lagi (`0`), deploy berikutnya tidak membukanya kembali.
