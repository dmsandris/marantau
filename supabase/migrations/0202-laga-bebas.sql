-- =====================================================================
-- War of Captains tahap 2: Laga Bebas 5 vs 5 di Gelanggang Valodoom (KONSEP-War-of-Captains §4-§9).
-- Alur: antre (merapat di Valodoom) -> 10 kapten -> ruang Pilih Peran (ongkos gold dipotong di sini) -> laga di Server
-- Gelanggang (core/wb.js) -> hadiah Keping + rating. Batal sebelum selesai -> ongkos kembali penuh.
-- Sakelar LagaBebasOn '0' (bawaan): hanya GM yang bisa mencoba, lewat laga uji (GM + 9 bot, tanpa gold/Keping/rating).
-- Tabel dan fungsi sendiri (wb_*): antrean dan laga Bab 4 / prototipe tidak diubah. Aman diulang.
-- =====================================================================

insert into game.config(key, value) values
  ('LagaBebasOn',      '0'),
  ('WbOngkos',         '15000'),  -- gold, dipotong saat ruang terbentuk
  ('WbKeping',         '150'),    -- Keping Rantau per pemenang
  ('WbKepingHarian',   '5'),      -- kemenangan berhadiah Keping per hari (WIB)
  ('WbDurasi',         '900'),
  ('WbPilihDetik',     '30'),
  ('WbHitungMundur',   '8'),
  ('WbAmmo',           '600'),
  -- HP, damage per bola, laju, isi ulang (dtk), jangkauan (kali) per Peran
  ('WbHpPenggempur',   '3000'), ('WbDmgPenggempur', '110'), ('WbVmaxPenggempur', '55'), ('WbReloadPenggempur', '2.6'), ('WbJkPenggempur', '1'),
  ('WbHpPemburu',      '2200'), ('WbDmgPemburu',    '70'),  ('WbVmaxPemburu',    '68'), ('WbReloadPemburu',    '2.2'), ('WbJkPemburu',    '1.3'),
  ('WbHpBenteng',      '4200'), ('WbDmgBenteng',    '88'),  ('WbVmaxBenteng',    '44'), ('WbReloadBenteng',    '2.8'), ('WbJkBenteng',    '1'),
  ('WbHpRawat',        '2600'), ('WbDmgRawat',      '70'),  ('WbVmaxRawat',      '55'), ('WbReloadRawat',      '2.6'), ('WbJkRawat',      '1'),
  ('WbCdPenggempur',   '25'), ('WbCdPemburu', '20'), ('WbCdBenteng', '30'), ('WbCdRawat', '35'),
  ('WbSembuh',         '600'), ('WbKabutDps', '0.03'), ('WbTabrak', '40'), ('WbPutusDetik', '60')
on conflict (key) do nothing;

create table if not exists game.wb_antre (
  player_id uuid primary key references game.players(player_id) on delete cascade on update cascade,
  masuk_at  timestamptz not null default now(),
  lihat_at  timestamptz not null default now()
);
create table if not exists game.wb_ruang (
  id           bigint generated always as identity primary key,
  status       text not null default 'pilih' check (status in ('pilih', 'laga', 'selesai', 'batal')),
  uji          boolean not null default false,
  durasi       int not null default 900,
  dibuat_at    timestamptz not null default now(),
  pilih_sampai timestamptz not null default now(),
  laga         bigint unique references game.war_laga(id) on delete set null,
  alasan       text not null default ''
);
create index if not exists wb_ruang_aktif_idx on game.wb_ruang (status) where status in ('pilih', 'laga');
create table if not exists game.wb_anggota (
  ruang       bigint not null references game.wb_ruang(id) on delete cascade,
  slot        int not null,
  player_id   uuid references game.players(player_id) on delete set null on update cascade,   -- null = bot (laga uji)
  nama        text not null default '',
  tim         int not null default 0,
  bot         boolean not null default false,
  peran       text not null default 'penggempur',
  kunci       boolean not null default false,
  lihat_at    timestamptz not null default now(),
  bayar       bigint not null default 0,
  kembali     boolean not null default false,
  keping      int not null default 0,
  rating_lama int,
  rating_baru int,
  primary key (ruang, slot)
);
create index if not exists wb_anggota_pemain_idx on game.wb_anggota (player_id, ruang) where player_id is not null;
create table if not exists game.wb_stat (
  player_id     uuid primary key references game.players(player_id) on delete cascade on update cascade,
  rating        int not null default 1000,
  main          int not null default 0,
  menang        int not null default 0,
  hari          date,
  keping_hari   int not null default 0,
  keluar_at     timestamptz[] not null default '{}',
  larang_sampai timestamptz
);
alter table game.wb_antre enable row level security;
alter table game.wb_ruang enable row level security;
alter table game.wb_anggota enable row level security;
alter table game.wb_stat enable row level security;

create or replace function game.wb_on() returns boolean
language sql stable as $$ select coalesce(game.cfg('LagaBebasOn'), '0') = '1' $$;

create or replace function game.wb_peran(p text) returns text
language sql immutable as $$ select case when lower(p) in ('penggempur', 'pemburu', 'benteng', 'rawat') then lower(p) else 'penggempur' end $$;

create or replace function game.wb_ms(t timestamptz) returns bigint
language sql immutable as $$ select floor(extract(epoch from t) * 1000)::bigint $$;

-- ruang yang masih berjalan (pilih atau laga) milik pemain
create or replace function game.wb_ruangku(p_pid uuid) returns bigint
language sql stable as $$
  select r.id from game.wb_anggota a join game.wb_ruang r on r.id = a.ruang
  where a.player_id = p_pid and r.status in ('pilih', 'laga') order by r.id desc limit 1
$$;

create or replace function game.wb_di_valodoom(p_pid uuid) returns boolean
language sql stable as $$
  select exists (select 1 from game.player_location where player_id = p_pid and city_id = 'jd_colosseum') and not game.in_transit(p_pid)
$$;

create or replace function game.wb_nama(p_pid uuid) returns text
language sql stable as $$
  select coalesce(nullif(btrim(character_name), ''), username, 'Kapten') from game.players where player_id = p_pid
$$;

-- stat kapal BEKU menurut Peran; rupa kapal asli hanya untuk gambar
create or replace function game.wb_cfg(p_pid uuid, p_peran text) returns jsonb
language plpgsql stable as $$
declare
  v_p text := game.wb_peran(p_peran); s text; lk jsonb := null;
begin
  s := case v_p when 'pemburu' then 'Pemburu' when 'benteng' then 'Benteng' when 'rawat' then 'Rawat' else 'Penggempur' end;
  if p_pid is not null then begin lk := game.ship_visual(p_pid); exception when others then lk := null; end; end if;
  return jsonb_build_object(
      'hp', game.cfg_num('WbHp' || s, 3000), 'dmg', game.cfg_num('WbDmg' || s, 88), 'vmax', game.cfg_num('WbVmax' || s, 55),
      'turn', game.cfg_num('WarBelok', 0.9), 'reload', game.cfg_num('WbReload' || s, 2.6), 'jk', game.cfg_num('WbJk' || s, 1),
      'ammo', game.cfg_num('WbAmmo', 600), 'peran', v_p,
      'wb', jsonb_build_object('cdPenggempur', game.cfg_num('WbCdPenggempur', 25), 'cdPemburu', game.cfg_num('WbCdPemburu', 20),
        'cdBenteng', game.cfg_num('WbCdBenteng', 30), 'cdRawat', game.cfg_num('WbCdRawat', 35), 'sembuh', game.cfg_num('WbSembuh', 600),
        'kabutDps', game.cfg_num('WbKabutDps', 0.03), 'tabrak', game.cfg_num('WbTabrak', 40), 'putusDetik', game.cfg_num('WbPutusDetik', 60)))
    || case when lk is null then '{}'::jsonb else jsonb_build_object('look', lk) end;
end $$;

-- ---------------------------------------------------------------------
-- Ongkos: dikembalikan penuh, sekali saja
-- ---------------------------------------------------------------------
create or replace function game.wb_kembalikan(p_ruang bigint) returns void
language plpgsql as $$
declare a record;
begin
  for a in update game.wb_anggota set kembali = true where ruang = p_ruang and bayar > 0 and not kembali and player_id is not null
           returning player_id, bayar loop
    perform game.add_gold(a.player_id, a.bayar);
    perform game.log(a.player_id, 'Ongkos Laga Bebas ' || a.bayar || ' gold dikembalikan.');
  end loop;
end $$;

-- keluar dengan sengaja sesudah laga terbentuk: 3 kali dalam 7 hari = tidak boleh antre 24 jam
create or replace function game.wb_catat_keluar(p_pid uuid) returns void
language plpgsql as $$
declare v_arr timestamptz[];
begin
  insert into game.wb_stat(player_id) values (p_pid) on conflict (player_id) do nothing;
  select array_append(coalesce(array_agg(x), '{}'), now()) into v_arr
    from game.wb_stat s, unnest(s.keluar_at) x where s.player_id = p_pid and x > now() - interval '7 days';
  update game.wb_stat set keluar_at = case when array_length(v_arr, 1) >= 3 then '{}' else v_arr end,
    larang_sampai = case when array_length(v_arr, 1) >= 3 then now() + interval '24 hours' else larang_sampai end
  where player_id = p_pid;
end $$;

create or replace function game.wb_batal_ruang(p_ruang bigint, p_alasan text) returns void
language plpgsql as $$
begin
  update game.wb_ruang set status = 'batal', alasan = coalesce(p_alasan, '') where id = p_ruang and status in ('pilih', 'laga');
  if found then perform game.wb_kembalikan(p_ruang); end if;
end $$;

-- ---------------------------------------------------------------------
-- Ruang Pilih Peran -> laga Server Gelanggang
-- ---------------------------------------------------------------------
create or replace function game.wb_mulai(p_ruang bigint) returns bigint
language plpgsql as $$
declare r game.wb_ruang; v_laga bigint; a game.wb_anggota;
begin
  select * into r from game.wb_ruang where id = p_ruang for update;
  if not found or r.status <> 'pilih' then return r.laga; end if;
  insert into game.war_laga(mode, status, mulai_at, seed, durasi)
  values ('bebas', 'lobi', now() + make_interval(secs => game.cfg_num('WbHitungMundur', 8)),
    floor(random() * 2147483646)::int + 1, greatest(60, least(r.durasi, 1800)))
  returning id into v_laga;
  for a in select * from game.wb_anggota where ruang = p_ruang order by slot loop
    insert into game.war_peserta(laga, slot, player_id, nama, tim, bot, peran, cfg)
    values (v_laga, a.slot, a.player_id, a.nama, a.tim, a.bot, a.peran, game.wb_cfg(a.player_id, a.peran));
  end loop;
  update game.wb_ruang set status = 'laga', laga = v_laga where id = p_ruang;
  return v_laga;
end $$;

-- ruang yang sedang memilih: ada kapten hilang -> batal + ongkos kembali; waktu habis atau semua terkunci -> mulai
create or replace function game.wb_proses_ruang() returns void
language plpgsql as $$
declare r game.wb_ruang;
begin
  for r in select * from game.wb_ruang where status = 'pilih' order by id loop
    if exists (select 1 from game.wb_anggota where ruang = r.id and not bot and (player_id is null or lihat_at < now() - interval '15 seconds')) then
      perform game.wb_batal_ruang(r.id, 'ada kapten yang tidak kembali');
      -- yang masih menunggu kembali ke antrean, urutan lama dipertahankan
      if not r.uji then
        insert into game.wb_antre(player_id, masuk_at, lihat_at)
          select player_id, r.dibuat_at - interval '1 hour', lihat_at from game.wb_anggota
          where ruang = r.id and not bot and player_id is not null and lihat_at >= now() - interval '15 seconds'
        on conflict (player_id) do nothing;
      end if;
    elsif r.pilih_sampai <= now() or not exists (select 1 from game.wb_anggota where ruang = r.id and not bot and not kunci) then
      perform game.wb_mulai(r.id);
    end if;
  end loop;
end $$;

-- antrean -> ruang (10 kapten asli, tidak pernah diisi bot). Tim diseimbangkan menurut rating.
create or replace function game.wb_cocok() returns bigint
language plpgsql as $$
declare
  v_fee bigint := greatest(0, game.cfg_num('WbOngkos', 15000))::bigint; v_ids uuid[]; v_ruang bigint; c record;
  v_t int[] := array[0, 0]; v_r int[] := array[0, 0]; v_tim int; v_slot int := 0;
begin
  delete from game.wb_antre a where a.lihat_at < now() - interval '20 seconds';
  if not game.wb_on() or not game.valodoom_umum() or game.maint_active() then return null; end if;
  -- yang sudah tidak memenuhi syarat keluar dari antrean
  delete from game.wb_antre a where game.wb_ruangku(a.player_id) is not null or game.war_aktif(a.player_id) is not null
    or not game.wb_di_valodoom(a.player_id) or (select gold from game.players p where p.player_id = a.player_id) < v_fee;
  if (select count(*) from game.war_laga where status in ('lobi', 'jalan')) + (select count(*) from game.wb_ruang where status = 'pilih')
     >= game.cfg_num('WarLagaBersamaan', 4) then return null; end if;
  select coalesce(array_agg(player_id order by masuk_at, player_id), '{}') into v_ids from (
    select player_id, masuk_at from game.wb_antre order by masuk_at, player_id limit 10) q;
  if coalesce(array_length(v_ids, 1), 0) < 10 then return null; end if;

  insert into game.wb_ruang(durasi, pilih_sampai)
  values (game.cfg_num('WbDurasi', 900)::int, now() + make_interval(secs => game.cfg_num('WbPilihDetik', 30)))
  returning id into v_ruang;
  for c in select u.pid, coalesce(s.rating, 1000) as rating, a.lihat_at from unnest(v_ids) u(pid)
           join game.wb_antre a on a.player_id = u.pid left join game.wb_stat s on s.player_id = u.pid
           order by coalesce(s.rating, 1000) desc, a.masuk_at loop
    v_tim := case when v_t[1] >= 5 then 1 when v_t[2] >= 5 then 0 when v_r[1] <= v_r[2] then 0 else 1 end;
    v_t[v_tim + 1] := v_t[v_tim + 1] + 1; v_r[v_tim + 1] := v_r[v_tim + 1] + c.rating; v_slot := v_slot + 1;
    update game.players set gold = gold - v_fee where player_id = c.pid and gold >= v_fee;
    if not found then raise exception 'wb: gold % tidak cukup', c.pid; end if;    -- batalkan seluruh pembentukan, coba lagi nanti
    if v_fee > 0 then perform game.log(c.pid, 'Ongkos Laga Bebas ' || v_fee || ' gold.'); end if;
    insert into game.wb_anggota(ruang, slot, player_id, nama, tim, bayar, lihat_at)
    values (v_ruang, v_slot, c.pid, game.wb_nama(c.pid), v_tim, v_fee, c.lihat_at);
  end loop;
  delete from game.wb_antre where player_id = any(v_ids);
  delete from game.war_antre where player_id = any(v_ids);
  return v_ruang;
end $$;

create or replace function game.wb_proses() returns void
language plpgsql as $$
begin
  perform game.wb_proses_ruang();
  begin
    perform game.wb_cocok();
  exception when others then
    raise warning 'wb_cocok: %', sqlerrm;
  end;
end $$;

-- ---------------------------------------------------------------------
-- Akhir laga (dipicu perubahan status war_laga: selesai / batal / batal_server)
-- ---------------------------------------------------------------------
create or replace function game.wb_bereskan(p_laga bigint, p_status text, p_hasil jsonb) returns void
language plpgsql as $$
declare
  r game.wb_ruang; a game.wb_anggota; e jsonb; v_menang int; v_hari date := (now() at time zone 'Asia/Jakarta')::date;
  v_avg numeric[] := array[1000, 1000]; v_delta int; v_keping int; v_maks int := game.cfg_num('WbKepingHarian', 5)::int; v_lama int; v_n int;
begin
  select * into r from game.wb_ruang where laga = p_laga for update;
  if not found or r.status <> 'laga' then return; end if;
  if p_status <> 'selesai' then perform game.wb_batal_ruang(r.id, p_status); return; end if;
  update game.wb_ruang set status = 'selesai' where id = r.id;
  if r.uji then return; end if;                                   -- laga uji GM: tanpa gold, Keping, rating, catatan
  v_menang := coalesce((p_hasil ->> 'timMenang')::int, -1);
  select array[coalesce(avg(coalesce(s.rating, 1000)) filter (where x.tim = 0), 1000), coalesce(avg(coalesce(s.rating, 1000)) filter (where x.tim = 1), 1000)]
    into v_avg from game.wb_anggota x left join game.wb_stat s on s.player_id = x.player_id where x.ruang = r.id;
  if v_menang < 0 then perform game.wb_kembalikan(r.id); end if;  -- seri: ongkos kembali, tanpa hadiah
  for a in select * from game.wb_anggota where ruang = r.id and not bot and player_id is not null loop
    select x into e from jsonb_array_elements(coalesce(p_hasil -> 'peserta', '[]'::jsonb)) x where (x ->> 'slot')::int = a.slot;
    insert into game.wb_stat(player_id) values (a.player_id) on conflict (player_id) do nothing;
    select rating, case when hari = v_hari then keping_hari else 0 end into v_lama, v_n from game.wb_stat where player_id = a.player_id;
    v_keping := 0; v_delta := 0;
    if v_menang >= 0 then
      v_delta := round(32 * ((case when a.tim = v_menang then 1 else 0 end)
        - 1 / (1 + power(10::numeric, (v_avg[2 - a.tim] - v_avg[a.tim + 1]) / 400))))::int;
      if a.tim = v_menang and not coalesce((e ->> 'keluar')::boolean, false) and v_n < v_maks then
        v_keping := game.cfg_num('WbKeping', 150)::int;
        perform game.keping_add(a.player_id, v_keping, 'laga_bebas', 'Menang Laga Bebas');
        v_n := v_n + 1;
      end if;
    end if;
    update game.wb_stat set rating = greatest(0, rating + v_delta), main = main + 1, menang = menang + (a.tim = v_menang)::int,
      hari = v_hari, keping_hari = v_n where player_id = a.player_id;
    update game.wb_anggota set keping = v_keping, rating_lama = v_lama, rating_baru = greatest(0, v_lama + v_delta) where ruang = r.id and slot = a.slot;
    if coalesce((e ->> 'keluar')::boolean, false) then perform game.wb_catat_keluar(a.player_id); end if;
  end loop;
end $$;

create or replace function game.wb_laga_berubah() returns trigger
language plpgsql security definer set search_path = game, public as $$
begin
  perform game.wb_bereskan(new.id, new.status, new.hasil);
  return null;
end $$;
drop trigger if exists war_laga_wb_akhir on game.war_laga;
create trigger war_laga_wb_akhir after update of status on game.war_laga for each row
  when (old.status in ('lobi', 'jalan') and new.status in ('selesai', 'batal', 'batal_server'))
  execute function game.wb_laga_berubah();

-- Jaring pengaman ongkos: Server Gelanggang memanggil war_heartbeat tiap 2 dtk (yang menyentuh war_laga), jadi ruang
-- Pilih Peran yang ditinggal semua orang tetap dibatalkan dan ongkosnya kembali walau tak ada yang membuka layar lagi.
create or replace function game.wb_sapu() returns trigger
language plpgsql security definer set search_path = game, public as $$
begin
  begin
    if pg_try_advisory_xact_lock(hashtext('wb')) then perform game.wb_proses_ruang(); end if;
  exception when others then
    raise warning 'wb_sapu: %', sqlerrm;       -- jangan pernah menggagalkan heartbeat laga lain
  end;
  return null;
end $$;
drop trigger if exists war_laga_wb_sapu on game.war_laga;
create trigger war_laga_wb_sapu after update on game.war_laga for each statement
  when (pg_trigger_depth() = 0) execute function game.wb_sapu();

-- ---------------------------------------------------------------------
-- Layar
-- ---------------------------------------------------------------------
create or replace function game.wb_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare
  v_gm boolean := game.is_gm(p_pid); v_rid bigint := game.wb_ruangku(p_pid); r game.wb_ruang; l game.war_laga; s game.wb_stat;
  v_fee bigint := greatest(0, game.cfg_num('WbOngkos', 15000))::bigint; v_alasan text := ''; v_gold bigint;
  v_hari date := (now() at time zone 'Asia/Jakarta')::date; q game.wb_antre;
begin
  if v_rid is not null then
    select * into r from game.wb_ruang where id = v_rid;
    if r.laga is not null then select * into l from game.war_laga where id = r.laga; end if;
  end if;
  select * into s from game.wb_stat where player_id = p_pid;
  select * into q from game.wb_antre where player_id = p_pid;
  select gold into v_gold from game.players where player_id = p_pid;
  if not (game.wb_on() and game.valodoom_umum()) then v_alasan := 'tutup';
  elsif game.maint_active() then v_alasan := 'pemeliharaan';
  elsif s.larang_sampai > now() then v_alasan := 'larang';
  elsif not game.wb_di_valodoom(p_pid) then v_alasan := 'berlabuh';
  elsif v_gold < v_fee then v_alasan := 'gold';
  end if;
  return jsonb_build_object(
    'on', game.wb_on(), 'gm', v_gm, 'boleh', v_alasan = '', 'alasan', v_alasan,
    'ongkos', v_fee, 'keping', game.cfg_num('WbKeping', 150)::int,
    'kepingSisa', greatest(0, game.cfg_num('WbKepingHarian', 5)::int - case when s.hari = v_hari then s.keping_hari else 0 end),
    'rating', coalesce(s.rating, 1000), 'main', coalesce(s.main, 0), 'menang', coalesce(s.menang, 0),
    'larangSampai', case when s.larang_sampai > now() then game.wb_ms(s.larang_sampai) end,
    'antre', case when q.player_id is null then null else jsonb_build_object('sejak', game.wb_ms(q.masuk_at)) end,
    'nAntre', (select count(*) from game.wb_antre where lihat_at > now() - interval '20 seconds'),
    'ruang', case when v_rid is null or r.status <> 'pilih' then null else jsonb_build_object(
      'id', r.id, 'uji', r.uji, 'sampai', game.wb_ms(r.pilih_sampai),
      'stat', (select jsonb_object_agg(x, game.wb_cfg(null, x) - 'wb') from unnest(array['penggempur', 'pemburu', 'benteng', 'rawat']) x),
      'anggota', (select jsonb_agg(jsonb_build_object('nama', a.nama, 'tim', a.tim, 'peran', a.peran, 'bot', a.bot, 'kunci', a.kunci or a.bot,
        'me', coalesce(a.player_id = p_pid, false)) order by a.slot) from game.wb_anggota a where a.ruang = r.id)) end,
    'laga', case when l.id is null or l.status not in ('lobi', 'jalan') then null else jsonb_build_object(
      'id', l.id, 'uji', r.uji, 'mulaiMs', game.wb_ms(l.mulai_at), 'durasi', l.durasi,
      'peserta', (select jsonb_agg(jsonb_build_object('nama', a.nama, 'tim', a.tim, 'peran', a.peran, 'bot', a.bot,
        'me', coalesce(a.player_id = p_pid, false)) order by a.slot) from game.wb_anggota a where a.ruang = r.id)) end,
    'sekarang', game.wb_ms(now()));
end $$;

create or replace function game.wb_hasil(p_pid uuid, p_laga bigint) returns jsonb
language plpgsql stable as $$
declare r game.wb_ruang; l game.war_laga; me game.wb_anggota; v_menang int; v_baris jsonb; v_h jsonb;
begin
  select * into r from game.wb_ruang where laga = p_laga;
  if not found then raise exception 'Laga itu tidak ditemukan.'; end if;
  select * into me from game.wb_anggota where ruang = r.id and player_id = p_pid;
  if not found then raise exception 'Kamu tidak ikut laga itu.'; end if;
  select * into l from game.war_laga where id = p_laga;
  if l.status in ('lobi', 'jalan') then return jsonb_build_object('siap', false); end if;
  if l.status <> 'selesai' then
    return jsonb_build_object('siap', true, 'batal', true, 'kembali', case when me.kembali then me.bayar else 0 end);
  end if;
  v_menang := coalesce((l.hasil ->> 'timMenang')::int, -1);
  select jsonb_agg(x.o order by x.tim, x.skor desc) into v_baris from (
    select p.tim, p.dmg + 400 * p.tenggelamkan + 250 * coalesce((e ->> 'bantu')::int, 0) + 0.5 * coalesce((e ->> 'sembuh')::bigint, 0)
        + case when p.tim = v_menang then 500 else 0 end as skor,
      jsonb_build_object('slot', p.slot, 'nama', p.nama, 'tim', p.tim, 'peran', p.peran, 'bot', p.bot, 'me', p.slot = me.slot,
        'dmg', p.dmg, 'ditahan', p.ditahan, 'tenggelamkan', p.tenggelamkan, 'bantu', coalesce((e ->> 'bantu')::int, 0),
        'sembuh', coalesce((e ->> 'sembuh')::bigint, 0), 'selamat', coalesce(p.selamat, false), 'tenggelamMs', p.tenggelam_ms,
        'skor', round(p.dmg + 400 * p.tenggelamkan + 250 * coalesce((e ->> 'bantu')::int, 0) + 0.5 * coalesce((e ->> 'sembuh')::bigint, 0)
          + case when p.tim = v_menang then 500 else 0 end)) as o
    from game.war_peserta p
    left join lateral (select y as e from jsonb_array_elements(coalesce(l.hasil -> 'peserta', '[]'::jsonb)) y where (y ->> 'slot')::int = p.slot limit 1) h on true
    where p.laga = p_laga) x;
  -- penghargaan: nama pemilik angka terbesar (angka 0 = tidak diberikan)
  select jsonb_agg(jsonb_build_object('kunci', g.kunci, 'nama', t.nama, 'angka', t.n, 'me', t.me) order by g.urut) into v_h
  from (values (1, 'mvp', 'skor', ''), (2, 'dmg', 'dmg', ''), (3, 'tenggelamkan', 'tenggelamkan', ''), (4, 'bantu', 'bantu', ''),
    (5, 'benteng', 'ditahan', 'benteng'), (6, 'rawat', 'sembuh', 'rawat')) g(urut, kunci, kolom, peran)
  join lateral (
    select o ->> 'nama' as nama, (o ->> g.kolom)::numeric as n, (o ->> 'me')::boolean as me
    from jsonb_array_elements(v_baris) o
    where (g.peran = '' or o ->> 'peran' = g.peran) and (o ->> g.kolom)::numeric > 0
    order by (o ->> g.kolom)::numeric desc, (o ->> 'slot')::int limit 1) t on true;
  return jsonb_build_object('siap', true, 'batal', false, 'uji', r.uji, 'timMenang', v_menang, 'sebab', l.hasil ->> 'sebab',
    'durasiMs', (l.hasil ->> 'durasiMs')::bigint, 'timSaya', me.tim, 'peserta', coalesce(v_baris, '[]'::jsonb),
    'penghargaan', coalesce(v_h, '[]'::jsonb), 'keping', me.keping, 'kembali', case when me.kembali then me.bayar else 0 end,
    'ongkos', me.bayar, 'ratingLama', me.rating_lama, 'ratingBaru', me.rating_baru);
end $$;

-- ---------------------------------------------------------------------
-- api_laga([aksi, ...])
--   ['status']            keadaan antrean / ruang / laga (dipanggil berkala; sekaligus tanda "masih di sini")
--   ['antre'] ['keluar']  masuk / tinggalkan antrean (keluar dari ruang Pilih Peran = batal untuk semua, tercatat)
--   ['peran', p, kunci]   pilih Peran di ruang
--   ['tiket']             tiket masuk Server Gelanggang
--   ['hasil', laga]       hasil dan penghargaan
--   ['uji', durasi] ['on', 0|1]   khusus GM
-- ---------------------------------------------------------------------
create or replace function public.api_laga(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare
  v_me game.players; v_id uuid; v_act text := lower(coalesce(game.arg(a, 0), 'status')); v_gm boolean;
  v_rid bigint; r game.wb_ruang; v_v jsonb; v_slot int; v_tim int; v_laga bigint; v_exp bigint; i int;
  v_bot text[] := array['pemburu', 'benteng', 'rawat', 'penggempur', 'penggempur', 'penggempur', 'pemburu', 'benteng', 'rawat'];
begin
  -- kunci 'wb' diambil SEBELUM baris pemain disentuh, supaya tidak saling tunggu. 'status' tidak mengantre: bila sibuk, lewati proses.
  if v_act = 'status' then
    if pg_try_advisory_xact_lock(hashtext('wb')) then
      update game.wb_antre set lihat_at = now() where player_id = game.uid();
      update game.wb_anggota set lihat_at = now() where player_id = game.uid() and ruang in (select id from game.wb_ruang where status = 'pilih');
      perform game.wb_proses();
    end if;
    v_me := game.me(false);
    return game.wb_view(v_me.player_id);
  end if;
  if v_act <> 'tiket' and v_act <> 'hasil' then perform pg_advisory_xact_lock(hashtext('wb')); end if;
  v_me := game.me(false); v_id := v_me.player_id; v_gm := game.is_gm(v_id);
  v_rid := game.wb_ruangku(v_id);

  if v_act = 'antre' then
    if v_rid is not null or game.war_aktif(v_id) is not null then raise exception 'Kamu sedang berada di sebuah laga.'; end if;
    v_v := game.wb_view(v_id);
    if not (v_v ->> 'boleh')::boolean then
      raise exception '%', case v_v ->> 'alasan' when 'berlabuh' then 'Merapatlah di Gelanggang Valodoom dulu, Kapten.'
        when 'gold' then 'Gold-mu belum cukup untuk ongkos laga.' when 'larang' then 'Terlalu sering meninggalkan laga. Antrean ditutup sementara.'
        when 'pemeliharaan' then 'Sedang pemeliharaan. Coba lagi nanti.' else 'Laga Bebas belum dibuka.' end;
    end if;
    insert into game.wb_antre(player_id) values (v_id) on conflict (player_id) do update set lihat_at = now();
    delete from game.war_antre where player_id = v_id;
    perform game.wb_proses();

  elsif v_act = 'keluar' then
    delete from game.wb_antre where player_id = v_id;
    select * into r from game.wb_ruang where id = v_rid and status = 'pilih';
    if found then
      perform game.wb_batal_ruang(r.id, 'seorang kapten mundur');
      if not r.uji then
        perform game.wb_catat_keluar(v_id);
        insert into game.wb_antre(player_id, masuk_at, lihat_at)
          select player_id, r.dibuat_at - interval '1 hour', lihat_at from game.wb_anggota
          where ruang = r.id and not bot and player_id is not null and player_id <> v_id
        on conflict (player_id) do nothing;
      end if;
    end if;

  elsif v_act = 'peran' then
    select * into r from game.wb_ruang where id = v_rid and status = 'pilih';
    if not found then raise exception 'Waktu memilih Peran sudah lewat.'; end if;
    update game.wb_anggota set peran = game.wb_peran(game.arg(a, 1)), kunci = coalesce(game.arg(a, 2), '') in ('1', 'true'), lihat_at = now()
    where ruang = r.id and player_id = v_id;
    perform game.wb_proses_ruang();

  elsif v_act = 'tiket' then
    select * into r from game.wb_ruang where id = v_rid and status = 'laga';
    if not found then raise exception 'Kamu tidak sedang berada di sebuah laga.'; end if;
    v_laga := r.laga;
    select slot, tim into v_slot, v_tim from game.war_peserta where laga = v_laga and player_id = v_id;
    v_exp := floor(extract(epoch from now()))::bigint + game.cfg_num('WarTiketDetik', 120)::bigint;
    return jsonb_build_object('laga', v_laga, 'slot', v_slot, 'tim', v_tim, 'mode', 'bebas', 'tiket', game.war_tiket(v_id, v_laga, v_exp),
      'ws', '/war/ws', 'mulaiMs', (select game.wb_ms(mulai_at) from game.war_laga where id = v_laga), 'sekarang', game.wb_ms(now()));

  elsif v_act = 'hasil' then
    return game.wb_hasil(v_id, game.arg_int(a, 1));

  elsif v_act = 'uji' then
    if not v_gm then raise exception 'Perintah ini khusus GM.'; end if;
    if v_rid is not null or game.war_aktif(v_id) is not null then raise exception 'Kamu sedang berada di sebuah laga.'; end if;
    insert into game.wb_ruang(uji, durasi, pilih_sampai)
    values (true, greatest(60, least(coalesce(game.arg_int(a, 1), 300), 1800))::int, now() + make_interval(secs => game.cfg_num('WbPilihDetik', 30)))
    returning id into v_rid;
    insert into game.wb_anggota(ruang, slot, player_id, nama, tim) values (v_rid, 1, v_id, game.wb_nama(v_id), 0);
    for i in 1 .. 9 loop
      insert into game.wb_anggota(ruang, slot, player_id, nama, tim, bot, peran, kunci)
      values (v_rid, i + 1, null, 'Bot ' || (i + 1), case when i <= 4 then 0 else 1 end, true, v_bot[i], true);
    end loop;
    delete from game.wb_antre where player_id = v_id;

  elsif v_act = 'on' then
    if not v_gm then raise exception 'Perintah ini khusus GM.'; end if;
    perform game.cfg_set('LagaBebasOn', case when game.arg(a, 1) in ('1', 'true') then '1' else '0' end);
  else
    raise exception 'Aksi tidak dikenal.';
  end if;
  return game.wb_view(v_id);
end $$;
select game.expose('api_laga');

do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'game' and p.proname like 'wb\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end $$;
