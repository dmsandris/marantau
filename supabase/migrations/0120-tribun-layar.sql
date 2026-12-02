-- =====================================================================
-- Tide v93 · Seri Tribun: 5 layar klub (Persib, Persija, Celtics, Bulls, Lakers)
-- Desain: claude/KONSEP-Kedai-Rantau-Update-Besar-Rupa-Prestise.md bagian 4.
-- Layar Langka 1.500 keping, tanpa syarat. Hanya tampilan, digambar dari kode (KedaiRupa.html).
-- Emblem = gambar orisinal Marantau; logo resmi hanya bila pemilik menyediakan sendiri (MTKD_LOGO).
-- Idempoten.
-- =====================================================================
insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, info, tokoh, req, exclusive, active, sort) values
  ('layar_tribun_persib',  'rupa', 'layar', null, 'Layar Persib · Maung Putih', 'langka', 1500,
     'Layar biru dengan maung putih waspada dan siluet pegunungan di tepi bawah.', null, null, false, true, 410),
  ('layar_tribun_persija', 'rupa', 'layar', null, 'Layar Persija · Macan Hitam', 'langka', 1500,
     'Layar oranye berdiagonal hitam, macan hitam bermata kuning, tepi gigi balang Betawi.', null, null, false, true, 411),
  ('layar_tribun_celtics', 'rupa', 'layar', null, 'Layar Celtics · Semanggi', 'langka', 1500,
     'Layar hijau berpita putih, semanggi empat daun dengan bola di pusatnya.', null, null, false, true, 412),
  ('layar_tribun_bulls',   'rupa', 'layar', null, 'Layar Bulls · Banteng', 'langka', 1500,
     'Layar merah-hitam terbelah diagonal, banteng menerjang bertanduk gading.', null, null, false, true, 413),
  ('layar_tribun_lakers',  'rupa', 'layar', null, 'Layar Lakers · Mahkota Bintang', 'langka', 1500,
     'Layar ungu dengan pita emas, mahkota ceria berbintang di pusatnya.', null, null, false, true, 414)
on conflict (id) do update set rak = excluded.rak, slot = excluded.slot, set_id = excluded.set_id, name = excluded.name,
  rarity = excluded.rarity, price = excluded.price, info = excluded.info, tokoh = excluded.tokoh, req = excluded.req,
  exclusive = excluded.exclusive, active = excluded.active, sort = excluded.sort;
