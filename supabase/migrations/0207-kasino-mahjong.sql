-- =====================================================================
-- 0207 Kasino Mutiara · Mahjong Mutiara (Fase 3: meja, uang, tiket). Gerbang KasinoOpenMahjong bawaan '0'.
-- Aturan: claude/ATURAN-Mahjong-Mutiara.md. Konsep: claude/KONSEP-Kasino-Mutiara-Mahjong-ORAMA-108.md.
--
-- Jalannya permainan ada di Server Mahjong (marantau-mj, deploy/selfhost/mj). Database hanya memegang UANG:
--   duduk   : gold dipotong sebesar setoran (Perunggu 10rb, Perak 50rb, Emas 100rb) menjadi "tumpukan" di meja.
--   tangan  : server melaporkan tumpukan baru; database menolak bila jumlah + rake tidak sama dengan sebelumnya.
--   selesai : sisa tumpukan kembali ke gold (dipotong batas menang harian kasino), satu baris kasino_round per kapten.
--   macet   : lobi tak dijemput 90 dtk atau server tak berdetak 60 dtk -> meja ditutup, tumpukan dikembalikan.
-- Server hanya boleh memanggil game.ks_mj_heartbeat/ambil/simpan/tutup (peran mt_mj). Aman diulang.
-- =====================================================================

insert into game.config(key, value) values
  ('KasinoOpenMahjong', '0'), ('KasinoRakeMahjong', '0.03'), ('KasinoMjTangan', '8'), ('KasinoMjDetikPemula', '8'),
  ('KasinoMjDetikMahir', '5'), ('KasinoMjJeda', '1'), ('KasinoMjTunggu', '20'), ('KasinoMjBandarGaya', 'cermat'),
  ('KasinoMjDrain', '0')
on conflict (key) do nothing;

do $$
begin
  alter table game.kasino_round drop constraint if exists kasino_round_game_type_check;
  alter table game.kasino_round add constraint kasino_round_game_type_check
    check (game_type in ('dadu', 'roulette', 'blackjack', 'slot', 'kerang', 'terjun', 'turtle', 'poker', 'mahjong'));
end $$;

create or replace function game.ks_games() returns text[]
language sql immutable as $$ select array['dadu', 'roulette', 'blackjack', 'slot', 'kerang', 'terjun', 'turtle', 'poker', 'mahjong'] $$;

create or replace function game.ks_key(p_game text) returns text
language sql immutable as $$ select case p_game when 'dadu' then 'Dadu' when 'roulette' then 'Roulette'
  when 'blackjack' then 'Blackjack' when 'slot' then 'Slot' when 'kerang' then 'Kerang' when 'terjun' then 'Terjun'
  when 'turtle' then 'Turtle' when 'poker' then 'Poker' when 'mahjong' then 'Mahjong' end $$;

-- ---------------------------------------------------------------------
-- Tabel
-- ---------------------------------------------------------------------
create table if not exists game.kasino_mj_meja (
  id         bigserial primary key,
  level      text not null check (level in ('perunggu', 'perak', 'emas')),
  jenis      text not null check (jenis in ('pemula', 'mahir')),
  setor      bigint not null,
  status     text not null default 'lobi' check (status in ('lobi', 'jalan', 'selesai', 'batal')),
  mulai_pada timestamptz not null,
  server_id  text,
  hb_at      timestamptz,
  tangan     int not null default 0,          -- tangan yang sudah tersimpan
  jumlah     int not null default 8,          -- panjang ronde, dibekukan saat mulai
  rake       numeric not null default 0.03,   -- dibekukan saat mulai
  alasan     text,
  created_at timestamptz not null default now(),
  ended_at   timestamptz
);
create index if not exists kasino_mj_meja_hidup_idx on game.kasino_mj_meja (status) where status in ('lobi', 'jalan');
alter table game.kasino_mj_meja enable row level security;

-- Satu baris per penghuni kursi. player_id null = Bandar. lunas = uangnya sudah diselesaikan (baris jadi riwayat).
create table if not exists game.kasino_mj_kursi (
  id        bigserial primary key,
  meja      bigint not null references game.kasino_mj_meja(id) on delete cascade,
  kursi     int not null check (kursi between 0 and 3),
  player_id uuid references game.players(player_id) on update cascade on delete cascade,
  tumpuk    bigint not null check (tumpuk >= 0),
  rid       bigint,                           -- kasino_round
  main      int not null default 0,           -- tangan yang sudah dimainkan penghuni ini
  pergi     boolean not null default false,   -- berdiri sesudah tangan berjalan
  lunas     boolean not null default false,
  duduk_at  timestamptz not null default now()
);
create unique index if not exists kasino_mj_kursi_isi_uq on game.kasino_mj_kursi (meja, kursi) where not lunas;
create unique index if not exists kasino_mj_kursi_kapten_uq on game.kasino_mj_kursi (player_id) where not lunas and player_id is not null;
create index if not exists kasino_mj_kursi_meja_idx on game.kasino_mj_kursi (meja);
alter table game.kasino_mj_kursi enable row level security;

create table if not exists game.kasino_mj_tangan (
  id         bigserial primary key,
  meja       bigint not null references game.kasino_mj_meja(id) on delete cascade,
  no         int not null,
  pids       uuid[] not null,                 -- per kursi 0..3, null = Bandar
  delta      bigint[] not null,               -- perubahan tumpukan per kursi
  rake       bigint not null default 0,
  pemenang   int,
  dari       int,                             -- kursi pembuang bila menang dari buangan
  zimo       boolean not null default false,
  poin       int,
  pola       jsonb,
  segel      text,                            -- sha256(benih:kocokan), tampil sejak awal tangan
  benih      text,
  catatan    jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  unique (meja, no)
);
create index if not exists kasino_mj_tangan_waktu_idx on game.kasino_mj_tangan (created_at desc);
alter table game.kasino_mj_tangan enable row level security;

-- ---------------------------------------------------------------------
-- Bantuan
-- ---------------------------------------------------------------------
create or replace function game.ks_mj_setor(p_level text) returns bigint
language sql immutable as $$ select case p_level when 'perunggu' then 10000 when 'perak' then 50000 when 'emas' then 100000 end::bigint $$;

create or replace function game.ks_mj_tutup_sementara() returns boolean
language sql stable as $$ select coalesce(game.cfg('KasinoMjDrain'), '0') = '1' or game.maint_active() $$;

-- Alasan kapten tidak boleh duduk (null = boleh).
create or replace function game.ks_mj_layak(p_pid uuid, p_setor bigint) returns text
language plpgsql stable as $$
declare v_why text := game.ks_gate(p_pid);
begin
  if v_why is not null then return game.ks_gate_msg(v_why); end if;
  if not game.fitur_on(p_pid, 'KasinoOpenMahjong') then return 'Meja Mahjong belum dibuka, Kapten.'; end if;
  if game.ks_mj_tutup_sementara() then return 'Meja Mahjong sedang ditutup sebentar untuk perawatan.'; end if;
  if (select gold from game.players where player_id = p_pid) < p_setor then
    return 'Gold di tangan harus sedikitnya ' || replace(to_char(p_setor, 'FM999,999,999'), ',', '.') || ' untuk meja ini.';
  end if;
  if game.ks_cap() - game.ks_net_today(p_pid) < 3 * p_setor then return 'Bandar tidak menerima Kapten di meja ini lagi hari ini.'; end if;
  return null;
end $$;

-- Selesaikan uang satu kursi kapten. Aman diulang (baris lunas dilewati).
create or replace function game.ks_mj_lunas(p_kursi_id bigint) returns void
language plpgsql as $$
declare k game.kasino_mj_kursi; m game.kasino_mj_meja; v_pay bigint; v_gold bigint;
begin
  select * into k from game.kasino_mj_kursi where id = p_kursi_id for update;
  if not found or k.lunas then return; end if;
  update game.kasino_mj_kursi set lunas = true where id = k.id;
  if k.player_id is null then return; end if;
  select * into m from game.kasino_mj_meja where id = k.meja;
  if k.main = 0 then
    -- belum ada tangan selesai: setoran kembali utuh, tidak dihitung ronde
    update game.players set gold = gold + m.setor where player_id = k.player_id returning gold into v_gold;
    update game.kasino_round set status = 'expired', payout_amount = m.setor, net_delta = 0, gold_after = v_gold, settled_at = now(),
           state_json = state_json || jsonb_build_object('batal', true) where id = k.rid;
    return;
  end if;
  v_pay := game.ks_clamp(k.player_id, m.setor, k.tumpuk);
  update game.players set gold = gold + v_pay where player_id = k.player_id returning gold into v_gold;
  update game.kasino_round set status = 'settled', payout_amount = v_pay, net_delta = v_pay - bet_amount, gold_after = v_gold,
         capped = v_pay < k.tumpuk, settled_at = now(),
         state_json = state_json || jsonb_build_object('tangan', k.main) where id = k.rid;
  perform game.ks_daily_add(k.player_id, game.ks_day(), false, v_pay - m.setor, m.setor);
end $$;

-- Tutup meja: semua uang kembali menurut tumpukan tersimpan terakhir.
create or replace function game.ks_mj_akhiri(p_meja bigint, p_status text, p_alasan text) returns void
language plpgsql as $$
declare k record;
begin
  perform 1 from game.kasino_mj_meja where id = p_meja and status in ('lobi', 'jalan') for update;
  if not found then return; end if;
  for k in select id from game.kasino_mj_kursi where meja = p_meja and not lunas order by kursi loop
    perform game.ks_mj_lunas(k.id);
  end loop;
  update game.kasino_mj_meja set status = p_status, alasan = left(p_alasan, 80), ended_at = now() where id = p_meja;
end $$;

-- Jaring pengaman: tidak bergantung pada Server Mahjong masih hidup.
create or replace function game.ks_mj_sapu() returns void
language plpgsql as $$
declare m record;
begin
  for m in select id from game.kasino_mj_meja
            where (status = 'lobi' and mulai_pada < now() - interval '90 seconds')
               or (status = 'jalan' and coalesce(hb_at, created_at) < now() - interval '60 seconds')
            order by id for update skip locked loop
    perform game.ks_mj_akhiri(m.id, 'batal', 'server tidak menjawab');
  end loop;
end $$;

create or replace function game.ks_mj_duduk(p_pid uuid, p_level text, p_jenis text) returns bigint
language plpgsql as $$
declare v_setor bigint := game.ks_mj_setor(p_level); v_why text; m game.kasino_mj_meja; v_k int; v_gold bigint; v_id bigint; v_rid bigint;
begin
  if v_setor is null or p_jenis not in ('pemula', 'mahir') then raise exception 'Meja tidak dikenal.'; end if;
  perform pg_advisory_xact_lock(hashtext('ks_mj_duduk'));       -- kursi dibagi satu per satu
  if exists (select 1 from game.kasino_mj_kursi where player_id = p_pid and not lunas) then raise exception 'Kapten sudah duduk di meja Mahjong.'; end if;
  select gold into v_gold from game.players where player_id = p_pid for update;
  v_why := game.ks_mj_layak(p_pid, v_setor);
  if v_why is not null then raise exception '%', v_why; end if;
  select * into m from game.kasino_mj_meja mm
   where mm.status = 'lobi' and mm.level = p_level and mm.jenis = p_jenis
     and mm.mulai_pada > now() - interval '30 seconds'
     and (select count(*) from game.kasino_mj_kursi where meja = mm.id and not lunas) < 4
   order by mm.id limit 1 for update;
  if not found then
    insert into game.kasino_mj_meja(level, jenis, setor, mulai_pada)
    values (p_level, p_jenis, v_setor, now() + make_interval(secs => greatest(3, least(60, game.cfg_num('KasinoMjTunggu', 20)))))
    returning * into m;
  end if;
  select g into v_k from generate_series(0, 3) g
   where not exists (select 1 from game.kasino_mj_kursi where meja = m.id and kursi = g and not lunas) order by g limit 1;
  insert into game.kasino_mj_kursi(meja, kursi, player_id, tumpuk) values (m.id, v_k, p_pid, v_setor) returning id into v_id;
  update game.players set gold = gold - v_setor where player_id = p_pid;
  insert into game.kasino_round(player_id, ks_day, game_day, game_type, gold_before, bet_amount, payout_amount, net_delta, gold_after,
    edge_applied, client_nonce, status, state_json)
  values (p_pid, game.ks_day(), game.game_day(), 'mahjong', v_gold, v_setor, 0, -v_setor, v_gold - v_setor, 0,
    'mj-' || v_id, 'pending', jsonb_build_object('meja', m.id, 'level', p_level, 'jenis', p_jenis, 'kursi', v_k))
  returning id into v_rid;
  update game.kasino_mj_kursi set rid = v_rid where id = v_id;
  if (select count(*) from game.kasino_mj_kursi where meja = m.id and not lunas) = 4 then
    update game.kasino_mj_meja set mulai_pada = now() where id = m.id;
  end if;
  return m.id;
end $$;

-- Berdiri. Di lobi: setoran langsung kembali. Saat bermain: diselesaikan sesudah tangan berjalan.
create or replace function game.ks_mj_berdiri(p_pid uuid) returns void
language plpgsql as $$
declare v_meja bigint; v_id bigint; m game.kasino_mj_meja;
begin
  select meja into v_meja from game.kasino_mj_kursi where player_id = p_pid and not lunas;
  if v_meja is null then return; end if;
  select * into m from game.kasino_mj_meja where id = v_meja for update;
  select id into v_id from game.kasino_mj_kursi where player_id = p_pid and not lunas and meja = v_meja for update;
  if v_id is null then return; end if;
  if m.status = 'jalan' then
    update game.kasino_mj_kursi set pergi = true where id = v_id;
    return;
  end if;
  perform game.ks_mj_lunas(v_id);
  if not exists (select 1 from game.kasino_mj_kursi where meja = v_meja and not lunas) then
    update game.kasino_mj_meja set status = 'batal', alasan = 'semua berdiri', ended_at = now() where id = v_meja and status = 'lobi';
  end if;
end $$;

-- Kapten berlayar juga berdiri dari meja Mahjong (menggantikan versi 0143).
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
  if p_force then
    perform game.ks_pk_berdiri(p_pid);
    perform game.ks_mj_berdiri(p_pid);
  end if;
  return v;
end $$;

-- ---------------------------------------------------------------------
-- Tiket masuk meja (HMAC, pola Gelanggang). Rahasia: GUC app.mj_tiket_secret (post-deploy.sh).
-- ---------------------------------------------------------------------
create or replace function game.ks_mj_tiket(p_pid uuid, p_meja bigint, p_exp bigint) returns text
language plpgsql stable as $$
declare r text := coalesce(current_setting('app.mj_tiket_secret', true), '');
begin
  if r = '' then raise exception 'Meja Mahjong belum siap: rahasia tiket belum dipasang di server.'; end if;
  return p_pid::text || '.' || p_meja::text || '.' || p_exp::text || '.' || game.war_hmac(p_pid::text || '|' || p_meja::text || '|' || p_exp::text, r);
end $$;

-- ---------------------------------------------------------------------
-- Fungsi Server Mahjong (peran mt_mj). SECURITY DEFINER: peran itu tidak punya hak atas tabel apa pun.
-- ---------------------------------------------------------------------
create or replace function game.ks_mj_heartbeat(p_server text, p_aktif bigint[]) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare m record; k int; v_mulai jsonb := '[]'::jsonb; v_batal jsonb; v_pergi jsonb; v_tutup boolean := game.ks_mj_tutup_sementara();
begin
  update game.kasino_mj_meja set hb_at = now() where id = any (p_aktif) and server_id = p_server and status = 'jalan';
  perform game.ks_mj_sapu();
  select coalesce(jsonb_agg(x), '[]'::jsonb) into v_batal from unnest(p_aktif) x
   where not exists (select 1 from game.kasino_mj_meja where id = x and server_id = p_server and status = 'jalan');
  for m in select * from game.kasino_mj_meja where status = 'lobi' and (v_tutup or mulai_pada <= now()) order by id for update skip locked loop
    if v_tutup or not exists (select 1 from game.kasino_mj_kursi where meja = m.id and not lunas and player_id is not null) then
      perform game.ks_mj_akhiri(m.id, 'batal', 'meja ditutup sebelum mulai');
      continue;
    end if;
    for k in 0..3 loop
      if not exists (select 1 from game.kasino_mj_kursi where meja = m.id and kursi = k and not lunas) then
        insert into game.kasino_mj_kursi(meja, kursi, tumpuk) values (m.id, k, m.setor);
      end if;
    end loop;
    update game.kasino_mj_meja set status = 'jalan', server_id = p_server, hb_at = now(),
           jumlah = greatest(1, least(16, game.cfg_num('KasinoMjTangan', 8)))::int,
           rake = greatest(0, least(0.10, game.cfg_num('KasinoRakeMahjong', 0.03)))
     where id = m.id;
    v_mulai := v_mulai || to_jsonb(m.id);
  end loop;
  select coalesce(jsonb_object_agg(meja::text, ks), '{}'::jsonb) into v_pergi from (
    select meja, jsonb_agg(kursi) ks from game.kasino_mj_kursi where meja = any (p_aktif) and not lunas and pergi group by meja) x;
  return jsonb_build_object('mulai', v_mulai, 'batal', v_batal, 'pergi', v_pergi, 'tutup', v_tutup);
end $$;

create or replace function game.ks_mj_isi(p_meja bigint) returns jsonb
language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('k', k.kursi, 'pid', k.player_id, 'bandar', k.player_id is null, 'tumpuk', k.tumpuk, 'pergi', k.pergi,
           'nama', case when k.player_id is null then 'Bandar' else coalesce(nullif(p.character_name, ''), p.username) end) order by k.kursi), '[]'::jsonb)
    from game.kasino_mj_kursi k left join game.players p on p.player_id = k.player_id
   where k.meja = p_meja and not k.lunas
$$;

create or replace function game.ks_mj_ambil(p_meja bigint, p_server text) returns jsonb
language plpgsql stable security definer set search_path = game, public as $$
declare m game.kasino_mj_meja;
begin
  select * into m from game.kasino_mj_meja where id = p_meja;
  if not found or m.status <> 'jalan' or m.server_id is distinct from p_server then return null; end if;
  return jsonb_build_object('id', m.id, 'level', m.level, 'jenis', m.jenis, 'setor', m.setor, 'nilai', m.setor / 1000, 'rake', m.rake,
    'tangan', m.tangan, 'jumlah', m.jumlah,
    'detik', greatest(3, least(60, case when m.jenis = 'mahir' then game.cfg_num('KasinoMjDetikMahir', 5) else game.cfg_num('KasinoMjDetikPemula', 8) end)),
    'jeda', greatest(0, least(5, game.cfg_num('KasinoMjJeda', 1))),
    'gaya', case when game.cfg('KasinoMjBandarGaya') = 'sederhana' then 'sederhana' else 'cermat' end,
    'kursi', game.ks_mj_isi(m.id));
end $$;

/* Simpan satu tangan. h = { tumpuk: [4], rake, pemenang, dari, zimo, poin, pola, segel, benih, catatan, keluar: [kursi] }
 * Aman dikirim ulang. Jumlah tumpukan baru + rake WAJIB sama dengan sebelumnya. */
create or replace function game.ks_mj_simpan(p_meja bigint, p_server text, p_no int, h jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare m game.kasino_mj_meja; k record; v_lama bigint[]; v_baru bigint[]; v_pids uuid[]; v_delta bigint[]; v_rake bigint; v_menang int; v_keluar int[];
begin
  select * into m from game.kasino_mj_meja where id = p_meja for update;
  if not found or m.status <> 'jalan' or m.server_id is distinct from p_server then return jsonb_build_object('ok', false, 'batal', true); end if;
  if p_no <= m.tangan then return jsonb_build_object('ok', true, 'sudah', true, 'selesai', false, 'kursi', game.ks_mj_isi(m.id)); end if;
  if p_no <> m.tangan + 1 then raise exception 'ks_mj_simpan: nomor tangan % tidak urut', p_no; end if;
  perform 1 from game.kasino_mj_kursi where meja = m.id and not lunas for update;
  select array_agg(tumpuk order by kursi), array_agg(player_id order by kursi) into v_lama, v_pids
    from game.kasino_mj_kursi where meja = m.id and not lunas;
  if coalesce(array_length(v_lama, 1), 0) <> 4 then
    perform game.ks_mj_akhiri(m.id, 'batal', 'kursi tidak lengkap');
    return jsonb_build_object('ok', false, 'batal', true);
  end if;
  select array_agg(x::bigint order by n) into v_baru from jsonb_array_elements_text(h -> 'tumpuk') with ordinality t(x, n);
  v_rake := coalesce((h ->> 'rake')::bigint, 0);
  v_menang := (h ->> 'pemenang')::int;
  if coalesce(array_length(v_baru, 1), 0) <> 4 or exists (select 1 from unnest(v_baru) x where x is null or x < 0) then
    raise exception 'ks_mj_simpan: tumpukan tidak sah';
  end if;
  if (select sum(x) from unnest(v_baru) x) + v_rake <> (select sum(x) from unnest(v_lama) x) then
    raise exception 'ks_mj_simpan: jumlah gold di meja tidak cocok';
  end if;
  if v_rake < 0 or (v_rake > 0 and (v_menang is null or v_pids[v_menang + 1] is null))
     or v_rake > floor(40 * 8 * (m.setor / 1000) * m.rake) then
    raise exception 'ks_mj_simpan: rake tidak wajar';
  end if;
  v_delta := array[v_baru[1] - v_lama[1], v_baru[2] - v_lama[2], v_baru[3] - v_lama[3], v_baru[4] - v_lama[4]];
  insert into game.kasino_mj_tangan(meja, no, pids, delta, rake, pemenang, dari, zimo, poin, pola, segel, benih, catatan)
  values (m.id, p_no, v_pids, v_delta, v_rake, v_menang, (h ->> 'dari')::int, coalesce((h ->> 'zimo')::boolean, false),
          (h ->> 'poin')::int, h -> 'pola', left(h ->> 'segel', 64), left(h ->> 'benih', 64), coalesce(h -> 'catatan', '[]'::jsonb));
  update game.kasino_mj_kursi set tumpuk = v_baru[kursi + 1], main = main + 1 where meja = m.id and not lunas;
  update game.kasino_mj_meja set tangan = p_no, hb_at = now() where id = m.id;
  select coalesce(array_agg(x::int), '{}') into v_keluar from jsonb_array_elements_text(coalesce(h -> 'keluar', '[]'::jsonb)) x;
  -- kapten yang berdiri, dikeluarkan, atau tumpukannya habis: diselesaikan sekarang, kursinya diisi Bandar
  for k in select id, kursi from game.kasino_mj_kursi
            where meja = m.id and not lunas and player_id is not null and (pergi or tumpuk = 0 or kursi = any (v_keluar)) order by kursi loop
    perform game.ks_mj_lunas(k.id);
    insert into game.kasino_mj_kursi(meja, kursi, tumpuk) values (m.id, k.kursi, m.setor);
  end loop;
  if p_no >= m.jumlah or game.ks_mj_tutup_sementara()
     or not exists (select 1 from game.kasino_mj_kursi where meja = m.id and not lunas and player_id is not null) then
    perform game.ks_mj_akhiri(m.id, 'selesai', case when p_no >= m.jumlah then 'ronde habis' else 'meja ditutup' end);
    return jsonb_build_object('ok', true, 'selesai', true, 'kursi', '[]'::jsonb);
  end if;
  return jsonb_build_object('ok', true, 'selesai', false, 'kursi', game.ks_mj_isi(m.id));
end $$;

-- Dipanggil server SEBELUM membagikan tangan: kapten yang berdiri di antara dua tangan diselesaikan saat itu juga,
-- goldnya tidak ikut dimainkan satu tangan lagi.
create or replace function game.ks_mj_lepas(p_meja bigint, p_server text) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare m game.kasino_mj_meja; k record;
begin
  select * into m from game.kasino_mj_meja where id = p_meja for update;
  if not found or m.status <> 'jalan' or m.server_id is distinct from p_server then return jsonb_build_object('ok', false); end if;
  for k in select id, kursi from game.kasino_mj_kursi where meja = m.id and not lunas and player_id is not null and pergi order by kursi loop
    perform game.ks_mj_lunas(k.id);
    insert into game.kasino_mj_kursi(meja, kursi, tumpuk) values (m.id, k.kursi, m.setor);
  end loop;
  update game.kasino_mj_meja set hb_at = now() where id = m.id;
  if not exists (select 1 from game.kasino_mj_kursi where meja = m.id and not lunas and player_id is not null) then
    perform game.ks_mj_akhiri(m.id, 'selesai', 'semua berdiri');
    return jsonb_build_object('ok', true, 'selesai', true, 'kursi', '[]'::jsonb);
  end if;
  return jsonb_build_object('ok', true, 'selesai', false, 'kursi', game.ks_mj_isi(m.id));
end $$;

-- Server menyerah atas satu meja (galat, dimatikan): tangan berjalan batal, tumpukan tersimpan dikembalikan.
create or replace function game.ks_mj_tutup(p_meja bigint, p_server text, p_alasan text) returns jsonb
language plpgsql security definer set search_path = game, public as $$
begin
  if not exists (select 1 from game.kasino_mj_meja where id = p_meja and server_id = p_server and status = 'jalan') then
    return jsonb_build_object('ok', false);
  end if;
  perform game.ks_mj_akhiri(p_meja, 'batal', p_alasan);
  return jsonb_build_object('ok', true);
end $$;

do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'game' and p.proname like 'ks\_mj\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- API pemain: api_mahjong(['lobi'] | ['duduk', level, jenis] | ['berdiri'] | ['tiket'])
-- ---------------------------------------------------------------------
create or replace function game.ks_mj_lobi(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v_saya jsonb; v_why text := game.ks_gate(p_pid);
begin
  select jsonb_build_object('meja', m.id, 'kursi', k.kursi, 'status', m.status, 'level', m.level, 'jenis', m.jenis, 'pergi', k.pergi,
           'tumpuk', k.tumpuk, 'mulaiPada', floor(extract(epoch from m.mulai_pada) * 1000)::bigint) into v_saya
    from game.kasino_mj_kursi k join game.kasino_mj_meja m on m.id = k.meja where k.player_id = p_pid and not k.lunas;
  return jsonb_build_object(
    'on', game.fitur_on(p_pid, 'KasinoOpenMahjong') and not game.ks_mj_tutup_sementara(),
    'pesan', case when v_why is null then null else game.ks_gate_msg(v_why) end,
    'setor', jsonb_build_object('perunggu', 10000, 'perak', 50000, 'emas', 100000),
    'saya', v_saya, 'sekarang', floor(extract(epoch from now()) * 1000)::bigint,
    'meja', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'level', m.level, 'jenis', m.jenis, 'status', m.status,
        'pemain', (select coalesce(jsonb_agg(coalesce(nullif(p.character_name, ''), p.username) order by k.kursi), '[]'::jsonb)
                     from game.kasino_mj_kursi k join game.players p on p.player_id = k.player_id where k.meja = m.id and not k.lunas)) order by m.id)
      from game.kasino_mj_meja m where m.status in ('lobi', 'jalan')), '[]'::jsonb));
end $$;
revoke all on function game.ks_mj_lobi(uuid) from public, anon, authenticated;

create or replace function public.api_mahjong(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_act text := lower(coalesce(game.arg(a, 0), 'lobi')); v_pid uuid; v_meja bigint; v_exp bigint;
begin
  v_pid := (game.me(true)).player_id;
  perform game.ks_mj_sapu();
  if v_act = 'duduk' then
    perform game.ks_mj_duduk(v_pid, lower(coalesce(game.arg(a, 1), '')), lower(coalesce(game.arg(a, 2), '')));
  elsif v_act = 'berdiri' then
    perform game.ks_mj_berdiri(v_pid);
  elsif v_act = 'tiket' then
    select k.meja into v_meja from game.kasino_mj_kursi k join game.kasino_mj_meja m on m.id = k.meja
     where k.player_id = v_pid and not k.lunas and m.status in ('lobi', 'jalan') and not k.pergi;
    if v_meja is null then raise exception 'Kapten belum duduk di meja Mahjong.'; end if;
    v_exp := floor(extract(epoch from now()))::bigint + 120;
    return jsonb_build_object('meja', v_meja, 'tiket', game.ks_mj_tiket(v_pid, v_meja, v_exp), 'ws', '/mj/ws');
  elsif v_act <> 'lobi' then
    raise exception 'Aksi tidak dikenal.';
  end if;
  return jsonb_build_object('mj', game.ks_mj_lobi(v_pid), 'newGold', (select gold from game.players where player_id = v_pid));
end $$;
select game.expose('api_mahjong');

-- ---------------------------------------------------------------------
-- GM: api_gmMahjong(['status'] | ['rake', persen 0..10, catatan] | ['gaya', cermat|sederhana, catatan] | ['drain', 0|1])
-- Buka-tutup meja memakai sakelar yang sudah ada: api_gmKasino(['gate', 'mahjong', bool]).
-- ---------------------------------------------------------------------
create or replace function public.api_gmMahjong(a jsonb default '[]'::jsonb) returns jsonb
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
    values (v_id, 'mahjong', game.cfg_num('KasinoRakeMahjong', 0.03), v_new, left('Rake: ' || v_note, 300));
    perform game.cfg_set('KasinoRakeMahjong', v_new::text);
  elsif v_act = 'gaya' then
    v_g := lower(coalesce(game.arg(a, 1), ''));
    if v_g not in ('cermat', 'sederhana') then raise exception 'Gaya Bandar: cermat atau sederhana.'; end if;
    v_note := btrim(coalesce(game.arg(a, 2), ''));
    if length(v_note) < 3 then raise exception 'Isi catatan perubahan (alasan) dulu.'; end if;
    perform game.cfg_set('KasinoMjBandarGaya', v_g);
    perform game.log(v_id, 'GM Kasino: gaya Bandar Mahjong = ' || v_g || ' (' || left(v_note, 200) || ').');
  elsif v_act = 'drain' then
    v_g := case when lower(coalesce(game.arg(a, 1), '')) in ('1', 'true', 'on', 'ya') then '1' else '0' end;
    perform game.cfg_set('KasinoMjDrain', v_g);
    perform game.log(v_id, 'GM Kasino: tutup sementara Mahjong = ' || v_g || '.');
  elsif v_act <> 'status' then
    raise exception 'Aksi tidak dikenal.';
  end if;
  perform game.ks_mj_sapu();
  return jsonb_build_object(
    'buka', game.ks_table_on('mahjong'), 'drain', coalesce(game.cfg('KasinoMjDrain'), '0') = '1',
    'rake', game.cfg_num('KasinoRakeMahjong', 0.03) * 100, 'gaya', coalesce(game.cfg('KasinoMjBandarGaya'), 'cermat'),
    'penguji', coalesce(game.cfg('FiturPenguji'), ''),
    'meja', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'level', m.level, 'jenis', m.jenis, 'status', m.status, 'tangan', m.tangan,
               'kapten', (select count(*) from game.kasino_mj_kursi where meja = m.id and not lunas and player_id is not null)) order by m.id), '[]'::jsonb)
             from game.kasino_mj_meja m where m.status in ('lobi', 'jalan')),
    'hariIni', (select jsonb_build_object('ronde', count(*), 'kapten', count(distinct player_id), 'bandar', -coalesce(sum(net_delta), 0))
                from game.kasino_round where game_type = 'mahjong' and status = 'settled' and ks_day = game.ks_day()),
    'rakeHariIni', (select coalesce(sum(rake), 0) from game.kasino_mj_tangan where created_at > now() - interval '24 hours'));
end $$;
select game.expose('api_gmmahjong');
