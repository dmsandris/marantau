-- =====================================================================
-- 0159 Kitab Dewa #2: Athena's Aegis (tier GOD, Folkbarakk · Arsip Barak · Eirawati)
--   Syarat beli: tamat Saga 5 + semua buku DG rak Folkbarakk (mesin GOD 0148).
--   Skill AEGIS (jenis 'tameng'): ronde pemanggilan aman, lalu semua kerusakan ke
--   kapal ditahan selama <SkAegisGiliran> giliran berikutnya.
-- Juga: Breaker's Strike damage x2 (SkThorKali 0.8 -> 1.6) untuk server yang sudah
--   menyimpan nilai lama (0148 memakai "on conflict do nothing").
-- Nomor 0150-0158 dicadangkan untuk Saga 6. Aman diulang.
-- =====================================================================
update game.config set value = '1.6' where key = 'SkThorKali' and value = '0.8';

insert into game.config(key, value) values
  ('SkAegisGiliran', '2'),
  ('SkAegisCdDasar', '30'), ('SkAegisCdMin', '18'), ('SkAegisCdMaks', '30'),
  ('SkAegisCdPembagi', '40'), ('SkAegisCdOffset', '200')
on conflict (key) do nothing;

insert into game.book_catalog(book_id, name, tier, stat_effects, special_effect, price, source, sort, deskripsi, ucapan, lore) values
  ('bk_god_aegis', 'Athena’s Aegis: Shield of the Unconquered', 'GOD', '{}', '', 15000000, 's5_p4', 901,
   'Athiná: I Aigída ton Anikíton',
   'Perisai ini tidak dibawa untuk menang, Kapten. Ia dibawa supaya kau pulang. - Eirawati',
   'Sebuah manuskrip tebal bersampul perunggu dan kulit bersisik naga mitis, berhias emblem wajah Medusa (Gorgoneion) dan burung hantu suci. '
   'Kitab ini tidak mengajarkan cara menyerang, melainkan seni bertahan mutlak: bagaimana mengubah lambung kapal menjadi benteng tak tembus, '
   'memprediksi manuver armada lawan sebelum meriam menyalak, dan mengembalikan amarah musuh menjadi kehancuran mereka sendiri.')
on conflict (book_id) do update set name = excluded.name, tier = excluded.tier, stat_effects = excluded.stat_effects,
  special_effect = excluded.special_effect, price = excluded.price, source = excluded.source, sort = excluded.sort,
  deskripsi = excluded.deskripsi, ucapan = excluded.ucapan, lore = excluded.lore;

insert into game.sk_catalog(skill_id, nama, teks, log, book_id, visual, konteks, jenis, cfg, param, sort) values
  ('sk_aegis', 'AEGIS',
   'Perisai emas berkepala Gorgon menyelubungi seluruh kapal. Selama dua giliran berikutnya, tak satu serangan pun menembus lambungmu.',
   'perisai emas berkepala Gorgon mengatup di sekeliling kapal. {musuh} menatap AEGIS dan tertahan.',
   'bk_god_aegis', 'v2', array['pirate', 'monster'], 'tameng', 'SkAegis',
   '{"Giliran":2,"CdDasar":30,"CdMin":18,"CdMaks":30,"CdPembagi":40,"CdOffset":200,"CdStat":["Combat","Knowledge"],"TahanLog":"AEGIS menelan serangan {musuh} ({nilai} Condition ditahan)."}', 20)
on conflict (skill_id) do update set nama = excluded.nama, teks = excluded.teks, log = excluded.log, book_id = excluded.book_id,
  visual = excluded.visual, konteks = excluded.konteks, jenis = excluded.jenis, cfg = excluded.cfg, param = excluded.param, sort = excluded.sort;
