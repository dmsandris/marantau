-- =====================================================================
-- 0128 · Set "Jati Mega Mendung" (Kedai Rantau Batch 2). 5 rupa Langka tanpa syarat, dibayar keping rantau.
--   Kesaktian Set "jati_mendung" (Selendang Mendung) otomatis saat kelima slot terpasang. Tampilan saja. Idempoten.
-- =====================================================================
insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort) values
  ('lambung_jati_ukir', 'rupa', 'lambung', 'jati_mendung', 'Jati Ukir Sulur', 'langka', 1200, null,
   'Lambung kayu jati berukir sulur, berpita prada. Berkilau tiap kali cahaya melintas.', null, null, false, true, 430),
  ('layar_mega_mendung', 'rupa', 'layar', 'jati_mendung', 'Layar Mega Mendung', 'langka', 1400, null,
   'Kain krem dengan awan batik Cirebon berlapis biru, bergeser pelan di layar.', null, null, false, true, 431),
  ('haluan_enggang', 'rupa', 'haluan', 'jati_mendung', 'Enggang Gading', 'langka', 1500, null,
   'Burung enggang berparuh gading di haluan, kepalanya menoleh pelan.', null, null, false, true, 432),
  ('panji_lontar', 'rupa', 'panji', 'jati_mendung', 'Panji Lontar Sembilan', 'langka', 1200, null,
   'Sembilan pita merah, krem, dan biru menjuntai dari yard, bergaris aksara emas.', null, null, false, true, 433),
  ('datang_gamelan', 'rupa', 'kedatangan', 'jati_mendung', 'Tabuhan Gamelan', 'langka', 1200, null,
   'Saat merapat: cincin gema emas melebar dan kelopak melati berguguran.', null, null, false, true, 434)
on conflict (id) do update set
  rak = excluded.rak, slot = excluded.slot, set_id = excluded.set_id, name = excluded.name, rarity = excluded.rarity,
  price = excluded.price, info = excluded.info, tokoh = excluded.tokoh, req = excluded.req, exclusive = excluded.exclusive,
  active = excluded.active, sort = excluded.sort;

do $$
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and p.proname = 'kd_set_name_jm') then
    alter function game.kd_set_name(text) rename to kd_set_name_jm;
    alter function game.kd_set_info(text) rename to kd_set_info_jm;
  end if;
end $$;
create or replace function game.kd_set_name(p_set text) returns text
language sql immutable as $$
  select case p_set when 'jati_mendung' then 'Set Jati Mega Mendung' else game.kd_set_name_jm(p_set) end
$$;
create or replace function game.kd_set_info(p_set text) returns text
language sql immutable as $$
  select case p_set when 'jati_mendung' then 'Kapal upacara kayu jati berukir dan kain awan Cirebon.' else game.kd_set_info_jm(p_set) end
$$;
revoke all on function game.kd_set_name_jm(text) from public, anon, authenticated;
revoke all on function game.kd_set_info_jm(text) from public, anon, authenticated;
