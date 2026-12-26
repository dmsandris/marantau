-- =====================================================================
-- 0252 · Lumbung Timur diperkuat 5x (26 Des): sisa sekitar 60 serbuan, supaya kapten lain kebagian.
--   HP dan HP maks dikali 5, jadi persen di layar pemain tidak berubah. Lumbung yang sudah jatuh tidak dihidupkan.
--   Sekali saja: penjaga hp_maks = 30000 membuat deploy berikutnya tidak mengalikan lagi (tes 0099).
-- =====================================================================
update game.jd_lumbung set hp = hp * 5, hp_maks = hp_maks * 5
 where id = 'timur' and hp_maks = 30000 and hp > 0 and putus_at is null;
