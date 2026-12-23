-- =====================================================================
-- 0216 · Kedai Rantau: tampilkan semua rupa.
--   * Set Penyihir Besi dibuka untuk semua pemain (RupaSihirBesiOpen = '1').
--   * Rupa yang dulu disembunyikan karena cerita (Saga 3, Saga 4, Yaptob, Kisah Lapau, pinjaman Pacu) ikut tampil,
--     TETAP TERKUNCI: syarat beli/pakai tidak berubah.
--   * Gerbang config KedaiTampilSemua: '1' tampil semua (bawaan), '0' kembali tersembunyi.
--   Gerbang hanya disetel saat migrasi ini pertama kali jalan, jadi ubahan GM sesudahnya tidak tertimpa. Idempoten.
-- =====================================================================
do $$
begin
  insert into game.config(key, value) values ('KedaiTampilSemua', '1') on conflict (key) do nothing;
  if found then update game.config set value = '1' where key = 'RupaSihirBesiOpen'; end if;
end $$;

do $$
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and p.proname = 'kd_list_semua') then
    alter function game.kd_list(uuid) rename to kd_list_semua;
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and p.proname = 'kd_rupa_view_semua') then
    alter function game.kd_rupa_view(uuid) rename to kd_rupa_view_semua;
  end if;
end $$;

-- config saja (bukan fitur_on): '0' benar-benar menyembunyikan lagi, juga untuk akun penguji
create or replace function game.kd_tampil_semua() returns boolean
language sql stable as $$ select lower(coalesce(game.cfg('KedaiTampilSemua'), '0')) in ('1', 'true', 'on', 'ya') $$;
revoke all on function game.kd_tampil_semua() from public, anon, authenticated;

create or replace function game.kd_list(p_pid uuid) returns jsonb
language plpgsql as $$
declare v jsonb := game.kd_list_semua(p_pid); semua jsonb;
begin
  if jsonb_typeof(v -> 'items') <> 'array' or not game.kd_tampil_semua() then return v; end if;
  select coalesce(jsonb_agg(z.x order by z.sort, z.x ->> 'id'), '[]'::jsonb) into semua from (
    select t.x, coalesce(i.sort, 0) sort
      from jsonb_array_elements(v -> 'items') t(x) left join game.kd_items i on i.id = t.x ->> 'id'
    union all
    select jsonb_build_object('id', i.id, 'rak', i.rak, 'slot', i.slot, 'set', i.set_id, 'name', i.name,
        'rarity', i.rarity, 'price', game.kd_price(i.id), 'info', i.info, 'tokoh', i.tokoh, 'exclusive', i.exclusive,
        'req', i.req - 'kisahName', 'locked', not game.kd_req_ok(p_pid, i.id), 'qty', game.kd_qty(p_pid, i.id)), i.sort
      from game.kd_items i
     where i.active and i.rak = 'rupa' and not coalesce(i.req ? 'uji', false)   -- barang gerbang uji tetap ikut gerbangnya
       and not exists (select 1 from jsonb_array_elements(v -> 'items') t(x) where t.x ->> 'id' = i.id)
  ) z;
  return v || jsonb_build_object('items', semua);
end $$;

-- status set ikut tampil untuk barang yang baru kelihatan
create or replace function game.kd_rupa_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb := game.kd_rupa_view_semua(p_pid); e jsonb; tambah jsonb;
begin
  if jsonb_typeof(v -> 'sets') <> 'array' or not game.kd_tampil_semua() then return v; end if;
  select equipped into e from game.kd_loadout where player_id = p_pid;
  select coalesce(jsonb_agg(jsonb_build_object('id', z.set_id, 'name', game.kd_set_name(z.set_id), 'info', game.kd_set_info(z.set_id),
      'items', z.items, 'owned', z.owned, 'complete', game.kd_sets_complete(coalesce(e, '{}'::jsonb)) ? z.set_id) order by z.set_id), '[]'::jsonb)
    into tambah
    from (select i.set_id, jsonb_agg(i.id order by i.sort) items, count(*) filter (where game.kd_qty(p_pid, i.id) > 0) owned
            from game.kd_items i
           where i.set_id is not null and i.active and not coalesce(i.req ? 'uji', false)
             and not exists (select 1 from jsonb_array_elements(v -> 'sets') t(s) where t.s ->> 'id' = i.set_id)
           group by i.set_id) z;
  return v || jsonb_build_object('sets', (v -> 'sets') || tambah);
end $$;

revoke all on function game.kd_list_semua(uuid) from public, anon, authenticated;
revoke all on function game.kd_rupa_view_semua(uuid) from public, anon, authenticated;
