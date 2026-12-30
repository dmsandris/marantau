# PATCH NOTES: Rupa Lucu (30 Des 2026)

Enam rupa baru di Kedai Rantau, terbuka untuk semua pemain sejak dipasang.

| Rupa | Slot | Harga |
|---|---|---|
| Kapibara Berendam | Penghuni | 2.500 keping |
| Barisan Anak Bebek | Penghuni | 2.500 keping |
| Berang-berang Kembar | Penghuni | 2.500 keping |
| Taman Kupu-kupu | Aura | 1.800 keping |
| Awan Permen | Aura | 1.800 keping |
| Surat Cinta | Aura | 1.800 keping |

- Hanya hiasan, tidak menambah kemampuan kapal.
- Gerbang: `RupaLucuOpen` = '1' (0275). Isi '0' untuk menutup keenamnya; deploy berikutnya tidak membukanya lagi.
- Gambar: `web/gambar/lucu/` (sekitar 0,5 MB), dibuat dengan `tools/render-lucu.py`.
- Kartu Kedai: aura diperkecil agar seluruh putarannya terlihat; kartu penghuni menyorot dek.
- Tes: `test/0275-rupa-lucu.test.js`. Tes 0035 mengecualikan tiga penghuni baru dari hitungan penghuni lama.
