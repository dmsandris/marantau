-- =====================================================================
-- 0273 · Saga 7 Tahap B6: langkah 72-80 (Bab 8) dan pulang ke Mare. Tertutup di belakang S7bOpen.
--   Bab terakhir menyambung tanpa jeda gagal: langkah 71 dan 74 selesai = kapal langsung berada di pulau berikutnya (hanyut), langkah 79 selesai = pulang ke Mare (unsur baru: pulang).
--   Langkah 80 berbagian tiga (unsur baru: bagian): Rantai Lama, Skitraw, Bank Saudagar di Sunda, berurutan. Aksi "bagian" mencatat satu per satu (b_dorus, b_ros, b_bank);
--     s7_kini memberi kota bagian yang sedang berjalan. Bagian terakhir selesai = hadiah bab dibayar sekali (S7Gold8) dan ceritanya tamat.
--   Langkah 73 dan bagian kedua langkah 80: jawaban diingat (pilih73, pilih80) dan tidak mengubah hadiah.
--   s7_view: sejak langkah 79 jawaban dan daftar kenalan ikut dikirim walau kapten sudah di Mare (dipakai epilog dan kredit).
--   Pembungkus (akhiran _s7h): s7_act, s7_kini, s7_tuntas. Menggantikan s7_steps dan s7_view (0272), api_s7 (0271). Aman diulang.
-- =====================================================================
insert into game.config(key, value) values ('S7Gold8', '8000000') on conflict (key) do nothing;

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
  {"n":71,"bab":7,"c":"s5_h1","g":true,"pilih":["upik","berdiri"],"gold":"S7Gold7","hanyut":"s5_h3"},
  {"n":72,"bab":8,"c":"s5_h3"},
  {"n":73,"bab":8,"c":"s5_h3","pilih":["pasang","pulang"]},
  {"n":74,"bab":8,"c":"s5_h3","hanyut":"s5_h1"},
  {"n":75,"bab":8,"c":"s5_h1"},
  {"n":76,"bab":8,"c":"s5_h1"},
  {"n":77,"bab":8,"c":"s5_h1"},
  {"n":78,"bab":8,"c":"s5_h1"},
  {"n":79,"bab":8,"c":"s5_h1","pulang":"rantai_lama"},
  {"n":80,"bab":8,"bagian":[{"k":"dorus","c":"rantai_lama"},{"k":"ros","c":"skitraw","pilih":["betul","dengar"]},{"k":"bank","c":"sunda_empire"}],"gold":"S7Gold8"}
]'::jsonb $$;

do $$
declare k record;
begin
  for k in select * from (values ('game.s7_act', 'uuid, jsonb'), ('game.s7_kini', 'uuid'), ('game.s7_tuntas', 'uuid, int, jsonb')) v(f, arg) loop
    if position('_s7h(' in pg_get_functiondef(to_regprocedure(k.f || '(' || k.arg || ')'))) > 0 then continue; end if;   -- berkas ini diulang sendirian: sudah terbungkus
    execute format('drop function if exists game.%I(%s)', split_part(k.f, '.', 2) || '_s7h', k.arg);
    execute format('alter function %s(%s) rename to %I', k.f, k.arg, split_part(k.f, '.', 2) || '_s7h');
  end loop;
end $$;

-- langkah berbagian: yang tampil adalah bagian pertama yang belum selesai, lengkap dengan kotanya
create or replace function game.s7_kini(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare d jsonb := game.s7_kini_s7h(p_pid); dt jsonb; b jsonb; i int := 0;
begin
  if d is null or not (d ? 'bagian') then return d; end if;
  select data into dt from game.player_quests where player_id = p_pid and quest_id = 's7'; dt := coalesce(dt, '{}'::jsonb);
  for b in select value from jsonb_array_elements(d -> 'bagian') loop
    i := i + 1;
    if not (dt ? ('b_' || (b ->> 'k'))) or i = jsonb_array_length(d -> 'bagian') then return (d - 'bagian') || b || jsonb_build_object('ke', i, 'dari', jsonb_array_length(d -> 'bagian')); end if;
  end loop;
  return d;
end $$;

create or replace function game.s7_tuntas(p_pid uuid, p_n int, p_tambah jsonb) returns void
language plpgsql as $$
declare d jsonb := game.s7_steps() -> (p_n - 1);
begin
  perform game.s7_tuntas_s7h(p_pid, p_n, p_tambah);
  if d ? 'pulang' then
    perform game.s7_pulangkan(p_pid, d ->> 'pulang'); perform game.s5_sdata_set(p_pid, null, array['s7gm', 's7babak']);
  end if;
end $$;

create or replace function game.s7_act(p_pid uuid, a jsonb) returns jsonb
language plpgsql as $$
declare v_act text := lower(coalesce(game.arg(a, 0), '')); d jsonb; v_k text; v_res text; v_tambah jsonb; w text; v_emas bigint;
begin
  if v_act not in ('bagian', 'maju', 'robot', 'kirim', 'gagal') then return game.s7_act_s7h(p_pid, a); end if;
  if v_act <> 'bagian' then
    if game.s7_eligible(p_pid) and coalesce(game.s7_kini(p_pid) ? 'ke', false) then raise exception 'Ceritanya sudah bergeser, Kapten. Dengarkan lagi.'; end if;
    return game.s7_act_s7h(p_pid, a);
  end if;
  if not game.s7_eligible(p_pid) then raise exception 'Aksi tidak dikenal.'; end if;
  perform 1 from game.player_quests where player_id = p_pid and quest_id = 's7' for update;   -- dua ketukan bersamaan mengantre di sini
  d := game.s7_kini(p_pid); v_k := lower(btrim(coalesce(game.arg(a, 2), ''))); v_res := lower(btrim(coalesce(game.arg(a, 3), '')));
  if d is null or not (d ? 'ke') or game.arg_int(a, 1) is distinct from (d ->> 'n')::int or v_k <> d ->> 'k' then raise exception 'Ceritanya sudah bergeser, Kapten. Dengarkan lagi.'; end if;
  w := game.s7_di_tempat(p_pid, d); if w is not null then raise exception '%', w; end if;
  if d ? 'pilih' and not (d -> 'pilih' @> to_jsonb(v_res)) then raise exception 'Pilihan tidak dikenali.'; end if;
  v_tambah := jsonb_build_object('b_' || v_k, game.now_ms()) || case when d ? 'pilih' then jsonb_build_object('pilih' || (d ->> 'n'), v_res) else '{}'::jsonb end;
  if (d ->> 'ke')::int < (d ->> 'dari')::int then
    update game.player_quests set data = coalesce(data, '{}'::jsonb) || v_tambah, updated_at = now() where player_id = p_pid and quest_id = 's7';
    return jsonb_build_object('s7', game.s7_view(p_pid), 'maju', true);
  end if;
  select gold into v_emas from game.players where player_id = p_pid;
  perform game.s7_tuntas(p_pid, (d ->> 'n')::int, v_tambah || jsonb_build_object('tamat', true));
  return jsonb_build_object('s7', game.s7_view(p_pid), 'maju', true) || (select jsonb_build_object('gold', gold - v_emas, 'newGold', gold) from game.players where player_id = p_pid);
end $$;

create or replace function game.s7_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb := game.s7_view_s7b(p_pid); v_h boolean := game.s7_di_hilang(p_pid);
begin
  if not v_h and (v is null or game.s7_step(p_pid) < 79) then return v; end if;
  v := coalesce(v, '{}'::jsonb) || jsonb_build_object('kenal', (select coalesce(jsonb_agg(k order by k), '[]'::jsonb) from jsonb_object_keys(game.s7_kenal(p_pid)) k));
  if v_h then v := v || jsonb_build_object('hilang', true, 'babak', game.s7_babak(p_pid)); end if;
  return v || jsonb_build_object('data', coalesce(v -> 'data', '{}'::jsonb) || coalesce((select jsonb_object_agg(e.key, e.value) from game.player_quests q, jsonb_each(q.data) e where q.player_id = p_pid and q.quest_id = 's7' and (e.key ~ '^pilih[0-9]+$' or e.key = 'tamat')), '{}'::jsonb));
end $$;

-- lompatan GM: langkah di Mare (80) dan sesudah tamat mendarat di Rantai Lama
create or replace function public.api_s7(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), '')); v_n int; v_c text;
begin
  if v_pid is null or v_act not in ('gm_langkah', 'gm_jeda_hapus') then return game.api_s7_s7c(a); end if;   -- di dalamnya api_s7_s7b( (dibaca 0268)
  if not game.is_gm(v_pid) then raise exception 'Aksi tidak dikenal.'; end if;
  delete from game.s6_jeda where player_id = v_pid and kode in ('mg:listen:lantai_atlantis', 'mg:listen:kaki_gajah');
  if v_act = 'gm_jeda_hapus' then return game.api_s7_s7c(a); end if;
  v_n := game.arg_int(a, 1);
  if v_n is null or v_n < 1 or v_n > game.s7_ada() + 1 then raise exception 'Langkah 1 sampai %.', game.s7_ada() + 1; end if;
  perform game.s7_pulangkan(v_pid, 'rantai_lama'); perform game.s5_sdata_set(v_pid, null, array['s7gm', 's7babak']);
  perform game.api_s7_s7c(jsonb_build_array('gm_langkah', least(v_n, 26)));
  if v_n > 26 then
    update game.player_quests set step = v_n - 1, updated_at = now(), data = data || '{"item_halaman":true}'::jsonb || case when v_n > game.s7_ada() then '{"tamat":true}'::jsonb else '{}'::jsonb end where player_id = v_pid and quest_id = 's7';
    v_c := game.s7_steps() -> (v_n - 1) ->> 'c'; if game.s7_kota(v_c) then perform game.s7_pindah(v_pid, v_c); end if;
  end if;
  return jsonb_build_object('gm', game.s7_gm_status(v_pid), 's7', game.s7_view(v_pid));
end $$;
select game.expose('api_s7');

revoke all on function game.s7_steps(), game.s7_view(uuid), game.s7_kini(uuid), game.s7_act(uuid, jsonb), game.s7_tuntas(uuid, int, jsonb), game.s7_kini_s7h(uuid), game.s7_act_s7h(uuid, jsonb), game.s7_tuntas_s7h(uuid, int, jsonb) from public, anon, authenticated;
