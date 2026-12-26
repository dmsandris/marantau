-- =====================================================================
-- 0251 · Lumbung Tengah diperkuat 3x (26 Des): serbuan pertama jauh lebih cepat dari perkiraan.
--   HP dan HP maks dikali 3, jadi persen di layar pemain tidak berubah. Lumbung yang sudah jatuh tidak dihidupkan.
--   Sekali saja: penjaga hp_maks = 30000 membuat deploy berikutnya tidak mengalikan lagi (tes 0099).
-- =====================================================================
update game.jd_lumbung set hp = hp * 3, hp_maks = hp_maks * 3
 where id = 'tengah' and hp_maks = 30000 and hp > 0 and putus_at is null;
