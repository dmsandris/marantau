-- 0199 · Murka Jhonpeace dandy · Bab 1: target poin Papan Buruan dinaikkan.
-- S1 maju ke 18 Des 14.00 (Bab 1 jadi 18 sampai 24 Des). Target lama (0:3,1:4,2:6,3:8,4:9,5:9,6:9) selesai dalam 3-5 kemenangan,
-- lalu kapten menganggur sampai Bab 2 (25 Des). Target baru membutuhkan sekitar 8-13 kemenangan menurut tier
-- (poin per kemenangan dan bobot perwira tidak berubah).
-- Hanya menimpa bila nilainya masih bawaan lama: nilai hasil ubahan GM tidak disentuh. Idempoten (tes 0099).
-- Berlaku untuk kapten yang belum tuntas; yang sudah step 2 tetap step 2.
update game.config
   set value = '0:8,1:10,2:16,3:22,4:28,5:28,6:30'
 where key = 'JdPapanTarget'
   and value = '0:3,1:4,2:6,3:8,4:9,5:9,6:9';
