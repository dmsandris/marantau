# PATCH-NOTES · Rekap Pelayaran 2026 · PR 1 (server dasar)

*22 Des 2026 · migrasi `0200-rekap-dasar.sql` · tes `0200-rekap-dasar.test.js` · hanya server, tanpa perubahan klien.*

Gerbang `RekapOpen` = 0: tidak ada pemain biasa yang melihat apa pun. Akun di `FiturPenguji` (mis. `abuy`) bisa memanggil `api_rekap` untuk pratinjau.

## Isi
- **Config** (tidak menimpa nilai yang sudah ada): `RekapOpen`, `RekapTahun`, `RekapCutoff` (`2026-12-31 00:00:00+07` = akhir 30 Des WIB), `RekapTungguJd`, `RekapSembunyi`, `RekapKelilingMil`, `RekapTanggalTutup` (15 Januari 2027), `RekapLogSejak`.
- **Tabel** `game.rekap_snapshot` (per pemain, beku) dan `game.rekap_global` (Hall of Fame, diisi di PR 2). RLS aktif, tanpa grant ke pemain.
- **`game.rekap_hitung(pid, cutoff)`** (hanya baca, deterministik): profil, pelayaran (jumlah, jarak, kota unik, kota teratas, pelayaran terjauh, hari tersibuk), dagang (beli, jual, selisih kas, barang teratas), perbaikan. Hanya baris log dengan `ts < cutoff`; baris yang tak dikenal dilewati.
- **`game.rekap_status(pid)`** dan **`public.api_rekap`**: `['status']`, `['muat']`, `['dilihat']`, `['lengkap']`. Pemain selalu dari sesi, tidak pernah dari parameter. Sebelum cutoff hanya penguji yang bisa `muat` (pratinjau, tidak disimpan); sesudah cutoff snapshot dibuat sekali lalu beku.
- `auto` (undangan otomatis) benar bila Rekap terbuka, data sudah beku, belum pernah ditawarkan, dan `game.jd_global.selesai_at` terisi (atau `RekapTungguJd` = 0). Tidak memakai `jd_fase()`, yang kembali `off` sesudah `JdAkhir`.

## Batas yang disengaja
- **Laba tidak dihitung.** Log tidak memuat harga modal. Yang ditampilkan adalah *selisih kas dagang* (hasil jual dikurangi uang beli). Uji emas membandingkan total beli, jual, dan perbaikan dengan perubahan gold nyata dari `api_buy`, `api_sell`, `api_repairShip`.
- Log beli, jual, dan perbaikan baru ada sejak 29 Sep 2026; pelayaran sejak 26 Agu.
- Daftar nama kota tidak memuat kota rahasia (`hidden`) maupun pulau Asgard (`s5_*`); hanya jumlah kota unik yang menghitungnya.
- Jarak memakai satuan peta game (`voy_map_distance`). `RekapKelilingMil` = 0 berarti halaman keliling dunia disembunyikan sampai Sansan menentukan angkanya.

## Tidak disentuh
`api_getGameState`, `api_sell`, `api_buy`, `api_repairShip`, fungsi JD.

## Tes
Baru, ulang 3x (3/3): parser dan cutoff dengan data sintetis (baris tepat di cutoff tidak masuk), uji emas aksi sungguhan, kota rahasia dan Asgard tidak disebut, gerbang dan pratinjau, snapshot beku, isolasi pemain, syarat `auto`, pemain tanpa log, migrasi idempoten dan tidak menimpa config. Perusakan sengaja (`<` jadi `<=` pada cutoff) tertangkap. Regresi: `0099_idempotent` lulus. Belum: suite penuh (tugas CI).
Ukur di VPS (hanya baca, pemain log terbanyak, 99 ribu baris): satu pemindaian sekitar 130 ms; satu `rekap_hitung` penuh diperkirakan di bawah 1,5 dtk.

## Berikutnya
PR 2: tempur, duel, pancing, quest, Hall of Fame, `bekukan`, grant `mt_ops_ro`.
