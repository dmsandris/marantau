-- =====================================================================
-- 0119 · Side quest veteran: penilaian server (mg_session)
--
--   Jenis baru (nama 2-12 huruf kecil, syarat api_mg_start): sabun, kontra, wawancara, bukti, lorong.
--   Preset = 'sv' || quest || 's' || langkah (mis. sv1s2). Log pemain dinilai ulang di server;
--   hasil menang menulis data 'mg<langkah>' ke player_quests, yang diminta sv_act (0118).
--   Selinap Lorong: model giliran diputar ulang di SQL (identik dengan LORONG di SvGames.html; diuji JS = SQL).
--   api_mg_start / api_mg_finish disalin dari 0105 dengan satu perubahan: gerbang juga terbuka untuk
--     pemain yang punya side quest veteran aktif (game.sv_aktif), tanpa membuka S5 untuknya.
-- Aman diulang.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Data babak Selinap Lorong (sama dengan LV di SvGames.html)
-- ---------------------------------------------------------------------
create or replace function game.sv_lor_lv(p_lv int) returns jsonb
language sql immutable as $$ select '[{"who":"zafachmie","map":["#########","#S.c....#","####....E","#########"],"pat":[[[7,2],[6,2],[5,2]]]},{"who":"marlya","map":["#########","#S..#...#","#.#.g.#.#","#.#.###.#","#.....#E#","#########"],"pat":[[[5,2],[5,1],[6,1]]]},{"who":"andry","map":["#########","#S......#","#######.#","#E......#","#########"],"pat":[[[2,1],[3,1],[4,1],[5,1]],[[6,3],[5,3],[4,3],[3,3]]]},{"who":"semua","map":["############","#S.c...#####","#####.g....#","#######....#","##########E#"],"pat":[[[7,3],[8,3],[9,3]],[[10,2],[9,2],[8,2]]]}]'::jsonb -> p_lv $$;

create or replace function game.sv_lor_ch(p_map jsonb, p_x int, p_y int) returns text
language sql immutable as $$
  select case when p_y < 0 or p_y >= jsonb_array_length(p_map) then '#'
              when p_x < 0 or p_x >= length(p_map ->> p_y) then '#'
              else substr(p_map ->> p_y, p_x + 1, 1) end
$$;
create or replace function game.sv_lor_crate(p_cx int[], p_cy int[], p_x int, p_y int) returns int
language sql immutable as $$
  select coalesce((select i from generate_subscripts(p_cx, 1) i where p_cx[i] = p_x and p_cy[i] = p_y limit 1), 0)
$$;

-- Putar ulang satu babak: 'menang' | 'mati' | 'belum'. Aksi tidak sah -> exception.
create or replace function game.sv_lor_main(p_lv int, p_acts jsonb) returns text
language plpgsql immutable as $$
declare
  L jsonb := game.sv_lor_lv(p_lv); mp jsonb := L -> 'map'; pat jsonb := L -> 'pat'; who text := L ->> 'who';
  v_push boolean := who in ('zafachmie', 'semua'); v_gap boolean := who in ('marlya', 'semua'); v_wh boolean := who in ('andry', 'semua');
  np int := jsonb_array_length(pat);
  x int; y int; cx int[] := '{}'; cy int[] := '{}';
  pidx int[] := '{}'; pd int[] := '{}'; pfx int[] := '{}'; pfy int[] := '{}';
  dist int := 0; whi int := case when v_wh then 1 else 0 end; dead boolean := false; win boolean := false;
  a text; n int; dx int; dy int; nx int; ny int; c text; k int; bx int; byy int; cb text; j int; m int; t int;
  a1 jsonb; b1 jsonb; px int; py int; sx int; sy int; xx int; yy int;
begin
  if p_lv is null or L is null then raise exception 'Catatan permainan tidak sah.'; end if;
  if jsonb_typeof(p_acts) <> 'array' or jsonb_array_length(p_acts) > 400 then raise exception 'Catatan permainan tidak sah.'; end if;
  for yy in 0 .. jsonb_array_length(mp) - 1 loop
    for xx in 0 .. length(mp ->> yy) - 1 loop
      c := substr(mp ->> yy, xx + 1, 1);
      if c = 'c' then cx := cx || xx; cy := cy || yy; end if;
      if c = 'S' then x := xx; y := yy; end if;
    end loop;
  end loop;
  for j in 1 .. np loop pidx := pidx || 0; pd := pd || 1; pfx := pfx || 1; pfy := pfy || 0; end loop;

  for n in 0 .. jsonb_array_length(p_acts) - 1 loop
    if dead or win then raise exception 'Catatan permainan tidak sah.'; end if;
    a := p_acts ->> n;
    if a = 'S' then
      if not v_wh or whi <= 0 then raise exception 'Catatan permainan tidak sah.'; end if;
      whi := whi - 1; dist := 2;
    elsif a is distinct from 'W' then
      if a is null or a not in ('U', 'D', 'L', 'R') then raise exception 'Catatan permainan tidak sah.'; end if;
      dx := case a when 'L' then -1 when 'R' then 1 else 0 end; dy := case a when 'U' then -1 when 'D' then 1 else 0 end;
      nx := x + dx; ny := y + dy; c := game.sv_lor_ch(mp, nx, ny);
      if c = '#' or (c = 'g' and not v_gap) then raise exception 'Catatan permainan tidak sah.'; end if;
      k := game.sv_lor_crate(cx, cy, nx, ny);
      if k > 0 then
        if not v_push then raise exception 'Catatan permainan tidak sah.'; end if;
        bx := nx + dx; byy := ny + dy; cb := game.sv_lor_ch(mp, bx, byy);
        if cb in ('#', 'g', 'E') or game.sv_lor_crate(cx, cy, bx, byy) > 0 then raise exception 'Catatan permainan tidak sah.'; end if;
        cx[k] := bx; cy[k] := byy;
      end if;
      x := nx; y := ny;
    end if;
    if dist > 0 then
      dist := dist - 1;
    else
      for j in 1 .. np loop
        m := jsonb_array_length(pat -> (j - 1));
        t := pidx[j] + pd[j];
        if t < 0 or t >= m then pd[j] := -pd[j]; t := pidx[j] + pd[j]; end if;
        a1 := pat -> (j - 1) -> pidx[j]; b1 := pat -> (j - 1) -> t;
        pfx[j] := sign((b1 ->> 0)::int - (a1 ->> 0)::int)::int; pfy[j] := sign((b1 ->> 1)::int - (a1 ->> 1)::int)::int;
        pidx[j] := t;
      end loop;
      for j in 1 .. np loop
        px := (pat -> (j - 1) -> pidx[j] ->> 0)::int; py := (pat -> (j - 1) -> pidx[j] ->> 1)::int;
        if px = x and py = y then dead := true; end if;
        for t in 1 .. 2 loop
          sx := px + pfx[j] * t; sy := py + pfy[j] * t;
          exit when game.sv_lor_ch(mp, sx, sy) = '#' or game.sv_lor_crate(cx, cy, sx, sy) > 0;
          if sx = x and sy = y then dead := true; end if;
        end loop;
      end loop;
    end if;
    if not dead and game.sv_lor_ch(mp, x, y) = 'E' then win := true; end if;
  end loop;
  return case when win then 'menang' when dead then 'mati' else 'belum' end;
end $$;

-- ---------------------------------------------------------------------
-- Pembangun & penilai tiap jenis
-- ---------------------------------------------------------------------
create or replace function game.sv_ints(p_v jsonb, p_max int, p_lo int, p_hi int) returns int[]
language plpgsql immutable as $$
declare r int[] := '{}'; e jsonb;
begin
  if jsonb_typeof(p_v) <> 'array' or jsonb_array_length(p_v) > p_max then raise exception 'Catatan permainan tidak sah.'; end if;
  for e in select * from jsonb_array_elements(p_v) loop
    if jsonb_typeof(e) <> 'number' or (e #>> '{}')::numeric <> floor((e #>> '{}')::numeric) or (e #>> '{}')::numeric < p_lo or (e #>> '{}')::numeric > p_hi then
      raise exception 'Catatan permainan tidak sah.';
    end if;
    r := r || (e #>> '{}')::int;
  end loop;
  return r;
end $$;

-- Uji Sabun: tiga racikan, takaran tepat = (kunci + ok) mod 3. Log {k:[pilihan...]} diputar ulang.
create or replace function game.mg_sabun_build(p_pid uuid, p_ctx text, p_preset text, p_assist int) returns jsonb
language sql volatile as $$
  select jsonb_build_object('max_ms', 900000, 'min_total_ms', 4000, 'ok', jsonb_build_array(1, 0, 2),
    'kunci', jsonb_build_array(game.rand_int(0, 2), game.rand_int(0, 2), game.rand_int(0, 2)), 'assist', p_assist)
$$;
create or replace function game.mg_sabun_judge(p_params jsonb, p_log jsonb, p_elapsed bigint) returns jsonb
language plpgsql stable as $$
declare k int[]; i int := 0; e int; kunci jsonb := p_params -> 'kunci'; ok jsonb := p_params -> 'ok'; n int := 0;
begin
  if jsonb_typeof(p_log) <> 'object' then raise exception 'Catatan permainan tidak sah.'; end if;
  k := game.sv_ints(p_log -> 'k', 200, 0, 2);
  foreach e in array k loop
    if i >= 3 then raise exception 'Catatan permainan tidak sah.'; end if;
    if e = ((kunci ->> i)::int + (ok ->> i)::int) % 3 then i := i + 1; else i := 0; end if;
    n := n + 1;
  end loop;
  return jsonb_build_object('won', i = 3, 'n', n);
end $$;

-- Tunjuk Kontradiksi: tiga baris, satu dari tiap pasangan (0,1,2) pada delapan baris. Log {pil:[...]}.
create or replace function game.mg_kontra_build(p_pid uuid, p_ctx text, p_preset text, p_assist int) returns jsonb
language sql volatile as $$ select jsonb_build_object('max_ms', 900000, 'min_total_ms', 3000, 'assist', p_assist) $$;
create or replace function game.mg_kontra_judge(p_params jsonb, p_log jsonb, p_elapsed bigint) returns jsonb
language plpgsql stable as $$
declare pil int[]; pr int[] := array[0, 1, 2, -1, 0, 1, 2, -1]; e int; got int[] := '{}';
begin
  if jsonb_typeof(p_log) <> 'object' then raise exception 'Catatan permainan tidak sah.'; end if;
  pil := game.sv_ints(p_log -> 'pil', 3, 0, 7);
  if coalesce(array_length(pil, 1), 0) <> 3 or (select count(distinct v) from unnest(pil) v) <> 3 then return jsonb_build_object('won', false); end if;
  foreach e in array pil loop got := got || pr[e + 1]; end loop;
  return jsonb_build_object('won', not (-1 = any (got)) and (select count(distinct v) from unnest(got) v) = 3);
end $$;

-- Wawancara: pertanyaan benar {0,1,3}; tiap pertanyaan salah mengunci 30 dtk. Log {q:[...]}.
create or replace function game.mg_wawancara_build(p_pid uuid, p_ctx text, p_preset text, p_assist int) returns jsonb
language sql volatile as $$ select jsonb_build_object('max_ms', 900000, 'min_total_ms', 4000, 'assist', p_assist) $$;
create or replace function game.mg_wawancara_judge(p_params jsonb, p_log jsonb, p_elapsed bigint) returns jsonb
language plpgsql stable as $$
declare q int[]; salah int := 0; benar int := 0; e int;
begin
  if jsonb_typeof(p_log) <> 'object' then raise exception 'Catatan permainan tidak sah.'; end if;
  q := game.sv_ints(p_log -> 'q', 5, 0, 4);
  if (select count(distinct v) from unnest(q) v) <> coalesce(array_length(q, 1), 0) then raise exception 'Catatan permainan tidak sah.'; end if;
  foreach e in array q loop if e in (0, 1, 3) then benar := benar + 1; else salah := salah + 1; end if; end loop;
  return jsonb_build_object('won', benar = 3 and p_elapsed >= salah * 30000 - 3000, 'salah', salah);
end $$;

-- Papan Bukti: dugaan benar = 2; tiap dugaan salah menjeda 20 dtk. Log {h:[...]}.
create or replace function game.mg_bukti_build(p_pid uuid, p_ctx text, p_preset text, p_assist int) returns jsonb
language sql volatile as $$ select jsonb_build_object('max_ms', 900000, 'min_total_ms', 3000, 'assist', p_assist) $$;
create or replace function game.mg_bukti_judge(p_params jsonb, p_log jsonb, p_elapsed bigint) returns jsonb
language plpgsql stable as $$
declare h int[]; n int;
begin
  if jsonb_typeof(p_log) <> 'object' then raise exception 'Catatan permainan tidak sah.'; end if;
  h := game.sv_ints(p_log -> 'h', 3, 0, 2); n := coalesce(array_length(h, 1), 0);
  if n = 0 or (select count(distinct v) from unnest(h) v) <> n then raise exception 'Catatan permainan tidak sah.'; end if;
  return jsonb_build_object('won', h[n] = 2 and p_elapsed >= (n - 1) * 20000 - 3000, 'salah', n - 1);
end $$;

-- Selinap Lorong: params.babak = indeks babak; log {a:[[aksi...], ...]} satu daftar per babak (percobaan terakhir).
create or replace function game.mg_lorong_build(p_pid uuid, p_ctx text, p_preset text, p_assist int) returns jsonb
language plpgsql volatile as $$
declare v_babak jsonb := case when right(p_preset, 2) = 's2' then '[0,1,2]'::jsonb else '[3]'::jsonb end;
begin
  return jsonb_build_object('max_ms', 1800000, 'min_total_ms', 3000 * jsonb_array_length(v_babak), 'babak', v_babak, 'assist', p_assist);
end $$;
create or replace function game.mg_lorong_judge(p_params jsonb, p_log jsonb, p_elapsed bigint) returns jsonb
language plpgsql stable as $$
declare b jsonb := p_params -> 'babak'; i int; r text;
begin
  if jsonb_typeof(p_log) <> 'object' or jsonb_typeof(p_log -> 'a') <> 'array' or jsonb_array_length(p_log -> 'a') <> jsonb_array_length(b) then
    raise exception 'Catatan permainan tidak sah.';
  end if;
  for i in 0 .. jsonb_array_length(b) - 1 loop
    r := game.sv_lor_main((b ->> i)::int, p_log -> 'a' -> i);
    if r <> 'menang' then return jsonb_build_object('won', false, 'babak', i); end if;
  end loop;
  return jsonb_build_object('won', true);
end $$;

-- ---------------------------------------------------------------------
-- Izin & efek (pembungkus rantai s5_mg_*)
-- ---------------------------------------------------------------------
do $$
begin
  drop function if exists game.s5_mg_izin_sv(uuid, text, text, text, int);
  alter function game.s5_mg_izin(uuid, text, text, text, int) rename to s5_mg_izin_sv;
  drop function if exists game.s5_mg_efek_sv(uuid, game.mg_session, boolean);
  alter function game.s5_mg_efek(uuid, game.mg_session, boolean) rename to s5_mg_efek_sv;
end $$;
revoke all on function game.s5_mg_izin_sv(uuid, text, text, text, int) from public, anon, authenticated;
revoke all on function game.s5_mg_efek_sv(uuid, game.mg_session, boolean) from public, anon, authenticated;

create or replace function game.s5_mg_izin(p_pid uuid, p_kind text, p_ctx text, p_preset text, p_step int) returns text
language plpgsql stable as $$
declare q int; v int; d jsonb;
begin
  if p_kind in ('sabun', 'kontra', 'wawancara', 'bukti', 'lorong') then
    if p_ctx = 'trial' and game.is_gm(p_pid) then return null; end if;
    q := game.sv_aktif(p_pid);
    if p_ctx <> 'quest' or q is null then return 'Belum ada yang menunggu di sini, Kapten.'; end if;
    if game.in_transit(p_pid) then return 'Merapat dulu di pelabuhan, Kapten.'; end if;
    v := game.sv_step(p_pid, q); d := game.sv_steps(q) -> v;
    if d is null or p_step is distinct from (d ->> 'n')::int or game.sv_mgkind(d ->> 'g') is distinct from p_kind
       or p_preset <> 'sv' || q || 's' || (d ->> 'n') then
      return 'Ceritanya sudah bergeser, Kapten.';
    end if;
    if game.current_city(p_pid) is distinct from (d ->> 'c') then return 'Tidak ada yang perlu dibicarakan di sini, Kapten.'; end if;
    if d ->> 't' = 'malam' and not game.s5_malam() then return 'Datanglah lagi saat lampu dinyalakan, Kapten.'; end if;
    if d ->> 't' = 'siang' and game.s5_malam() then return 'Datanglah lagi saat matahari tinggi, Kapten.'; end if;
    return null;
  end if;
  return game.s5_mg_izin_sv(p_pid, p_kind, p_ctx, p_preset, p_step);
end $$;

create or replace function game.s5_mg_efek(p_pid uuid, p_s game.mg_session, p_won boolean) returns jsonb
language plpgsql as $$
begin
  if p_s.kind in ('sabun', 'kontra', 'wawancara', 'bukti', 'lorong') and p_s.context = 'quest' and p_s.step_ref is not null and p_s.preset ~ '^sv[123]s[0-9]+$' then
    if p_won then
      update game.player_quests set data = data || jsonb_build_object('mg' || p_s.step_ref, p_s.id::text), updated_at = now()
       where player_id = p_pid and quest_id = 'sv' || substr(p_s.preset, 3, 1);
      return jsonb_build_object('langkah', p_s.step_ref, 'siap', true);
    end if;
    return '{}'::jsonb;
  end if;
  return game.s5_mg_efek_sv(p_pid, p_s, p_won);
end $$;

-- ---------------------------------------------------------------------
-- api_mg_start / api_mg_finish (salinan 0105; gerbang diperluas untuk sv aktif)
-- ---------------------------------------------------------------------
create or replace function public.api_mg_start(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid();
  v_kind text := lower(coalesce(game.arg(a, 0), ''));
  v_ctx text := lower(coalesce(game.arg(a, 1), ''));
  v_preset text := lower(coalesce(game.arg(a, 2), ''));
  v_step int := nullif(coalesce(game.arg(a, 3), ''), '')::int;
  v_why text; v_kalah int; v_assist int; v_params jsonb; v_max bigint; s game.mg_session; v_info jsonb;
  v_last timestamptz; v_n int;
begin
  if v_pid is null or not (game.s5_on(v_pid) or game.sv_aktif(v_pid) is not null) then raise exception 'Aksi tidak dikenal.'; end if;
  if v_kind !~ '^[a-z]{2,12}$' or v_preset !~ '^[a-z0-9_]{1,32}$'
     or v_ctx not in ('quest', 'crossing', 'encounter', 'trial')
     or to_regprocedure('game.mg_' || v_kind || '_build(uuid,text,text,integer)') is null
     or to_regprocedure('game.mg_' || v_kind || '_judge(jsonb,jsonb,bigint)') is null then
    raise exception 'Aksi tidak dikenal.';
  end if;
  perform 1 from game.players where player_id = v_pid for update;

  -- batas laju
  select max(issued_at), count(*) filter (where issued_at > now() - interval '1 hour')
    into v_last, v_n from game.mg_session where player_id = v_pid and issued_at > now() - interval '1 hour';
  if v_last is not null and v_last > now() - make_interval(secs => game.cfg_num('S5MgJedaMs', 2000) / 1000.0) then
    raise exception 'Pelan-pelan, Kapten. Tarik napas dulu.';
  end if;
  if coalesce(v_n, 0) >= game.cfg_num('S5MgPerJam', 30) then
    raise exception 'Awakmu kelelahan, Kapten. Istirahat sebentar sebelum mencoba lagi.';
  end if;

  v_why := game.s5_mg_izin(v_pid, v_kind, v_ctx, v_preset, v_step);
  if v_why is not null then raise exception '%', v_why; end if;

  -- satu sesi terbuka per pemain: sesi lama gugur
  update game.mg_session set status = 'expired', finished_at = now() where player_id = v_pid and status = 'open';

  select kalah into v_kalah from game.mg_streak where player_id = v_pid and kind = v_kind and context = v_ctx and preset = v_preset;
  v_assist := game.mg_assist(coalesce(v_kalah, 0));
  execute format('select game.%I($1, $2, $3, $4)', 'mg_' || v_kind || '_build') into v_params using v_pid, v_ctx, v_preset, v_assist;
  v_max := coalesce((v_params ->> 'max_ms')::bigint, 60000);

  insert into game.mg_session(player_id, kind, context, preset, step_ref, params, assist_pct, issued_ms, expires_at)
  values (v_pid, v_kind, v_ctx, v_preset, v_step, v_params, v_assist, game.now_ms(), now() + make_interval(secs => v_max / 1000.0 + 120))
  returning * into s;
  v_info := coalesce(game.s5_mg_mulai(v_pid, s), '{}'::jsonb);

  return jsonb_build_object('session_id', s.id, 'params', s.params, 'info', v_info);
end $$;
select game.expose('api_mg_start');

create or replace function public.api_mg_finish(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_sid uuid; v_log jsonb := game.arg_json(a, 1);
  s game.mg_session; v_elapsed bigint; v_res jsonb; v_won boolean; v_efek jsonb; v_min bigint;
begin
  if v_pid is null or not (game.s5_on(v_pid) or game.sv_aktif(v_pid) is not null) then raise exception 'Aksi tidak dikenal.'; end if;
  begin v_sid := game.arg(a, 0)::uuid; exception when others then raise exception 'Sesi tidak dikenal.'; end;
  select * into s from game.mg_session where id = v_sid and player_id = v_pid for update;
  if not found then raise exception 'Sesi tidak dikenal.'; end if;

  -- idempoten: hasil yang sama untuk panggilan ulang
  if s.status <> 'open' then
    return jsonb_build_object('status', s.status, 'result', s.result, 'efek', s.efek, 'replay', true);
  end if;
  if now() > s.expires_at + interval '5 seconds' then
    update game.mg_session set status = 'expired', finished_at = now() where id = s.id;
    return jsonb_build_object('status', 'expired', 'pesan', 'Kesempatan berlalu. Coba lagi, tanpa kerugian.');
  end if;

  v_elapsed := game.now_ms() - s.issued_ms;
  v_min := coalesce((s.params ->> 'min_total_ms')::bigint, 0);
  if v_elapsed < v_min - 3000 then raise exception 'Catatan permainan tidak sah.'; end if;

  execute format('select game.%I($1, $2, $3)', 'mg_' || s.kind || '_judge') into v_res using s.params, coalesce(v_log, 'null'::jsonb), v_elapsed;
  v_won := coalesce((v_res ->> 'won')::boolean, false);

  update game.mg_session set status = case when v_won then 'won' else 'lost' end, result = v_res, finished_at = now()
  where id = s.id returning * into s;

  insert into game.mg_streak(player_id, kind, context, preset, kalah) values (v_pid, s.kind, s.context, s.preset, case when v_won then 0 else 1 end)
  on conflict (player_id, kind, context, preset) do update set kalah = case when v_won then 0 else game.mg_streak.kalah + 1 end;

  v_efek := coalesce(game.s5_mg_efek(v_pid, s, v_won), '{}'::jsonb);
  update game.mg_session set efek = v_efek where id = s.id;

  return jsonb_build_object('status', s.status, 'result', v_res, 'efek', v_efek);
end $$;
select game.expose('api_mg_finish');
