-- 0172 Server Gelanggang: izin database untuk peran mt_war.
-- Masalah (16 Des 2026): war_heartbeat, war_laga_ambil, war_simpan_hp, war_selesai (0166) berjalan dengan hak pemanggil, padahal
-- mt_war hanya boleh MENJALANKAN fungsinya dan tidak punya hak atas tabel war_laga/war_peserta. Akibatnya setiap laporan
-- Server Gelanggang ke database ditolak: "permission denied for table war_laga" (terlihat sebagai unhealthy sejak PR 222).
-- Perbaikan: keempat fungsi dijalankan dengan hak pemilik (SECURITY DEFINER, search_path dikunci), pola yang sama dengan 0132.
-- Hak EXECUTE tidak berubah: tetap hanya mt_war (dicabut dari public/anon/authenticated di 0166, diberikan di tools/vps/fixups-vps.sql).
-- Sengaja ALTER (bukan hanya mengubah 0166): lingkungan yang sudah menjalankan 0166 versi lama ikut terperbaiki. Aman diulang.
alter function game.war_heartbeat(text, bigint[]) security definer set search_path = game, public;
alter function game.war_laga_ambil(bigint) security definer set search_path = game, public;
alter function game.war_simpan_hp(bigint, bigint, int) security definer set search_path = game, public;
alter function game.war_selesai(bigint, jsonb) security definer set search_path = game, public;
