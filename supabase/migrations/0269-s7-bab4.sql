-- =====================================================================
-- 0269 · Saga 7 Tahap B2: langkah 26-38 (berangkat, lalu Bab 4). Tertutup di belakang S7bOpen.
--   Langkah 26 selesai = kapten pindah ke pulau pertama (s7_pindah), dan Mare terkunci sampai ceritanya membawanya pulang.
--   Langkah 38 selesai = hadiah bab dibayar sekali (S7Gold4), lalu kapalnya hanyut ke pulau berikutnya (s7_hanyut).
--   Unsur langkah baru: pindah, hanyut, gold; pilih tanpa benar = jawaban yang hanya mengubah satu kalimat.
--   Langkah 33: Dengar Tanah, preset lantai_atlantis (soal dan penilaian sama dengan akar_selatan).
--   s7_steps, s7_kini, s7_act, s7_tuntas, s6_jeda_pasang menggantikan versi 0267. Pembungkus (akhiran _s7c): s6_dengar, api_s7. Aman diulang.
-- =====================================================================
insert into game.config(key, value) values ('S7Gold4', '2500000') on conflict (key) do nothing;

do $$
declare k record;
begin
  for k in select * from (values ('game.s6_dengar', 'text'), ('public.api_s7', 'jsonb')) v(f, arg) loop
    if position('_s7c(' in pg_get_functiondef(to_regprocedure(k.f || '(' || k.arg || ')'))) > 0 then continue; end if;   -- berkas ini diulang sendirian: sudah terbungkus
    execute format('drop function if exists game.%I(%s)', split_part(k.f, '.', 2) || '_s7c', k.arg);
    execute format('alter function %s(%s) rename to %I', k.f, k.arg, split_part(k.f, '.', 2) || '_s7c');
    if k.f like 'public.%' then execute format('alter function public.%I(%s) set schema game', split_part(k.f, '.', 2) || '_s7c', k.arg); end if;
  end loop;
end $$;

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
  {"n":38,"bab":4,"c":"s5_h1","gold":"S7Gold4","hanyut":"s5_h2"}
]'::jsonb $$;

-- langkah aktif; langkah sesudah 25 menunggu gerbang Tahap B
create or replace function game.s7_kini(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v int;
begin
  if not game.s7_eligible(p_pid) then return null; end if;
  v := game.s7_step(p_pid);
  if v = 0 and game.s7_pertanda(p_pid) < 3 then return null; end if;
  if v >= 25 and not game.fitur_on(p_pid, 'S7bOpen') then return null; end if;
  return game.s7_steps() -> v;
end $$;

-- uapnya habis: kapal bergerak sendiri ke pulau berikutnya
create or replace function game.s7_hanyut(p_pid uuid, p_kota text) returns void
language plpgsql as $$
begin
  if not game.s7_di_hilang(p_pid) or not game.s7_kota(p_kota) then return; end if;
  update game.player_location set destination_city_id = p_kota, depart_at = now(), arrive_at = now() + interval '2 minutes', pending_encounter = null where player_id = p_pid;
  begin perform game.mp_touch(p_pid); exception when others then null; end;
end $$;

create or replace function game.s7_tuntas(p_pid uuid, p_n int, p_tambah jsonb) returns void
language plpgsql as $$
declare v_step int; d jsonb; v_id text; v_lama jsonb; v_gold bigint := 0;
begin
  select step into v_step from game.player_quests where player_id = p_pid and quest_id = 's7' for update;
  if v_step is null or v_step + 1 <> p_n then raise exception 'Ceritanya sudah bergeser, Kapten. Dengarkan lagi.'; end if;
  d := game.s7_steps() -> v_step;
  if d ? 'rupa' then   -- semua rupa dilepas (tetap milik kapten), lalu kapalnya memakai rupa baru
    v_id := d ->> 'rupa';
    insert into game.kd_loadout(player_id) values (p_pid) on conflict (player_id) do nothing;
    select equipped into v_lama from game.kd_loadout where player_id = p_pid for update;
    perform game.kd_grant(p_pid, v_id, 1, 's7');
    update game.kd_loadout set equipped = jsonb_build_object('bentuk', v_id) where player_id = p_pid;
    p_tambah := coalesce(p_tambah, '{}'::jsonb) || jsonb_build_object('rupa_lama', coalesce(v_lama, '{}'::jsonb));
  end if;
  if d ? 'gold' then   -- hadiah bab: langkahnya terkunci di atas, jadi hanya sekali
    v_gold := greatest(0, game.cfg_num(d ->> 'gold', 0))::bigint;
    if v_gold > 0 then update game.players set gold = gold + v_gold where player_id = p_pid; end if;
  end if;
  update game.player_quests set step = v_step + 1, updated_at = now(),
    data = coalesce(data, '{}'::jsonb) || coalesce(p_tambah, '{}'::jsonb) || jsonb_build_object('s' || p_n, game.now_ms())
      || case when d ? 'item' then jsonb_build_object('item_' || (d ->> 'item'), true) else '{}'::jsonb end
   where player_id = p_pid and quest_id = 's7';
  perform game.log(p_pid, case when v_gold > 0 then 'Langit berasap: bab ' || (d ->> 'bab') || ' selesai (+' || v_gold || ' gold).' else 'Langit berasap: langkah ' || p_n || ' selesai.' end);
  if d ? 'pindah' then perform game.s7_pindah(p_pid, d ->> 'pindah'); end if;
  if d ? 'hanyut' then perform game.s7_hanyut(p_pid, d ->> 'hanyut'); end if;
end $$;

create or replace function game.s7_act(p_pid uuid, a jsonb) returns jsonb
language plpgsql as $$
declare v_act text := lower(coalesce(game.arg(a, 0), '')); v_n int; v_res text; d jsonb; dt jsonb; w text; l game.player_location; v_v text; v_step int; k record; v_q int; v_i int; v_habis boolean; v_kirim jsonb; v_baru jsonb := '{}'::jsonb; v_emas bigint;
begin
  if not game.s7_eligible(p_pid) then raise exception 'Aksi tidak dikenal.'; end if;
  if v_act = 'status' then return jsonb_build_object('s7', game.s7_view(p_pid)); end if;

  if v_act = 'pertanda' then   -- dicatat hanya bila benar-benar melintas di layar; satu pelayaran satu kali
    select * into l from game.player_location where player_id = p_pid;
    if game.s7_step(p_pid) > 0 or coalesce(l.destination_city_id, '') = '' or l.depart_at is null or jsonb_typeof(l.pending_encounter) = 'object' or game.s5_di_seberang(p_pid) then
      return jsonb_build_object('s7', game.s7_view(p_pid)); end if;
    v_v := floor(extract(epoch from l.depart_at) * 1000)::bigint::text;
    insert into game.player_quests(player_id, quest_id, step, data) values (p_pid, 's7p', 0, '{}'::jsonb) on conflict (player_id, quest_id) do nothing;
    update game.player_quests set step = step + 1, updated_at = now(), data = coalesce(data, '{}'::jsonb) || jsonb_build_object('v', v_v)
     where player_id = p_pid and quest_id = 's7p' and step < 3 and coalesce(data ->> 'v', '') <> v_v;
    return jsonb_build_object('s7', game.s7_view(p_pid));
  end if;

  d := game.s7_kini(p_pid);
  if d is null then raise exception 'Belum ada yang menunggu di sini, Kapten.'; end if;
  insert into game.player_quests(player_id, quest_id, step, data) values (p_pid, 's7', 0, '{}'::jsonb) on conflict (player_id, quest_id) do nothing;
  select step, coalesce(data, '{}'::jsonb) into v_step, dt from game.player_quests where player_id = p_pid and quest_id = 's7' for update;
  d := game.s7_steps() -> v_step;
  if d is null then raise exception 'Belum ada yang menunggu di sini, Kapten.'; end if;

  if v_act = 'laut' then   -- jelaga sudah terlihat di pelayaran ini; kartunya boleh dibuka lagi sesudah merapat
    if coalesce((d ->> 'laut')::boolean, false) and game.in_transit(p_pid) and not game.s5_di_seberang(p_pid) and not (dt ? 'laut') then
      update game.player_quests set data = coalesce(data, '{}'::jsonb) || '{"laut":true}'::jsonb where player_id = p_pid and quest_id = 's7'; end if;
    return jsonb_build_object('s7', game.s7_view(p_pid));
  end if;
  if v_act not in ('robot', 'kirim', 'gagal', 'maju') then raise exception 'Aksi tidak dikenal.'; end if;
  v_n := game.arg_int(a, 1); v_res := lower(btrim(coalesce(game.arg(a, 2), '')));
  if v_n is null or v_n <> (d ->> 'n')::int then raise exception 'Ceritanya sudah bergeser, Kapten. Dengarkan lagi.'; end if;
  w := game.s7_di_tempat(p_pid, d); if w is not null then raise exception '%', w; end if;

  if v_act = 'robot' then
    if not (d ? 'robot') or not (d -> 'robot' @> to_jsonb(v_res)) then raise exception 'Aksi tidak dikenal.'; end if;
    update game.player_quests set data = coalesce(data, '{}'::jsonb) || jsonb_build_object('r_' || v_res, true) where player_id = p_pid and quest_id = 's7';
    return jsonb_build_object('s7', game.s7_view(p_pid));
  end if;

  if v_act = 'kirim' then
    if not (d ? 'kirim') then raise exception 'Aksi tidak dikenal.'; end if;
    v_kirim := coalesce(dt -> 'kirim', '{}'::jsonb);
    for k in select key, value::int as perlu from jsonb_each_text(d -> 'kirim') order by key loop
      select qty into v_q from game.inventory where player_id = p_pid and item_id = k.key for update;
      v_i := least(coalesce(v_q, 0), k.perlu - coalesce((v_kirim ->> k.key)::int, 0));
      if v_i > 0 then
        perform game.adjust_inventory(p_pid, k.key, -v_i);
        v_kirim := v_kirim || jsonb_build_object(k.key, coalesce((v_kirim ->> k.key)::int, 0) + v_i); v_baru := v_baru || jsonb_build_object(k.key, v_i);
      end if;
    end loop;
    if v_baru = '{}'::jsonb then raise exception 'Belum ada barang yang ia cari di palkamu, Kapten.'; end if;
    update game.player_quests set data = coalesce(data, '{}'::jsonb) || jsonb_build_object('kirim', v_kirim), updated_at = now() where player_id = p_pid and quest_id = 's7';
    select bool_and(coalesce((v_kirim ->> key)::int, 0) >= value::int) into v_habis from jsonb_each_text(d -> 'kirim');
    if v_habis then perform game.s7_tuntas(p_pid, v_n, null); end if;
    return jsonb_build_object('s7', game.s7_view(p_pid), 'masuk', v_baru, 'maju', v_habis);
  end if;

  if v_act = 'gagal' then   -- mini game yang dinilai klien: melapor kalah
    if not (d ? 'g') then raise exception 'Aksi tidak dikenal.'; end if;
    if game.s7_jeda(p_pid, d) = 0 then perform game.s7_jeda_pasang(p_pid, 's7:' || v_n); end if;
    return jsonb_build_object('s7', game.s7_view(p_pid));
  end if;

  -- maju
  if game.s7_jeda(p_pid, d) > 0 then raise exception 'Istirahat dulu, Kapten.'; end if;
  if d ? 'kirim' then raise exception 'Barangnya belum lengkap, Kapten.'; end if;
  if d ? 'mg' and not (dt ? ('mg' || v_n)) then raise exception 'Belum berhasil, Kapten. Coba lagi.'; end if;
  if d ? 'robot' and exists (select 1 from jsonb_array_elements_text(d -> 'robot') r where not (dt ? ('r_' || r))) then raise exception 'Masih ada yang belum kau tanya, Kapten.'; end if;
  if d ? 'pilih' then
    if not (d -> 'pilih' @> to_jsonb(v_res)) then raise exception 'Pilihan tidak dikenali.'; end if;
    if d ? 'benar' and v_res <> d ->> 'benar' then
      perform game.s7_jeda_pasang(p_pid, 's7:' || v_n);
      return jsonb_build_object('s7', game.s7_view(p_pid), 'salah', true);
    end if;
  elsif v_res <> 'ok' then raise exception 'Belum berhasil, Kapten. Coba lagi.'; end if;
  select gold into v_emas from game.players where player_id = p_pid;
  perform game.s7_tuntas(p_pid, v_n, case when v_n = 1 then jsonb_build_object('k1', game.current_city(p_pid)) when d ? 'pilih' and not d ? 'benar' then jsonb_build_object('pilih' || v_n, v_res) end);
  return jsonb_build_object('s7', game.s7_view(p_pid), 'maju', true, 'rupa', d ->> 'rupa')
    || case when d ? 'gold' then (select jsonb_build_object('gold', gold - v_emas, 'newGold', gold) from game.players where player_id = p_pid) else '{}'::jsonb end;
end $$;

create or replace function game.s6_dengar(p_preset text) returns boolean
language sql immutable as $$ select coalesce(p_preset = 'lantai_atlantis', false) or game.s6_dengar_s7c(p_preset) $$;
create or replace function game.s6_jeda_pasang(p_pid uuid, p_kode text) returns int
language plpgsql as $$
begin
  if p_kode in ('mg:tali:layar', 'mg:batu:geladak', 'mg:listen:lantai_atlantis') then return game.s7_jeda_pasang(p_pid, p_kode); end if;
  return game.s6_jeda_pasang_s7a(p_pid, p_kode);
end $$;

-- ---------------------------------------------------------------------
-- Pintu: lompatan GM ke langkah 27 dan seterusnya menaruh kaptennya di pulau yang benar
-- ---------------------------------------------------------------------
create or replace function public.api_s7(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), '')); v_n int; v_c text;
begin
  if v_pid is null or v_act not in ('gm_langkah', 'gm_jeda_hapus') then return game.api_s7_s7c(a); end if;   -- di dalamnya api_s7_s7b( (dibaca 0268)
  if not game.is_gm(v_pid) then raise exception 'Aksi tidak dikenal.'; end if;
  delete from game.s6_jeda where player_id = v_pid and kode = 'mg:listen:lantai_atlantis';
  if v_act = 'gm_jeda_hapus' then return game.api_s7_s7c(a); end if;
  v_n := game.arg_int(a, 1);
  if v_n is null or v_n < 1 or v_n > game.s7_ada() + 1 then raise exception 'Langkah 1 sampai %.', game.s7_ada() + 1; end if;
  perform game.s7_pulangkan(v_pid, 'rantai_lama'); perform game.s5_sdata_set(v_pid, null, array['s7gm', 's7babak']);
  perform game.api_s7_s7c(jsonb_build_array('gm_langkah', least(v_n, 26)));
  if v_n > 26 then
    update game.player_quests set step = v_n - 1, updated_at = now(), data = data || '{"item_halaman":true}'::jsonb where player_id = v_pid and quest_id = 's7';
    if v_n > game.s7_ada() then perform game.s7_pindah(v_pid, 's5_h1'); perform game.s7_hanyut(v_pid, game.s7_steps() -> game.s7_ada() - 1 ->> 'hanyut');
    else perform game.s7_pindah(v_pid, game.s7_steps() -> v_n - 1 ->> 'c'); end if;
  end if;
  return jsonb_build_object('gm', game.s7_gm_status(v_pid), 's7', game.s7_view(v_pid));
end $$;
select game.expose('api_s7');

revoke all on function game.s7_steps(), game.s7_kini(uuid), game.s7_hanyut(uuid, text), game.s7_tuntas(uuid, int, jsonb), game.s7_act(uuid, jsonb), game.s6_dengar(text), game.s6_dengar_s7c(text), game.s6_jeda_pasang(uuid, text), game.api_s7_s7c(jsonb)
  from public, anon, authenticated;
