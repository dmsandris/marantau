# Patch Notes Tide v102 · Set Bandar Ungu Mutiara (Kedai Rantau, Batch 5)

Set tamu tetap Kasino Mutiara, dibayar keping rantau. Migrasi `0131-bandar-ungu-mutiara.sql`.

## Gerbang "Tamu Kasino Mutiara"
- Syarat (server, `kd_req_ok` kunci `kasino`): >= 60 ronde `settled` di >= 3 meja berbeda, menang atau kalah, berapa pun taruhannya. Ambang dari config `KdKasinoRonde` (60) dan `KdKasinoMeja` (3).
- Ronde `active` dan `expired` tidak dihitung.
- Fungsi baru: `game.tj_kasino(pid)` -> `{ronde, meja}`, `game.tj_kasino_ok(pid)` (menggantikan stub dari 0126).
- `ks_status` dibungkus (`ks_status_bu`): status panel kasino (api_kasino) kini memuat `tamu`; getGameState tetap hanya {on:true}. Tidak menyentuh Edge, kuota, atau bayaran.
- Tanda Jasa klien `ks_tamu` (Kasino.html) hanya memajang progres dari angka server.

## Barang
| Barang | Slot | Rarity | Harga |
|---|---|---|---|
| Layar Wajik dan Sekop | layar | agung | 1.800 |
| Meja Beludru | lambung | agung | 1.800 |
| Kartu Mengorbit | aura | legenda | 3.000 |
| Dadu Melayang | lambang | agung | 2.000 |
| Kilau Kasino | jejak | agung | 1.200 |
| Kocokan Terakhir | kedatangan | agung | 1.400 |

Kesaktian "Kartu Terpilih" (set lengkap): kartu orbit melambat 0,6x, tiap 12 dtk satu kartu berhenti di depan sebagai A sekop (1,8x, cahaya ungu).

## Klien (KedaiRupa.html)
- Sprite kartu (8 muka + punggung), dadu, dan angka "21" dibakar sekali lewat sprDrawQ; suit digambar dari kurva (suitPath), bukan huruf font.
- Kartu Mengorbit: AURA_U (separuh jauh + kabut ungu + gelombang denyut) dan AURA (separuh dekat); dilewati saat refleksi.
- Layar: kisi wajik ter-cache, wajik dan sekop berbalik tiap 8 dtk. SAIL_BASE dan SAIL_MINI diisi.
- Meja Beludru: 12 bohlam berkejar; glowDot hanya saat malam.

## Uji
test/0131-bandar-ungu-mutiara.test.js: atribut 6 item; hanya `settled` dihitung (expired/active tidak); 70 ronde di 2 meja belum lolos, 3 meja lolos; 59 ronde belum; menang dan kalah dihitung sama; set lengkap = sakti; `ks_status` memuat `tamu`; migrasi 2x.
Galeri: tanpa error konsol; sekitar 0,36-0,39 ms/kapal untuk satu barang, 0,60 ms/kapal set lengkap (seluruh adegan galeri).

## Deploy
deploy-db (0131) lalu deploy-web. Bertumpuk di atas #157, #158, #162: merge ketiganya dulu.
