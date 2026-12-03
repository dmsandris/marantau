-- =====================================================================
-- 0136 · Christmas Set (Kedai Rantau). Enam rupa eksklusif: tidak dijual di rak, didapat hanya lewat event musiman
--   (event_klaas_nusantara, migrasi terpisah). Kesaktian Set "Holly Night" otomatis saat keenam slot terpasang. Idempoten.
-- =====================================================================
insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort) values
  ('layar_bintang_natal', 'rupa', 'layar', 'christmas', 'Layar Bintang Natal', 'langka', 1600, null,
   'Kain krem berhias bintang kertas delapan sudut, untaian daun holly, dan butir salju samar.', null, null, true, true, 490),
  ('lambung_pita_kado', 'rupa', 'lambung', 'christmas', 'Lambung Pita Kado', 'langka', 1600, null,
   'Lambung hijau holly terbungkus pita merah seperti kado, dengan untaian bohlam yang berkejaran.', null, null, true, true, 491),
  ('aura_salju_pertama', 'rupa', 'aura', 'christmas', 'Aura Salju Pertama', 'langka', 1600, null,
   'Salju turun pelan di sekitar kapal, hanya di sekitar kapal.', null, null, true, true, 492),
  ('jejak_kristal_es', 'rupa', 'jejak', 'christmas', 'Jejak Kristal Es', 'langka', 1400, null,
   'Air di belakang buritan membeku sebentar menjadi kepingan es yang berkilau, lalu mencair.', null, null, true, true, 493),
  ('lambang_cemara_lampu', 'rupa', 'lambang', 'christmas', 'Lambang Cemara Berlampu', 'langka', 1400, null,
   'Cemara kecil di dek dengan lampu warna-warni, bintang emas di puncak, dan dua kado di kakinya.', null, null, true, true, 494),
  ('penghuni_pak_salju', 'rupa', 'penghuni', 'christmas', 'Pak Salju', 'agung', 2000, null,
   'Manusia salju bersyal merah yang melambai dari dek. Sedikit meleleh di siang hari, membeku lagi di malam hari.', null, null, true, true, 495)
on conflict (id) do update set
  rak = excluded.rak, slot = excluded.slot, set_id = excluded.set_id, name = excluded.name, rarity = excluded.rarity,
  price = excluded.price, info = excluded.info, tokoh = excluded.tokoh, req = excluded.req, exclusive = excluded.exclusive,
  active = excluded.active, sort = excluded.sort;

do $$
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and p.proname = 'kd_set_name_xm') then
    alter function game.kd_set_name(text) rename to kd_set_name_xm;
    alter function game.kd_set_info(text) rename to kd_set_info_xm;
  end if;
end $$;
create or replace function game.kd_set_name(p_set text) returns text
language sql immutable as $$
  select case p_set when 'christmas' then 'Christmas Set' else game.kd_set_name_xm(p_set) end
$$;
create or replace function game.kd_set_info(p_set text) returns text
language sql immutable as $$
  select case p_set when 'christmas' then 'Salju dari negeri di balik kabut. Kesaktian Set: Holly Night.' else game.kd_set_info_xm(p_set) end
$$;
revoke all on function game.kd_set_name_xm(text) from public, anon, authenticated;
revoke all on function game.kd_set_info_xm(text) from public, anon, authenticated;
