-- =====================================================================
-- 0115 · S5 mini game "Tombak Laut" (kind = 'spear'), konsep 8.1
--
--   Cincin menyusut ke inti target; pemain mengetuk target tepat saat cincin menyentuh inti.
--   Jadwal target (posisi & waktu inti) DIBUAT SERVER di params.schedule; klien hanya menggambar.
--   Penilaian bilangan bulat (ms dan grid 0..1000), identik dengan klien (web/src/S5Tombak.html, blok
--   S5TombakNilai), diuji JS = SQL.
--   Preset: kraken_muda (langkah 32) · ujian_valkyrie (langkah 45).
--   (Monster laut biasa TIDAK memakai mini game ini: ia memakai alur pertempuran bajak laut, 0114.)
--   Angka preset bisa disetel lewat game.config: S5Tombak_<preset>_<kunci> (mis. S5Tombak_kraken_muda_wg).
--   Konteks: 'quest' (langkah 45), 'encounter' (pencegatan cerita dengan pilihan Lawan, langkah 32), 'trial' (GM).
--   Menang pada 'encounter' merusak kapal dengan formula cadangan 7.4: lolos x 2 poin persen kondisi maks, maks 15,
--   tidak pernah di bawah lantai S5KondisiMin persen.
--   Pembungkus (akhiran _s5t): s5_mg_izin, s5_mg_efek.
-- Aman diulang.
-- =====================================================================

insert into game.config(key, value) values
  ('S5KondisiMin', '5'),         -- lantai kondisi (persen maks) saat kerusakan Lawan
  ('S5RusakPerLolos', '2'),      -- poin persen kondisi per tombak yang meleset (target lolos)
  ('S5RusakMaks', '15')          -- batas kerusakan satu pencegatan (poin persen)
on conflict (key) do nothing;

create or replace function game.mg_spear_bawaan() returns jsonb
language sql immutable as $$
  select '{
    "kraken_muda":    {"kind":"kraken","pos":"slots","slots":[[200,620],[500,620],[800,620]],"n":8,"spears":8,"hits":4,"ring":1200,"wg":240,"wp":90,"rh":120,"gap":2700,"start":1500,"max":30000},
    "ujian_valkyrie": {"kind":"valkyrie","pos":"free","xr":[150,850],"yr":[300,750],"move":[380,620],"n":7,"spears":7,"hits":5,"ring":900,"wg":150,"wp":55,"rh":80,"gap":2600,"start":1500,"max":25000}
  }'::jsonb
$$;

create or replace function game.mg_spear_preset(p_preset text) returns jsonb
language plpgsql stable as $$
declare d jsonb := game.mg_spear_bawaan() -> p_preset; k text;
begin
  if d is null then return null; end if;
  for k in select jsonb_object_keys(d) loop
    if jsonb_typeof(d -> k) = 'number' then
      d := d || jsonb_build_object(k, floor(game.cfg_num('S5Tombak_' || p_preset || '_' || k, (d ->> k)::numeric))::int);
    end if;
  end loop;
  return d;
end $$;

create or replace function game.mg_spear_jepit(v int, a int, b int) returns int
language sql immutable as $$ select greatest(a, least(b, v)) $$;

-- Pembangkit jadwal (8.1). Batasan wajib: gap >= 2 * w_good_maks + 400 ; semua titik berjarak >= r_hit_maks dari tepi grid.
create or replace function game.mg_spear_jadwal(d jsonb) returns jsonb
language plpgsql volatile as $$
declare
  v_out jsonb := '[]'::jsonb; i int; x int; y int; t int; sl jsonb; q jsonb;
  v_n int := (d ->> 'n')::int; v_start int := (d ->> 'start')::int; v_gap int := (d ->> 'gap')::int; v_ring int := (d ->> 'ring')::int;
  v_xmin int; v_xmax int; v_ymin int; v_ymax int; v_wgm int := floor((d ->> 'wg')::numeric * 130 / 100)::int; v_rhm int := floor((d ->> 'rh')::numeric * 130 / 100)::int;
  v_ang double precision; v_d1 int; v_d2 int; ax int; ay int; cx2 int; cy2 int; v_mv0 int; v_mv1 int;
begin
  if v_gap < 2 * v_wgm + 400 then raise exception 'Konfigurasi Tombak Laut tidak sah (gap).'; end if;
  if d ->> 'pos' = 'free' then
    v_xmin := (d -> 'xr' ->> 0)::int; v_xmax := (d -> 'xr' ->> 1)::int; v_ymin := (d -> 'yr' ->> 0)::int; v_ymax := (d -> 'yr' ->> 1)::int;
    if v_xmin - v_rhm < 0 or v_xmax + v_rhm > 1000 or v_ymin - v_rhm < 0 or v_ymax + v_rhm > 1000 then raise exception 'Konfigurasi Tombak Laut tidak sah (margin).'; end if;
  end if;
  for i in 0 .. v_n - 1 loop
    t := v_start + i * v_gap;
    if d ->> 'pos' = 'slots' then
      sl := d -> 'slots' -> (game.rand_int(1, jsonb_array_length(d -> 'slots')) - 1);
      x := (sl ->> 0)::int; y := (sl ->> 1)::int;
      if x - v_rhm < 0 or x + v_rhm > 1000 or y - v_rhm < 0 or y + v_rhm > 1000 then raise exception 'Konfigurasi Tombak Laut tidak sah (margin).'; end if;
    else
      x := game.rand_int(v_xmin, v_xmax); y := game.rand_int(v_ymin, v_ymax);
    end if;
    q := jsonb_build_object('t', t, 'x', x, 'y', y);
    if d ? 'move' then   -- lintasan 3 titik: muncul -> inti -> keluar, interpolasi linear bilangan bulat
      v_mv0 := (d -> 'move' ->> 0)::int; v_mv1 := (d -> 'move' ->> 1)::int;
      v_ang := radians(game.rand_int(0, 359)); v_d1 := v_mv0 + game.rand_int(0, greatest(0, v_mv1 - v_mv0 - 1)); v_d2 := floor(v_d1 * 0.6)::int;
      ax := x - round(cos(v_ang) * v_d1)::int; ay := y - round(sin(v_ang) * v_d1 * 0.6)::int;
      cx2 := x + round(cos(v_ang + 0.5) * v_d2)::int; cy2 := y + round(sin(v_ang + 0.5) * v_d2 * 0.6)::int;
      q := q || jsonb_build_object('path', jsonb_build_array(
        jsonb_build_array(t - v_ring, game.mg_spear_jepit(ax, v_xmin, v_xmax), game.mg_spear_jepit(ay, v_ymin, v_ymax)),
        jsonb_build_array(t, x, y),
        jsonb_build_array(t + 800, game.mg_spear_jepit(cx2, v_xmin, v_xmax), game.mg_spear_jepit(cy2, v_ymin, v_ymax))));
    end if;
    v_out := v_out || jsonb_build_array(q);
  end loop;
  return v_out;
end $$;

create or replace function game.mg_spear_build(p_pid uuid, p_ctx text, p_preset text, p_assist int) returns jsonb
language plpgsql volatile as $$
declare d jsonb := game.mg_spear_preset(p_preset); v_wg int; v_rh int; v_hits int;
begin
  if d is null then raise exception 'Aksi tidak dikenal.'; end if;
  v_wg := (d ->> 'wg')::int; v_rh := (d ->> 'rh')::int; v_hits := (d ->> 'hits')::int;
  -- bantuan otomatis (tidak diumumkan): tingkat 1 x1,15 ; tingkat 2 x1,30 dan kena - 1 (minimal 3)
  if p_assist >= 30 then v_wg := floor(v_wg * 130 / 100)::int; v_rh := floor(v_rh * 130 / 100)::int; v_hits := greatest(3, v_hits - 1);
  elsif p_assist >= 15 then v_wg := floor(v_wg * 115 / 100)::int; v_rh := floor(v_rh * 115 / 100)::int; end if;
  return (d - 'slots' - 'xr' - 'yr' - 'move') || jsonb_build_object(
    'preset', p_preset, 'assist', p_assist, 'wg', v_wg, 'rh', v_rh, 'hits', v_hits,
    'schedule', game.mg_spear_jadwal(d),   -- jadwal memakai d basis: margin dihitung pada tingkat bantuan tertinggi
    'max_ms', (d ->> 'max')::int, 'min_total_ms', 0);
end $$;

-- Posisi target pada waktu t (bilangan bulat); tanpa lintasan = diam
create or replace function game.mg_spear_pos(q jsonb, t int) returns int[]
language plpgsql immutable as $$
declare P jsonb := q -> 'path'; a jsonb; b jsonb; den int; num int;
begin
  if P is null then return array[(q ->> 'x')::int, (q ->> 'y')::int]; end if;
  if t <= (P -> 0 ->> 0)::int then return array[(P -> 0 ->> 1)::int, (P -> 0 ->> 2)::int]; end if;
  if t >= (P -> 2 ->> 0)::int then return array[(P -> 2 ->> 1)::int, (P -> 2 ->> 2)::int]; end if;
  if t < (P -> 1 ->> 0)::int then a := P -> 0; b := P -> 1; else a := P -> 1; b := P -> 2; end if;
  den := (b ->> 0)::int - (a ->> 0)::int; num := t - (a ->> 0)::int;
  return array[(a ->> 1)::int + floor(((b ->> 1)::int - (a ->> 1)::int)::numeric * num / den)::int,
               (a ->> 2)::int + floor(((b ->> 2)::int - (a ->> 2)::int)::numeric * num / den)::int];
end $$;

-- Penilaian baku (aturan 6 dan 7). Semua ketukan divalidasi lebih dulu; lalu dicocokkan berurutan.
create or replace function game.mg_spear_judge(p jsonb, l jsonb, p_elapsed bigint) returns jsonb
language plpgsql stable as $$
declare
  v_taps jsonb; n int; k int; i int; x jsonb; v_t bigint; v_prev bigint := 0; v_max int := (p ->> 'max')::int; v_sp int := (p ->> 'spears')::int;
  v_hits int := (p ->> 'hits')::int; v_wg int := (p ->> 'wg')::int; v_wp int := (p ->> 'wp')::int; v_rh int := (p ->> 'rh')::int;
  S jsonb := p -> 'schedule'; ns int; used boolean[]; kena int := 0; pas int := 0; best int; bd int; dt int; pp int[]; dx int; dy int; tx int; ty int;
begin
  v_taps := case when jsonb_typeof(l) = 'array' then l when jsonb_typeof(l) = 'object' then l -> 'taps' else null end;
  if coalesce(jsonb_typeof(v_taps), '') <> 'array' then raise exception 'Catatan permainan tidak sah.'; end if;
  n := jsonb_array_length(v_taps);
  if n > v_sp then raise exception 'Catatan permainan tidak sah.'; end if;
  for k in 0 .. n - 1 loop
    x := v_taps -> k;
    if jsonb_typeof(x) <> 'object' or coalesce(jsonb_typeof(x -> 't_ms'), '') <> 'number' or coalesce(jsonb_typeof(x -> 'x'), '') <> 'number'
       or coalesce(jsonb_typeof(x -> 'y'), '') <> 'number' then raise exception 'Catatan permainan tidak sah.'; end if;
    if (x ->> 't_ms')::numeric <> floor((x ->> 't_ms')::numeric) or (x ->> 'x')::numeric <> floor((x ->> 'x')::numeric)
       or (x ->> 'y')::numeric <> floor((x ->> 'y')::numeric) then raise exception 'Catatan permainan tidak sah.'; end if;
    v_t := (x ->> 't_ms')::bigint; tx := (x ->> 'x')::int; ty := (x ->> 'y')::int;
    if v_t < 0 or v_t > v_max or v_t < v_prev then raise exception 'Catatan permainan tidak sah.'; end if;
    if k > 0 and v_t - v_prev < 400 then raise exception 'Catatan permainan tidak sah.'; end if;
    if tx < 0 or tx > 1000 or ty < 0 or ty > 1000 then raise exception 'Catatan permainan tidak sah.'; end if;
    v_prev := v_t;
  end loop;
  if n > 0 and v_prev > p_elapsed + 3000 then raise exception 'Catatan permainan tidak sah.'; end if;

  ns := jsonb_array_length(S); used := array_fill(false, array[ns]);
  for k in 0 .. n - 1 loop
    exit when kena >= v_hits;
    v_t := (v_taps -> k ->> 't_ms')::bigint; tx := (v_taps -> k ->> 'x')::int; ty := (v_taps -> k ->> 'y')::int;
    best := -1; bd := 1000000000;
    for i in 0 .. ns - 1 loop
      if used[i + 1] then continue; end if;
      dt := abs(v_t - (S -> i ->> 't')::bigint)::int;
      if dt > v_wg then continue; end if;
      pp := game.mg_spear_pos(S -> i, v_t::int); dx := tx - pp[1]; dy := ty - pp[2];
      if dx::bigint * dx + dy::bigint * dy > v_rh::bigint * v_rh then continue; end if;
      if dt < bd then bd := dt; best := i; end if;
    end loop;
    if best >= 0 then used[best + 1] := true; kena := kena + 1; if bd <= v_wp then pas := pas + 1; end if; end if;
  end loop;
  return jsonb_build_object('won', kena >= v_hits, 'kena', kena, 'pas', pas, 'tombak', n, 'target', ns);
end $$;

-- ---------------------------------------------------------------------
-- Kerusakan kapal setelah Lawan (formula cadangan 7.4)
-- ---------------------------------------------------------------------
create or replace function game.s5_kerusakan(p_pid uuid, p_lolos int) returns int
language plpgsql as $$
declare v_pct int; v_mx numeric; v_min numeric; v_cur numeric; v_kena numeric;
begin
  v_pct := least(greatest(0, game.cfg_num('S5RusakMaks', 15))::int, greatest(0, p_lolos) * greatest(0, game.cfg_num('S5RusakPerLolos', 2))::int);
  if v_pct <= 0 then return 0; end if;
  v_mx := coalesce(nullif(game.voy_num(game.ship_json(p_pid) -> 'EffectiveMaxCondition'), 0), 100);
  select condition into v_cur from game.ships where player_id = p_pid for update;
  if v_cur is null then return 0; end if;
  v_min := round(v_mx * greatest(0, game.cfg_num('S5KondisiMin', 5)) / 100);
  v_kena := least(round(v_mx * v_pct / 100), greatest(0, v_cur - v_min));
  if v_kena > 0 then update game.ships set condition = condition - v_kena where player_id = p_pid; end if;
  return v_kena::int;
end $$;

-- ---------------------------------------------------------------------
-- Izin & efek (pembungkus)
-- ---------------------------------------------------------------------
do $$
begin
  drop function if exists game.s5_mg_izin_s5t(uuid, text, text, text, int);
  alter function game.s5_mg_izin(uuid, text, text, text, int) rename to s5_mg_izin_s5t;
  drop function if exists game.s5_mg_efek_s5t(uuid, game.mg_session, boolean);
  alter function game.s5_mg_efek(uuid, game.mg_session, boolean) rename to s5_mg_efek_s5t;
end $$;
revoke all on function game.s5_mg_izin_s5t(uuid, text, text, text, int) from public, anon, authenticated;
revoke all on function game.s5_mg_efek_s5t(uuid, game.mg_session, boolean) from public, anon, authenticated;

create or replace function game.s5_mg_izin(p_pid uuid, p_kind text, p_ctx text, p_preset text, p_step int) returns text
language plpgsql stable as $$
declare v int; d jsonb; c jsonb; l game.player_location;
begin
  if p_kind = 'spear' then
    if p_ctx = 'trial' then
      if game.is_gm(p_pid) then return null; end if;
      return 'Belum ada yang menunggu di sini, Kapten.';
    end if;
    if not game.s5_eligible(p_pid) then return 'Belum ada yang menunggu di sini, Kapten.'; end if;
    if p_ctx = 'encounter' then
      c := game.s5_sdata(p_pid) -> 'cegat';
      select * into l from game.player_location where player_id = p_pid;
      if jsonb_typeof(c) <> 'object' or not game.s5_di_seberang(p_pid) or coalesce(l.destination_city_id, '') <> c ->> 'dest'
         or c ->> 'lawan' is distinct from p_preset or p_step is distinct from (c ->> 'n')::int then
        return 'Laut sudah tenang, Kapten.';
      end if;
      if game.now_ms() < (c ->> 'at')::bigint then return 'Belum ada apa-apa di cakrawala, Kapten.'; end if;
      return null;
    end if;
    if p_ctx = 'quest' then
      if game.in_transit(p_pid) then return 'Merapat dulu di pelabuhan, Kapten.'; end if;
      v := game.s5_step(p_pid); d := game.s5_steps() -> v;
      if d is null or p_step is distinct from (d ->> 'n')::int or d ->> 'mg' is distinct from p_preset or d ->> 'mgk' is distinct from 'spear' then
        return 'Ceritanya sudah bergeser, Kapten. Dengarkan lagi.';
      end if;
      if d ? 'c' and game.current_city(p_pid) is distinct from (d ->> 'c') then return 'Tidak ada yang menunggu di sini, Kapten.'; end if;
      if d ->> 't' = 'malam' and not game.s5_malam() then return 'Datanglah lagi saat lampu dinyalakan, Kapten.'; end if;
      return null;
    end if;
    return 'Belum ada yang menunggu di sini, Kapten.';
  end if;
  return game.s5_mg_izin_s5t(p_pid, p_kind, p_ctx, p_preset, p_step);
end $$;

create or replace function game.s5_mg_efek(p_pid uuid, p_s game.mg_session, p_won boolean) returns jsonb
language plpgsql as $$
declare c jsonb; g jsonb; v_rusak int := 0; v_lolos int;
begin
  if p_s.kind = 'spear' then
    if not p_won then return jsonb_build_object('ulang', true); end if;
    if p_s.context = 'quest' and p_s.step_ref is not null then
      update game.player_quests set data = data || jsonb_build_object('mg' || p_s.step_ref, p_s.id::text), updated_at = now()
       where player_id = p_pid and quest_id = 's5';
      return jsonb_build_object('langkah', p_s.step_ref, 'siap', true);
    end if;
    if p_s.context = 'encounter' then
      c := game.s5_sdata(p_pid) -> 'cegat';
      perform game.s5_sdata_set(p_pid, null, array['cegat']);
      v_lolos := coalesce((p_s.params ->> 'n')::int, 0) - coalesce((p_s.result ->> 'kena')::int, 0);
      v_rusak := game.s5_kerusakan(p_pid, v_lolos);
      if jsonb_typeof(c) = 'object' and game.s5_step(p_pid) + 1 = (c ->> 'n')::int then
        g := game.s5_tuntas(p_pid, (c ->> 'n')::int, jsonb_build_object('mg' || (c ->> 'n'), p_s.id::text));
      end if;
      return jsonb_build_object('lolos', true, 'menang', true, 'rusak', v_rusak, 'langkah', g);
    end if;
    return '{}'::jsonb;
  end if;
  return game.s5_mg_efek_s5t(p_pid, p_s, p_won);
end $$;
