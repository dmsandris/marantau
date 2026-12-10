-- =====================================================================
-- 0160 Kitab Dewa #3: Poseidon's Trident (tier GOD, Glamorheim · Menara Rune · Vorindah)
--   Syarat beli: tamat Saga 5 + semua buku DG rak Glamorheim (mesin GOD 0148).
--   Skill Astrape's Judgment (visual v3): satu tombak halilintar, pasti kena,
--   damage 5x satu tembakan kena kapal (rumus 0148: Sambaran 1, Kena 100, Kali 5).
--   Sekali pakai per pertempuran (param Sekali), tanpa jeda.
-- Nomor 0150-0158 dicadangkan untuk Saga 6. Aman diulang.
-- =====================================================================
insert into game.config(key, value) values
  ('SkAstrapeSambaran', '1'), ('SkAstrapeKena', '100'), ('SkAstrapeKali', '5')
on conflict (key) do nothing;

insert into game.book_catalog(book_id, name, tier, stat_effects, special_effect, price, source, sort, deskripsi, ucapan, lore) values
  ('bk_god_trident', 'Poseidon’s Trident', 'GOD', '{}', '', 15000000, 's5_p6', 902,
   'I Tríaina tou Poseidóna',
   'Laut tidak pernah lupa siapa tuannya, Kapten. Kitab ini hanya mengingatkannya. - Vorindah',
   'Kitab bersampul perunggu laut dan kulit Leviathan yang selalu terasa dingin dan basah oleh embun garam. '
   'Di dalamnya terukir sabda Sang Pengguncang Bumi: barang siapa memegang kuasa tiga mata tombak samudra, '
   'ia mampu membelah langit dan lautan untuk meruntuhkan armada paling perkasa dalam satu kilatan penghakiman.')
on conflict (book_id) do update set name = excluded.name, tier = excluded.tier, stat_effects = excluded.stat_effects,
  special_effect = excluded.special_effect, price = excluded.price, source = excluded.source, sort = excluded.sort,
  deskripsi = excluded.deskripsi, ucapan = excluded.ucapan, lore = excluded.lore;

insert into game.sk_catalog(skill_id, nama, teks, log, book_id, visual, konteks, jenis, cfg, param, sort) values
  ('sk_astrape', 'Astrape’s Judgment',
   'Satu tombak halilintar turun lurus dari langit, menembus apa pun dan mematahkan tiang layar utama lawan dalam satu hantaman. Kerusakan lima kali lipat. Hanya sekali dalam satu pertempuran.',
   'langit dan laut terbelah. Tombak halilintar Astrape menghunjam lurus, menembus {musuh} dan mematahkan tiang layar utamanya ({sambaran}).',
   'bk_god_trident', 'v3', array['pirate', 'monster'], 'damage', 'SkAstrape',
   '{"Sambaran":1,"Kena":100,"Kali":5,"Sekali":true,"CdDasar":0,"CdMin":0,"CdMaks":0}', 30)
on conflict (skill_id) do update set nama = excluded.nama, teks = excluded.teks, log = excluded.log, book_id = excluded.book_id,
  visual = excluded.visual, konteks = excluded.konteks, jenis = excluded.jenis, cfg = excluded.cfg, param = excluded.param, sort = excluded.sort;
