-- =====================================================================
-- 0229 · S6 enam mini game (kerangka mg_session 0105 + jeda 0228)
--   tupai  Bisik Tupai     : ulangi deret rune ('deret'), atau coret kata tambahan ('bumbu')
--   batu   Timbang Batu    : taruh semua batu di dua piring; selisih tak boleh lewat batas, akhirnya harus sama
--   tali   Jalin Tali      : hubungkan ujung sewarna, tidak bersilang, semua petak terisi (papan ber-solusi tunggal)
--   kadet  Lempar Tombak   : lima lemparan ke sasaran terbang; angin dan waktu terbang tombak diperhitungkan
--   pesta  Pesta Einherjar : tiga tungku, pesanan berdatangan, 45 detik
--   sumur  Sumur Mimir     : tebak kata lima huruf, enam kesempatan (dinilai per tebakan lewat api_s6)
--   Soal dibuat server, hasil dihitung ulang server dari catatan langkah. Isi params.rahasia tidak dikirim ke klien.
--   Gagal = jeda S6JedaMenit untuk permainan + preset itu. Izin 'quest' lewat hook s6_mg_izin (fase cerita). 'trial' = GM.
--   Pembungkus (akhiran _s6): s5_mg_izin, s5_mg_efek, api_mg_start, api_s6. Aman diulang.
-- =====================================================================
create or replace function game.s6_mg_jenis(p_kind text) returns boolean
language sql immutable as $$ select coalesce(p_kind in ('tupai', 'batu', 'tali', 'kadet', 'pesta'), false) $$;

create or replace function game.s6_acak(a jsonb) returns jsonb
language sql volatile as $$ select coalesce(jsonb_agg(v order by random()), '[]'::jsonb) from jsonb_array_elements(a) v $$;

-- Bilangan bulat dari catatan klien; bukan bilangan bulat = null
create or replace function game.s6_int(v jsonb) returns int
language sql immutable as $$ select case when jsonb_typeof(v) = 'number' and (v #>> '{}') ~ '^-?[0-9]{1,8}$' then (v #>> '{}')::int end $$;

-- ---------------------------------------------------------------------
-- 1. Bisik Tupai
-- ---------------------------------------------------------------------
create or replace function game.s6_bumbu(p_preset text) returns jsonb
language sql immutable as $$
  -- kata bertanda 1 = tambahan si tupai. Fase cerita menambah preset lewat definisi ulang.
  select case when p_preset = 'bumbu_uji' then
    '[["Badai",0],["paling",1],["ganas",1],["datang",0],["sambil",1],["bernyanyi",1],["dari",0],["utara",0],["bawakan",1],["kacang",1],["Turunkan",0],["layar",0],["kalau",1],["berani",1]]'::jsonb end
$$;
create or replace function game.mg_tupai_build(p_pid uuid, p_ctx text, p_preset text, p_assist int) returns jsonb
language plpgsql volatile as $$
declare b jsonb := game.s6_bumbu(p_preset); r jsonb; v_maks int; v_seq jsonb;
begin
  if b is not null then
    return jsonb_build_object('mode', 'bumbu', 'max_ms', 90000, 'min_total_ms', 3000,
      'kata', (select jsonb_agg(x -> 0 order by i) from jsonb_array_elements(b) with ordinality t(x, i)),
      'banyak', (select count(*) from jsonb_array_elements(b) x where (x ->> 1) = '1'),
      'rahasia', (select jsonb_agg(i - 1 order by i) from jsonb_array_elements(b) with ordinality t(x, i) where (x ->> 1) = '1'));
  end if;
  r := case p_preset when 'deret_sulit' then '[5,6,7,8]'::jsonb else '[4,5,6,7]'::jsonb end;
  if p_assist > 0 then r := r - 3; end if;
  v_maks := (r ->> -1)::int;
  select jsonb_agg(game.rand_int(0, 5)) into v_seq from generate_series(1, v_maks);
  return jsonb_build_object('mode', 'deret', 'ronde', r, 'seq', v_seq, 'nada', case when p_assist >= 30 then 760 when p_assist > 0 then 660 else 560 end,
    'max_ms', 150000, 'min_total_ms', 8000);
end $$;
create or replace function game.mg_tupai_judge(p_params jsonb, p_log jsonb, p_elapsed bigint) returns jsonb
language plpgsql stable as $$
declare i int; n int; v_ok int := 0; v_u jsonb := p_log -> 'ulang';
begin
  if p_params ->> 'mode' = 'bumbu' then
    if jsonb_typeof(p_log -> 'coret') is distinct from 'array' then raise exception 'Catatan permainan tidak sah.'; end if;
    return jsonb_build_object('won', (select coalesce(jsonb_agg(distinct x), '[]'::jsonb) from jsonb_array_elements(p_log -> 'coret') x)
      = (select jsonb_agg(distinct x) from jsonb_array_elements(p_params -> 'rahasia') x));
  end if;
  if jsonb_typeof(v_u) is distinct from 'array' then raise exception 'Catatan permainan tidak sah.'; end if;
  for i in 0 .. jsonb_array_length(p_params -> 'ronde') - 1 loop
    n := (p_params -> 'ronde' ->> i)::int;
    exit when (v_u -> i) is distinct from (select jsonb_agg(v order by o) from jsonb_array_elements(p_params -> 'seq') with ordinality t(v, o) where o <= n);
    v_ok := v_ok + 1;
  end loop;
  return jsonb_build_object('won', v_ok = jsonb_array_length(p_params -> 'ronde'), 'ronde', v_ok);
end $$;

-- ---------------------------------------------------------------------
-- 2. Timbang Batu. Soal dibangun dari urutan taruh yang sah, jadi selalu bisa diselesaikan.
-- ---------------------------------------------------------------------
create or replace function game.mg_batu_build(p_pid uuid, p_ctx text, p_preset text, p_assist int) returns jsonb
language plpgsql volatile as $$
declare n int := case when p_assist >= 30 then 5 when p_assist > 0 then 6 else 7 end; v_b int := 8; d int; w int; i int; a jsonb;
begin
  loop
    d := 0; a := '[]'::jsonb;
    for i in 1 .. n - 1 loop w := game.rand_int(1, v_b); a := a || to_jsonb(w); d := abs(d - w); end loop;   -- selalu ke piring yang lebih ringan
    exit when d between 1 and v_b;
  end loop;
  return jsonb_build_object('batu', game.s6_acak(a || to_jsonb(d)), 'batas', v_b, 'langkah', n + 4, 'max_ms', 180000, 'min_total_ms', 3000);
end $$;
create or replace function game.mg_batu_judge(p_params jsonb, p_log jsonb, p_elapsed bigint) returns jsonb
language plpgsql stable as $$
declare n int := jsonb_array_length(p_params -> 'batu'); s int[] := array_fill(0, array[n]); q jsonb; b int; v_s int; d int := 0; k int := 0; i int;
begin
  if jsonb_typeof(p_log -> 'taruh') is distinct from 'array' then raise exception 'Catatan permainan tidak sah.'; end if;
  for q in select value from jsonb_array_elements(p_log -> 'taruh') with ordinality t(value, o) order by o loop
    b := game.s6_int(q -> 0); v_s := game.s6_int(q -> 1); k := k + 1;
    if b is null or b < 0 or b >= n or v_s is null or v_s not in (-1, 1) or s[b + 1] = v_s then raise exception 'Catatan permainan tidak sah.'; end if;
    exit when k > (p_params ->> 'langkah')::int;
    s[b + 1] := v_s; d := 0;
    for i in 1 .. n loop d := d + s[i] * (p_params -> 'batu' ->> (i - 1))::int; end loop;
    if abs(d) > (p_params ->> 'batas')::int then return jsonb_build_object('won', false, 'tumpah', true, 'langkah', k); end if;
  end loop;
  return jsonb_build_object('won', k <= (p_params ->> 'langkah')::int and d = 0 and not (0 = any (s)), 'langkah', k);
end $$;

-- ---------------------------------------------------------------------
-- 3. Jalin Tali. Tiap papan sudah dipastikan punya tepat satu jawaban; server memutar, mencerminkan, dan menukar warnanya.
-- ---------------------------------------------------------------------
create or replace function game.s6_papan_tali(p_n int) returns jsonb
language sql immutable as $$ select '{"5":[[[0,15],[20,6],[4,22],[11,7]],[[0,19],[24,18],[16,4],[9,7]],[[0,13],[8,5],[12,19],[18,16]],[[4,17],[20,24],[6,18],[13,11]],[[4,2],[5,1],[16,18],[12,3]],[[4,6],[2,9],[16,12],[19,23]],[[0,10],[4,20],[21,24],[13,23]],[[24,0],[20,10],[1,4],[3,13]]],
    "6":[[[30,26],[32,17],[24,11],[27,20],[14,21]],[[0,23],[10,35],[34,6],[14,12],[25,27]],[[5,32],[34,23],[0,10],[31,12],[14,30]],[[30,3],[2,14],[8,19],[4,34],[10,28]],[[5,0],[4,19],[25,10],[14,9],[22,27]],[[0,19],[12,1],[25,8],[17,4],[28,15]],[[0,30],[10,12],[16,18],[19,14],[15,20]],[[0,8],[3,16],[10,6],[12,30],[28,24]]],
    "7":[[[0,28],[35,43],[21,32],[38,24],[1,6],[5,2]],[[42,8],[37,28],[29,24],[12,9],[27,41],[40,34]],[[0,2],[36,1],[9,12],[48,34],[27,40],[33,39]],[[0,42],[35,37],[6,4],[9,5],[22,24],[19,40]],[[48,35],[42,23],[36,15],[8,16],[6,20],[13,33]],[[48,0],[1,22],[12,36],[18,26],[43,35],[31,39]],[[6,39],[19,41],[32,5],[45,48],[36,8],[22,16]],[[42,0],[6,47],[37,27],[40,46],[13,9],[24,26]]]}'::jsonb -> p_n::text $$;
create or replace function game.mg_tali_build(p_pid uuid, p_ctx text, p_preset text, p_assist int) returns jsonb
language plpgsql volatile as $$
declare n int := case p_preset when 'sulit' then 7 when 'mudah' then 5 else 6 end; p jsonb; v_t int := game.rand_int(0, 7); v_u jsonb;
begin
  if p_assist >= 30 and n > 5 then n := n - 1; end if;
  p := game.s6_papan_tali(n); p := p -> (game.rand_int(1, jsonb_array_length(p)) - 1);
  select jsonb_agg(jsonb_build_array(game.s6_putar(n, (u ->> 0)::int, v_t), game.s6_putar(n, (u ->> 1)::int, v_t))) into v_u from jsonb_array_elements(p) u;
  return jsonb_build_object('n', n, 'ujung', game.s6_acak(v_u), 'max_ms', (case n when 5 then 75000 when 6 then 105000 else 150000 end) * (100 + p_assist) / 100, 'min_total_ms', 3000);
end $$;
create or replace function game.s6_putar(n int, c int, t int) returns int
language plpgsql immutable as $$
declare x int := c % n; y int := c / n; z int; i int;
begin
  if t >= 4 then x := n - 1 - x; end if;
  for i in 1 .. t % 4 loop z := x; x := n - 1 - y; y := z; end loop;
  return y * n + x;
end $$;
create or replace function game.mg_tali_judge(p_params jsonb, p_log jsonb, p_elapsed bigint) returns jsonb
language plpgsql stable as $$
declare n int := (p_params ->> 'n')::int; v_j jsonb := p_log -> 'jalur'; v_pakai int[] := '{}'; i int; k int; c int; l int; j jsonb; u jsonb;
begin
  if jsonb_typeof(v_j) is distinct from 'array' then raise exception 'Catatan permainan tidak sah.'; end if;
  if p_elapsed > (p_params ->> 'max_ms')::bigint + 6000 or jsonb_array_length(v_j) <> jsonb_array_length(p_params -> 'ujung') then return '{"won":false}'::jsonb; end if;
  for i in 0 .. jsonb_array_length(v_j) - 1 loop
    j := v_j -> i; u := p_params -> 'ujung' -> i;
    if jsonb_typeof(j) is distinct from 'array' or jsonb_array_length(j) < 2 or jsonb_array_length(j) > n * n then return '{"won":false}'::jsonb; end if;
    if not ((j -> 0 = u -> 0 and j -> -1 = u -> 1) or (j -> 0 = u -> 1 and j -> -1 = u -> 0)) then return '{"won":false}'::jsonb; end if;
    l := null;
    for k in 0 .. jsonb_array_length(j) - 1 loop
      c := game.s6_int(j -> k);
      if c is null or c < 0 or c >= n * n or c = any (v_pakai) then return '{"won":false}'::jsonb; end if;
      if l is not null and abs(c % n - l % n) + abs(c / n - l / n) <> 1 then return '{"won":false}'::jsonb; end if;
      v_pakai := v_pakai || c; l := c;
    end loop;
  end loop;
  return jsonb_build_object('won', cardinality(v_pakai) = n * n, 'isi', cardinality(v_pakai));
end $$;

-- ---------------------------------------------------------------------
-- 4. Lempar Tombak. Bidang 1000 x 1000. Sasaran bolak-balik di x 120..880; tombak terbang 'terbang' ms dan digeser angin.
-- ---------------------------------------------------------------------
create or replace function game.s6_kadet_x(p_x0 int, p_v int, p_t int) returns int
language sql immutable as $$
  select 120 + case when f < 760 then f else 1520 - f end from (select ((p_x0 + (p_v::bigint * p_t / 1000)) % 1520)::int f) q
$$;
create or replace function game.mg_kadet_build(p_pid uuid, p_ctx text, p_preset text, p_assist int) returns jsonb
language plpgsql volatile as $$
declare a jsonb := '[]'::jsonb; i int; w int; v_cepat int := case p_preset when 'sel' then 190 else 150 end;
begin
  for i in 0 .. 4 loop
    w := game.rand_int(1, 5) * (case when random() < 0.5 then -1 else 1 end);
    if i = 0 then w := sign(w) * 1; end if;
    a := a || jsonb_build_array(jsonb_build_object('x', game.rand_int(0, 1519), 'y', game.rand_int(240, 560), 'v', v_cepat + i * 25 + game.rand_int(0, 40), 'a', w));
  end loop;
  return jsonb_build_object('sasaran', a, 'perlu', 3, 'r', 78 + p_assist, 'dorong', 34, 'terbang', 700, 'giliran_ms', 9000, 'max_ms', 90000, 'min_total_ms', 3500);
end $$;
create or replace function game.mg_kadet_judge(p_params jsonb, p_log jsonb, p_elapsed bigint) returns jsonb
language plpgsql stable as $$
declare i int; q jsonb; s jsonb; t int; x int; y int; dx int; dy int; v_kena int := 0; r int := (p_params ->> 'r')::int; v_h jsonb := '[]'::jsonb;
begin
  if jsonb_typeof(p_log -> 'lempar') is distinct from 'array' then raise exception 'Catatan permainan tidak sah.'; end if;
  for i in 0 .. least(jsonb_array_length(p_log -> 'lempar'), jsonb_array_length(p_params -> 'sasaran')) - 1 loop
    q := p_log -> 'lempar' -> i; s := p_params -> 'sasaran' -> i;
    if jsonb_typeof(q) = 'null' then v_h := v_h || 'false'::jsonb; continue; end if;   -- giliran habis tanpa melempar
    t := game.s6_int(q -> 0); x := game.s6_int(q -> 1); y := game.s6_int(q -> 2);
    if t is null or x is null or y is null or t < 0 or t > (p_params ->> 'giliran_ms')::int or x not between 0 and 1000 or y not between 0 and 1000 then raise exception 'Catatan permainan tidak sah.'; end if;
    dx := x + (s ->> 'a')::int * (p_params ->> 'dorong')::int - game.s6_kadet_x((s ->> 'x')::int, (s ->> 'v')::int, t + (p_params ->> 'terbang')::int);
    dy := y - (s ->> 'y')::int;
    if dx * dx + dy * dy <= r * r then v_kena := v_kena + 1; v_h := v_h || 'true'::jsonb; else v_h := v_h || 'false'::jsonb; end if;
  end loop;
  return jsonb_build_object('won', v_kena >= (p_params ->> 'perlu')::int, 'kena', v_kena, 'rinci', v_h);
end $$;

-- ---------------------------------------------------------------------
-- 5. Pesta Einherjar. Tungku i hanya memasak hidangan i. Ketuk tungku kosong = masak; ketuk tamu = sajikan dari tungku yang matang.
-- ---------------------------------------------------------------------
create or replace function game.mg_pesta_build(p_pid uuid, p_ctx text, p_preset text, p_assist int) returns jsonb
language plpgsql volatile as $$
declare a jsonb := '[]'::jsonb; i int; h int; l1 int := -1; l2 int := -1;
begin
  for i in 0 .. 13 loop
    loop h := game.rand_int(0, 2); exit when not (h = l1 and h = l2); end loop;   -- tidak pernah tiga pesanan sama berturut-turut
    l2 := l1; l1 := h;
    a := a || jsonb_build_array(jsonb_build_object('t', 1200 + i * 2600, 'h', h));
  end loop;
  return jsonb_build_object('tamu', a, 'masak', '[1700,2500,3300]'::jsonb, 'gosong', 5200, 'sabar', 9000 + p_assist * 40, 'perlu', case when p_assist >= 30 then 8 when p_assist > 0 then 9 else 10 end,
    'kursi', 4, 'max_ms', 45000, 'min_total_ms', 15000);
end $$;
create or replace function game.mg_pesta_judge(p_params jsonb, p_log jsonb, p_elapsed bigint) returns jsonb
language plpgsql stable as $$
declare q jsonb; a text; k int; t int; v_l int := 0; m int[] := array[-1, -1, -1]; v_s boolean[] := array_fill(false, array[14]); v_n int := 0; h int; c jsonb; g int := (p_params ->> 'gosong')::int;
begin
  if jsonb_typeof(p_log -> 'aksi') is distinct from 'array' or jsonb_array_length(p_log -> 'aksi') > 400 then raise exception 'Catatan permainan tidak sah.'; end if;
  for q in select value from jsonb_array_elements(p_log -> 'aksi') with ordinality x(value, o) order by o loop
    t := game.s6_int(q -> 0); a := q ->> 1; k := game.s6_int(q -> 2);
    if t is null or k is null or k < 0 or t < v_l or t > (p_params ->> 'max_ms')::int then raise exception 'Catatan permainan tidak sah.'; end if;
    v_l := t;
    if a = 'k' and k < 3 then
      if m[k + 1] < 0 then m[k + 1] := t;
      elsif t > m[k + 1] + (p_params -> 'masak' ->> k)::int + g then m[k + 1] := -1; end if;   -- gosong: dibersihkan
    elsif a = 'p' and k < jsonb_array_length(p_params -> 'tamu') then
      c := p_params -> 'tamu' -> k; h := (c ->> 'h')::int;
      if not v_s[k + 1] and t between (c ->> 't')::int and (c ->> 't')::int + (p_params ->> 'sabar')::int
         and m[h + 1] >= 0 and t between m[h + 1] + (p_params -> 'masak' ->> h)::int and m[h + 1] + (p_params -> 'masak' ->> h)::int + g then
        v_s[k + 1] := true; v_n := v_n + 1; m[h + 1] := -1;
      end if;
    else raise exception 'Catatan permainan tidak sah.'; end if;
  end loop;
  if v_l > p_elapsed + 3000 then raise exception 'Catatan permainan tidak sah.'; end if;
  return jsonb_build_object('won', v_n >= (p_params ->> 'perlu')::int, 'tersaji', v_n);
end $$;

-- ---------------------------------------------------------------------
-- 6. Sumur Mimir (kata tidak pernah dikirim sebelum selesai)
-- ---------------------------------------------------------------------
create table if not exists game.s6_sumur (
  player_id uuid not null references game.players(player_id) on update cascade on delete cascade,
  kode      text not null,
  kata      text not null,
  tebakan   jsonb not null default '[]'::jsonb,
  selesai   boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (player_id, kode)
);
alter table game.s6_sumur enable row level security;
revoke all on game.s6_sumur from public, anon, authenticated;

create or replace function game.s6_sumur_bank() returns text[]
language sql immutable as $$ select array['LAYAR','OMBAK','KAPAL','PULAU','ANGIN','BADAI','KABUT','PETIR','HUJAN','PASIR','BUMBU','GARAM','BERAS','TIMAH','PERAK','MALAM','SIANG','FAJAR','SENJA','BULAN','CINTA','RINDU','JANJI','SABAR','TEMAN','RUMAH','JALAN','PINTU','KUNCI','SURAT','TINTA','SUARA','PANAH','BUSUR','ELANG','UDANG','PENYU','TIRAM','KARAM','LABUH','MUARA','TELUK','HUTAN','POHON','BUNGA','BENIH','PANEN','PASAR','UTARA','TIMUR','BARAT','DEKAT','DALAM','GELAP','TIANG','TOPAN','DARAT','PUTIH','MERAH','HITAM','TANAH','EMBUN','SALJU','LAMPU','GELAS','RAGAM','BADAN','KAWAN','LAWAN','TAMAN','TAHTA','PESTA'] $$;
create or replace function game.s6_sumur_acak() returns text
language sql volatile as $$ select k from unnest(game.s6_sumur_bank()) k where length(k) = 5 order by random() limit 1 $$;
-- Warna tiap huruf: 2 = tepat, 1 = ada di tempat lain, 0 = tidak ada. Huruf kembar dihitung sesuai jumlahnya.
create or replace function game.s6_sumur_nilai(p_kata text, p_tebak text) returns jsonb
language plpgsql immutable as $$
declare w int[] := array[0, 0, 0, 0, 0]; v_sisa text := ''; i int; p int;
begin
  for i in 1 .. 5 loop if substr(p_kata, i, 1) = substr(p_tebak, i, 1) then w[i] := 2; else v_sisa := v_sisa || substr(p_kata, i, 1); end if; end loop;
  for i in 1 .. 5 loop
    continue when w[i] = 2; p := strpos(v_sisa, substr(p_tebak, i, 1));
    if p > 0 then w[i] := 1; v_sisa := overlay(v_sisa placing '' from p for 1); end if;
  end loop;
  return to_jsonb(w);
end $$;
-- Kata untuk satu kode; null = tidak boleh. Fase cerita mendefinisikan ulang.
create or replace function game.s6_sumur_kata(p_pid uuid, p_kode text) returns text
language plpgsql volatile as $$ begin if p_kode = 'uji' and game.is_gm(p_pid) then return game.s6_sumur_acak(); end if; return null; end $$;
create or replace function game.s6_sumur_efek(p_pid uuid, p_kode text) returns jsonb
language sql as $$ select '{}'::jsonb $$;
create or replace function game.s6_sumur_view(p_pid uuid, p_kode text) returns jsonb
language sql stable as $$
  select jsonb_build_object('kode', kode, 'tebakan', tebakan, 'selesai', selesai, 'maks', 6, 'jeda', game.s6_jeda_sisa(p_pid, 'mg:sumur:' || kode))
    || case when selesai then jsonb_build_object('kata', kata) else '{}'::jsonb end
  from game.s6_sumur where player_id = p_pid and kode = p_kode
$$;
create or replace function game.s6_sumur_act(p_pid uuid, p_act text, p_kode text, p_tebak text) returns jsonb
language plpgsql as $$
declare w text; s game.s6_sumur; v jsonb; n int;
begin
  if p_kode !~ '^[a-z0-9_]{1,24}$' then raise exception 'Aksi tidak dikenal.'; end if;
  perform 1 from game.players where player_id = p_pid for update;
  w := game.s6_sumur_kata(p_pid, p_kode); if w is null then raise exception 'Aksi tidak dikenal.'; end if;
  insert into game.s6_sumur(player_id, kode, kata) values (p_pid, p_kode, w) on conflict do nothing;
  if p_kode = 'uji' and p_act = 'sumur' then   -- GM: selesai = kata baru saat dibuka lagi
    update game.s6_sumur set kata = w, tebakan = '[]'::jsonb, selesai = false where player_id = p_pid and kode = p_kode and selesai;
  end if;
  if p_act = 'sumur' then return game.s6_sumur_view(p_pid, p_kode); end if;
  select * into s from game.s6_sumur where player_id = p_pid and kode = p_kode for update;
  if s.selesai or game.s6_jeda_sisa(p_pid, 'mg:sumur:' || p_kode) > 0 then return game.s6_sumur_view(p_pid, p_kode); end if;
  p_tebak := upper(trim(coalesce(p_tebak, '')));
  if p_tebak !~ '^[A-Z]{5}$' then raise exception 'Kata harus lima huruf, Kapten.'; end if;
  v := s.tebakan || jsonb_build_array(jsonb_build_object('k', p_tebak, 'w', game.s6_sumur_nilai(s.kata, p_tebak))); n := jsonb_array_length(v);
  if p_tebak = s.kata then
    update game.s6_sumur set tebakan = v, selesai = true, updated_at = now() where player_id = p_pid and kode = p_kode;
    return game.s6_sumur_view(p_pid, p_kode) || jsonb_build_object('benar', true, 'efek', game.s6_sumur_efek(p_pid, p_kode));
  end if;
  if n >= 6 then   -- enam kali salah: air keruh, mulai dari awal sesudah jeda (katanya tetap)
    update game.s6_sumur set tebakan = '[]'::jsonb, updated_at = now() where player_id = p_pid and kode = p_kode;
    perform game.s6_jeda_pasang(p_pid, 'mg:sumur:' || p_kode);
    return game.s6_sumur_view(p_pid, p_kode) || jsonb_build_object('gagal', true, 'tebakan', v);
  end if;
  update game.s6_sumur set tebakan = v, updated_at = now() where player_id = p_pid and kode = p_kode;
  return game.s6_sumur_view(p_pid, p_kode);
end $$;

-- ---------------------------------------------------------------------
-- 7. Pembungkus: izin, efek, rahasia tidak ikut terkirim, api_s6
-- ---------------------------------------------------------------------
-- Izin & kemenangan konteks 'quest'. Fase cerita mendefinisikan ulang keduanya.
create or replace function game.s6_mg_izin(p_pid uuid, p_kind text, p_preset text, p_step int) returns text
language sql stable as $$ select 'Belum ada yang menunggu di sini, Kapten.'::text $$;
create or replace function game.s6_mg_menang(p_pid uuid, p_s game.mg_session) returns jsonb
language sql as $$ select '{}'::jsonb $$;

do $$
begin
  drop function if exists game.s5_mg_izin_s6(uuid, text, text, text, int);
  alter function game.s5_mg_izin(uuid, text, text, text, int) rename to s5_mg_izin_s6;
  drop function if exists game.s5_mg_efek_s6(uuid, game.mg_session, boolean);
  alter function game.s5_mg_efek(uuid, game.mg_session, boolean) rename to s5_mg_efek_s6;
  drop function if exists game.api_mg_start_s6(jsonb);
  alter function public.api_mg_start(jsonb) rename to api_mg_start_s6;
  alter function public.api_mg_start_s6(jsonb) set schema game;
  drop function if exists game.api_s6_tabung(jsonb);
  alter function public.api_s6(jsonb) rename to api_s6_tabung;
  alter function public.api_s6_tabung(jsonb) set schema game;
end $$;

create or replace function game.s5_mg_izin(p_pid uuid, p_kind text, p_ctx text, p_preset text, p_step int) returns text
language plpgsql stable as $$
declare v int; w text;
begin
  if not game.s6_mg_jenis(p_kind) then return game.s5_mg_izin_s6(p_pid, p_kind, p_ctx, p_preset, p_step); end if;
  if p_ctx = 'trial' and game.is_gm(p_pid) then w := null;
  elsif p_ctx = 'quest' then w := game.s6_mg_izin(p_pid, p_kind, p_preset, p_step);
  else w := 'Belum ada yang menunggu di sini, Kapten.'; end if;
  if w is not null then return w; end if;
  v := game.s6_jeda_sisa(p_pid, 'mg:' || p_kind || ':' || p_preset);
  if v > 0 then return 'Istirahat dulu, Kapten. Coba lagi ' || ceil(v / 60.0)::int || ' menit lagi.'; end if;
  return null;
end $$;

create or replace function game.s5_mg_efek(p_pid uuid, p_s game.mg_session, p_won boolean) returns jsonb
language plpgsql as $$
begin
  if not game.s6_mg_jenis(p_s.kind) then return game.s5_mg_efek_s6(p_pid, p_s, p_won); end if;
  if not p_won then return jsonb_build_object('jeda', game.s6_jeda_pasang(p_pid, 'mg:' || p_s.kind || ':' || p_s.preset)); end if;
  if p_s.context = 'quest' then return game.s6_mg_menang(p_pid, p_s); end if;
  return '{}'::jsonb;
end $$;

create or replace function public.api_mg_start(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare r jsonb := game.api_mg_start_s6(a);
begin
  if r -> 'params' ? 'rahasia' then r := jsonb_set(r, '{params}', (r -> 'params') - 'rahasia'); end if;
  return r;
end $$;
select game.expose('api_mg_start');

create or replace function public.api_s6(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), '')); v_k text := lower(coalesce(game.arg(a, 1), ''));
begin
  if v_pid is null then raise exception 'Aksi tidak dikenal.'; end if;
  if v_act in ('sumur', 'sumur_tebak') then return game.s6_sumur_act(v_pid, v_act, v_k, game.arg(a, 2)); end if;
  if v_act = 'mg_jeda' then   -- sisa jeda satu permainan (milik sendiri), untuk kartu pembuka
    if v_k !~ '^[a-z]{2,12}$' or coalesce(game.arg(a, 2), '') !~ '^[a-z0-9_]{1,32}$' then raise exception 'Aksi tidak dikenal.'; end if;
    return jsonb_build_object('jeda', game.s6_jeda_sisa(v_pid, 'mg:' || v_k || ':' || game.arg(a, 2)));
  end if;
  return game.api_s6_tabung(a);
end $$;
select game.expose('api_s6');

revoke all on function game.s5_mg_izin_s6(uuid, text, text, text, int), game.s5_mg_efek_s6(uuid, game.mg_session, boolean), game.api_mg_start_s6(jsonb), game.api_s6_tabung(jsonb),
  game.s6_bumbu(text), game.s6_sumur_kata(uuid, text), game.s6_sumur_acak(), game.s6_sumur_view(uuid, text), game.s6_sumur_act(uuid, text, text, text), game.s6_sumur_efek(uuid, text),
  game.s6_mg_izin(uuid, text, text, int), game.s6_mg_menang(uuid, game.mg_session) from public, anon, authenticated;
