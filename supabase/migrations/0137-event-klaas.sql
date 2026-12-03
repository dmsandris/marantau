-- =====================================================================
-- 0137 · Event musiman "Tamu Berjubah Merah dari Balik Kabut" (event_klaas_nusantara, Natal 2026)
--   Fase (tanggal WIB, kalender nyata): rumor 5-9 Des (gosip saja) · aktif 10-25 Des · selesai sesudahnya.
--   Khusus pemain yang sudah membuka Gading Island (game.city_open). Tanpa jurnal, tanpa Tanda Jasa.
--   Lima Peti Klaas:
--     merah  Sunda Empire (Lapau, Mas Bhims)      6 JackDaniels
--     biru   Skitraw (Lapau, Uni Ros)             11 Gaharu
--     hitam  Bjorneo (Lapau, Nenek Ulin)          12 Sarang Walet
--     hijau  IKN (Lapau, anak-anak Kamp Pemulung) 77 Senjata  -> benih branch story (data.hijauIkn)
--     emas   pancingan malam, hanya tanggal di KlaasEmasTgl, keluar PERSIS di lemparan ke-15 malam itu
--   Peti diserahkan ke Mr. Klaas (Rumah Mahjong, Gading). Hadiah Christmas Set (0136) bertahap menurut jumlah:
--     1 Lambung Pita Kado · 2 + Aura Salju Pertama · 3 + Jejak Kristal Es · 4 + Lambang Cemara Berlampu · 5 + Layar Bintang Natal + Pak Salju
--   Data: game.player_quests quest_id 'klaas_2026', step = jumlah diserahkan,
--         data = {temu, punya:[warna], serah:[warna], emasHari, emasN, emasCast, hijauIkn}
--   Aman diulang.
-- =====================================================================
insert into game.config(key, value) values
  ('KlaasOn', '1'), ('KlaasMulai', '2026-12-05'), ('KlaasQuest', '2026-12-10'), ('KlaasAkhir', '2026-12-25'),
  ('KlaasEmasTgl', '2026-12-11,2026-12-13,2026-12-15,2026-12-17,2026-12-19,2026-12-21,2026-12-23,2026-12-25'),
  ('KlaasEmasLempar', '15')
on conflict (key) do nothing;

create or replace function game.klaas_hari() returns date
language sql stable as $$ select (now() at time zone 'Asia/Jakarta')::date $$;

create or replace function game.klaas_tgl(p_key text, p_def text) returns date
language plpgsql stable as $$
begin return coalesce(nullif(btrim(game.cfg(p_key)), ''), p_def)::date;
exception when others then return p_def::date;
end $$;

-- 'off' | 'rumor' | 'aktif' | 'selesai'
create or replace function game.klaas_fase() returns text
language plpgsql stable as $$
declare d date := game.klaas_hari();
begin
  if coalesce(game.cfg('KlaasOn'), '1') <> '1' then return 'off'; end if;
  if d < game.klaas_tgl('KlaasMulai', '2026-12-05') then return 'off'; end if;
  if d < game.klaas_tgl('KlaasQuest', '2026-12-10') then return 'rumor'; end if;
  if d <= game.klaas_tgl('KlaasAkhir', '2026-12-25') then return 'aktif'; end if;
  return 'selesai';
end $$;

-- nomor gosip lapau: 1 bayangan di atas awan · 2 gerobak di atas ombak · 3 terdampar di Gading · 4 penutup (hari terakhir & sesudahnya, 3 hari)
create or replace function game.klaas_gosip() returns int
language plpgsql stable as $$
declare d date := game.klaas_hari(); f text := game.klaas_fase(); m date := game.klaas_tgl('KlaasMulai', '2026-12-05'); z date := game.klaas_tgl('KlaasAkhir', '2026-12-25');
begin
  if f = 'rumor' then return case when d < m + 2 then 1 else 2 end; end if;
  if f = 'aktif' then return case when d < z then 3 else 4 end; end if;
  if f = 'selesai' and d <= z + 3 then return 4; end if;
  return null;
end $$;

create or replace function game.klaas_boleh(p_pid uuid) returns boolean
language plpgsql stable as $$
begin
  return p_pid is not null and coalesce(game.pasir_era(p_pid), 'kini') = 'kini' and game.city_open(p_pid, 'gading_island');
exception when others then return false;
end $$;

create or replace function game.klaas_emas_hari() returns boolean
language sql stable as $$
  select game.klaas_hari()::text = any (string_to_array(replace(coalesce(game.cfg('KlaasEmasTgl'), ''), ' ', ''), ','))
$$;

-- syarat tiap peti darat: kota, komoditas, jumlah
create or replace function game.klaas_peti() returns jsonb
language sql immutable as $$ select '{
  "merah": {"kota": "sunda_empire", "item": "jackdaniels",  "n": 6},
  "biru":  {"kota": "skitraw",      "item": "gaharu",       "n": 11},
  "hitam": {"kota": "bjorneo",      "item": "sarang_walet", "n": 12},
  "hijau": {"kota": "ikn",          "item": "arms",         "n": 77}}'::jsonb $$;

create or replace function game.klaas_hadiah(p_n int) returns text[]
language sql immutable as $$
  select case p_n when 1 then array['lambung_pita_kado'] when 2 then array['aura_salju_pertama'] when 3 then array['jejak_kristal_es']
    when 4 then array['lambang_cemara_lampu'] when 5 then array['layar_bintang_natal', 'penghuni_pak_salju'] else array[]::text[] end
$$;

create or replace function game.klaas_data(p_pid uuid) returns jsonb
language sql stable as $$ select coalesce((select data from game.player_quests where player_id = p_pid and quest_id = 'klaas_2026'), '{}'::jsonb) $$;

-- State klien (key 'klaas'): null di luar musim event.
create or replace function game.klaas_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare f text := game.klaas_fase(); gs int := game.klaas_gosip(); d jsonb; b boolean; v jsonb;
begin
  if gs is null and f <> 'aktif' then return null; end if;
  v := jsonb_build_object('fase', f, 'gosip', gs);
  b := game.klaas_boleh(p_pid);
  if not b then return v || jsonb_build_object('boleh', false); end if;
  d := game.klaas_data(p_pid);
  return v || jsonb_build_object('boleh', true, 'temu', coalesce((d ->> 'temu')::boolean, false),
    'punya', coalesce(d -> 'punya', '[]'::jsonb), 'serah', coalesce(d -> 'serah', '[]'::jsonb),
    'n', jsonb_array_length(coalesce(d -> 'serah', '[]'::jsonb)), 'akhir', game.klaas_hari() >= game.klaas_tgl('KlaasAkhir', '2026-12-25') - 2);
exception when others then return null;
end $$;

create or replace function game.klaas_simpan(p_pid uuid, p_data jsonb) returns void
language sql as $$
  insert into game.player_quests(player_id, quest_id, step, data) values (p_pid, 'klaas_2026', jsonb_array_length(coalesce(p_data -> 'serah', '[]'::jsonb)), p_data)
  on conflict (player_id, quest_id) do update set data = excluded.data, step = excluded.step
$$;

-- ---------------------------------------------------------------------
-- api_klaas([aksi, ...])
--   ['status'] · ['temu'] (Rumah Mahjong, Gading) · ['ambil', warna] (lapau kota peti) · ['serah'] (Rumah Mahjong, Gading)
-- ---------------------------------------------------------------------
create or replace function public.api_klaas(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_me game.players := game.me(); v_pid uuid := v_me.player_id; v_act text := coalesce(game.arg(a, 0), 'status');
  v_city text; d jsonb; w text; p jsonb; v_qty int; v_n0 int; v_n int; i int; v_baru text[] := array[]::text[]; it text;
begin
  if v_act = 'status' then return jsonb_build_object('klaas', game.klaas_view(v_pid)); end if;
  if game.klaas_fase() <> 'aktif' or not game.klaas_boleh(v_pid) then raise exception 'Aksi tidak dikenal.'; end if;
  if game.in_transit(v_pid) then raise exception 'Merapatlah dulu, Kapten.'; end if;
  v_city := game.current_city(v_pid);
  perform 1 from game.player_quests where player_id = v_pid and quest_id = 'klaas_2026' for update;
  d := game.klaas_data(v_pid);

  if v_act = 'temu' then
    if v_city <> 'gading_island' then raise exception 'Aksi tidak dikenal.'; end if;
    if not coalesce((d ->> 'temu')::boolean, false) then
      d := d || jsonb_build_object('temu', true);
      perform game.klaas_simpan(v_pid, d);
      perform game.log(v_pid, 'Di pojok Rumah Mahjong, seorang tamu berjubah merah bernama Mr. Klaas meminta bantuanmu: lima peti kirimannya tercecer di Mare Nusantara.');
    end if;
    return jsonb_build_object('ok', true, 'klaas', game.klaas_view(v_pid));
  end if;

  if v_act = 'ambil' then
    w := coalesce(game.arg(a, 1), '');
    p := game.klaas_peti() -> w;
    if p is null or v_city <> p ->> 'kota' then raise exception 'Aksi tidak dikenal.'; end if;
    if coalesce(d -> 'punya', '[]'::jsonb) ? w or coalesce(d -> 'serah', '[]'::jsonb) ? w then raise exception 'Peti itu sudah kau bawa, Kapten.'; end if;
    select coalesce(qty, 0) into v_qty from game.inventory where player_id = v_pid and item_id = p ->> 'item';
    if coalesce(v_qty, 0) < (p ->> 'n')::int then
      raise exception 'Belum cukup, Kapten. Butuh % %, di palkamu ada %.', p ->> 'n', (select name from game.commodities where id = p ->> 'item'), coalesce(v_qty, 0);
    end if;
    perform game.adjust_inventory(v_pid, p ->> 'item', -((p ->> 'n')::int));
    d := d || jsonb_build_object('punya', coalesce(d -> 'punya', '[]'::jsonb) || to_jsonb(w));
    if w = 'hijau' then d := d || jsonb_build_object('hijauIkn', true, 'hijauSenjata', (p ->> 'n')::int); end if;
    perform game.klaas_simpan(v_pid, d);
    perform game.log(v_pid, 'Peti Klaas ' || initcap(w) || ' kini di palkamu (' || (p ->> 'n') || ' ' || (select name from game.commodities where id = p ->> 'item') || ' ditukar).');
    return jsonb_build_object('ok', true, 'warna', w, 'klaas', game.klaas_view(v_pid));
  end if;

  if v_act = 'serah' then
    if v_city <> 'gading_island' then raise exception 'Aksi tidak dikenal.'; end if;
    if not coalesce((d ->> 'temu')::boolean, false) then raise exception 'Aksi tidak dikenal.'; end if;
    if jsonb_array_length(coalesce(d -> 'punya', '[]'::jsonb)) = 0 then raise exception 'Tak ada peti di palkamu, Kapten.'; end if;
    v_n0 := jsonb_array_length(coalesce(d -> 'serah', '[]'::jsonb));
    d := d || jsonb_build_object('serah', coalesce(d -> 'serah', '[]'::jsonb) || (d -> 'punya'), 'punya', '[]'::jsonb);
    v_n := least(5, jsonb_array_length(d -> 'serah'));
    perform game.klaas_simpan(v_pid, d);
    for i in v_n0 + 1 .. v_n loop
      foreach it in array game.klaas_hadiah(i) loop
        perform game.kd_grant(v_pid, it, 1, 'klaas2026'); v_baru := v_baru || it;
      end loop;
    end loop;
    perform game.log(v_pid, 'Kau menyerahkan ' || (v_n - v_n0) || ' peti kepada Mr. Klaas (' || v_n || '/5).');
    if v_n >= 5 and v_n0 < 5 then
      perform game.sys_chat('Syahbandar', 'Semalam ada lonceng berdenting di atas awan Gading. Kiriman tamu berjubah merah itu sudah lengkap, berkat Kapten ' || coalesce(v_me.character_name, '?') || '.', v_city);
    end if;
    return jsonb_build_object('ok', true, 'serah', v_n, 'tambah', v_n - v_n0, 'baru', to_jsonb(v_baru), 'selesai', v_n >= 5, 'klaas', game.klaas_view(v_pid));
  end if;

  raise exception 'Aksi tidak dikenal.';
end $$;
select game.expose('api_klaas');

-- ---------------------------------------------------------------------
-- Peti Klaas Emas: lemparan kail malam pada tanggal valid dihitung; lemparan ke-KlaasEmasLempar menandai cast itu.
-- Hasil reel cast bertanda (dapat atau lepas) membawa peti ke palka quest. Cast bertanda yang ditinggal (panel ditutup)
-- pindah ke lemparan berikutnya, jadi peti tidak hilang.
-- ---------------------------------------------------------------------
create or replace function game.klaas_lempar(p_pid uuid, p_cast text) returns jsonb
language plpgsql as $$
declare d jsonb; v_hari text := game.klaas_hari()::text; v_n int;
begin
  if p_cast is null or game.klaas_fase() <> 'aktif' or not game.klaas_boleh(p_pid) or not game.klaas_emas_hari() or not game.fish_is_night() then return '{}'::jsonb; end if;
  d := game.klaas_data(p_pid);
  if coalesce(d -> 'punya', '[]'::jsonb) ? 'emas' or coalesce(d -> 'serah', '[]'::jsonb) ? 'emas' then return '{}'::jsonb; end if;
  if d ->> 'emasCast' is not null then
    perform game.klaas_simpan(p_pid, d || jsonb_build_object('emasCast', p_cast)); return '{}'::jsonb;
  end if;
  v_n := case when d ->> 'emasHari' = v_hari then coalesce((d ->> 'emasN')::int, 0) + 1 else 1 end;
  d := d || jsonb_build_object('emasHari', v_hari, 'emasN', v_n);
  if v_n = greatest(1, game.cfg_num('KlaasEmasLempar', 15)::int) then d := d || jsonb_build_object('emasCast', p_cast); end if;
  perform game.klaas_simpan(p_pid, d);
  return '{}'::jsonb;
end $$;

create or replace function game.klaas_tangkap(p_pid uuid, p_cast text) returns boolean
language plpgsql as $$
declare d jsonb := game.klaas_data(p_pid);
begin
  if p_cast is null or d ->> 'emasCast' is distinct from p_cast then return false; end if;
  d := (d - 'emasCast') || jsonb_build_object('punya', coalesce(d -> 'punya', '[]'::jsonb) || '"emas"'::jsonb);
  perform game.klaas_simpan(p_pid, d);
  perform game.log(p_pid, 'Kailmu tersangkut sesuatu yang berat dan berkilau sendiri: Peti Klaas Emas.');
  return true;
end $$;

do $$
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and p.proname = 'api_mgfishcast_kl') then
    alter function public.api_mgfishcast(jsonb) rename to api_mgfishcast_kl;
    alter function public.api_mgfishcast_kl(jsonb) set schema game;
    alter function public.api_mgfishreel(jsonb) rename to api_mgfishreel_kl;
    alter function public.api_mgfishreel_kl(jsonb) set schema game;
  end if;
end $$;
revoke all on function game.api_mgfishcast_kl(jsonb) from public, anon, authenticated;
revoke all on function game.api_mgfishreel_kl(jsonb) from public, anon, authenticated;

create or replace function public.api_mgFishCast(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); r jsonb := game.api_mgfishcast_kl(a);
begin
  begin perform game.klaas_lempar(v_pid, r ->> 'castId'); exception when others then raise warning '[klaas] lempar: %', sqlerrm; end;
  return r;
end $$;
select game.expose('api_mgfishcast');

create or replace function public.api_mgFishReel(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); r jsonb := game.api_mgfishreel_kl(a);
begin
  begin
    if game.klaas_tangkap(v_pid, game.arg(a, 0)) then r := r || jsonb_build_object('klaasEmas', true, 'klaas', game.klaas_view(v_pid)); end if;
  exception when others then raise warning '[klaas] tangkap: %', sqlerrm;
  end;
  return r;
end $$;
select game.expose('api_mgfishreel');
