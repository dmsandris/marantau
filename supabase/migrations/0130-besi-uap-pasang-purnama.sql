-- =====================================================================
-- 0130 · Dua set Agung (Kedai Rantau Batch 4), dibayar keping rantau.
--   besi_uap       : req mahkota (tersembunyi sampai Saga 4 tamat, konsisten kd_list 0080)
--   pasang_purnama : req ikan (Buku Ikan lengkap; tampil terkunci dengan petunjuk)
--   Kesaktian "Tekanan Penuh" dan "Bulan Menuntun" otomatis saat set lengkap terpasang. Idempoten.
-- =====================================================================
insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort) values
  ('lambung_pelat_keling', 'rupa', 'lambung', 'besi_uap', 'Pelat Keling Baja', 'agung', 1800, null,
   'Pelat baja berkeling, panel tembaga, pipa dan katup yang menyemburkan uap bergiliran.', null, '{"mahkota":true,"hint":"Terbuka setelah Saga 4 Bagian I."}', false, true, 450),
  ('layar_kipas_tembaga', 'rupa', 'layar', 'besi_uap', 'Kipas Bilah Tembaga', 'agung', 1800, null,
   'Layar berupa tujuh bilah tembaga yang berayun seperti kipas.', null, '{"mahkota":true,"hint":"Terbuka setelah Saga 4 Bagian I."}', false, true, 451),
  ('haluan_gigi_ombak', 'rupa', 'haluan', 'besi_uap', 'Gigi Pemecah Ombak', 'agung', 1800, null,
   'Roda gigi besar di haluan, makin cepat berputar makin laju kapal.', null, '{"mahkota":true,"hint":"Terbuka setelah Saga 4 Bagian I."}', false, true, 452),
  ('lambang_cerobong', 'rupa', 'lambang', 'besi_uap', 'Cerobong dan Gigi Kait', 'agung', 1800, null,
   'Cerobong berasap dengan manometer dan dua roda gigi kecil yang berputar berlawanan.', null, '{"mahkota":true,"hint":"Terbuka setelah Saga 4 Bagian I."}', false, true, 453),
  ('datang_peluit_uap', 'rupa', 'kedatangan', 'besi_uap', 'Peluit Uap Dermaga', 'agung', 1800, null,
   'Saat merapat: semburan uap dan percik api, lampu haluan berkedip tiga kali.', null, '{"mahkota":true,"hint":"Terbuka setelah Saga 4 Bagian I."}', false, true, 454),
  ('haluan_pari_manta', 'rupa', 'haluan', 'pasang_purnama', 'Pari Manta', 'agung', 2000, null,
   'Pari manta putih mengepak pelan di haluan, ekornya melenggok.', null, '{"ikan":true,"hint":"Lengkapi Buku Ikan (semua ikan) untuk membuka set ini."}', false, true, 460),
  ('lambung_karang_hidup', 'rupa', 'lambung', 'pasang_purnama', 'Karang Hidup', 'agung', 1800, null,
   'Lambung ditumbuhi karang bercabang yang berpendar lembut, gelembung naik sesekali.', null, '{"ikan":true,"hint":"Lengkapi Buku Ikan (semua ikan) untuk membuka set ini."}', false, true, 461),
  ('layar_riak_bulan', 'rupa', 'layar', 'pasang_purnama', 'Riak Bulan', 'agung', 1800, null,
   'Layar biru dengan bulan purnama dan riak yang melebar dari bayangannya.', null, '{"ikan":true,"hint":"Lengkapi Buku Ikan (semua ikan) untuk membuka set ini."}', false, true, 462),
  ('aura_cincin_pasang', 'rupa', 'aura', 'pasang_purnama', 'Cincin Pasang', 'agung', 1800, null,
   'Cincin air melingkari kapal, plankton bercahaya mengitarinya.', null, '{"ikan":true,"hint":"Lengkapi Buku Ikan (semua ikan) untuk membuka set ini."}', false, true, 463),
  ('datang_pasang_naik', 'rupa', 'kedatangan', 'pasang_purnama', 'Pasang Naik', 'agung', 1600, null,
   'Saat merapat: kapal terangkat pasang sejenak, plankton menyembur dari lambung.', null, '{"ikan":true,"hint":"Lengkapi Buku Ikan (semua ikan) untuk membuka set ini."}', false, true, 464)
on conflict (id) do update set
  rak = excluded.rak, slot = excluded.slot, set_id = excluded.set_id, name = excluded.name, rarity = excluded.rarity,
  price = excluded.price, info = excluded.info, tokoh = excluded.tokoh, req = excluded.req, exclusive = excluded.exclusive,
  active = excluded.active, sort = excluded.sort;

do $$
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and p.proname = 'kd_set_name_up') then
    alter function game.kd_set_name(text) rename to kd_set_name_up;
    alter function game.kd_set_info(text) rename to kd_set_info_up;
  end if;
end $$;
create or replace function game.kd_set_name(p_set text) returns text
language sql immutable as $$
  select case p_set when 'besi_uap' then 'Set Besi Uap Dok Karat' when 'pasang_purnama' then 'Set Pasang Purnama' else game.kd_set_name_up(p_set) end
$$;
create or replace function game.kd_set_info(p_set text) returns text
language sql immutable as $$
  select case p_set
    when 'besi_uap' then 'Kapal besi bertenaga uap dari dok tua: pelat keling, cerobong, dan roda gigi yang berputar.'
    when 'pasang_purnama' then 'Kapal yang dituntun bulan purnama: karang hidup, pari manta, dan plankton bercahaya.'
    else game.kd_set_info_up(p_set) end
$$;
revoke all on function game.kd_set_name_up(text) from public, anon, authenticated;
revoke all on function game.kd_set_info_up(text) from public, anon, authenticated;
