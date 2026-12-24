-- =====================================================================
-- 0228 · S6 fondasi: tabung kuno (puzzle tiga cincin), jeda setelah gagal, alat GM
--   Belum ada isi cerita. Semua pemain selain GM: "Aksi tidak dikenal." sampai langkah cerita memberi izin.
--   * s6_tabung : satu baris per kapten per tabung. Kombinasi diacak per kapten di server dan
--                 TIDAK PERNAH dikirim ke klien (kecuali GM meminta miliknya sendiri untuk uji).
--   * s6_jeda   : setiap kali gagal, kode itu terkunci S6JedaMenit (bawaan 10) menit nyata. Dipakai juga
--                 oleh mini game S6 pada fase berikutnya.
--   Gerbang: S6aOpen, S6bOpen (+ FiturPenguji). Endpoint: api_s6. Aman diulang.
-- =====================================================================
insert into game.config(key, value) values ('S6aOpen', '0'), ('S6bOpen', '0'), ('S6JedaMenit', '10')
on conflict (key) do nothing;

create table if not exists game.s6_tabung (
  player_id  uuid not null references game.players(player_id) on update cascade on delete cascade,
  tabung     text not null,
  jawab      int[] not null,
  susun      jsonb not null,
  gagal      int not null default 0,
  terbuka_at timestamptz,
  dibuat_at  timestamptz not null default now(),
  primary key (player_id, tabung)
);
alter table game.s6_tabung enable row level security;
revoke all on game.s6_tabung from public, anon, authenticated;

create table if not exists game.s6_jeda (
  player_id uuid not null references game.players(player_id) on update cascade on delete cascade,
  kode      text not null,
  sampai    timestamptz not null,
  primary key (player_id, kode)
);
alter table game.s6_jeda enable row level security;
revoke all on game.s6_jeda from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 1. Jeda setelah gagal
-- ---------------------------------------------------------------------
create or replace function game.s6_jeda_sisa(p_pid uuid, p_kode text) returns int
language sql stable as $$
  select coalesce((select greatest(0, ceil(extract(epoch from sampai - clock_timestamp())))::int
                   from game.s6_jeda where player_id = p_pid and kode = p_kode), 0)
$$;
create or replace function game.s6_jeda_pasang(p_pid uuid, p_kode text) returns int
language plpgsql as $$
declare v_menit numeric := greatest(0, game.cfg_num('S6JedaMenit', 10));
begin
  insert into game.s6_jeda(player_id, kode, sampai) values (p_pid, p_kode, clock_timestamp() + make_interval(secs => (v_menit * 60)::double precision))
  on conflict (player_id, kode) do update set sampai = excluded.sampai;
  return game.s6_jeda_sisa(p_pid, p_kode);
end $$;

-- ---------------------------------------------------------------------
-- 2. Tabung kuno: 4 tabung, masing-masing 3 cincin berisi 8 lambang yang sama (urutan tiap cincin diacak)
-- ---------------------------------------------------------------------
create or replace function game.s6_tabung_ada(p_kode text) returns boolean
language sql immutable as $$ select coalesce(p_kode in ('timur', 'barat', 'selatan', 'utara'), false) $$;

create or replace function game.s6_tabung_buat(p_pid uuid) returns void
language plpgsql as $$
declare k text; v_s jsonb; v_j int[]; i int;
begin
  foreach k in array array['timur', 'barat', 'selatan', 'utara'] loop
    continue when exists (select 1 from game.s6_tabung where player_id = p_pid and tabung = k);
    v_s := '[]'::jsonb; v_j := '{}';
    for i in 1..3 loop
      v_s := v_s || jsonb_build_array((select jsonb_agg(n order by random()) from generate_series(0, 7) n));
      v_j := v_j || game.rand_int(0, 7);
    end loop;
    -- posisi awal di layar (lambang pertama tiap cincin) tidak boleh kebetulan sudah benar semua
    if (v_s -> 0 ->> 0)::int = v_j[1] and (v_s -> 1 ->> 0)::int = v_j[2] and (v_s -> 2 ->> 0)::int = v_j[3] then
      v_j[1] := (v_j[1] + 1) % 8;
    end if;
    insert into game.s6_tabung(player_id, tabung, jawab, susun) values (p_pid, k, v_j, v_s) on conflict do nothing;
  end loop;
end $$;

-- Izin membuka tabung. Fase cerita akan mendefinisikan ulang (langkah aktif). Sekarang: GM saja.
create or replace function game.s6_tabung_izin(p_pid uuid, p_tabung text) returns boolean
language sql stable as $$ select game.is_gm(p_pid) $$;
-- Akibat tabung terbuka. Fase cerita akan mendefinisikan ulang. Dipanggil sekali per tabung.
create or replace function game.s6_tabung_efek(p_pid uuid, p_tabung text) returns jsonb
language sql as $$ select '{}'::jsonb $$;

create or replace function game.s6_tabung_view(p_pid uuid, p_tabung text) returns jsonb
language sql stable as $$
  select jsonb_build_object('tabung', t.tabung, 'susun', t.susun, 'terbuka', t.terbuka_at is not null,
    'jeda', game.s6_jeda_sisa(p_pid, 'tabung:' || t.tabung))
  from game.s6_tabung t where t.player_id = p_pid and t.tabung = p_tabung
$$;

-- ---------------------------------------------------------------------
-- 3. Alat GM (satu menu di Panel GM). Semua aksi hanya menyentuh akun GM itu sendiri, kecuali gerbang & jeda.
-- ---------------------------------------------------------------------
create or replace function game.s6_gm_status(p_pid uuid) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'gerbang', jsonb_build_object('a', coalesce(game.cfg('S6aOpen'), '0'), 'b', coalesce(game.cfg('S6bOpen'), '0')),
    'penguji', coalesce(game.cfg('FiturPenguji'), ''),
    'jedaMenit', game.cfg_num('S6JedaMenit', 10),
    'tabung', (select coalesce(jsonb_object_agg(tabung, jsonb_build_object('jawab', to_jsonb(jawab), 'gagal', gagal,
        'terbuka', terbuka_at is not null, 'jeda', game.s6_jeda_sisa(p_pid, 'tabung:' || tabung))), '{}'::jsonb)
      from game.s6_tabung where player_id = p_pid))
$$;

create or replace function public.api_s6(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), '')); v_k text := lower(coalesce(game.arg(a, 1), ''));
  v_p jsonb := game.arg_json(a, 2); t game.s6_tabung; v_sisa int; v_n numeric;
begin
  if v_pid is null then raise exception 'Aksi tidak dikenal.'; end if;

  if v_act like 'gm\_%' then
    if not game.is_gm(v_pid) then raise exception 'Aksi tidak dikenal.'; end if;
    perform game.s6_tabung_buat(v_pid);
    if v_act = 'gm_gerbang' then
      if v_k not in ('a', 'b') or coalesce(game.arg(a, 2), '') not in ('0', '1') then raise exception 'Pilih gerbang a atau b, nilai 0 atau 1.'; end if;
      perform game.cfg_set(case v_k when 'a' then 'S6aOpen' else 'S6bOpen' end, game.arg(a, 2));
    elsif v_act = 'gm_jeda_menit' then
      begin v_n := v_k::numeric; exception when others then v_n := null; end;
      if v_n is null or v_n < 0 or v_n > 120 then raise exception 'Jeda harus 0 sampai 120 menit.'; end if;
      perform game.cfg_set('S6JedaMenit', v_n::text);
    elsif v_act = 'gm_jeda_hapus' then
      delete from game.s6_jeda where player_id = v_pid;
    elsif v_act = 'gm_tabung_ulang' then
      delete from game.s6_tabung where player_id = v_pid;
      delete from game.s6_jeda where player_id = v_pid and kode like 'tabung:%';
      perform game.s6_tabung_buat(v_pid);
    elsif v_act <> 'gm_status' then
      raise exception 'Aksi tidak dikenal.';
    end if;
    return jsonb_build_object('ok', true, 'gm', game.s6_gm_status(v_pid));
  end if;

  if v_act not in ('tabung', 'putar') or not game.s6_tabung_ada(v_k) or not game.s6_tabung_izin(v_pid, v_k) then
    raise exception 'Aksi tidak dikenal.';
  end if;
  perform 1 from game.players where player_id = v_pid for update;   -- dua ketukan bersamaan tidak lolos dari jeda
  perform game.s6_tabung_buat(v_pid);
  if v_act = 'tabung' then return game.s6_tabung_view(v_pid, v_k); end if;

  select * into t from game.s6_tabung where player_id = v_pid and tabung = v_k for update;
  if t.terbuka_at is not null then return game.s6_tabung_view(v_pid, v_k) || jsonb_build_object('benar', true, 'ulang', true); end if;
  v_sisa := game.s6_jeda_sisa(v_pid, 'tabung:' || v_k);
  if v_sisa > 0 then return game.s6_tabung_view(v_pid, v_k) || jsonb_build_object('benar', false, 'ditolak', true); end if;
  if coalesce(jsonb_typeof(v_p), '') <> 'array' or jsonb_array_length(v_p) <> 3
     or exists (select 1 from jsonb_array_elements(v_p) e where jsonb_typeof(e) <> 'number' or (e #>> '{}') !~ '^[0-7]$') then
    raise exception 'Susunan lambang tidak sah.';
  end if;

  if (v_p ->> 0)::int = t.jawab[1] and (v_p ->> 1)::int = t.jawab[2] and (v_p ->> 2)::int = t.jawab[3] then
    update game.s6_tabung set terbuka_at = now() where player_id = v_pid and tabung = v_k;
    return game.s6_tabung_view(v_pid, v_k) || jsonb_build_object('benar', true, 'efek', game.s6_tabung_efek(v_pid, v_k));
  end if;
  update game.s6_tabung set gagal = gagal + 1 where player_id = v_pid and tabung = v_k;
  perform game.s6_jeda_pasang(v_pid, 'tabung:' || v_k);
  return game.s6_tabung_view(v_pid, v_k) || jsonb_build_object('benar', false);
end $$;
select game.expose('api_s6');

-- Pagar dunia seberang: izinkan api_s6 (isinya dijaga sendiri)
do $$
begin
  drop function if exists game.s5_rpc_izin_s6(text);
  alter function game.s5_rpc_izin(text) rename to s5_rpc_izin_s6;
end $$;
revoke all on function game.s5_rpc_izin_s6(text) from public, anon, authenticated;
create or replace function game.s5_rpc_izin(p_fn text) returns boolean
language sql immutable as $$ select game.s5_rpc_izin_s6(p_fn) or lower(coalesce(p_fn, '')) = 'api_s6' $$;
revoke all on function game.s6_jeda_sisa(uuid, text), game.s6_jeda_pasang(uuid, text), game.s6_tabung_ada(text), game.s6_tabung_buat(uuid),
  game.s6_tabung_izin(uuid, text), game.s6_tabung_efek(uuid, text), game.s6_tabung_view(uuid, text), game.s6_gm_status(uuid)
  from public, anon, authenticated;
