# Patch Notes — Tide v93 "Seri Tribun"

*1 Des 2026 · migrasi `0120-tribun-layar.sql` · Konsep: `claude/KONSEP-Kedai-Rantau-Update-Besar-Rupa-Prestise.md` bagian 4.*

## Untuk pemain
Lima Layar baru di Kedai Rantau (rak Rupa, slot Layar), Langka, **1.500 keping** per layar, tanpa syarat:
- **Layar Persib · Maung Putih** (biru, maung putih, siluet pegunungan)
- **Layar Persija · Macan Hitam** (oranye berdiagonal hitam, tepi gigi balang Betawi)
- **Layar Celtics · Semanggi** (hijau berpita putih, semanggi empat daun dan bola)
- **Layar Bulls · Banteng** (merah-hitam terbelah diagonal, banteng menerjang)
- **Layar Lakers · Mahkota Bintang** (ungu, pita emas, mahkota berbintang)

Tampilan saja, terlihat kapten lain. Rekomendasi warna lambung pendamping ada di konsep (warna lambung gratis di Editor Ship).

## Teknis
- `KedaiRupa.html`: 5 fungsi `SAIL.layar_tribun_*`. Bagian diam (latar, motif, emblem) lewat `texDraw` (cache); dinamis hanya denyut cahaya emblem dan kilau kain.
- **Emblem = gambar orisinal Marantau**, bukan salinan logo resmi. Logo resmi hanya bila pemilik menyediakan sendiri: isi `window.MTKD_LOGO = { layar_tribun_persib: 'data:image/png;base64,...', ... }` di berkas terpisah yang dimuat sebelum `KedaiRupa`. Tanpa data = emblem orisinal. Ini pengecualian dari aturan "tanpa file gambar" dan risiko merek dagang ada pada pemilik.
- Migrasi `0120-tribun-layar.sql` (idempoten), tes `test/0120-tribun-layar.test.js` (katalog, beli, pasang, ship_visual).
- Cek visual: `tools/galeri-kapal.html?lembar=rupa&slot=layar&id=layar_tribun_persib,...` (Tier I/III/V/Panglima/Jung Jawa). Layar tidak berlaku di Bentuk (Jung Jawa), seperti layar lain.

## Belum dikerjakan
Tanda jasa "Tribun Penuh", lencana papan nama, dan layar ikut tampil di Bentuk (pola Layar Emas).
