-- =====================================================================
-- 0219: Panggilan Ratu Marlya ditutup 23 Des 23.59 WIB (sebelumnya 24 Des 23.59), permintaan pemilik.
--   Hadiah tiga teratas tetap cair otomatis (0213) sesudah tutup.
--   Hanya mengubah jadwal lama itu; nilai yang diatur ulang kemudian tidak ditimpa. Idempoten.
-- =====================================================================
update game.config set value = '2026-12-23T23:59:59+07:00'
 where key = 'MrSelesai' and value = '2026-12-24T23:59:59+07:00';
