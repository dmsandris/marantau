-- 0263 · Rekap Pelayaran 2026 (29 Des 2026): pembekuan macet. Bagian A membaca regexp berkali-kali per baris (Postgres
-- menyalin ekspresi subquery ke setiap pemakaian), dan rekap_hitung menghitung bagian A dua kali. Untuk kapten dengan
-- puluhan ribu catatan hasilnya melewati batas 8 dtk API: rekap_status dibatalkan dan snapshot berhenti di kapten itu.
-- Hasil hitungan SAMA dengan 0200; hanya cara membacanya yang lebih ringan. Tidak mengubah data. Aman diulang.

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
  ), l as materialized (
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
  ), l as materialized (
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
  ), d as materialized (
    select regexp_match(message, '^Made landfall at (.+?)\. ') m
      from game.player_log where player_id = p_pid and ts < v_cut and message like 'Made landfall at %'
  ), p as (
    select k.name, k.city_id, k.hidden from d join kota k on k.name = d.m[1] where d.m is not null
  )
  select count(*), count(distinct city_id) into v_mendarat, v_unik from p;

  with kota as (
    select distinct on (name) name, city_id, hidden from game.cities order by name, city_id
  ), d as materialized (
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
  -- Format: "Bought|Sold <n> unit(s) of <barang> for <emas> gold." Disaring dengan ~ (tanpa tangkapan, murah), lalu dipotong
  -- dengan split_part/substr: regexp_match per baris terlalu lambat untuk kapten dengan puluhan ribu catatan.
  with t as materialized (
    select split_part(message, ' ', 1) jenis, split_part(message, ' ', 2) u, split_part(message, ' ', -2) e, message
      from game.player_log where player_id = p_pid and ts < v_cut and (message like 'Bought %' or message like 'Sold %')
       and message ~ '^(Bought|Sold) [0-9]+ units? of .+ for [0-9]+ gold\.$'
  ), x as (
    select jenis, u::bigint unit, e::bigint emas from t
  )
  select
    jsonb_build_object('n', count(*) filter (where jenis = 'Bought'), 'unit', coalesce(sum(unit) filter (where jenis = 'Bought'), 0),
                       'emas', coalesce(sum(emas) filter (where jenis = 'Bought'), 0)),
    jsonb_build_object('n', count(*) filter (where jenis = 'Sold'), 'unit', coalesce(sum(unit) filter (where jenis = 'Sold'), 0),
                       'emas', coalesce(sum(emas) filter (where jenis = 'Sold'), 0))
    into v_beli, v_jual from x;

  with t as materialized (
    select split_part(message, ' ', 2) u, split_part(message, ' ', -2) e, strpos(message, ' of ') o, message
      from game.player_log where player_id = p_pid and ts < v_cut and message like 'Sold %'
       and message ~ '^Sold [0-9]+ units? of .+ for [0-9]+ gold\.$'
  ), x as (
    -- barang = teks di antara " of " pertama dan " for <emas> gold." di ujung
    select u::bigint unit, substr(message, o + 4, length(message) - (o + 3) - length(' for ' || e || ' gold.')) barang, e::bigint emas from t
  )
  select coalesce(jsonb_agg(jsonb_build_object('barang', barang, 'unit', unit, 'emas', emas) order by unit desc, barang), '[]'::jsonb)
    into v_barang
    from (select barang, sum(unit) unit, sum(emas) emas from x group by barang order by sum(unit) desc, barang limit 5) b;

  v_dag := jsonb_build_object('beli', v_beli, 'jual', v_jual,
    'selisihKas', (v_jual ->> 'emas')::bigint - (v_beli ->> 'emas')::bigint, 'barangTeratas', v_barang);

  -- ---- perbaikan ----
  with t as materialized (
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

-- Menggantikan versi 0226: bagian A dihitung sekali saja.
create or replace function game.rekap_hitung(p_pid uuid, p_cutoff timestamptz default null) returns jsonb
language sql stable as $$
  with a as materialized (select game.rekap_hitung_a(p_pid, p_cutoff) as j)
  select case when (a.j ->> 'kosong') = 'true' then a.j
              else a.j || game.rekap_hitung_b(p_pid, p_cutoff) || game.rekap_hitung_c(p_pid, p_cutoff)
                || game.rekap_hitung_d(p_pid, p_cutoff) end
    from a $$;
