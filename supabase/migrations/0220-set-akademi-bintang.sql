-- =====================================================================
-- 0220 · Set Akademi Bintang (Kedai Rantau): 10 rupa, Layar sampai Penghuni, total 10.000 keping.
--   Gerbang uji: config RupaAkademiBintangOpen = '0' -> hanya akun di FiturPenguji yang melihat dan bisa membeli.
--   '1' = terbuka untuk semua. Syarat memakai req {"uji": "<kunci config>"} (dilayani lapisan 0212).
--   Kesaktian "Paus Bintang" otomatis saat kesepuluh slot terpasang. Idempoten.
-- =====================================================================
insert into game.config(key, value) values ('RupaAkademiBintangOpen', '0') on conflict (key) do nothing;

insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort)
select x.id, 'rupa', x.slot, 'akademi_bintang', x.name, 'agung', x.price, null, x.info, null,
       '{"uji":"RupaAkademiBintangOpen","hint":"Belum dibuka di Kedai."}'::jsonb, false, true, x.sort
  from (values
  ('layar_peta_rasi', 'layar', 'Layar Peta Rasi', 1300, 'Layar nila bergambar rasi bintang; sesekali bintang jatuh melintas.', 520),
  ('lambung_menara_akademi', 'lambung', 'Lambung Menara Akademi', 1300, 'Dinding batu akademi dengan jendela lengkung yang menyala.', 521),
  ('haluan_hantu_astrolab', 'haluan', 'Burung Hantu Astrolab', 1200, 'Burung hantu penjaga jam bintang yang mengepakkan sayap di haluan.', 522),
  ('panji_bulan_sabit', 'panji', 'Panji Bulan Sabit', 700, 'Kain ungu bertiang emas berlambang sabit dan bintang.', 523),
  ('aura_kitab_terbang', 'aura', 'Lima Kitab Terbang', 1600, 'Lima kitab mantra mengepak mengitari kapal, meninggalkan debu cahaya.', 524),
  ('lambang_bola_ramal', 'lambang', 'Bola Ramal', 700, 'Bola kristal berpusar dalam gelang emas di atas tiang tertinggi.', 525),
  ('jejak_debu_bintang', 'jejak', 'Jejak Debu Bintang', 700, 'Pita cahaya sian dan ungu bertabur kerlip di buritan.', 526),
  ('meriam_kristal_mantra', 'meriam', 'Meriam Kristal Mantra', 600, 'Moncong berkristal yang melepaskan bola mantra.', 527),
  ('datang_gerbang_rasi', 'kedatangan', 'Gerbang Rasi', 800, 'Tiba lewat gerbang cahaya; rasi tersambung satu per satu.', 528),
  ('penghuni_penyihir_rasi', 'penghuni', 'Penyihir Rasi', 1100, 'Tetua berjubah bintang yang merapal mantra di geladak.', 529)
  ) as x(id, slot, name, price, info, sort)
on conflict (id) do update set
  rak = excluded.rak, slot = excluded.slot, set_id = excluded.set_id, name = excluded.name, rarity = excluded.rarity,
  price = excluded.price, info = excluded.info, tokoh = excluded.tokoh, req = excluded.req, exclusive = excluded.exclusive,
  active = excluded.active, sort = excluded.sort;

do $$
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and p.proname = 'kd_set_name_ab') then
    alter function game.kd_set_name(text) rename to kd_set_name_ab;
    alter function game.kd_set_info(text) rename to kd_set_info_ab;
  end if;
end $$;

create or replace function game.kd_set_name(p_set text) returns text
language sql immutable as $$
  select case p_set when 'akademi_bintang' then 'Set Akademi Bintang' else game.kd_set_name_ab(p_set) end
$$;
create or replace function game.kd_set_info(p_set text) returns text
language sql immutable as $$
  select case p_set when 'akademi_bintang' then 'Paus Bintang: paus cahaya berenang di langit kapal, dan kelima kitab sesekali tersambung menjadi rasi pelindung.'
    else game.kd_set_info_ab(p_set) end
$$;

revoke all on function game.kd_set_name_ab(text) from public, anon, authenticated;
revoke all on function game.kd_set_info_ab(text) from public, anon, authenticated;
