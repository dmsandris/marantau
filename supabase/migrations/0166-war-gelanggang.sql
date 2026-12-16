-- =====================================================================
-- 0166 · Server Gelanggang · Fase B' (prototipe): tabel laga generik, tiket HMAC, fungsi game.war_*, api_war / api_gmWar
--   Rancangan: claude/KONSEP-Murka-Jhonpeace-Dandy-Lanjutan.md §11 (Bab 4) dan KONSEP-War-of-Captains.md §10.
--   Mesin: kontainer marantau-war (deploy/selfhost/war/). Postgres hanya disentuh di awal dan akhir laga, lewat fungsi game.war_*
--   yang boleh dieksekusi peran mt_war saja (tools/vps/fixups-vps.sql). Lobi dan antrean = polling PostgREST (api_war), bukan Realtime.
--   Prototipe ini belum memberi hadiah apa pun, belum memakai kapal asli (stat sama untuk semua, dari config War*), dan belum
--   menyentuh Jhonpeace: mode 'jd' dan hadiah menyusul di Fase F. Sakelar WarOn bawaan 0 (GM tetap bisa menguji).
--   Rahasia tiket TIDAK disimpan di tabel: GUC database app.war_tiket_secret (post-deploy.sh), supaya tidak ikut terbaca
--   role hanya-baca (select on all tables). Aman diulang.
-- =====================================================================

insert into game.config(key, value) values
  ('WarOn',              '0'),     -- sakelar umum Gelanggang (GM selalu boleh)
  ('WarLagaBersamaan',   '4'),     -- batas laga lobi+jalan sekaligus (uji: 3 paralel)
  ('WarTiketDetik',      '120'),   -- umur tiket masuk
  ('WarHitungMundur',    '10'),    -- dtk dari laga dibuat sampai simulasi mulai
  ('WarDurasi',          '300'),   -- dtk durasi laga prototipe (War of Captains: 900)
  ('WarAntreMin',        '2'),     -- pemain minimal untuk antrean mulai otomatis
  ('WarAntreMaks',       '16'),    -- pemain maksimal satu laga dari antrean
  ('WarHbMati',          '30'),    -- dtk tanpa heartbeat server -> laga batal_server
  ('WarHp',              '3000'),  -- stat kapal prototipe (beku di war_peserta.cfg saat laga dibuat)
  ('WarDmg',             '88'),
  ('WarVmax',            '55'),
  ('WarBelok',           '0.9'),
  ('WarReload',          '2.6'),
  ('WarAmmo',            '200')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- Tabel (generik: dipakai Bab 4 Jhonpeace mode 'jd' dan War of Captains). RLS aktif tanpa kebijakan: akses lewat fungsi.
-- ---------------------------------------------------------------------
create table if not exists game.war_laga (
  id            bigint generated always as identity primary key,
  mode          text not null check (mode in ('jd', 'bebas', 'turnamen', 'asli')),
  status        text not null default 'lobi' check (status in ('lobi', 'jalan', 'selesai', 'batal', 'batal_server')),
  dibuat_at     timestamptz not null default now(),
  mulai_at      timestamptz not null default now(),   -- simulasi mulai (hitung mundur berakhir)
  akhir_at      timestamptz,
  jhon_hp_awal  bigint,
  jhon_hp_akhir bigint,
  seed          int not null default 1,
  durasi        int not null default 300,
  server_id     text,                                 -- proses Server Gelanggang yang memegang laga
  hb_at         timestamptz,
  tick          int not null default 0,
  hasil         jsonb
);
create index if not exists war_laga_aktif_idx on game.war_laga (status) where status in ('lobi', 'jalan');
alter table game.war_laga enable row level security;

create table if not exists game.war_peserta (
  laga        bigint not null references game.war_laga(id) on delete cascade,
  slot        int not null,
  player_id   uuid references game.players(player_id) on delete set null on update cascade,   -- null = kapal bot
  nama        text not null default '',
  tim         int not null default 0,
  bot         boolean not null default false,
  peran       text not null default '',
  cfg         jsonb not null default '{}'::jsonb,                             -- stat kapal BEKU saat laga dibuat
  dmg         bigint not null default 0,
  ditahan     bigint not null default 0,
  tenggelamkan int not null default 0,
  selamat     boolean,
  tenggelam_ms int,
  primary key (laga, slot)
);
create index if not exists war_peserta_pemain_idx on game.war_peserta (player_id, laga) where player_id is not null;
alter table game.war_peserta enable row level security;

create table if not exists game.war_antre (
  player_id  uuid primary key references game.players(player_id) on delete cascade on update cascade,
  mode       text not null default 'bebas',
  masuk_at   timestamptz not null default now(),
  lihat_at   timestamptz not null default now()      -- terakhir polling lobi; antrean tanpa polling gugur
);
alter table game.war_antre enable row level security;

-- ---------------------------------------------------------------------
-- Tiket HMAC-SHA256 atas "pid|laga|exp" (exp = detik epoch). Format: pid.laga.exp.hex  (diperiksa deploy/selfhost/war/tiket.js)
-- ---------------------------------------------------------------------
create or replace function game.war_rahasia() returns text
language sql stable as $$ select coalesce(nullif(current_setting('app.war_tiket_secret', true), ''), '') $$;

create or replace function game.war_hmac(p_pesan text, p_rahasia text) returns text
language plpgsql stable as $$
declare s text := game.pw_crypto_schema(); h text;
begin
  execute format('select encode(%I.hmac($1::bytea, $2::bytea, ''sha256''), ''hex'')', s)
    into h using convert_to(p_pesan, 'UTF8'), convert_to(p_rahasia, 'UTF8');
  return h;
end $$;

create or replace function game.war_tiket(p_pid uuid, p_laga bigint, p_exp bigint) returns text
language plpgsql stable as $$
declare r text := game.war_rahasia();
begin
  if r = '' then raise exception 'Gelanggang belum siap: rahasia tiket belum dipasang di server.'; end if;
  return p_pid::text || '.' || p_laga::text || '.' || p_exp::text || '.' || game.war_hmac(p_pid::text || '|' || p_laga::text || '|' || p_exp::text, r);
end $$;

-- Pemeriksaan sisi SQL (tes dan GM). Server Gelanggang memeriksa sendiri dengan rahasia yang sama.
create or replace function game.war_tiket_cek(p_tiket text, p_now bigint default null) returns jsonb
language plpgsql stable as $$
declare p text[]; r text := game.war_rahasia(); n bigint := coalesce(p_now, floor(extract(epoch from now()))::bigint);
begin
  if r = '' then return jsonb_build_object('ok', false, 'alasan', 'rahasia'); end if;
  p := string_to_array(coalesce(p_tiket, ''), '.');
  if array_length(p, 1) is distinct from 4 or p[1] !~ '^[0-9a-f-]{36}$' or p[2] !~ '^\d{1,18}$' or p[3] !~ '^\d{1,12}$' then
    return jsonb_build_object('ok', false, 'alasan', 'bentuk');
  end if;
  if game.war_hmac(p[1] || '|' || p[2] || '|' || p[3], r) is distinct from p[4] then
    return jsonb_build_object('ok', false, 'alasan', 'tanda');
  end if;
  if p[3]::bigint < n then return jsonb_build_object('ok', false, 'alasan', 'kedaluwarsa'); end if;
  return jsonb_build_object('ok', true, 'pid', p[1], 'laga', p[2]::bigint);
end $$;

-- ---------------------------------------------------------------------
-- Stat kapal beku. Prototipe: sama untuk semua dari config War*. Fase F menggantinya dengan kapal asli (game.jd_cfg_kapal).
-- ---------------------------------------------------------------------
create or replace function game.war_cfg_kapal(p_pid uuid) returns jsonb
language sql stable as $$
  select jsonb_build_object('hp', game.cfg_num('WarHp', 3000), 'dmg', game.cfg_num('WarDmg', 88), 'vmax', game.cfg_num('WarVmax', 55),
    'turn', game.cfg_num('WarBelok', 0.9), 'reload', game.cfg_num('WarReload', 2.6), 'ammo', game.cfg_num('WarAmmo', 200))
$$;

create or replace function game.war_on() returns boolean
language sql stable as $$ select coalesce(game.cfg('WarOn'), '0') = '1' $$;

-- laga lobi/jalan milik pemain (terbaru)
create or replace function game.war_aktif(p_pid uuid) returns bigint
language sql stable as $$
  select l.id from game.war_peserta p join game.war_laga l on l.id = p.laga
  where p.player_id = p_pid and l.status in ('lobi', 'jalan') order by l.id desc limit 1
$$;

-- ---------------------------------------------------------------------
-- Membuat laga: pemain berselang-seling ke dua tim, bot menyeimbangkan tim. Stat dibekukan di sini.
-- ---------------------------------------------------------------------
create or replace function game.war_buat(p_mode text, p_pemain uuid[], p_bot int default 0, p_durasi int default null) returns bigint
language plpgsql as $$
declare
  v_id bigint; v_n int := coalesce(array_length(p_pemain, 1), 0); v_slot int := 0; i int; v_tim int; v_t0 int := 0; v_t1 int := 0;
  v_nama text; v_bot int := greatest(0, least(coalesce(p_bot, 0), 32 - v_n));
begin
  if v_n + v_bot < 2 then raise exception 'Laga butuh minimal dua kapal.'; end if;
  insert into game.war_laga(mode, status, mulai_at, seed, durasi)
  values (coalesce(p_mode, 'bebas'), 'lobi', now() + make_interval(secs => game.cfg_num('WarHitungMundur', 10)),
    floor(random() * 2147483646)::int + 1, greatest(30, least(coalesce(p_durasi, game.cfg_num('WarDurasi', 300)::int), 1800)))
  returning id into v_id;
  for i in 1 .. v_n loop
    v_slot := v_slot + 1; v_tim := (i - 1) % 2;
    select coalesce(nullif(btrim(character_name), ''), username, 'Kapten ' || v_slot) into v_nama from game.players where player_id = p_pemain[i];
    insert into game.war_peserta(laga, slot, player_id, nama, tim, bot, cfg)
    values (v_id, v_slot, p_pemain[i], coalesce(v_nama, 'Kapten ' || v_slot), v_tim, false, game.war_cfg_kapal(p_pemain[i]));
    if v_tim = 0 then v_t0 := v_t0 + 1; else v_t1 := v_t1 + 1; end if;
  end loop;
  for i in 1 .. v_bot loop
    v_slot := v_slot + 1; v_tim := case when v_t0 <= v_t1 then 0 else 1 end;
    insert into game.war_peserta(laga, slot, player_id, nama, tim, bot, cfg)
    values (v_id, v_slot, null, 'Bot ' || v_slot, v_tim, true, game.war_cfg_kapal(null));
    if v_tim = 0 then v_t0 := v_t0 + 1; else v_t1 := v_t1 + 1; end if;
  end loop;
  return v_id;
end $$;

-- ---------------------------------------------------------------------
-- Antrean -> laga (dipanggil malas dari api_war lobi). Satu laga per pemanggilan, dikunci supaya tak ganda.
-- ---------------------------------------------------------------------
create or replace function game.war_cocok() returns bigint
language plpgsql as $$
declare v_ids uuid[]; v_aktif int; v_n int;
begin
  if not game.war_on() then return null; end if;
  perform pg_advisory_xact_lock(hashtext('war_cocok'));
  delete from game.war_antre where lihat_at < now() - interval '60 seconds';
  select count(*) into v_aktif from game.war_laga where status in ('lobi', 'jalan');
  if v_aktif >= game.cfg_num('WarLagaBersamaan', 4) then return null; end if;
  select coalesce(array_agg(player_id order by masuk_at), '{}') into v_ids from (
    select a.player_id, a.masuk_at from game.war_antre a
    where a.mode = 'bebas' and a.lihat_at > now() - interval '20 seconds' and game.war_aktif(a.player_id) is null
    order by a.masuk_at limit game.cfg_num('WarAntreMaks', 16)::int) q;
  v_n := coalesce(array_length(v_ids, 1), 0);
  if v_n < game.cfg_num('WarAntreMin', 2) then return null; end if;
  delete from game.war_antre where player_id = any(v_ids);
  return game.war_buat('bebas', v_ids, v_n % 2, null);
end $$;

-- ---------------------------------------------------------------------
-- Fungsi untuk Server Gelanggang (peran mt_war). Dicabut dari public/anon/authenticated di bawah.
-- Keempat fungsi ini SECURITY DEFINER: peran mt_war tidak punya hak atas tabel war_*, hanya hak menjalankan fungsinya (lihat 0172).
-- ---------------------------------------------------------------------
-- Heartbeat: klaim laga lobi (server membuat ruang lebih awal, simulasi baru jalan di mulai_at), tandai laga mati, laporkan pembatalan.
-- Anggapan: satu proses server. Laga 'jalan' milik server_id lain (kontainer yang sudah diganti) dianggap mati seketika.
create or replace function game.war_heartbeat(p_server text, p_aktif bigint[]) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_mulai bigint[]; v_batal bigint[]; v_aktif bigint[] := coalesce(p_aktif, '{}');
begin
  update game.war_laga set status = 'batal_server', akhir_at = now(),
    hasil = coalesce(hasil, '{}'::jsonb) || jsonb_build_object('sebab', 'server_mati')
  where status = 'jalan' and (server_id is distinct from p_server or hb_at < now() - make_interval(secs => game.cfg_num('WarHbMati', 30)));
  update game.war_laga set status = 'batal_server', akhir_at = now(),
    hasil = coalesce(hasil, '{}'::jsonb) || jsonb_build_object('sebab', 'tak_diklaim')
  where status = 'lobi' and dibuat_at < now() - interval '5 minutes';
  update game.war_laga set hb_at = now() where status = 'jalan' and server_id = p_server and id = any(v_aktif);
  with c as (
    select id from game.war_laga where status = 'lobi' order by id for update skip locked limit 8
  ), u as (
    update game.war_laga l set status = 'jalan', server_id = p_server, hb_at = now() from c where l.id = c.id returning l.id
  ) select coalesce(array_agg(id order by id), '{}') into v_mulai from u;
  select coalesce(array_agg(id order by id), '{}') into v_batal from game.war_laga
    where id = any(v_aktif) and status in ('batal', 'batal_server', 'selesai');
  return jsonb_build_object('mulai', to_jsonb(v_mulai), 'batal', to_jsonb(v_batal));
end $$;

create or replace function game.war_laga_ambil(p_laga bigint) returns jsonb
language plpgsql stable security definer set search_path = game, public as $$
declare l game.war_laga;
begin
  select * into l from game.war_laga where id = p_laga;
  if not found or l.status <> 'jalan' then return null; end if;
  return jsonb_build_object('id', l.id, 'mode', l.mode, 'seed', l.seed, 'durasi', l.durasi,
    'mulaiMs', floor(extract(epoch from l.mulai_at) * 1000)::bigint,
    'peserta', coalesce((select jsonb_agg(jsonb_build_object('slot', p.slot, 'pid', p.player_id, 'nama', p.nama, 'tim', p.tim,
      'bot', p.bot, 'cfg', p.cfg) order by p.slot) from game.war_peserta p where p.laga = l.id), '[]'::jsonb));
end $$;

-- Simpan kemajuan. HP global (mode jd) tidak pernah mundur: least(lama, baru).
create or replace function game.war_simpan_hp(p_laga bigint, p_hp bigint default null, p_tick int default 0) returns jsonb
language plpgsql security definer set search_path = game, public as $$
begin
  update game.war_laga set tick = greatest(tick, coalesce(p_tick, 0)), hb_at = now(),
    jhon_hp_awal = case when p_hp is null then jhon_hp_awal else coalesce(jhon_hp_awal, p_hp) end,
    jhon_hp_akhir = case when p_hp is null then jhon_hp_akhir else least(coalesce(jhon_hp_akhir, p_hp), p_hp) end
  where id = p_laga and status = 'jalan';
  return jsonb_build_object('ok', found);
end $$;

-- Hasil laga dari server. Idempotent: panggilan kedua tidak mengubah apa pun. Prototipe: tanpa hadiah.
create or replace function game.war_selesai(p_laga bigint, p_hasil jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare l game.war_laga; e jsonb;
begin
  select * into l from game.war_laga where id = p_laga for update;
  if not found then return jsonb_build_object('ok', false, 'alasan', 'tidak ada'); end if;
  if l.status = 'selesai' then return jsonb_build_object('ok', true, 'sudah', true); end if;
  if l.status <> 'jalan' then return jsonb_build_object('ok', false, 'alasan', l.status); end if;
  for e in select * from jsonb_array_elements(coalesce(p_hasil -> 'peserta', '[]'::jsonb)) loop
    update game.war_peserta set
      dmg = least(greatest(coalesce((e ->> 'dmg')::bigint, 0), 0), 100000000),
      ditahan = least(greatest(coalesce((e ->> 'ditahan')::bigint, 0), 0), 100000000),
      tenggelamkan = least(greatest(coalesce((e ->> 'tenggelamkan')::int, 0), 0), 1000),
      selamat = (e ->> 'selamat')::boolean,
      tenggelam_ms = nullif(e ->> 'tenggelamMs', '')::int
    where laga = p_laga and slot = (e ->> 'slot')::int;
  end loop;
  update game.war_laga set status = 'selesai', akhir_at = now(), hasil = p_hasil,
    tick = greatest(tick, coalesce((p_hasil ->> 'tick')::int, 0)) where id = p_laga;
  return jsonb_build_object('ok', true, 'sudah', false);
end $$;

create or replace function game.war_batalkan(p_laga bigint) returns boolean
language plpgsql as $$
begin
  update game.war_laga set status = 'batal', akhir_at = now() where id = p_laga and status in ('lobi', 'jalan');
  return found;
end $$;

-- Pasang pagar akses: fungsi game.war_* hanya untuk peran mt_war (fixups-vps.sql) dan fungsi security definer di bawah.
do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'game' and p.proname like 'war\_%' and p.proname <> 'war_on' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- api_war([aksi, ...]) — pemain
--   ['lobi']        status lobi + panggilan pencocokan antrean (polling 3 dtk)
--   ['antre']       masuk antrean       ['keluar'] keluar antrean
--   ['tiket']       tiket masuk laga aktif: { laga, slot, tim, tiket, ws, mulaiMs, sekarang }
--   ['hasil', id?]  hasil laga selesai terbaru (atau id tertentu) milik pemain
-- ---------------------------------------------------------------------
create or replace function game.war_lobi_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v_laga bigint := game.war_aktif(p_pid); l game.war_laga;
begin
  if v_laga is not null then select * into l from game.war_laga where id = v_laga; end if;
  return jsonb_build_object(
    'on', game.war_on(), 'min', game.cfg_num('WarAntreMin', 2)::int, 'maks', game.cfg_num('WarAntreMaks', 16)::int,
    'antre', exists (select 1 from game.war_antre where player_id = p_pid),
    'nAntre', (select count(*) from game.war_antre where lihat_at > now() - interval '20 seconds'),
    'laga', case when v_laga is null then null else jsonb_build_object('id', l.id, 'status', l.status, 'mode', l.mode,
      'mulaiMs', floor(extract(epoch from l.mulai_at) * 1000)::bigint, 'durasi', l.durasi,
      'peserta', (select count(*) from game.war_peserta where laga = l.id)) end,
    'sekarang', floor(extract(epoch from now()) * 1000)::bigint);
end $$;

create or replace function public.api_war(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare
  v_me game.players := game.me(true); v_id uuid := v_me.player_id; v_act text := lower(coalesce(game.arg(a, 0), 'lobi'));
  v_gm boolean := game.is_gm(v_id); v_laga bigint; v_slot int; v_tim int; l game.war_laga; v_exp bigint; v_q bigint;
begin
  if v_act in ('antre', 'tiket') and not (game.war_on() or v_gm) then
    raise exception 'Gelanggang belum dibuka.';
  end if;
  if v_act = 'lobi' then
    update game.war_antre set lihat_at = now() where player_id = v_id;
    perform game.war_cocok();
    return game.war_lobi_view(v_id);
  elsif v_act = 'antre' then
    if game.war_aktif(v_id) is not null then raise exception 'Kamu sedang berada di sebuah laga.'; end if;
    insert into game.war_antre(player_id, mode) values (v_id, 'bebas')
    on conflict (player_id) do update set lihat_at = now();
    return game.war_lobi_view(v_id);
  elsif v_act = 'keluar' then
    delete from game.war_antre where player_id = v_id;
    return game.war_lobi_view(v_id);
  elsif v_act = 'tiket' then
    v_laga := game.war_aktif(v_id);
    if v_laga is null then raise exception 'Kamu tidak sedang berada di sebuah laga.'; end if;
    select * into l from game.war_laga where id = v_laga;
    select slot, tim into v_slot, v_tim from game.war_peserta where laga = v_laga and player_id = v_id;
    v_exp := floor(extract(epoch from now()))::bigint + game.cfg_num('WarTiketDetik', 120)::bigint;
    return jsonb_build_object('laga', v_laga, 'slot', v_slot, 'tim', v_tim, 'tiket', game.war_tiket(v_id, v_laga, v_exp),
      'ws', '/war/ws', 'mulaiMs', floor(extract(epoch from l.mulai_at) * 1000)::bigint,
      'sekarang', floor(extract(epoch from now()) * 1000)::bigint);
  elsif v_act = 'hasil' then
    v_q := game.arg_int(a, 1);
    select l2.* into l from game.war_laga l2 join game.war_peserta p on p.laga = l2.id
    where p.player_id = v_id and l2.status = 'selesai' and (v_q is null or l2.id = v_q) order by l2.id desc limit 1;
    if not found then return null; end if;
    select slot into v_slot from game.war_peserta where laga = l.id and player_id = v_id;
    return jsonb_build_object('laga', l.id, 'saya', v_slot, 'timMenang', (l.hasil ->> 'timMenang')::int, 'sebab', l.hasil ->> 'sebab',
      'durasiMs', (l.hasil ->> 'durasiMs')::bigint,
      'peserta', (select jsonb_agg(jsonb_build_object('slot', p.slot, 'nama', p.nama, 'tim', p.tim, 'bot', p.bot, 'dmg', p.dmg,
        'ditahan', p.ditahan, 'tenggelamkan', p.tenggelamkan, 'selamat', p.selamat, 'tenggelamMs', p.tenggelam_ms) order by p.slot)
        from game.war_peserta p where p.laga = l.id));
  end if;
  raise exception 'Aksi tidak dikenal.';
end $$;
select game.expose('api_war');

-- ---------------------------------------------------------------------
-- api_gmWar([aksi, ...]) — khusus GM
--   ['status']                       sakelar, antrean, laga aktif
--   ['on', 0|1]                      WarOn
--   ['uji', {bot, durasi}]           buat laga uji dari antrean + bot (tanpa menunggu WarAntreMin)
--   ['batal', id]                    batalkan laga lobi/jalan
-- ---------------------------------------------------------------------
create or replace function game.war_gm_status() returns jsonb
language sql stable as $$
  select jsonb_build_object('on', game.war_on(), 'maks', game.cfg_num('WarLagaBersamaan', 4)::int, 'durasi', game.cfg_num('WarDurasi', 300)::int,
    'rahasia', game.war_rahasia() <> '',
    'antre', (select coalesce(jsonb_agg(coalesce(nullif(pl.character_name, ''), pl.username) order by a.masuk_at), '[]'::jsonb)
      from game.war_antre a join game.players pl on pl.player_id = a.player_id),
    'laga', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'status', l.status, 'mode', l.mode, 'tick', l.tick, 'durasi', l.durasi,
      'hbDtk', case when l.hb_at is null then null else floor(extract(epoch from now() - l.hb_at))::int end,
      'peserta', (select count(*) from game.war_peserta p where p.laga = l.id),
      'manusia', (select count(*) from game.war_peserta p where p.laga = l.id and not p.bot)) order by l.id), '[]'::jsonb)
      from game.war_laga l where l.status in ('lobi', 'jalan')))
$$;

create or replace function public.api_gmWar(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_id uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), 'status')); o jsonb; v_ids uuid[]; v_laga bigint;
begin
  if not game.is_gm(v_id) then raise exception 'Perintah ini khusus GM.'; end if;
  if v_act = 'on' then
    perform game.cfg_set('WarOn', case when game.arg(a, 1) in ('1', 'true') then '1' else '0' end);
  elsif v_act = 'uji' then
    o := coalesce(game.arg_json(a, 1), '{}'::jsonb);
    if game.war_aktif(v_id) is not null then raise exception 'Kamu sedang berada di sebuah laga.'; end if;
    select coalesce(array_agg(player_id order by masuk_at), '{}') into v_ids from (
      select player_id, masuk_at from game.war_antre where game.war_aktif(player_id) is null order by masuk_at limit 32) q;
    v_laga := game.war_buat('bebas', v_ids, greatest(0, least(coalesce((o ->> 'bot')::int, 0), 31)), nullif(o ->> 'durasi', '')::int);
    delete from game.war_antre where player_id = any(v_ids);
    return jsonb_build_object('laga', v_laga, 'status', game.war_gm_status());
  elsif v_act = 'batal' then
    perform game.war_batalkan(game.arg_int(a, 1));
  elsif v_act <> 'status' then
    raise exception 'Aksi tidak dikenal.';
  end if;
  return game.war_gm_status();
end $$;
select game.expose('api_gmwar');
