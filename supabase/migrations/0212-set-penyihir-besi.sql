-- =====================================================================
-- 0212 · Set Penyihir Besi (Kedai Rantau): 10 rupa, Layar sampai Penghuni, total 12.000 keping.
--   Gerbang uji: config RupaSihirBesiOpen = '0' -> hanya akun di FiturPenguji yang melihat dan bisa membeli.
--   '1' = terbuka untuk semua. Syarat baru di kd_items.req: {"uji": "<kunci config>"}.
--   Barang ber-req tidak pernah masuk Etalase Pekan (kd_etalase_ids), jadi harganya tetap.
--   Kesaktian "Ritual Lima Api" otomatis saat kesepuluh slot terpasang. Idempoten.
-- =====================================================================
insert into game.config(key, value) values ('RupaSihirBesiOpen', '0') on conflict (key) do nothing;

insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort)
select x.id, 'rupa', x.slot, 'sihir_besi', x.name, 'agung', x.price, null, x.info, null,
       '{"uji":"RupaSihirBesiOpen","hint":"Belum dibuka di Kedai."}'::jsonb, false, true, x.sort
  from (values
  ('layar_mantra_zamrud', 'layar', 'Layar Mantra Zamrud', 1600, 'Kain hitam berbingkai besi dengan lingkaran pemanggilan berputar dan mata api hijau.', 500),
  ('lambung_baja_rune', 'lambung', 'Lambung Baja Berukir', 1600, 'Pelat baja berkeling dengan jalur rune hijau yang menyala bergiliran.', 501),
  ('haluan_rajawali_besi', 'haluan', 'Rajawali Besi', 1400, 'Kepala rajawali baja bermata hijau, menggigit nyala api sihir.', 502),
  ('panji_sobek_mantra', 'panji', 'Panji Sobek Mantra', 900, 'Panji hijau gelap compang-camping di galah besi, berantai, dengan rune bercahaya.', 503),
  ('aura_lima_lentera', 'aura', 'Lima Lentera Arwah', 2000, 'Lima lentera besi berapi hijau melayang mengitari kapal.', 504),
  ('lambang_kitab_mantra', 'lambang', 'Kitab Mantra Melayang', 900, 'Kitab besi terbuka di atas tiang, halamannya membalik sendiri dan rune beterbangan.', 505),
  ('jejak_api_arwah', 'jejak', 'Jejak Api Arwah', 800, 'Api hijau menari di air belakang buritan, diiringi lingkaran ritual yang memudar.', 506),
  ('meriam_kutukan', 'meriam', 'Meriam Kutukan', 700, 'Mulut meriam menyala hijau dengan percikan petir sihir.', 507),
  ('datang_lingkaran_sihir', 'kedatangan', 'Lingkaran Pemanggilan', 700, 'Saat merapat: lingkaran sihir terbuka di air dan pilar cahaya hijau naik.', 508),
  ('penghuni_golem_tungku', 'penghuni', 'Golem Tungku', 1400, 'Golem besi kecil berdada api yang sesekali merapal mantra di dek.', 509)
  ) as x(id, slot, name, price, info, sort)
on conflict (id) do update set
  rak = excluded.rak, slot = excluded.slot, set_id = excluded.set_id, name = excluded.name, rarity = excluded.rarity,
  price = excluded.price, info = excluded.info, tokoh = excluded.tokoh, req = excluded.req, exclusive = excluded.exclusive,
  active = excluded.active, sort = excluded.sort;

do $$
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and p.proname = 'kd_set_name_sb') then
    alter function game.kd_set_name(text) rename to kd_set_name_sb;
    alter function game.kd_set_info(text) rename to kd_set_info_sb;
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and p.proname = 'kd_req_ok_sb') then
    alter function game.kd_req_ok(uuid, text) rename to kd_req_ok_sb;
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and p.proname = 'kd_list_sb') then
    alter function game.kd_list(uuid) rename to kd_list_sb;
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and p.proname = 'kd_rupa_view_sb') then
    alter function game.kd_rupa_view(uuid) rename to kd_rupa_view_sb;
  end if;
end $$;

create or replace function game.kd_set_name(p_set text) returns text
language sql immutable as $$
  select case p_set when 'sihir_besi' then 'Set Penyihir Besi' else game.kd_set_name_sb(p_set) end
$$;
create or replace function game.kd_set_info(p_set text) returns text
language sql immutable as $$
  select case p_set when 'sihir_besi' then 'Ritual Lima Api: lingkaran sihir raksasa di belakang kapal, dan petir hijau menyambung kelima lentera.'
    else game.kd_set_info_sb(p_set) end
$$;

create or replace function game.kd_req_ok(p_pid uuid, p_id text) returns boolean
language plpgsql stable as $$
declare r jsonb;
begin
  select i.req into r from game.kd_items i where i.id = p_id;
  if r ? 'uji' then return game.fitur_on(p_pid, r ->> 'uji'); end if;
  return game.kd_req_ok_sb(p_pid, p_id);
end $$;

-- barang yang gerbang ujinya tertutup tidak tampil sama sekali (kecuali sudah dimiliki)
create or replace function game.kd_list(p_pid uuid) returns jsonb
language plpgsql as $$
declare v jsonb := game.kd_list_sb(p_pid); keep jsonb;
begin
  if jsonb_typeof(v -> 'items') <> 'array' then return v; end if;
  select coalesce(jsonb_agg(x order by n), '[]'::jsonb) into keep from jsonb_array_elements(v -> 'items') with ordinality as t(x, n)
   where not coalesce((x -> 'req') ? 'uji', false)
      or coalesce((x ->> 'locked')::boolean, false) = false
      or coalesce((x ->> 'qty')::int, 0) > 0;
  return v || jsonb_build_object('items', keep);
end $$;

create or replace function game.kd_rupa_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb := game.kd_rupa_view_sb(p_pid); keep jsonb;
begin
  if jsonb_typeof(v -> 'sets') <> 'array' then return v; end if;
  select coalesce(jsonb_agg(z order by n), '[]'::jsonb) into keep from jsonb_array_elements(v -> 'sets') with ordinality as t(z, n)
   where coalesce((z ->> 'owned')::int, 0) > 0
      or exists (select 1 from game.kd_items i where i.set_id = z ->> 'id' and i.active
                  and (not coalesce(i.req ? 'uji', false) or game.kd_req_ok(p_pid, i.id)));
  return v || jsonb_build_object('sets', keep);
end $$;

revoke all on function game.kd_set_name_sb(text) from public, anon, authenticated;
revoke all on function game.kd_set_info_sb(text) from public, anon, authenticated;
revoke all on function game.kd_req_ok_sb(uuid, text) from public, anon, authenticated;
revoke all on function game.kd_list_sb(uuid) from public, anon, authenticated;
revoke all on function game.kd_rupa_view_sb(uuid) from public, anon, authenticated;
