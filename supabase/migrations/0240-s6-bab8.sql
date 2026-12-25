-- =====================================================================
-- 0240 · S6 Bab 8 (langkah 54-60)
--   sisip3 = kode tabung yang ketiga petunjuknya diulang dalam satu langkah (54): s6_view.sisip menjadi larik tiga lambang.
--   Langkah 57: hanya satu pertanyaan yang memajukan cerita. Empat yang lain dijawab di klien tanpa jeda.
--   Langkah 58: sumur kode q58. Langkah 59: tabung selatan sesudah nama-nama disebut (aturan tabung: 0238).
--   Langkah 60 selesai = kapal asli kembali dengan sendirinya (s6_sita berhenti di langkah 59) dan kondisinya penuh.
--   Pembungkus (akhiran _s6h): s6_view, s6_act. s6_kata_cerita didefinisikan ulang. Aman diulang.
-- =====================================================================
insert into game.config(key, value) values ('S6Gold8', '1950000') on conflict (key) do nothing;

create or replace function game.s6_steps() returns jsonb
language sql immutable as $$
  select '[
    {"n":1, "bab":1, "c":"s5_p6"},
    {"n":2, "bab":1, "c":"s5_p6", "mg":["listen","panggilan"]},
    {"n":3, "bab":1, "c":"s5_p6", "item":"kompas"},
    {"n":4, "bab":1, "c":"s5_p1", "g":"sandi", "sisip":["timur",1]},
    {"n":5, "bab":1, "c":"s5_p1", "pilih":["satu","dua","tiga","semua"], "benar":"semua", "sisip":["timur",1]},
    {"n":6, "bab":1, "c":"s5_p1", "g":"tercecer", "sisip":["barat",1]},
    {"n":7, "bab":1, "c":"s5_t1", "mg":["tupai","deret"], "gold":"S6Gold1"},

    {"n":8, "bab":2, "c":"s5_p2", "mg":["batu","biasa"], "sisip":["timur",2]},
    {"n":9, "bab":2, "c":"s5_p2", "g":"jejak", "item":"gambar", "sisip":["timur",2]},
    {"n":10,"bab":2, "c":"s5_p2", "g":"manifest", "sisip":["utara",1]},
    {"n":11,"bab":2, "laut":"s5_p3", "asal":"s5_p2", "cegat":"searah_kraken"},
    {"n":12,"bab":2, "c":"s5_p3", "mg":["tali","mudah"], "sisip":["selatan",1]},
    {"n":13,"bab":2, "c":"s5_p3", "g":"jejak", "item":"mainan", "sisip":["barat",2]},
    {"n":14,"bab":2, "c":"s5_p4", "mg":["kadet","biasa"], "sisip":["timur",3]},
    {"n":15,"bab":2, "c":"s5_p4"},
    {"n":16,"bab":2, "c":"s5_p6", "pilih":["bangun","kenapa","apa"]},
    {"n":17,"bab":2, "c":"s5_p6", "mg":["sumur","q17"], "sisip":["utara",2]},
    {"n":18,"bab":2, "c":"s5_p6", "gold":"S6Gold2"},

    {"n":19,"bab":3, "c":"s5_p6", "pilih":["bayangan","sunyi","angin"], "benar":"sunyi", "g":"tempa", "item":"lentera"},
    {"n":20,"bab":3, "c":"s5_t4", "g":"angin"},
    {"n":21,"bab":3, "c":"s5_t5", "g":"pusaran"},
    {"n":22,"bab":3, "c":"s5_t6", "g":"selam"},
    {"n":23,"bab":3, "c":"s5_t7", "mg":["listen","napas_utara"]},
    {"n":24,"bab":3, "laut":"s5_p6", "asal":"s5_t7", "cegat":"dua_raksasa"},
    {"n":25,"bab":3, "c":"s5_p6", "g":"manifest"},
    {"n":26,"bab":3, "c":"s5_p5", "item":"hikayat", "sisip":["barat",3], "gold":"S6Gold3"},

    {"n":27,"bab":4, "c":"s5_p5", "mg":["pesta","biasa"]},
    {"n":28,"bab":4, "c":"s5_p5", "pilih":["siap","belum"]},
    {"n":29,"bab":4, "c":"s5_p5", "pilih":["aku","sejak"], "g":"pantun"},
    {"n":30,"bab":4, "c":"s5_p5"},
    {"n":31,"bab":4, "c":"s5_p5", "pilih":["panggil","tahu","tolong"]},
    {"n":32,"bab":4, "c":"s5_p5", "g":"sembunyi", "sisip":["barat",3]},
    {"n":33,"bab":4, "c":"s5_p5", "tempur":"sabda"},
    {"n":34,"bab":4, "c":"s5_p5", "gold":"S6Gold4"},

    {"n":35,"bab":5, "c":"s5_p4", "sisip":["timur",3]},
    {"n":36,"bab":5, "c":"s5_p4", "g":"susun"},
    {"n":37,"bab":5, "c":"s5_p4", "mg":["tupai","pesan"]},
    {"n":38,"bab":5, "c":"s5_p4", "mg":["kadet","sel"]},
    {"n":39,"bab":5, "c":"s5_p4", "pilih":["ikut","tinggal"]},
    {"n":40,"bab":5, "c":"s5_p4", "g":"sembunyi"},
    {"n":41,"bab":5, "c":"s5_p3", "sisip":["selatan",2], "gold":"S6Gold5"},

    {"n":42,"bab":6, "c":"s5_p3", "g":"seratus", "sisip":["selatan",3]},
    {"n":43,"bab":6, "laut":"s5_t4", "asal":"s5_p3", "cegat":"fajar"},
    {"n":44,"bab":6, "c":"s5_t4"},
    {"n":45,"bab":6, "c":"s5_t4", "g":"aurora"},
    {"n":46,"bab":6, "c":"s5_t4", "pilih":["tidak"], "tabung":"timur", "item":"surai"},
    {"n":47,"bab":6, "c":"s5_t4", "gold":"S6Gold6"},

    {"n":48,"bab":7, "c":"s5_p1", "g":"sandi", "sisip":["barat",2]},
    {"n":49,"bab":7, "c":"s5_p1", "g":"saksi", "sisip":["barat",1]},
    {"n":50,"bab":7, "c":"s5_t5"},
    {"n":51,"bab":7, "c":"s5_t5"},
    {"n":52,"bab":7, "c":"s5_t5", "pilih":["jujur"], "tabung":"barat", "item":"bulu"},
    {"n":53,"bab":7, "c":"s5_t5", "gold":"S6Gold7"},

    {"n":54,"bab":8, "c":"s5_p3", "g":"susun", "sisip":["selatan",1], "sisip3":"selatan"},
    {"n":55,"bab":8, "c":"s5_t3", "g":"selam"},
    {"n":56,"bab":8, "c":"s5_p6", "g":"sembunyi"},
    {"n":57,"bab":8, "c":"s5_p6", "pilih":["mana"], "benar":"mana"},
    {"n":58,"bab":8, "c":"s5_p6", "mg":["sumur","q58"], "sisip":["utara",2]},
    {"n":59,"bab":8, "c":"s5_t3", "g":"manifest", "tabung":"selatan", "item":"sisik"},
    {"n":60,"bab":8, "c":"s5_t3", "gold":"S6Gold8"}
  ]'::jsonb
$$;

create or replace function game.s6_kata_cerita(p_kode text) returns text
language sql immutable as $$ select case p_kode when 'q17' then 'SETIA' when 'q58' then 'KABAR' end $$;

do $$
begin
  drop function if exists game.s6_view_s6h(uuid);
  alter function game.s6_view(uuid) rename to s6_view_s6h;
  drop function if exists game.s6_act_s6h(uuid, jsonb);
  alter function game.s6_act(uuid, jsonb) rename to s6_act_s6h;
end $$;

create or replace function game.s6_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb := game.s6_view_s6h(p_pid); k text := v -> 'd' ->> 'sisip3';
begin
  if k is null then return v; end if;
  return jsonb_set(v, '{d}', (v -> 'd') - 'sisip3') || jsonb_build_object('sisip',
    (select jsonb_build_array(game.s6_lambang(jawab[1]), game.s6_lambang(jawab[2]), game.s6_lambang(jawab[3])) from game.s6_tabung where player_id = p_pid and tabung = k));
end $$;

create or replace function game.s6_act(p_pid uuid, a jsonb) returns jsonb
language plpgsql as $$
declare v_n int := game.s6_step(p_pid); r jsonb;
begin
  r := game.s6_act_s6h(p_pid, a);
  if v_n = 59 and lower(coalesce(game.arg(a, 0), '')) = 'maju' and coalesce((r ->> 'maju')::boolean, false) then perform game.s6_kapal_pulih(p_pid); end if;
  return r;
end $$;

revoke all on function game.s6_steps(), game.s6_kata_cerita(text), game.s6_view_s6h(uuid), game.s6_act_s6h(uuid, jsonb), game.s6_view(uuid), game.s6_act(uuid, jsonb) from public, anon, authenticated;
