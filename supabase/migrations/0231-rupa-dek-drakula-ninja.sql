-- 0231: penghuni Maung Biru dan Kelinci Pesulap (masing-masing 2.500), Set Drakula (10 rupa, 10.000 keping),
-- Set Ninja Bulan (9 rupa tanpa layar, 8.700 keping). Semua tertutup untuk umum: hanya penguji yang melihatnya
-- sampai RupaMaungOpen / RupaKelinciOpen / RupaDrakulaOpen / RupaNinjaOpen = '1'.

insert into game.config(key, value) values ('RupaMaungOpen', '0') on conflict (key) do nothing;
insert into game.config(key, value) values ('RupaDrakulaOpen', '0') on conflict (key) do nothing;

insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort)
values ('penghuni_maung', 'rupa', 'penghuni', null, 'Maung Biru', 'agung', 2500, null,
        'Harimau berbulu biru yang mondar-mandir di dek, berselimut aura biru.', null,
        '{"uji":"RupaMaungOpen","hint":"Belum dibuka di Kedai."}'::jsonb, false, true, 539)
on conflict (id) do update set slot = excluded.slot, set_id = excluded.set_id, name = excluded.name, rarity = excluded.rarity,
  price = excluded.price, info = excluded.info, req = excluded.req, active = excluded.active, sort = excluded.sort;

insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort)
select x.id, 'rupa', x.slot, 'drakula', x.name, 'agung', x.price, null, x.info, null,
       '{"uji":"RupaDrakulaOpen","hint":"Belum dibuka di Kedai."}'::jsonb, false, true, x.sort
  from (values
    ('layar_sayap_malam', 'layar', 'Layar Sayap Malam', 1300, 'Satin hitam bertepi lengkung seperti jubah, dengan bulan sabit perak.', 540),
    ('lambung_eboni_gotik', 'lambung', 'Lambung Eboni Gotik', 1300, 'Kayu hitam berkilap, lis perak, dan jendela lengkung bercahaya merah redup.', 541),
    ('haluan_taji_perak', 'haluan', 'Haluan Taji Perak', 1600, 'Taji lengkung perak berpermata merah.', 542),
    ('panji_jubah_merah', 'panji', 'Panji Jubah Merah', 600, 'Panji panjang hitam berlapis merah tua.', 543),
    ('aura_kelelawar', 'aura', 'Aura Kawanan Kelelawar', 1500, 'Kawanan kelelawar mengitari kapalmu dalam kabut ungu.', 544),
    ('lambang_bulan_merah', 'lambang', 'Lambang Bulan Merah', 600, 'Bulan merah di atas tiang tertinggi.', 545),
    ('jejak_kabut_malam', 'jejak', 'Jejak Kabut Malam', 700, 'Kabut gelap tipis tertinggal di buritan.', 546),
    ('meriam_besi_malam', 'meriam', 'Meriam Besi Malam', 700, 'Moncong besi hitam bercincin merah.', 547),
    ('datang_seribu_kelelawar', 'kedatangan', 'Kepak Seribu Kelelawar', 800, 'Kawanan kelelawar menyapu langit saat kapalmu merapat.', 548),
    ('penghuni_bangsawan_malam', 'penghuni', 'Tuan Bangsawan Malam', 900, 'Bangsawan berjubah yang tenang berdiri di dek bersama kelelawarnya.', 549)
  ) as x(id, slot, name, price, info, sort)
on conflict (id) do update set slot = excluded.slot, set_id = excluded.set_id, name = excluded.name, rarity = excluded.rarity,
  price = excluded.price, info = excluded.info, req = excluded.req, active = excluded.active, sort = excluded.sort;

insert into game.config(key, value) values ('RupaKelinciOpen', '0') on conflict (key) do nothing;
insert into game.config(key, value) values ('RupaNinjaOpen', '0') on conflict (key) do nothing;

insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort)
values ('penghuni_kelinci_sulap', 'rupa', 'penghuni', null, 'Kelinci Pesulap', 'agung', 2500, null,
        'Kelinci bertopi sulap dan berdasi yang berjalan di dek sambil menebar bunga.', null,
        '{"uji":"RupaKelinciOpen","hint":"Belum dibuka di Kedai."}'::jsonb, false, true, 538)
on conflict (id) do update set slot = excluded.slot, set_id = excluded.set_id, name = excluded.name, rarity = excluded.rarity,
  price = excluded.price, info = excluded.info, req = excluded.req, active = excluded.active, sort = excluded.sort;

insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort)
select x.id, 'rupa', x.slot, 'ninja_bulan', x.name, 'agung', x.price, null, x.info, null,
       '{"uji":"RupaNinjaOpen","hint":"Belum dibuka di Kedai."}'::jsonb, false, true, x.sort
  from (values
    ('lambung_ninja_bulan', 'lambung', 'Lambung Zirah Bulan', 1300, 'Pernis hitam berlapis bilah zirah bertali merah dan lis perak.', 550),
    ('haluan_bilah_bulan', 'haluan', 'Haluan Bilah Bulan', 1600, 'Bilah sabit perak dengan rumbai merah.', 551),
    ('panji_sashimono_bulan', 'panji', 'Panji Sashimono Bulan', 600, 'Bendera tegak hitam berbingkai merah berlambang bulan sabit.', 552),
    ('aura_ninja_bulan', 'aura', 'Rusuk Penjaga Bulan', 1500, 'Rusuk bilah bulan mengurung kapalmu, dijaga raksasa bertopeng yang tenang dan bersayap.', 553),
    ('lambang_bintang_bulan', 'lambang', 'Lambang Bintang Bulan', 600, 'Bintang lempar perak berputar pelan di dalam cincin merah.', 554),
    ('jejak_bayangan_merah', 'jejak', 'Jejak Bayangan Merah', 700, 'Guratan cepat merah dan perak di belakang kapal.', 555),
    ('meriam_kunai_perak', 'meriam', 'Meriam Kunai Perak', 700, 'Moncong perak yang sesekali melontarkan bilah kunai.', 556),
    ('datang_asap_ninja', 'kedatangan', 'Langkah Bayangan', 800, 'Kapal merapat dalam letupan asap merah-hitam; rusuk pelindung tumbuh dari air.', 557),
    ('penghuni_ninja_bulan', 'penghuni', 'Penjaga Ninja Bulan', 900, 'Ninja berzirah hitam bertali merah, siaga di dek.', 558)
  ) as x(id, slot, name, price, info, sort)
on conflict (id) do update set slot = excluded.slot, set_id = excluded.set_id, name = excluded.name, rarity = excluded.rarity,
  price = excluded.price, info = excluded.info, req = excluded.req, active = excluded.active, sort = excluded.sort;

do $$
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and p.proname = 'kd_set_name_dr') then
    alter function game.kd_set_name(text) rename to kd_set_name_dr;
    alter function game.kd_set_info(text) rename to kd_set_info_dr;
  end if;
end $$;

create or replace function game.kd_set_name(p_set text) returns text
language sql immutable as $$
  select case p_set when 'drakula' then 'Set Drakula' when 'ninja_bulan' then 'Set Ninja Bulan' else game.kd_set_name_dr(p_set) end
$$;
create or replace function game.kd_set_info(p_set text) returns text
language sql immutable as $$
  select case p_set when 'drakula' then 'Malam Sang Bangsawan: bulan merah di balik kapal dan kawanan kelelawar yang sesekali melintas.'
    when 'ninja_bulan' then 'Penjagaan Bulan: lingkar bulan perak di balik kepala sang penjaga dan bulu-bulu yang berguguran.'
    else game.kd_set_info_dr(p_set) end
$$;

revoke all on function game.kd_set_name_dr(text) from public, anon, authenticated;
revoke all on function game.kd_set_info_dr(text) from public, anon, authenticated;
