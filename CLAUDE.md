# Aturan kerja repo Marantau

## Sebelum push / buka PR
1. `git fetch origin main` dan rebase/merge `main` terbaru ke branch.
2. `npm test` harus lulus penuh (lama: jalankan di latar belakang atau per bagian `MT_SHARD=1/4 npm test`).
3. Tes baru/diubah: `node tools/test-ulang.js -n 20 test/<berkas>` harus 20/20.
4. Perubahan migrasi: `test/0099_idempotent.test.js` harus lulus.

## Sesudah buka PR
- Tunggu check **Tes PR / lulus** hijau sebelum minta merge. Merah: baca log, perbaiki, push lagi.
- Ada peringatan `FLAKY`: catat di `test/FLAKY.md`, cari akar masalah, perbaiki di PR yang sama atau PR terpisah.

## Menulis tes
Ikuti "Aturan menulis tes" di `test/FLAKY.md`.
