# Patch notes · Lagu sinematik tahun baru

- Lagu orisinal ceria 124 BPM, tanpa vokal: kolintang, ukulele, suling, tiup, gendang, tepuk tangan. Berkas `web/musik/fajar-pertama.mp3` (±0,8 MB), dibuat `tools/musik-fajar.py`; seluruh nada ditulis untuk Marantau.
- Mengikuti adegan: pembuka saat laut malam, irama penuh saat pawai masuk, tanjakan saat matahari naik, puncak tepat saat "Happy New Year". Di HP yang tersendat atau saat Skip, puncaknya tetap jatuh pada ucapan itu.
- Mulai sendiri tanpa ketukan baru (lewat mesin suara game yang sudah dibuka saat pemain menekan Play).
- Tombol suara di kiri atas. Suara atau musik game yang dimatikan pemain tetap dihormati: lagu ikut diam.
- Gamelan diam selama lagu dan kembali saat ditutup. Layar akhir yang dibiarkan 2 menit: lagu mereda sendiri.
- Terompet, lonceng, dan jingle bawaan dilepas dari sinematik ini supaya tidak bertabrakan nada; dentum kembang api tetap ada.

Klien saja, tanpa migrasi. `MTAudio.lagu(url, siap)` baru di `SceneEngine.html`; pemakaiannya di `FajarPertama.html`.
Tes: `0253-fajar-2027-klien` (3/3), `0208`, `0190`, `0195`; dijalankan di Chrome tanpa kartu grafis. Belum didengar di HP sungguhan.
