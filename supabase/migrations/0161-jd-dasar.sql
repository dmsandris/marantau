-- =====================================================================
-- 0161 · Murka Jhonpeace dandy · Fase A: dasar
--   Rancangan: claude/KONSEP-Murka-Jhonpeace-Dandy.md (v1.1) §2, §3, §4, §6; cerita: NASKAH v2.2.
--   Isi fase ini saja: config Jd*, jam uji (jd_now), fase dunia (jd_fase), keadaan dunia (jd_global),
--   state klien (jd_view -> key 'jd' di api_getGameState), dan endpoint GM api_gmJd.
--   Cegatan, quest, serbu, Gelanggang, hadiah menyusul di migrasi berikutnya (tabel & kunci config ditambah di sana).
--
--   Semua fungsi JD memakai game.jd_now() (= game.dt_now()), jadi tes menggeser tanggal lewat DtClockOffset.
--   Tanggal tanpa zona = tanggal WIB. Rem darurat: JdOn = 0 mematikan seluruh efek JD seketika (data tidak dihapus).
--   Tidak ada hadiah, jumlah, atau petunjuk hadiah di state/gosip (aturan keras).
--   Aman diulang.
-- =====================================================================

insert into game.config(key, value) values
  ('JdOn',        '1'),                          -- sakelar darurat: 0 = seluruh efek JD mati
  ('JdGosipA',    '2026-12-12'),                 -- awal gosip periode A (WIB)
  ('JdGosipB',    '2026-12-16'),                 -- awal gosip periode B (WIB)
  ('JdMulai',     '2026-12-20T10:00:00+07:00'),  -- Panggung Agung muncul; cegatan mulai; Tony dan Kabut Abu-abu berhenti
  ('JdTenang',    '2026-12-25'),                 -- daftar tanggal WIB laut tenang (koma); cegatan 0%
  ('JdBobby',     '2026-12-27'),                 -- Bobby tampil di Lapau Sunda (sesudah Mas Bhims gugur)
  ('JdAkhir',     '2027-01-10'),                 -- batas darurat: lewat tanggal ini semua efek JD mati (KECUALI pembekuan Tony)
  ('JdTonyMode',  ''),                           -- '' ikut jadwal · 'beku' paksa hilang · 'normal' paksa kembali
  ('JdColHp',     '800855'),                     -- HP Colosseum (kolektif)
  ('JdJhonHp',    '80000')                       -- HP Jhonpeace (kolektif, persisten)
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- Keadaan dunia (satu baris, id = 1). Kolom yang belum dipakai fase A diisi fase berikutnya.
-- ---------------------------------------------------------------------
create table if not exists game.jd_global (
  id                int primary key check (id = 1),
  umpan_at          timestamptz,          -- Malam Umpan sudah berlangsung (Mas Bhims gugur)
  lumbung_putus_at  timestamptz,          -- tiga lumbung putus
  col_hp            bigint not null,      -- HP Colosseum
  col_nol_at        timestamptz,          -- Colosseum tumbang
  kontribusi_total  numeric not null default 0,
  titik             int not null default 0,  -- bitmask 75/50/25 sudah ditayangkan
  tarik             bigint not null default 0,
  gerbang_at        timestamptz,          -- gerbang tertarik (S5 selesai)
  jhon_hp           bigint not null,      -- HP Jhonpeace
  selesai_at        timestamptz           -- Jhonpeace terusir (S7 tayang)
);
alter table game.jd_global enable row level security;

insert into game.jd_global(id, col_hp, jhon_hp)
values (1, game.cfg_num('JdColHp', 800855)::bigint, game.cfg_num('JdJhonHp', 80000)::bigint)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- Jam dan tanggal
-- ---------------------------------------------------------------------
create or replace function game.jd_now() returns bigint
language sql stable as $$ select game.dt_now() $$;

-- hari WIB menurut jam JD
create or replace function game.jd_hari() returns date
language sql stable as $$ select (to_timestamp(game.jd_now() / 1000.0) at time zone 'Asia/Jakarta')::date $$;

-- teks tanggal/waktu -> ms epoch. Tanpa zona = WIB. Gagal parse = null.
create or replace function game.jd_ms_of(p_text text) returns bigint
language plpgsql stable as $$
declare v text := btrim(coalesce(p_text, ''));
begin
  if v = '' then return null; end if;
  if v ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then v := v || 'T00:00:00+07:00';
  elsif v !~ '[0-9]{2}:[0-9]{2}(:[0-9]{2}(\.[0-9]+)?)?\s*(Z|[+-][0-9]{2}(:?[0-9]{2})?)$' then v := v || '+07:00';
  end if;
  return (extract(epoch from v::timestamptz) * 1000)::bigint;
exception when others then
  return null;
end $$;

create or replace function game.jd_cfg_ms(p_key text, p_def text) returns bigint
language sql stable as $$ select coalesce(game.jd_ms_of(game.cfg(p_key)), game.jd_ms_of(p_def)) $$;

create or replace function game.jd_cfg_hari(p_key text, p_def text) returns date
language sql stable as $$ select (to_timestamp(game.jd_cfg_ms(p_key, p_def) / 1000.0) at time zone 'Asia/Jakarta')::date $$;

-- hari ini termasuk JdTenang (laut tenang)?
create or replace function game.jd_hari_tenang() returns boolean
language sql stable as $$
  select game.jd_hari()::text = any (string_to_array(replace(coalesce(game.cfg('JdTenang'), ''), ' ', ''), ','))
$$;

-- ---------------------------------------------------------------------
-- Fase dunia (KONSEP §3): satu fungsi, semua bagian bertanya padanya
--   off · gosipA · gosipB · cegat1 · tenang · cegat2 · serbu · gelanggang · selesai
--   'tenang' hanya menimpa fase cegatan (cegat1, cegat2, serbu); gelanggang dan selesai tidak pernah diubahnya.
--   Lewat JdAkhir (hari WIB > JdAkhir) = off. JdOn <> 1 = off.
-- ---------------------------------------------------------------------
create or replace function game.jd_fase() returns text
language plpgsql stable as $$
declare d date := game.jd_hari(); t bigint := game.jd_now(); g game.jd_global;
begin
  if coalesce(game.cfg('JdOn'), '1') <> '1' then return 'off'; end if;
  if d < game.jd_cfg_hari('JdGosipA', '2026-12-12') then return 'off'; end if;
  if d > game.jd_cfg_hari('JdAkhir', '2027-01-10') then return 'off'; end if;
  if t < game.jd_cfg_ms('JdMulai', '2026-12-20T10:00:00+07:00') then
    return case when d < game.jd_cfg_hari('JdGosipB', '2026-12-16') then 'gosipA' else 'gosipB' end;
  end if;
  select * into g from game.jd_global where id = 1;
  if g.selesai_at is not null then return 'selesai'; end if;
  if g.gerbang_at is not null then return 'gelanggang'; end if;
  if game.jd_hari_tenang() then return 'tenang'; end if;
  if g.col_nol_at is not null then return 'serbu'; end if;
  if g.lumbung_putus_at is not null then return 'cegat2'; end if;
  return 'cegat1';
end $$;

-- event sedang berjalan (dipakai War of Captains untuk mematikan Laga Bebas selama event)
create or replace function game.jd_berjalan() returns boolean
language sql stable as $$ select game.jd_fase() not in ('off', 'selesai') $$;

-- nomor gosip lapau: 0 tidak ada · 1 periode A · 2 periode B (nomor susulan menyusul di fase berikutnya)
create or replace function game.jd_gosip() returns int
language sql stable as $$ select case game.jd_fase() when 'gosipA' then 1 when 'gosipB' then 2 else 0 end $$;

-- Mas Bhims sudah gugur (Malam Umpan sudah berlangsung)
create or replace function game.jd_mb_gugur() returns boolean
language sql stable as $$ select coalesce((select umpan_at is not null from game.jd_global where id = 1), false) $$;

-- ---------------------------------------------------------------------
-- State klien (key 'jd' di api_getGameState): null di luar fase.
--   Pengecualian: Mas Bhims gugur adalah fakta cerita, jadi sesudah JdAkhir (fase off karena tanggal) kunci tetap
--   dikirim minimal selama JdOn = 1, supaya lapau tidak kembali menyebut Mas Bhims. JdOn = 0 = rem darurat: null.
--   Tanpa angka hadiah dan tanpa petunjuk hadiah.
-- ---------------------------------------------------------------------
create or replace function game.jd_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare f text := game.jd_fase(); gug boolean := game.jd_mb_gugur(); bob boolean;
begin
  bob := gug and game.jd_now() >= game.jd_cfg_ms('JdBobby', '2026-12-27');
  if f = 'off' then
    if gug and coalesce(game.cfg('JdOn'), '1') = '1' then
      return jsonb_build_object('fase', f, 'now', game.jd_now(), 'gosip', 0, 'mbGugur', true, 'bobby', bob, 'tenang', false);
    end if;
    return null;
  end if;
  return jsonb_build_object('fase', f, 'now', game.jd_now(), 'gosip', game.jd_gosip(),
    'mbGugur', gug, 'bobby', bob, 'tenang', f = 'tenang');
exception when others then
  return null;
end $$;

-- ---------------------------------------------------------------------
-- Status untuk Panel GM (game.jd_tony_beku() didefinisikan di 0162)
-- ---------------------------------------------------------------------
create or replace function game.jd_gm_status() returns jsonb
language plpgsql stable as $$
declare m text := lower(btrim(coalesce(game.cfg('JdTonyMode'), '')));
begin
  if m not in ('beku', 'normal') then m := ''; end if;
  return jsonb_build_object(
    'on', coalesce(game.cfg('JdOn'), '1') = '1',
    'fase', game.jd_fase(),
    'now', game.jd_now(),
    'mulai', game.jd_cfg_ms('JdMulai', '2026-12-20T10:00:00+07:00'),
    'tonyMode', m,
    'tonyBeku', game.jd_tony_beku(),
    'harta', game.th_harta());
end $$;

-- ---------------------------------------------------------------------
-- api_gmJd([aksi, ...]) — khusus GM
--   ['status']
--   ['tony', mode]   mode: 'beku' (paksa hilang) · 'jadwal' atau '' (ikut jadwal) · 'normal' (Kembalikan Tony)
-- ---------------------------------------------------------------------
create or replace function public.api_gmJd(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_id uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), 'status')); v_mode text;
begin
  if not game.is_gm(v_id) then raise exception 'Perintah ini khusus GM.'; end if;
  if v_act = 'tony' then
    v_mode := lower(btrim(coalesce(game.arg(a, 1), '')));
    if v_mode = 'jadwal' then v_mode := ''; end if;
    if v_mode not in ('', 'beku', 'normal') then raise exception 'Mode Tony tidak dikenal.'; end if;
    perform game.cfg_set('JdTonyMode', v_mode);
  elsif v_act <> 'status' then
    raise exception 'Aksi tidak dikenal.';
  end if;
  return game.jd_gm_status();
end $$;
select game.expose('api_gmjd');
