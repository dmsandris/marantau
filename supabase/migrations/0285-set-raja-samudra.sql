-- =====================================================================
-- 0285 · Kedai Rantau: Set Raja Samudra (10 rupa, 15.000 keping). Kedatangan: laut menyembur, kapal naik di dalam gelembung raksasa, lalu gelembungnya pecah.
--   Tertutup untuk umum: hanya akun FiturPenguji yang melihat sampai RupaSamudraOpen = '1'. Ubahan GM tidak tertimpa. Idempoten.
-- =====================================================================
insert into game.config(key, value) values ('RupaSamudraOpen', '0') on conflict (key) do nothing;

insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort)
select v.id, 'rupa', v.slot, 'raja_samudra', v.name, 'agung', v.price, null, v.info, null, '{"uji":"RupaSamudraOpen","hint":"Belum dibuka di Kedai."}'::jsonb, false, true, v.sort
from (values
    ('layar_mahkota_ombak', 'layar', 'Layar Mahkota Ombak', 2000, 'Layar bersisik warna laut dangkal, berpita mutiara di atas dan ombak emas di kaki, dengan trisula di tengahnya.', 580),
    ('lambung_mutiara_samudra', 'lambung', 'Lambung Mutiara Samudra', 2000, 'Lambung biru palung berjalur kulit mutiara, dengan kerang raksasa berisi mutiara di buritan.', 581),
    ('haluan_kuda_ombak', 'haluan', 'Haluan Kuda Ombak', 1800, 'Kuda laut kerajaan bersurai sirip, muncul dari gulungan ombak di haluan.', 582),
    ('panji_trisula', 'panji', 'Panji Trisula', 1000, 'Panji biru berujung ekor ikan di bawah trisula emas.', 583),
    ('aura_arus_samudra', 'aura', 'Aura Arus Samudra', 2400, 'Tiga arus laut mengitari kapal, lengkap dengan kawanan ikan dan gelembung yang naik.', 584),
    ('lambang_trisula_mutiara', 'lambang', 'Lambang Trisula Mutiara', 1100, 'Trisula emas di atas kipas kerang, dengan mutiara besar yang berdenyut.', 585),
    ('jejak_ombak_raja', 'jejak', 'Jejak Ombak Raja', 1000, 'Buih berkilau di belakang kapal, sesekali ikan terbang melompat mengikutinya.', 586),
    ('meriam_kerang_samudra', 'meriam', 'Meriam Kerang Samudra', 900, 'Moncong kerang berbingkai emas yang menyemprotkan air bergiliran.', 587),
    ('datang_gelembung_samudra', 'kedatangan', 'Gelembung Raja Samudra', 1700, 'Laut menyembur, kapalmu naik dari dasar di dalam gelembung raksasa, lalu gelembungnya pecah dan kapal jatuh ke air.', 588),
    ('penghuni_gurita', 'penghuni', 'Gurita Bermahkota', 1100, 'Gurita kecil bermahkota emas yang melempar tiga mutiara tanpa pernah menjatuhkannya.', 589)
  ) as v(id, slot, name, price, info, sort)
on conflict (id) do update set
  rak = excluded.rak, slot = excluded.slot, set_id = excluded.set_id, name = excluded.name, rarity = excluded.rarity,
  price = excluded.price, info = excluded.info, tokoh = excluded.tokoh, req = excluded.req, exclusive = excluded.exclusive,
  active = excluded.active, sort = excluded.sort;

-- Nama dan keterangan set: menyambung rantai yang ada (pola 0283).
do $$
begin
  if position('raja_samudra' in (select prosrc from pg_proc where oid = 'game.kd_set_name(text)'::regprocedure)) = 0 then
    drop function if exists game.kd_set_name_rs(text); alter function game.kd_set_name(text) rename to kd_set_name_rs;
  end if;
  if position('raja_samudra' in (select prosrc from pg_proc where oid = 'game.kd_set_info(text)'::regprocedure)) = 0 then
    drop function if exists game.kd_set_info_rs(text); alter function game.kd_set_info(text) rename to kd_set_info_rs;
  end if;
end $$;
create or replace function game.kd_set_name(p_set text) returns text
language sql immutable as $$ select case p_set when 'raja_samudra' then 'Set Raja Samudra' else game.kd_set_name_rs(p_set) end $$;
create or replace function game.kd_set_info(p_set text) returns text
language sql immutable as $$ select case p_set when 'raja_samudra' then 'Takhta Samudra: raja laut bermahkota karang duduk di kipas kerang raksasa di belakang kapal, diapit dua ombak bergulung dan air mancur.' else game.kd_set_info_rs(p_set) end $$;
revoke all on function game.kd_set_name(text) from public, anon, authenticated;
revoke all on function game.kd_set_info(text) from public, anon, authenticated;
revoke all on function game.kd_set_name_rs(text) from public, anon, authenticated;
revoke all on function game.kd_set_info_rs(text) from public, anon, authenticated;
