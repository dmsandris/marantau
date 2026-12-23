-- =====================================================================
-- 0221 · Set Naga Hitam (Kedai Rantau): 10 rupa, Layar sampai Penghuni, total 10.000 keping.
--   Gerbang uji: config RupaNagaHitamOpen = '0' -> hanya akun di FiturPenguji yang melihat dan bisa membeli.
--   '1' = terbuka untuk semua. Syarat memakai req {"uji": "<kunci config>"} (dilayani lapisan 0212).
--   Kesaktian "Naga Langit Hitam" otomatis saat kesepuluh slot terpasang. Idempoten.
-- =====================================================================
insert into game.config(key, value) values ('RupaNagaHitamOpen', '0') on conflict (key) do nothing;

insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort)
select x.id, 'rupa', x.slot, 'naga_hitam', x.name, 'agung', x.price, null, x.info, null,
       '{"uji":"RupaNagaHitamOpen","hint":"Belum dibuka di Kedai."}'::jsonb, false, true, x.sort
  from (values
  ('layar_sayap_naga', 'layar', 'Layar Sayap Naga', 1300, 'Selaput gelap bertulang dengan urat bara biru dan cap cakar naga.', 530),
  ('lambung_sisik_obsidian', 'lambung', 'Lambung Sisik Obsidian', 1300, 'Sisik hitam berlapis; rusuk tulang dan celah bara biru menyala di lambung.', 531),
  ('haluan_naga_hitam', 'haluan', 'Kepala Naga Hitam', 1600, 'Kepala naga di haluan yang membuka rahang dan menyemburkan api biru.', 532),
  ('panji_cakar_naga', 'panji', 'Panji Cakar Naga', 600, 'Panji hitam koyak bergores cakar, bertiang dengan obor biru.', 533),
  ('aura_api_biru', 'aura', 'Aura Api Biru', 1500, 'Kobaran dan bola api biru mengelilingi kapal.', 534),
  ('lambang_cakar_api', 'lambang', 'Cakar Penggenggam Api', 600, 'Cakar naga menggenggam bola api di puncak tiang tertinggi.', 535),
  ('jejak_api_biru', 'jejak', 'Jejak Api Biru', 700, 'Lidah api dan bara biru tertinggal di buritan.', 536),
  ('meriam_rahang_naga', 'meriam', 'Meriam Rahang Naga', 700, 'Moncong meriam bertaring yang menyemburkan api bergiliran.', 537),
  ('datang_pilar_api', 'kedatangan', 'Pilar Api Biru', 800, 'Lingkaran cakar menyala di air lalu pilar api menyembur saat tiba.', 538),
  ('penghuni_penunggang_naga', 'penghuni', 'Penunggang Naga', 900, 'Ksatria berzirah sisik dengan tombak trisula dan api di telapak.', 539)
  ) as x(id, slot, name, price, info, sort)
on conflict (id) do update set
  rak = excluded.rak, slot = excluded.slot, set_id = excluded.set_id, name = excluded.name, rarity = excluded.rarity,
  price = excluded.price, info = excluded.info, tokoh = excluded.tokoh, req = excluded.req, exclusive = excluded.exclusive,
  active = excluded.active, sort = excluded.sort;

do $$
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and p.proname = 'kd_set_name_nh') then
    alter function game.kd_set_name(text) rename to kd_set_name_nh;
    alter function game.kd_set_info(text) rename to kd_set_info_nh;
  end if;
end $$;

create or replace function game.kd_set_name(p_set text) returns text
language sql immutable as $$
  select case p_set when 'naga_hitam' then 'Set Naga Hitam' else game.kd_set_name_nh(p_set) end
$$;
create or replace function game.kd_set_info(p_set text) returns text
language sql immutable as $$
  select case p_set when 'naga_hitam' then 'Naga Langit Hitam: naga bersayap terbang di atas kapal dan sesekali menyemburkan api biru ke langit.'
    else game.kd_set_info_nh(p_set) end
$$;

revoke all on function game.kd_set_name_nh(text) from public, anon, authenticated;
revoke all on function game.kd_set_info_nh(text) from public, anon, authenticated;
