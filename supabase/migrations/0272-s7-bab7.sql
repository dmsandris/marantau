-- =====================================================================
-- 0272 · Saga 7 Tahap B5: langkah 63-71 (Bab 7). Tertutup di belakang S7bOpen.
--   Bab pertama yang membuat kapten berlayar sendiri di antara tiga pulau: lembah, taman, lalu kota (pintunya mengikuti s7_buka, 0268).
--   Langkah 66 dan 71: dua pertempuran besar, dinilai klien seperti permainan lain (kalah = lapor "gagal", hanya jeda).
--   Langkah 65 dan 71: jawaban diingat (pilih65, pilih71) dan tidak mengubah hadiah. Langkah 71 selesai = hadiah bab dibayar sekali (S7Gold7).
--   s7_view: jawaban yang diingat ikut dikirim ke klien (pilih55 dipakai langkah 64 dan 76, pilih65 dipakai epilog).
--   Menggantikan s7_steps (0271) dan s7_view (0268). Aman diulang.
-- =====================================================================
insert into game.config(key, value) values ('S7Gold7', '5500000') on conflict (key) do nothing;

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
  {"n":50,"bab":5,"c":"s5_h2","g":true,"gold":"S7Gold5","hanyut":"s5_h3"},
  {"n":51,"bab":6,"c":"s5_h3","g":true},
  {"n":52,"bab":6,"c":"s5_h3"},
  {"n":53,"bab":6,"c":"s5_h3","at":"mande","cari":true},
  {"n":54,"bab":6,"c":"s5_h3","at":"kampung","cari":true,"g":true},
  {"n":55,"bab":6,"c":"s5_h3","at":"mande","cari":true,"pilih":["jujur","diam"]},
  {"n":56,"bab":6,"c":"s5_h3","at":"kandang","cari":true},
  {"n":57,"bab":6,"c":"s5_h3","at":"loket","cari":true},
  {"n":58,"bab":6,"c":"s5_h3","at":"panggung","cari":true,"pilih":["pulang","kursi"]},
  {"n":59,"bab":6,"c":"s5_h3","at":"kandang","cari":true,"mg":["listen","kaki_gajah"]},
  {"n":60,"bab":6,"c":"s5_h3","at":"mande","cari":true},
  {"n":61,"bab":6,"c":"s5_h3"},
  {"n":62,"bab":6,"c":"s5_h3","at":"panggung","cari":true,"g":true,"gold":"S7Gold6"},
  {"n":63,"bab":7,"c":"s5_h3"},
  {"n":64,"bab":7,"c":"s5_h3"},
  {"n":65,"bab":7,"c":"s5_h2","pilih":["tonton","sakelar"]},
  {"n":66,"bab":7,"c":"s5_h2","g":true},
  {"n":67,"bab":7,"c":"s5_h1","at":"pub","cari":true},
  {"n":68,"bab":7,"c":"s5_h1","at":"balai","cari":true},
  {"n":69,"bab":7,"c":"s5_h1","at":"bintang","cari":true},
  {"n":70,"bab":7,"c":"s5_h1","at":"menara","cari":true},
  {"n":71,"bab":7,"c":"s5_h1","g":true,"pilih":["upik","berdiri"],"gold":"S7Gold7"}
]'::jsonb $$;

create or replace function game.s7_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb := game.s7_view_s7b(p_pid);
begin
  if not game.s7_di_hilang(p_pid) then return v; end if;
  v := coalesce(v, '{}'::jsonb) || jsonb_build_object('hilang', true, 'babak', game.s7_babak(p_pid), 'kenal', (select coalesce(jsonb_agg(k order by k), '[]'::jsonb) from jsonb_object_keys(game.s7_kenal(p_pid)) k));
  return v || jsonb_build_object('data', coalesce(v -> 'data', '{}'::jsonb) || coalesce((select jsonb_object_agg(e.key, e.value) from game.player_quests q, jsonb_each(q.data) e where q.player_id = p_pid and q.quest_id = 's7' and e.key ~ '^pilih[0-9]+$'), '{}'::jsonb));
end $$;

revoke all on function game.s7_steps(), game.s7_view(uuid) from public, anon, authenticated;
