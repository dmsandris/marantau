-- =====================================================================
-- 0131 · Set "Bandar Ungu Mutiara" (Kedai Rantau Batch 5) + gerbang "Tamu Kasino Mutiara".
--   Gerbang: >= 60 ronde SELESAI (settled) di >= 3 meja berbeda, menang atau kalah, berapa pun taruhannya.
--   Tidak menyentuh Edge, kuota harian, atau bayaran. Status panel kasino (api_kasino) memuat `tamu` = {ronde, meja}. Idempoten.
-- =====================================================================
create or replace function game.tj_kasino(p_pid uuid) returns jsonb
language sql stable as $$
  select jsonb_build_object('ronde', count(*)::int, 'meja', count(distinct game_type)::int)
    from game.kasino_round where player_id = p_pid and status = 'settled'
$$;
create or replace function game.tj_kasino_ok(p_pid uuid) returns boolean
language sql stable as $$
  select coalesce((t ->> 'ronde')::int >= greatest(1, game.cfg_num('KdKasinoRonde', 60))::int
              and (t ->> 'meja')::int  >= greatest(1, game.cfg_num('KdKasinoMeja', 3))::int, false)
    from (select game.tj_kasino(p_pid) t) x
$$;

-- Status panel kasino (api_kasino) memuat `tamu`. Sengaja BUKAN ks_state: getGameState tetap hanya penanda {on:true} (tes 0104).
do $$
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and p.proname = 'ks_status_bu') then
    alter function game.ks_status(uuid) rename to ks_status_bu;
  end if;
end $$;
create or replace function game.ks_status(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb;
begin
  v := game.ks_status_bu(p_pid);
  if v is null then return null; end if;
  return v || jsonb_build_object('tamu', game.tj_kasino(p_pid));
end $$;
revoke all on function game.ks_status_bu(uuid) from public, anon, authenticated;

insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort) values
  ('layar_wajik_sekop', 'rupa', 'layar', 'bandar_ungu', 'Layar Wajik dan Sekop', 'agung', 1800, null,
   'Layar beludru gelap berkisi wajik ungu; wajik dan sekop besar berbalik pelan di tengahnya.', null,
   '{"kasino":true,"hint":"Untuk Tamu Kasino Mutiara: mainkan 60 ronde di sedikitnya 3 meja berbeda."}', false, true, 470),
  ('lambung_meja_beludru', 'rupa', 'lambung', 'bandar_ungu', 'Meja Beludru', 'agung', 1800, null,
   'Lambung ungu beludru berkancing emas, deretan bohlam berkejar di tepinya.', null,
   '{"kasino":true,"hint":"Untuk Tamu Kasino Mutiara: mainkan 60 ronde di sedikitnya 3 meja berbeda."}', false, true, 471),
  ('aura_kartu_orbit', 'rupa', 'aura', 'bandar_ungu', 'Kartu Mengorbit', 'legenda', 3000, null,
   'Delapan kartu berputar mengitari kapal dalam kabut ungu, berbalik muka dan punggung.', null,
   '{"kasino":true,"hint":"Untuk Tamu Kasino Mutiara: mainkan 60 ronde di sedikitnya 3 meja berbeda."}', false, true, 472),
  ('lambang_dadu_melayang', 'rupa', 'lambang', 'bandar_ungu', 'Dadu Melayang', 'agung', 2000, null,
   'Dua dadu melayang di atas tiang tertinggi, berguling dan berganti angka.', null,
   '{"kasino":true,"hint":"Untuk Tamu Kasino Mutiara: mainkan 60 ronde di sedikitnya 3 meja berbeda."}', false, true, 473),
  ('jejak_kilau_kasino', 'rupa', 'jejak', 'bandar_ungu', 'Kilau Kasino', 'agung', 1200, null,
   'Bintang kilau emas dan magenta di belakang buritan, sesekali sebuah kartu jatuh.', null,
   '{"kasino":true,"hint":"Untuk Tamu Kasino Mutiara: mainkan 60 ronde di sedikitnya 3 meja berbeda."}', false, true, 474),
  ('datang_kocokan', 'rupa', 'kedatangan', 'bandar_ungu', 'Kocokan Terakhir', 'agung', 1400, null,
   'Saat merapat: kartu menyembur membentuk kipas, lalu berganti percik kilau dan angka 21.', null,
   '{"kasino":true,"hint":"Untuk Tamu Kasino Mutiara: mainkan 60 ronde di sedikitnya 3 meja berbeda."}', false, true, 475)
on conflict (id) do update set
  rak = excluded.rak, slot = excluded.slot, set_id = excluded.set_id, name = excluded.name, rarity = excluded.rarity,
  price = excluded.price, info = excluded.info, tokoh = excluded.tokoh, req = excluded.req, exclusive = excluded.exclusive,
  active = excluded.active, sort = excluded.sort;

do $$
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and p.proname = 'kd_set_name_bm') then
    alter function game.kd_set_name(text) rename to kd_set_name_bm;
    alter function game.kd_set_info(text) rename to kd_set_info_bm;
  end if;
end $$;
create or replace function game.kd_set_name(p_set text) returns text
language sql immutable as $$
  select case p_set when 'bandar_ungu' then 'Set Bandar Ungu Mutiara' else game.kd_set_name_bm(p_set) end
$$;
create or replace function game.kd_set_info(p_set text) returns text
language sql immutable as $$
  select case p_set when 'bandar_ungu' then 'Kapal tamu tetap Kasino Mutiara: beludru ungu, kartu, dadu, dan kilau emas.' else game.kd_set_info_bm(p_set) end
$$;
revoke all on function game.kd_set_name_bm(text) from public, anon, authenticated;
revoke all on function game.kd_set_info_bm(text) from public, anon, authenticated;
