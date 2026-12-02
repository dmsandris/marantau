-- =====================================================================
-- Tide v97 · Kedai Rantau Lanjutan, Batch 0 (fondasi server)
-- Desain: claude/SPEK-Coding-Kedai-Rantau-Lanjutan.md bagian 3.2.
--   * kd_loadout.opts: pilihan per kapten (nomor lambung Garis Finish, dst.)
--   * kd_req_ok: kunci syarat baru di kd_items.req
--       gol    -> golongan >= n        (1 Jukung, 2 Pinisi, 3 Galiung)
--       ikan   -> Buku Ikan lengkap
--       obor   -> final Turnamen Obor tamat (mahkota langkah >= 30)
--       kasino -> game.tj_kasino_ok  (diisi Batch 5; sementara false)
--       selat  -> game.tj_selat_ok   (diisi Batch 6; sementara false)
--     Kunci lama (kisah, mahkota, yaptob, pasir, mahkota2) tetap lewat fungsi sebelumnya.
--   * req.hint: kalimat syarat yang ditampilkan di kartu terkunci dan di pesan gagal beli.
-- Idempoten (pembungkus memakai guard; aman dijalankan ulang).
-- =====================================================================

alter table game.kd_loadout add column if not exists opts jsonb not null default '{}'::jsonb;

-- Gerbang tanda jasa: tempat penampung supaya urutan batch bebas. Batch 5 dan 6 menimpa dengan isi sungguhan.
do $$
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and p.proname = 'tj_kasino_ok') then
    execute 'create function game.tj_kasino_ok(p_pid uuid) returns boolean language sql stable as $f$ select false $f$';
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and p.proname = 'tj_selat_ok') then
    execute 'create function game.tj_selat_ok(p_pid uuid) returns boolean language sql stable as $f$ select false $f$';
  end if;
end $$;

-- Pesan syarat: hint bila ada; selain itu kalimat Kisah Lapau yang lama.
create or replace function game.kd_req_pesan(p_id text) returns text
language sql stable as $$
  select case when i.req ? 'hint' then i.name || ': ' || (i.req ->> 'hint')
              else i.name || ' hanya untuk kapten yang sudah menamatkan Kisah Lapau "' || coalesce(i.req ->> 'kisahName', i.req ->> 'kisah', '') || '".' end
    from game.kd_items i where i.id = p_id
$$;

-- kd_req_ok: kunci baru, sisanya diteruskan ke fungsi sebelumnya
do $$
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and p.proname = 'kd_req_ok_kf') then
    alter function game.kd_req_ok(uuid, text) rename to kd_req_ok_kf;
    revoke all on function game.kd_req_ok_kf(uuid, text) from public, anon, authenticated;
  end if;
end $$;

create or replace function game.kd_req_ok(p_pid uuid, p_id text) returns boolean
language plpgsql stable as $$
declare r jsonb;
begin
  select i.req into r from game.kd_items i where i.id = p_id;
  if r is null then return game.kd_req_ok_kf(p_pid, p_id); end if;
  if r ? 'gol' then return game.golongan(p_pid) >= coalesce(nullif(r ->> 'gol', 'true')::int, 1); end if;
  if r ? 'ikan' then
    return (select count(distinct b.fish_id) from game.mp_fish_book b where b.player_id = p_pid) >= (select count(*) from game.mp_fish_types);
  end if;
  if r ? 'obor' then return game.mk_step(p_pid) >= 30; end if;
  if r ? 'kasino' then return game.tj_kasino_ok(p_pid); end if;
  if r ? 'selat' then return game.tj_selat_ok(p_pid); end if;
  return game.kd_req_ok_kf(p_pid, p_id);
end $$;

-- api_kedai: pesan gagal beli memakai hint syarat (barang lama tidak berubah). Diteruskan ke fungsi sebelumnya.
do $$
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and p.proname = 'api_kedai_kf') then
    alter function public.api_kedai(jsonb) rename to api_kedai_kf;
    alter function public.api_kedai_kf(jsonb) set schema game;
    revoke all on function game.api_kedai_kf(jsonb) from public, anon, authenticated;
  end if;
end $$;

create or replace function public.api_kedai(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_act text := coalesce(game.arg(a, 0), 'daftar'); v_id text := game.arg(a, 1); v_pid uuid; r jsonb;
begin
  if v_act = 'beli' and v_id is not null then
    select i.req into r from game.kd_items i where i.id = v_id and i.active and not i.exclusive and i.rak = 'rupa';
    if r is not null and r ? 'hint' then
      v_pid := (game.me(true)).player_id;
      if v_pid is not null and not game.kd_req_ok(v_pid, v_id) then raise exception '%', game.kd_req_pesan(v_id); end if;
    end if;
  end if;
  return game.api_kedai_kf(a);
end $$;
select game.expose('api_kedai');
