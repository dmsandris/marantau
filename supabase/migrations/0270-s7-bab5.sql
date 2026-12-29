-- =====================================================================
-- 0270 · Saga 7 Tahap B3: langkah 39-50 (Bab 5). Tertutup di belakang S7bOpen.
--   Langkah 43: tiga wahana dicatat satu per satu lewat aksi "robot" (r_lempar, r_komidi, r_mata); menang atau kalah sama saja.
--   Langkah 50 selesai = hadiah bab dibayar sekali (S7Gold5), lalu kapalnya hanyut ke pulau ketiga.
--   s7_hanyut: kapal langsung berada di pulau berikutnya. Selama ceritanya masih di jalan, klien menutup layar dengan langit malam (S7Bab4),
--     jadi nama pulaunya tidak terlihat sebelum waktunya dan kapten yang keluar di tengah jalan tidak kehilangan apa pun.
--   Menggantikan s7_steps dan s7_hanyut dari 0269. Aman diulang.
-- =====================================================================
insert into game.config(key, value) values ('S7Gold5', '4000000') on conflict (key) do nothing;

create or replace function game.s7_steps() returns jsonb
language sql immutable as $$ select '[
  {"n":1,"bab":1,"at":"tavern","pilih":["tua","muda","keduanya","tidak_ada"],"benar":"tidak_ada"},
  {"n":2,"bab":1,"laut":true,"g":true,"item":"gigi"},
  {"n":3,"bab":1,"c":"rantai_lama","at":"balaikongsi","cari":true},
  {"n":4,"bab":1,"c":"rantai_lama","at":"balaikongsi"},
  {"n":5,"bab":1,"c":"rantai_lama","at":"balaikongsi","kirim":{"besi":40,"silk":30,"oli_hitam":20,"kayu_cendana":10,"emas":5,"beras":20}},
  {"n":6,"bab":1,"c":"rantai_lama","at":"balaikongsi","g":true},
  {"n":7,"bab":1,"c":"rantai_lama","at":"balaikongsi"},
  {"n":8,"bab":1,"c":"rantai_lama","at":"balaikongsi"},
  {"n":9,"bab":2,"c":"marie_regal"},
  {"n":10,"bab":2,"c":"marie_regal","cari":true,"robot":["ship","market","tavern"],"pilih":["r02","p14","k11","tidak_ada"],"benar":"tidak_ada"},
  {"n":11,"bab":2,"c":"marie_regal","at":"tasks","cari":true},
  {"n":12,"bab":2,"c":"toogood","at":"tavern","cari":true},
  {"n":13,"bab":2,"c":"marie_regal","at":"ship","cari":true,"g":true},
  {"n":14,"bab":2,"c":"marie_regal","at":"market","cari":true},
  {"n":15,"bab":2,"c":"marie_regal","at":"warehouse","cari":true,"g":true},
  {"n":16,"bab":2,"c":"marie_regal","at":"bank","cari":true,"g":true},
  {"n":17,"bab":2,"c":"marie_regal","at":"library","cari":true,"g":true},
  {"n":18,"bab":2,"c":"marie_regal","at":"market","item":"flux"},
  {"n":19,"bab":3,"c":"rantai_lama","tempur":true,"g":true},
  {"n":20,"bab":3,"c":"rantai_lama","at":"balaikongsi"},
  {"n":21,"bab":3,"c":"rantai_lama","at":"balaikongsi","rupa":"bentuk_airship"},
  {"n":22,"bab":3,"c":"rantai_lama","at":"balaikongsi","mg":["tali","layar"]},
  {"n":23,"bab":3,"c":"rantai_lama","at":"balaikongsi","mg":["batu","geladak"]},
  {"n":24,"bab":3,"c":"rantai_lama","at":"balaikongsi","g":true},
  {"n":25,"bab":3,"c":"rantai_lama","at":"balaikongsi","cari":true,"item":"halaman"},
  {"n":26,"bab":3,"c":"rantai_lama","at":"setsail","pindah":"s5_h1"},
  {"n":27,"bab":4,"c":"s5_h1"},
  {"n":28,"bab":4,"c":"s5_h1"},
  {"n":29,"bab":4,"c":"s5_h1"},
  {"n":30,"bab":4,"c":"s5_h1","at":"pub","cari":true},
  {"n":31,"bab":4,"c":"s5_h1","at":"pasar","cari":true},
  {"n":32,"bab":4,"c":"s5_h1","at":"bank","cari":true},
  {"n":33,"bab":4,"c":"s5_h1","at":"hotel","cari":true,"mg":["listen","lantai_atlantis"]},
  {"n":34,"bab":4,"c":"s5_h1","pilih":["salah","ikut"]},
  {"n":35,"bab":4,"c":"s5_h1"},
  {"n":36,"bab":4,"c":"s5_h1"},
  {"n":37,"bab":4,"c":"s5_h1"},
  {"n":38,"bab":4,"c":"s5_h1","gold":"S7Gold4","hanyut":"s5_h2"},
  {"n":39,"bab":5,"c":"s5_h2"},
  {"n":40,"bab":5,"c":"s5_h2"},
  {"n":41,"bab":5,"c":"s5_h2"},
  {"n":42,"bab":5,"c":"s5_h2","at":"gerbang","cari":true},
  {"n":43,"bab":5,"c":"s5_h2","at":"taman","cari":true,"robot":["lempar","komidi","mata"]},
  {"n":44,"bab":5,"c":"s5_h2","at":"balon","cari":true},
  {"n":45,"bab":5,"c":"s5_h2","at":"loket","cari":true,"g":true},
  {"n":46,"bab":5,"c":"s5_h2","at":"badut","cari":true},
  {"n":47,"bab":5,"c":"s5_h2","at":"kayuh","cari":true,"g":true},
  {"n":48,"bab":5,"c":"s5_h2"},
  {"n":49,"bab":5,"c":"s5_h2","at":"tenda","cari":true},
  {"n":50,"bab":5,"c":"s5_h2","g":true,"gold":"S7Gold5","hanyut":"s5_h3"}
]'::jsonb $$;

create or replace function game.s7_hanyut(p_pid uuid, p_kota text) returns void
language plpgsql as $$
begin
  if not game.s7_di_hilang(p_pid) or not game.s7_kota(p_kota) then return; end if;
  perform game.s7_pindah(p_pid, p_kota);
  update game.ships set condition = game.voy_max_cond(p_pid) where player_id = p_pid;
end $$;

-- kapten yang sedang hanyut menurut cara lama (0269) langsung sampai
do $$
declare k record;
begin
  for k in select l.player_id, l.destination_city_id from game.player_location l join game.s5_state s using (player_id) join game.player_quests q on q.player_id = l.player_id and q.quest_id = 's7'
    where s.dunia = 'hilang' and q.step = 38 and l.destination_city_id = 's5_h2' loop perform game.s7_hanyut(k.player_id, k.destination_city_id); end loop;
end $$;

revoke all on function game.s7_steps(), game.s7_hanyut(uuid, text) from public, anon, authenticated;
