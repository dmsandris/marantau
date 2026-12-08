-- =====================================================================
-- 0140 · Raja Minyak: serangan armada Jalur Utara diperkuat (uji GM 8 Des 2026: terlalu mudah)
--   Pasukan 22 -> 40, Admiral 36 -> 64, kapal utama 42 -> 70 (x RmUtamaKali 2 = 140 per salvo).
--   Simulasi tools/sim-rm.js (kapten AI, HP 3.000): 8 kapten 2 Warlord menang ±83%, 4 Warlord ±100%,
--   6 kapten 2 Warlord ±50%, armada dengan 0–1 Warlord umumnya kalah.
--   Hanya mengubah nilai yang masih bawaan 0139 (nilai yang sudah disetel GM tidak ditimpa). Aman diulang.
-- =====================================================================
update game.config set value = '40' where key = 'RmDmgPasukan' and value = '22';
update game.config set value = '64' where key = 'RmDmgAdmiral' and value = '36';
update game.config set value = '70' where key = 'RmDmgUtama'   and value = '42';
