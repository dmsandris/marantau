# Aturan kerja repo Marantau (hemat: tes penuh tugas CI)

## Sebelum push / buka PR
1. Selalu branch + PR; pemilik yang merge. `git fetch origin main` dan rebase/merge `main` terbaru ke branch.
2. Jalankan HANYA tes yang terkait perubahan. Perubahan migrasi: tambah `test/0099_idempotent.test.js`. Jangan jalankan seluruh suite di sesi.
3. Tes baru/diubah: `node tools/test-ulang.js -n 3 test/<berkas>` harus 3/3 (CI mengulang 10x).

## Sesudah buka PR
- Jangan tunggu atau polling CI. Langsung lapor link PR, sebutkan apa yang sudah dan belum diuji.
- Pemilik merge hanya bila check **Tes PR / lulus** hijau.
- Bila pemilik bilang CI merah: baca hanya log job yang gagal, perbaiki, push lagi.

## Menulis tes
- Tidak bergantung pada acak, jam/tanggal, atau urutan tes lain.
- Dilarang skip, melonggarkan assert, atau menambah retry supaya hijau.
- Tes flaky: tandai `[FLAKY-xx]`, catat di `test/FLAKY.md`. Rincian aturan ada di sana.
