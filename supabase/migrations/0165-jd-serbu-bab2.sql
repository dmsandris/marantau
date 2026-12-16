-- =====================================================================
-- Murka Jhonpeace dandy · Fase D · Bab 2 "Tali yang Dipotong" (KONSEP Lanjutan §9, NASKAH §6 Bab 2)
--
--   2.1  "Gelas yang Tak Dilap" : Lapau Sunda, Mas Bhims (25 Des - JdUmpan)       step 3 -> 4   api_jd(['bhims'])
--   2.2  "Lunas yang Menunggu"   : FreeYork, Bang Togar + mini game (sebelum JdUmpan) step 4 -> 5   api_jd(['togar'])
--   2.3  Malam Umpan (S3)        : JdUmpan, global. Step 5 -> 6 (kapal pengawal). Mas Bhims gugur (jd_global.umpan_at)
--   2.4  Putus Tiga Lumbung      : serbu solo (jd_serbu), HP bersama (jd_lumbung), Papan Penyerbu (tab Lumbung)
--                                  ketiganya jatuh -> lumbung_putus_at, fase cegat2, step 3..6 -> 7
--
-- Serbu solo: api_jd(['serbu_mulai', target]) membekukan konfigurasi kapal; klien menjalankan arena 120 dtk
-- dan melapor api_jd(['serbu_hit', sesi, {h, mundur, akhir}]). Server memotong laporan dengan pagar DPS Raja Minyak
-- (kumulatif per sesi), mengalikan JdDmgKali, lalu mengurangi HP lumbung secara atomik (baris dikunci).
-- Kontribusi (dmg efektif) dicatat per kapten; jumlah semua = HP lumbung yang hilang, tepat.
--
-- ATURAN KERAS (GM): tidak ada hadiah, jumlah hadiah, atau petunjuk hadiah di mana pun di bab ini.
-- Papan Penyerbu: tanpa angka HP; tanpa hadiah. Tidak menyentuh RajaMinyak / EventKlaas.
-- Aman diulang: semua create ... if not exists / or replace; Malam Umpan idempotent (jd_global.umpan_at).
-- =====================================================================

insert into game.config(key, value) values
  ('JdUmpan',          '2026-12-26T20:00:00+07:00'),   -- Malam Umpan (S3)
  ('JdLumbungHp',      '30000'),                       -- HP tiap lumbung (tiga lumbung)
  ('JdDmgKali',        '0.22'),                        -- pengali damage serbu (kenop kalibrasi; GM boleh ubah tanpa deploy)
  ('JdSerbuDetik',     '120'),                         -- lama satu serbuan (dtk)
  ('JdSerbuJeda',      '600'),                         -- jeda antar serbuan per kapten (dtk)
  ('JdSerbuMaksHari',  '6'),                           -- batas serbuan per kapten per hari WIB
  ('JdKerusakanSerbu', '25'),                          -- % kondisi maks yang hilang tiap serbuan (tunduk pada pagar harian)
  ('JdSerbuKondisiMin','30'),                          -- kondisi minimum (%) untuk memulai serbuan
  ('JdPenyerbuOn',     '1')                            -- Papan Penyerbu tampil (0 menyembunyikan, pencatatan jalan terus)
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- Tabel
-- ---------------------------------------------------------------------
create table if not exists game.jd_lumbung (
  id        text primary key check (id in ('barat', 'tengah', 'timur')),
  hp        numeric not null,
  hp_maks   numeric not null,
  putus_at  timestamptz
);
alter table game.jd_lumbung enable row level security;

create table if not exists game.jd_peserta (
  player_id      uuid primary key references game.players(player_id) on delete cascade on update cascade,
  dmg_lumbung    numeric not null default 0,       -- kontribusi efektif ke tiga lumbung (dasar Papan Penyerbu tab Lumbung)
  serbu_n        int not null default 0,           -- jumlah serbuan dimulai
  serbu_hari     date,                             -- hari WIB hitungan serbu_hari_n
  serbu_hari_n   int not null default 0,
  serbu_akhir_ms bigint not null default 0,        -- akhir serbuan terakhir (jam JD), dasar jeda
  umpan_hadir    boolean not null default false,   -- step >= 5 saat Malam Umpan (kapal pengawal)
  updated_at     timestamptz not null default now()
);
alter table game.jd_peserta enable row level security;
create index if not exists jd_peserta_umpan_idx on game.jd_peserta (player_id) where umpan_hadir;
create index if not exists jd_peserta_dmg_idx on game.jd_peserta (dmg_lumbung desc) where dmg_lumbung > 0;

create table if not exists game.jd_serbu (
  id         bigserial primary key,
  player_id  uuid not null references game.players(player_id) on delete cascade on update cascade,
  target     text not null,
  cfg        jsonb not null,                       -- konfigurasi kapal dibekukan saat mulai
  mulai_ms   bigint not null,
  akhir_ms   bigint not null,
  raw        numeric not null default 0,           -- damage mentah yang diterima (setelah pagar DPS, sebelum JdDmgKali)
  dmg        numeric not null default 0,           -- damage efektif (sesudah JdDmgKali dan sisa HP lumbung)
  kena_ms    bigint,
  status     text not null default 'jalan' check (status in ('jalan', 'selesai')),
  hasil      text
);
alter table game.jd_serbu enable row level security;
create unique index if not exists jd_serbu_satu on game.jd_serbu (player_id) where status = 'jalan';

-- ---------------------------------------------------------------------
-- Bantu
-- ---------------------------------------------------------------------
-- persen sisa HP tiap lumbung (bilangan bulat; tak pernah 0 selama masih berdiri). Kosong sebelum Malam Umpan.
create or replace function game.jd_lumbung_pct() returns jsonb
language sql stable as $$
  select coalesce(jsonb_object_agg(id, case when hp <= 0 then 0 else greatest(1, ceil(100 * hp / nullif(hp_maks, 0))::int) end), '{}'::jsonb)
    from game.jd_lumbung
$$;

-- spesifikasi kapal untuk serbuan (pola rm_cfg_kapal, 0139:530; HP pola KONSEP §11.3)
create or replace function game.jd_cfg_kapal(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare mx numeric; k numeric := 1;
begin
  begin mx := coalesce(game.voy_max_cond(p_pid), 100); exception when others then mx := 100; end;
  begin k := game.meriam_dmg_kali(p_pid); exception when others then k := 1; end;
  return jsonb_build_object(
    'hp', least(game.cfg_num('JdHpMaks', 9000), round(game.cfg_num('JdHpDasar', 3000) + greatest(0, mx - 100) * game.cfg_num('JdHpPerKondisi', 2))),
    'dmg', round(greatest(10, game.cfg_num('RmDmgKu', 88)) * k), 'kali', k, 'kondisiMaks', mx);
end $$;

create or replace function game.jd_peserta_pastikan(p_pid uuid) returns void
language sql as $$ insert into game.jd_peserta(player_id) values (p_pid) on conflict (player_id) do nothing $$;

-- ---------------------------------------------------------------------
-- Malam Umpan: sekali, idempotent. Dipanggil dari jd_cek() (lewat jd_view / api_jd) saat jam >= JdUmpan.
-- ---------------------------------------------------------------------
create or replace function game.jd_umpan_jalan() returns boolean
language plpgsql as $$
declare v_id int; v_at bigint := game.jd_cfg_ms('JdUmpan', '2026-12-26T20:00:00+07:00'); v_hp numeric := greatest(1, game.cfg_num('JdLumbungHp', 30000));
begin
  update game.jd_global set umpan_at = to_timestamp(v_at / 1000.0) where id = 1 and umpan_at is null returning id into v_id;
  if v_id is null then return false; end if;        -- sudah pernah: tidak ada efek ganda (chat sekali)
  insert into game.jd_lumbung(id, hp, hp_maks) values ('barat', v_hp, v_hp), ('tengah', v_hp, v_hp), ('timur', v_hp, v_hp)
  on conflict (id) do nothing;
  -- peserta yang sudah tuntas 2.2 = kapal pengawal
  with p as (
    update game.player_quests set step = 6, data = data || jsonb_build_object('t23', game.jd_now()), updated_at = now()
     where quest_id = 'jd' and step = 5 returning player_id)
  insert into game.jd_peserta(player_id, umpan_hadir) select player_id, true from p
  on conflict (player_id) do update set umpan_hadir = true, updated_at = now();
  perform game.sys_chat('Kabar Laut', 'Sebuah layar tua berlayar ke utara malam ini. Ia tak kembali.');
  return true;
end $$;
revoke all on function game.jd_umpan_jalan() from public, anon, authenticated;

create or replace function game.jd_cek() returns void
language plpgsql as $$
begin
  if game.jd_fase() in ('off', 'gosipA', 'gosipB', 'selesai') then return; end if;
  if not game.jd_mb_gugur() and game.jd_now() >= game.jd_cfg_ms('JdUmpan', '2026-12-26T20:00:00+07:00') then
    perform game.jd_umpan_jalan();
  end if;
end $$;
revoke all on function game.jd_cek() from public, anon, authenticated;

-- ketiga lumbung jatuh -> pasokan terputus (sekali). Kunci jd_global agar dua lumbung yang jatuh bersamaan tidak saling terlewat.
create or replace function game.jd_lumbung_cek_putus() returns boolean
language plpgsql as $$
declare v_id int;
begin
  perform 1 from game.jd_global where id = 1 for update;
  update game.jd_global set lumbung_putus_at = to_timestamp(game.jd_now() / 1000.0)
   where id = 1 and lumbung_putus_at is null and umpan_at is not null
     and (select count(*) from game.jd_lumbung) = 3
     and not exists (select 1 from game.jd_lumbung where hp > 0)
  returning id into v_id;
  if v_id is null then return false; end if;
  update game.player_quests set step = 7, data = data || jsonb_build_object('t24', game.jd_now()), updated_at = now()
   where quest_id = 'jd' and step between 3 and 6;
  perform game.sys_chat('Kabar Laut', 'Pasokan Panggung Agung terputus.');
  return true;
end $$;
revoke all on function game.jd_lumbung_cek_putus() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Hasil / kontribusi pribadi (persen dan peringkat; tanpa angka HP)
-- ---------------------------------------------------------------------
create or replace function game.jd_kontribusi(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v_tot numeric; v_d numeric; v_rk int; v_n int;
begin
  select coalesce(sum(dmg_lumbung), 0), count(*) filter (where dmg_lumbung > 0) into v_tot, v_n from game.jd_peserta;
  select dmg_lumbung into v_d from game.jd_peserta where player_id = p_pid;
  if coalesce(v_d, 0) <= 0 or v_tot <= 0 then return jsonb_build_object('persen', 0, 'peringkat', 0, 'penyerbu', v_n); end if;
  select count(*) + 1 into v_rk from game.jd_peserta where dmg_lumbung > v_d;
  return jsonb_build_object('persen', round(100 * v_d / v_tot, 1), 'peringkat', v_rk, 'penyerbu', v_n);
end $$;

create or replace function game.jd_serbu_hasil(p_pid uuid, p_sesi bigint) returns jsonb
language plpgsql stable as $$
declare s game.jd_serbu;
begin
  select * into s from game.jd_serbu where id = p_sesi and player_id = p_pid;
  if not found then return null; end if;
  return game.jd_kontribusi(p_pid) || jsonb_build_object('alasan', coalesce(s.hasil, ''), 'lumbung', game.jd_lumbung_pct());
end $$;

-- ---------------------------------------------------------------------
-- Serbu: mulai, lapor, tutup
-- ---------------------------------------------------------------------
-- tutup sesi: kondisi hilang JdKerusakanSerbu% (dipotong pagar harian yang sama dengan cegatan), jeda mulai dihitung
create or replace function game.jd_serbu_tutup(p_pid uuid, p_sesi bigint, p_alasan text, p_akhir bigint default null) returns void
language plpgsql as $$
declare s game.jd_serbu; mx numeric; rus numeric; sisa numeric;
begin
  select * into s from game.jd_serbu where id = p_sesi and player_id = p_pid and status = 'jalan' for update;
  if not found then return; end if;
  update game.jd_serbu set status = 'selesai', hasil = p_alasan where id = s.id;
  update game.jd_peserta set serbu_akhir_ms = coalesce(p_akhir, game.jd_now()), updated_at = now() where player_id = p_pid;
  begin
    mx := coalesce(game.voy_max_cond(p_pid), 100);
    rus := floor(mx * greatest(0, game.cfg_num('JdKerusakanSerbu', 25)) / 100);
    sisa := greatest(0, floor(game.jd_pagar(p_pid) - game.jd_hilang_hari(p_pid)));
    rus := least(rus, sisa);
    if rus > 0 then
      update game.ships set condition = greatest(1, condition - rus) where player_id = p_pid;
      insert into game.jd_cegat_hari as h (player_id, hari, kondisi_hilang) values (p_pid, game.jd_hari(), rus)
      on conflict (player_id, hari) do update set kondisi_hilang = h.kondisi_hilang + excluded.kondisi_hilang;
    end if;
  exception when others then
    raise warning '[jd serbu] kerusakan gagal: %', sqlerrm;
  end;
  perform game.log(p_pid, 'Serbuan ke lumbung terapung selesai. Kapalmu mundur dengan lambung berbekas.');
end $$;
revoke all on function game.jd_serbu_tutup(uuid, bigint, text, bigint) from public, anon, authenticated;

create or replace function game.jd_serbu_mulai(p_pid uuid, p_target text) returns jsonb
language plpgsql as $$
declare g game.jd_global; l game.jd_lumbung; ps game.jd_peserta; s game.jd_serbu; t bigint := game.jd_now(); v_cfg jsonb;
        v_hari date := game.jd_hari(); v_n int; v_id bigint; v_detik int := greatest(10, game.cfg_num('JdSerbuDetik', 120)::int);
        v_jeda bigint := greatest(0, game.cfg_num('JdSerbuJeda', 600))::bigint * 1000; v_maks int := greatest(1, game.cfg_num('JdSerbuMaksHari', 6)::int);
        v_mx numeric; v_cond numeric;
begin
  perform game.jd_cek();
  select * into g from game.jd_global where id = 1;
  if game.jd_fase() in ('off', 'gosipA', 'gosipB', 'selesai') or g.umpan_at is null then raise exception 'Belum ada lumbung yang terlihat, Kapten.'; end if;
  if g.lumbung_putus_at is not null then raise exception 'Pasokan sudah terputus, Kapten.'; end if;
  if game.jd_step(p_pid) < 3 then raise exception 'Kau belum ikut barisan, Kapten.'; end if;
  if game.in_transit(p_pid) then raise exception 'Merapatlah dulu, Kapten.'; end if;
  if game.s5_di_seberang(p_pid) or coalesce(game.pasir_era(p_pid), 'kini') <> 'kini' then raise exception 'Laut ini bukan laut lumbung, Kapten.'; end if;
  select * into l from game.jd_lumbung where id = lower(coalesce(p_target, ''));
  if not found then raise exception 'Lumbung itu tidak ada, Kapten.'; end if;
  if l.hp <= 0 then raise exception 'Lumbung itu sudah jatuh, Kapten. Pilih yang lain.'; end if;

  perform game.jd_peserta_pastikan(p_pid);
  select * into ps from game.jd_peserta where player_id = p_pid for update;       -- serialkan permintaan kapten yang sama
  -- sesi lama yang tertinggal (tab ditutup): tutup dulu, akhirnya dihitung dari waktu rencananya
  for s in select * from game.jd_serbu where player_id = p_pid and status = 'jalan' for update loop
    if t <= s.akhir_ms + 20000 then raise exception 'Kau masih dalam serbuan, Kapten.'; end if;
    perform game.jd_serbu_tutup(p_pid, s.id, 'basi', s.akhir_ms);
  end loop;
  select * into ps from game.jd_peserta where player_id = p_pid;
  if ps.serbu_akhir_ms > 0 and t < ps.serbu_akhir_ms + v_jeda then raise exception 'Layar dan meriammu belum siap, Kapten. Tunggu sebentar.'; end if;
  v_n := case when ps.serbu_hari = v_hari then ps.serbu_hari_n else 0 end;
  if v_n >= v_maks then raise exception 'Hari ini kapalmu sudah cukup, Kapten.'; end if;
  v_mx := coalesce(game.voy_max_cond(p_pid), 100);
  select condition into v_cond from game.ships where player_id = p_pid;
  if coalesce(v_cond, 0) < v_mx * game.cfg_num('JdSerbuKondisiMin', 30) / 100 then raise exception 'Lambungmu terlalu rusak untuk menyerbu, Kapten. Reparasi dulu.'; end if;

  v_cfg := game.jd_cfg_kapal(p_pid) || jsonb_build_object('detik', v_detik);
  insert into game.jd_serbu(player_id, target, cfg, mulai_ms, akhir_ms) values (p_pid, l.id, v_cfg, t, t + v_detik * 1000) returning id into v_id;
  update game.jd_peserta set serbu_n = serbu_n + 1, serbu_hari = v_hari, serbu_hari_n = v_n + 1, updated_at = now() where player_id = p_pid;
  return jsonb_build_object('sesi', v_id, 'arena', jsonb_build_object(
    'seed', (hashtextextended(p_pid::text || ':' || v_id::text, 0) & 2147483647), 'target', l.id, 'mulai', t, 'detik', v_detik,
    'hp', (v_cfg ->> 'hp')::numeric, 'dmg', (v_cfg ->> 'dmg')::numeric, 'lumbung', game.jd_lumbung_pct()));
end $$;
revoke all on function game.jd_serbu_mulai(uuid, text) from public, anon, authenticated;

-- laporan klien: p_h = damage mentah sejak laporan terakhir; p_mundur = kapal habis HP; p_akhir = klien menutup
create or replace function game.jd_serbu_hit(p_pid uuid, p_sesi bigint, p_h numeric, p_mundur boolean, p_akhir boolean) returns jsonb
language plpgsql as $$
declare s game.jd_serbu; l game.jd_lumbung; t bigint := game.jd_now(); v_dmgku numeric; v_el numeric; v_cap numeric; v_allow numeric;
        v_kena numeric; v_alasan text := null; v_putus boolean := false; v_kali numeric := greatest(0, game.cfg_num('JdDmgKali', 0.22));
begin
  select * into s from game.jd_serbu where id = p_sesi and player_id = p_pid for update;
  if not found then raise exception 'Serbuan itu tidak ada, Kapten.'; end if;
  if s.status <> 'jalan' then
    return jsonb_build_object('selesai', true, 'hasil', game.jd_serbu_hasil(p_pid, s.id), 'lumbung', game.jd_lumbung_pct());
  end if;
  v_dmgku := (s.cfg ->> 'dmg')::numeric;

  if t <= s.akhir_ms + 3000 and coalesce(p_h, 0) > 0 then          -- laporan yang datang terlalu lambat tidak menambah damage
    -- pagar DPS Raja Minyak (dua lambung, isi ulang 2,6 dtk, +35%, ledakan awal), dihitung KUMULATIF sejak mulai
    v_el := least((s.akhir_ms - s.mulai_ms) / 1000.0, greatest(0, (t - s.mulai_ms) / 1000.0) + 1.5);
    v_cap := v_dmgku * 2 / 2.6 * 1.35 * v_el + v_dmgku * 2.2;
    v_allow := greatest(0, least(least(1e7, p_h), v_cap - s.raw));
    select * into l from game.jd_lumbung where id = s.target for update;   -- kunci baris: pengurangan HP atomik antar kapten
    v_kena := least(l.hp, round(v_allow * v_kali, 2));
    if v_kena > 0 then
      update game.jd_lumbung set hp = hp - v_kena, putus_at = case when hp - v_kena <= 0 then to_timestamp(t / 1000.0) else putus_at end where id = s.target;
      update game.jd_serbu set raw = raw + v_allow, dmg = dmg + v_kena, kena_ms = t where id = s.id;
      update game.jd_peserta set dmg_lumbung = dmg_lumbung + v_kena, updated_at = now() where player_id = p_pid;
      if l.hp - v_kena <= 0 then
        perform game.sys_chat('Kabar Laut', 'Lumbung ' || initcap(l.id) || ' jatuh.');
        v_putus := game.jd_lumbung_cek_putus();
        v_alasan := 'jatuh';
      end if;
    elsif l.hp <= 0 then
      v_alasan := 'jatuh';
    end if;
  end if;
  if v_alasan is null then
    select * into l from game.jd_lumbung where id = s.target;
    if l.hp <= 0 then v_alasan := 'jatuh'; end if;
  end if;
  if v_alasan is null and coalesce(p_mundur, false) then v_alasan := 'mundur'; end if;
  if v_alasan is null and (coalesce(p_akhir, false) or t >= s.akhir_ms) then v_alasan := 'waktu'; end if;

  if v_alasan is not null then
    perform game.jd_serbu_tutup(p_pid, s.id, v_alasan, least(t, s.akhir_ms));
    return jsonb_build_object('selesai', true, 'putus', v_putus, 'hasil', game.jd_serbu_hasil(p_pid, s.id), 'lumbung', game.jd_lumbung_pct());
  end if;
  return jsonb_build_object('selesai', false, 'lumbung', game.jd_lumbung_pct());
end $$;
revoke all on function game.jd_serbu_hit(uuid, bigint, numeric, boolean, boolean) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Papan Penyerbu (tab Lumbung). Publik: non-peserta boleh melihat. Tanpa angka HP, tanpa hadiah.
-- ---------------------------------------------------------------------
create or replace function game.jd_penyerbu(p_pid uuid, p_tab text) returns jsonb
language plpgsql stable as $$
declare v_tot numeric; v_n int; v_rows jsonb;
begin
  if coalesce(game.cfg('JdPenyerbuOn'), '1') <> '1' then return jsonb_build_object('off', true); end if;
  if lower(coalesce(p_tab, 'lumbung')) <> 'lumbung' then
    return jsonb_build_object('tab', lower(p_tab), 'n', 0, 'baris', '[]'::jsonb, 'lumbung', game.jd_lumbung_pct());
  end if;
  select coalesce(sum(dmg_lumbung), 0), count(*) into v_tot, v_n from game.jd_peserta where dmg_lumbung > 0;
  with r as (
    select p.player_id, row_number() over (order by p.dmg_lumbung desc, p.player_id) rk, p.dmg_lumbung d, p.serbu_n
      from game.jd_peserta p where p.dmg_lumbung > 0)
  select coalesce(jsonb_agg(jsonb_build_object('rk', rk, 'nama', game.rm_nama(player_id),
           'kapal', coalesce((select nullif(ship_name, '') from game.ships where player_id = r.player_id), 'Kapal'),
           'serbu', serbu_n, 'persen', round(100 * d / v_tot, 1), 'aku', player_id = p_pid) order by rk), '[]'::jsonb)
    into v_rows from r where rk <= 50 or player_id = p_pid;
  return jsonb_build_object('tab', 'lumbung', 'n', v_n, 'baris', v_rows, 'lumbung', game.jd_lumbung_pct());
end $$;

-- ---------------------------------------------------------------------
-- Info serbu untuk klien: sisa serbuan hari ini, jeda, sesi aktif (tanpa angka HP)
-- ---------------------------------------------------------------------
create or replace function game.jd_serbu_info(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare ps game.jd_peserta; t bigint := game.jd_now(); v_maks int := greatest(1, game.cfg_num('JdSerbuMaksHari', 6)::int);
        v_jeda bigint := greatest(0, game.cfg_num('JdSerbuJeda', 600))::bigint * 1000; v_pakai int; v_aktif bigint;
begin
  select * into ps from game.jd_peserta where player_id = p_pid;
  v_pakai := case when ps.serbu_hari = game.jd_hari() then ps.serbu_hari_n else 0 end;
  select id into v_aktif from game.jd_serbu where player_id = p_pid and status = 'jalan' and akhir_ms + 20000 >= t;
  return jsonb_build_object('sisaHari', greatest(0, v_maks - coalesce(v_pakai, 0)),
    'jedaMs', case when coalesce(ps.serbu_akhir_ms, 0) > 0 then greatest(0, ps.serbu_akhir_ms + v_jeda - t) else 0 end,
    'aktif', coalesce(v_aktif, 0));
end $$;

-- ---------------------------------------------------------------------
-- Tampilan quest: + umpan, putus
-- ---------------------------------------------------------------------
create or replace function game.jd_quest_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare q game.player_quests; t bigint := game.jd_now(); v jsonb; tgt int; g game.jd_global;
begin
  select * into g from game.jd_global where id = 1;
  v := jsonb_build_object('boleh', t >= game.jd_cfg_ms('JdBab1Jam', '2026-12-20T12:00:00+07:00'),
                          'bab2', t >= game.jd_cfg_ms('JdBab2Buka', '2026-12-25T00:00:00+07:00'),
                          'umpan', g.umpan_at is not null, 'putus', g.lumbung_putus_at is not null,
                          'peserta', false, 'step', 0);
  select * into q from game.player_quests where player_id = p_pid and quest_id = 'jd' and step >= 1;
  if found then
    tgt := game.jd_papan_target(p_pid);
    v := v || jsonb_build_object('peserta', true, 'step', q.step, 'target', tgt,
                                 'poin', least(tgt, coalesce((q.data ->> 'poin')::int, 0)));
  end if;
  return v;
exception when others then
  return jsonb_build_object('boleh', false, 'bab2', false, 'peserta', false, 'step', 0);
end $$;

-- ---------------------------------------------------------------------
-- jd_view (menggantikan 0164). Kini volatile: memicu Malam Umpan secara malas (jd_cek). Tanpa hadiah.
--   + cine.umpan {at, hadir, nama[]}, lumbung {barat,tengah,timur} (persen), putus, serbu {sisaHari, jedaMs, aktif}
-- ---------------------------------------------------------------------
create or replace function game.jd_view(p_pid uuid) returns jsonb
language plpgsql as $$
declare f text; gug boolean; bob boolean; v jsonb; mulai bigint; usir bigint; g game.jd_global; cn jsonb; hadir boolean; nama jsonb; ps game.jd_peserta;
begin
  begin perform game.jd_cek(); exception when others then raise warning '[jd cek] %', sqlerrm; end;
  f := game.jd_fase(); gug := game.jd_mb_gugur();
  bob := gug and game.jd_now() >= game.jd_cfg_ms('JdBobby', '2026-12-27');
  if f = 'off' then
    if gug and coalesce(game.cfg('JdOn'), '1') = '1' then
      return jsonb_build_object('fase', f, 'now', game.jd_now(), 'gosip', 0, 'mbGugur', true, 'bobby', bob, 'tenang', false);
    end if;
    return null;
  end if;
  v := jsonb_build_object('fase', f, 'now', game.jd_now(), 'gosip', game.jd_gosip(),
    'mbGugur', gug, 'bobby', bob, 'tenang', f = 'tenang');
  begin
    if f not in ('gosipA', 'gosipB') then
      mulai := game.jd_cfg_ms('JdMulai', '2026-12-20T10:00:00+07:00');
      select u.at_ms into usir from game.jd_usir u where u.player_id = p_pid;
      cn := jsonb_build_object('muncul', mulai);
      select * into g from game.jd_global where id = 1;
      if g.umpan_at is not null then
        select * into ps from game.jd_peserta where player_id = p_pid;
        hadir := coalesce(ps.umpan_hadir, false);
        select coalesce(jsonb_agg(n), '[]'::jsonb) into nama from (
          select coalesce(nullif(s.ship_name, ''), 'Kapal') n
            from game.jd_peserta jp join game.ships s on s.player_id = jp.player_id
           where jp.umpan_hadir order by (jp.player_id = p_pid) desc, jp.player_id limit 12) x;
        cn := cn || jsonb_build_object('umpan', jsonb_build_object('at', (extract(epoch from g.umpan_at) * 1000)::bigint, 'hadir', hadir, 'nama', nama));
      end if;
      v := v || jsonb_build_object('cine', cn, 'usirAt', coalesce(usir, 0), 'cukup', game.jd_cukup(p_pid), 'q', game.jd_quest_view(p_pid));
      if g.umpan_at is not null then
        v := v || jsonb_build_object('lumbung', game.jd_lumbung_pct(), 'putus', g.lumbung_putus_at is not null);
        if game.jd_step(p_pid) >= 3 then v := v || jsonb_build_object('serbu', game.jd_serbu_info(p_pid)); end if;
      end if;
    end if;
  exception when others then null;
  end;
  return v;
exception when others then
  return null;
end $$;

-- ---------------------------------------------------------------------
-- Status GM (menggantikan 0161): + Malam Umpan, lumbung (angka asli untuk GM), kalibrasi, proyeksi sisa hari
-- ---------------------------------------------------------------------
create or replace function game.jd_gm_status() returns jsonb
language plpgsql stable as $$
declare m text := lower(btrim(coalesce(game.cfg('JdTonyMode'), ''))); g game.jd_global; v_sisa numeric; v_24 numeric; v_proy numeric;
begin
  if m not in ('beku', 'normal') then m := ''; end if;
  select * into g from game.jd_global where id = 1;
  select coalesce(sum(hp), 0) into v_sisa from game.jd_lumbung;
  select coalesce(sum(dmg), 0) into v_24 from game.jd_serbu where mulai_ms >= game.jd_now() - 86400000;
  v_proy := case when v_24 > 0 then round(v_sisa / v_24, 1) else null end;
  return jsonb_build_object(
    'on', coalesce(game.cfg('JdOn'), '1') = '1',
    'fase', game.jd_fase(),
    'now', game.jd_now(),
    'mulai', game.jd_cfg_ms('JdMulai', '2026-12-20T10:00:00+07:00'),
    'tonyMode', m,
    'tonyBeku', game.jd_tony_beku(),
    'harta', game.th_harta(),
    'umpanJam', game.jd_cfg_ms('JdUmpan', '2026-12-26T20:00:00+07:00'),
    'umpan', g.umpan_at is not null,
    'putus', g.lumbung_putus_at is not null,
    'dmgKali', game.cfg_num('JdDmgKali', 0.22),
    'lumbung', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'hp', hp, 'maks', hp_maks) order by id), '[]'::jsonb) from game.jd_lumbung),
    'penyerbu', (select count(*) from game.jd_peserta where dmg_lumbung > 0),
    'proyeksiHari', v_proy);
end $$;

-- ---------------------------------------------------------------------
-- api_jd (menggantikan 0164): + bhims (2.1), togar (2.2), serbu_mulai, serbu_hit, penyerbu; dengar -> step 7 bila pasokan sudah putus
-- Idempotent: mengulang aksi yang sudah terjadi tidak mengubah apa pun.
-- ---------------------------------------------------------------------
create or replace function public.api_jd(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_me game.players := game.me(); v_pid uuid := v_me.player_id; v_act text := lower(coalesce(game.arg(a, 0), 'status'));
        v_f text; v_city text; q game.player_quests; g game.jd_global; p jsonb; v_h numeric; v_sesi bigint; v_umpan bigint;
begin
  perform game.jd_cek();
  v_f := game.jd_fase();
  if v_act = 'status' then return jsonb_build_object('q', game.jd_quest_view(v_pid)); end if;

  -- Papan Penyerbu: publik (non-peserta boleh melihat)
  if v_act = 'penyerbu' then
    if v_f in ('off', 'gosipA', 'gosipB') then raise exception 'Belum ada kabar, Kapten.'; end if;
    return game.jd_penyerbu(v_pid, coalesce(game.arg(a, 1), 'lumbung'));
  end if;

  if v_act = 'serbu_mulai' then return game.jd_serbu_mulai(v_pid, game.arg(a, 1)); end if;
  if v_act = 'serbu_hit' then
    if coalesce(game.arg(a, 1), '') !~ '^[0-9]{1,18}$' then raise exception 'Serbuan itu tidak ada, Kapten.'; end if;
    v_sesi := game.arg(a, 1)::bigint;
    p := coalesce(game.arg_json(a, 2), '{}'::jsonb);
    v_h := case when jsonb_typeof(p -> 'h') = 'number' then least(1e7, greatest(0, (p ->> 'h')::numeric)) else 0 end;
    return game.jd_serbu_hit(v_pid, v_sesi, v_h, coalesce((p ->> 'mundur') = 'true', false), coalesce((p ->> 'akhir') = 'true', false));
  end if;

  if v_act not in ('mulai', 'dengar', 'bhims', 'togar') then raise exception 'Aksi tidak dikenal.'; end if;
  if v_f in ('off', 'gosipA', 'gosipB', 'selesai') then raise exception 'Belum ada kabar, Kapten.'; end if;
  if game.in_transit(v_pid) then raise exception 'Merapatlah dulu, Kapten.'; end if;
  v_city := game.current_city(v_pid);

  -- 2.1 Gelas yang Tak Dilap: Lapau Sunda, 25 Des sampai Malam Umpan
  if v_act = 'bhims' then
    if v_city is distinct from 'sunda_empire' then raise exception 'Aksi tidak dikenal.'; end if;
    select * into q from game.player_quests where player_id = v_pid and quest_id = 'jd' for update;
    if not found or q.step < 3 then raise exception 'Belum waktunya, Kapten.'; end if;
    if q.step >= 4 then return jsonb_build_object('ok', true, 'q', game.jd_quest_view(v_pid)); end if;
    if game.jd_now() < game.jd_cfg_ms('JdBab2Buka', '2026-12-25T00:00:00+07:00') then raise exception 'Orang yang kau cari baru bisa bicara di hari Natal.'; end if;
    if game.jd_mb_gugur() or game.jd_now() >= game.jd_cfg_ms('JdUmpan', '2026-12-26T20:00:00+07:00') then raise exception 'Belum waktunya, Kapten.'; end if;
    update game.player_quests set step = 4, data = data || jsonb_build_object('t21', game.jd_now()), updated_at = now() where player_id = v_pid and quest_id = 'jd';
    return jsonb_build_object('ok', true, 'q', game.jd_quest_view(v_pid));
  end if;

  -- 2.2 Lunas yang Menunggu: FreeYork, galangan; hanya sebelum Malam Umpan. Klien memanggil sesudah mini game lulus.
  if v_act = 'togar' then
    if v_city is distinct from 'freeyork' then raise exception 'Aksi tidak dikenal.'; end if;
    select * into q from game.player_quests where player_id = v_pid and quest_id = 'jd' for update;
    if not found or q.step < 4 then raise exception 'Belum waktunya, Kapten.'; end if;
    if q.step >= 5 then return jsonb_build_object('ok', true, 'q', game.jd_quest_view(v_pid)); end if;
    v_umpan := game.jd_cfg_ms('JdUmpan', '2026-12-26T20:00:00+07:00');
    if game.jd_mb_gugur() or game.jd_now() >= v_umpan then raise exception 'Kapal itu sudah berangkat.'; end if;
    update game.player_quests set step = 5, data = data || jsonb_build_object('t22', game.jd_now()), updated_at = now() where player_id = v_pid and quest_id = 'jd';
    return jsonb_build_object('ok', true, 'q', game.jd_quest_view(v_pid));
  end if;

  if not game.jd_kota_bab1(v_city) then raise exception 'Aksi tidak dikenal.'; end if;

  if v_act = 'mulai' then
    if game.jd_now() < game.jd_cfg_ms('JdBab1Jam', '2026-12-20T12:00:00+07:00') then raise exception 'Belum ada kabar, Kapten.'; end if;
    insert into game.player_quests(player_id, quest_id, step, data, started_at, updated_at)
    values (v_pid, 'jd', 1, jsonb_build_object('poin', 0, 'menang', '{}'::jsonb, 't11', game.jd_now()), now(), now())
    on conflict (player_id, quest_id) do update
      set step = 1, data = jsonb_build_object('poin', 0, 'menang', '{}'::jsonb, 't11', game.jd_now()), updated_at = now()
      where game.player_quests.step < 1;
    return jsonb_build_object('ok', true, 'q', game.jd_quest_view(v_pid));
  end if;

  -- 'dengar' (1.3). Bila pasokan sudah putus saat kartu dibaca, peserta menyusul langsung ke step 7.
  select * into q from game.player_quests where player_id = v_pid and quest_id = 'jd' for update;
  if not found or q.step < 1 then raise exception 'Aksi tidak dikenal.'; end if;
  if q.step = 1 then raise exception 'Papan Buruan belum tuntas, Kapten.'; end if;
  if q.step = 2 then
    select * into g from game.jd_global where id = 1;
    update game.player_quests set step = case when g.lumbung_putus_at is not null then 7 else 3 end,
           data = data || jsonb_build_object('t13', game.jd_now()), updated_at = now()
     where player_id = v_pid and quest_id = 'jd';
  end if;
  return jsonb_build_object('ok', true, 'q', game.jd_quest_view(v_pid));
end $$;
select game.expose('api_jd');
