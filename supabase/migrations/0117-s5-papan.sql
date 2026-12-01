-- =====================================================================
-- 0117  Saga 5 Fase C.3: Papan Tugas (antaran + bounty)  (konsep 7 dan 7.2)
--   Papan ada di Balai Penguasa Jotunjumbo (s5_p2), terbuka penuh setelah langkah 35.
--   Antaran: butuh palka lapang (muatan = s5_muat), upah dibayar penerima, bisa dibatalkan.
--   Bounty: hanya kemenangan Lawan (alur pertempuran) atas monster di luar quest; progres
--           bertambah sekali per pencegatan (pencegatan dihabiskan saat menang).
--   Batas harian per hari game: S5AntaranHarian, S5BountyHarian (tugas selesai).
--   Aksi lewat api_s5: papan_ambil, papan_antar, papan_batal, papan_setor.
--   Angka bertanda (provisional): upah di tabel game.s5_tugas, bisa disetel.
-- Aman diulang.
-- =====================================================================

insert into game.config(key, value) values ('S5AntaranHarian', '4'), ('S5BountyHarian', '3')
on conflict (key) do nothing;

insert into game.item_catalog(item_id, name, type, effects, value, price, source, sort) values
  ('s5_muatan', 'Muatan Tugas', 'quest', '{"cargoSize": 1, "desc": "Muatan antaran dari Balai Penguasa. Upahnya dibayar yang menerima."}', 0, null, 'quest', 191)
on conflict (item_id) do nothing;

create table if not exists game.s5_tugas (
  id       text primary key,
  jenis    text not null check (jenis in ('antaran', 'bounty')),
  tujuan   text,              -- antaran: id kota tujuan
  monster  text,              -- bounty: id monster
  n        int not null default 1,
  upah     bigint not null,
  sort     int not null default 0
);
alter table game.s5_tugas enable row level security;
revoke all on game.s5_tugas from public, anon, authenticated;

insert into game.s5_tugas(id, jenis, tujuan, monster, n, upah, sort) values
  ('ant_p1', 'antaran', 's5_p1', null, 1,  90000, 10),
  ('ant_p3', 'antaran', 's5_p3', null, 1, 150000, 20),
  ('ant_p4', 'antaran', 's5_p4', null, 1, 200000, 30),
  ('bnt_serpent',  'bounty', null, 'mn_serpent',  3,  60000, 110),
  ('bnt_megalodon','bounty', null, 'mn_megalodon',3, 110000, 120),
  ('bnt_kraken',   'bounty', null, 'mn_kraken',   2, 180000, 130),
  ('bnt_scylla',   'bounty', null, 'mn_scylla',   2, 260000, 140),
  ('bnt_leviathan','bounty', null, 'mn_leviathan',1, 300000, 150)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- Keadaan papan per pemain (s5_state.data.papan), direset per hari game
-- ---------------------------------------------------------------------
create or replace function game.s5_papan(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare p jsonb := coalesce(game.s5_sdata(p_pid) -> 'papan', '{}'::jsonb);
begin
  if coalesce((p ->> 'hari')::int, -1) <> game.game_day() then
    p := jsonb_build_object('hari', game.game_day(), 'nAnt', 0, 'nBnt', 0, 'ant', p -> 'ant', 'bnt', p -> 'bnt');
  end if;
  return p;
end $$;

create or replace function game.s5_papan_buka(p_pid uuid) returns boolean
language sql stable as $$ select game.s5_step(p_pid) >= 35 and game.s5_dunia(p_pid) = 'seberang' $$;

create or replace function game.s5_papan_simpan(p_pid uuid, p jsonb) returns void
language plpgsql as $$
begin
  perform game.s5_sdata_set(p_pid, jsonb_build_object('papan', p), array[]::text[]);
end $$;

create or replace function game.s5_papan_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare p jsonb := game.s5_papan(p_pid); v_buka text[] := game.s5_buka(p_pid);
begin
  return jsonb_build_object(
    'hari', p -> 'hari', 'nAnt', coalesce((p ->> 'nAnt')::int, 0), 'nBnt', coalesce((p ->> 'nBnt')::int, 0),
    'maksAnt', game.cfg_num('S5AntaranHarian', 4)::int, 'maksBnt', game.cfg_num('S5BountyHarian', 3)::int,
    'ant', p -> 'ant', 'bnt', p -> 'bnt',
    'muat', game.s5_muat(p_pid), 'free', game.cargo_free(p_pid), 'cap', coalesce(game.effective_cargo(p_pid), 0),
    'antaran', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'tujuan', t.tujuan, 'upah', t.upah) order by t.sort)
                         from game.s5_tugas t where t.jenis = 'antaran' and t.tujuan = any (v_buka)), '[]'::jsonb),
    'bounty', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'monster', t.monster, 'n', t.n, 'upah', t.upah,
                         'nama', (select m.nama from game.s5_monsters m where m.id = t.monster)) order by t.sort)
                        from game.s5_tugas t where t.jenis = 'bounty'), '[]'::jsonb));
end $$;

-- ---------------------------------------------------------------------
-- Wrapper s5_view / s5_act (sufiks _s5p)
-- ---------------------------------------------------------------------
do $$
begin
  drop function if exists game.s5_view_s5p(uuid);
  alter function game.s5_view(uuid) rename to s5_view_s5p;
  drop function if exists game.s5_act_s5p(uuid, jsonb);
  alter function game.s5_act(uuid, jsonb) rename to s5_act_s5p;
  drop function if exists game.api_resolvecombat_s5p(jsonb);
  alter function public.api_resolvecombat(jsonb) rename to api_resolvecombat_s5p;
  alter function public.api_resolvecombat_s5p(jsonb) set schema game;
end $$;
revoke all on function game.s5_view_s5p(uuid), game.s5_act_s5p(uuid, jsonb), game.api_resolvecombat_s5p(jsonb) from public, anon, authenticated;

create or replace function game.s5_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb := game.s5_view_s5p(p_pid);
begin
  if v is null then return null; end if;
  if game.s5_papan_buka(p_pid) then v := v || jsonb_build_object('papan', game.s5_papan_view(p_pid)); end if;
  return v;
exception when others then return v;
end $$;

create or replace function game.s5_act(p_pid uuid, a jsonb) returns jsonb
language plpgsql as $$
declare
  v_act text := lower(coalesce(game.arg(a, 0), 'status')); v_id text := coalesce(game.arg(a, 1), '');
  p jsonb; t game.s5_tugas; v_qty int; v_muat int; v_gold bigint := 0; v_msg text;
begin
  if v_act not in ('papan_ambil', 'papan_antar', 'papan_batal', 'papan_setor') then
    return game.s5_act_s5p(p_pid, a);
  end if;
  if not game.s5_eligible(p_pid) or not game.s5_papan_buka(p_pid) then raise exception 'Papan Tugas belum terbuka bagimu, Kapten.'; end if;
  if game.in_transit(p_pid) then raise exception 'Merapat dulu di pelabuhan, Kapten.'; end if;
  perform 1 from game.s5_state where player_id = p_pid for update;
  p := game.s5_papan(p_pid);

  if v_act = 'papan_ambil' then
    select * into t from game.s5_tugas where id = v_id;
    if not found then raise exception 'Tugas itu tidak ada di papan.'; end if;
    if game.current_city(p_pid) is distinct from 's5_p2' then raise exception 'Papan Tugas ada di Balai Jotunjumbo.'; end if;
    if t.jenis = 'antaran' then
      if p -> 'ant' is not null and jsonb_typeof(p -> 'ant') = 'object' then raise exception 'Kau masih membawa satu antaran, Kapten.'; end if;
      if not (t.tujuan = any (game.s5_buka(p_pid))) then raise exception 'Jalan ke sana belum terbuka bagimu.'; end if;
      if coalesce((p ->> 'nAnt')::int, 0) >= game.cfg_num('S5AntaranHarian', 4) then raise exception 'Antaran hari ini sudah cukup, Kapten. Datanglah di hari berikutnya.'; end if;
      v_muat := game.s5_muat(p_pid);
      if game.cargo_free(p_pid) < v_muat then raise exception 'Palkamu belum cukup lapang, Kapten. Muatan ini butuh % ruang.', v_muat; end if;
      perform game.item_adjust(p_pid, 's5_muatan', v_muat);
      p := p || jsonb_build_object('ant', jsonb_build_object('id', t.id, 'tujuan', t.tujuan, 'upah', t.upah, 'muat', v_muat));
      v_msg := 'Muatan dinaikkan ke lambungmu. Upah dibayar yang menerima.';
    else
      if p -> 'bnt' is not null and jsonb_typeof(p -> 'bnt') = 'object' then raise exception 'Kau masih memegang satu tugas bounty, Kapten.'; end if;
      if coalesce((p ->> 'nBnt')::int, 0) >= game.cfg_num('S5BountyHarian', 3) then raise exception 'Bounty hari ini sudah cukup, Kapten. Datanglah di hari berikutnya.'; end if;
      p := p || jsonb_build_object('bnt', jsonb_build_object('id', t.id, 'monster', t.monster, 'n', t.n, 'prog', 0, 'upah', t.upah));
      v_msg := 'Tugas dicatat. Kalahkan mereka dengan melawan, bukan lari.';
    end if;

  elsif v_act = 'papan_antar' then
    if p -> 'ant' is null or jsonb_typeof(p -> 'ant') <> 'object' then raise exception 'Kau tidak membawa antaran.'; end if;
    if game.current_city(p_pid) is distinct from (p -> 'ant' ->> 'tujuan') then raise exception 'Bukan di sini penerimanya, Kapten.'; end if;
    v_gold := (p -> 'ant' ->> 'upah')::bigint;
    update game.inventory set qty = 0 where player_id = p_pid and item_id = 's5_muatan';
    update game.players set gold = gold + v_gold where player_id = p_pid;
    p := (p - 'ant') || jsonb_build_object('nAnt', coalesce((p ->> 'nAnt')::int, 0) + 1);
    perform game.log(p_pid, 'Papan Tugas: antaran diterima (+' || v_gold || ' gold).');
    v_msg := 'Antaran diterima. Upah dibayarkan.';

  elsif v_act = 'papan_batal' then
    if p -> 'ant' is null or jsonb_typeof(p -> 'ant') <> 'object' then raise exception 'Tidak ada antaran yang dibatalkan.'; end if;
    update game.inventory set qty = 0 where player_id = p_pid and item_id = 's5_muatan';
    p := p - 'ant';
    v_msg := 'Antaran dibatalkan. Muatan dikembalikan ke papan.';

  else  -- papan_setor
    if p -> 'bnt' is null or jsonb_typeof(p -> 'bnt') <> 'object' then raise exception 'Kau tidak memegang tugas bounty.'; end if;
    if game.current_city(p_pid) is distinct from 's5_p2' then raise exception 'Setor di Balai Jotunjumbo.'; end if;
    if coalesce((p -> 'bnt' ->> 'prog')::int, 0) < (p -> 'bnt' ->> 'n')::int then raise exception 'Tugasnya belum selesai, Kapten.'; end if;
    v_gold := (p -> 'bnt' ->> 'upah')::bigint;
    update game.players set gold = gold + v_gold where player_id = p_pid;
    p := (p - 'bnt') || jsonb_build_object('nBnt', coalesce((p ->> 'nBnt')::int, 0) + 1);
    perform game.log(p_pid, 'Papan Tugas: bounty disetor (+' || v_gold || ' gold).');
    v_msg := 'Bounty disetor. Upah dibayarkan.';
  end if;

  perform game.s5_papan_simpan(p_pid, p);
  return jsonb_build_object('s5', game.s5_view(p_pid), 'papan', true, 'gold', v_gold, 'pesan', v_msg,
    'newGold', (select gold from game.players where player_id = p_pid));
end $$;
revoke all on function game.s5_act(uuid, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Bounty: kemenangan atas monster dalam alur pertempuran biasa (bukan cegatan quest)
-- ---------------------------------------------------------------------
create or replace function public.api_resolveCombat(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); enc jsonb; r jsonb; p jsonb; b jsonb;
begin
  select pending_encounter into enc from game.player_location where player_id = v_pid;
  r := game.api_resolvecombat_s5p(a);
  begin
    if jsonb_typeof(enc) = 'object' and coalesce(enc ->> 'monster', '') <> '' and r ->> 'result' = 'won'
       and not coalesce((r ->> 'ongoing')::boolean, false) and game.s5_papan_buka(v_pid) then
      p := game.s5_papan(v_pid);
      b := p -> 'bnt';
      if jsonb_typeof(b) = 'object' and b ->> 'monster' = enc ->> 'monster' and coalesce((b ->> 'prog')::int, 0) < (b ->> 'n')::int then
        b := b || jsonb_build_object('prog', coalesce((b ->> 'prog')::int, 0) + 1);
        perform game.s5_papan_simpan(v_pid, p || jsonb_build_object('bnt', b));
        r := r || jsonb_build_object('bounty', jsonb_build_object('prog', b -> 'prog', 'n', b -> 'n'));
      end if;
    end if;
  exception when others then
    raise warning '[s5 papan] bounty gagal: %', sqlerrm;
  end;
  return r;
end $$;
select game.expose('api_resolvecombat');
