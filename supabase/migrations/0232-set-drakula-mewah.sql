-- 0232: Set Drakula "Sang Count" (nama & keterangan baru) dan penghuni Set Drakula serta Ninja Bulan dipensiunkan.
-- Barang penghuni tidak dihapus (kepemilikan tetap tercatat), hanya dinonaktifkan dan dilepas dari kapal.
-- Set kini lengkap dengan 9 rupa (Drakula, 15.000 keping) dan 8 rupa (Ninja Bulan, 13.500 keping).
-- Keping yang sudah dibayar untuk penghuni yang dipensiunkan dikembalikan, sekali saja.

update game.kd_items set active = false where id in ('penghuni_bangsawan_malam', 'penghuni_ninja_bulan');

update game.kd_loadout set equipped = equipped - 'penghuni'
 where equipped ->> 'penghuni' in ('penghuni_bangsawan_malam', 'penghuni_ninja_bulan');
update game.kd_lemari set equipped = equipped - 'penghuni'
 where equipped ->> 'penghuni' in ('penghuni_bangsawan_malam', 'penghuni_ninja_bulan');

update game.kd_items i set price = x.price
  from (values
    ('layar_sayap_malam', 2000), ('lambung_eboni_gotik', 2200), ('haluan_taji_perak', 2500), ('panji_jubah_merah', 1000),
    ('aura_kelelawar', 2500), ('lambang_bulan_merah', 1000), ('jejak_kabut_malam', 1100), ('meriam_besi_malam', 1100),
    ('datang_seribu_kelelawar', 1600),
    ('lambung_ninja_bulan', 2200), ('haluan_bilah_bulan', 2700), ('panji_sashimono_bulan', 1000), ('aura_ninja_bulan', 2700),
    ('lambang_bintang_bulan', 1000), ('jejak_bayangan_merah', 1200), ('meriam_kunai_perak', 1200), ('datang_asap_ninja', 1500)
  ) as x(id, price)
 where i.id = x.id;

-- pengembalian keping penghuni: sebesar yang dibayar; baris 'kembali <barang>' di catatan keping mencegah dobel
do $$
declare r record;
begin
  for r in
    select l.player_id, substr(l.catatan, 6) as item, sum(-l.delta)::bigint as bayar
      from game.keping_log l
     where l.sumber = 'kedai' and l.delta < 0 and l.catatan in ('beli penghuni_bangsawan_malam', 'beli penghuni_ninja_bulan')
       and not exists (select 1 from game.keping_log k where k.player_id = l.player_id and k.catatan = 'kembali ' || substr(l.catatan, 6))
     group by l.player_id, l.catatan
  loop
    perform game.keping_add(r.player_id, r.bayar, 'kedai', 'kembali ' || r.item);
    perform game.log(r.player_id, 'Kedai Rantau: ' || to_char(r.bayar, 'FM999G999') || ' keping dikembalikan untuk penghuni set yang ditarik.');
  end loop;
end $$;

update game.kd_items i set name = x.name, info = x.info
  from (values
    ('layar_sayap_malam', 'Layar Beludru Count', 'Beludru merah anggur bermotif damas, berbingkai emas, dengan lambang bermahkota.'),
    ('lambung_eboni_gotik', 'Lambung Istana Obsidian', 'Pelitur hitam berlis emas, jendela gotik menyala, dan menara di buritan.'),
    ('haluan_taji_perak', 'Haluan Naga Emas', 'Naga emas bersayap yang mencengkeram rubi.'),
    ('panji_jubah_merah', 'Panji Bangsawan', 'Panji panjang beludru merah berumbai emas, bertombak rubi.'),
    ('aura_kelelawar', 'Aura Kandil Bangsawan', 'Kandil emas bernyala mengitari kapalmu bersama kelopak mawar.'),
    ('lambang_bulan_merah', 'Lambang Mahkota Malam', 'Lambang emas bermahkota di depan bulan darah.'),
    ('jejak_kabut_malam', 'Jejak Mawar Malam', 'Kabut merah anggur, kelopak mawar, dan percik emas di buritan.'),
    ('meriam_besi_malam', 'Meriam Emas Hitam', 'Moncong hitam bercincin emas berkilat rubi.'),
    ('datang_seribu_kelelawar', 'Panggilan Sang Count', 'Istana bangkit dari laut, ribuan kelelawar memanggil kapalmu dalam satu dentuman.')
  ) as x(id, name, info)
 where i.id = x.id;

create or replace function game.kd_set_info(p_set text) returns text
language sql immutable as $$
  select case p_set when 'drakula' then 'Istana Sang Count: istana gotik menjulang di belakang kapal dengan bulan darah raksasa, kilat, dan kelelawar dari menaranya.'
    when 'ninja_bulan' then 'Penjagaan Bulan: lingkar bulan perak di balik kepala sang penjaga dan bulu-bulu yang berguguran.'
    else game.kd_set_info_dr(p_set) end
$$;
