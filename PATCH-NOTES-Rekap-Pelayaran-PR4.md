# PATCH-NOTES · Rekap Pelayaran 2026 · PR 4 (kapal pemain dan poster)

Hanya klien, tanpa migrasi. Bertumpuk di PR 3 (#250): merge PR 3 lebih dulu. Tetap di balik `RekapOpen`.

## Yang ditambah
- `web/src/RekapKapal.html`:
  - **Kapal asli pemain** digambar renderer game (`MTShip.draw/foam`, rupa dari `myShipOpts_()`, skala memakai `shipFitScale_` supaya tiang dan Sayap Garuda muat) dengan langit dan laut `MTSky` sore hari, di halaman **sampul** (kanvas hidup).
  - Halaman baru **Kartu Kolektor Kapten** (tepat sebelum surat penutup): kapal, nama kapten, nama kapal, empat angka ringkas, kartu miring 3D mengikuti jari atau kursor (mati bila pengguna memilih kurangi gerak).
  - **Poster PNG 1080×1920**: adegan sore, kapal pemain, judul, nama, empat statistik, peringkat terbaik, kaki "MARANTAU · data sampai 30/12/2026". Tombol **Unduh Poster** dan **Bagikan** (Bagikan hanya muncul bila perangkat bisa membagikan berkas). Nama berkas tanpa garis bawah: `poster-rekap-pelayaran-2026-<nama>.png`. Tombol poster hanya di era "kini".
  - Bila kanvas tercemar (logo Seri Tribun tanpa izin CORS), poster digambar ulang tanpa logo dan tetap jadi; bila tetap gagal, pesan ramah dan tombol aktif lagi.
- `KedaiRupa.html` `logoOf`: **mode poster** (`MT_POSTER_MODE`) memuat logo lewat cache terpisah dengan `crossOrigin='anonymous'`. Di luar mode poster tidak ada perubahan (tampilan Kedai dan Gelanggang sama seperti sebelumnya, jadi tidak ada risiko logo hilang bila header CORS belum ada). Caddyfile repo sudah memberi `Access-Control-Allow-Origin: *` untuk `/kedai/*.json|png`; **sudah dicek langsung dari origin `https://dmsandris.github.io` (browser sungguhan, 22 Des 2026):** `tribun.json` terbaca lewat fetch mode CORS, dan logo PNG dimuat dengan `crossOrigin='anonymous'` lalu digambar ke kanvas dan `toDataURL()` berhasil (kanvas tidak tercemar). Jadi poster akan memuat logo Seri Tribun. Bila suatu saat header hilang, poster tetap jadi tanpa logo.
- `Rekap.html`: sampul memuat kanvas kapal, halaman `kartu` ditambahkan, kanvas dihidupkan saat halaman tampil. Bila `RekapKapal` tidak termuat, rekap tetap jalan tanpa halaman kapal.

- **`tools/galeri-rekap.html`** (alat uji, tidak ikut build): menampilkan semua halaman rekap ukuran HP (360×740) dan poster 1080×1920 untuk tiga jenis kapten (lengkap, pemain baru dengan data minim, nama panjang + karakter HTML + angka besar) dengan tiga rupa kapal berbeda. Cara pakai: `python3 -m http.server 8851` lalu buka `http://127.0.0.1:8851/tools/galeri-rekap.html` (parameter `profil`, `bagian`, `hidup`, `w`, `h`, `era` ada di komentar berkas).

## Tes
- `test/0204-rekap-kapal.test.js` (3/3): nama berkas, isi teks poster, halaman kartu dan tombol poster bersyarat, poster jadi, kanvas tercemar digambar ulang, gagal total tidak menggantung dan membersihkan bendera, `logoOf` biasa tidak berubah dan mode poster memakai CORS.
- `0203-rekap-klien` tetap 3/3. Dua mutasi tambahan tertangkap (bendera tanpa logo, `crossOrigin`).
- Poster dirender sungguhan di Chrome dengan `SceneEngine` asli (kapal Tier 3 contoh): 1080×1920, tata letak dicek. Render ulang memakai font asli game (Pirata One, Cinzel, EB Garamond dari `web/fonts`): judul, nama, kotak statistik dan kaki poster tampil dengan huruf yang benar, nama panjang menyusut otomatis dan karakter HTML di nama tampil apa adanya (kanvas tidak menafsirkan HTML).

## Belum
- Tab Ops (PR 5).
