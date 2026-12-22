-- 0202 · Rekap Pelayaran 2026 · PR 2 · server lengkap
-- Menambah ke rekap_hitung: tempur, duel, pancing, quest (Saga 1 saja), Pacu Selat, aktivitas (jam aktif).
-- Menyusun rekap_global (Hall of Fame + peringkat "#N dari M kapten") dari snapshot yang sudah beku.
-- Menambah api_gmRekap (khusus GM): status dan pembekuan bertahap. Semua idempoten; tidak menimpa snapshot atau global.
-- Hanya membaca data permainan; satu-satunya yang ditulis adalah rekap_snapshot dan rekap_global.
-- Batas yang disengaja: tidak ada laba (log tidak punya harga modal); nama kota rahasia/Asgard tidak disebut;
-- Saga 3, Saga 5, dan JD tidak pernah muncul (hanya empat quest Saga 1 yang disebut, dan hanya bila sudah selesai).

insert into game.config(key, value) values
  ('RekapSaga1', 'gala,toogood,warwerwor,barsati')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- Bagian B: hanya baca. Semua batas waktu memakai p_cutoff (ts < cutoff).
-- ---------------------------------------------------------------------
create or replace function game.rekap_hitung_b(p_pid uuid, p_cutoff timestamptz default null) returns jsonb
language plpgsql stable as $$
declare
  v_cut timestamptz := coalesce(p_cutoff, game.rekap_cutoff());
  v_cut_ms bigint := (extract(epoch from coalesce(p_cutoff, game.rekap_cutoff())) * 1000)::bigint;
  v_saga text[] := string_to_array(replace(coalesce(game.cfg('RekapSaga1'), 'gala,toogood,warwerwor,barsati'), ' ', ''), ',');
  v_tempur jsonb; v_duel jsonb; v_pancing jsonb; v_quest jsonb; v_pacu jsonb; v_akt jsonb;
  v_jarah bigint := 0;
begin
  if not exists (select 1 from game.players where player_id = p_pid) then return '{}'::jsonb; end if;

  -- ---- tempur: hasil akhir dari combat_log (baris 'round' dan 'chain' bukan hasil); jarahan emas dari teks pendaratan ----
  select coalesce(sum((regexp_match(message, 'menjarah ([0-9]+) gold'))[1]::bigint), 0) into v_jarah
    from game.player_log where player_id = p_pid and ts < v_cut and message like '%menjarah %gold%';
  select jsonb_build_object(
      'pertemuan', count(*) filter (where result <> 'round'),
      'menang', count(*) filter (where result = 'won'),
      'tenggelam', count(*) filter (where result = 'sunk'),
      'kabur', count(*) filter (where result = 'fled'),
      'damai', count(*) filter (where result in ('bribed', 'negotiated')),
      'dirampok', count(*) filter (where result = 'robbed'),
      'ronde', count(*) filter (where result = 'round'),
      'jarahan', v_jarah)
    into v_tempur from game.combat_log where player_id = p_pid and ts < v_cut;

  -- ---- duel: hanya duel selesai; taruhan = stake duel (emas) ----
  with d as (
    select kind, stake, case when winner = 'draw' then 'seri'
                             when (winner = 'a' and a_id = p_pid) or (winner = 'b' and b_id = p_pid) then 'menang'
                             else 'kalah' end hasil
      from game.mp_duels
     where status = 'done' and winner is not null and ended is not null and ended < v_cut_ms
       and (a_id = p_pid or b_id = p_pid)
  )
  select jsonb_build_object(
      'n', count(*), 'menang', count(*) filter (where hasil = 'menang'),
      'kalah', count(*) filter (where hasil = 'kalah'), 'seri', count(*) filter (where hasil = 'seri'),
      'emasMenang', coalesce(sum(stake) filter (where hasil = 'menang'), 0),
      'emasKalah', coalesce(sum(stake) filter (where hasil = 'kalah'), 0),
      'taruhanTerbesar', coalesce(max(stake), 0),
      'dadu', jsonb_build_object('n', count(*) filter (where kind = 'dice'), 'menang', count(*) filter (where kind = 'dice' and hasil = 'menang')),
      'lambung', jsonb_build_object('n', count(*) filter (where kind = 'lambung'), 'menang', count(*) filter (where kind = 'lambung' and hasil = 'menang')),
      'kapal', jsonb_build_object('n', count(*) filter (where kind = 'naval'), 'menang', count(*) filter (where kind = 'naval' and hasil = 'menang')))
    into v_duel from d;

  -- ---- pancing: dari buku ikan (jumlah tangkapan tanpa batas waktu per baris; pembekuan dilakukan tepat sesudah cutoff) ----
  with b as (
    select b.*, t.name, t.kind from game.mp_fish_book b join game.mp_fish_types t on t.id = b.fish_id
     where b.player_id = p_pid and b.first_at < v_cut
  )
  select jsonb_build_object(
      'spesies', count(*) filter (where kind = 'fish'),
      'tangkapan', coalesce(sum(n), 0),
      'terberat', (select jsonb_build_object('ikan', name, 'kg', best_kg) from b where kind = 'fish' and best_kg > 0 and best_at < v_cut
                    order by best_kg desc, name limit 1),
      'termahal', (select jsonb_build_object('ikan', name, 'emas', best_gold) from b where best_gold > 0 and best_at < v_cut
                    order by best_gold desc, name limit 1))
    into v_pancing from b;

  -- ---- quest: hanya Saga 1 yang sudah selesai; tidak ada nama quest lain ----
  select jsonb_build_object(
      'saga1', coalesce((select jsonb_agg(quest_id order by array_position(v_saga, quest_id))
                           from game.player_quests where player_id = p_pid and quest_id = any (v_saga) and done_at is not null and done_at < v_cut), '[]'::jsonb),
      'saga1Total', coalesce(array_length(v_saga, 1), 0))
    into v_quest;

  -- ---- Pacu Selat: rekor terbaik per jarak ----
  select coalesce(jsonb_agg(jsonb_build_object('jarakMm', jarak_mm, 'finMs', fin_ms, 'kelas', kelas, 'topMm', top_mm) order by jarak_mm), '[]'::jsonb)
    into v_pacu from game.ps_rekor where player_id = p_pid and at < v_cut;

  -- ---- aktivitas: jam aktif (jumlah jam kalender WIB berbeda yang punya log) dan jam favorit ----
  with h as (select date_trunc('hour', ts at time zone 'Asia/Jakarta') jam from game.player_log where player_id = p_pid and ts < v_cut)
  select jsonb_build_object(
      'jamAktif', (select count(distinct jam) from h),
      'jamFavorit', (select extract(hour from jam)::int from h group by extract(hour from jam) order by count(*) desc, extract(hour from jam) limit 1))
    into v_akt;

  return jsonb_build_object('versi', 2, 'tempur', v_tempur, 'duel', v_duel, 'pancing', v_pancing,
    'quest', v_quest, 'pacu', v_pacu, 'aktivitas', v_akt);
end $$;

-- Gabungan A + B. Menggantikan versi 0200 (yang hanya meneruskan bagian A).
create or replace function game.rekap_hitung(p_pid uuid, p_cutoff timestamptz default null) returns jsonb
language sql stable as $$
  select case when (game.rekap_hitung_a(p_pid, p_cutoff) ->> 'kosong') = 'true' then game.rekap_hitung_a(p_pid, p_cutoff)
              else game.rekap_hitung_a(p_pid, p_cutoff) || game.rekap_hitung_b(p_pid, p_cutoff) end $$;

-- ---------------------------------------------------------------------
-- rekap_global: Hall of Fame + peringkat, disusun dari snapshot beku. Satu kali; tidak menimpa.
-- Layak peringkat: bukan GM, tidak sedang kena sanksi suspend/bekukan/banned (peringatan tidak menghalangi), ada aktivitas.
-- Layak tampil di Hall of Fame: layak peringkat dan namanya tidak ada di RekapSembunyi (username dipisah koma).
-- ---------------------------------------------------------------------
create or replace function game.rekap_susun_global() returns jsonb
language plpgsql as $$
declare
  v_tahun int := coalesce(game.cfg_num('RekapTahun', 2026), 2026)::int;
  v_hide text[] := string_to_array(lower(replace(coalesce(game.cfg('RekapSembunyi'), ''), ' ', '')), ',');
  v_hof jsonb; v_per jsonb; v_n int;
begin
  if exists (select 1 from game.rekap_global where tahun = v_tahun) then
    return jsonb_build_object('ada', true);
  end if;
  create temp table if not exists _rk_v (pid uuid, k text, val numeric, nm text, tampil boolean) on commit drop;
  truncate _rk_v;
  with e as (
    select s.player_id pid, s.data d, coalesce(s.data #>> '{profil,nama}', '') nm,
           lower(coalesce(p.username, '')) = any (v_hide) sembunyi
      from game.rekap_snapshot s join game.players p on p.player_id = s.player_id
     where s.tahun = v_tahun
       and coalesce((s.data ->> 'kosong')::boolean, false) = false
       and coalesce((s.data #>> '{profil,barisLog}')::bigint, 0) > 0
       and not game.is_gm(s.player_id)
       and not exists (select 1 from game.sanksi k where k.player_id = s.player_id and k.jenis <> 'peringatan'
                          and k.dicabut_at is null and k.pulih_at is null and (k.sampai is null or k.sampai > now()))
  )
  insert into _rk_v(pid, k, val, nm, tampil)
  select pid, 'jarak', (d #>> '{pelayaran,jarak}')::numeric, nm, not sembunyi from e where coalesce((d #>> '{pelayaran,jarak}')::numeric, 0) > 0
  union all select pid, 'nolife', (d #>> '{aktivitas,jamAktif}')::numeric, nm, not sembunyi from e where coalesce((d #>> '{aktivitas,jamAktif}')::numeric, 0) > 0
  union all select pid, 'kas', (d #>> '{dagang,selisihKas}')::numeric, nm, not sembunyi from e
     where coalesce((d #>> '{dagang,beli,n}')::int, 0) + coalesce((d #>> '{dagang,jual,n}')::int, 0) > 0
  union all select pid, 'tambat', (d #>> '{perbaikan,n}')::numeric, nm, not sembunyi from e where coalesce((d #>> '{perbaikan,n}')::numeric, 0) > 0
  union all select pid, 'taruhan', (d #>> '{duel,taruhanTerbesar}')::numeric, nm, not sembunyi from e where coalesce((d #>> '{duel,taruhanTerbesar}')::numeric, 0) > 0
  union all select e.pid, 'pacu:' || (x ->> 'jarakMm'), -((x ->> 'finMs')::numeric), nm, false
      from e, jsonb_array_elements(coalesce(d -> 'pacu', '[]'::jsonb)) x;

  select count(distinct pid) into v_n from _rk_v;

  -- Hall of Fame: tiga teratas per kategori; seri diurutkan nama lalu id supaya hasil tetap sama tiap dihitung ulang.
  select coalesce(jsonb_object_agg(k, tops), '{}'::jsonb) into v_hof from (
    select k, jsonb_agg(jsonb_build_object('nama', nm, 'nilai', val, 'no', no) order by no, nm, pid) tops from (
      select k, pid, nm, val, rank() over (partition by k order by val desc) no,
             row_number() over (partition by k order by val desc, nm, pid) urut
        from _rk_v where tampil and k in ('jarak', 'nolife', 'kas', 'tambat', 'taruhan')
    ) t where urut <= 3 group by k
  ) h;

  -- Peringkat per pemain: {kunci: {no, dari}}; dari = jumlah kapten yang punya nilai untuk kunci itu.
  select coalesce(jsonb_object_agg(pid::text, p), '{}'::jsonb) into v_per from (
    select pid, jsonb_object_agg(k, jsonb_build_object('no', no, 'dari', tot)) p from (
      select pid, k, rank() over (partition by k order by val desc) no, count(*) over (partition by k) tot from _rk_v
    ) r group by pid
  ) q;

  insert into game.rekap_global(tahun, cutoff, versi, data, dihitung_at)
  values (v_tahun, game.rekap_cutoff(), 1, jsonb_build_object('versi', 1, 'peserta', v_n, 'hof', v_hof, 'peringkat', v_per), now())
  on conflict (tahun) do nothing;
  return jsonb_build_object('ada', false, 'peserta', v_n);
end $$;

-- ---------------------------------------------------------------------
-- api_gmRekap (khusus GM): status dan pembekuan bertahap.
--   ['status']          -> ringkasan
--   ['bekukan', n]      -> bekukan snapshot maksimal n pemain (0..5, bawaan 3; satu pemain terberat sekitar 2 dtk, batas waktu API 8 dtk); bila semua sudah beku, susun rekap_global
-- Hanya sesudah cutoff. Tidak pernah menimpa snapshot atau rekap_global yang sudah ada.
-- ---------------------------------------------------------------------
create or replace function public.api_gmrekap(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare
  v_id uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), 'status'));
  v_tahun int := coalesce(game.cfg_num('RekapTahun', 2026), 2026)::int;
  v_cut timestamptz := game.rekap_cutoff();
  v_n int; v_dibuat int := 0; v_sisa int; v_pemain int; v_snap int; v_ada boolean; v_g jsonb;
  r record;
begin
  if not game.is_gm(v_id) then raise exception 'Perintah ini khusus GM.'; end if;
  if v_act = 'bekukan' then
    if now() < v_cut then raise exception 'Belum lewat cutoff (%).', to_char(v_cut at time zone 'Asia/Jakarta', 'DD Mon YYYY HH24:MI "WIB"'); end if;
    v_n := least(greatest(coalesce(nullif(game.arg(a, 1), '')::int, 3), 0), 5);
    for r in select p.player_id from game.players p
              where not exists (select 1 from game.rekap_snapshot s where s.player_id = p.player_id and s.tahun = v_tahun)
              order by p.created_at, p.player_id limit v_n loop
      insert into game.rekap_snapshot(player_id, tahun, cutoff, versi, data, dihitung_at)
      values (r.player_id, v_tahun, v_cut, 2, game.rekap_hitung(r.player_id, v_cut), now())
      on conflict (player_id) do nothing;
      v_dibuat := v_dibuat + 1;
    end loop;
  elsif v_act <> 'status' then
    raise exception 'Aksi tidak dikenal.';
  end if;

  select count(*) into v_pemain from game.players;
  select count(*) into v_snap from game.rekap_snapshot where tahun = v_tahun;
  v_sisa := (select count(*) from game.players p where not exists (select 1 from game.rekap_snapshot s where s.player_id = p.player_id and s.tahun = v_tahun));
  if v_act = 'bekukan' and v_sisa = 0 then v_g := game.rekap_susun_global(); end if;
  v_ada := exists (select 1 from game.rekap_global where tahun = v_tahun);
  return jsonb_build_object('lewat', now() >= v_cut, 'pemain', v_pemain, 'beku', v_snap, 'sisa', v_sisa, 'dibuat', v_dibuat,
    'global', v_ada, 'peserta', (select data ->> 'peserta' from game.rekap_global where tahun = v_tahun));
end $$;
select game.expose('api_gmrekap');

-- Panel Ops (hanya baca): bila role-nya ada
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'mt_ops_ro') then
    grant select on game.rekap_snapshot, game.rekap_global to mt_ops_ro;
    grant execute on function game.rekap_hitung(uuid, timestamptz) to mt_ops_ro;
  end if;
end $$;
