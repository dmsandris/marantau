-- =====================================================================
-- 0200 · Rekap Pelayaran 2026 · server dasar (PR 1)
--
--   Rekap tahun pelayaran per kapten, dihitung dari game.player_log dan dibekukan pada batas RekapCutoff
--   (bawaan 31 Des 2026 00.00 WIB = akhir 30 Des). Tampil sekali sesudah kartu penutup JD, lalu bisa diputar ulang.
--   PR ini: config, dua tabel, game.rekap_hitung (profil, pelayaran, dagang, perbaikan) dan public.api_rekap.
--   Bagian tempur, duel, pancing, quest, Hall of Fame, dan pembekuan massal menyusul di PR 2.
--
--   Gerbang: RekapOpen = 0 (bawaan). Hanya akun di FiturPenguji yang lolos (game.fitur_on); '1' = buka untuk semua.
--   Tidak menyentuh api_getGameState, api_sell, api_buy, api_repairShip, dan tidak menimpa fungsi JD.
--
--   Batas data (jujur): log beli, jual, dan perbaikan baru ada sejak 29 Sep 2026; pelayaran sejak 26 Agu. Log tidak memuat
--   modal, jadi LABA tidak dihitung; yang ditampilkan adalah selisih kas dagang (hasil jual dikurangi uang beli).
--   Kota rahasia (hidden) dan pulau Asgard (s5_*) tidak pernah disebut namanya di daftar kota (aman dari bocoran saga).
-- =====================================================================

insert into game.config(key, value) values
  ('RekapOpen', '0'),
  ('RekapTahun', '2026'),
  ('RekapCutoff', '2026-12-31 00:00:00+07'),
  ('RekapTungguJd', '1'),                      -- 1: undangan menunggu JD selesai; 0: muncul begitu data beku
  ('RekapSembunyi', ''),                       -- username (koma) yang menyembunyikan nama dari Hall of Fame
  ('RekapKelilingMil', '0'),                   -- panjang satu keliling dunia dalam satuan jarak peta; 0 = halaman keliling disembunyikan
  ('RekapTanggalTutup', '15 Januari 2027'),
  ('RekapLogSejak', '29 September 2026')      -- label "sejak" untuk halaman dagang dan perbaikan
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- Tabel
-- ---------------------------------------------------------------------
create table if not exists game.rekap_snapshot (
  player_id   uuid primary key references game.players(player_id) on update cascade on delete cascade,
  tahun       int not null,
  cutoff      timestamptz not null,
  versi       int not null default 1,
  data        jsonb not null,
  dihitung_at timestamptz not null default now(),
  dilihat_at  timestamptz,          -- Rekap sudah ditawarkan (undangan dijawab atau ditutup)
  lengkap_at  timestamptz           -- halaman terakhir pernah terbuka
);
alter table game.rekap_snapshot enable row level security;

create table if not exists game.rekap_global (
  tahun       int primary key,
  cutoff      timestamptz not null,
  versi       int not null default 1,
  data        jsonb not null,
  dihitung_at timestamptz not null default now()
);
alter table game.rekap_global enable row level security;

-- ---------------------------------------------------------------------
-- Pembantu
-- ---------------------------------------------------------------------
create or replace function game.rekap_cutoff() returns timestamptz
language plpgsql stable as $$
declare v text := nullif(btrim(coalesce(game.cfg('RekapCutoff'), '')), '');
begin
  begin
    return v::timestamptz;
  exception when others then
    return '2026-12-31 00:00:00+07'::timestamptz;
  end;
end $$;

-- ---------------------------------------------------------------------
-- game.rekap_hitung_a(pid, cutoff): bagian A (profil, pelayaran, dagang, perbaikan). game.rekap_hitung di bawah hanya meneruskan;
-- 0202 menggantinya dengan gabungan A + B (tempur, duel, pancing, quest, pacu, aktivitas).
-- hanya baca. Tidak pernah melempar galat karena isi log; baris yang tak dikenal dilewati.
-- Deterministik: hanya bergantung pada baris log dengan ts < cutoff, tidak pada jam sekarang.
-- ---------------------------------------------------------------------
create or replace function game.rekap_hitung_a(p_pid uuid, p_cutoff timestamptz default null) returns jsonb
language plpgsql stable as $$
declare
  v_cut timestamptz := coalesce(p_cutoff, game.rekap_cutoff());
  v_p game.players;
  v_kapal text;
  v_profil jsonb; v_pel jsonb; v_dag jsonb; v_rep jsonb;
  v_berlayar int := 0; v_jarak numeric := 0; v_terjauh jsonb := null; v_sibuk jsonb := null; v_top jsonb := '[]'::jsonb;
  v_mendarat int := 0; v_unik int := 0; v_hari int := 0; v_baris bigint := 0;
  v_beli jsonb; v_jual jsonb; v_barang jsonb;
begin
  select * into v_p from game.players where player_id = p_pid;
  if not found then return jsonb_build_object('versi', 1, 'kosong', true); end if;
  select ship_name into v_kapal from game.ships where player_id = p_pid;

  select count(*), count(distinct (ts at time zone 'Asia/Jakarta')::date) into v_baris, v_hari
    from game.player_log where player_id = p_pid and ts < v_cut;

  v_profil := jsonb_build_object(
    'nama', v_p.character_name, 'kapal', coalesce(v_kapal, ''), 'arketipe', v_p.archetype,
    'mulai', to_char(v_p.created_at at time zone 'Asia/Jakarta', 'YYYY-MM-DD'),
    'hariAktif', v_hari, 'barisLog', v_baris);

  -- ---- pelayaran ----
  with kota as (
    select distinct on (name) name, city_id, map_x, map_y, hidden from game.cities order by name, city_id
  ), l as (
    select ts, regexp_match(message, '^Set sail from (.+) toward (.+)\.$') m
      from game.player_log where player_id = p_pid and ts < v_cut and message like 'Set sail from %'
  ), j as (
    select l.ts, l.m[1] asal, l.m[2] tuju,
           sqrt(power((a.map_x - b.map_x)::double precision, 2) + power((a.map_y - b.map_y)::double precision, 2)) d
      from l left join kota a on a.name = l.m[1] left join kota b on b.name = l.m[2]
     where l.m is not null
  )
  select count(*), coalesce(round(sum(d)::numeric, 1), 0) into v_berlayar, v_jarak from j;

  with kota as (
    select distinct on (name) name, city_id, map_x, map_y from game.cities order by name, city_id
  ), l as (
    select ts, regexp_match(message, '^Set sail from (.+) toward (.+)\.$') m
      from game.player_log where player_id = p_pid and ts < v_cut and message like 'Set sail from %'
  ), j as (
    select l.m[1] asal, l.m[2] tuju,
           sqrt(power((a.map_x - b.map_x)::double precision, 2) + power((a.map_y - b.map_y)::double precision, 2)) d
      from l join kota a on a.name = l.m[1] join kota b on b.name = l.m[2] where l.m is not null
  )
  select jsonb_build_object('dari', asal, 'ke', tuju, 'jarak', round(d::numeric, 1)) into v_terjauh
    from j order by d desc, asal, tuju limit 1;

  select jsonb_build_object('tanggal', tgl, 'n', n) into v_sibuk from (
    select (ts at time zone 'Asia/Jakarta')::date::text tgl, count(*) n
      from game.player_log where player_id = p_pid and ts < v_cut and message like 'Set sail from %'
     group by 1 order by n desc, tgl limit 1) s;

  with kota as (
    select distinct on (name) name, city_id, hidden from game.cities order by name, city_id
  ), d as (
    select regexp_match(message, '^Made landfall at (.+?)\. ') m
      from game.player_log where player_id = p_pid and ts < v_cut and message like 'Made landfall at %'
  ), p as (
    select k.name, k.city_id, k.hidden from d join kota k on k.name = d.m[1] where d.m is not null
  )
  select count(*), count(distinct city_id) into v_mendarat, v_unik from p;

  with kota as (
    select distinct on (name) name, city_id, hidden from game.cities order by name, city_id
  ), d as (
    select regexp_match(message, '^Made landfall at (.+?)\. ') m
      from game.player_log where player_id = p_pid and ts < v_cut and message like 'Made landfall at %'
  ), p as (
    select k.name from d join kota k on k.name = d.m[1]
     where d.m is not null and not k.hidden and k.city_id not like 's5\_%'
  )
  select coalesce(jsonb_agg(jsonb_build_object('kota', name, 'n', n) order by n desc, name), '[]'::jsonb) into v_top
    from (select name, count(*) n from p group by name order by n desc, name limit 5) t;

  v_pel := jsonb_build_object('berlayar', v_berlayar, 'mendarat', v_mendarat, 'kotaUnik', v_unik,
    'jarak', v_jarak, 'terjauh', v_terjauh, 'hariTersibuk', v_sibuk, 'kotaTeratas', v_top);

  -- ---- dagang (sejak log beli/jual ada) ----
  with t as (
    select regexp_match(message, '^(Bought|Sold) ([0-9]+) units? of (.+) for ([0-9]+) gold\.$') m
      from game.player_log where player_id = p_pid and ts < v_cut and (message like 'Bought %' or message like 'Sold %')
  ), x as (
    select m[1] jenis, m[2]::bigint unit, m[3] barang, m[4]::bigint emas from t where m is not null
  )
  select
    jsonb_build_object('n', count(*) filter (where jenis = 'Bought'), 'unit', coalesce(sum(unit) filter (where jenis = 'Bought'), 0),
                       'emas', coalesce(sum(emas) filter (where jenis = 'Bought'), 0)),
    jsonb_build_object('n', count(*) filter (where jenis = 'Sold'), 'unit', coalesce(sum(unit) filter (where jenis = 'Sold'), 0),
                       'emas', coalesce(sum(emas) filter (where jenis = 'Sold'), 0))
    into v_beli, v_jual from x;

  with t as (
    select regexp_match(message, '^(Bought|Sold) ([0-9]+) units? of (.+) for ([0-9]+) gold\.$') m
      from game.player_log where player_id = p_pid and ts < v_cut and message like 'Sold %'
  ), x as (
    select m[2]::bigint unit, m[3] barang, m[4]::bigint emas from t where m is not null and m[1] = 'Sold'
  )
  select coalesce(jsonb_agg(jsonb_build_object('barang', barang, 'unit', unit, 'emas', emas) order by unit desc, barang), '[]'::jsonb)
    into v_barang
    from (select barang, sum(unit) unit, sum(emas) emas from x group by barang order by sum(unit) desc, barang limit 5) b;

  v_dag := jsonb_build_object('beli', v_beli, 'jual', v_jual,
    'selisihKas', (v_jual ->> 'emas')::bigint - (v_beli ->> 'emas')::bigint, 'barangTeratas', v_barang);

  -- ---- perbaikan ----
  with t as (
    select regexp_match(message, '^Repaired the ship at (.+) for ([0-9]+) gold \(Condition restored to ([0-9.]+)\)\.$') m
      from game.player_log where player_id = p_pid and ts < v_cut and message like 'Repaired the ship at %'
  ), x as (
    select m[1] kota, m[2]::bigint emas from t where m is not null
  )
  select jsonb_build_object('n', count(*), 'emas', coalesce(sum(emas), 0),
    'kotaTeratas', coalesce((select jsonb_agg(jsonb_build_object('kota', kota, 'n', n, 'emas', e) order by e desc, kota)
                               from (select kota, count(*) n, sum(emas) e from x group by kota order by sum(emas) desc, kota limit 3) k), '[]'::jsonb))
    into v_rep from x;

  return jsonb_build_object('versi', 1, 'tahun', coalesce(game.cfg_num('RekapTahun', 2026), 2026)::int,
    'cutoff', v_cut, 'profil', v_profil, 'pelayaran', v_pel, 'dagang', v_dag, 'perbaikan', v_rep);
end $$;

create or replace function game.rekap_hitung(p_pid uuid, p_cutoff timestamptz default null) returns jsonb
language sql stable as $$ select game.rekap_hitung_a(p_pid, p_cutoff) $$;

-- Peringkat dan Hall of Fame milik pemain ini dari rekap_global (diisi 0202 saat pembekuan); null bila belum disusun.
create or replace function game.rekap_global_untuk(p_pid uuid) returns jsonb
language sql stable as $$
  select jsonb_build_object('hof', data -> 'hof', 'peringkat', data -> 'peringkat' -> (p_pid::text), 'dihitung', dihitung_at)
    from game.rekap_global
   where tahun = coalesce(game.cfg_num('RekapTahun', 2026), 2026)::int $$;

-- ---------------------------------------------------------------------
-- Status: dipakai klien untuk memutuskan undangan.
-- auto = Rekap terbuka untuk pemain ini, data sudah beku (lewat cutoff), belum pernah ditawarkan, dan JD sudah selesai
--        (game.jd_global.selesai_at, bukan jd_fase() yang kembali 'off' sesudah JdAkhir), atau RekapTungguJd = 0.
-- ---------------------------------------------------------------------
create or replace function game.rekap_status(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare
  v_buka boolean := game.fitur_on(p_pid, 'RekapOpen');
  v_cut timestamptz := game.rekap_cutoff();
  v_beku boolean := now() >= v_cut;
  v_s game.rekap_snapshot;
  v_jd boolean := coalesce((select selesai_at is not null from game.jd_global where id = 1), false);
begin
  select * into v_s from game.rekap_snapshot where player_id = p_pid;
  return jsonb_build_object(
    'buka', v_buka, 'beku', v_beku, 'pratinjau', v_buka and not v_beku,
    'auto', v_buka and v_beku and v_s.dilihat_at is null and (v_jd or coalesce(game.cfg('RekapTungguJd'), '1') = '0'),
    'dilihat', v_s.dilihat_at is not null, 'lengkap', v_s.lengkap_at is not null,
    'cutoff', v_cut, 'tahun', coalesce(game.cfg_num('RekapTahun', 2026), 2026)::int,
    'tutup', coalesce(game.cfg('RekapTanggalTutup'), ''), 'sejak', coalesce(game.cfg('RekapLogSejak'), ''),
    'kelilingMil', coalesce(game.cfg_num('RekapKelilingMil', 0), 0));
end $$;

-- ---------------------------------------------------------------------
-- api_rekap: ['status'] · ['muat'] · ['dilihat'] · ['lengkap']
-- Pemain selalu dari sesi (game.uid), tidak pernah dari parameter.
-- ---------------------------------------------------------------------
create or replace function public.api_rekap(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare
  v_pid uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), 'status'));
  v_cut timestamptz := game.rekap_cutoff(); v_s game.rekap_snapshot; v_data jsonb;
begin
  if v_pid is null then raise exception 'Masuk dulu, Kapten.'; end if;
  if v_act = 'status' then return game.rekap_status(v_pid); end if;
  if not game.fitur_on(v_pid, 'RekapOpen') then raise exception 'Belum ada kabar, Kapten.'; end if;

  if v_act = 'muat' then
    if now() < v_cut then
      -- pratinjau (hanya akun penguji yang sampai di sini lewat gerbang tertutup): data sementara, tidak disimpan
      if lower(coalesce(game.cfg('RekapOpen'), '0')) in ('1', 'true', 'on', 'ya') then raise exception 'Rekap belum siap, Kapten.'; end if;
      return jsonb_build_object('pratinjau', true, 'data', game.rekap_hitung(v_pid, now()), 'dilihat', false);
    end if;
    select * into v_s from game.rekap_snapshot where player_id = v_pid;
    if not found then
      v_data := game.rekap_hitung(v_pid, v_cut);
      insert into game.rekap_snapshot(player_id, tahun, cutoff, versi, data)
        values (v_pid, coalesce(game.cfg_num('RekapTahun', 2026), 2026)::int, v_cut, 1, v_data)
        on conflict (player_id) do nothing;
      select * into v_s from game.rekap_snapshot where player_id = v_pid;
    end if;
    return jsonb_build_object('pratinjau', false, 'data', v_s.data, 'global', game.rekap_global_untuk(v_pid),
      'dilihat', v_s.dilihat_at is not null, 'lengkap', v_s.lengkap_at is not null);
  end if;

  if v_act = 'dilihat' then
    update game.rekap_snapshot set dilihat_at = coalesce(dilihat_at, now()) where player_id = v_pid;
    return jsonb_build_object('ok', true);
  end if;
  if v_act = 'lengkap' then
    update game.rekap_snapshot set lengkap_at = coalesce(lengkap_at, now()), dilihat_at = coalesce(dilihat_at, now()) where player_id = v_pid;
    return jsonb_build_object('ok', true);
  end if;
  raise exception 'Aksi tidak dikenal.';
end $$;
select game.expose('api_rekap');
