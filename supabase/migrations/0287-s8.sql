-- =====================================================================
-- 0287 · Saga 8, seluruh aturan server (120 langkah, 12 bab). Tertutup untuk umum: S8aOpen = '0' (Bab 1-6), S8bOpen = '0' (Bab 7-12), hanya akun FiturPenguji. Syarat: Saga 6 tamat (langkah 75).
--   Satu migrasi untuk semua bab: terbitan berikutnya hanya tampilan, tanpa deploy database.
--   Ceritanya dimainkan di panggung sendiri (klien). Kapal, muatan, lokasi, dan rupa kapten TIDAK disentuh. Yang berubah di akun hanya hadiah: gold di langkah terakhir tiap bab (S8Gold1..12, sekali per bab), Tanda Jasa, dan satu rupa.
--   player_quests 's8': step = langkah terakhir yang selesai. data: t (waktu langkah terakhir), g<bab> (gold bab sudah cair), pundi (uang cerita, bukan gold), p (pilihan per langkah), c (catatan kecil klien), j<n> (bagian teka-teki yang terjawab), w<n> (jumlah salah).
--   s8_langkah : aturan tiap langkah. Boleh diubah GM (gm_atur); baris yang sudah diubah GM tidak ditimpa saat migrasi diulang.
--   s8_jawab   : sidik (hash) jawaban teka-teki ketik. GM bisa menambah padanan (gm_jawab) tanpa deploy. s8_salah: jawaban salah tersering, supaya padanan yang adil mudah ditemukan.
--   s8_jejak   : ringkasan pelayaran asli, dihitung sekali saat cerita dimulai. s8_surat: kalimat Surat Jalan (hanya pemiliknya) dan sambutan pilihan.
--   Permainan dinilai klien karena tidak memberi apa pun selain melanjutkan cerita; server hanya memeriksa urutan dan lama minimumnya.
--   S8Lewati = '5', '6', atau '5,6': bab itu dilewati, hadiahnya tetap cair.
--   Tidak membungkus fungsi lain. Kunci 's8' di getGameState dipasang di 0010. Idempoten.
-- =====================================================================
insert into game.config(key, value) values ('S8aOpen', '0'), ('S8bOpen', '0'), ('S8Lewati', ''),
  ('S8Gold1', '1000000'), ('S8Gold2', '1200000'), ('S8Gold3', '1800000'), ('S8Gold4', '1500000'), ('S8Gold5', '1500000'), ('S8Gold6', '1800000'),
  ('S8Gold7', '2200000'), ('S8Gold8', '2000000'), ('S8Gold9', '2000000'), ('S8Gold10', '3000000'), ('S8Gold11', '3000000'), ('S8Gold12', '4000000')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- 1. Tabel
-- ---------------------------------------------------------------------
create table if not exists game.s8_langkah (
  n          int primary key,
  bab        int not null,
  jenis      text not null,                 -- L layar, K teka-teki, M permainan, D dagang, T tarung, P kisah
  min_dtk    int not null default 5,        -- jarak paling singkat dari langkah sebelumnya
  sandi      int not null default 0,        -- banyaknya teka-teki ketik yang harus terjawab
  pundi_min  int not null default 0,
  pundi_maks int not null default 0,
  tj         text,                          -- Tanda Jasa
  rupa       text,                          -- rupa kapal
  diatur     boolean not null default false -- sudah diubah GM: migrasi tidak menimpanya
);
create table if not exists game.s8_jawab (
  n      int not null,
  bagian int not null,
  sidik  text not null,
  hasil  int not null default 0,            -- 0 benar, 1 hampir benar
  sumber text not null default 'migrasi',
  primary key (n, bagian, sidik)
);
create table if not exists game.s8_salah (
  n      int not null,
  bagian int not null,
  teks   text not null,
  kali   int not null default 1,
  primary key (n, bagian, teks)
);
create table if not exists game.s8_jejak (
  player_id uuid primary key references game.players(player_id) on delete cascade on update cascade,
  data      jsonb not null default '{}'::jsonb,
  at        timestamptz not null default now()
);
create table if not exists game.s8_surat (
  player_id uuid primary key references game.players(player_id) on delete cascade on update cascade,
  kalimat   text,
  salam     text,
  salam_at  timestamptz,
  at        timestamptz not null default now()
);
alter table game.s8_langkah enable row level security;
alter table game.s8_jawab enable row level security;
alter table game.s8_salah enable row level security;
alter table game.s8_jejak enable row level security;
alter table game.s8_surat enable row level security;
revoke all on game.s8_langkah, game.s8_jawab, game.s8_salah, game.s8_jejak, game.s8_surat from public, anon, authenticated;

insert into game.s8_langkah(n, bab, jenis, min_dtk, sandi, pundi_min, pundi_maks, tj, rupa) values
  (1,1,'L',12,0,0,0,null,null), (2,1,'K',4,0,0,0,null,null), (3,1,'M',8,0,0,0,null,null), (4,1,'D',8,1,0,200000,null,null), (5,1,'L',12,0,0,200000,null,null),
  (6,1,'K',4,0,0,200000,null,null), (7,1,'T',12,0,0,200000,null,null), (8,1,'D',8,0,0,200000,null,null), (9,1,'M',8,0,0,200000,null,null), (10,1,'P',5,0,0,200000,null,null),
  (11,2,'L',12,0,0,200000,null,null), (12,2,'D',8,1,0,200000,null,null), (13,2,'M',8,0,0,200000,null,null), (14,2,'K',4,0,0,200000,null,null), (15,2,'T',12,0,0,200000,null,null),
  (16,2,'L',12,0,0,200000,null,null), (17,2,'M',8,0,0,200000,null,null), (18,2,'D',8,0,0,200000,null,null), (19,2,'K',4,1,0,200000,null,null), (20,2,'T',12,0,0,200000,null,null),
  (21,3,'D',8,0,0,200000,null,null), (22,3,'M',8,0,0,200000,null,null), (23,3,'L',12,0,0,200000,null,null), (24,3,'K',4,0,0,200000,null,null), (25,3,'T',12,0,0,200000,null,null),
  (26,3,'D',8,1,0,200000,null,null), (27,3,'M',8,0,0,200000,null,null), (28,3,'L',12,0,0,200000,null,null), (29,3,'T',12,0,0,200000,null,null), (30,3,'K',4,1,0,200000,'s8_telapak',null),
  (31,4,'P',5,0,0,200000,null,null), (32,4,'D',8,0,0,200000,null,null), (33,4,'T',12,0,0,200000,null,null), (34,4,'L',12,0,0,200000,null,null), (35,4,'K',4,0,0,200000,null,null),
  (36,4,'M',8,0,0,200000,null,null), (37,4,'D',8,0,0,200000,null,null), (38,4,'L',12,0,0,200000,null,null), (39,4,'T',12,0,0,200000,null,null), (40,4,'P',5,0,0,200000,null,null),
  (41,5,'L',12,0,0,200000,null,null), (42,5,'D',8,0,0,200000,null,null), (43,5,'K',4,4,0,200000,null,null), (44,5,'M',8,0,0,200000,null,null), (45,5,'T',12,0,0,200000,null,null),
  (46,5,'L',12,0,0,200000,null,null), (47,5,'M',8,0,0,200000,null,null), (48,5,'K',4,0,0,200000,null,null), (49,5,'D',8,0,0,200000,null,null), (50,5,'T',12,0,0,200000,null,null),
  (51,6,'K',4,0,0,200000,null,null), (52,6,'M',8,1,0,200000,null,null), (53,6,'D',8,0,0,200000,null,null), (54,6,'L',12,0,0,200000,null,null), (55,6,'T',12,0,0,200000,null,null),
  (56,6,'M',8,0,0,200000,null,null), (57,6,'K',4,1,0,200000,null,null), (58,6,'L',12,0,0,200000,null,null), (59,6,'D',8,0,0,200000,null,null), (60,6,'T',12,0,0,200000,null,null),
  (61,7,'K',4,0,0,200000,null,null), (62,7,'L',12,0,0,200000,null,null), (63,7,'D',8,0,0,200000,null,null), (64,7,'M',8,0,0,200000,null,null), (65,7,'T',12,0,0,200000,null,null),
  (66,7,'K',4,1,0,200000,null,null), (67,7,'L',12,0,0,200000,null,null), (68,7,'P',5,0,0,200000,null,null), (69,7,'M',8,0,0,200000,null,null), (70,7,'T',12,0,0,200000,'s8_layar',null),
  (71,8,'L',12,0,0,200000,null,null), (72,8,'D',8,1,0,200000,null,null), (73,8,'M',8,0,0,200000,null,null), (74,8,'K',4,0,0,200000,null,null), (75,8,'P',5,0,0,200000,null,null),
  (76,8,'M',8,0,0,200000,null,null), (77,8,'T',12,0,0,200000,null,null), (78,8,'D',8,0,0,200000,null,null), (79,8,'L',12,0,0,200000,null,null), (80,8,'P',5,0,0,200000,'s8_bukantamat',null),
  (81,9,'K',4,0,0,200000,null,null), (82,9,'M',8,0,0,200000,null,null), (83,9,'L',12,0,0,200000,null,null), (84,9,'P',5,0,0,200000,null,null), (85,9,'M',8,0,0,200000,null,null),
  (86,9,'K',4,0,0,200000,null,null), (87,9,'P',5,0,0,200000,null,null), (88,9,'D',8,0,0,200000,null,null), (89,9,'T',12,0,0,200000,null,null), (90,9,'L',12,0,0,200000,null,null),
  (91,10,'D',8,0,0,200000,null,null), (92,10,'K',4,0,0,200000,null,null), (93,10,'T',12,0,0,200000,null,null), (94,10,'M',8,0,0,200000,null,null), (95,10,'L',12,0,0,200000,null,null),
  (96,10,'D',8,1,0,200000,null,null), (97,10,'T',12,0,0,200000,null,null), (98,10,'K',4,0,0,200000,null,null), (99,10,'T',12,0,0,200000,null,null), (100,10,'P',5,0,0,200000,null,null),
  (101,11,'K',4,0,0,200000,null,null), (102,11,'D',8,0,0,200000,null,null), (103,11,'T',12,0,0,200000,null,null), (104,11,'M',8,0,0,200000,null,null), (105,11,'L',12,0,0,200000,null,null),
  (106,11,'T',12,0,0,200000,null,null), (107,11,'K',4,1,0,200000,null,null), (108,11,'P',5,0,0,200000,null,null), (109,11,'L',12,0,5000,5000,'s8_bertiga',null), (110,11,'D',8,0,0,0,null,null),
  (111,12,'L',12,0,0,0,null,null), (112,12,'M',8,0,0,0,null,null), (113,12,'D',8,0,0,0,null,null), (114,12,'T',12,0,0,0,null,null), (115,12,'P',5,0,0,0,null,null),
  (116,12,'L',12,0,0,0,null,null), (117,12,'K',4,1,0,0,null,null), (118,12,'P',5,0,0,0,null,null), (119,12,'M',8,0,0,0,null,null), (120,12,'L',12,0,0,0,'s8_marantau','bentuk_gull')
on conflict (n) do update set bab = excluded.bab, jenis = excluded.jenis, min_dtk = excluded.min_dtk, sandi = excluded.sandi,
  pundi_min = excluded.pundi_min, pundi_maks = excluded.pundi_maks, tj = excluded.tj, rupa = excluded.rupa
where not game.s8_langkah.diatur;

insert into game.s8_jawab(n, bagian, sidik, hasil) values
  (4,1,'048bddc0b774fc72f377c515cc2884fdee765f2d225433cc6e19c9f1058e7bde',1), (4,1,'39c257d0a1baecac4a71e5e21afec52e11290edf2a808b4b6ca7386f291664b4',1),
  (4,1,'523bb3342c01bccdc958df7f5b7ca0b97091376152b56171925938fef1397c24',1), (4,1,'6e4c706b422e089bc184bf590b8615f6a05f1c8b350e2e025ed258804f02d72a',0),
  (12,1,'1658596b4a07b49435c5d63bec951da5bd627cdda473b435dfcd113fc88574d2',0), (12,1,'230cf9c515ef39f54cd0f1fedc257fa5d70728705e5a9d3da5c7ddf0d6b84822',0),
  (12,1,'6458da588c7e487813be4add92b2e217797cadc0bcf256374e9fe8f8988950d5',1), (19,1,'5e92b920c69127182f3f86635e45d8f65e8c907fd34d25465ff25cb70821da6d',0),
  (19,1,'8d3d393393b026a99ec89e714b9fb8be13602a5af83c6bbf407213df2a15a5c7',1), (19,1,'938fb4da81bdbcf25048ef0a8b0d4e753b0ead93b44f20791ef3ca5f3edfa1bb',1),
  (19,1,'e26d14546e38f95f819f753ca71a65509a7b183f0365a6e037e899a12b3ebe41',1), (26,1,'05912a865d692f19346f4e4f8ed6d00072e4eee42badfac24ef542f3cd3abadb',1),
  (26,1,'0c131e17af5daa257a7dee161f973812ae14d1d2fa7dae68fd83570f275a3eb4',0), (26,1,'4594cc68712d74b972de58628f37835de55a7f7dd052af32ad5bad703f253585',0),
  (26,1,'6153a9c6caec0a00ddc7354d88e656c0730ee476f7b2a184eeb53e253377ec6b',0), (26,1,'8d17ffcf7955fd32459b3b27acb8f60274b695ef0fcdac1f022dd070a773119e',0),
  (26,1,'aabbe2194897968447ff37a9cea13ce7009297ecf8d9f7a4f8c99d990f187b4d',0), (26,1,'bd905b281fc35d6e3d3746d0b25d3f2cd64d76d04fe71c1646ee245fcd0da3df',0),
  (30,1,'03b51bfaec49f4c3c7a045e6707a2984cb30fc2370ceea8c9c2c3ff19cc527ca',0), (30,1,'097f0ef915fab4bcfd43064ef30179e3aaa88df196d5746d8d9547f377802ac7',0),
  (30,1,'208df95440475495a8e3d4f4bb6dfe1db17c38d694296409df6fa1efe9ba746f',1), (30,1,'5a0fb3b606b06e9586280e8a1116130016b7b5465da1968f782853f17ff90dc7',1),
  (30,1,'5d515251498fb083161a89220e41f91e809e8b5dfcaa97433395b2bbccc4d4c3',1), (30,1,'61e915462767ae97c8432763a623a8dca6f5e3411624509579f8d1e4486f60a6',1),
  (30,1,'9075765f159e74c8d0b32622c3da2ad1402429287fd10fdc1e280cbaf064b1ff',0), (30,1,'cf41a57ab0733b416f5a5f0990e317ecddbda024c62695293049ee58ae42dd78',0),
  (43,1,'204b9dfc33c59255c8d1d2113ed5fcd6b4dc90837196a5559846cd43d333fea8',0), (43,1,'322cc6a3aae3b080d5611690ea80f692b35a27fa36f62d4e0bb2daa0bc4f46b9',1),
  (43,1,'7485d33bfc426a568e7b6597614abab8db381fc6d0ea93aedab484469aa39374',0), (43,1,'85feeab4e3526320d2ceba89d34f1496c4ffb3909709299d468e1a211804762d',0),
  (43,1,'e7ee69e2a2f5cf54ff92f662546fd2d663931709c0bc62e50b0c063cca1a098f',0), (43,1,'ff8225a3412e11b3faaaac4a75a4705a017ef59fbf007ad6fe8c3b8d8669910d',0),
  (43,2,'575d8c0b78e1cb4b4ec9c37a4ed458c505443032093917989e0f1897be1a7ce3',0), (43,2,'8490b8cee136e725cb278fccc74826a916a597b96a90d57929b9ff2579762993',1),
  (43,2,'a03e1f1d319450b3e13cf2afdcff30ef7fba0c5826d426b616d64518e02ed0e5',1), (43,2,'a2586ec78d71221568015a4ee3a3eb5222893d3766d9ba495a681a7878a79e0f',0),
  (43,2,'c2fd8019b08f8d18b9ce56d331bc3410eeefdbd4918886e39fd76228c05ad39a',0), (43,2,'e98330f8e43cc1a25f6b35c9f2c107d27b0cb1f032b40661336afad6f2ebf40f',0),
  (43,3,'16a424e99847a94132bd0b0d1826229240a845ea8072ca9d8e0f614a681461bf',0), (43,3,'3b4314b7c81b0ce80d35a24e3661b885be00db3cb5931d61bb15a5251d7df8a5',0),
  (43,3,'4cc7662c524a0fbaa08168988f980c6abe4bd4c347d7e83c1ceb0da16c484fdc',1), (43,3,'9551770eb6e40e2419b06fe8a45c3542cd2d2c48d3fb23749153062056fe4c69',0),
  (43,3,'c31f2b5d702736d94366f0ec11f6d2499e59dffc560d6a900a04c6df1cd89113',0), (43,4,'213989c67d202cfea55a5eca4ab28fbb5919177cbf5af90729818d043c8c96c4',0),
  (43,4,'512d70e3e1b0752d2b4b1034f1ff758ce6d12357f22b1bc7137cdab0da7f2892',1), (43,4,'5fe0f38790f987a4f8ecd0b90b2eb856c910fb2f0ef76783c838f5cf7cb3d337',1),
  (43,4,'a2e0f2c2009cc401558dd6572817b67421c9652f63f15c9294be617d987b3753',0), (52,1,'0a8a98e38f3ce87567545cf10b071a5fde19116e8e1e0569f1736c81de41b4bb',1),
  (52,1,'3722732cf284eb87d750e5b18905b7dd7e4b9c7dd0dc236af60d945c66d01b3b',1), (52,1,'43f7d3690f15f284e5140316f32e3bae349910c5496de9031203dc06f6c5a595',1),
  (52,1,'5d10507fdb7c6a03e235059cd185b19bd309339dfca0208e3c42995f8a5a9049',0), (52,1,'62da41c44c87c6c8cc5d0d0f6e5cf408d8da6330508b9e77d20c09dbb156625b',1),
  (57,1,'0db6d7a3e473d25cbfeb0a334811bf31a12e48a2a8c87215d521822739070ec5',0), (57,1,'1af9c5923c3d663f478a25af9b667013a59603c4f5dfe71371e69e5b84775157',0),
  (57,1,'236c8c43fe2a4721035ed66cec4a54074d1b3ab761bab1fb135beab8ea3d695e',1), (57,1,'2bf9121757cc9dbdd656d09a09ae1dfec45217e786ddad77a791ebdc61468716',1),
  (57,1,'4020e7be7d2a5d9092b6280a822b1102155c32240c8d9f530a3a5e932e349299',0), (57,1,'40b9e3b3b45bc25c5f5fbf501404761f2758be9de7536d210fc0992de376bf57',0),
  (57,1,'70402d56cf0fbed79b356ac59d0859b1fc9c20410afa4280e71093ce98e69f94',1), (57,1,'78427d6f9c4be35a950dd7019fb1a0ca76aca39c8e9451558ab7451d9b3444c9',0),
  (57,1,'9451f825ec5eaccd881d8de6c7a6f9fd5eece2c3e9f538f1a86cba70a0d9a646',0), (57,1,'9f4f711fd7b13392f99ee0b410f08712e4afe5159ec4c8ca24bc032b9f4e8986',1),
  (57,1,'a59d46ad09bf2e8092ab41c3c7a01d8cad6950f6e26ef6496bce50091cf49508',0), (57,1,'bb965596503a97e82667f3b23bbdd88d2fb14d1acb773c3183f6d3563d1662dd',0),
  (57,1,'c7dcdbc7b373e7de9e6e3b7aab7704f7d06d4428a31c14e1648d99f09bfd1bb0',1), (57,1,'d1e5dfe82bd6eef2a944be5d96bcab1777dc476b0880d5314ece1e062483420a',1),
  (57,1,'d26c2ed1524be81041f94538f24fe66a21b23e6b25be93555a98ad2d70dcb8ce',1), (66,1,'14c8c30aace7cf3196316d2b3bb066d2d3aadbce1c2199dd8a7c477941220438',1),
  (66,1,'161ae75bc0281a58b0ab9bebe1c5684d442846677857224d40fdc5e3ca8959c8',1), (66,1,'3e6a83b90d7df6e70ab7d6d967e85e68401dddc5420ce3ec54022dcdbbf0a785',1),
  (66,1,'4f76f31c7677b3fcdabe71e646e017a2411cab7e53bb40a09c9bc147e7c2d3e0',1), (66,1,'5b9b58e32dcd06f1f2c71b7168c7f52cdbf9ff759ac8309b09659a9e9f5fe59e',0),
  (66,1,'5e84c886596aab5f3029d9dbc143eb119b9bcd891e31331b54b5fceffc61a39d',0), (66,1,'6b773c44d1783bb6a5e079621bb32b7ffca29bd6ad2bbdd2adcc8af6284982e1',1),
  (66,1,'7a99fda3284c8009ff0b3405409b179cd259c5c5931d06b09acf384e5704c80e',1), (66,1,'7f4a52704905a68956d8d958e5f787ad8bea5ed032dfa809aac54b6db363364c',0),
  (66,1,'8763a410dedbafc1bc926c1da6601f22d99e8f07e4f9abf09184bbded4928810',0), (66,1,'930707c09824567ca389997ffec122c939250bfb0932406d388e855411bfdb24',0),
  (66,1,'9a9c61aba1d499eb466b883a57f9d1c85f88b328148a06019afce7586fa5ae0b',0), (66,1,'9ed5a92203d894b6e3eafd341bcd5a1c216e9200d46429bb9ed62d6344d16a8c',0),
  (66,1,'a692959f842deb1d026422c96d0d3004fb72998e1a7d42e9651dd0f838f18918',0), (66,1,'b2d34703eba97c7e2539d8d9556dff2f04656ca58a8ebe00a5b3424008c79516',0),
  (66,1,'ca81ca860550513654540c032de7cf4a37e5129271bc258c3a42fd62357359a2',1), (66,1,'e2223812253ab234bcd1971b649dbb0ab63df8d088e1bb86b6ebed1436de6d16',1),
  (66,1,'e774232778a43569f914c6ab9059dc0fb0b0e39cbbd415d4b5b3ff29af7db7c0',0), (66,1,'eb158cb6e2c5712890bdca7aa3685e1ea690a2f02996fc45e80d9e5a1738f46e',0),
  (66,1,'f6bce52c0ad00bfd7567124842ccccdcaf8714c881cdc69222e00bf4e2c933e2',0), (72,1,'02bdc7d6f5416cf03f85b0443c8ed2d8a78b45038454d1560ae79df7a16934ab',1),
  (72,1,'212e5be2d8e031a5e2d70c72ade80e04d4b3ce2571aba78e5c970ff8a6ffe6e3',1), (72,1,'594cb5e02facc832b963eb061da6fd67f9bf4824b46cdf7fd0a1ef7586d5b097',1),
  (72,1,'73b030d24b8413b211172c10118c75990e3398381f1798f78425d5941a98939a',0), (72,1,'afc24aaa83189eb7211e9b11c873d066ebedd1d980174a3c6a234e2a79eaf7cb',0),
  (72,1,'bd2e282898d1962a7d46a97ee1b4ff34838c0c24e707e0798fc4007748f7c8b8',0), (72,1,'fd00f8ff15795b4458371a47c84cf6a82f0af98190e260712fb7abaf016996f8',0),
  (96,1,'1203b0deb45a770dbca1079a6dc22f73b2308f0167976984aeead8120d1b4635',0), (96,1,'3418f20649e6814c8698f3470bf9f5eb5f230130222c74978f44a703030e741e',0),
  (96,1,'6326686cb6515e870352ff9cbb1be4d62f9bb616bd6ef032e0481354a795cdbc',1), (96,1,'979d66361926ab0c07cb7dd663b899a0c69d609d46dc2e94a48aff105649e2c5',1),
  (107,1,'2bb5f248eca8ec010c7c564dc6953677fb19878add6af1561aaa2cc63c70e698',1), (107,1,'4677b97174310e2a07ba542edffe78424283a6966a1d575dbd8a73714cd819a8',0),
  (107,1,'5856bdd3a1ca35a1ab1c96d216edb737924655562d223751bad8c1262d901ce9',0), (107,1,'76ae92b2f172381e7aabdcd21be881296e0a441987e2e6c57b9bb90e9140e61b',0),
  (107,1,'966078e0ba085a8e1acef60d394fd98954c9c6b232edf4c87211fab652bf12ef',1), (107,1,'d34232861f68f353d94b6c68fe8e7599cf9cfa6416f7c6315f03a838845f1c85',0),
  (107,1,'ef2d78e88ce2085f5c03a36394dab62d26e445f92cf95370dcbc3e337301feb0',0), (107,1,'fab32ad9b37472b605e94b060157153df57cb8f603ca0b95939f3945678c1274',1),
  (117,1,'052d6e8a76631160544d962b9a402b04c5c859271e7da5a4a838911a4a1e9d39',0), (117,1,'084a607c7bd99c969086269c8f51d639bb9ee7fb6cbb3cfaf990036617b3cd97',0),
  (117,1,'1f71c821ede37962e994fce2682667104c8094a16b52d3b38ab6d03bcfea7ca3',0), (117,1,'2124c3cdf40182fcf1375040a3cd0746e96015e2d97c1e1b3151daf267becb89',1),
  (117,1,'225ab303871853dd5b32ade7bb7a9d671cb904b5d6d6c0ed00074d61153b1147',1), (117,1,'25ee12ef073388f0406a9c91de53398b2e0cd110f59a3c054a52eec8691c9ab8',0),
  (117,1,'38fcf660c44c9d14677a8d42b29961dc951d708b46aa8d9e0900eea9b034fe12',0), (117,1,'4248b647053f4711f12e8cd8823b59ffa9943299b78bf8bd62ee54ac4934ac96',0),
  (117,1,'46117d77ca5eaede895d29c46ddf7700fb8dd6a32059a1e4220138bf866f57ea',0), (117,1,'4bae663cce3449c913d3511c42b7cad8c6c503db0965f0d3b742e2c1398e7f0d',0),
  (117,1,'59b79356e61bef9b29f5497f26a63dfe6cdd54ec49d8406b5103a197019551e1',0), (117,1,'60dc81e38c2db581bf8696f0542ab1e4f9009181cd4982f2110fc56ef05a2100',0),
  (117,1,'62290fb0f5b217814717cb191e5b8d920b3efe150cfbff1784d953b637224258',0), (117,1,'627f5a74651deed3010128b606f6af9f3bec4a301e88296d2575c459c5ae772f',1),
  (117,1,'716ef09a652d43464ab2ec11e0a0155144833c268d2530d01f3472058018fd83',0), (117,1,'7fd8e1581eee96b007a6bae9c09246e6fcbbb692b3d808f8f27aaa23d7b75d9c',1),
  (117,1,'9c2f41ce6e8b4faefb83de1c2a7e468e7eb15390148392251195b0d0961e796d',0), (117,1,'bc708d05b2f404ec39fd18052562d9034f8b1a287f1bcc4888b33cce43154f2e',0),
  (117,1,'c391743ea105cfd603d558c0517e85271efa96878f1951e55d650fd563565d74',0), (117,1,'cc204d5dfcf111e9c33fefe93789ebc8473a508af47bc81e0dbad0420b38ca0e',0),
  (117,1,'ccd68046c58014236bd0e0a6f1f27dd0784102661f09196c5f8f73f9eb230196',0), (117,1,'cdd6871cf7fa401acbbffc055a806d8dd0d5592232364401ee765a249395b5fd',0),
  (117,1,'ff893d76bc9361504b7ed22a93b854c9a58cf839481b281c3c855e62a6523594',0)
on conflict (n, bagian, sidik) do nothing;

-- Hadiah langkah terakhir. Belum aktif di Kedai sampai gambarnya terbit: dinyalakan GM (gm_rupa) atau saat gelombang kedua dibuka. Kunci s7 = aturan "tidak tampil sebelum dimiliki" (0267).
insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort)
values ('bentuk_gull', 'rupa', 'bentuk', null, 'The Wandering Gull', 'legenda', 0, null,
        'Kapal pertamamu. Dirawat, bukan diganti.', 'Syahbandar', '{"s7":true,"s8":true,"hint":"Belum terbuka."}'::jsonb, true, false, 356)
on conflict (id) do update set rak = excluded.rak, slot = excluded.slot, set_id = excluded.set_id, name = excluded.name, rarity = excluded.rarity, price = excluded.price,
  info = excluded.info, tokoh = excluded.tokoh, req = excluded.req, exclusive = excluded.exclusive, sort = excluded.sort;

-- ---------------------------------------------------------------------
-- 2. Dasar
-- ---------------------------------------------------------------------
create or replace function game.s8_ada() returns int language sql immutable as $$ select 120 $$;
create or replace function game.s8_step(p_pid uuid) returns int
language sql stable as $$ select coalesce((select step from game.player_quests where player_id = p_pid and quest_id = 's8'), 0) $$;
create or replace function game.s8_gerbang(p_pid uuid, p_bab int) returns boolean
language sql stable as $$ select game.fitur_on(p_pid, case when p_bab <= 6 then 'S8aOpen' else 'S8bOpen' end) $$;
-- GM boleh menguji tanpa menamatkan Saga 6, tapi hanya sesudah memakai alat GM (barisnya sudah ada)
create or replace function game.s8_eligible(p_pid uuid) returns boolean
language sql stable as $$
  select p_pid is not null and game.fitur_on(p_pid, 'S8aOpen')
    and (game.s6_step(p_pid) >= 75 or (game.is_gm(p_pid) and exists (select 1 from game.player_quests where player_id = p_pid and quest_id = 's8')))
$$;
-- Panggungnya boleh dibuka sekarang? null = boleh
create or replace function game.s8_halangan(p_pid uuid) returns text
language plpgsql stable as $$
begin
  if coalesce(game.pasir_era(p_pid), 'kini') <> 'kini' then return 'Ceritanya menunggu di masa kini, Kapten.'; end if;
  if game.s5_di_seberang(p_pid) then return 'Ceritanya menunggu di Mare, Kapten.'; end if;
  if exists (select 1 from game.player_location where player_id = p_pid and jsonb_typeof(pending_encounter) = 'object') then return 'Hadapi dulu yang menghadang, Kapten.'; end if;
  if game.in_transit(p_pid) then return 'Merapat dulu di pelabuhan, Kapten.'; end if;
  return null;
end $$;
-- hanya Bab 5 dan 6 yang boleh dilewati
create or replace function game.s8_lewati() returns int[]
language sql stable as $$
  select coalesce(array_agg(distinct x::int order by x::int), '{}'::int[])
    from regexp_split_to_table(coalesce(game.cfg('S8Lewati'), ''), '[^0-9]+') x where x in ('5', '6')
$$;
-- jawaban disamakan: huruf kecil, tanpa tanda baca, spasi, dan kata bantu
create or replace function game.s8_rapi(p text) returns text
language sql immutable as $$
  with w as (
    select x, o, x = any (array['si','sang','itu','ini','adalah','ialah','sebuah','seorang','seekor','yang','namanya','jawabannya','dari','ya','kah','pasti','mungkin']) h
      from regexp_split_to_table(translate(lower(left(coalesce(p, ''), 80)), 'àáâãäåèéêëìíîïòóôõöùúûü', 'aaaaaaeeeeiiiiooooouuuu'), '[^a-z0-9]+') with ordinality t(x, o) where x <> '')
  select coalesce(string_agg(x, '' order by o) filter (where not h), string_agg(x, '' order by o), '') from w
$$;
create or replace function game.s8_sidik(p_n int, p_bagian int, p_teks text) returns text
language sql immutable as $$ select encode(sha256(convert_to('s8|' || p_n || '|' || p_bagian || '|' || game.s8_rapi(p_teks), 'UTF8')), 'hex') $$;

-- ---------------------------------------------------------------------
-- 3. Jejak: pelayaran asli kapten, dihitung sekali
-- ---------------------------------------------------------------------
create or replace function game.s8_jejak_hitung(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare r jsonb;
begin
  with kota as (select distinct on (name) name, city_id from (select name, city_id from game.cities union all select 'Panggung Agung', 'jd_colosseum') k order by name, city_id),   -- nama lama Gelanggang Valodoom
  s as materialized (
    select l.ts, l.id, a.city_id a, b.city_id b
      from (select ts, id, regexp_match(message, '^Set sail from (.+) toward (.+)\.$') m from game.player_log where player_id = p_pid and message like 'Set sail from %') l
      join kota a on a.name = l.m[1] join kota b on b.name = l.m[2]),
  awal as (select ts, a, b from s order by ts, id limit 1),
  rute as (select a, b, count(*) n from s group by a, b order by count(*) desc, a, b limit 60),
  sering as (select b, count(*) n from s group by b order by count(*) desc, b limit 1)
  select jsonb_build_object(
      'mulai', to_char(coalesce((select ts from awal), p.created_at) at time zone 'Asia/Jakarta', 'YYYY-MM-DD'),
      'dari', coalesce((select a from awal), 'sunda_empire'), 'ke', coalesce((select b from awal), 'bjorneo'),
      'asli', exists (select 1 from awal),
      'n', (select count(*) from s), 'hari', (select count(distinct (ts at time zone 'Asia/Jakarta')::date) from s),
      'sering', (select b from sering), 'seringN', coalesce((select n from sering), 0),
      'menang', (select count(*) from game.combat_log c where c.player_id = p_pid and c.result = 'won'),
      'rute', coalesce((select jsonb_agg(jsonb_build_array(a, b, n) order by n desc, a, b) from rute), '[]'::jsonb))
    into r from game.players p where p.player_id = p_pid;
  return coalesce(r, '{}'::jsonb);
end $$;
create or replace function game.s8_jejak_pasang(p_pid uuid) returns void
language plpgsql as $$
begin
  if exists (select 1 from game.s8_jejak where player_id = p_pid) then return; end if;
  insert into game.s8_jejak(player_id, data) values (p_pid, game.s8_jejak_hitung(p_pid)) on conflict (player_id) do nothing;
end $$;

-- ---------------------------------------------------------------------
-- 4. Yang dilihat klien
-- ---------------------------------------------------------------------
-- ringkas, ikut getGameState. null = tidak berhak, atau sedang tidak di Mare masa kini
create or replace function game.s8_ringkas(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v int; v_b int;
begin
  if not game.s8_eligible(p_pid) or coalesce(game.pasir_era(p_pid), 'kini') <> 'kini' or game.s5_di_seberang(p_pid) then return null; end if;
  v := game.s8_step(p_pid); v_b := least(12, v / 10 + 1);
  return jsonb_build_object('step', v, 'ada', game.s8_ada(), 'bab', v_b, 'mulai', exists (select 1 from game.player_quests where player_id = p_pid and quest_id = 's8'),
    'tutup', v < game.s8_ada() and not game.s8_gerbang(p_pid, v_b));
end $$;
create or replace function game.s8_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare r jsonb := game.s8_ringkas(p_pid); dt jsonb; v int; d game.s8_langkah;
begin
  if r is null then return null; end if;
  select coalesce(data, '{}'::jsonb) into dt from game.player_quests where player_id = p_pid and quest_id = 's8'; dt := coalesce(dt, '{}'::jsonb);
  v := (r ->> 'step')::int;
  if v < game.s8_ada() and not (r ->> 'tutup')::boolean then
    select * into d from game.s8_langkah where n = v + 1;
    r := r || jsonb_build_object('d', jsonb_build_object('n', d.n, 'bab', d.bab, 'jenis', d.jenis, 'sandi', d.sandi, 'terjawab', coalesce(dt -> ('j' || d.n), '[]'::jsonb), 'salah', coalesce((dt ->> ('w' || d.n))::int, 0),
      'pundiMin', d.pundi_min, 'pundiMaks', d.pundi_maks));
  end if;
  return r || jsonb_build_object('pundi', coalesce((dt ->> 'pundi')::int, 0), 'pilih', coalesce(dt -> 'p', '{}'::jsonb), 'catat', coalesce(dt -> 'c', '{}'::jsonb), 'lewati', to_jsonb(game.s8_lewati()),
    'jejak', (select data from game.s8_jejak where player_id = p_pid),
    'surat', (select jsonb_build_object('kalimat', kalimat, 'salam', salam) from game.s8_surat where player_id = p_pid));
end $$;

-- ---------------------------------------------------------------------
-- 5. Menyelesaikan langkah. Semua dipanggil sesudah baris 's8' dikunci.
-- ---------------------------------------------------------------------
create or replace function game.s8_bayar(p_pid uuid, p_bab int) returns bigint
language plpgsql as $$
declare v_g bigint := greatest(0, game.cfg_num('S8Gold' || p_bab, 0))::bigint;
begin
  update game.player_quests set data = coalesce(data, '{}'::jsonb) || jsonb_build_object('g' || p_bab, v_g) where player_id = p_pid and quest_id = 's8' and not (coalesce(data, '{}'::jsonb) ? ('g' || p_bab));
  if not found then return 0; end if;
  if v_g > 0 then update game.players set gold = gold + v_g where player_id = p_pid; end if;
  perform game.log(p_pid, 'Marantau: bab ' || p_bab || ' selesai (+' || v_g || ' gold).');
  return v_g;
end $$;
-- di awal bab yang dilewati: loncat ke bab berikutnya, hadiahnya tetap cair
create or replace function game.s8_lompat(p_pid uuid) returns bigint
language plpgsql as $$
declare v int; v_l int[] := game.s8_lewati(); v_g bigint := 0;
begin
  select step into v from game.player_quests where player_id = p_pid and quest_id = 's8' for update;
  while v is not null and v % 10 = 0 and (v / 10 + 1) = any (v_l) and game.s8_gerbang(p_pid, v / 10 + 1) loop
    v_g := v_g + game.s8_bayar(p_pid, v / 10 + 1); v := v + 10;
    update game.player_quests set step = v, updated_at = now(), data = coalesce(data, '{}'::jsonb) || jsonb_build_object('t', game.now_ms()) where player_id = p_pid and quest_id = 's8';
  end loop;
  return v_g;
end $$;
create or replace function game.s8_tuntas(p_pid uuid, p_n int, p_pundi numeric, p_pilih text) returns jsonb
language plpgsql as $$
declare d game.s8_langkah; v_step int; dt jsonb; v_g bigint := 0; r jsonb := '{}'::jsonb; v_p int;
begin
  select step, coalesce(data, '{}'::jsonb) into v_step, dt from game.player_quests where player_id = p_pid and quest_id = 's8' for update;
  if v_step is null or v_step + 1 <> p_n then raise exception 'Ceritanya sudah bergeser, Kapten. Dengarkan lagi.'; end if;
  select * into d from game.s8_langkah where n = p_n;
  v_p := greatest(d.pundi_min, least(d.pundi_maks, floor(coalesce(p_pundi, (dt ->> 'pundi')::numeric, 0))))::int;   -- di luar batas: dijepit, bukan ditolak
  dt := (dt - ('j' || p_n) - ('w' || p_n)) || jsonb_build_object('pundi', v_p, 't', game.now_ms());
  if p_pilih is not null then dt := dt || jsonb_build_object('p', coalesce(dt -> 'p', '{}'::jsonb) || jsonb_build_object(p_n::text, p_pilih)); end if;
  update game.player_quests set step = p_n, data = dt, updated_at = now(), done_at = case when p_n >= game.s8_ada() then coalesce(done_at, now()) else done_at end where player_id = p_pid and quest_id = 's8';
  if p_n % 10 = 0 then v_g := game.s8_bayar(p_pid, d.bab); end if;
  if d.tj is not null then
    update game.players set meta = game.meta_merge(meta, jsonb_build_object('u', jsonb_build_object(d.tj, greatest(1, game.game_day())))) where player_id = p_pid;
    r := r || jsonb_build_object('tj', d.tj);
  end if;
  if d.rupa is not null then perform game.kd_grant(p_pid, d.rupa, 1, 's8'); r := r || jsonb_build_object('rupa', d.rupa); end if;
  if p_n >= game.s8_ada() then perform game.log(p_pid, 'Berangkat.'); end if;
  v_g := v_g + game.s8_lompat(p_pid);
  return r || jsonb_build_object('gold', v_g);
end $$;

-- ---------------------------------------------------------------------
-- 6. Kapten lain di dalam cerita: hanya nama dan rupa kapalnya. GM, akun bersanksi, dan yang bersembunyi dari Rekap tidak ikut.
-- ---------------------------------------------------------------------
create or replace function game.s8_tampil(p_pid uuid) returns boolean
language sql stable as $$
  select exists (select 1 from game.players p where p.player_id = p_pid and coalesce(p.character_name, '') <> '' and coalesce(p.archetype, '') <> '')
    and not game.is_gm(p_pid)
    and not exists (select 1 from game.players p where p.player_id = p_pid and lower(coalesce(p.username, '')) = any (string_to_array(lower(replace(coalesce(game.cfg('RekapSembunyi'), ''), ' ', '')), ',')))
    and not exists (select 1 from game.sanksi s where s.player_id = p_pid and s.jenis in ('bekukan', 'suspend', 'banned') and s.dicabut_at is null and (s.sampai is null or s.sampai > now()))
$$;
create or replace function game.s8_armada(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare k record; v jsonb; r jsonb := '[]'::jsonb;
begin
  for k in select p.player_id, p.character_name, s.ship_name from game.players p left join game.ships s on s.player_id = p.player_id
            where p.player_id <> p_pid and p.last_active > now() - interval '45 days' and game.s8_tampil(p.player_id) order by p.last_active desc, p.player_id limit 24 loop
    begin v := game.ship_visual(k.player_id); exception when others then v := null; end;
    r := r || jsonb_build_array(jsonb_build_object('nama', k.character_name, 'kapal', coalesce(k.ship_name, ''), 'v', v));
  end loop;
  return r;
end $$;
-- sambutan untuk kapten yang baru turun: dipilih kapten yang sudah tamat. Satu kapten selalu melihat sambutan yang sama selama daftarnya sama.
create or replace function game.s8_sambutan(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare r jsonb;
begin
  if coalesce(game.cfg('S8bOpen'), '0') <> '1' then return null; end if;
  with c as (select p.character_name nama, s.salam, row_number() over (order by s.salam_at desc, s.player_id) - 1 i, count(*) over () n
      from (select * from game.s8_surat where salam is not null and player_id <> p_pid order by salam_at desc limit 20) s join game.players p using (player_id) where game.s8_tampil(s.player_id))
  select jsonb_build_object('salam', salam, 'nama', nama) into r from c where i = mod(abs(hashtext(p_pid::text)::bigint), n);
  return r;
end $$;

-- ---------------------------------------------------------------------
-- 7. Pintu
-- ---------------------------------------------------------------------
-- a = ['status'] | ['mulai'] | ['maju', n, pundi|null, pilihan|null] | ['jawab', n, bagian, teks] | ['catat', {kunci: nilai}] | ['surat', kalimat] | ['salam', kode] | ['armada'] | ['sambutan']
create or replace function game.s8_act(p_pid uuid, a jsonb) returns jsonb
language plpgsql as $$
declare v_act text := lower(coalesce(game.arg(a, 0), '')); v_n int; v_b int; v_t text; w text; dt jsonb; d game.s8_langkah; v_step int; v_sisa numeric; r jsonb; v_h int; v_g bigint := 0; c jsonb;
begin
  if not game.s8_eligible(p_pid) then
    if v_act = 'status' then return jsonb_build_object('s8', null); end if;
    raise exception 'Aksi tidak dikenal.';
  end if;

  if v_act = 'mulai' then
    w := game.s8_halangan(p_pid); if w is not null then raise exception '%', w; end if;
    insert into game.player_quests(player_id, quest_id, step, data) values (p_pid, 's8', 0, jsonb_build_object('t', game.now_ms())) on conflict (player_id, quest_id) do nothing;
    perform game.s8_jejak_pasang(p_pid);
    return jsonb_build_object('s8', game.s8_view(p_pid));
  end if;

  select step, coalesce(data, '{}'::jsonb) into v_step, dt from game.player_quests where player_id = p_pid and quest_id = 's8' for update;   -- dua ketukan bersamaan mengantre di sini
  if v_act = 'status' then
    if v_step is not null then perform game.s8_jejak_pasang(p_pid); v_g := game.s8_lompat(p_pid); end if;
    return jsonb_build_object('s8', game.s8_view(p_pid), 'gold', v_g, 'newGold', (select gold from game.players where player_id = p_pid));
  end if;
  if v_step is null then raise exception 'Ceritanya belum dimulai, Kapten.'; end if;

  if v_act = 'maju' then
    v_n := game.arg_int(a, 1);
    if v_n between 1 and v_step then return jsonb_build_object('s8', game.s8_view(p_pid), 'maju', false); end if;   -- kiriman ulang sesudah koneksi putus: tidak berakibat apa-apa
    if v_n is distinct from v_step + 1 or v_n > game.s8_ada() then raise exception 'Ceritanya sudah bergeser, Kapten. Dengarkan lagi.'; end if;
    w := game.s8_halangan(p_pid); if w is not null then raise exception '%', w; end if;
    select * into d from game.s8_langkah where n = v_n;
    if not game.s8_gerbang(p_pid, d.bab) then raise exception 'Bab ini belum terbuka, Kapten.'; end if;
    if jsonb_array_length(coalesce(dt -> ('j' || v_n), '[]'::jsonb)) < d.sandi then raise exception 'Teka-tekinya belum terjawab, Kapten.'; end if;
    v_sisa := d.min_dtk - (game.now_ms() - coalesce((dt ->> 't')::bigint, 0)) / 1000.0;
    if v_sisa > 0 and not game.is_gm(p_pid) then return jsonb_build_object('s8', game.s8_view(p_pid), 'maju', false, 'tunggu', ceil(v_sisa)); end if;   -- klien menunggu lalu mengirim lagi sendiri
    v_t := lower(btrim(coalesce(game.arg(a, 3), ''))); if v_t = '' then v_t := null; elsif v_t !~ '^[a-z0-9_]{1,40}$' then raise exception 'Pilihan tidak dikenali.'; end if;
    r := game.s8_tuntas(p_pid, v_n, case when jsonb_typeof(a -> 2) = 'number' then (a ->> 2)::numeric end, v_t);
    return r || jsonb_build_object('s8', game.s8_view(p_pid), 'maju', true, 'newGold', (select gold from game.players where player_id = p_pid));
  end if;

  if v_act = 'jawab' then
    v_n := game.arg_int(a, 1); v_b := coalesce(game.arg_int(a, 2), 1); v_t := game.s8_rapi(game.arg(a, 3));
    select * into d from game.s8_langkah where n = v_n;
    if d.n is null or v_b < 1 or v_b > d.sandi then raise exception 'Aksi tidak dikenal.'; end if;
    if v_t = '' then raise exception 'Tulis jawabanmu dulu, Kapten.'; end if;
    if v_n <= v_step then return jsonb_build_object('s8', game.s8_view(p_pid), 'benar', true); end if;
    if v_n > v_step + 1 then return jsonb_build_object('s8', game.s8_view(p_pid), 'benar', false, 'dini', true); end if;   -- teka-teki di sampul buku boleh dicoba sejak awal; jawabannya tidak dibocorkan
    select hasil into v_h from game.s8_jawab where n = v_n and bagian = v_b and sidik = game.s8_sidik(v_n, v_b, v_t);
    if v_n = 117 and v_h is distinct from 0 and v_t = (select game.s8_rapi(character_name) from game.players where player_id = p_pid) then v_h := 0; end if;
    if v_h = 0 then
      c := coalesce(dt -> ('j' || v_n), '[]'::jsonb); if not (c @> to_jsonb(v_b)) then c := c || to_jsonb(v_b); end if;
      update game.player_quests set data = dt || jsonb_build_object('j' || v_n, c), updated_at = now() where player_id = p_pid and quest_id = 's8';
      return jsonb_build_object('s8', game.s8_view(p_pid), 'benar', true);
    end if;
    update game.player_quests set data = dt || jsonb_build_object('w' || v_n, least(999, coalesce((dt ->> ('w' || v_n))::int, 0) + 1)), updated_at = now() where player_id = p_pid and quest_id = 's8';
    if length(v_t) <= 40 and ((select count(*) from game.s8_salah where n = v_n) < 400 or exists (select 1 from game.s8_salah where n = v_n and bagian = v_b and teks = v_t)) then
      insert into game.s8_salah as x (n, bagian, teks) values (v_n, v_b, v_t) on conflict (n, bagian, teks) do update set kali = x.kali + 1;
    end if;
    return jsonb_build_object('s8', game.s8_view(p_pid), 'benar', false, 'hampir', v_h = 1);
  end if;

  if v_act = 'catat' then   -- catatan kecil milik klien (kebiasaan bertarung, pilihan di tengah adegan). Tidak berpengaruh ke hadiah.
    c := a -> 1; if jsonb_typeof(c) is distinct from 'object' then raise exception 'Aksi tidak dikenal.'; end if;
    if exists (select 1 from jsonb_object_keys(c) k where k !~ '^[a-z0-9_]{1,24}$') then raise exception 'Aksi tidak dikenal.'; end if;
    c := jsonb_strip_nulls(coalesce(dt -> 'c', '{}'::jsonb) || c);
    if length(c::text) > 4000 then raise exception 'Catatannya penuh, Kapten.'; end if;
    update game.player_quests set data = dt || jsonb_build_object('c', c) where player_id = p_pid and quest_id = 's8';
    return jsonb_build_object('s8', game.s8_view(p_pid));
  end if;

  if v_act = 'surat' then
    if v_step < 118 then raise exception 'Aksi tidak dikenal.'; end if;
    v_t := btrim(regexp_replace(coalesce(game.arg(a, 1), ''), '[[:cntrl:][:space:]]+', ' ', 'g'));
    if length(v_t) < 3 or length(v_t) > 120 then raise exception 'Satu kalimat, paling banyak 120 huruf.'; end if;
    insert into game.s8_surat(player_id, kalimat) values (p_pid, v_t) on conflict (player_id) do update set kalimat = excluded.kalimat, at = now();
    return jsonb_build_object('s8', game.s8_view(p_pid));
  end if;
  if v_act = 'salam' then   -- kode dari daftar di klien, bukan ketikan bebas
    v_t := lower(btrim(coalesce(game.arg(a, 1), ''))); if v_step < 119 or v_t !~ '^[a-z0-9_]{1,24}$' then raise exception 'Aksi tidak dikenal.'; end if;
    insert into game.s8_surat(player_id, salam, salam_at) values (p_pid, v_t, now()) on conflict (player_id) do update set salam = excluded.salam, salam_at = now();
    return jsonb_build_object('s8', game.s8_view(p_pid));
  end if;
  if v_act = 'armada' then
    if not game.s8_gerbang(p_pid, 10) then raise exception 'Aksi tidak dikenal.'; end if;
    return jsonb_build_object('armada', game.s8_armada(p_pid));
  end if;
  raise exception 'Aksi tidak dikenal.';
end $$;

-- lompatan GM: langkah n menjadi yang berikutnya. Gold bab yang pernah cair tidak cair lagi.
create or replace function game.s8_gm_taruh(p_pid uuid, p_n int) returns void
language plpgsql as $$
declare g jsonb;
begin
  select jsonb_object_agg(key, value) into g from game.player_quests q, jsonb_each(q.data) where q.player_id = p_pid and q.quest_id = 's8' and key ~ '^g[0-9]+$';
  insert into game.player_quests(player_id, quest_id, step, data) values (p_pid, 's8', p_n - 1, '{}'::jsonb) on conflict (player_id, quest_id) do nothing;
  update game.player_quests set step = p_n - 1, updated_at = now(), done_at = case when p_n > game.s8_ada() then now() end,
    data = coalesce(g, '{}'::jsonb) || jsonb_build_object('t', 0, 'pundi', case when p_n between 4 and 110 then 5000 else 0 end, 'c', case when p_n > 1 then coalesce(data -> 'c', '{}'::jsonb) else '{}'::jsonb end,
      'p', coalesce((select jsonb_object_agg(key, value) from jsonb_each(coalesce(data -> 'p', '{}'::jsonb)) where key::int < p_n), '{}'::jsonb))
   where player_id = p_pid and quest_id = 's8';
  perform game.s8_jejak_pasang(p_pid);
end $$;
create or replace function game.s8_gm_status(p_pid uuid) returns jsonb
language sql stable as $$
  select jsonb_build_object('bukaA', coalesce(game.cfg('S8aOpen'), '0') = '1', 'bukaB', coalesce(game.cfg('S8bOpen'), '0') = '1', 'lewati', to_jsonb(game.s8_lewati()),
    'rupa', coalesce((select active from game.kd_items where id = 'bentuk_gull'), false), 'langkah', least(game.s8_ada() + 1, game.s8_step(p_pid) + 1), 'ada', game.s8_ada(),
    'berhak', (select count(*) from game.player_quests where quest_id = 's6' and step >= 75), 'main', (select count(*) from game.player_quests where quest_id = 's8'), 'tamat', (select count(*) from game.player_quests where quest_id = 's8' and step >= game.s8_ada()),
    'kapten', (select coalesce(jsonb_agg(jsonb_build_object('nama', coalesce(nullif(p.character_name, ''), p.username), 'u', p.username, 'langkah', q.step, 'diam', greatest(0, floor(extract(epoch from now() - q.updated_at) / 60))) order by q.step desc, p.username), '[]'::jsonb)
      from (select player_id, step, updated_at from game.player_quests where quest_id = 's8' order by step desc, player_id limit 60) q join game.players p using (player_id)),
    'salah', (select coalesce(jsonb_agg(jsonb_build_object('n', n, 'bagian', bagian, 'teks', teks, 'kali', kali) order by kali desc, n, teks), '[]'::jsonb) from (select * from game.s8_salah order by kali desc, n, teks limit 30) s),
    'diatur', (select coalesce(jsonb_agg(n order by n), '[]'::jsonb) from game.s8_langkah where diatur))
$$;

-- GM: gm_status | gm_gerbang a|b 0|1 | gm_lewati '5,6' | gm_rupa 0|1 | gm_langkah n | gm_bantu username | gm_jawab n bagian teks | gm_atur n kolom nilai
create or replace function public.api_s8(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), '')); v_n int; v_b int; v_t uuid; v_s int; v_k text; v_v int; v_g bigint;
begin
  if v_pid is null then raise exception 'Aksi tidak dikenal.'; end if;
  if v_act = 'sambutan' then return jsonb_build_object('sambutan', game.s8_sambutan(v_pid)); end if;
  if v_act not like 'gm\_%' then return game.s8_act(v_pid, a); end if;
  if not game.is_gm(v_pid) then raise exception 'Aksi tidak dikenal.'; end if;

  if v_act = 'gm_gerbang' then
    v_k := lower(coalesce(game.arg(a, 1), '')); if v_k not in ('a', 'b') then raise exception 'Gerbangnya a atau b.'; end if;
    perform game.cfg_set(case v_k when 'a' then 'S8aOpen' else 'S8bOpen' end, case when game.arg(a, 2) = '1' then '1' else '0' end);
    if v_k = 'b' and game.arg(a, 2) = '1' then update game.kd_items set active = true where id = 'bentuk_gull'; end if;
  elsif v_act = 'gm_lewati' then
    if coalesce(game.arg(a, 1), '') not in ('', '5', '6', '5,6') then raise exception 'Yang bisa dilewati hanya Bab 5 dan 6.'; end if;
    perform game.cfg_set('S8Lewati', coalesce(game.arg(a, 1), ''));
  elsif v_act = 'gm_rupa' then update game.kd_items set active = (game.arg(a, 1) = '1') where id = 'bentuk_gull';
  elsif v_act = 'gm_langkah' then   -- hanya akun GM ini
    v_n := game.arg_int(a, 1); if v_n is null or v_n < 1 or v_n > game.s8_ada() + 1 then raise exception 'Langkah 1 sampai %.', game.s8_ada() + 1; end if;
    perform game.s8_gm_taruh(v_pid, v_n);
  elsif v_act = 'gm_bantu' then   -- kapten yang macet: satu langkahnya diselesaikan, hadiah babnya tetap cair
    select player_id into v_t from game.players where lower(username) = lower(btrim(coalesce(game.arg(a, 1), ''))); if v_t is null then raise exception 'Kapten itu tidak ditemukan.'; end if;
    select step into v_s from game.player_quests where player_id = v_t and quest_id = 's8' for update;
    if v_s is null or v_s >= game.s8_ada() then raise exception 'Kapten itu tidak sedang di tengah cerita.'; end if;
    if not game.s8_gerbang(v_t, v_s / 10 + 1) then raise exception 'Kapten itu sedang menunggu bab berikutnya dibuka.'; end if;
    perform game.s8_tuntas(v_t, v_s + 1, null, null);
  elsif v_act = 'gm_jawab' then
    v_n := game.arg_int(a, 1); v_b := coalesce(game.arg_int(a, 2), 1); v_k := game.s8_rapi(game.arg(a, 3));
    if not exists (select 1 from game.s8_langkah where n = v_n and v_b between 1 and sandi) then raise exception 'Quest itu tidak punya teka-teki ketik.'; end if;
    if v_k = '' then raise exception 'Tulis jawabannya.'; end if;
    insert into game.s8_jawab(n, bagian, sidik, hasil, sumber) values (v_n, v_b, game.s8_sidik(v_n, v_b, v_k), 0, 'gm') on conflict (n, bagian, sidik) do update set hasil = 0, sumber = 'gm';
    delete from game.s8_salah where n = v_n and bagian = v_b and teks = v_k;
  elsif v_act = 'gm_atur' then
    v_n := game.arg_int(a, 1); v_k := lower(coalesce(game.arg(a, 2), '')); v_v := game.arg_int(a, 3);
    if not exists (select 1 from game.s8_langkah where n = v_n) then raise exception 'Langkah 1 sampai %.', game.s8_ada(); end if;
    if v_k = 'pulih' then update game.s8_langkah set diatur = false where n = v_n;
    elsif v_v is null or v_v < 0 or v_v > 1000000 then raise exception 'Isi angka.';
    elsif v_k = 'min_dtk' then update game.s8_langkah set min_dtk = least(600, v_v), diatur = true where n = v_n;
    elsif v_k = 'sandi' then   -- hanya boleh dikurangi: 0 = teka-tekinya dilepas
      update game.s8_langkah set sandi = least(sandi, v_v), diatur = true where n = v_n;
    elsif v_k = 'pundi_maks' then update game.s8_langkah set pundi_maks = greatest(pundi_min, v_v), diatur = true where n = v_n;
    else raise exception 'Yang bisa diatur: min_dtk, sandi, pundi_maks, pulih.'; end if;
  elsif v_act <> 'gm_status' then raise exception 'Aksi tidak dikenal.'; end if;
  return jsonb_build_object('gm', game.s8_gm_status(v_pid), 's8', game.s8_view(v_pid));
end $$;
select game.expose('api_s8');

revoke all on function game.s8_ada(), game.s8_step(uuid), game.s8_gerbang(uuid, int), game.s8_eligible(uuid), game.s8_halangan(uuid), game.s8_lewati(), game.s8_rapi(text), game.s8_sidik(int, int, text), game.s8_jejak_hitung(uuid), game.s8_jejak_pasang(uuid),
  game.s8_ringkas(uuid), game.s8_view(uuid), game.s8_bayar(uuid, int), game.s8_lompat(uuid), game.s8_tuntas(uuid, int, numeric, text), game.s8_tampil(uuid), game.s8_armada(uuid), game.s8_sambutan(uuid), game.s8_act(uuid, jsonb), game.s8_gm_taruh(uuid, int), game.s8_gm_status(uuid)
  from public, anon, authenticated;
