-- =====================================================================
-- 0275 · Kedai Rantau: rupa lucu. Tiga penghuni (2.500 keping) dan tiga aura (1.800 keping), terbuka untuk semua pemain
--   (permintaan pemilik, 30 Des 2026). RupaLucuOpen = '0' menutup keenamnya lagi; ubahan GM tidak tertimpa. Idempoten.
-- =====================================================================
insert into game.config(key, value) values ('RupaLucuOpen', '1') on conflict (key) do nothing;

insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort)
select v.id, 'rupa', v.slot, null, v.name, 'agung', v.price, null, v.info, null, '{"uji":"RupaLucuOpen","hint":"Belum dibuka di Kedai."}'::jsonb, false, true, v.sort
from (values
    ('penghuni_kapibara', 'penghuni', 'Kapibara Berendam', 2500, 'Kapibara berendam di bak kayu hangat dengan jeruk di kepala. Jeruknya kadang tercebur, dan ia melambaikan handuk.', 560),
    ('penghuni_bebek_baris', 'penghuni', 'Barisan Anak Bebek', 2500, 'Induk bebek berpita diikuti lima anaknya. Si bungsu selalu tertinggal, terpeleset, lalu berlari menyusul.', 561),
    ('penghuni_berang_kembar', 'penghuni', 'Berang-berang Kembar', 2500, 'Dua berang-berang bersyal yang menari, saling melempar kerang, berguling, dan melambai.', 562),
    ('aura_kupu_kupu', 'aura', 'Taman Kupu-kupu', 1800, 'Kupu-kupu pastel mengitari kapal, bunga bermekaran di pagar. Sayapnya berpendar saat malam.', 563),
    ('aura_awan_permen', 'aura', 'Awan Permen', 1800, 'Pelangi dengan tiga awan tersenyum yang menurunkan permen dan bintang. Kadang ada yang bersin konfeti.', 564),
    ('aura_surat_cinta', 'aura', 'Surat Cinta', 1800, 'Amplop bersayap mengitari kapal, bergantian terbuka dan melepas hati serta pita.', 565)
  ) as v(id, slot, name, price, info, sort)
on conflict (id) do update set
  rak = excluded.rak, slot = excluded.slot, set_id = excluded.set_id, name = excluded.name, rarity = excluded.rarity,
  price = excluded.price, info = excluded.info, tokoh = excluded.tokoh, req = excluded.req, exclusive = excluded.exclusive,
  active = excluded.active, sort = excluded.sort;
