-- =====================================================================
-- Tide v98 · Kedai Rantau lanjutan, Batch 1: 3 Jejak + 3 Aura lepas (tanpa set)
-- Desain: claude/SPEK-Coding-Kedai-Rantau-Lanjutan.md bagian 4; konsep 2B/2C.
-- Hanya tampilan, digambar dari kode (KedaiRupa.html). Dibeli dengan keping.
--   aura_tujuh_obor    : syarat Juara Turnamen Obor (req.obor, mahkota langkah >= 30)
--   aura_gubug_penceng : syarat Saga Keempat tamat (req.mahkota; disembunyikan sampai tamat, seperti barang Saga 4 lain)
-- Idempoten.
-- =====================================================================
insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, info, tokoh, req, exclusive, active, sort) values
  ('jejak_sapuan_kuas',    'rupa', 'jejak', null, 'Jejak Sapuan Kuas',        'langka', 1400,
     'Jejak tinta hitam memudar di laut, sesekali cipratan merah, seperti lukisan di atas kertas air.', null, null, false, true, 420),
  ('jejak_kunang_laut',    'rupa', 'jejak', null, 'Jejak Kunang Laut',        'langka', 1600,
     'Plankton bercahaya mengikuti buritan; makin terang saat malam.', null, null, false, true, 421),
  ('jejak_pita_sutra',     'rupa', 'jejak', null, 'Jejak Pita Sutra Merah',   'biasa',  1000,
     'Dua pita sutra merah dan emas meliuk di belakang kapal seperti penari.', null, null, false, true, 422),
  ('aura_sentir_perunggu', 'rupa', 'aura',  null, 'Lentera Sentir Perunggu',  'biasa',  1000,
     'Sentir perunggu tua berayun di tiang, cahayanya hangat dan kecil.', null, null, false, true, 423),
  ('aura_tujuh_obor',      'rupa', 'aura',  null, 'Lentera Tujuh Api Obor',   'langka', 1500,
     'Tujuh nyala obor mengitari tiang, untuk yang menang di final Zentul.', null,
     '{"obor": true, "hint": "Untuk Juara Turnamen Obor (Saga 4)."}'::jsonb, false, true, 424),
  ('aura_gubug_penceng',   'rupa', 'aura',  null, 'Rasi Gubug Penceng',       'agung',  1800,
     'Rasi Salib Selatan menuntun kapal; terang di malam, samar di siang.', null,
     '{"mahkota": true, "hint": "Untuk kapten yang menamatkan Saga Keempat."}'::jsonb, false, true, 425)
on conflict (id) do update set rak = excluded.rak, slot = excluded.slot, set_id = excluded.set_id, name = excluded.name,
  rarity = excluded.rarity, price = excluded.price, info = excluded.info, tokoh = excluded.tokoh, req = excluded.req,
  exclusive = excluded.exclusive, active = excluded.active, sort = excluded.sort;
