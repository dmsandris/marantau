# PATCH-NOTES · Penutup quest lama sekali tayang (PR 3a)

Sumber: `claude/AUDIT-Kartu-Percakapan.md` no. 3, 4, 5.

- Kartu penutup Surat Pulang (perpustakaan), Rekening (bank, Balai Kongsi Rantai Lama), dan Duneks (gudang) tampil pada satu kunjungan per kapten per pulau, sesudah itu tidak lagi. Sapaan biasa tetap.
- Kapten yang sudah tamat akan melihat tiap kartu penutup satu kali lagi.
- Penanda `mt_seen_tamat_*` dicadangkan server (HP dan PC sama). Tanpa migrasi atau config; progres quest tidak disentuh.
- Belum termasuk: Teh Euis (TooGood), zafachmie (balai TooGood), banker Joungjava bila berasal dari CocoEpan.
- Tes: `test/0240-penutup-sekali.test.js` (3/3); 0065, 0067, 0071 lulus. Browser uji 360 px: 4 pulau.
