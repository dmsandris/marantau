-- =====================================================================
-- 0142 Kasino Mutiara · Turtle Race (Tide v106, gelombang 2)
-- Konsep: claude/KONSEP-Kasino-Mutiara-Meja-Baru.md (v4) bagian D.
--
-- Satu race per hari game. Jadwal mengikuti porsi hari (sama dengan Jam Dunia):
--   f < 0,55          loket buka (pasang / batal)
--   0,55 <= f < 0,72  loket tutup, penyu pemanasan
--   f >= 0,72         race (KasinoTurtleLombaDetik = 45 dtk), lalu hasil dipajang sampai loket berikutnya
-- 8 penyu bernomor tetap. Kekuatan hari itu = dasar × lognormal; urutan finis diundi Plackett-Luce
--   (bobot = kekuatan^2,2) saat baris hari dibuat, disegel md5(garam|urutan), dibuka saat race mulai.
-- Odds tetap (fixed odds), dikunci per taruhan:
--   Menang = (1 - e) / p1 dibulatkan ke bawah ke tangga odds pacuan. Tempat (3 besar) = (1 - e) / p3,
--   dibulatkan ke bawah kelipatan 0,05 (min ×1). p1, p3 dihitung pas dari bobot. Edge dikunci per hari.
-- Taruhan maks KasinoTurtleMaksPenyu (250.000) per penyu per kapten per race (Menang + Tempat digabung).
-- Money trace: satu baris kasino_round per taruhan, status 'pending' (gold sudah dipotong) -> 'settled'
--   saat race selesai (bayaran dipotong ke sisa kuota harian) atau 'expired' bila dibatalkan (gold kembali).
--   Untuk Turtle, gold_after = gold sesudah bayaran masuk. Bayaran diselesaikan malas dari api_kasino dan
--   getGameState (ks_state), jadi masuk walau kapten berlayar / di pulau lain.
-- Gerbang KasinoOpenTurtle bawaan '0'. Aman diulang.
-- =====================================================================

insert into game.config(key, value) values
  ('KasinoOpenTurtle', '0'), ('KasinoEdgeTurtle', '0.06'),
  ('KasinoTurtleMaksPenyu', '250000'), ('KasinoTurtleLombaDetik', '45')
on conflict (key) do nothing;

-- daftar penuh (bukan daftar saat migrasi ini ditulis): deploy mengulang semua migrasi di atas data
-- hidup, jadi daftar yang lebih sempit ditolak bila sudah ada ronde turtle/poker.
do $$
begin
  alter table game.kasino_round drop constraint if exists kasino_round_game_type_check;
  alter table game.kasino_round add constraint kasino_round_game_type_check
    check (game_type in ('dadu', 'roulette', 'blackjack', 'slot', 'kerang', 'terjun', 'turtle', 'poker', 'mahjong'));
  alter table game.kasino_round drop constraint if exists kasino_round_status_check;
  alter table game.kasino_round add constraint kasino_round_status_check
    check (status in ('active', 'settled', 'expired', 'pending'));
end $$;
create index if not exists kasino_round_turtle_idx on game.kasino_round (player_id) where game_type = 'turtle' and status = 'pending';

create or replace function game.ks_games() returns text[]
language sql immutable as $$ select array['dadu', 'roulette', 'blackjack', 'slot', 'kerang', 'terjun', 'turtle'] $$;

create or replace function game.ks_key(p_game text) returns text
language sql immutable as $$ select case p_game when 'dadu' then 'Dadu' when 'roulette' then 'Roulette'
  when 'blackjack' then 'Blackjack' when 'slot' then 'Slot' when 'kerang' then 'Kerang' when 'terjun' then 'Terjun'
  when 'turtle' then 'Turtle' end $$;

create table if not exists game.kasino_turtle_hari (
  game_day   int primary key,
  kekuatan   jsonb not null,          -- 8 angka (rahasia)
  p1         jsonb not null,          -- peluang juara 1 (rahasia)
  p3         jsonb not null,          -- peluang 3 besar (rahasia)
  odds_m     jsonb not null,          -- odds desimal Menang (bayaran per 1 gold, termasuk modal)
  odds_t     jsonb not null,          -- odds desimal Tempat
  edge       numeric(5,4) not null,
  urutan     jsonb not null,          -- nomor penyu urut finis (dibuka saat race mulai)
  salt       text not null,
  seal       text not null,
  created_at timestamptz not null default now()
);
alter table game.kasino_turtle_hari enable row level security;

-- ---------------------------------------------------------------------
-- Waktu
-- ---------------------------------------------------------------------
create or replace function game.ks_tr_len_ms() returns bigint
language sql stable as $$ select greatest(60000, game.cfg_num('GameDayLengthRealMinutes', 60) * 60000)::bigint $$;
create or replace function game.ks_tr_day_ms(p_day int) returns bigint          -- awal hari game p_day (ms)
language sql stable as $$ select game.cfg_num('WorldStartTimestamp', 0)::bigint + p_day::bigint * game.ks_tr_len_ms() $$;
create or replace function game.ks_tr_race_ms(p_day int) returns bigint
language sql stable as $$ select game.ks_tr_day_ms(p_day) + floor(game.ks_tr_len_ms() * 0.72)::bigint $$;
create or replace function game.ks_tr_close_ms(p_day int) returns bigint
language sql stable as $$ select game.ks_tr_day_ms(p_day) + floor(game.ks_tr_len_ms() * 0.55)::bigint $$;
create or replace function game.ks_tr_reveal_ms(p_day int) returns bigint      -- race selesai, bayaran dibuka
language sql stable as $$ select game.ks_tr_race_ms(p_day) + (game.cfg_num('KasinoTurtleLombaDetik', 45) * 1000)::bigint $$;

-- ---------------------------------------------------------------------
-- Penyu, odds, undian
-- ---------------------------------------------------------------------
create or replace function game.ks_tr_nama(p_no int) returns text
language sql immutable as $$ select (array['Si Belang', 'Ombak Kecil', 'Tok Tua', 'Lumut', 'Kilat Lambat', 'Mutiara Hijau', 'Karang', 'Pelangi'])[p_no] $$;
create or replace function game.ks_tr_dasar() returns numeric[]
language sql immutable as $$ select array[1.15, 1.05, 1.0, 0.55, 0.85, 1.25, 0.9, 0.8]::numeric[] $$;
create or replace function game.ks_tr_sigma() returns numeric[]
language sql immutable as $$ select array[0.3, 0.2, 0.3, 0.35, 0.3, 0.25, 0.35, 0.55]::numeric[] $$;

-- Tangga odds pacuan (desimal, termasuk modal) dan tulisannya.
create or replace function game.ks_tr_tangga() returns numeric[]
language sql immutable as $$ select array[1.1, 1.2, 1.25, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 2, 2.2, 2.25, 2.4, 2.5, 2.75, 3, 3.25,
  3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 9, 10, 11, 12, 13, 15, 17, 19, 21, 23, 26, 29, 34, 41, 51, 67, 101]::numeric[] $$;
create or replace function game.ks_tr_frac(p_dec numeric) returns text
language sql immutable as $$
  select case p_dec when 1.1 then '1/10' when 1.2 then '1/5' when 1.25 then '1/4' when 1.3 then '3/10' when 1.4 then '2/5'
    when 1.5 then '1/2' when 1.6 then '3/5' when 1.7 then '7/10' when 1.8 then '4/5' when 1.9 then '9/10' when 2.2 then '6/5'
    when 2.25 then '5/4' when 2.4 then '7/5' when 2.5 then '6/4' when 2.75 then '7/4' when 3.25 then '9/4' when 3.5 then '5/2'
    when 4.5 then '7/2' when 5.5 then '9/2' when 6.5 then '11/2' when 7.5 then '13/2'
    else case when p_dec = trunc(p_dec) then (p_dec - 1)::int || '/1' else to_char(p_dec, 'FM990.00') end end
$$;
create or replace function game.ks_tr_odds_m(p_p numeric, p_e numeric) returns numeric
language sql immutable as $$
  select coalesce((select max(x) from unnest(game.ks_tr_tangga()) x where x <= (1 - p_e) / nullif(p_p, 0)), 1)
$$;
create or replace function game.ks_tr_odds_t(p_p numeric, p_e numeric) returns numeric
language sql immutable as $$ select greatest(1, floor((1 - p_e) / nullif(p_p, 0) / 0.05) * 0.05) $$;

-- Peluang juara 1 dan 3 besar Plackett-Luce, pas (enumerasi).
create or replace function game.ks_tr_peluang(p_w numeric[]) returns jsonb
language plpgsql immutable as $$
declare n int := array_length(p_w, 1); W numeric := 0; i int; a int; b int; p1 numeric[]; p3 numeric[]; s numeric;
begin
  for i in 1..n loop W := W + p_w[i]; end loop;
  p1 := array_fill(0::numeric, array[n]); p3 := array_fill(0::numeric, array[n]);
  for i in 1..n loop
    p1[i] := p_w[i] / W; s := p1[i];
    for a in 1..n loop
      continue when a = i;
      s := s + p_w[a] / W * p_w[i] / (W - p_w[a]);
      for b in 1..n loop
        continue when b = i or b = a;
        s := s + p_w[a] / W * p_w[b] / (W - p_w[a]) * p_w[i] / (W - p_w[a] - p_w[b]);
      end loop;
    end loop;
    p3[i] := s;
  end loop;
  return jsonb_build_object('p1', to_jsonb(p1), 'p3', to_jsonb(p3));
end $$;

-- Baris hari game (dibuat sekali, malas).
create or replace function game.ks_tr_hari(p_day int) returns game.kasino_turtle_hari
language plpgsql as $$
declare h game.kasino_turtle_hari; d numeric[] := game.ks_tr_dasar(); sg numeric[] := game.ks_tr_sigma();
  k numeric[] := '{}'; w numeric[] := '{}'; i int; z double precision; pl jsonb; e numeric := game.ks_edge('turtle');
  ord int[] := '{}'; sisa int[] := array[1,2,3,4,5,6,7,8]; tot numeric; u numeric; j int; v_salt text;
begin
  select * into h from game.kasino_turtle_hari where game_day = p_day;
  if found then return h; end if;
  for i in 1..8 loop
    z := sqrt(-2 * ln(greatest(random(), 1e-12))) * cos(2 * pi() * random());
    k := k || round(d[i] * exp(sg[i] * z)::numeric, 4);
    w := w || power(k[i], 2.2);
  end loop;
  pl := game.ks_tr_peluang(w);
  -- urutan finis: undi Plackett-Luce
  while array_length(sisa, 1) > 0 loop
    tot := 0; foreach j in array sisa loop tot := tot + w[j]; end loop;
    u := random()::numeric * tot;
    foreach j in array sisa loop
      u := u - w[j];
      exit when u <= 0;
    end loop;
    ord := ord || j; sisa := array_remove(sisa, j);
  end loop;
  v_salt := substr(md5(random()::text || clock_timestamp()::text || p_day::text), 1, 16);
  insert into game.kasino_turtle_hari(game_day, kekuatan, p1, p3, odds_m, odds_t, edge, urutan, salt, seal)
  values (p_day, to_jsonb(k), pl -> 'p1', pl -> 'p3',
    (select jsonb_agg(game.ks_tr_odds_m((pl -> 'p1' ->> (gi - 1))::numeric, e) order by gi) from generate_series(1, 8) gi),
    (select jsonb_agg(game.ks_tr_odds_t((pl -> 'p3' ->> (gi - 1))::numeric, e) order by gi) from generate_series(1, 8) gi),
    e, to_jsonb(ord), v_salt, md5(v_salt || '|' || array_to_string(ord, ',')))
  on conflict (game_day) do nothing;
  select * into h from game.kasino_turtle_hari where game_day = p_day;
  return h;
end $$;

-- Posisi finis (1..8) penyu p_no di baris hari.
create or replace function game.ks_tr_pos(h game.kasino_turtle_hari, p_no int) returns int
language sql immutable as $$
  select o::int from jsonb_array_elements_text(h.urutan) with ordinality t(x, o) where x::int = p_no
$$;

-- ---------------------------------------------------------------------
-- Penyelesaian taruhan (malas, per kapten)
-- ---------------------------------------------------------------------
create or replace function game.ks_tr_settle(p_pid uuid) returns int
language plpgsql as $$
declare r game.kasino_round; h game.kasino_turtle_hari; v_day int; v_pos int; v_raw bigint; v_pay bigint; v_gold bigint; n int := 0;
begin
  for r in select * from game.kasino_round where player_id = p_pid and game_type = 'turtle' and status = 'pending' order by id for update loop
    v_day := (r.state_json ->> 'day')::int;
    continue when game.now_ms() < game.ks_tr_reveal_ms(v_day);
    h := game.ks_tr_hari(v_day);
    v_pos := game.ks_tr_pos(h, (r.state_json ->> 'no')::int);
    v_raw := case when (r.state_json ->> 'jenis' = 'menang' and v_pos = 1) or (r.state_json ->> 'jenis' = 'tempat' and v_pos <= 3)
                  then floor(r.bet_amount * (r.state_json ->> 'odds')::numeric)::bigint else 0 end;
    v_pay := game.ks_clamp(p_pid, r.bet_amount, v_raw);
    update game.players set gold = gold + v_pay where player_id = p_pid returning gold into v_gold;
    update game.kasino_round set status = 'settled', payout_amount = v_pay, net_delta = v_pay - bet_amount, gold_after = v_gold,
           capped = v_pay < v_raw, settled_at = now(), state_json = state_json || jsonb_build_object('pos', v_pos)
     where id = r.id;
    perform game.ks_daily_add(p_pid, game.ks_day(), false, v_pay - r.bet_amount, 0);
    n := n + 1;
  end loop;
  return n;
end $$;

-- getGameState: penanda kasino (0104) + bayaran Turtle Race yang sudah jatuh tempo.
create or replace function game.ks_state(p_pid uuid) returns jsonb
language plpgsql as $$
begin
  if exists (select 1 from game.kasino_round where player_id = p_pid and game_type = 'turtle' and status = 'pending') then
    begin perform game.ks_tr_settle(p_pid); exception when others then null; end;
  end if;
  if not game.fitur_on(p_pid, 'KasinoOpen') or game.pasir_era(p_pid) <> 'kini' then return null; end if;
  return jsonb_build_object('on', true);
exception when others then return null;
end $$;

-- ---------------------------------------------------------------------
-- Pasang & batal
-- ---------------------------------------------------------------------
create or replace function game.ks_tr_bet(p_no int, p_jenis text, p_bet bigint, p_nonce text) returns jsonb
language plpgsql as $$
declare v_me game.players := game.me(true); v_why text; v_day int := game.game_day(); h game.kasino_turtle_hari; v_odds numeric;
  v_sum bigint; v_maks bigint := greatest(1, game.cfg_num('KasinoTurtleMaksPenyu', 250000))::bigint; v_last timestamptz;
  v_min bigint := greatest(1, game.cfg_num('KasinoMinBet', 100))::bigint; r game.kasino_round;
begin
  v_why := game.ks_gate(v_me.player_id);
  if v_why is not null then raise exception '%', game.ks_gate_msg(v_why); end if;
  if not game.ks_table_on('turtle') then raise exception 'Loket Turtle Race sedang ditutup bandar, Kapten.'; end if;
  if p_nonce is null or length(p_nonce) < 6 or length(p_nonce) > 64 then raise exception 'Permintaan meja tidak valid.'; end if;
  if game.now_ms() >= game.ks_tr_close_ms(v_day) then raise exception 'Loket sudah tutup, Kapten. Penyu sedang turun ke laguna.'; end if;
  if p_no is null or p_no < 1 or p_no > 8 then raise exception 'Nomor penyu hanya 1 sampai 8.'; end if;
  p_jenis := lower(coalesce(p_jenis, ''));
  if p_jenis not in ('menang', 'tempat') then raise exception 'Jenis taruhan hanya Menang atau Tempat.'; end if;
  if p_bet is null or p_bet < v_min then raise exception 'Taruhan minimal % gold.', v_min; end if;
  select coalesce(sum(bet_amount), 0) into v_sum from game.kasino_round
   where player_id = v_me.player_id and game_type = 'turtle' and status = 'pending'
     and (state_json ->> 'day')::int = v_day and (state_json ->> 'no')::int = p_no;
  if v_sum + p_bet > v_maks then
    raise exception 'Taruhan pada satu penyu maksimal % gold per race (sisa %).', replace(to_char(v_maks, 'FM999,999,999'), ',', '.'),
      replace(to_char(greatest(0, v_maks - v_sum), 'FM999,999,999'), ',', '.');
  end if;
  if v_me.gold < p_bet then raise exception 'Gold di tangan tidak cukup. Simpanan bank tidak bisa dipakai di meja.'; end if;
  select max(last_at) into v_last from game.kasino_daily where player_id = v_me.player_id and ks_day >= game.ks_day() - 1;
  if v_last is not null and v_last > now() - make_interval(secs => game.cfg_num('KasinoJedaMs', 700) / 1000.0) then
    raise exception 'Bandar masih mencatat taruhanmu, Kapten. Sebentar.';
  end if;
  h := game.ks_tr_hari(v_day);
  v_odds := ((case p_jenis when 'menang' then h.odds_m else h.odds_t end) ->> (p_no - 1))::numeric;
  update game.players set gold = gold - p_bet where player_id = v_me.player_id;
  insert into game.kasino_round(player_id, ks_day, game_day, game_type, gold_before, bet_amount, payout_amount, net_delta,
    gold_after, edge_applied, client_nonce, status, state_json)
  values (v_me.player_id, game.ks_day(), v_day, 'turtle', v_me.gold, p_bet, 0, -p_bet, v_me.gold - p_bet, h.edge, p_nonce, 'pending',
    jsonb_build_object('day', v_day, 'no', p_no, 'jenis', p_jenis, 'odds', v_odds))
  returning * into r;
  perform game.ks_daily_add(v_me.player_id, game.ks_day(), true, null, p_bet);
  return jsonb_build_object('id', r.id, 'game', 'turtle', 'day', v_day, 'no', p_no, 'jenis', p_jenis, 'a', p_bet, 'odds', v_odds);
end $$;

create or replace function game.ks_tr_batal(p_id bigint) returns jsonb
language plpgsql as $$
declare v_me game.players := game.me(true); r game.kasino_round; v_gold bigint;
begin
  select * into r from game.kasino_round where id = p_id and player_id = v_me.player_id and game_type = 'turtle' for update;
  if not found then raise exception 'Taruhan tidak ditemukan.'; end if;
  if r.status <> 'pending' then raise exception 'Taruhan ini sudah tidak bisa dibatalkan.'; end if;
  if game.now_ms() >= game.ks_tr_close_ms((r.state_json ->> 'day')::int) then raise exception 'Loket sudah tutup, Kapten. Taruhan tidak bisa dibatalkan.'; end if;
  update game.players set gold = gold + r.bet_amount where player_id = v_me.player_id returning gold into v_gold;
  update game.kasino_round set status = 'expired', payout_amount = bet_amount, net_delta = 0, gold_after = v_gold, settled_at = now(),
         state_json = state_json || '{"batal":true}'::jsonb where id = r.id;
  update game.kasino_daily set turnover = greatest(0, turnover - r.bet_amount) where player_id = v_me.player_id and ks_day = r.ks_day;
  return jsonb_build_object('id', r.id, 'game', 'turtle', 'batal', true, 'a', r.bet_amount);
end $$;

-- ---------------------------------------------------------------------
-- Status Turtle Race untuk lobi & loket (tanpa kekuatan, peluang, atau Edge)
-- ---------------------------------------------------------------------
create or replace function game.ks_tr_status(p_pid uuid) returns jsonb
language plpgsql as $$
declare v_day int := game.game_day(); v_now bigint := game.now_ms(); h game.kasino_turtle_hari; v_ph text; v_last int;
  hl game.kasino_turtle_hari; v_penyu jsonb := '[]'::jsonb; i int; v_form jsonb; v_kond text; d numeric[] := game.ks_tr_dasar(); rt numeric;
begin
  h := game.ks_tr_hari(v_day);
  v_ph := case when v_now < game.ks_tr_close_ms(v_day) then 'buka' when v_now < game.ks_tr_race_ms(v_day) then 'tutup'
               when v_now < game.ks_tr_reveal_ms(v_day) then 'lomba' else 'hasil' end;
  -- hasil terakhir yang sudah dibuka
  v_last := case when v_ph = 'hasil' then v_day else v_day - 1 end;
  select * into hl from game.kasino_turtle_hari where game_day = v_last;
  for i in 1..8 loop
    select coalesce(jsonb_agg(p order by gd desc), '[]'::jsonb) into v_form from (
      select x.game_day gd, game.ks_tr_pos(x, i) p from game.kasino_turtle_hari x
       where x.game_day < v_day or (x.game_day = v_day and v_ph = 'hasil') order by x.game_day desc limit 5) f;
    rt := (h.kekuatan ->> (i - 1))::numeric / d[i];
    v_kond := case when i = 8 then 'Gelisah' when rt >= 1.15 then 'Segar' when rt <= 0.87 then 'Lesu'
                   when (v_day + i) % 2 = 0 then 'Lapar' else 'Tenang' end;
    v_penyu := v_penyu || jsonb_build_array(jsonb_build_object('no', i, 'nama', game.ks_tr_nama(i),
      'om', (h.odds_m ->> (i - 1))::numeric, 'mf', game.ks_tr_frac((h.odds_m ->> (i - 1))::numeric),
      'ot', (h.odds_t ->> (i - 1))::numeric, 'kondisi', v_kond, 'form', v_form));
  end loop;
  return jsonb_build_object('day', v_day, 'fase', v_ph, 'now', v_now,
    'tutupMs', game.ks_tr_close_ms(v_day), 'raceMs', game.ks_tr_race_ms(v_day), 'selesaiMs', game.ks_tr_reveal_ms(v_day),
    'bukaMs', game.ks_tr_day_ms(v_day + 1), 'maks', game.cfg_num('KasinoTurtleMaksPenyu', 250000),
    'penyu', v_penyu, 'seal', h.seal,
    'lomba', case when v_ph in ('lomba', 'hasil') then jsonb_build_object('day', v_day, 'urutan', h.urutan, 'garam', h.salt, 'seal', h.seal,
               'odds', h.odds_m) end,
    'hasil', case when hl.game_day is not null then jsonb_build_object('day', hl.game_day, 'urutan', hl.urutan, 'garam', hl.salt, 'seal', hl.seal,
               'odds', hl.odds_m, 'raceMs', game.ks_tr_race_ms(hl.game_day)) end,
    'taruhan', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'day', (state_json ->> 'day')::int, 'no', (state_json ->> 'no')::int,
                 'jenis', state_json ->> 'jenis', 'a', bet_amount, 'odds', (state_json ->> 'odds')::numeric, 'status', status,
                 'pay', payout_amount, 'net', net_delta, 'pos', (state_json ->> 'pos')::int, 'capped', capped) order by id desc), '[]'::jsonb)
                from game.kasino_round where player_id = p_pid and game_type = 'turtle'
                 and (state_json ->> 'day')::int >= v_day - 1 and not coalesce((state_json ->> 'batal')::boolean, false)));
end $$;

-- ---------------------------------------------------------------------
-- Statistik GM: taruhan Turtle yang belum selesai tidak ikut
-- ---------------------------------------------------------------------
create or replace function game.ks_gm_stats() returns jsonb
language sql stable as $$
  with r as (
    select game_type g, bet_amount::numeric b, payout_amount::numeric p, edge_applied::numeric e, ks_day, created_at
      from game.kasino_round where status in ('settled', 'expired') and not coalesce((state_json ->> 'batal')::boolean, false)),
  s as (
    select g, count(*) n, sum(b) bet, sum(p) pay, sum(b * (1 - e)) expv, sum(b * b) b2,
           avg(power(p / b - (1 - e), 2)) v,
           sum(b) filter (where created_at > now() - interval '24 hours') bet24,
           sum(p) filter (where created_at > now() - interval '24 hours') pay24,
           count(*) filter (where created_at > now() - interval '24 hours') n24
      from r group by g),
  z as (select *, case when v > 0 and b2 > 0 then (pay - expv) / sqrt(b2 * v) else 0 end zz from s)
  select coalesce(jsonb_object_agg(g, jsonb_build_object(
    'rounds', n, 'turnover', bet, 'payout', pay, 'houseNet', bet - pay,
    'rtp', round(pay / nullif(bet, 0), 4), 'rtpTarget', round(expv / nullif(bet, 0), 4), 'z', round(zz, 2),
    'rounds24', n24, 'turnover24', coalesce(bet24, 0), 'houseNet24', coalesce(bet24, 0) - coalesce(pay24, 0),
    'alarm', n >= game.cfg_num('KasinoAlarmMinRonde', 1000) and (zz > 4 or (g <> 'blackjack' and zz < -4)))), '{}'::jsonb)
  from z
$$;

-- ---------------------------------------------------------------------
-- Status lobi (menggantikan versi 0141): + Turtle Race, catatan dengan status
-- ---------------------------------------------------------------------
create or replace function game.ks_status(p_pid uuid) returns jsonb
language plpgsql as $$
declare v jsonb; r game.kasino_round; v_bj jsonb := null; v_kr jsonb := null; v_tr jsonb := null; v_log jsonb;
begin
  v := game.ks_status_bu(p_pid);
  if v is null then return null; end if;
  for r in select * from game.kasino_round where player_id = p_pid and status = 'active' loop
    if r.game_type = 'kerang' then v_kr := game.ks_kr_view(r, false);
    elsif r.game_type = 'blackjack' then v_bj := game.ks_bj_view(r, false); end if;
  end loop;
  begin v_tr := game.ks_tr_status(p_pid); exception when others then v_tr := null; end;
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'game', game_type, 'bet', bet_amount, 'net', net_delta, 'st', status,
           'at', (extract(epoch from coalesce(settled_at, created_at)) * 1000)::bigint) order by id desc), '[]'::jsonb)
    into v_log from (select * from game.kasino_round where player_id = p_pid and status <> 'active'
                       and not coalesce((state_json ->> 'batal')::boolean, false) order by id desc limit 12) x;
  return v || jsonb_build_object('tamu', game.tj_kasino(p_pid),
    'tables', (select jsonb_object_agg(g, game.ks_table_on(g)) from unnest(game.ks_games()) g),
    'bj', v_bj, 'kerang', v_kr, 'terjun', jsonb_build_object('tabel', game.ks_tj_tabel()), 'turtle', v_tr, 'catatan', v_log);
end $$;

-- ---------------------------------------------------------------------
-- API pemain (menggantikan versi 0141): + Turtle Race
--   ['turtle', nomor penyu (1..8), 'menang'|'tempat', taruhan, nonce]   ['tbatal', roundId]
-- ---------------------------------------------------------------------
create or replace function public.api_kasino(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_act text := lower(coalesce(game.arg(a, 0), 'status')); v_pid uuid; v_nonce text; r game.kasino_round; v_out jsonb;
begin
  v_pid := (game.me(true)).player_id;
  perform game.ks_bj_expire(v_pid);
  perform game.ks_tr_settle(v_pid);
  if v_act = 'status' then return jsonb_build_object('kasino', game.ks_status(v_pid)); end if;

  if v_act in ('dadu', 'slot', 'roulette', 'bj', 'kerang', 'terjun', 'turtle') then
    v_nonce := left(coalesce(game.arg(a, case v_act when 'kerang' then 3 when 'terjun' then 4 when 'turtle' then 4 else 2 end), ''), 64);
    -- Kiriman ganda: kembalikan hasil ronde yang sama
    select * into r from game.kasino_round where player_id = v_pid and client_nonce = v_nonce;
    if found then
      v_out := case r.game_type when 'blackjack' then game.ks_bj_view(r, r.status <> 'active')
                                when 'kerang' then game.ks_kr_view(r, r.status <> 'active')
                                when 'turtle' then jsonb_build_object('id', r.id, 'game', 'turtle', 'day', (r.state_json ->> 'day')::int,
                                  'no', (r.state_json ->> 'no')::int, 'jenis', r.state_json ->> 'jenis', 'a', r.bet_amount, 'odds', (r.state_json ->> 'odds')::numeric)
                                else r.state_json -> 'out' end;
      return jsonb_build_object('round', v_out, 'replay', true, 'newGold', (select gold from game.players where player_id = v_pid),
        'kasino', game.ks_status(v_pid));
    end if;
    v_out := case v_act
      when 'dadu' then game.ks_play_dadu(game.arg_int(a, 1), v_nonce)
      when 'slot' then game.ks_play_slot(game.arg_int(a, 1), v_nonce)
      when 'roulette' then game.ks_play_roulette(game.arg_json(a, 1), v_nonce)
      when 'kerang' then game.ks_kr_start(game.arg_int(a, 1), game.arg_int(a, 2)::int, v_nonce)
      when 'terjun' then game.ks_play_terjun(game.arg_int(a, 1), game.arg_int(a, 2)::int, game.arg(a, 3), v_nonce)
      when 'turtle' then game.ks_tr_bet(game.arg_int(a, 1)::int, game.arg(a, 2), game.arg_int(a, 3), v_nonce)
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
  elsif v_act = 'tbatal' then
    v_out := game.ks_tr_batal(game.arg_int(a, 1));
  else
    raise exception 'Aksi tidak dikenal.';
  end if;
  return jsonb_build_object('round', v_out, 'newGold', (select gold from game.players where player_id = v_pid),
    'kasino', game.ks_status(v_pid));
end $$;
select game.expose('api_kasino');

-- ---------------------------------------------------------------------
-- GM: api_gmTurtle(['status']) -> race hari ini: Edge, margin nyata (odds dibulatkan ke bawah), odds & taruhan per penyu
-- ---------------------------------------------------------------------
create or replace function public.api_gmTurtle(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_day int := game.game_day(); h game.kasino_turtle_hari;
begin
  if not game.is_gm(game.uid()) then raise exception 'Perintah ini khusus GM.'; end if;
  h := game.ks_tr_hari(v_day);
  return jsonb_build_object('day', v_day, 'edge', h.edge * 100,
    -- margin nyata = rata-rata (1 - odds × peluang) atas 8 penyu
    'marginMenang', round((1 - (select avg((h.odds_m ->> (i - 1))::numeric * (h.p1 ->> (i - 1))::numeric) from generate_series(1, 8) i)) * 100, 2),
    'marginTempat', round((1 - (select avg((h.odds_t ->> (i - 1))::numeric * (h.p3 ->> (i - 1))::numeric) from generate_series(1, 8) i)) * 100, 2),
    'penyu', (select jsonb_agg(jsonb_build_object('no', i, 'nama', game.ks_tr_nama(i), 'menang', (h.odds_m ->> (i - 1))::numeric,
               'tempat', (h.odds_t ->> (i - 1))::numeric,
               'taruhan', (select coalesce(sum(bet_amount), 0) from game.kasino_round where game_type = 'turtle' and status <> 'expired'
                             and (state_json ->> 'day')::int = v_day and (state_json ->> 'no')::int = i)) order by i) from generate_series(1, 8) i));
end $$;
select game.expose('api_gmturtle');
