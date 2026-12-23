-- =====================================================================
-- 0143 Kasino Mutiara · Poker Mutiara (Tide v107, gelombang 3)
-- Konsep: claude/KONSEP-Kasino-Mutiara-Meja-Baru.md (v4) bagian A.
--
-- Texas Hold'em di Meja Lima Kursi. Kursi 1 selalu Bandar (NPC), kursi 2..5 kapten.
-- Level: perunggu L=10.000 · perak 50.000 · emas 100.000 (L = batas setoran satu orang per tangan).
--   Ante 10% L dari semua (termasuk Bandar). Naik: pra-flop & flop 10% L, turn & river 20% L, maks 3 naik per tahap.
--   Setoran satu orang per tangan tidak pernah > L ("penuh"). Semua batas sama, jadi tidak ada pot samping.
--   Pemenang mengambil seluruh pot; seri dibagi. Rake KasinoRakePoker (3%) dari bagian pot kapten pemenang.
-- Mesin tanpa pg_cron: game.ks_pk_tick(meja) dipanggil setiap permintaan pemain di meja itu (kunci baris meja):
--   mulai tangan (jeda KasinoPokerJeda dtk), langkah Bandar, giliran lewat batas KasinoPokerDetik dtk
--   (Cek bila gratis, Lipat bila harus bayar). Dua kali diam berturut -> dikeluarkan setelah tangan selesai.
-- Bandar bertindak hanya dari kartunya sendiri + kartu meja. Gaya KasinoPokerGaya: hati | seimbang | berani | pasif.
-- Kartu tertutup lawan tidak pernah dikirim sebelum showdown.
-- Money trace: satu baris kasino_round per kapten per tangan (status 'pending' selama tangan berjalan,
--   bet_amount = setoran berjalan) -> 'settled'. Bandar tidak punya baris (pot Bandar = sink, setoran Bandar = faucet).
-- Gerbang KasinoOpenPoker bawaan '0'. Aman diulang.
-- =====================================================================

insert into game.config(key, value) values
  ('KasinoOpenPoker', '0'), ('KasinoRakePoker', '0.03'), ('KasinoPokerGaya', 'seimbang'),
  ('KasinoPokerDetik', '20'), ('KasinoPokerJeda', '5')
on conflict (key) do nothing;

do $$
begin
  alter table game.kasino_round drop constraint if exists kasino_round_game_type_check;
  alter table game.kasino_round add constraint kasino_round_game_type_check
    check (game_type in ('dadu', 'roulette', 'blackjack', 'slot', 'kerang', 'terjun', 'turtle', 'poker', 'mahjong'));
end $$;

create or replace function game.ks_games() returns text[]
language sql immutable as $$ select array['dadu', 'roulette', 'blackjack', 'slot', 'kerang', 'terjun', 'turtle', 'poker'] $$;

create or replace function game.ks_key(p_game text) returns text
language sql immutable as $$ select case p_game when 'dadu' then 'Dadu' when 'roulette' then 'Roulette'
  when 'blackjack' then 'Blackjack' when 'slot' then 'Slot' when 'kerang' then 'Kerang' when 'terjun' then 'Terjun'
  when 'turtle' then 'Turtle' when 'poker' then 'Poker' end $$;

-- ---------------------------------------------------------------------
-- Tabel
-- ---------------------------------------------------------------------
create table if not exists game.kasino_poker_meja (
  id       serial primary key,
  level    text not null check (level in ('perunggu', 'perak', 'emas')),
  seq      int not null,
  ended_at timestamptz,                    -- tangan terakhir selesai (acuan jeda)
  ucap     jsonb not null default '{}'::jsonb,
  versi    bigint not null default 0,
  unique (level, seq)
);
alter table game.kasino_poker_meja enable row level security;
insert into game.kasino_poker_meja(level, seq) values ('perunggu', 1), ('perak', 1), ('emas', 1) on conflict (level, seq) do nothing;

create table if not exists game.kasino_poker_kursi (
  meja_id   int not null references game.kasino_poker_meja(id) on delete cascade,
  kursi     int not null check (kursi between 2 and 5),
  player_id uuid not null unique references game.players(player_id) on update cascade on delete cascade,
  duduk_at  timestamptz not null default now(),
  seen_at   timestamptz not null default now(),
  idle      int not null default 0,
  primary key (meja_id, kursi)
);
alter table game.kasino_poker_kursi enable row level security;

create table if not exists game.kasino_poker_tangan (
  id         bigserial primary key,
  meja_id    int not null references game.kasino_poker_meja(id) on delete cascade,
  no         int not null,
  lv         bigint not null,              -- L
  deck       int[] not null,
  di         int not null default 0,
  board      int[] not null default '{}',
  street     int not null default 0,       -- 0 pra-flop, 1 flop, 2 turn, 3 river
  bet        bigint not null default 0,    -- tingkat setoran tahap ini
  raises     int not null default 0,
  giliran    int,
  deadline   bigint,
  btn        int not null,
  status     text not null default 'jalan' check (status in ('jalan', 'selesai')),
  hasil      jsonb,
  log        jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  ended_at   timestamptz
);
create index if not exists kasino_poker_tangan_meja_idx on game.kasino_poker_tangan (meja_id, id desc);
create unique index if not exists kasino_poker_tangan_jalan_uq on game.kasino_poker_tangan (meja_id) where status = 'jalan';
alter table game.kasino_poker_tangan enable row level security;

create table if not exists game.kasino_poker_pemain (
  tangan_id bigint not null references game.kasino_poker_tangan(id) on delete cascade,
  kursi     int not null,
  player_id uuid,                          -- null = Bandar
  h         int[] not null,
  c         bigint not null default 0,     -- setoran tangan ini
  sc        bigint not null default 0,     -- setoran tahap ini
  f         boolean not null default false,
  a         boolean not null default false,
  rid       bigint,                        -- kasino_round
  diam      boolean not null default false, -- pernah kehabisan waktu di tangan ini
  primary key (tangan_id, kursi)
);
alter table game.kasino_poker_pemain enable row level security;

-- ---------------------------------------------------------------------
-- Penilai tangan. Kartu 0..51 (suit*13 + r, r 0 = As). Nilai 2..14.
-- Skor = kategori * 16^5 + 5 nilai urut (jumlah kembar dulu, lalu nilai).
-- Kategori: 0 kartu tinggi, 1 sepasang, 2 dua pasang, 3 tiga sejenis, 4 straight, 5 flush, 6 full house,
--   7 empat sejenis, 8 straight flush.
-- ---------------------------------------------------------------------
create or replace function game.ks_pk_v(c int) returns int language sql immutable as $$ select case when c % 13 = 0 then 14 else c % 13 + 1 end $$;

create or replace function game.ks_pk_score5(p int[]) returns bigint
language plpgsql immutable as $$
declare v int[]; fl boolean; st int := 0; cat int; ord int[]; s bigint := 0; x int; u int[];
begin
  select array_agg(game.ks_pk_v(c) order by game.ks_pk_v(c) desc) into v from unnest(p) c;
  fl := (select count(distinct c / 13) = 1 from unnest(p) c);
  select array_agg(distinct x2 order by x2 desc) into u from unnest(v) x2;
  if array_length(u, 1) = 5 then
    if u[1] - u[5] = 4 then st := u[1];
    elsif u = array[14, 5, 4, 3, 2] then st := 5; end if;
  end if;
  -- urutan: jumlah kembar desc, nilai desc
  select array_agg(val order by n desc, val desc) into ord from (select x3 val, count(*) n from unnest(v) x3 group by x3) g;
  cat := case
    when st > 0 and fl then 8
    when (select max(n) from (select count(*) n from unnest(v) x4 group by x4) q) = 4 then 7
    when array_length(ord, 1) = 2 then 6
    when fl then 5
    when st > 0 then 4
    when array_length(ord, 1) = 3 and (select max(n) from (select count(*) n from unnest(v) x5 group by x5) q) = 3 then 3
    when array_length(ord, 1) = 3 then 2
    when array_length(ord, 1) = 4 then 1
    else 0 end;
  if cat in (4, 8) then ord := array[st]; end if;
  s := cat;
  for i in 1..5 loop s := s * 16 + coalesce(ord[i], 0); end loop;
  return s;
end $$;

-- Tangan terbaik dari 5..7 kartu: {s: skor, c: 5 kartu}
create or replace function game.ks_pk_best(p int[]) returns jsonb
language plpgsql immutable as $$
declare n int := coalesce(array_length(p, 1), 0); a int; b int; c int; d int; e int; sc bigint; best bigint := -1; bc int[];
begin
  if n < 5 then return jsonb_build_object('s', -1, 'c', '[]'::jsonb); end if;
  for a in 1..n - 4 loop for b in a + 1..n - 3 loop for c in b + 1..n - 2 loop for d in c + 1..n - 1 loop for e in d + 1..n loop
    sc := game.ks_pk_score5(array[p[a], p[b], p[c], p[d], p[e]]);
    if sc > best then best := sc; bc := array[p[a], p[b], p[c], p[d], p[e]]; end if;
  end loop; end loop; end loop; end loop; end loop;
  return jsonb_build_object('s', best, 'c', to_jsonb(bc));
end $$;

create or replace function game.ks_pk_nama(p_score bigint) returns text
language sql immutable as $$
  select case (p_score / 1048576)::int
    when 8 then case when (p_score / 65536) % 16 = 14 then 'Royal Flush' else 'Straight Flush' end
    when 7 then 'Empat Sejenis' when 6 then 'Full House' when 5 then 'Flush' when 4 then 'Straight'
    when 3 then 'Tiga Sejenis' when 2 then 'Dua Pasang' when 1 then 'Sepasang' else 'Kartu Tinggi' end
$$;

-- ---------------------------------------------------------------------
-- Bantuan meja
-- ---------------------------------------------------------------------
create or replace function game.ks_pk_lv(p_level text) returns bigint
language sql immutable as $$ select case p_level when 'perunggu' then 10000 when 'perak' then 50000 when 'emas' then 100000 end::bigint $$;
create or replace function game.ks_pk_unit(p_lv bigint, p_street int) returns bigint
language sql immutable as $$ select (p_lv * case when p_street <= 1 then 0.10 else 0.20 end)::bigint $$;
create or replace function game.ks_pk_detik() returns int
language sql stable as $$ select greatest(5, game.cfg_num('KasinoPokerDetik', 20))::int $$;

-- Alasan kapten tidak boleh duduk / ikut tangan berikut (null = boleh).
create or replace function game.ks_pk_layak(p_pid uuid, p_lv bigint) returns text
language plpgsql stable as $$
declare v_why text := game.ks_gate(p_pid);
begin
  if v_why is not null then return game.ks_gate_msg(v_why); end if;
  if not game.ks_table_on('poker') then return 'Meja Poker sedang ditutup bandar, Kapten.'; end if;
  if (select gold from game.players where player_id = p_pid) < p_lv then
    return 'Gold di tangan harus sedikitnya ' || replace(to_char(p_lv, 'FM999,999,999'), ',', '.') || ' untuk meja ini.';
  end if;
  if game.ks_cap() - game.ks_net_today(p_pid) < 4 * p_lv then return 'Bandar tidak menerima Kapten di meja ini lagi hari ini.'; end if;
  return null;
end $$;

-- Kursi berikut (urutan melingkar 1..5) yang masih perlu bertindak di tahap ini, mulai sesudah p_from.
create or replace function game.ks_pk_next(p_tid bigint, p_from int) returns int
language plpgsql stable as $$
declare t game.kasino_poker_tangan; i int; k int; p game.kasino_poker_pemain;
begin
  select * into t from game.kasino_poker_tangan where id = p_tid;
  for i in 1..5 loop
    k := (p_from - 1 + i) % 5 + 1;
    select * into p from game.kasino_poker_pemain where tangan_id = p_tid and kursi = k;
    continue when not found or p.f or p.c >= t.lv;
    if not p.a or p.sc < t.bet then return k; end if;
  end loop;
  return null;
end $$;

-- Bayar setoran p_amt dari kursi (kapten: gold dipotong). Mengembalikan false bila gold kapten tidak cukup.
create or replace function game.ks_pk_setor(p_tid bigint, p_k int, p_amt bigint) returns boolean
language plpgsql as $$
declare p game.kasino_poker_pemain; v_gold bigint;
begin
  if p_amt <= 0 then return true; end if;
  select * into p from game.kasino_poker_pemain where tangan_id = p_tid and kursi = p_k for update;
  if p.player_id is not null then
    update game.players set gold = gold - p_amt where player_id = p.player_id and gold >= p_amt returning gold into v_gold;
    if v_gold is null then return false; end if;
    update game.kasino_round set bet_amount = bet_amount + p_amt, net_delta = net_delta - p_amt, gold_after = v_gold where id = p.rid;
  end if;
  update game.kasino_poker_pemain set c = c + p_amt, sc = sc + p_amt where tangan_id = p_tid and kursi = p_k;
  return true;
end $$;

-- ---------------------------------------------------------------------
-- Akhir tangan
-- ---------------------------------------------------------------------
create or replace function game.ks_pk_selesai(p_tid bigint) returns void
language plpgsql as $$
declare t game.kasino_poker_tangan; p game.kasino_poker_pemain; v_pot bigint; v_best jsonb; v_top bigint := -1; v_win int[] := '{}';
  v_show jsonb := '{}'::jsonb; v_aktif int; v_share bigint; v_sisa bigint; v_pay bigint; v_raw bigint; v_rake bigint; v_rk numeric;
  v_gold bigint; v_bagi jsonb := '{}'::jsonb; v_raketot bigint := 0; v_setor jsonb := '[]'::jsonb; v_nama text := null; i int;
begin
  select * into t from game.kasino_poker_tangan where id = p_tid for update;
  if t.status <> 'jalan' then return; end if;
  -- buka sisa kartu meja bila semua sudah penuh / showdown
  select coalesce(sum(c), 0), count(*) filter (where not f) into v_pot, v_aktif from game.kasino_poker_pemain where tangan_id = p_tid;
  if v_aktif > 1 then
    while coalesce(array_length(t.board, 1), 0) < 5 loop
      t.board := t.board || t.deck[t.di + 1]; t.di := t.di + 1;
    end loop;
    for p in select * from game.kasino_poker_pemain where tangan_id = p_tid and not f order by kursi loop
      v_best := game.ks_pk_best(p.h || t.board);
      v_show := v_show || jsonb_build_object(p.kursi::text, jsonb_build_object('h', to_jsonb(p.h), 'b', v_best -> 'c',
                  'nama', game.ks_pk_nama((v_best ->> 's')::bigint)));
      if (v_best ->> 's')::bigint > v_top then v_top := (v_best ->> 's')::bigint; v_win := array[p.kursi];
      elsif (v_best ->> 's')::bigint = v_top then v_win := v_win || p.kursi; end if;
    end loop;
    v_nama := game.ks_pk_nama(v_top);
  else
    select array_agg(kursi) into v_win from game.kasino_poker_pemain where tangan_id = p_tid and not f;
  end if;
  v_share := v_pot / array_length(v_win, 1); v_sisa := v_pot - v_share * array_length(v_win, 1);
  v_rk := greatest(0, least(0.2, game.cfg_num('KasinoRakePoker', 0.03)));
  for i in 1..array_length(v_win, 1) loop
    v_bagi := v_bagi || jsonb_build_object(v_win[i]::text, v_share + case when i = 1 then v_sisa else 0 end);
  end loop;
  for p in select * from game.kasino_poker_pemain where tangan_id = p_tid order by kursi loop
    v_setor := v_setor || jsonb_build_array(jsonb_build_object('k', p.kursi, 'pid', p.player_id, 'c', p.c, 'f', p.f));
    continue when p.player_id is null;
    v_raw := coalesce((v_bagi ->> p.kursi::text)::bigint, 0);
    v_rake := floor(v_raw * v_rk)::bigint; v_raketot := v_raketot + v_rake;
    v_pay := game.ks_clamp(p.player_id, p.c, v_raw - v_rake);
    update game.players set gold = gold + v_pay where player_id = p.player_id returning gold into v_gold;
    update game.kasino_round set status = 'settled', payout_amount = v_pay, net_delta = v_pay - bet_amount, gold_after = v_gold,
           capped = v_pay < v_raw - v_rake, settled_at = now(),
           state_json = state_json || jsonb_build_object('tangan', p_tid, 'kursi', p.kursi, 'menang', v_raw > 0, 'rake', v_rake,
             'nama', case when v_show ? p.kursi::text then v_show -> p.kursi::text ->> 'nama' end)
     where id = p.rid;
    perform game.ks_daily_add(p.player_id, game.ks_day(), false, v_pay - p.c, p.c);
  end loop;
  update game.kasino_poker_tangan set status = 'selesai', ended_at = now(), giliran = null, deadline = null, board = t.board, di = t.di,
         hasil = jsonb_build_object('menang', to_jsonb(v_win), 'pot', v_pot, 'bagi', v_bagi, 'rake', v_raketot, 'nama', v_nama,
                   'show', v_show, 'setor', v_setor, 'showdown', v_aktif > 1)
   where id = p_tid;
  update game.kasino_poker_meja set ended_at = now(), versi = versi + 1 where id = t.meja_id;
  -- kapten yang diam dua tangan berturut-turut dikeluarkan
  update game.kasino_poker_kursi kk set idle = case when pp.diam then kk.idle + 1 else 0 end
    from game.kasino_poker_pemain pp where pp.tangan_id = p_tid and pp.player_id = kk.player_id and kk.meja_id = t.meja_id;
  delete from game.kasino_poker_kursi where meja_id = t.meja_id and idle >= 2;
end $$;

-- Pindah tahap / akhiri bila perlu, lalu tetapkan giliran berikut.
create or replace function game.ks_pk_lanjut(p_tid bigint, p_after int) returns void
language plpgsql as $$
declare t game.kasino_poker_tangan; v_aktif int; v_bisa int; v_nx int; n int;
begin
  loop
    select * into t from game.kasino_poker_tangan where id = p_tid for update;
    select count(*) filter (where not f), count(*) filter (where not f and c < t.lv) into v_aktif, v_bisa
      from game.kasino_poker_pemain where tangan_id = p_tid;
    if v_aktif <= 1 then perform game.ks_pk_selesai(p_tid); return; end if;
    v_nx := game.ks_pk_next(p_tid, coalesce(p_after, t.btn));
    if v_nx is not null then
      update game.kasino_poker_tangan set giliran = v_nx,
             deadline = case when v_nx = 1 then null else game.now_ms() + game.ks_pk_detik() * 1000 end where id = p_tid;
      return;
    end if;
    -- tahap selesai. River selesai atau tak ada lagi yang bisa bertaruh: buka semua kartu, showdown.
    if t.street >= 3 or v_bisa <= 1 then perform game.ks_pk_selesai(p_tid); return; end if;
    n := case when t.street = 0 then 3 else 1 end;
    update game.kasino_poker_tangan set street = street + 1, bet = 0, raises = 0, board = board || deck[di + 1:di + n], di = di + n,
           giliran = null, deadline = null where id = p_tid;
    update game.kasino_poker_pemain set sc = 0, a = false where tangan_id = p_tid;
    p_after := t.btn;
  end loop;
end $$;

-- Terapkan aksi kursi p_k. p_act: lipat | cek | ikut | naik. Mengembalikan pesan tolak (null = berhasil).
create or replace function game.ks_pk_do(p_tid bigint, p_k int, p_act text) returns text
language plpgsql as $$
declare t game.kasino_poker_tangan; p game.kasino_poker_pemain; v_need bigint; v_unit bigint; v_amt bigint;
begin
  select * into t from game.kasino_poker_tangan where id = p_tid for update;
  if t.status <> 'jalan' or t.giliran is distinct from p_k then return 'Belum giliranmu, Kapten.'; end if;
  select * into p from game.kasino_poker_pemain where tangan_id = p_tid and kursi = p_k;
  v_need := least(t.bet - p.sc, t.lv - p.c); v_unit := game.ks_pk_unit(t.lv, t.street);
  if p_act = 'ikut' and v_need <= 0 then p_act := 'cek'; end if;
  if p_act = 'cek' and v_need > 0 then return 'Tidak bisa Cek, Kapten. Ikut atau Lipat.'; end if;
  if p_act = 'naik' and (t.raises >= 3 or p.c + (t.bet + v_unit - p.sc) > t.lv) then return 'Tidak bisa Naik lagi di tahap ini.'; end if;
  if p_act = 'lipat' then
    update game.kasino_poker_pemain set f = true, a = true where tangan_id = p_tid and kursi = p_k;
  elsif p_act = 'cek' then
    update game.kasino_poker_pemain set a = true where tangan_id = p_tid and kursi = p_k;
  elsif p_act = 'ikut' then
    if not game.ks_pk_setor(p_tid, p_k, v_need) then
      update game.kasino_poker_pemain set f = true, a = true where tangan_id = p_tid and kursi = p_k; p_act := 'lipat';
    else update game.kasino_poker_pemain set a = true where tangan_id = p_tid and kursi = p_k; end if;
  elsif p_act = 'naik' then
    v_amt := t.bet + v_unit - p.sc;
    if not game.ks_pk_setor(p_tid, p_k, v_amt) then
      update game.kasino_poker_pemain set f = true, a = true where tangan_id = p_tid and kursi = p_k; p_act := 'lipat';
    else
      update game.kasino_poker_tangan set bet = bet + v_unit, raises = raises + 1 where id = p_tid;
      update game.kasino_poker_pemain set a = (kursi = p_k) where tangan_id = p_tid and not f;
    end if;
  else
    return 'Aksi tidak dikenal.';
  end if;
  update game.kasino_poker_tangan set log = (case when jsonb_array_length(log) >= 40 then log - 0 else log end)
         || jsonb_build_array(jsonb_build_object('k', p_k, 'a', p_act, 's', t.street, 'at', game.now_ms())) where id = p_tid;
  perform game.ks_pk_lanjut(p_tid, p_k);
  update game.kasino_poker_meja set versi = versi + 1 where id = t.meja_id;
  return null;
end $$;

-- ---------------------------------------------------------------------
-- Bandar
-- ---------------------------------------------------------------------
create or replace function game.ks_pk_kuat(p_h int[], p_board int[]) returns numeric
language plpgsql immutable as $$
declare a int := game.ks_pk_v(p_h[1]); b int := game.ks_pk_v(p_h[2]); s numeric; cat int; bc int;
begin
  if coalesce(array_length(p_board, 1), 0) < 3 then
    s := (a + b - 4)::numeric / 24 * 0.6 + case when a = b then 0.3 + a::numeric / 14 * 0.1 else 0 end
       + case when p_h[1] / 13 = p_h[2] / 13 then 0.05 else 0 end + case when abs(a - b) = 1 then 0.03 else 0 end;
    return least(1, greatest(0, s));
  end if;
  cat := ((game.ks_pk_best(p_h || p_board) ->> 's')::bigint / 1048576)::int;
  bc := case when array_length(p_board, 1) >= 5 then ((game.ks_pk_best(p_board) ->> 's')::bigint / 1048576)::int else -1 end;
  if cat = bc then return 0.2; end if;   -- tangan hanya dari kartu meja
  s := (array[0.15, 0.5, 0.7, 0.8, 0.85, 0.88, 0.93, 0.97, 1.0])[cat + 1];
  if cat = 1 and greatest(a, b) >= (select max(game.ks_pk_v(x)) from unnest(p_board) x) then s := 0.62; end if;
  return s;
end $$;

create or replace function game.ks_pk_bandar(p_tid bigint) returns void
language plpgsql as $$
declare t game.kasino_poker_tangan; p game.kasino_poker_pemain; s numeric; g text := lower(coalesce(game.cfg('KasinoPokerGaya'), 'seimbang'));
  rt numeric; ct numeric; v_need bigint; v_unit bigint; v_pot bigint; bisa_naik boolean; act text;
begin
  select * into t from game.kasino_poker_tangan where id = p_tid;
  select * into p from game.kasino_poker_pemain where tangan_id = p_tid and kursi = 1;
  v_need := least(t.bet - p.sc, t.lv - p.c); v_unit := game.ks_pk_unit(t.lv, t.street);
  bisa_naik := t.raises < 3 and p.c + (t.bet + v_unit - p.sc) <= t.lv;
  if g = 'pasif' then act := case when v_need > 0 then 'ikut' else 'cek' end;
  else
    s := game.ks_pk_kuat(p.h, t.board);
    select coalesce(sum(c), 0) into v_pot from game.kasino_poker_pemain where tangan_id = p_tid;
    rt := case g when 'hati' then 0.8 when 'berani' then 0.6 else 0.7 end;
    ct := case g when 'hati' then 0.45 when 'berani' then 0.25 else 0.35 end;
    if bisa_naik and (s > rt or random() < 0.1) then act := 'naik';
    elsif v_need <= 0 then act := 'cek';
    elsif s > ct or v_need * 4 <= v_pot then act := 'ikut';
    else act := 'lipat'; end if;
  end if;
  perform game.ks_pk_do(p_tid, 1, act);
end $$;

-- ---------------------------------------------------------------------
-- Mulai tangan & detak meja
-- ---------------------------------------------------------------------
create or replace function game.ks_pk_mulai(p_meja int) returns bigint
language plpgsql as $$
declare m game.kasino_poker_meja; lv bigint; k record; ikut int[] := array[1]; v_no int; v_tid bigint; v_deck int[]; v_btn int;
  v_ante bigint; v_gold bigint; v_rid bigint; i int; v_why text;
begin
  select * into m from game.kasino_poker_meja where id = p_meja;
  lv := game.ks_pk_lv(m.level);
  for k in select * from game.kasino_poker_kursi where meja_id = p_meja order by kursi loop
    v_why := game.ks_pk_layak(k.player_id, lv);
    if v_why is not null or k.seen_at < now() - interval '45 seconds' then
      delete from game.kasino_poker_kursi where meja_id = p_meja and kursi = k.kursi;
      continue;
    end if;
    ikut := ikut || k.kursi;
  end loop;
  if array_length(ikut, 1) < 2 then return null; end if;
  select coalesce(max(no), 0) + 1 into v_no from game.kasino_poker_tangan where meja_id = p_meja;
  select array_agg(x order by random()) into v_deck from generate_series(0, 51) x;
  v_btn := ikut[(v_no - 1) % array_length(ikut, 1) + 1];
  insert into game.kasino_poker_tangan(meja_id, no, lv, deck, di, btn) values (p_meja, v_no, lv, v_deck, 0, v_btn) returning id into v_tid;
  v_ante := (lv * 0.10)::bigint;
  for i in 1..array_length(ikut, 1) loop
    insert into game.kasino_poker_pemain(tangan_id, kursi, player_id, h)
    values (v_tid, ikut[i], case when ikut[i] = 1 then null else (select player_id from game.kasino_poker_kursi where meja_id = p_meja and kursi = ikut[i]) end,
            array[v_deck[i], v_deck[i + array_length(ikut, 1)]]);
  end loop;
  update game.kasino_poker_tangan set di = 2 * array_length(ikut, 1) where id = v_tid;
  -- ante + money trace per kapten
  for k in select * from game.kasino_poker_pemain where tangan_id = v_tid and player_id is not null loop
    select gold into v_gold from game.players where player_id = k.player_id for update;
    insert into game.kasino_round(player_id, ks_day, game_day, game_type, gold_before, bet_amount, payout_amount, net_delta, gold_after,
      edge_applied, client_nonce, status, state_json)
    values (k.player_id, game.ks_day(), game.game_day(), 'poker', v_gold, v_ante, 0, -v_ante, v_gold - v_ante, 0,
      'pk-' || v_tid || '-' || k.kursi, 'pending', jsonb_build_object('meja', p_meja, 'level', m.level, 'tangan', v_tid, 'kursi', k.kursi))
    returning id into v_rid;
    update game.players set gold = gold - v_ante where player_id = k.player_id;
    update game.kasino_poker_pemain set c = v_ante, rid = v_rid where tangan_id = v_tid and kursi = k.kursi;
    perform game.ks_daily_add(k.player_id, game.ks_day(), true, null, null);
  end loop;
  update game.kasino_poker_pemain set c = v_ante where tangan_id = v_tid and kursi = 1;
  perform game.ks_pk_lanjut(v_tid, v_btn);
  update game.kasino_poker_meja set versi = versi + 1, ucap = '{}'::jsonb where id = p_meja;
  return v_tid;
end $$;

create or replace function game.ks_pk_tick(p_meja int) returns void
language plpgsql as $$
declare m game.kasino_poker_meja; t game.kasino_poker_tangan; n int := 0; p game.kasino_poker_pemain; v_need bigint;
begin
  select * into m from game.kasino_poker_meja where id = p_meja for update;
  if not found then return; end if;
  loop
    n := n + 1; exit when n > 80;
    select * into t from game.kasino_poker_tangan where meja_id = p_meja and status = 'jalan';
    if not found then
      exit when not exists (select 1 from game.kasino_poker_kursi where meja_id = p_meja);
      select * into m from game.kasino_poker_meja where id = p_meja;
      exit when m.ended_at is not null and m.ended_at > now() - make_interval(secs => game.cfg_num('KasinoPokerJeda', 5));
      exit when game.ks_pk_mulai(p_meja) is null;
      continue;
    end if;
    if t.giliran is null then perform game.ks_pk_lanjut(t.id, t.btn); continue; end if;
    if t.giliran = 1 then perform game.ks_pk_bandar(t.id); continue; end if;
    -- kapten yang sudah berdiri: lipat
    select * into p from game.kasino_poker_pemain where tangan_id = t.id and kursi = t.giliran;
    if not exists (select 1 from game.kasino_poker_kursi where meja_id = p_meja and player_id = p.player_id) then
      perform game.ks_pk_do(t.id, t.giliran, 'lipat'); continue;
    end if;
    exit when game.now_ms() <= t.deadline;
    v_need := least(t.bet - p.sc, t.lv - p.c);
    update game.kasino_poker_pemain set diam = true where tangan_id = t.id and kursi = t.giliran;
    perform game.ks_pk_do(t.id, t.giliran, case when v_need > 0 then 'lipat' else 'cek' end);
  end loop;
end $$;

-- Berdiri dari kursi (lipat bila sedang di tangan).
create or replace function game.ks_pk_berdiri(p_pid uuid) returns void
language plpgsql as $$
declare k game.kasino_poker_kursi; t game.kasino_poker_tangan;
begin
  select * into k from game.kasino_poker_kursi where player_id = p_pid;
  if not found then return; end if;
  perform 1 from game.kasino_poker_meja where id = k.meja_id for update;
  delete from game.kasino_poker_kursi where player_id = p_pid;
  select * into t from game.kasino_poker_tangan where meja_id = k.meja_id and status = 'jalan';
  if found and exists (select 1 from game.kasino_poker_pemain where tangan_id = t.id and kursi = k.kursi and not f) then
    if t.giliran = k.kursi then perform game.ks_pk_do(t.id, k.kursi, 'lipat');
    else
      update game.kasino_poker_pemain set f = true, a = true where tangan_id = t.id and kursi = k.kursi;
      if (select count(*) from game.kasino_poker_pemain where tangan_id = t.id and not f) <= 1 then perform game.ks_pk_selesai(t.id); end if;
    end if;
  end if;
  update game.kasino_poker_meja set versi = versi + 1 where id = k.meja_id;
  -- meja tambahan yang kosong ditutup
  delete from game.kasino_poker_meja mm where mm.id = k.meja_id and mm.seq > 1
     and not exists (select 1 from game.kasino_poker_kursi where meja_id = mm.id)
     and not exists (select 1 from game.kasino_poker_tangan where meja_id = mm.id and status = 'jalan');
end $$;

create or replace function game.ks_pk_duduk(p_pid uuid, p_level text) returns int
language plpgsql as $$
declare v_lv bigint := game.ks_pk_lv(p_level); v_why text; m game.kasino_poker_meja; v_k int;
begin
  if v_lv is null then raise exception 'Meja tidak dikenal.'; end if;
  if exists (select 1 from game.kasino_poker_kursi where player_id = p_pid) then raise exception 'Kapten sudah duduk di meja Poker.'; end if;
  v_why := game.ks_pk_layak(p_pid, v_lv);
  if v_why is not null then raise exception '%', v_why; end if;
  for m in select * from game.kasino_poker_meja where level = p_level order by seq for update loop
    select k into v_k from generate_series(2, 5) k where not exists (select 1 from game.kasino_poker_kursi where meja_id = m.id and kursi = k) order by k limit 1;
    if v_k is not null then
      insert into game.kasino_poker_kursi(meja_id, kursi, player_id) values (m.id, v_k, p_pid);
      update game.kasino_poker_meja set versi = versi + 1 where id = m.id;
      return m.id;
    end if;
  end loop;
  insert into game.kasino_poker_meja(level, seq) values (p_level, (select coalesce(max(seq), 0) + 1 from game.kasino_poker_meja where level = p_level))
  returning * into m;
  insert into game.kasino_poker_kursi(meja_id, kursi, player_id) values (m.id, 2, p_pid);
  return m.id;
end $$;

-- ---------------------------------------------------------------------
-- Tampilan meja untuk kapten (kartu tertutup lawan hanya saat showdown)
-- ---------------------------------------------------------------------
create or replace function game.ks_pk_view(p_meja int, p_pid uuid) returns jsonb
language plpgsql stable as $$
declare m game.kasino_poker_meja; t game.kasino_poker_tangan; v_seat jsonb := '[]'::jsonb; i int; ks game.kasino_poker_kursi; p game.kasino_poker_pemain;
  v_me int; v_nama text; v_aku jsonb := null; v_need bigint; v_unit bigint; v_pot bigint := 0; v_show boolean; v_h jsonb;
begin
  select * into m from game.kasino_poker_meja where id = p_meja;
  if not found then return null; end if;
  select * into t from game.kasino_poker_tangan where meja_id = p_meja order by id desc limit 1;
  select kursi into v_me from game.kasino_poker_kursi where meja_id = p_meja and player_id = p_pid;
  for i in 1..5 loop
    ks := null; p := null; v_nama := null;
    if i > 1 then select * into ks from game.kasino_poker_kursi where meja_id = p_meja and kursi = i; end if;
    if t.id is not null then select * into p from game.kasino_poker_pemain where tangan_id = t.id and kursi = i; end if;
    if i = 1 then v_nama := 'Bandar';
    elsif ks.player_id is not null then select coalesce(nullif(character_name, ''), username) into v_nama from game.players where player_id = ks.player_id;
    elsif p.player_id is not null then select coalesce(nullif(character_name, ''), username) into v_nama from game.players where player_id = p.player_id; end if;
    v_pot := v_pot + coalesce(p.c, 0);
    v_show := p.kursi is not null and (p.player_id = p_pid or (t.status = 'selesai' and coalesce((t.hasil ->> 'showdown')::boolean, false) and not p.f));
    v_h := case when v_show then to_jsonb(p.h) else null end;
    v_seat := v_seat || jsonb_build_array(jsonb_build_object('k', i, 'nama', v_nama, 'bandar', i = 1, 'me', i = v_me,
      'duduk', i = 1 or ks.player_id is not null, 'main', p.kursi is not null, 'c', coalesce(p.c, 0), 'sc', coalesce(p.sc, 0),
      'f', coalesce(p.f, false), 'penuh', p.kursi is not null and p.c >= t.lv, 'h', v_h, 'idle', coalesce(ks.idle, 0)));
  end loop;
  if t.id is not null and t.status = 'jalan' and t.giliran = v_me then
    select * into p from game.kasino_poker_pemain where tangan_id = t.id and kursi = v_me;
    v_need := least(t.bet - p.sc, t.lv - p.c); v_unit := game.ks_pk_unit(t.lv, t.street);
    v_aku := jsonb_build_object('cek', v_need <= 0, 'ikut', greatest(0, v_need),
      'naik', case when t.raises < 3 and p.c + (t.bet + v_unit - p.sc) <= t.lv then t.bet + v_unit - p.sc end);
  end if;
  return jsonb_build_object('meja', m.id, 'level', m.level, 'seq', m.seq, 'lv', game.ks_pk_lv(m.level), 'versi', m.versi,
    'saya', v_me, 'kursi', v_seat, 'now', game.now_ms(), 'ucap', m.ucap,
    'tangan', case when t.id is null then null else jsonb_build_object('id', t.id, 'no', t.no, 'status', t.status, 'street', t.street,
      'board', to_jsonb(t.board), 'pot', v_pot, 'bet', t.bet, 'raises', t.raises, 'giliran', t.giliran, 'deadline', t.deadline, 'btn', t.btn,
      'unit', game.ks_pk_unit(t.lv, t.street), 'log', t.log, 'hasil', t.hasil,
      'mulaiLagi', case when t.status = 'selesai' then (extract(epoch from t.ended_at) * 1000)::bigint + (game.cfg_num('KasinoPokerJeda', 5) * 1000)::bigint end) end,
    'aku', v_aku);
end $$;

-- Daftar meja untuk lobi Poker
create or replace function game.ks_pk_lobi(p_pid uuid) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'duduk', (select jsonb_build_object('meja', meja_id, 'kursi', kursi) from game.kasino_poker_kursi where player_id = p_pid),
    'meja', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'level', m.level, 'seq', m.seq, 'lv', game.ks_pk_lv(m.level),
      'pemain', coalesce((select jsonb_agg(coalesce(nullif(p.character_name, ''), p.username) order by k.kursi)
                  from game.kasino_poker_kursi k join game.players p on p.player_id = k.player_id where k.meja_id = m.id), '[]'::jsonb),
      'jalan', exists (select 1 from game.kasino_poker_tangan where meja_id = m.id and status = 'jalan'))
      order by array_position(array['perunggu', 'perak', 'emas'], m.level), m.seq) from game.kasino_poker_meja m), '[]'::jsonb),
    'rake', game.cfg_num('KasinoRakePoker', 0.03) * 100, 'detik', game.ks_pk_detik())
$$;

-- Poll meja kapten (detak + tampilan)
create or replace function game.ks_pk_poll(p_pid uuid) returns jsonb
language plpgsql as $$
declare v_meja int;
begin
  select meja_id into v_meja from game.kasino_poker_kursi where player_id = p_pid;
  if v_meja is null then return null; end if;
  update game.kasino_poker_kursi set seen_at = now() where player_id = p_pid;
  perform game.ks_pk_tick(v_meja);
  return game.ks_pk_view(v_meja, p_pid);
end $$;

-- Ronde aktif / kursi poker diselesaikan saat berlayar (menggantikan versi 0141).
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
  if p_force then perform game.ks_pk_berdiri(p_pid); end if;
  return v;
end $$;

-- ---------------------------------------------------------------------
-- Status lobi (menggantikan versi 0142): + Poker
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
    'bj', v_bj, 'kerang', v_kr, 'terjun', jsonb_build_object('tabel', game.ks_tj_tabel()), 'turtle', v_tr, 'catatan', v_log,
    'poker', game.ks_pk_lobi(p_pid));
end $$;

-- ---------------------------------------------------------------------
-- API pemain (menggantikan versi 0142): + Poker
--   ['pk']                         detak + tampilan meja kapten
--   ['pkduduk', 'perunggu'|'perak'|'emas']     ['pkberdiri']
--   ['pkaksi', tanganId, 'lipat'|'cek'|'ikut'|'naik']     ['pkucap', 0..3]
-- ---------------------------------------------------------------------
create or replace function public.api_kasino(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_act text := lower(coalesce(game.arg(a, 0), 'status')); v_pid uuid; v_nonce text; r game.kasino_round; v_out jsonb;
  v_meja int; v_k int; v_t game.kasino_poker_tangan; v_msg text;
begin
  v_pid := (game.me(true)).player_id;
  perform game.ks_bj_expire(v_pid);
  perform game.ks_tr_settle(v_pid);
  if v_act = 'status' then return jsonb_build_object('kasino', game.ks_status(v_pid)); end if;

  -- ----- Poker -----
  if v_act = 'pk' then
    return jsonb_build_object('pk', game.ks_pk_poll(v_pid), 'newGold', (select gold from game.players where player_id = v_pid));
  elsif v_act = 'pkduduk' then
    v_meja := game.ks_pk_duduk(v_pid, lower(coalesce(game.arg(a, 1), '')));
    return jsonb_build_object('pk', game.ks_pk_poll(v_pid), 'kasino', game.ks_status(v_pid),
      'newGold', (select gold from game.players where player_id = v_pid));
  elsif v_act = 'pkberdiri' then
    perform game.ks_pk_berdiri(v_pid);
    return jsonb_build_object('pk', null, 'kasino', game.ks_status(v_pid), 'newGold', (select gold from game.players where player_id = v_pid));
  elsif v_act = 'pkaksi' then
    select meja_id, kursi into v_meja, v_k from game.kasino_poker_kursi where player_id = v_pid;
    if v_meja is null then raise exception 'Kapten belum duduk di meja Poker.'; end if;
    perform 1 from game.kasino_poker_meja where id = v_meja for update;
    update game.kasino_poker_kursi set seen_at = now() where player_id = v_pid;
    select * into v_t from game.kasino_poker_tangan where meja_id = v_meja and status = 'jalan';
    if v_t.id is null or v_t.id <> game.arg_int(a, 1) then
      v_msg := 'Tangan ini sudah selesai, Kapten.';
    else
      v_msg := game.ks_pk_do(v_t.id, v_k, lower(coalesce(game.arg(a, 2), '')));
    end if;
    perform game.ks_pk_tick(v_meja);
    return jsonb_build_object('pk', game.ks_pk_view(v_meja, v_pid), 'tolak', v_msg, 'newGold', (select gold from game.players where player_id = v_pid));
  elsif v_act = 'pkucap' then
    select meja_id, kursi into v_meja, v_k from game.kasino_poker_kursi where player_id = v_pid;
    if v_meja is null then raise exception 'Kapten belum duduk di meja Poker.'; end if;
    update game.kasino_poker_meja set ucap = ucap || jsonb_build_object(v_k::text, jsonb_build_object('i', least(3, greatest(0, game.arg_int(a, 1)::int)), 'at', game.now_ms())),
           versi = versi + 1 where id = v_meja;
    return jsonb_build_object('pk', game.ks_pk_poll(v_pid));
  end if;

  if v_act in ('dadu', 'slot', 'roulette', 'bj', 'kerang', 'terjun', 'turtle') then
    v_nonce := left(coalesce(game.arg(a, case v_act when 'kerang' then 3 when 'terjun' then 4 when 'turtle' then 4 else 2 end), ''), 64);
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
-- GM: api_gmPoker(['status'] | ['rake', persen 0..10, catatan] | ['gaya', hati|seimbang|berani|pasif, catatan])
-- ---------------------------------------------------------------------
create or replace function public.api_gmPoker(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_id uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), 'status')); v_new numeric; v_note text; v_g text;
begin
  if not game.is_gm(v_id) then raise exception 'Perintah ini khusus GM.'; end if;
  if v_act = 'rake' then
    begin v_new := round((game.arg(a, 1))::numeric / 100, 4); exception when others then v_new := null; end;
    if v_new is null or v_new < 0 or v_new > 0.10 then raise exception 'Rake harus antara 0%% dan 10%%.'; end if;
    v_note := btrim(coalesce(game.arg(a, 2), ''));
    if length(v_note) < 3 then raise exception 'Isi catatan perubahan (alasan) dulu.'; end if;
    insert into game.kasino_edge_audit(gm_id, game_type, old_edge, new_edge, note)
    values (v_id, 'poker', game.cfg_num('KasinoRakePoker', 0.03), v_new, left('Rake: ' || v_note, 300));
    perform game.cfg_set('KasinoRakePoker', v_new::text);
  elsif v_act = 'gaya' then
    v_g := lower(coalesce(game.arg(a, 1), ''));
    if v_g not in ('hati', 'seimbang', 'berani', 'pasif') then raise exception 'Gaya Bandar: hati, seimbang, berani, atau pasif.'; end if;
    v_note := btrim(coalesce(game.arg(a, 2), ''));
    if length(v_note) < 3 then raise exception 'Isi catatan perubahan (alasan) dulu.'; end if;
    perform game.cfg_set('KasinoPokerGaya', v_g);
    perform game.log(v_id, 'GM Kasino: gaya Bandar Poker = ' || v_g || ' (' || left(v_note, 200) || ').');
  elsif v_act <> 'status' then
    raise exception 'Aksi tidak dikenal.';
  end if;
  return jsonb_build_object('rake', game.cfg_num('KasinoRakePoker', 0.03) * 100, 'gaya', coalesce(game.cfg('KasinoPokerGaya'), 'seimbang'),
    'meja', (select coalesce(jsonb_agg(jsonb_build_object('level', m.level, 'seq', m.seq,
               'kursi', (select count(*) from game.kasino_poker_kursi where meja_id = m.id),
               'tangan', (select count(*) from game.kasino_poker_tangan where meja_id = m.id and status = 'selesai'))
               order by m.level, m.seq), '[]'::jsonb) from game.kasino_poker_meja m),
    -- bersih Bandar hari ini (WIB) = -(bersih kapten); rake termasuk
    'hariIni', (select jsonb_build_object('tangan', count(distinct (state_json ->> 'tangan')), 'kapten', count(distinct player_id),
                  'bandar', -coalesce(sum(net_delta), 0), 'rake', coalesce(sum((state_json ->> 'rake')::bigint), 0))
                from game.kasino_round where game_type = 'poker' and status = 'settled' and ks_day = game.ks_day()));
end $$;
select game.expose('api_gmpoker');
