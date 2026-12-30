-- =====================================================================
-- 0277 · Kedai Rantau: empat Bentuk Kapal kecil untuk satu orang (Gondola Gerhana, Sandeq Kilat, Gagak Maut, Jet Bara).
--   Tertutup untuk umum: hanya akun FiturPenguji yang melihat sampai gerbang masing-masing = '1'.
--   Ubahan GM tidak tertimpa. Idempoten.
-- =====================================================================
insert into game.config(key, value) values ('RupaGondolaOpen', '0'), ('RupaSandeqOpen', '0'), ('RupaGagakOpen', '0'), ('RupaJetOpen', '0') on conflict (key) do nothing;

insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort)
select v.id, 'rupa', 'bentuk', null, v.name, 'legenda', v.price, null, v.info, null, jsonb_build_object('uji', v.gerbang, 'hint', 'Belum dibuka di Kedai.'), false, true, v.sort
from (values
    ('bentuk_gondola', 'Gondola Gerhana', 6000, 'Perahu kecil untuk satu orang. Lak hitam berukir emas, layar bundar bergambar gerhana, dan pengembara bercaping yang mendayung sendirian.', 'RupaGondolaOpen', 355),
    ('bentuk_sandeq', 'Sandeq Kilat', 6000, 'Perahu kecil untuk satu orang. Sandeq Mandar bercadik yang melompati ombak; jejak airnya biru menyala saat malam.', 'RupaSandeqOpen', 356),
    ('bentuk_gagak', 'Gagak Maut', 7500, 'Perahu kecil untuk satu orang. Haluannya tengkorak gagak, layarnya sepasang sayap hitam, dan pengemudinya tidak pernah bicara.', 'RupaGagakOpen', 357),
    ('bentuk_jet', 'Jet Bara', 7500, 'Perahu kecil untuk satu orang. Lapis baja, tiga semburan api, dan badan yang terangkat di atas air. Pegangan yang erat.', 'RupaJetOpen', 358)
  ) as v(id, name, price, info, gerbang, sort)
on conflict (id) do update set
  rak = excluded.rak, slot = excluded.slot, set_id = excluded.set_id, name = excluded.name, rarity = excluded.rarity,
  price = excluded.price, info = excluded.info, tokoh = excluded.tokoh, req = excluded.req, exclusive = excluded.exclusive,
  active = excluded.active, sort = excluded.sort;
