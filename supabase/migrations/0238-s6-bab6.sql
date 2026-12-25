-- =====================================================================
-- 0238 · S6 Bab 6 (langkah 42-47)
--   Langkah tabung: tabung = kode tabung kuno yang harus terbuka sebelum langkah boleh maju. Izin membuka: langkah aktif, di tempatnya.
--     Sesudah tiga kali gagal, s6_view.bisik menyebut ulang SATU petunjuk yang sudah pernah tampil (bergilir). Kombinasinya sendiri tetap tidak dikirim.
--   Langkah 43: pencegatan Susur Ombak preset fajar (yang dikejar seekor kuda, bukan yang mengejar).
--   Pembungkus (akhiran _s6g): s6_view, s6_act, mg_wave_bawaan. s6_tabung_izin didefinisikan ulang. Aman diulang.
-- =====================================================================
insert into game.config(key, value) values ('S6Gold6', '1350000') on conflict (key) do nothing;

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
    {"n":47,"bab":6, "c":"s5_t4", "gold":"S6Gold6"}
  ]'::jsonb
$$;

do $$
begin
  drop function if exists game.s6_view_s6g(uuid);
  alter function game.s6_view(uuid) rename to s6_view_s6g;
  drop function if exists game.s6_act_s6g(uuid, jsonb);
  alter function game.s6_act(uuid, jsonb) rename to s6_act_s6g;
  drop function if exists game.mg_wave_bawaan_s6g();
  alter function game.mg_wave_bawaan() rename to mg_wave_bawaan_s6g;
end $$;

create or replace function game.mg_wave_bawaan() returns jsonb
language sql immutable as $$
  select game.mg_wave_bawaan_s6g() || '{
    "fajar": {"dur":32000,"lead":1500,"gap":1150,"jit":380,"wk":35,"wy":35,"wo":30,"p1":50,"hit":4200,"regen":4,"kulit":"laut","kejar":"kuda"}
  }'::jsonb
$$;

-- ---------------------------------------------------------------------
-- Tabung milik cerita
-- ---------------------------------------------------------------------
create or replace function game.s6_tabung_izin(p_pid uuid, p_tabung text) returns boolean
language plpgsql stable as $$
declare d jsonb;
begin
  if game.is_gm(p_pid) then return true; end if;
  if not game.s6_eligible(p_pid) or not game.s6_boleh(p_pid) then return false; end if;
  d := game.s6_steps() -> game.s6_step(p_pid);
  return coalesce(d ->> 'tabung', '') = p_tabung and game.s6_di_tempat(p_pid, d) is null;
end $$;

create or replace function game.s6_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb := game.s6_view_s6g(p_pid); t game.s6_tabung; i int;
begin
  if v is null or coalesce(v -> 'd' ->> 'tabung', '') = '' then return v; end if;
  select * into t from game.s6_tabung where player_id = p_pid and tabung = v -> 'd' ->> 'tabung';
  if not found then return v; end if;
  v := v || jsonb_build_object('tabungBuka', t.terbuka_at is not null);
  if t.terbuka_at is null and t.gagal >= 3 then
    i := (t.gagal - 3) % 3 + 1;
    v := v || jsonb_build_object('bisik', jsonb_build_object('i', i, 'x', game.s6_lambang(t.jawab[i])));
  end if;
  return v;
end $$;

create or replace function game.s6_act(p_pid uuid, a jsonb) returns jsonb
language plpgsql as $$
declare d jsonb;
begin
  if lower(coalesce(game.arg(a, 0), '')) = 'maju' and game.s6_eligible(p_pid) then
    d := game.s6_steps() -> game.s6_step(p_pid);
    if d ? 'tabung' and not exists (select 1 from game.s6_tabung where player_id = p_pid and tabung = d ->> 'tabung' and terbuka_at is not null) then
      raise exception 'Tabungnya masih terkunci, Kapten.';
    end if;
  end if;
  return game.s6_act_s6g(p_pid, a);
end $$;

revoke all on function game.s6_view_s6g(uuid), game.s6_act_s6g(uuid, jsonb), game.mg_wave_bawaan_s6g(), game.s6_view(uuid), game.s6_act(uuid, jsonb), game.s6_tabung_izin(uuid, text)
  from public, anon, authenticated;
