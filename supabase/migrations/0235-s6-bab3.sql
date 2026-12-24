-- =====================================================================
-- 0235 · S6 Bab 3 (langkah 19-26)
--   Empat titik laut baru di tepi dunia: s5_t4 timur, s5_t5 barat, s5_t6 selatan, s5_t7 utara. Terbuka satu per satu sesudah langkah 19-22,
--     dan tetap terbuka. Tidak punya pasar, tidak dihitung sebagai pulau (papan harian).
--   Langkah 19: teka-teki dinilai server (pilih + benar), lalu mini game lama. Jawaban dikirim sesudah tempaannya jadi.
--   Preset Susur Ombak dua_raksasa, preset Dengar Tanah napas_utara (penilaian akar_selatan, irama lebih lambat, lima denyut).
--   s6_act: sama dengan 0233, kecuali langkah yang punya pilih + g dinilai dari pilihannya.
--   Pembungkus (akhiran _s6d): s5_buka, mg_wave_bawaan, mg_listen_build. Aman diulang.
-- =====================================================================
insert into game.config(key, value) values ('S6Gold3', '1200000') on conflict (key) do nothing;

insert into game.cities(city_id, name, type, repair_cost_rate, image_url, map_x, map_y, sort, hidden) values
  ('s5_t4', 'Ujung Fajar',  'S5Fajar',  1.0, '', 2073.9, 2023.5, 100, true),
  ('s5_t5', 'Ujung Angin',  'S5Angin',  1.0, '', 2005.9, 2016.5, 101, true),
  ('s5_t6', 'Ujung Dalam',  'S5Dalam',  1.0, '', 2040.6, 2047.6, 102, true),
  ('s5_t7', 'Ujung Dingin', 'S5Dingin', 1.0, '', 2037.1, 2005.9, 103, true)
on conflict (city_id) do update set name = excluded.name, type = excluded.type, repair_cost_rate = excluded.repair_cost_rate,
  map_x = excluded.map_x, map_y = excluded.map_y, sort = excluded.sort, hidden = true;
delete from game.market where city_id in ('s5_t4', 's5_t5', 's5_t6', 's5_t7');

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
    {"n":26,"bab":3, "c":"s5_p5", "item":"hikayat", "sisip":["barat",3], "gold":"S6Gold3"}
  ]'::jsonb
$$;

create or replace function game.s6_act(p_pid uuid, a jsonb) returns jsonb
language plpgsql as $$
declare v_act text := lower(coalesce(game.arg(a, 0), '')); v_n int := game.arg_int(a, 1); v_res text := lower(btrim(coalesce(game.arg(a, 2), '')));
  v_step int; dt jsonb; d jsonb; w text; g jsonb;
begin
  if not game.s6_eligible(p_pid) then raise exception 'Aksi tidak dikenal.'; end if;
  if v_act = 'status' then return jsonb_build_object('s6', game.s6_view(p_pid)); end if;
  if v_act = 'catatan' then
    w := left(coalesce(game.arg(a, 1), ''), 2000);
    update game.player_quests set data = coalesce(data, '{}'::jsonb) || jsonb_build_object('catatan', w) where player_id = p_pid and quest_id = 's6';
    if not found then raise exception 'Belum ada yang perlu dicatat, Kapten.'; end if;
    return jsonb_build_object('ok', true);
  end if;

  d := game.s6_steps() -> game.s6_step(p_pid);
  if d is null then raise exception 'Bersambung, Kapten. Dengarkan laut dulu.'; end if;
  if v_n is null or v_n <> (d ->> 'n')::int then raise exception 'Ceritanya sudah bergeser, Kapten. Dengarkan lagi.'; end if;
  w := game.s6_di_tempat(p_pid, d); if w is not null then raise exception '%', w; end if;
  insert into game.player_quests(player_id, quest_id, step, data) values (p_pid, 's6', 0, '{}'::jsonb) on conflict (player_id, quest_id) do nothing;
  select step, data into v_step, dt from game.player_quests where player_id = p_pid and quest_id = 's6' for update;
  if v_step + 1 <> v_n then raise exception 'Ceritanya sudah bergeser, Kapten. Dengarkan lagi.'; end if;
  perform game.s6_tabung_buat(p_pid);   -- kombinasi harus ada sebelum petunjuk pertama

  if v_act = 'gagal' then   -- mini game lama: klien melapor kalah
    if not (d ? 'g') then raise exception 'Aksi tidak dikenal.'; end if;
    if game.s6_jeda_sisa(p_pid, 'langkah:' || v_n) = 0 then perform game.s6_jeda_pasang(p_pid, 'langkah:' || v_n); end if;
    return jsonb_build_object('s6', game.s6_view(p_pid));
  end if;
  if v_act <> 'maju' then raise exception 'Aksi tidak dikenal.'; end if;
  if game.s6_jeda_sisa(p_pid, 'langkah:' || v_n) > 0 then raise exception 'Istirahat dulu, Kapten.'; end if;
  if d ? 'mg' and not (coalesce(dt, '{}'::jsonb) ? ('mg' || v_n)) then raise exception 'Belum berhasil, Kapten. Coba lagi.'; end if;
  if d ? 'g' and not (d ? 'pilih') and v_res <> 'ok' then raise exception 'Belum berhasil, Kapten. Coba lagi.'; end if;
  if d ? 'pilih' then
    if not (d -> 'pilih' @> to_jsonb(v_res)) then raise exception 'Pilihan tidak dikenali.'; end if;
    if d ? 'benar' and v_res <> d ->> 'benar' then
      perform game.s6_jeda_pasang(p_pid, 'langkah:' || v_n);
      return jsonb_build_object('s6', game.s6_view(p_pid), 'salah', true);
    end if;
  end if;
  g := game.s6_tuntas(p_pid, v_n, case when d ? 'pilih' and not (d ? 'benar') then jsonb_build_object('pilih' || v_n, v_res) else '{}'::jsonb end);
  return jsonb_build_object('s6', game.s6_view(p_pid), 'maju', true, 'gold', (g ->> 'gold')::bigint, 'newGold', (select gold from game.players where player_id = p_pid));
end $$;

do $$
begin
  drop function if exists game.s5_buka_s6d(uuid);
  alter function game.s5_buka(uuid) rename to s5_buka_s6d;
  drop function if exists game.mg_wave_bawaan_s6d();
  alter function game.mg_wave_bawaan() rename to mg_wave_bawaan_s6d;
  drop function if exists game.mg_listen_build_s6d(uuid, text, text, int);
  alter function game.mg_listen_build(uuid, text, text, int) rename to mg_listen_build_s6d;
end $$;

-- Ujung dunia terbuka mengikuti langkahnya (gerbang S6 tertutup = tidak ada yang berubah)
create or replace function game.s5_buka(p_pid uuid) returns text[]
language plpgsql stable as $$
declare r text[] := game.s5_buka_s6d(p_pid); s int;
begin
  if r = array[]::text[] then return r; end if;
  s := game.s6_step(p_pid);
  if s < 19 or not game.s6_eligible(p_pid) then return r; end if;
  return r || (array['s5_t4', 's5_t5', 's5_t6', 's5_t7'])[1:least(4, s - 18)];
end $$;

create or replace function game.mg_wave_bawaan() returns jsonb
language sql immutable as $$
  select game.mg_wave_bawaan_s6d() || '{
    "dua_raksasa": {"dur":38000,"lead":1500,"gap":1100,"jit":350,"wk":20,"wy":25,"wo":55,"p1":50,"hit":4000,"regen":4,"kulit":"laut","kejar":"laga"}
  }'::jsonb
$$;

create or replace function game.s6_dengar(p_preset text) returns boolean
language sql immutable as $$ select coalesce(p_preset in ('panggilan', 'napas_utara'), false) $$;
create or replace function game.mg_listen_build(p_pid uuid, p_ctx text, p_preset text, p_assist int) returns jsonb
language plpgsql volatile as $$
declare r jsonb := game.mg_listen_build_s6d(p_pid, p_ctx, p_preset, p_assist);
begin
  if p_preset = 'napas_utara' then r := r || jsonb_build_object('beats', 5, 'hits_needed', least(4, (r ->> 'hits_needed')::int), 'interval_ms', 2600, 'tol_ms', greatest(380, (r ->> 'tol_ms')::int)); end if;
  return r;
end $$;

revoke all on function game.s5_buka_s6d(uuid), game.mg_wave_bawaan_s6d(), game.mg_listen_build_s6d(uuid, text, text, int), game.mg_listen_build(uuid, text, text, int), game.s6_act(uuid, jsonb)
  from public, anon, authenticated;
