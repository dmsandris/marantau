-- =====================================================================
-- 0223 · Kedai Rantau: Bentuk Kapal "Pari Besi" (kapal selam ikan pari, edisi khusus, 12.000 keping).
--   Terbuka untuk semua pemain (permintaan pemilik, 24 Des). GM bisa menutup lewat config
--   RupaPariBesiOpen = '0' (hanya akun FiturPenguji yang melihat). Ubahan GM tidak tertimpa. Idempoten.
-- =====================================================================
insert into game.config(key, value) values ('RupaPariBesiOpen', '1') on conflict (key) do nothing;

insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort)
values ('bentuk_pari', 'rupa', 'bentuk', null, 'Pari Besi', 'legenda', 12000, null,
        'Edisi khusus: kapal selam kuning berbentuk ikan pari, berlayar besar, berlampu sorot, dijaga beruang kutub. Menyelam saat berlayar, mengapung saat merapat.', null,
        '{"uji":"RupaPariBesiOpen","hint":"Belum dibuka di Kedai."}'::jsonb, false, true, 353)
on conflict (id) do update set
  rak = excluded.rak, slot = excluded.slot, set_id = excluded.set_id, name = excluded.name, rarity = excluded.rarity,
  price = excluded.price, info = excluded.info, tokoh = excluded.tokoh, req = excluded.req, exclusive = excluded.exclusive,
  active = excluded.active, sort = excluded.sort;
