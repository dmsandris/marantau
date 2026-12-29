-- =====================================================================
-- 0264 · Kedai Rantau: Bentuk Kapal "Rahang Palung" (bangkai kapal hidup dari palung laut, 15.000 keping).
--   Tertutup untuk umum: hanya akun FiturPenguji yang melihat sampai RupaRahangOpen = '1'.
--   Ubahan GM tidak tertimpa. Idempoten.
-- =====================================================================
insert into game.config(key, value) values ('RupaRahangOpen', '0') on conflict (key) do nothing;

insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort)
values ('bentuk_rahang', 'rupa', 'bentuk', null, 'Rahang Palung', 'legenda', 15000, null,
        'Bangkai kapal yang pulang dari palung laut dalam keadaan lapar. Haluannya membelah dan memangsa perahu karam saat berlayar; layarnya koyak, awaknya tinggal tulang.', null,
        '{"uji":"RupaRahangOpen","hint":"Belum dibuka di Kedai."}'::jsonb, false, true, 354)
on conflict (id) do update set
  rak = excluded.rak, slot = excluded.slot, set_id = excluded.set_id, name = excluded.name, rarity = excluded.rarity,
  price = excluded.price, info = excluded.info, tokoh = excluded.tokoh, req = excluded.req, exclusive = excluded.exclusive,
  active = excluded.active, sort = excluded.sort;
