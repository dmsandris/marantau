-- =====================================================================
-- 0271 · Saga 7 Tahap B4: langkah 51-62 (Bab 6). Tertutup di belakang S7bOpen.
--   Langkah 51: pertempuran di langit, dinilai klien seperti permainan lain (kalah = lapor "gagal", hanya jeda, tidak ada yang hilang).
--   Langkah 55 dan 58: jawabannya diingat (pilih55, pilih58) dan tidak mengubah hadiah.
--   Langkah 59: Dengar Tanah, preset kaki_gajah (soal dan penilaian sama dengan lantai_atlantis: denyutnya memang denyut yang sama).
--   Langkah 62 selesai = hadiah bab dibayar sekali (S7Gold6).
--   Menggantikan s7_steps (0270), s6_dengar, s6_jeda_pasang, dan api_s7 (0269). Aman diulang.
-- =====================================================================
insert into game.config(key, value) values ('S7Gold6', '5000000') on conflict (key) do nothing;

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
  {"n":62,"bab":6,"c":"s5_h3","at":"panggung","cari":true,"g":true,"gold":"S7Gold6"}
]'::jsonb $$;

create or replace function game.s6_dengar(p_preset text) returns boolean
language sql immutable as $$ select coalesce(p_preset in ('lantai_atlantis', 'kaki_gajah'), false) or game.s6_dengar_s7c(p_preset) $$;
create or replace function game.s6_jeda_pasang(p_pid uuid, p_kode text) returns int
language plpgsql as $$
begin
  if p_kode in ('mg:tali:layar', 'mg:batu:geladak', 'mg:listen:lantai_atlantis', 'mg:listen:kaki_gajah') then return game.s7_jeda_pasang(p_pid, p_kode); end if;
  return game.s6_jeda_pasang_s7a(p_pid, p_kode);
end $$;

-- lompatan GM: sesudah langkah terakhir kaptennya tetap di pulau langkah itu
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
    update game.player_quests set step = v_n - 1, updated_at = now(), data = data || '{"item_halaman":true}'::jsonb where player_id = v_pid and quest_id = 's7';
    if v_n > game.s7_ada() then perform game.s7_pindah(v_pid, game.s7_steps() -> game.s7_ada() - 1 ->> 'c'); perform game.s7_hanyut(v_pid, game.s7_steps() -> game.s7_ada() - 1 ->> 'hanyut');
    else perform game.s7_pindah(v_pid, game.s7_steps() -> v_n - 1 ->> 'c'); end if;
  end if;
  return jsonb_build_object('gm', game.s7_gm_status(v_pid), 's7', game.s7_view(v_pid));
end $$;
select game.expose('api_s7');

revoke all on function game.s7_steps(), game.s6_dengar(text), game.s6_jeda_pasang(uuid, text) from public, anon, authenticated;
