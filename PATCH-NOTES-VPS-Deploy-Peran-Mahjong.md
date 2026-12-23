# Patch notes · VPS deploy: peran database Mahjong · 23 Des 2026

## Masalah
Workflow **VPS deploy** selalu gagal: `Belum sehat: marantau-mj unhealthy`.
`marantau-mj` login ke database sebagai `mt_mj`, padahal peran itu baru dibuat oleh `post-deploy.sh`,
yang dijalankan **sesudah** langkah "Tunggu semua sehat". Langkah itu gagal duluan, jadi perannya tidak pernah dibuat.

## Perbaikan
Urutan baru: nyalakan layanan → tunggu layanan inti (db, auth, rest, realtime, api-gw) → setelan role & uji asap
→ tunggu **semua** sehat. Berlaku juga untuk layanan baru berikutnya yang punya peran database sendiri.

Meja Mahjong tetap tertutup (`KasinoOpenMahjong`=0).
