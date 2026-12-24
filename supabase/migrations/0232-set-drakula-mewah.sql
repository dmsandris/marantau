-- 0232: Set Drakula "Sang Count" (nama & keterangan baru) dan penghuni Set Drakula serta Ninja Bulan dipensiunkan.
-- Barang penghuni tidak dihapus (kepemilikan tetap tercatat), hanya dinonaktifkan dan dilepas dari kapal.
-- Set kini lengkap dengan 9 rupa (Drakula) dan 8 rupa (Ninja Bulan). Harga per rupa tidak berubah.

update game.kd_items set active = false where id in ('penghuni_bangsawan_malam', 'penghuni_ninja_bulan');

update game.kd_loadout set equipped = equipped - 'penghuni'
 where equipped ->> 'penghuni' in ('penghuni_bangsawan_malam', 'penghuni_ninja_bulan');
update game.kd_lemari set equipped = equipped - 'penghuni'
 where equipped ->> 'penghuni' in ('penghuni_bangsawan_malam', 'penghuni_ninja_bulan');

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
