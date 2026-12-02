# Tide v97 · Kedai Rantau Lanjutan · Batch 0 (fondasi)

Spek: `claude/SPEK-Coding-Kedai-Rantau-Lanjutan.md` §3. Tidak ada barang baru di patch ini; ini alat bersama untuk Batch 1–7.

## Klien (KedaiRupa.html, SceneEngine.html, Kedai.html)
- **`pxQ(ctx)` + `sprDrawQ(ctx, q, key, w, h, draw)`**: sprite ter-cache yang aman diputar/dibalik (kartu, dadu, roda gigi, kelopak). Skala dihitung sekali sebelum rotate/scale, jadi kunci cache tidak berganti tiap frame. Memakai cache `TEX` dan anggaran 8 jt piksel yang sama.
- **`H.under` (lapis di belakang lambung)** + peta `AURA_U` / `SAKTI_U` (kosong; diisi batch berikutnya). Dipanggil SceneEngine sebelum badan kapal, tidak saat refleksi. Pada kapal Bentuk, M/deckY dibaca dari `BF_CACHE` (aktif sejak frame ke-2).
- **`H.lift(o)`** + peta `LIFT` (kosong): Kedatangan yang mengangkat kapal. Kapal naik, pantulannya turun.
- **Layar di Bentuk**: `SAIL_BASE` (warna dasar) dan `SAIL_MINI` (emblem kecil) memakai pola Layar Emas. Terisi: Takhta Bebas dan 5 layar Tribun (logo resmi bila ada). Lancang/Kora/Jung ikut berwarna; motif matahari Kora disingkirkan bila layar Kedai terpasang.
- `g.kd` dan `g.mv` (kecepatan) kini ikut ke objek `g` layar. Objek `g` untuk `under`/`after` dibangun sekali (`KG`).
- Kartu terkunci di Kedai menampilkan `req.hint`.
- Galeri: `?bentuk=bentuk_lancang,bentuk_kora,bentuk_jung` dan `?low=1` (uji lowFx).

## Server (migrasi 0126)
- `kd_loadout.opts jsonb` (nomor lambung dan sejenisnya).
- `kd_req_ok` kunci baru: `gol`, `ikan` (Buku Ikan lengkap), `obor` (mahkota langkah ≥ 30), `kasino`, `selat` (penampung `false` sampai Batch 5/6). Kunci lama diteruskan ke fungsi sebelumnya.
- `game.kd_req_pesan` dan pembungkus `api_kedai`: gagal beli menampilkan "<nama>: <hint>" bila req memuat `hint`; barang lama tidak berubah.
- `kd_list` tidak diubah: `req` (termasuk `hint`) dan `locked` sudah terkirim. Barang berkunci `mahkota`/`yaptob` tetap disembunyikan sampai syarat terpenuhi.

## Tes
- `node test/0126-kedai-fondasi.test.js`: opts, tiap kunci syarat, pesan hint, idempoten (3×), barang lama utuh, hint terbawa di `kd_list`.
- Regresi lulus: 0032, 0034, 0050–0057, 0068, 0080, 0086, 0089, 0100, 0115 (×2), 0120, 0121, 0125.
- Perf galeri (7 rupa lama × 6 kapal): 0,44–0,46 ms/kapal di main dan di patch ini (sama dalam kebisingan ukur).

## Catatan penyimpangan dari spek
- Aksi `nomor` di `api_kedai` ditunda ke Batch 6 (hanya kolom `opts` di sini).
- Jalur gambar lama (`draw` klasik, Black Pearl/NPC) tidak memanggil `under`/`lift`; rupa Kedai hanya dipakai kapal Tier (drawBaru) dan Bentuk.

## Deploy
deploy-db (0126) + deploy-web.
