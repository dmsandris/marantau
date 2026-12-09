# Patch Notes - Asgard Hidup: Pustaka dan Dwarf (0146, 0147)

Hanya untuk kapten yang sudah menamatkan Saga 5 dan sedang di Asgard. Gerbang: `AsPustakaOpen`, `AsDwarfOpen` (default `0`; buka lewat `game.config` atau `FiturPenguji`).
Rancangan: `claude/KONSEP-Asgard-Hidup-6-Pulau.md`. Daftar buku: spreadsheet "Pustaka Asgard - Daftar Buku".

## Pustaka (0146)
- 33 buku tier `DG` ("Demi GOD") di 6 pulau (`s5_p1`..`s5_p6`): 6/6/5/6/5/5 buku, total 28.700.000 gold. Stat saja, tanpa efek khusus, eksklusif Asgard.
- Di Asgard hanya buku DG yang dijual; buku Mare tidak. Beli butuh tamat Saga 5 + gerbang terbuka. Rak Dalam tidak berlaku.
- `api_getLibrary` / `api_buyBook` dibungkus dan masuk daftar izin pagar seberang (`s5_rpc_izin`).
- `state.s5.as = { pustaka, dwarf, dotty }` untuk klien (hanya bila tamat).
- Klien: tombol Library dan "Pustaka" muncul lagi di enam pulau; penjaga baru (Bragitha, Tante Gerdana, Mbak Snotrani, Eirawati, Nyai Sagawati, Vorindah); lencana "Demi GOD".
- **Hermeezz (GOD) ditunda**, tidak ada di rilis ini.

## Dwarf (0147)
- Mpu Eitri (Himinbujang), Mpu Fjalar (Valhalalo), Mpu Alvis (Glamorheim): reparasi tetap 3x; **Lapis Rune** (serangan monster -25%) dan **Asah Tombak** (serangan kapalmu ke monster +25%), masing-masing 250.000 (`AsLapisHarga`, `AsAsahHarga`), berlaku sampai akhir hari game, boleh bersamaan.
- Dotty Kelana: bergilir `s5_p2` -> `s5_p3` -> `s5_p4` menurut hari game. **Tambal Darurat**: kondisi naik sampai 50% (`AsTambalPersen`), tarif 3x untuk bagian yang ditambal, 1x per hari game.
- Buff dinilai saat pencegatan monster terjadi (`voy_roll_encounter`): `atkPct` x0,75 dan `dmgTaken` x1,25. Tidak berlaku di Mare, bajak laut, atau Tony.
- Aturan C: di tiga Mpu, diskon `gd_ramuan` (-25%) dan `pa_insinyur` (-10%) diabaikan. Di Mare tetap berlaku.
- Tabel baru `as_buff`, `as_harian`; endpoint baru `api_asgard` (aksi `layanan`, `lapis`, `asah`, `tambal`).

## Tes
`test/0146-as-pustaka-dwarf.test.js` (JS=SQL): katalog, gerbang, tamat, tarif 3x, buff, Dotty, pagar.

## HUD
Ikon Lapis Rune / Asah Tombak di bilah sumber daya, hanya menampilkan sisa masa aktif (hitung mundur sampai akhir hari game). Kabar dari `state.s5.as.buff`.

## Belum
Hermeezz; mini game NPC baru; L1-L5. Stat buku DG tetap dihitung di Duel Lambung (keputusan pemilik, 9 Des 2026).
