-- =====================================================================
-- 0122 · S5 Bagian IV, Q29 "Tiga Syarat Sang Penyihir" (langkah 58-62), konsep 11C
--
--   58 Sisik (pencegatan ular laut dewasa: hanya Lawan, Tombak Laut preset monster_biasa)   59 Serpih (Akar, Olah Jejak)
--   60 Abu (Mare, Lapau Bjorneo, Balas Pantun)   61 Wadah ditempa (Glamorheim)   62 Wadah Jantung + hadiah Q29 (S5GoldQ32)
--   Item quest (data.item_sisik / item_serpih / item_abu / item_wadah_jantung) tidak memakan palka.
--   Pencegatan 58 membawa penanda tanpaLari: Susur Ombak ditolak server untuk pencegatan itu.
--   Pembungkus (akhiran _s5w): s5_steps, s5_mg_izin.  api_setSail dibuat ulang (superset 0116).   Aman diulang.
-- =====================================================================

-- preset Tombak Laut baru: monster_biasa (ular laut dewasa; kind 'ular' = gambar ular)
create or replace function game.mg_spear_bawaan() returns jsonb
language sql immutable as $$
  select '{
    "kraken_muda":    {"kind":"kraken","pos":"slots","slots":[[200,620],[500,620],[800,620]],"n":8,"spears":8,"hits":4,"ring":1200,"wg":240,"wp":90,"rh":120,"gap":2700,"start":1500,"max":30000},
    "ujian_valkyrie": {"kind":"valkyrie","pos":"free","xr":[150,850],"yr":[300,750],"move":[380,620],"n":7,"spears":7,"hits":5,"ring":900,"wg":150,"wp":55,"rh":80,"gap":2600,"start":1500,"max":25000},
    "monster_biasa":  {"kind":"ular","pos":"slots","slots":[[200,620],[500,620],[800,620]],"n":8,"spears":8,"hits":5,"ring":1100,"wg":200,"wp":80,"rh":110,"gap":2700,"start":1500,"max":30000}
  }'::jsonb
$$;

do $$
begin
  drop function if exists game.s5_steps_s5w();
  alter function game.s5_steps() rename to s5_steps_s5w;
  drop function if exists game.s5_mg_izin_s5w(uuid, text, text, text, int);
  alter function game.s5_mg_izin(uuid, text, text, text, int) rename to s5_mg_izin_s5w;
end $$;
revoke all on function game.s5_steps_s5w(), game.s5_mg_izin_s5w(uuid, text, text, text, int) from public, anon, authenticated;

create or replace function game.s5_steps() returns jsonb
language sql immutable as $$
  select game.s5_steps_s5w() || '[
    {"n":58,"q":32, "p":"laut", "dest":"s5_p2", "cegat":"lari_biasa", "lawan":"monster_biasa", "tanpaLari":true, "item":"sisik", "auto":"encounter", "w":"seberang", "gb":true},
    {"n":59,"q":32, "c":"s5_t1", "p":"titik", "b":"cari", "g":"jejak", "item":"serpih", "w":"seberang", "gb":true},
    {"n":60,"q":32, "c":"bjorneo", "p":"tavern", "b":"abu", "g":"pantun", "item":"abu"},
    {"n":61,"q":32, "c":"s5_p6", "p":"balai", "b":"serahkan", "g":"sandi", "w":"seberang", "gb":true},
    {"n":62,"q":32, "c":"s5_p6", "p":"balai", "b":"ambil", "item":"wadah_jantung", "gold":"S5GoldQ32", "w":"seberang", "gb":true}
  ]'::jsonb
$$;

-- Lari ditolak server pada pencegatan yang hanya boleh dilawan
create or replace function game.s5_mg_izin(p_pid uuid, p_kind text, p_ctx text, p_preset text, p_step int) returns text
language plpgsql as $$
declare c jsonb;
begin
  if p_kind = 'wave' and p_ctx = 'encounter' then
    c := game.s5_sdata(p_pid) -> 'cegat';
    if jsonb_typeof(c) = 'object' and (c ->> 'tanpaLari') = 'true' then
      return 'Yang ini tak bisa dihindari, Kapten. Hadapi dengan tombakmu.';
    end if;
  end if;
  return game.s5_mg_izin_s5w(p_pid, p_kind, p_ctx, p_preset, p_step);
end $$;

-- api_setSail: superset 0116 (menyimpan 'lawan' dan 'tanpaLari' pada pencegatan cerita)
create or replace function public.api_setSail(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); r jsonb; d jsonb; c jsonb;
begin
  r := game.api_setsail_s5q(a);
  if v_pid is null or not game.s5_di_seberang(v_pid) then return r; end if;
  begin
    d := game.s5_steps() -> game.s5_step(v_pid);
    c := game.s5_sdata(v_pid) -> 'cegat';
    if jsonb_typeof(c) = 'object' and (c ->> 'n')::int = (d ->> 'n')::int then
      if d ? 'lawan' then c := c || jsonb_build_object('lawan', d ->> 'lawan'); end if;
      if d ? 'tanpaLari' then c := c || jsonb_build_object('tanpaLari', true); end if;
      perform game.s5_sdata_set(v_pid, jsonb_build_object('cegat', c));
    end if;
  exception when others then null;
  end;
  return r;
end $$;
select game.expose('api_setsail');
