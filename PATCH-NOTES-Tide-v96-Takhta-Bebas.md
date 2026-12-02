# Tide v96 · Set Takhta Bebas · Penumbang Mahkota

Hadiah tamat Q22 (Mahkota Karam), enam rupa Legenda khusus, TIDAK dijual di Kedai (price 0, exclusive). Konsep: `KONSEP-Kedai-Rantau-Update-Besar-Rupa-Prestise.md`.

## Isi
| Slot | Id | Nama |
|---|---|---|
| Layar | layar_takhta_bebas | Layar Takhta Bebas (hitam, retak emas berdenyut, Mahkota Karam, Stempel Patah, nomor penamat) |
| Lambung | lambung_takhta | Lunas Rantai Putus |
| Haluan | haluan_mahkota_retak | Mahkota Retak (varian: Dihancurkan = belahan renggang; Jam Agung = mahkota utuh + cincin jam) |
| Jejak | jejak_rantai_tenggelam | Rantai Tenggelam |
| Aura | aura_lentera_dorus | Lentera Ki Dorus |
| Kedatangan | datang_teluk_berangin | Teluk Berangin |
| Kesaktian | takhta_bebas | Takhta Kosong (6 rupa terpasang) |

## Server (migrasi 0125)
- Trigger pada `player_quests` saat `mahkota2` tamat: beri 6 rupa; pemain yang sudah tamat dapat otomatis (retroaktif).
- `game.tk_nomor` = urutan penamat; `kd_visual` memuat `tk: {n, v}` agar kapten lain melihatnya.
- Varian haluan dari pilihan akhir (`hancurkan` / `ocid`).

## Klien (KedaiRupa.html)
- Bagian diam (kain, mahkota, rantai, nomor, lambung, lunas) di-cache `texDraw`; yang hidup: urat retakan, kilau, 3-6 serpih, 3 mata rantai.
- Partikel lewat `NP()` (menipis di lowFx); aura/jejak/kedatangan dilewati saat refleksi.
- Terukur di galeri: sekitar 0,4-1,1 ms per kapal.
- `SceneEngine`: `g.n` (nomor penamat) diteruskan ke layar. Galeri kapal: set `takhta_bebas` + parameter `?tk=ocid`.

## Tes
`node test/0125-takhta-bebas.test.js` (item, idempoten, trigger, nomor, retroaktif, kesaktian, tidak bisa dibeli).

## Deploy
deploy-db (0125) + deploy-web.
