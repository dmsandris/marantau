-- =====================================================================
-- 0237 · S6 Bab 5 (langkah 35-41)
--   Kapal disita: sesudah langkah 34 sampai langkah 60. Dihitung dari langkah (seperti kunci titian), jadi TIDAK ADA data kapal yang diubah:
--     kondisi, muatan, upgrade, rupa, dan nama tetap di tempatnya. gm_lepas atau gerbang tertutup = kapal langsung kembali.
--   Langkah 35-39 di dalam sel, 40 di dok sitaan: tidak bisa berlayar. Sesudah 40: Sampan Sepatu.
--   Sampan Sepatu tidak pernah bertempur (voy_roll_encounter selalu kosong) dan kapal asli tidak aus.
--     Pelayaran ke tujuan kisah aman. Pelayaran lain: patroli 35% (20% bila kadet memilih tinggal), selain itu diintai monster 15%.
--     Keduanya lewat s5_state.data.cegat nomor 690 (patroli) dan 691 (intai): lolos = lanjut, tertangkap basah = terseret ke pulau asal. Tanpa rugi, tanpa jeda.
--   Galangan, cat kapal, dan layanan kapal ditolak ramah selama kapal disita.
--   Pembungkus (akhiran _s6f): s6_view, s6_act, s6_bumbu, s6_gm_status, ship_legend, ship_locked, ship_visual, voy_decay_for_voyage,
--     api_setSail, api_s6, mt_pre_request. voy_roll_encounter diganti (salinan 0230 + penjaga). Aman diulang.
-- =====================================================================
insert into game.config(key, value) values ('S6Gold5', '1050000'), ('S6Patroli', '35'), ('S6PatroliKadet', '20'), ('S6SampanIntai', '15') on conflict (key) do nothing;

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
    {"n":41,"bab":5, "c":"s5_p3", "sisip":["selatan",2], "gold":"S6Gold5"}
  ]'::jsonb
$$;

do $$
begin
  drop function if exists game.s6_view_s6f(uuid);
  alter function game.s6_view(uuid) rename to s6_view_s6f;
  drop function if exists game.s6_act_s6f(uuid, jsonb);
  alter function game.s6_act(uuid, jsonb) rename to s6_act_s6f;
  drop function if exists game.s6_bumbu_s6f(text);
  alter function game.s6_bumbu(text) rename to s6_bumbu_s6f;
  drop function if exists game.s6_gm_status_s6f(uuid);
  alter function game.s6_gm_status(uuid) rename to s6_gm_status_s6f;
  drop function if exists game.ship_legend_s6f(uuid);
  alter function game.ship_legend(uuid) rename to ship_legend_s6f;
  drop function if exists game.ship_locked_s6f(uuid);
  alter function game.ship_locked(uuid) rename to ship_locked_s6f;
  drop function if exists game.ship_visual_s6f(uuid);
  alter function game.ship_visual(uuid) rename to ship_visual_s6f;
  drop function if exists game.voy_decay_for_voyage_s6f(uuid);
  alter function game.voy_decay_for_voyage(uuid) rename to voy_decay_for_voyage_s6f;
  drop function if exists game.api_setsail_s6f(jsonb);
  alter function public.api_setsail(jsonb) rename to api_setsail_s6f;
  alter function public.api_setsail_s6f(jsonb) set schema game;
  drop function if exists game.api_s6_s6f(jsonb);
  alter function public.api_s6(jsonb) rename to api_s6_s6f;
  alter function public.api_s6_s6f(jsonb) set schema game;
  drop function if exists game.mt_pre_request_s6f();
  alter function public.mt_pre_request() rename to mt_pre_request_s6f;
  alter function public.mt_pre_request_s6f() set schema game;
end $$;

-- ---------------------------------------------------------------------
-- 1. Kapal disita
-- ---------------------------------------------------------------------
create or replace function game.s6_sita(p_pid uuid) returns boolean
language plpgsql stable as $$
begin
  if not exists (select 1 from game.player_quests where player_id = p_pid and quest_id = 's6' and step between 34 and 59) then return false; end if;   -- jalan cepat untuk semua kapten lain
  return game.s6_terkunci(p_pid);
end $$;
-- di dalam sel (35-39) atau masih di dok sitaan (40): belum bisa ke mana-mana
create or replace function game.s6_sel(p_pid uuid) returns boolean
language sql stable as $$ select game.s6_sita(p_pid) and game.s6_step(p_pid) < 40 $$;

create or replace function game.ship_legend(p_pid uuid) returns text
language sql stable as $$ select case when game.s6_sita(p_pid) then case when game.s6_step(p_pid) >= 40 then 'sepatu' end else game.ship_legend_s6f(p_pid) end $$;
create or replace function game.ship_locked(p_pid uuid) returns text
language sql stable as $$ select case when game.s6_sita(p_pid) then 'Kapalmu masih dirantai di Folkbarakk, Kapten.' else game.ship_locked_s6f(p_pid) end $$;
create or replace function game.ship_visual(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare j jsonb := game.ship_visual_s6f(p_pid);
begin
  if j is null or not game.s6_sita(p_pid) then return j; end if;
  if game.s6_step(p_pid) < 40 then return j || '{"rantai":true}'::jsonb; end if;
  return j || jsonb_build_object('kadet', game.s6_kadet(p_pid) = 'ikut', 'kd', null, 'kdAsli', j -> 'kd');   -- jejak dan kedatangan Kedai milik kapal asli, bukan sampan
end $$;
-- pilihan di langkah 39: 'ikut' atau 'tinggal'
create or replace function game.s6_kadet(p_pid uuid) returns text
language sql stable as $$ select coalesce((select data ->> 'pilih39' from game.player_quests where player_id = p_pid and quest_id = 's6'), 'ikut') $$;

-- Yang mengubah kapal ditolak selama kapal disita. Daftar pendek; endpoint lain tetap mengikuti daftar izin seberang.
create or replace function public.mt_pre_request() returns void
language plpgsql security definer set search_path = game, public as $$
declare v_fn text; v_tolak boolean := false;
begin
  perform game.mt_pre_request_s6f();
  begin
    if auth.uid() is null then return; end if;
    v_fn := substring(lower(coalesce(current_setting('request.path', true), '')) from 'rpc/([a-z0-9_]+)$');
    if v_fn is null or v_fn <> all (array['api_shipupgrade', 'api_repairship', 'api_saveshiplook', 'api_asgard']) then return; end if;
    v_tolak := game.s6_sita(auth.uid());
  exception when others then return;   -- gagal-terbuka
  end;
  if v_tolak then raise exception 'Kapalmu masih dirantai di Folkbarakk, Kapten. Tak ada yang boleh menyentuhnya, termasuk kau.'; end if;
end $$;
revoke all on function public.mt_pre_request() from public;
grant execute on function public.mt_pre_request() to anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. Sampan Sepatu di laut
-- ---------------------------------------------------------------------
create or replace function game.voy_decay_for_voyage(p_pid uuid) returns numeric
language plpgsql stable as $$ begin if game.s6_sita(p_pid) then return 0; end if; return game.voy_decay_for_voyage_s6f(p_pid); end $$;

-- Selama kapal disita tidak ada pertempuran acak jenis apa pun.
-- Salinan 0230 + satu penjaga di awal. Harus tetap memanggil voy_roll_encounter_bay (dibaca 0202).
create or replace function game.voy_roll_encounter(p_pid uuid, p_dest text) returns jsonb
language plpgsql volatile as $$
declare v jsonb; b jsonb; asal text;
begin
  if game.s6_sita(p_pid) then return null; end if;
  v := game.voy_roll_encounter_bay(p_pid, p_dest);
  begin
    if jsonb_typeof(v) = 'object' and v ->> 'randomPirate' = 'true' and game.jd_fase() = 'tenang' then return null; end if;
    if game.jd_fase() in ('cegat1', 'cegat2', 'serbu', 'gelanggang')
       and (v is null or jsonb_typeof(v) <> 'object' or v ->> 'jd' = 'true' or v ->> 'randomPirate' = 'true') then
      select city_id into asal from game.player_location where player_id = p_pid;
      if asal is distinct from p_dest and not game.jd_rute_aman(p_pid, asal, p_dest) and game.jd_bay_muncul(p_pid) then
        b := game.jd_bay_enc(p_pid);
        if b is not null then
          insert into game.jd_bayangan as t (player_id, temu, hari, hari_game) values (p_pid, 1, game.jd_hari(), game.game_day())
          on conflict (player_id) do update set temu = t.temu + 1, hari = excluded.hari, hari_game = excluded.hari_game;
          return b;
        end if;
      end if;
    end if;
  exception when others then
    raise warning '[jd bayangan] gagal: %', sqlerrm;
  end;
  return v;
end $$;

create or replace function public.api_setSail(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_dest text := game.arg(a, 0); r jsonb; d jsonb; l game.player_location; v_n int; v_pat numeric;
begin
  if v_pid is null or not game.s6_sita(v_pid) then return game.api_setsail_s6f(a); end if;
  if game.s6_sel(v_pid) then
    raise exception '%', case when game.s6_step(v_pid) = 39 then 'Sampannya masih terikat di dok sitaan. Dayung dulu keluar, Kapten.' else 'Pintu selnya masih terkunci, Kapten.' end;
  end if;
  r := game.api_setsail_s6f(a);
  d := game.s6_steps() -> game.s6_step(v_pid);
  if game.s6_cegat_n(game.s5_sdata(v_pid) -> 'cegat') is not null or v_dest in (coalesce(d ->> 'c', ''), coalesce(d ->> 'laut', '')) then return r; end if;   -- menuju tujuan kisah: tenang
  v_pat := game.voy_clamp(game.cfg_num(case when game.s6_kadet(v_pid) = 'tinggal' then 'S6PatroliKadet' else 'S6Patroli' end, 35), 0, 100);
  if random() * 100 < v_pat then v_n := 690;
  elsif random() * 100 < game.voy_clamp(game.cfg_num('S6SampanIntai', 15), 0, 100) then v_n := 691;
  else return r; end if;
  update game.player_location set arrive_at = greatest(arrive_at, depart_at + interval '14 seconds') where player_id = v_pid returning * into l;
  if l.depart_at is null then return r; end if;
  perform game.s5_sdata_set(v_pid, jsonb_build_object('cegat', jsonb_build_object('n', v_n, 'dest', v_dest, 'preset', case v_n when 690 then 'patroli' else 'intai' end, 'asal', l.city_id,
    'at', (extract(epoch from l.depart_at) * 1000)::bigint + greatest(3000, least(8000, ((extract(epoch from (l.arrive_at - l.depart_at)) * 1000)::bigint * 4) / 10)))));
  return r;
end $$;
select game.expose('api_setsail');

-- Hasil bersembunyi dilaporkan klien (tanpa hadiah). lolos = pelayaran lanjut; hanyut = kembali ke pulau asal
create or replace function game.s6_intai_usai(p_pid uuid, p_lolos boolean) returns void
language plpgsql as $$
declare c jsonb := game.s5_sdata(p_pid) -> 'cegat';
begin
  if coalesce(game.s6_cegat_n(c), 0) not in (90, 91) then raise exception 'Laut sudah tenang, Kapten.'; end if;
  perform 1 from game.player_location where player_id = p_pid for update;
  if not p_lolos then update game.player_location set destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = p_pid; end if;
  perform game.s5_sdata_set(p_pid, null, array['cegat']);
end $$;

-- ---------------------------------------------------------------------
-- 3. Cerita
-- ---------------------------------------------------------------------
create or replace function game.s6_bumbu(p_preset text) returns jsonb
language sql immutable as $$
  select case when p_preset = 'pesan' then
    '[["Halo",1],["tampan",1],["Mereka",0],["tidak",0],["suka",1],["mandi",1],["marah",0],["Cari",0],["kacang",1],["apa",0],["yang",0],["ia",0],["gemuk",1],["janjikan",0],["lalu",1],["kiamat",1]]'::jsonb
    else game.s6_bumbu_s6f(p_preset) end
$$;

create or replace function game.s6_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb := game.s6_view_s6f(p_pid); v_sita boolean;
begin
  if v is null then return null; end if;
  v_sita := game.s6_sita(p_pid);
  return v || jsonb_build_object('sita', v_sita, 'sel', v_sita and game.s6_step(p_pid) < 40);
end $$;

-- Sel ada di Folkbarakk: Gudrunita yang membawa kapten ke sana
create or replace function game.s6_ke_sel(p_pid uuid) returns void
language plpgsql as $$
begin
  if game.s6_sel(p_pid) and game.current_city(p_pid) is distinct from 's5_p4' then
    update game.player_location set city_id = 's5_p4', destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = p_pid;
    perform game.log(p_pid, 'Gudrunita membawamu ke sel bawah laut Folkbarakk.');
  end if;
end $$;

create or replace function game.s6_act(p_pid uuid, a jsonb) returns jsonb
language plpgsql as $$
declare v_act text := lower(coalesce(game.arg(a, 0), '')); r jsonb;
begin
  if v_act = 'sel' then
    if not game.s6_sel(p_pid) then raise exception 'Aksi tidak dikenal.'; end if;
    perform game.s6_ke_sel(p_pid);
    return jsonb_build_object('s6', game.s6_view(p_pid));
  end if;
  if v_act in ('lolos', 'hanyut') then
    perform game.s6_intai_usai(p_pid, v_act = 'lolos');
    return jsonb_build_object('s6', game.s6_view(p_pid), 'lolos', v_act = 'lolos');
  end if;
  r := game.s6_act_s6f(p_pid, a);
  if v_act = 'maju' and game.s6_step(p_pid) = 34 then perform game.s6_ke_sel(p_pid); return r || jsonb_build_object('s6', game.s6_view(p_pid)); end if;
  return r;
end $$;

create or replace function game.s6_gm_status(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare j jsonb := game.s6_gm_status_s6f(p_pid);
begin
  return jsonb_set(j, '{kunci}', (j -> 'kunci') || jsonb_build_object('sita', game.s6_sita(p_pid),
    'disita', (select coalesce(jsonb_agg(p.character_name order by p.character_name), '[]'::jsonb) from game.player_quests q join game.players p using (player_id)
      where q.quest_id = 's6' and q.step between 34 and 59 and game.s6_sita(q.player_id))));
end $$;

create or replace function public.api_s6(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), '')); r jsonb;
begin
  if v_pid is null then raise exception 'Aksi tidak dikenal.'; end if;
  if v_act in ('sel', 'lolos', 'hanyut') then return game.s6_act(v_pid, a); end if;
  if v_act = 'gm_langkah' and game.is_gm(v_pid) then   -- lompatan memulai pelayaran dan pilihan dari keadaan bersih
    perform game.s5_sdata_set(v_pid, null, array['cegat']);
    update game.player_quests set data = data - 'pilih39' where player_id = v_pid and quest_id = 's6' and coalesce(game.arg_int(a, 1), 0) <= 39;
  end if;
  return game.api_s6_s6f(a);
end $$;
select game.expose('api_s6');

revoke all on function game.s6_view_s6f(uuid), game.s6_act_s6f(uuid, jsonb), game.s6_bumbu_s6f(text), game.s6_gm_status_s6f(uuid), game.ship_legend_s6f(uuid), game.ship_locked_s6f(uuid), game.ship_visual_s6f(uuid),
  game.voy_decay_for_voyage_s6f(uuid), game.api_setsail_s6f(jsonb), game.api_s6_s6f(jsonb), game.mt_pre_request_s6f(),
  game.s6_view(uuid), game.s6_act(uuid, jsonb), game.s6_bumbu(text), game.s6_gm_status(uuid), game.ship_legend(uuid), game.ship_locked(uuid), game.ship_visual(uuid),
  game.voy_decay_for_voyage(uuid), game.voy_roll_encounter(uuid, text), game.s6_sita(uuid), game.s6_sel(uuid), game.s6_kadet(uuid), game.s6_ke_sel(uuid), game.s6_intai_usai(uuid, boolean)
  from public, anon, authenticated;
