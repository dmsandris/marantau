-- =====================================================================
-- 0227 · Kedai Rantau: 6 penghuni "Naga Langit" (terbang di langit di atas kapal), 2.500 keping per naga.
--   Gerbang uji: config RupaNagaLangitOpen = '0' -> hanya akun di FiturPenguji yang melihat dan bisa membeli.
--   '1' = terbuka untuk semua. Ubahan GM tidak tertimpa. Idempoten; hanya menambah barang.
-- =====================================================================
insert into game.config(key, value) values ('RupaNagaLangitOpen', '0') on conflict (key) do nothing;

insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort)
select x.id, 'rupa', 'penghuni', null, x.name, 'agung', 2500, null, x.info, null,
       '{"uji":"RupaNagaLangitOpen","hint":"Belum dibuka di Kedai."}'::jsonb, false, true, x.sort
  from (values
  ('penghuni_naga_hitam', 'Naga Eropa Hitam', 'Naga bersayap yang terbang di atas kapal, bergantian menyemburkan api merah dan plasma biru.', 540),
  ('penghuni_naga_biru', 'Naga Eropa Biru', 'Naga bersayap yang terbang di atas kapal dan sesekali menyemburkan plasma biru.', 541),
  ('penghuni_naga_merah', 'Naga Eropa Merah', 'Naga bersayap yang terbang di atas kapal dan sesekali menyemburkan api merah.', 542),
  ('penghuni_naga_merah_emas', 'Shenlong Merah Biru Emas', 'Naga panjang meliuk di langit, bersurai biru, mengejar mutiara api.', 543),
  ('penghuni_naga_hitam_emas', 'Shenlong Hitam Emas', 'Naga panjang meliuk di langit, hitam bersisik emas, mengejar mutiara api.', 544),
  ('penghuni_naga_perak_biru', 'Shenlong Perak Biru', 'Naga panjang berkilau perak dan biru, mengejar mutiara cahaya.', 545)
  ) as x(id, name, info, sort)
on conflict (id) do update set
  rak = excluded.rak, slot = excluded.slot, set_id = excluded.set_id, name = excluded.name, rarity = excluded.rarity,
  price = excluded.price, info = excluded.info, tokoh = excluded.tokoh, req = excluded.req, exclusive = excluded.exclusive,
  active = excluded.active, sort = excluded.sort;
