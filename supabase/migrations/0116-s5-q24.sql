-- =====================================================================
-- 0116 · S5 Bagian III, Q24 "Yang Berjerih" (langkah 29-35), konsep 11B
--
--   29 Tugas yang tak muat (Jotunjumbo; selesai saat pemain pulang menyeberang ke Mare)
--   30 Kabar dari seberang (Opung, Lapau Bjorneo)
--   31 Ambil muatan Batu Asah Tanduk (80% palka, maks palka - 10; butuh palka lapang)
--   32 Pencegatan Kraken muda: Lawan (Tombak Laut) atau Lari (Susur Ombak) menuju Himinbujang
--   33 Serahkan muatan + Sandi Mercusuar (Heimdall)        34 Surat Jalan + upah
--   35 Izin dari Si Penimbang: membuka Kabutheim, hadiah Q24
--   Angka bertanda (disetel lewat game.config): S5UpahQ24, S5MuatPct, S5MuatSisa.
--   Pembungkus (akhiran _s5q): s5_buka, s5_tuntas, s5_act, s5_view, api_setSail.
-- Aman diulang.
-- =====================================================================

insert into game.config(key, value) values ('S5UpahQ24', '120000'), ('S5MuatPct', '80'), ('S5MuatSisa', '10')
on conflict (key) do nothing;

insert into game.item_catalog(item_id, name, type, effects, value, price, source, sort) values
  ('s5_batu', 'Batu Asah Tanduk', 'quest', '{"cargoSize": 1, "desc": "Batu hitam berurat emas, berat dan dingin. Untuk mengasah tanduk yang sudah lama tak diasah."}', 0, null, 'quest', 190)
on conflict (item_id) do nothing;

create or replace function game.s5_steps() returns jsonb
language sql immutable as $$
  select '[
    {"n":1, "q":23, "p":"tavern", "b":"bisikan"},
    {"n":2, "q":23, "c":"toogood", "p":"tavern", "b":"dwi", "g":"jejak"},
    {"n":3, "q":23, "c":"bjorneo", "p":"tavern", "b":"getaran", "mg":"cari_lereng"},
    {"n":4, "q":23, "c":"bjorneo", "p":"tavern", "b":"opung", "g":"pantun"},
    {"n":5, "q":23, "c":"joungjava", "p":"market", "b":"etalase", "g":"manifest"},
    {"n":6, "q":23, "c":"joungjava", "p":"market", "b":"tepi", "gold":"S5GoldQ23"},
    {"n":7, "q":24, "c":"bjorneo", "p":"ship", "b":"selam", "g":"selam"},
    {"n":8, "q":24, "c":"bjorneo", "p":"ship", "b":"lambung"},
    {"n":9, "q":24, "c":"bjorneo", "p":"tavern", "b":"cap", "g":"pelikan"},
    {"n":10,"q":24, "c":"karang_garam", "p":"tavern", "b":"lunas", "g":"angin"},
    {"n":11,"q":24, "c":"karang_garam", "p":"tavern", "b":"tetua", "g":"warga"},
    {"n":12,"q":24, "c":"joungjava", "p":"market", "b":"kebenaran", "pilih":["luruskan","biarkan"], "gold":"S5GoldQ24"},
    {"n":13,"q":25, "c":"otoland", "p":"tavern", "b":"kincir", "g":"jejak"},
    {"n":14,"q":25, "c":"otoland", "p":"tavern", "b":"basahi", "g":"tercecer"},
    {"n":15,"q":25, "c":"sowtour", "p":"tavern", "b":"cermin", "g":"sandi", "t":"malam"},
    {"n":16,"q":25, "c":"sowtour", "p":"tavern", "b":"syarat"},
    {"n":17,"q":25, "c":"zentul", "p":"garasi", "b":"lambung", "warlord":true},
    {"n":18,"q":25, "c":"bjorneo", "p":"tavern", "b":"serpihan", "g":"manifest"},
    {"n":19,"q":25, "c":"bjorneo", "p":"tavern", "b":"airterjun", "mg":"lagu_tidur", "t":"malam"},
    {"n":20,"q":25, "c":"bjorneo", "p":"merapi", "b":"cahaya", "t":"malam", "gold":"S5GoldQ25", "gb":true},
    {"n":21,"q":26, "c":"bjorneo", "p":"merapi", "b":"titian", "auto":"crossing", "gb":true},
    {"n":22,"q":26, "c":"s5_t0", "p":"laut", "dest":"s5_p1", "cegat":"valkyrie", "auto":"encounter", "w":"seberang", "gb":true},
    {"n":23,"q":26, "c":"s5_p1", "p":"dermaga", "b":"penjaga", "g":"pantun", "w":"seberang", "gb":true},
    {"n":24,"q":26, "c":"s5_p1", "p":"dermaga", "b":"dengar", "item":"segel_penjaga", "w":"seberang", "gb":true},
    {"n":25,"q":26, "c":"s5_p1", "p":"aula", "b":"kabar", "g":"warga", "w":"seberang", "gb":true},
    {"n":26,"q":26, "p":"laut", "dest":"s5_p2", "cegat":"ular_muda", "auto":"encounter", "w":"seberang", "gb":true},
    {"n":27,"q":26, "c":"s5_p2", "p":"balai", "b":"segel", "jawab":"janji", "w":"seberang", "gb":true},
    {"n":28,"q":26, "c":"s5_p2", "p":"balai", "b":"papan", "gold":"S5GoldQ26", "w":"seberang", "gb":true},
    {"n":29, "q":27, "c":"s5_p2", "p":"balai", "b":"tugas", "auto":"pulang", "w":"seberang", "gb":true},
    {"n":30, "q":27, "c":"bjorneo", "p":"tavern", "b":"kabar", "gb":true},
    {"n":31, "q":27, "c":"s5_p2", "p":"balai", "b":"muatan", "w":"seberang", "gb":true},
    {"n":32, "q":27, "c":"s5_p2", "p":"laut", "dest":"s5_p1", "cegat":"lari_biasa", "lawan":"kraken_muda", "auto":"encounter", "w":"seberang", "gb":true},
    {"n":33, "q":27, "c":"s5_p1", "p":"dermaga", "b":"serahkan", "g":"sandi", "w":"seberang", "gb":true},
    {"n":34, "q":27, "c":"s5_p1", "p":"dermaga", "b":"surat", "gold":"S5UpahQ24", "w":"seberang", "gb":true},
    {"n":35, "q":27, "c":"s5_p2", "p":"balai", "b":"izin", "gold":"S5GoldQ27", "w":"seberang", "gb":true}
  ]'::jsonb
$$;

do $$
begin
  drop function if exists game.s5_buka_s5q(uuid);
  alter function game.s5_buka(uuid) rename to s5_buka_s5q;
  drop function if exists game.s5_tuntas_s5q(uuid, int, jsonb);
  alter function game.s5_tuntas(uuid, int, jsonb) rename to s5_tuntas_s5q;
  drop function if exists game.s5_act_s5q(uuid, jsonb);
  alter function game.s5_act(uuid, jsonb) rename to s5_act_s5q;
  drop function if exists game.s5_view_s5q(uuid);
  alter function game.s5_view(uuid) rename to s5_view_s5q;
  drop function if exists game.api_setsail_s5q(jsonb);
  alter function public.api_setsail(jsonb) rename to api_setsail_s5q;
  alter function public.api_setsail_s5q(jsonb) set schema game;
end $$;
revoke all on function game.s5_buka_s5q(uuid), game.s5_tuntas_s5q(uuid, int, jsonb), game.s5_act_s5q(uuid, jsonb), game.s5_view_s5q(uuid), game.api_setsail_s5q(jsonb) from public, anon, authenticated;

-- Jumlah muatan tugas pertama: 80% kapasitas palka, tak pernah lebih dari kapasitas - 10
create or replace function game.s5_muat(p_pid uuid) returns int
language sql stable as $$
  select greatest(1, least(floor(coalesce(game.effective_cargo(p_pid), 0) * greatest(1, game.cfg_num('S5MuatPct', 80)) / 100)::int,
                           coalesce(game.effective_cargo(p_pid), 0)::int - greatest(0, game.cfg_num('S5MuatSisa', 10))::int))
$$;

create or replace function game.s5_buka(p_pid uuid) returns text[]
language plpgsql stable as $$
declare r text[] := game.s5_buka_s5q(p_pid);
begin
  if r <> array[]::text[] and game.s5_step(p_pid) >= 35 and not ('s5_p3' = any (r)) then r := array_append(r, 's5_p3'); end if;
  return r;
end $$;

create or replace function game.s5_tuntas(p_pid uuid, p_n int, p_tambah jsonb) returns jsonb
language plpgsql as $$
declare v_muat int; v_g jsonb;
begin
  if p_n = 31 then
    v_muat := game.s5_muat(p_pid);
    if game.cargo_free(p_pid) < v_muat then raise exception 'Palkamu belum cukup lapang, Kapten. Muatan ini butuh % ruang.', v_muat; end if;
  end if;
  v_g := game.s5_tuntas_s5q(p_pid, p_n, p_tambah);
  if p_n = 31 then perform game.item_adjust(p_pid, 's5_batu', v_muat); end if;
  if p_n = 33 then
    update game.inventory set qty = 0 where player_id = p_pid and item_id = 's5_batu';
  end if;
  return v_g;
end $$;

create or replace function game.s5_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb := game.s5_view_s5q(p_pid); n int;
begin
  if v is null then return null; end if;
  n := (v ->> 'step')::int;
  if n between 28 and 30 then
    v := v || jsonb_build_object('palka', jsonb_build_object('cap', coalesce(game.effective_cargo(p_pid), 0), 'free', game.cargo_free(p_pid), 'muat', game.s5_muat(p_pid)));
  end if;
  return v;
exception when others then return v;
end $$;

create or replace function game.s5_act(p_pid uuid, a jsonb) returns jsonb
language plpgsql as $$
declare v_act text := lower(coalesce(game.arg(a, 0), 'status')); r jsonb; g jsonb;
begin
  -- catch-up: bila pemain sudah berada di Mare saat langkah 29 masih menunggu (mis. pulang sebelum langkah ini ada), langkah 29 dianggap selesai
  if game.s5_eligible(p_pid) and game.s5_step(p_pid) = 28 and game.s5_dunia(p_pid) = 'mare' then
    perform game.s5_tuntas(p_pid, 29, '{}'::jsonb);
  end if;
  -- langkah 29 bisa ditutup dari Balai bila palka sudah lapang (agar tidak buntu tanpa tombol)
  if v_act = 'maju' and game.arg_int(a, 1) = 29 and game.s5_eligible(p_pid) and game.s5_step(p_pid) = 28 then
    if game.s5_dunia(p_pid) <> 'seberang' or game.in_transit(p_pid) or game.current_city(p_pid) is distinct from 's5_p2' then
      raise exception 'Tidak ada yang perlu dibicarakan di sini, Kapten.';
    end if;
    if game.cargo_free(p_pid) < game.s5_muat(p_pid) then
      raise exception 'Palkamu belum cukup lapang, Kapten. Muatan ini butuh % ruang.', game.s5_muat(p_pid);
    end if;
    g := game.s5_tuntas(p_pid, 29, '{}'::jsonb);
    return jsonb_build_object('s5', game.s5_view(p_pid), 'maju', true, 'gold', 0, 'langkah', g,
      'newGold', (select gold from game.players where player_id = p_pid));
  end if;
  r := game.s5_act_s5q(p_pid, a);
  if v_act = 'pulang' and game.s5_step(p_pid) = 28 then   -- langkah 29 selesai saat pemain pulang untuk melapangkan palka
    g := game.s5_tuntas(p_pid, 29, '{}'::jsonb);
    r := r || jsonb_build_object('s5', game.s5_view(p_pid), 'langkah', g);
  end if;
  return r;
end $$;
revoke all on function game.s5_act(uuid, jsonb) from public, anon, authenticated;

-- Pencegatan langkah 32 membawa dua pilihan: 'preset' (Lari, Susur Ombak) dan 'lawan' (Tombak Laut)
create or replace function public.api_setSail(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); r jsonb; d jsonb; c jsonb;
begin
  r := game.api_setsail_s5q(a);
  if v_pid is null or not game.s5_di_seberang(v_pid) then return r; end if;
  begin
    d := game.s5_steps() -> game.s5_step(v_pid);
    c := game.s5_sdata(v_pid) -> 'cegat';
    if d ? 'lawan' and jsonb_typeof(c) = 'object' and (c ->> 'n')::int = (d ->> 'n')::int then
      perform game.s5_sdata_set(v_pid, jsonb_build_object('cegat', c || jsonb_build_object('lawan', d ->> 'lawan')));
    end if;
  exception when others then null;
  end;
  return r;
end $$;
select game.expose('api_setsail');
