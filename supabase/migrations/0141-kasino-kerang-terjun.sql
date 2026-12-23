-- =====================================================================
-- 0141 Kasino Mutiara · Meja baru gelombang 1: Kerang Bertuah + Air Terjun Mutiara (Tide v105)
-- Konsep: claude/KONSEP-Kasino-Mutiara-Meja-Baru.md (v4, 8 Des 2026)
--
--   kerang  Kerang Bertuah     · 25 kerang, 1/3/5/10 gurita. Buka satu per satu, pengali naik, Ambil kapan saja.
--                                pengali(k) = trunc((1 - e) / P(k aman), 2), P = C(25-g,k)/C(25,k). Maks ×100.
--                                EV setiap strategi = -e (pas, tanpa substitusi). Edge dikunci saat ronde mulai.
--                                Letak gurita dibuat saat Mulai, disegel md5(garam|letak); garam & letak baru
--                                dikirim setelah ronde selesai. Ditinggal KasinoKerangDetik (120) dtk sejak aksi
--                                terakhir atau berlayar -> Ambil otomatis (0 kerang dibuka = taruhan kembali).
--   terjun  Air Terjun Mutiara · 12 baris pasak, 13 kantong (binomial). 1/5/10 mutiara sekali jatuh, arus
--                                tenang/arus/badai. Edge lewat penggantian jalur: e lebih besar dari celah RTP dasar
--                                -> sebagian jalur dipaksa ke kantong tengah; sebaliknya -> sebagian jalur diundi ulang
--                                di luar kantong tengah. RTP efektif = 1 - e (pas).
--
-- Gerbang meja KasinoOpenKerang / KasinoOpenTerjun bawaan '0' (dibuka GM dari Panel GM -> Kasino Mutiara).
-- Pengaman, kuota harian, jeda, nonce, money trace (kasino_round) sama dengan 0104.
-- Aman diulang.
-- =====================================================================

insert into game.config(key, value) values
  ('KasinoOpenKerang', '0'), ('KasinoOpenTerjun', '0'),
  ('KasinoEdgeKerang', '0.02'), ('KasinoEdgeTerjun', '0.02'),
  ('KasinoKerangDetik', '120')
on conflict (key) do nothing;

-- daftar penuh (bukan daftar saat migrasi ini ditulis): deploy mengulang semua migrasi di atas data
-- hidup, jadi daftar yang lebih sempit ditolak bila sudah ada ronde turtle/poker.
do $$
begin
  alter table game.kasino_round drop constraint if exists kasino_round_game_type_check;
  alter table game.kasino_round add constraint kasino_round_game_type_check
    check (game_type in ('dadu', 'roulette', 'blackjack', 'slot', 'kerang', 'terjun', 'turtle', 'poker', 'mahjong'));
end $$;

create or replace function game.ks_games() returns text[]
language sql immutable as $$ select array['dadu', 'roulette', 'blackjack', 'slot', 'kerang', 'terjun'] $$;

create or replace function game.ks_key(p_game text) returns text
language sql immutable as $$ select case p_game when 'dadu' then 'Dadu' when 'roulette' then 'Roulette'
  when 'blackjack' then 'Blackjack' when 'slot' then 'Slot' when 'kerang' then 'Kerang' when 'terjun' then 'Terjun' end $$;

-- Validasi awal ronde (0104) + pesan ronde aktif sesuai mejanya.
create or replace function game.ks_begin(p_game text, p_bet bigint, p_nonce text) returns game.players
language plpgsql as $$
declare v_me game.players; v_why text; v_last timestamptz; v_act text;
  v_min bigint := greatest(1, game.cfg_num('KasinoMinBet', 100))::bigint;
  v_max bigint := greatest(1, game.cfg_num('KasinoMaxBet', 100000))::bigint;
begin
  v_me := game.me(true);
  v_why := game.ks_gate(v_me.player_id);
  if v_why is not null then raise exception '%', game.ks_gate_msg(v_why); end if;
  if not game.ks_table_on(p_game) then raise exception 'Meja ini sedang ditutup bandar, Kapten.'; end if;
  if p_nonce is null or length(p_nonce) < 6 or length(p_nonce) > 64 then raise exception 'Permintaan meja tidak valid.'; end if;
  if p_bet is null or p_bet < v_min or p_bet > v_max then
    raise exception 'Taruhan harus antara % dan % gold.', replace(to_char(v_min, 'FM999,999,999'), ',', '.'), replace(to_char(v_max, 'FM999,999,999'), ',', '.');
  end if;
  if v_me.gold < p_bet then raise exception 'Gold di tangan tidak cukup. Simpanan bank tidak bisa dipakai di meja.'; end if;
  select game_type into v_act from game.kasino_round where player_id = v_me.player_id and status = 'active' limit 1;
  if v_act is not null then
    raise exception 'Selesaikan dulu ronde %-mu, Kapten.', case v_act when 'kerang' then 'Kerang Bertuah' else 'Blackjack' end;
  end if;
  select max(last_at) into v_last from game.kasino_daily where player_id = v_me.player_id and ks_day >= game.ks_day() - 1;
  if v_last is not null and v_last > now() - make_interval(secs => game.cfg_num('KasinoJedaMs', 700) / 1000.0) then
    raise exception 'Bandar masih merapikan meja, Kapten. Sebentar.';
  end if;
  return v_me;
end $$;

-- ---------------------------------------------------------------------
-- Kerang Bertuah
-- state_json aktif: {g, m:[letak gurita], salt, seal, o:[kerang dibuka], acts:[nonce], last: epoch ms}
-- ---------------------------------------------------------------------
create or replace function game.ks_kr_mult(p_g int, p_k int, p_e numeric) returns numeric
language plpgsql immutable as $$
declare p numeric := 1; i int;
begin
  if p_k <= 0 then return 1; end if;
  if p_k > 25 - p_g then return null; end if;
  for i in 0..p_k - 1 loop p := p * (25 - p_g - i)::numeric / (25 - i); end loop;
  return trunc((1 - p_e) / p, 2);
end $$;

create or replace function game.ks_kr_ints(p jsonb) returns int[]
language sql immutable as $$
  select coalesce(array_agg(x::int order by o), '{}') from jsonb_array_elements_text(coalesce(p, '[]'::jsonb)) with ordinality as t(x, o)
$$;

create or replace function game.ks_kr_view(r game.kasino_round, p_done boolean) returns jsonb
language plpgsql stable as $$
declare s jsonb := r.state_json; g int := (s ->> 'g')::int; o int[] := game.ks_kr_ints(s -> 'o'); k int; nx numeric;
begin
  k := coalesce(array_length(o, 1), 0);
  nx := game.ks_kr_mult(g, k + 1, r.edge_applied);
  return jsonb_build_object('id', r.id, 'game', 'kerang', 'bet', r.bet_amount, 'active', not p_done, 'g', g,
    'o', to_jsonb(o), 'mult', game.ks_kr_mult(g, k, r.edge_applied),
    'next', case when p_done or nx is null or nx > 100 then null else nx end, 'seal', s ->> 'seal',
    'expiresMs', case when p_done then null
      else coalesce((s ->> 'last')::bigint, (extract(epoch from r.created_at) * 1000)::bigint) + (game.cfg_num('KasinoKerangDetik', 120) * 1000)::bigint end)
    || case when p_done then jsonb_build_object('m', s -> 'm', 'salt', s ->> 'salt', 'payout', r.payout_amount, 'net', r.net_delta,
         'capped', r.capped, 'hasil', s ->> 'hasil', 'boom', s -> 'boom') else '{}'::jsonb end;
end $$;

-- Selesaikan ronde. p_hasil: 'ambil' | 'gurita' | 'otomatis'.
create or replace function game.ks_kr_finish(p_id bigint, p_status text, p_hasil text, p_boom int default null) returns jsonb
language plpgsql as $$
declare r game.kasino_round; s jsonb; k int; v_raw bigint; v_pay bigint; v_gold bigint;
begin
  select * into r from game.kasino_round where id = p_id for update;
  if r.status <> 'active' then return game.ks_kr_view(r, true); end if;
  s := r.state_json;
  k := coalesce(array_length(game.ks_kr_ints(s -> 'o'), 1), 0);
  v_raw := case when p_hasil = 'gurita' then 0
                else floor(r.bet_amount * game.ks_kr_mult((s ->> 'g')::int, k, r.edge_applied))::bigint end;
  v_pay := game.ks_clamp(r.player_id, r.bet_amount, v_raw);
  update game.players set gold = gold + v_pay where player_id = r.player_id returning gold into v_gold;
  s := (s - 'acts' - 'last') || jsonb_build_object('hasil', p_hasil, 'boom', p_boom);
  update game.kasino_round set status = p_status, payout_amount = v_pay, net_delta = v_pay - bet_amount, gold_after = v_gold,
         capped = v_pay < v_raw, state_json = s, settled_at = now()
   where id = p_id returning * into r;
  perform game.ks_daily_add(r.player_id, r.ks_day, false, r.net_delta, r.bet_amount);
  return game.ks_kr_view(r, true);
end $$;

create or replace function game.ks_kr_start(p_bet bigint, p_g int, p_nonce text) returns jsonb
language plpgsql as $$
declare v_me game.players; e numeric := game.ks_edge('kerang'); v_m int[]; v_salt text; s jsonb; r game.kasino_round;
begin
  if p_g is null or p_g not in (1, 3, 5, 10) then raise exception 'Jumlah gurita hanya 1, 3, 5, atau 10.'; end if;
  v_me := game.ks_begin('kerang', p_bet, p_nonce);
  select array_agg(x order by x) into v_m from (select x from generate_series(0, 24) x order by random() limit p_g) t;
  v_salt := substr(md5(random()::text || clock_timestamp()::text || v_me.player_id::text), 1, 16);
  s := jsonb_build_object('g', p_g, 'm', to_jsonb(v_m), 'salt', v_salt,
         'seal', md5(v_salt || '|' || array_to_string(v_m, ',')), 'o', '[]'::jsonb, 'acts', '[]'::jsonb,
         'last', (extract(epoch from clock_timestamp()) * 1000)::bigint);
  update game.players set gold = gold - p_bet where player_id = v_me.player_id;
  insert into game.kasino_round(player_id, ks_day, game_day, game_type, gold_before, bet_amount, edge_applied,
    client_nonce, status, state_json)
  values (v_me.player_id, game.ks_day(), game.game_day(), 'kerang', v_me.gold, p_bet, e, p_nonce, 'active', s)
  returning * into r;
  perform game.ks_daily_add(v_me.player_id, r.ks_day, true, null, null);
  return game.ks_kr_view(r, false);
end $$;

-- p_act: 'buka' (p_idx 0..24) | 'ambil'
create or replace function game.ks_kr_act(p_id bigint, p_act text, p_idx int, p_nonce text) returns jsonb
language plpgsql as $$
declare v_me game.players := game.me(true); r game.kasino_round; s jsonb; o int[]; m int[]; g int; nx numeric;
begin
  select * into r from game.kasino_round where id = p_id and player_id = v_me.player_id and game_type = 'kerang' for update;
  if not found then raise exception 'Ronde tidak ditemukan.'; end if;
  if r.status <> 'active' then return game.ks_kr_view(r, true); end if;
  s := r.state_json;
  if p_nonce is not null and s -> 'acts' ? p_nonce then return game.ks_kr_view(r, false); end if;
  if coalesce((s ->> 'last')::bigint, 0) + game.cfg_num('KasinoKerangDetik', 120) * 1000 < extract(epoch from clock_timestamp()) * 1000 then
    return game.ks_kr_finish(r.id, 'expired', 'otomatis');
  end if;
  if p_nonce is not null then s := jsonb_set(s, '{acts}', (s -> 'acts') || to_jsonb(p_nonce)); end if;
  s := s || jsonb_build_object('last', (extract(epoch from clock_timestamp()) * 1000)::bigint);
  o := game.ks_kr_ints(s -> 'o'); m := game.ks_kr_ints(s -> 'm'); g := (s ->> 'g')::int;
  if p_act = 'ambil' then
    if coalesce(array_length(o, 1), 0) = 0 then raise exception 'Buka minimal satu kerang dulu, Kapten.'; end if;
    update game.kasino_round set state_json = s where id = r.id;
    return game.ks_kr_finish(r.id, 'settled', 'ambil');
  elsif p_act = 'buka' then
    if p_idx is null or p_idx < 0 or p_idx > 24 then raise exception 'Kerang tidak dikenal.'; end if;
    if p_idx = any (o) then update game.kasino_round set state_json = s where id = r.id returning * into r; return game.ks_kr_view(r, false); end if;
    if p_idx = any (m) then
      update game.kasino_round set state_json = s where id = r.id;
      return game.ks_kr_finish(r.id, 'settled', 'gurita', p_idx);
    end if;
    nx := game.ks_kr_mult(g, coalesce(array_length(o, 1), 0) + 1, r.edge_applied);
    if nx is null or nx > 100 then raise exception 'Pengali sudah di puncak, Kapten. Ambil mutiaramu dulu.'; end if;
    s := jsonb_set(s, '{o}', to_jsonb(o || p_idx));
    update game.kasino_round set state_json = s where id = r.id returning * into r;
    if coalesce(array_length(o, 1), 0) + 1 >= 25 - g then   -- semua kerang aman sudah dibuka
      return game.ks_kr_finish(r.id, 'settled', 'ambil');
    end if;
    return game.ks_kr_view(r, false);
  end if;
  raise exception 'Aksi meja tidak dikenal.';
end $$;

-- Ronde aktif yang ditinggal (atau semua, bila p_force: berlayar) diselesaikan otomatis.
-- Menggantikan versi 0104 (yang hanya mengenal Blackjack); nama tetap karena dipanggil api_kasino, ks_status, th_sail_guard.
create or replace function game.ks_bj_expire(p_pid uuid, p_force boolean default false) returns jsonb
language plpgsql as $$
declare r game.kasino_round; v jsonb := null; v_now bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  for r in select * from game.kasino_round where player_id = p_pid and status = 'active' loop
    if r.game_type = 'kerang' then
      if p_force or coalesce((r.state_json ->> 'last')::bigint, 0) + game.cfg_num('KasinoKerangDetik', 120) * 1000 < v_now then
        perform game.ks_kr_finish(r.id, 'expired', 'otomatis');
      end if;
    elsif p_force or r.created_at < now() - make_interval(secs => game.cfg_num('KasinoBjDetik', 120)) then
      v := game.ks_bj_finish(r.id, 'expired');
    end if;
  end loop;
  return v;
end $$;

-- ---------------------------------------------------------------------
-- Air Terjun Mutiara
-- Kantong k = jumlah pantulan ke kanan dari 12 pasak (0..12). Tabel ditulis dari tepi ke tengah (7 angka).
-- ---------------------------------------------------------------------
create or replace function game.ks_tj_half(p_arus text) returns numeric[]
language sql immutable as $$
  select case p_arus
    when 'tenang' then array[9, 3, 1.7, 1.4, 1.1, 1, 0.55]::numeric[]
    when 'arus'   then array[30, 10, 4, 2, 1.2, 0.6, 0.3]::numeric[]
    when 'badai'  then array[100, 25, 8, 2.5, 0.7, 0.2, 0.2]::numeric[] end
$$;
create or replace function game.ks_tj_mult(p_arus text, p_k int) returns numeric
language sql immutable as $$ select (game.ks_tj_half(p_arus))[least(p_k, 12 - p_k) + 1] $$;
create or replace function game.ks_tj_c12() returns int[]
language sql immutable as $$ select array[1, 12, 66, 220, 495, 792, 924, 792, 495, 220, 66, 12, 1] $$;
create or replace function game.ks_tj_r0(p_arus text) returns numeric
language sql immutable as $$
  select sum((game.ks_tj_c12())[k + 1]::numeric / 4096 * game.ks_tj_mult(p_arus, k)) from generate_series(0, 12) k
$$;
-- Peluang mengganti jalur. >0: paksa ke tengah. <0: undi ulang di luar tengah. 0: jalur asli.
create or replace function game.ks_tj_swap(p_arus text, p_e numeric) returns numeric
language plpgsql immutable as $$
declare r0 numeric := game.ks_tj_r0(p_arus); c0 numeric := game.ks_tj_mult(p_arus, 6); p6 numeric := 924 / 4096.0;
  cond numeric; s numeric := r0 - (1 - p_e);
begin
  if s >= 0 then return least(1, s / (r0 - c0)); end if;
  cond := (r0 - p6 * c0) / (1 - p6);
  return -least(1, -s / (cond - r0));
end $$;

create or replace function game.ks_tj_path(p_k int) returns text      -- p_k pantulan kanan, urutan acak
language sql volatile as $$
  select string_agg(b, '' order by random()) from (select case when i <= p_k then '1' else '0' end b from generate_series(1, 12) i) t
$$;
create or replace function game.ks_tj_free() returns text
language sql volatile as $$ select string_agg(case when random() < 0.5 then '1' else '0' end, '') from generate_series(1, 12) $$;

create or replace function game.ks_play_terjun(p_per bigint, p_n int, p_arus text, p_nonce text) returns jsonb
language plpgsql as $$
declare v_me game.players; e numeric := game.ks_edge('terjun'); w numeric; v_tot bigint; i int; j int; p text; k int; mlt numeric;
  v_pay bigint := 0; v_balls jsonb := '[]'::jsonb; v_min bigint := greatest(1, game.cfg_num('KasinoMinBet', 100))::bigint; u double precision;
begin
  p_arus := lower(coalesce(p_arus, ''));
  if p_arus not in ('tenang', 'arus', 'badai') then raise exception 'Pilih arus: Tenang, Arus, atau Badai.'; end if;
  if p_n is null or p_n not in (1, 5, 10) then raise exception 'Jumlah mutiara hanya 1, 5, atau 10.'; end if;
  if p_per is null or p_per < v_min then raise exception 'Taruhan per mutiara minimal % gold.', v_min; end if;
  v_tot := p_per * p_n;
  v_me := game.ks_begin('terjun', v_tot, p_nonce);
  w := game.ks_tj_swap(p_arus, e);
  for i in 1..p_n loop
    u := random();
    if w > 0 and u < w then p := game.ks_tj_path(6);
    else
      p := game.ks_tj_free(); j := 0;
      if w < 0 and u < -w then
        while length(replace(p, '0', '')) = 6 and j < 200 loop p := game.ks_tj_free(); j := j + 1; end loop;
      end if;
    end if;
    k := length(replace(p, '0', ''));
    mlt := game.ks_tj_mult(p_arus, k);
    v_balls := v_balls || jsonb_build_array(jsonb_build_object('p', p, 'k', k, 'm', mlt, 'pay', floor(p_per * mlt)::bigint));
    v_pay := v_pay + floor(p_per * mlt)::bigint;
  end loop;
  return game.ks_settle_instant(v_me, 'terjun', v_tot, v_pay, p_nonce,
    jsonb_build_object('arus', p_arus, 'per', p_per, 'n', p_n, 'balls', v_balls));
end $$;

create or replace function game.ks_tj_tabel() returns jsonb
language sql immutable as $$
  select jsonb_object_agg(a, (select jsonb_agg(game.ks_tj_mult(a, k) order by k) from generate_series(0, 12) k))
    from unnest(array['tenang', 'arus', 'badai']) a
$$;

-- ---------------------------------------------------------------------
-- Status lobi: 0104 (ks_status_bu) + Tamu Kasino (0131) + meja baru.
-- 'bj' hanya ronde Blackjack aktif; 'kerang' ronde Kerang Bertuah aktif.
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and p.proname = 'ks_status_bu') then
    alter function game.ks_status(uuid) rename to ks_status_bu;
  end if;
end $$;
create or replace function game.ks_status(p_pid uuid) returns jsonb
language plpgsql as $$
declare v jsonb; r game.kasino_round; v_bj jsonb := null; v_kr jsonb := null;
begin
  v := game.ks_status_bu(p_pid);
  if v is null then return null; end if;
  for r in select * from game.kasino_round where player_id = p_pid and status = 'active' loop
    if r.game_type = 'kerang' then v_kr := game.ks_kr_view(r, false);
    elsif r.game_type = 'blackjack' then v_bj := game.ks_bj_view(r, false); end if;
  end loop;
  return v || jsonb_build_object('tamu', game.tj_kasino(p_pid),
    'tables', (select jsonb_object_agg(g, game.ks_table_on(g)) from unnest(game.ks_games()) g),
    'bj', v_bj, 'kerang', v_kr, 'terjun', jsonb_build_object('tabel', game.ks_tj_tabel()));
end $$;
revoke all on function game.ks_status_bu(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- API pemain: api_kasino([aksi, ...]) — 0104 + meja baru
--   ['kerang', taruhan, gurita (1|3|5|10), nonce]
--   ['kbuka', roundId, kerang (0..24), nonce]        ['kambil', roundId, nonce]
--   ['terjun', taruhan per mutiara, jumlah (1|5|10), arus (tenang|arus|badai), nonce]
-- ---------------------------------------------------------------------
create or replace function public.api_kasino(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_act text := lower(coalesce(game.arg(a, 0), 'status')); v_pid uuid; v_nonce text; r game.kasino_round; v_out jsonb;
begin
  v_pid := (game.me(true)).player_id;
  perform game.ks_bj_expire(v_pid);
  if v_act = 'status' then return jsonb_build_object('kasino', game.ks_status(v_pid)); end if;

  if v_act in ('dadu', 'slot', 'roulette', 'bj', 'kerang', 'terjun') then
    v_nonce := left(coalesce(game.arg(a, case v_act when 'kerang' then 3 when 'terjun' then 4 else 2 end), ''), 64);
    -- Kiriman ganda: kembalikan hasil ronde yang sama
    select * into r from game.kasino_round where player_id = v_pid and client_nonce = v_nonce;
    if found then
      v_out := case r.game_type when 'blackjack' then game.ks_bj_view(r, r.status <> 'active')
                                when 'kerang' then game.ks_kr_view(r, r.status <> 'active') else r.state_json -> 'out' end;
      return jsonb_build_object('round', v_out, 'replay', true, 'newGold', (select gold from game.players where player_id = v_pid),
        'kasino', game.ks_status(v_pid));
    end if;
    v_out := case v_act
      when 'dadu' then game.ks_play_dadu(game.arg_int(a, 1), v_nonce)
      when 'slot' then game.ks_play_slot(game.arg_int(a, 1), v_nonce)
      when 'roulette' then game.ks_play_roulette(game.arg_json(a, 1), v_nonce)
      when 'kerang' then game.ks_kr_start(game.arg_int(a, 1), game.arg_int(a, 2)::int, v_nonce)
      when 'terjun' then game.ks_play_terjun(game.arg_int(a, 1), game.arg_int(a, 2)::int, game.arg(a, 3), v_nonce)
      else game.ks_bj_start(game.arg_int(a, 1), v_nonce) end;
  elsif v_act = 'bjact' then
    if not exists (select 1 from game.kasino_round where id = game.arg_int(a, 1) and player_id = v_pid and game_type = 'blackjack') then
      raise exception 'Ronde tidak ditemukan.';
    end if;
    v_out := game.ks_bj_act(game.arg_int(a, 1), lower(coalesce(game.arg(a, 2), '')), left(game.arg(a, 3), 64));
  elsif v_act = 'kbuka' then
    v_out := game.ks_kr_act(game.arg_int(a, 1), 'buka', game.arg_int(a, 2)::int, left(game.arg(a, 3), 64));
  elsif v_act = 'kambil' then
    v_out := game.ks_kr_act(game.arg_int(a, 1), 'ambil', null, left(game.arg(a, 2), 64));
  else
    raise exception 'Aksi tidak dikenal.';
  end if;
  return jsonb_build_object('round', v_out, 'newGold', (select gold from game.players where player_id = v_pid),
    'kasino', game.ks_status(v_pid));
end $$;
select game.expose('api_kasino');
