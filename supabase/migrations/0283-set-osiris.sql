-- =====================================================================
-- 0283 · Kedai Rantau: Set Osiris "Raja Gurun" (10 rupa, 15.000 keping). Aura Badai Pasir dan kapal yang tersusun dari butiran pasir saat tiba.
--   Tertutup untuk umum: hanya akun FiturPenguji yang melihat sampai RupaOsirisOpen = '1'. Ubahan GM tidak tertimpa. Idempoten.
-- =====================================================================
insert into game.config(key, value) values ('RupaOsirisOpen', '0') on conflict (key) do nothing;

insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort)
select v.id, 'rupa', v.slot, 'osiris', v.name, 'agung', v.price, null, v.info, null, '{"uji":"RupaOsirisOpen","hint":"Belum dibuka di Kedai."}'::jsonb, false, true, v.sort
from (values
    ('layar_papirus_raja', 'layar', 'Layar Papirus Raja', 2000, 'Kain papirus gading berpita lapis dan aksara emas, dengan kumbang bersayap di tengahnya.', 570),
    ('lambung_bahtera_surya', 'lambung', 'Lambung Bahtera Surya', 2000, 'Lambung emas tempa berjalur lapis, mata pelindung di haluan, dan kuil kecil di buritan.', 571),
    ('haluan_kobra_raja', 'haluan', 'Haluan Kobra Raja', 1800, 'Kobra emas bermahkota matahari, mendesiskan pasir ke depan kapal.', 572),
    ('panji_maat', 'panji', 'Panji Maat', 1000, 'Panji linen berlambang bulu kebenaran, digantung di bawah cakram matahari bertanduk.', 573),
    ('aura_badai_pasir', 'aura', 'Aura Badai Pasir', 2400, 'Badai pasir mengurung kapal: tiga pusaran mengorbit, butiran melesat, dan aksara emas melayang.', 574),
    ('lambang_kumbang_surya', 'lambang', 'Lambang Kumbang Surya', 1100, 'Kumbang lapis bersayap mengangkat matahari di atas tiang.', 575),
    ('jejak_gelombang_pasir', 'jejak', 'Jejak Gelombang Pasir', 1000, 'Laut di belakang kapal berubah menjadi gelombang pasir berkilau.', 576),
    ('meriam_singa_gurun', 'meriam', 'Meriam Mata Surya', 900, 'Moncong emas dan lapis bersinar matahari, menyemburkan pasir bergiliran.', 577),
    ('datang_raja_pasir', 'kedatangan', 'Kebangkitan Raja Pasir', 1700, 'Langit menguning, piramida dan raja bangkit, lalu butiran pasir menyusun kapalmu dari air sampai puncak tiang.', 578),
    ('penghuni_jakal', 'penghuni', 'Jakal Penjaga', 1100, 'Jakal hitam berkalung emas yang berbaring di peti makam, telinganya selalu siaga.', 579)
  ) as v(id, slot, name, price, info, sort)
on conflict (id) do update set
  rak = excluded.rak, slot = excluded.slot, set_id = excluded.set_id, name = excluded.name, rarity = excluded.rarity,
  price = excluded.price, info = excluded.info, tokoh = excluded.tokoh, req = excluded.req, exclusive = excluded.exclusive,
  active = excluded.active, sort = excluded.sort;

-- Nama dan keterangan set: menyambung rantai yang ada (pola 0244; 0231 dan 0244 membuat ulang fungsi dasarnya setiap deploy).
do $$
begin
  -- bila fungsi yang aktif sudah versi Osiris (migrasi diulang sendirian), jangan diganti nama: ia akan memanggil dirinya sendiri
  if position('osiris' in (select prosrc from pg_proc where oid = 'game.kd_set_name(text)'::regprocedure)) = 0 then
    drop function if exists game.kd_set_name_os(text); alter function game.kd_set_name(text) rename to kd_set_name_os;
  end if;
  if position('osiris' in (select prosrc from pg_proc where oid = 'game.kd_set_info(text)'::regprocedure)) = 0 then
    drop function if exists game.kd_set_info_os(text); alter function game.kd_set_info(text) rename to kd_set_info_os;
  end if;
end $$;
create or replace function game.kd_set_name(p_set text) returns text
language sql immutable as $$ select case p_set when 'osiris' then 'Set Osiris' else game.kd_set_name_os(p_set) end $$;
create or replace function game.kd_set_info(p_set text) returns text
language sql immutable as $$ select case p_set when 'osiris' then 'Takhta Raja Gurun: raja raksasa, matahari, piramida, dan obelisk menjulang di belakang kapal di tengah badai pasir.' else game.kd_set_info_os(p_set) end $$;
revoke all on function game.kd_set_name(text) from public, anon, authenticated;
revoke all on function game.kd_set_info(text) from public, anon, authenticated;
revoke all on function game.kd_set_name_os(text) from public, anon, authenticated;
revoke all on function game.kd_set_info_os(text) from public, anon, authenticated;
