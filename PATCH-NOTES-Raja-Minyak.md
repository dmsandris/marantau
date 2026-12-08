# PATCH NOTES — Raja Minyak · Jalur Utara (quest sekali seumur server)

*8 Des 2026 · branch `rm-raja-minyak` · konsep: `claude/KONSEP-Quest-Raja-Minyak-Jhonpeace-Dandy.md` (v3)*
*Gerbang `RmOpen = 0` saat merge. Uji dulu dengan Gladi GM, lalu buka.*

## Untuk pemain
- **Pemicu (rahasia):** saat Oli Hitam dihentikan GM, kapten yang berlayar **Zentul → Marie Regal** lalu membuka **Lapau** mendengar laporan K-11. Kapten pertama yang menekan tombol menjadi **Kapten Utama**; tidak ada kapten lain yang bisa memicunya selama ia memegang quest.
- **Langkah 1–6** (kartu standar Saga 5): K-11 → Mas Bhims (Lapau Sunda) → Bang Togar (Galangan FreeYork) → 20 JackDaniels → zafachmie (Balai Gubernur TooGood) → Ratu Marlya (Istana Marie Regal). Sinematik **Genderang Moramora** (pelikan), kabut terbuka, chat dunia (tanpa nama musuh/hadiah).
- **Kabut Genderang** (titik laut di atas Otoland): Papan Armada 6–8 kapten. Pengikut: Sowtour terbuka + ≥ 20 Tanda Jasa. Kapten Utama bisa menabuh genderang lagi (tiap 30 menit), mengeluarkan anggota, lalu **SERBU BERSAMA**.
- **Tenggat Kapten Utama 48 jam** sejak langkah 1 (hitung mundur di jurnal & papan). Lewat = dilepas, dihitung kalah, tanpa pindah kota.
- **Sinematik iring-iringan** (14 dtk, serentak di semua layar, kapal sesuai rupa masing-masing), lalu **langsung tempur**. Markas tidak ditampilkan.
- **Pertempuran Jalur Utara** (arena 6.800 × 4.600, 15 menit): Jhonpeace dandy 90.000 HP (damage ×2), 4 admiral 15.000, 10 pasukan 800. Menang hanya bila **ke-15 kapal tenggelam**. Fase: Tembok Admiral (kapal induk ×0,5 selama ≥2 admiral hidup) → Murka Utara (<60%) → Kepala Naga (<25%, meriam +25% 20 dtk) → Pertaruhan Terakhir (menit 12, sisa musuh ke tengah). HUD "Musuh tersisa n/15", panah & titik merah saat ≤3 tersisa, peta kecil. Meriam Warlord ×5 berlaku.
- **Menang:** semua peserta pindah ke **TooGood** (server) → sinematik pulang → epilog khusus Kapten Utama → kartu **Pembagian di Dermaga** (tanpa tenggat). Utama: tanda jasa *Raja Minyak*, 20 Oli, 2.000 Keping, **Lot Raja Minyak** di Pasar Zentul (10 lot/hari nyata, persis Hak Lot, tetap jalan walau Oli dihentikan). Pengikut: 10 Oli, 250.000 gold, 250 Keping. Oli yang tak muat dititipkan.
- **Kalah:** semua peserta pindah ke **Sowtour**, kapal 5% kondisi; Kapten Utama tercoret; pemicu terbuka lagi untuk kapten lain (mantan Utama boleh ikut sebagai pengikut).

## Untuk GM
- Panel GM → **Raja Minyak (Jalur Utara)**: status, Kapten Utama, tenggat, tercoret, armada; **Gladi** (uji pribadi: tidak menyentuh dunia, tanpa hadiah, minimal 1 kapten, sisanya *Kapten Bayangan* AI); lompat langkah; **pratinjau** keempat sinematik; Lepas Kapten Utama.
- SQL: `select game.admin_rm('status' | 'batal' | 'reset');`
- Oli Hitam **tidak** dibuka otomatis setelah menang (dibuka GM dari bagian Kelangkaan).

## Teknis
- Migrasi `0139-raja-minyak.sql`: `rm_global` (satu baris), `rm_jejak`, `rm_armada`, `rm_anggota`, `rm_lot`; `api_rm` (`maju`, `gabung/keluar/siap/keluarkan/genderang/serbu`, `arena/hit/lihat`, `terima/titip`, `lot`, `gm_*`). Kait (akhiran `_rm`): `spot_city`, `city_flavor`, `city_open`, `player_unlocks`, `quest_arrival_redirect`, `quest_on_sail`, `th_sail_guard`. `SideQuestIds` + `rm`. Kota `rm_kabut` (110, 18), `CitiesVersion = 13-kabut-genderang`. Key state `rm` di `0010_state.sql` (hanya untuk yang terlibat).
- **Arena:** gerak & salvo musuh deterministik dari benih + jam server (sama di semua layar, tanpa tuan rumah). HP musuh, Black Pearl (DPS server), Tembok Admiral, waktu, menang/kalah, dan pindah kota di server. Laporan damage tiap 2 dtk dipagari DPS per kapal. Posisi kapten lewat Realtime `rm:<id>` (kebijakan `marantau kirim rm`, juga di `tools/vps/fixups-vps.sql`) + cadangan posisi di laporan RPC.
- **Angka tempur** di `game.config` (`RmDmgKu` 88, `RmHpKapten` 3000, `RmDmgPasukan` 22, `RmDmgAdmiral` 36, `RmDmgUtama` 42 ×`RmUtamaKali` 2, `RmPearlDps` 30, dll.), dikalibrasi `tools/sim-rm.js` (AI 8 kapten tanpa Warlord menang ±83% dalam ±10,5 mnt; 6 kapten tanpa Warlord ±17%; dengan 1 Warlord ±100%). Pemain sungguhan lebih lambat dari AI: pantau hasil pertama, ubah config tanpa deploy bila perlu.
- **Sinematik** (`CinemaRm.html`): `rm_pelikan`, `rm_iring`, `rm_pulang`, `rm_kalah` + scene titik laut. Penanda `mt_seen_rm_*:<username>` (Buku Adegan). Kapal digambar per-kapal dalam try/catch (gagal = siluet). Iring-iringan dijadwalkan jam server; terlambat = langsung ke arena; penjaga waktu menutup sinematik tanpa menulis penanda. Kapalmu kebal sampai 3 dtk setelah sinematik.
- File klien: `RajaMinyak.html` (cerita, papan, alur hasil, lot, Panel GM, tanda jasa dari state server), `ArenaUtara.html` (arena + inti simulasi), `CinemaRm.html`.
- Tes `test/0139-raja-minyak.test.js`: gerbang, balapan pemicu, langkah + JackDaniels, kabut & syarat pengikut, lobi (min 6, siap, berlayar = keluar), serbu, Realtime hanya anggota, pagar DPS, HP tidak naik, menang → TooGood + hadiah + titipan + lot, tidak terpicu lagi, tenggat 48 jam, tercoret, kalah → Sowtour 5%, mantan Utama ikut, Gladi tanpa hadiah & tanpa mengubah dunia.
- Uji browser (devserver + Chrome, 1366 px & 400 px): langkah 1 & 6, sinematik pelikan, papan 2 kapten, serbu, iring-iringan di dua layar, arena (posisi lewat jalur cadangan), menang → pulang → epilog → hadiah kedua kapten, Gladi kalah → Sowtour.

## Penyesuaian 1 (migrasi 0140) — musuh lebih keras, hasil langsung sinematik
- **Serangan musuh diperkuat** (hasil Gladi GM Abuy: menang di 344 dtk, HP sisa 2166 — terlalu mudah): `RmDmgPasukan` 22→**40**, `RmDmgAdmiral` 36→**64**, `RmDmgUtama` 42→**70** (×2 kapal utama). Migrasi hanya mengubah nilai yang masih bawaan; kalau GM sudah mengubah manual, nilainya tidak ditimpa. HP tidak berubah.
- Simulasi AI (`tools/sim-rm.js`): 8 kapten tanpa/1 Warlord ±0%, 2 Warlord ±83%, 4 Warlord ±100%; 6 kapten 2 Warlord ±50%. Artinya armada wajib punya inti Warlord. Bila terlalu berat, turunkan lewat config (mis. 32/52/58: 8 kapten 1 Warlord ±67%).
- **Menang/kalah langsung sinematik:** begitu tombol akhir arena ditekan, layar ditutup tirai hitam lalu `rm_pulang`/`rm_kalah` diputar seketika; state TooGood/Sowtour baru dimuat sesudah sinematik selesai, jadi tidak ada tampilan pelabuhan sebelum sinematik. Jalur masuk ulang (relogin) sama: tirai dulu, sinematik, baru kartu hadiah/hasil.

## Perbaikan: kartu K-11 tidak muncul untuk pemain yang sedang menjalani Saga 5
- Penyebab: klien Raja Minyak mengalah pada S5 bila pemain *punya* progres S5 (`S5M.aktif()` = ada `state.s5`), bukan bila kartu S5 sedang tampil. Pemain S5 aktif (mis. langkah 29) tidak pernah melihat kartu Raja Minyak di bangunan mana pun.
- Perbaikan: Raja Minyak hanya mengalah bila kartu Saga 5 sedang tampil di panel yang sama.

## Perbaikan: kartu Ratu Marlya (langkah 6) tidak muncul bagi veteran Perang Genderang
- Penyebab: Warwerwor mengganti panel Misi Marie Regal dengan "Istana Hening" dan menyetel `currentPanel = 'tasks'` sesudah modal dirender, sehingga kait `setModal_` Raja Minyak tidak terpanggil.
- Perbaikan: sesudah `openPanel` untuk Lapau/Galangan/Misi, Raja Minyak memasang kartunya bila belum ada (tanpa dobel).

## Perbaikan sinkron tempur (0144) — kapten lain tampak diam
- **Akar masalah (tempur 8 Des, 16:41 WIB):** log Realtime `MessagePerSecondRateLimitReached` 23 dtk setelah tempur mulai. Batas bawaan self-host 100 pesan/dtk untuk seluruh server; 8 kapten × 5 siaran/dtk × 7 penerima ≈ 320. Siaran posisi berhenti, klien jatuh ke cadangan 2 dtk dan tebakan posisi dibekukan setelah 1,5 dtk → kapal tampak berhenti lalu melompat. Selama itu fitur Realtime lain (chat, duel, pacu) ikut kena.
- **Server:** `fixups-vps.sql` menaikkan batas ke 1000 pesan/dtk; `migrate-vps.sh` memulai ulang Realtime sekali bila nilainya berubah (pemain tersambung ulang sendiri).
- **Aksi `pos`** (`api_rm ['pos', armada, {x,y,h,v,s}]`): simpan posisi & ambil snap tanpa mengunci armada dan tanpa menyentuh damage/HP (pagar DPS `hit` tetap).
- **Klien:** siaran 3,3×/dtk dan dilewati bila tak berubah; deteksi siaran sepi (>2,5 dtk) → cadangan posisi tiap 1 dtk; umur posisi cadangan dihitung dari jam server dan tebakan gerak sampai 3,5 dtk; kanal yang putus disambung ulang otomatis; HUD "jalur cadangan" saat sepi.
