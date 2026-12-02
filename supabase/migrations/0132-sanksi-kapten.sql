-- =====================================================================
-- 0132 Sanksi Kapten (Guardian): peringatan, bekukan dagang, suspend, banned.
-- Diberikan GM lewat Panel GM (api_gmSanksi) atau Panel Ops (game.ops_sanksi, role mt_ops_sanksi).
--   * peringatan : tetap main; kartu peringatan sekali saat login (ditandai dilihat).
--   * bekukan    : login & berlayar boleh; beli/jual, peta harta, Bursa, transfer gold, PM, Kasino,
--                  duel dadu, Kongsi ditolak; pita merah di layar.
--   * suspend    : semua endpoint ditolak (MT_SANKSI, layar penuh), obrolan tertutup,
--                  kapal berhenti, bunga bank/utang & Kongsi dibekukan sampai sanksi berakhir.
--   * banned     : seperti suspend, tanpa batas waktu.
-- Alasan dipilih dari daftar (game.sanksi_alasan), kalimat "Guardian menemukan bahwa ...".
-- Tidak ada koreksi gold. Sanksi tidak pernah diberikan otomatis.
-- Pembungkus (akhiran _sk): mt_pre_request, api_mppulse, api_mppm. Aman diulang.
-- =====================================================================

create table if not exists game.sanksi (
  id           bigserial primary key,
  player_id    uuid not null references game.players(player_id) on update cascade on delete cascade,
  jenis        text not null,
  kode         text not null,
  alasan       text not null,
  catatan      text not null default '',       -- catatan internal GM, tidak tampil ke pemain
  mulai        timestamptz not null default now(),
  sampai       timestamptz,                    -- null = permanen (banned) / tanpa durasi (peringatan)
  oleh         text not null default '',
  sumber       text not null default 'panel',  -- panel | gm | telegram
  bukti        jsonb not null default '{}'::jsonb,
  dilihat_at   timestamptz,                    -- peringatan sudah dibaca pemain
  dicabut_at   timestamptz,
  dicabut_oleh text,
  beku         jsonb,                          -- potret pembekuan (suspend/banned)
  pulih_at     timestamptz                     -- pembekuan sudah dikembalikan
);
do $$ begin
  alter table game.sanksi add constraint sanksi_jenis_chk check (jenis in ('peringatan', 'bekukan', 'suspend', 'banned'));
exception when duplicate_object then null; end $$;
create index if not exists sanksi_buka_idx on game.sanksi (player_id) where dicabut_at is null and pulih_at is null;
create index if not exists sanksi_player_idx on game.sanksi (player_id, id desc);
alter table game.sanksi enable row level security;
revoke all on game.sanksi from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Daftar alasan (kalimat yang dilihat pemain)
-- ---------------------------------------------------------------------
create or replace function game.sanksi_alasan_daftar() returns jsonb
language sql immutable as $$
  select '[
    {"kode":"skrip","judul":"Skrip atau bot","kalimat":"Guardian menemukan bahwa akun ini memakai skrip atau bot untuk bermain secara otomatis."},
    {"kode":"pindah_gold","judul":"Memindah gold antar akun","kalimat":"Guardian menemukan bahwa akun ini memindahkan gold antar akun dalam jumlah besar."},
    {"kode":"eksploit","judul":"Eksploit celah game","kalimat":"Guardian menemukan bahwa akun ini memanfaatkan celah permainan untuk mencetak gold."},
    {"kode":"peta_harta","judul":"Loop peta harta","kalimat":"Guardian menemukan bahwa akun ini membeli dan menggali peta harta berulang secara tidak wajar."},
    {"kode":"bursa","judul":"Harga Bursa tidak wajar","kalimat":"Guardian menemukan bahwa akun ini memakai Bursa dengan harga tidak wajar untuk memindahkan kekayaan."},
    {"kode":"dadu","judul":"Mengatur duel dadu","kalimat":"Guardian menemukan bahwa akun ini mengatur hasil duel dadu untuk memindahkan gold."},
    {"kode":"multi_akun","judul":"Banyak akun","kalimat":"Guardian menemukan bahwa akun ini dijalankan bersama akun lain milik orang yang sama untuk keuntungan."},
    {"kode":"perilaku","judul":"Perilaku buruk","kalimat":"Guardian menemukan bahwa akun ini mengirim pesan yang menyerang atau mengganggu kapten lain."}
  ]'::jsonb
$$;

create or replace function game.sanksi_alasan(p_kode text) returns text
language sql immutable as $$
  select x ->> 'kalimat' from jsonb_array_elements(game.sanksi_alasan_daftar()) x where x ->> 'kode' = p_kode
$$;

-- Sanksi yang sedang berlaku (terberat dulu). Peringatan tidak ikut.
create or replace function game.sanksi_aktif(p_pid uuid) returns game.sanksi
language sql stable as $$
  select * from game.sanksi
  where player_id = p_pid and dicabut_at is null and jenis <> 'peringatan'
    and (sampai is null or sampai > now()) and (pulih_at is null)
  order by case jenis when 'banned' then 0 when 'suspend' then 1 else 2 end, id desc
  limit 1
$$;

create or replace function game.sanksi_wib(p_t timestamptz) returns text
language sql immutable as $$
  select case when p_t is null then null else to_char(p_t at time zone 'Asia/Jakarta', 'DD-MM-YYYY HH24:MI') || ' WIB' end
$$;

create or replace function game.sanksi_info(s game.sanksi) returns jsonb
language sql stable as $$
  select case when s.id is null then null else jsonb_build_object(
    'id', s.id, 'jenis', s.jenis, 'alasan', s.alasan, 'mulai', game.iso(s.mulai),
    'sampai', case when s.sampai is null then null else game.iso(s.sampai) end,
    'sampaiTx', game.sanksi_wib(s.sampai)) end
$$;

-- ---------------------------------------------------------------------
-- Pembekuan suspend/banned: kapal berhenti, bunga & Kongsi diam
-- ---------------------------------------------------------------------
create or replace function game.sanksi_bekukan(p_pid uuid) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare l record; v jsonb := jsonb_build_object('t', game.iso(now()), 'day', game.game_day());
begin
  select depart_at, arrive_at into l from game.player_location where player_id = p_pid for update;
  if l.arrive_at is not null then
    v := v || jsonb_build_object('voy', jsonb_build_object(
      'lalu', extract(epoch from (now() - coalesce(l.depart_at, now()))),
      'sisa', greatest(0, extract(epoch from (l.arrive_at - now())))));
    update game.player_location set depart_at = depart_at + interval '100 years', arrive_at = arrive_at + interval '100 years'
      where player_id = p_pid;
  end if;
  update game.kongsi set depart_at = depart_at + interval '100 years', kabar_at = kabar_at + interval '100 years',
    return_at = return_at + interval '100 years' where player_id = p_pid and status = 'laut';
  return v;
end $$;

create or replace function game.sanksi_pulihkan(p_id bigint) returns void
language plpgsql security definer set search_path = game, public as $$
declare s game.sanksi; v_mulai timestamptz; v_hari int; v_dur interval;
begin
  select * into s from game.sanksi where id = p_id for update;
  if s.id is null or s.pulih_at is not null or s.beku is null then
    update game.sanksi set pulih_at = coalesce(pulih_at, now()) where id = p_id and jenis in ('suspend', 'banned');
    return;
  end if;
  v_mulai := coalesce((s.beku ->> 't')::timestamptz, s.mulai);
  v_dur := now() - v_mulai;
  v_hari := greatest(0, game.game_day() - coalesce((s.beku ->> 'day')::int, game.game_day()));
  if s.beku ? 'voy' then
    update game.player_location set
      depart_at = now() - make_interval(secs => (s.beku #>> '{voy,lalu}')::float8),
      arrive_at = now() + make_interval(secs => (s.beku #>> '{voy,sisa}')::float8)
    where player_id = s.player_id and arrive_at is not null;
  end if;
  update game.kongsi set depart_at = depart_at - interval '100 years' + v_dur, kabar_at = kabar_at - interval '100 years' + v_dur,
    return_at = return_at - interval '100 years' + v_dur
  where player_id = s.player_id and status = 'laut' and return_at > now() + interval '50 years';
  if v_hari > 0 then
    update game.players set
      bank_last_interest_day = case when bank_last_interest_day is null then null else bank_last_interest_day + v_hari end,
      debt_last_interest_day = case when debt_last_interest_day is null then null else debt_last_interest_day + v_hari end
    where player_id = s.player_id;
  end if;
  update game.sanksi set pulih_at = now() where id = p_id;
end $$;

-- Suspend yang sudah lewat waktunya: kembalikan pembekuan (dipanggil gerbang & daftar).
create or replace function game.sanksi_cek_habis(p_pid uuid) returns void
language plpgsql security definer set search_path = game, public as $$
declare r record;
begin
  for r in select id from game.sanksi where player_id = p_pid and jenis = 'suspend' and dicabut_at is null and pulih_at is null
             and sampai is not null and sampai <= now() loop
    perform game.sanksi_pulihkan(r.id);
  end loop;
  -- bekukan yang habis cukup ditutup (tanpa pembekuan yang perlu dikembalikan)
  update game.sanksi set pulih_at = now()
    where player_id = p_pid and jenis = 'bekukan' and dicabut_at is null and pulih_at is null and sampai <= now();
end $$;

-- ---------------------------------------------------------------------
-- Inti: beri & cabut (dipakai GM, Panel Ops)
-- ---------------------------------------------------------------------
create or replace function game.sanksi_beri(p_username text, p_jenis text, p_kode text, p_jam numeric,
  p_catatan text, p_oleh text, p_sumber text, p_bukti jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid; v_alasan text; v_sampai timestamptz; v_lama game.sanksi; v_beku jsonb; v_id bigint; v_pub text;
begin
  select player_id into v_pid from game.players where lower(username) = lower(trim(coalesce(p_username, '')));
  if v_pid is null then raise exception 'Kapten tidak ditemukan.'; end if;
  if game.is_gm(v_pid) then raise exception 'Akun GM tidak bisa diberi sanksi.'; end if;
  if p_jenis not in ('peringatan', 'bekukan', 'suspend', 'banned') then raise exception 'Jenis sanksi tidak dikenal.'; end if;
  v_alasan := game.sanksi_alasan(p_kode);
  if v_alasan is null then raise exception 'Alasan tidak dikenal.'; end if;
  if p_jenis in ('bekukan', 'suspend') then
    if p_jam is null or p_jam <= 0 or p_jam > 24 * 365 then raise exception 'Durasi tidak sah.'; end if;
    v_sampai := now() + make_interval(secs => (p_jam * 3600)::float8);
  end if;
  perform game.sanksi_cek_habis(v_pid);

  if p_jenis in ('suspend', 'banned') then
    -- satu pembekuan saja: sanksi berat lama digantikan, potret pembekuannya dipindah
    select * into v_lama from game.sanksi where player_id = v_pid and jenis in ('suspend', 'banned')
      and dicabut_at is null and pulih_at is null order by id desc limit 1 for update;
    if v_lama.id is not null then
      v_beku := v_lama.beku;
      update game.sanksi set dicabut_at = now(), dicabut_oleh = 'diganti oleh sanksi baru', pulih_at = now() where id = v_lama.id;
    else
      v_beku := game.sanksi_bekukan(v_pid);
    end if;
  end if;

  insert into game.sanksi(player_id, jenis, kode, alasan, catatan, sampai, oleh, sumber, bukti, beku)
  values (v_pid, p_jenis, p_kode, v_alasan, left(coalesce(p_catatan, ''), 500), v_sampai, left(coalesce(p_oleh, ''), 60),
          coalesce(nullif(p_sumber, ''), 'panel'), coalesce(p_bukti, '{}'::jsonb), v_beku)
  returning id into v_id;

  begin
    insert into game.player_log(player_id, game_day, message)
    values (v_pid, game.game_day(), format('Guardian: sanksi %s (%s).', p_jenis, v_alasan));
  exception when others then null; end;
  -- "bel" ke kanal pribadi: klien langsung memanggil pulse, yang ditolak/membawa status sanksi
  begin
    v_pub := game.mp_pub_of(v_pid);
    if v_pub is not null then perform game.mp_rt('player:' || v_pub, 'sanksi', jsonb_build_object('j', p_jenis)); end if;
  exception when others then null; end;
  return jsonb_build_object('ok', true, 'id', v_id, 'jenis', p_jenis, 'alasan', v_alasan, 'sampai', game.sanksi_wib(v_sampai));
end $$;

create or replace function game.sanksi_cabut(p_id bigint, p_oleh text) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare s game.sanksi;
begin
  select * into s from game.sanksi where id = p_id for update;
  if s.id is null then raise exception 'Sanksi tidak ditemukan.'; end if;
  if s.dicabut_at is not null then return jsonb_build_object('ok', true, 'sudah', true); end if;
  if s.jenis in ('suspend', 'banned') and s.pulih_at is null then perform game.sanksi_pulihkan(p_id); end if;
  update game.sanksi set dicabut_at = now(), dicabut_oleh = left(coalesce(p_oleh, ''), 60) where id = p_id;
  begin
    insert into game.player_log(player_id, game_day, message) values (s.player_id, game.game_day(), format('Guardian: sanksi %s dicabut.', s.jenis));
  exception when others then null; end;
  return jsonb_build_object('ok', true);
end $$;

create or replace function game.sanksi_daftar(p_semua boolean default false) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare r record;
begin
  for r in select distinct player_id from game.sanksi where jenis in ('suspend', 'bekukan') and dicabut_at is null and pulih_at is null and sampai <= now() loop
    perform game.sanksi_cek_habis(r.player_id);
  end loop;
  return jsonb_build_object('alasan', game.sanksi_alasan_daftar(), 'list', coalesce((
    select jsonb_agg(x order by x.aktif desc, x.id desc) from (
      select s.id, p.username, coalesce(nullif(p.character_name, ''), p.username) as kapten, s.jenis, s.kode, s.alasan, s.catatan,
             game.iso(s.mulai) as mulai, game.iso(s.sampai) as sampai, game.sanksi_wib(s.sampai) as "sampaiTx", s.oleh, s.sumber,
             game.iso(s.dilihat_at) as dilihat, game.iso(s.dicabut_at) as dicabut, s.dicabut_oleh,
             (s.dicabut_at is null and (s.sampai is null or s.sampai > now()) and (s.jenis <> 'peringatan' or s.dilihat_at is null)) as aktif
      from game.sanksi s join game.players p on p.player_id = s.player_id
      where p_semua or s.mulai > now() - interval '90 days' or s.dicabut_at is null
      order by s.id desc limit 300) x), '[]'::jsonb));
end $$;

-- ---------------------------------------------------------------------
-- Pintu Panel Ops: satu fungsi, satu role (mt_ops_sanksi) yang hanya boleh memanggil ini
-- ---------------------------------------------------------------------
create or replace function game.ops_sanksi(p jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_aksi text := coalesce(p ->> 'aksi', '');
begin
  if v_aksi = 'daftar' then return game.sanksi_daftar(coalesce((p ->> 'semua')::boolean, false)); end if;
  if v_aksi = 'beri' then
    return game.sanksi_beri(p ->> 'username', p ->> 'jenis', p ->> 'kode', nullif(p ->> 'jam', '')::numeric,
      p ->> 'catatan', coalesce(p ->> 'oleh', 'Panel Ops'), coalesce(p ->> 'sumber', 'panel'), coalesce(p -> 'bukti', '{}'::jsonb));
  end if;
  if v_aksi = 'cabut' then return game.sanksi_cabut((p ->> 'id')::bigint, coalesce(p ->> 'oleh', 'Panel Ops')); end if;
  raise exception 'Aksi tidak dikenal.';
end $$;
revoke all on function game.ops_sanksi(jsonb) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'mt_ops_sanksi') then
    execute 'grant usage on schema game to mt_ops_sanksi';
    execute 'grant execute on function game.ops_sanksi(jsonb) to mt_ops_sanksi';
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Endpoint pemain & GM
-- ---------------------------------------------------------------------
-- api_sanksiStatus(['cek']) | (['lihat', id]) : sanksi aktif + peringatan yang belum dibaca. Lolos gerbang.
create or replace function public.api_sanksiStatus(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_me uuid := game.uid(); v_aksi text := coalesce(game.arg(a, 0), 'cek');
begin
  if v_me is null then return jsonb_build_object('aktif', null, 'peringatan', '[]'::jsonb); end if;
  if v_aksi = 'lihat' then
    update game.sanksi set dilihat_at = now(), pulih_at = now()
      where id = game.arg_int(a, 1) and player_id = v_me and jenis = 'peringatan' and dilihat_at is null;
  end if;
  perform game.sanksi_cek_habis(v_me);
  return jsonb_build_object(
    'aktif', game.sanksi_info(game.sanksi_aktif(v_me)),
    'peringatan', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'alasan', alasan, 'mulai', game.iso(mulai)) order by id)
      from game.sanksi where player_id = v_me and jenis = 'peringatan' and dilihat_at is null and dicabut_at is null), '[]'::jsonb));
end $$;
select game.expose('api_sanksistatus');

-- api_gmSanksi(['daftar']) | (['beri', username, jenis, kode, jam, catatan]) | (['cabut', id]). Hanya GM.
create or replace function public.api_gmSanksi(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_me uuid := game.uid(); v_aksi text := coalesce(game.arg(a, 0), ''); v_u text;
begin
  if not game.is_gm(v_me) then raise exception 'Aksi tidak dikenal.'; end if;
  select username into v_u from game.players where player_id = v_me;
  if v_aksi = 'daftar' then return game.sanksi_daftar(false); end if;
  if v_aksi = 'beri' then
    return game.sanksi_beri(game.arg(a, 1), game.arg(a, 2), game.arg(a, 3), nullif(game.arg(a, 4), '')::numeric, game.arg(a, 5), 'GM ' || v_u, 'gm');
  end if;
  if v_aksi = 'cabut' then return game.sanksi_cabut(game.arg_int(a, 1)::bigint, 'GM ' || v_u); end if;
  raise exception 'Aksi tidak dikenal.';
end $$;
select game.expose('api_gmsanksi');

-- ---------------------------------------------------------------------
-- Gerbang server (pembungkus mt_pre_request -> game.mt_pre_request_sk)
-- ---------------------------------------------------------------------
create or replace function game.sanksi_rpc_beku(p_fn text) returns boolean
language sql immutable as $$
  select p_fn in ('api_buy', 'api_sell', 'api_sellitem', 'api_buytreasuremap', 'api_digtreasure', 'api_buyformission',
                  'api_mpgift', 'api_mppostorder', 'api_mpbuyorder', 'api_kasino', 'api_mgdice', 'api_kongsi')
$$;

do $$ begin
  if to_regprocedure('game.mt_pre_request_sk()') is not null then drop function game.mt_pre_request_sk(); end if;
  alter function public.mt_pre_request() rename to mt_pre_request_sk;
  alter function public.mt_pre_request_sk() set schema game;
end $$;
revoke all on function game.mt_pre_request_sk() from public, anon, authenticated;

create or replace function public.mt_pre_request() returns void
language plpgsql security definer set search_path = game, public as $$
declare v_fn text; s game.sanksi; v_blok text;
begin
  perform game.mt_pre_request_sk();   -- pemeliharaan, ganti sandi, Pasir, seberang
  begin
    if auth.uid() is null then return; end if;
    if not exists (select 1 from game.sanksi where player_id = auth.uid() and dicabut_at is null and pulih_at is null) then return; end if;
    v_fn := substring(lower(coalesce(current_setting('request.path', true), '')) from 'rpc/([a-z0-9_]+)$');
    if v_fn is null or v_fn in ('api_ping', 'api_gmstatus', 'api_sanksistatus', 'api_authwhoami') then return; end if;
    begin perform game.sanksi_cek_habis(auth.uid()); exception when others then null; end;
    s := game.sanksi_aktif(auth.uid());
    if s.id is null then return; end if;
    if s.jenis in ('suspend', 'banned') then v_blok := 'sk';
    elsif s.jenis = 'bekukan' and game.sanksi_rpc_beku(v_fn) then v_blok := 'beku';
    end if;
  exception when others then
    return;   -- gagal-terbuka: gerbang ini tidak boleh mematikan game
  end;
  if v_blok = 'sk' then
    raise sqlstate 'PGRST' using
      message = json_build_object('code', 'MT_SANKSI', 'message', s.alasan, 'details', game.sanksi_info(s)::text)::text,
      detail = json_build_object('status', 403, 'status_text', 'Account suspended', 'headers', json_build_object())::text;
  elsif v_blok = 'beku' then
    raise exception 'Dagang akunmu dibekukan Guardian sampai %. %', game.sanksi_wib(s.sampai), s.alasan;
  end if;
end $$;
revoke all on function public.mt_pre_request() from public;
grant execute on function public.mt_pre_request() to anon, authenticated;

-- ---------------------------------------------------------------------
-- api_mpPulse membawa 'sk' (bekukan / peringatan belum dibaca). Bungkus -> game.api_mppulse_sk
-- ---------------------------------------------------------------------
do $$ begin
  drop function if exists game.api_mppulse_sk(jsonb);
  alter function public.api_mppulse(jsonb) rename to api_mppulse_sk;
  alter function public.api_mppulse_sk(jsonb) set schema game;
end $$;
revoke all on function game.api_mppulse_sk(jsonb) from public, anon, authenticated;

create or replace function public.api_mpPulse(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare r jsonb; v_me uuid; s game.sanksi; v_n int;
begin
  r := game.api_mppulse_sk(a);
  v_me := game.uid();
  begin
    if v_me is not null and exists (select 1 from game.sanksi where player_id = v_me and dicabut_at is null and pulih_at is null) then
      s := game.sanksi_aktif(v_me);
      select count(*) into v_n from game.sanksi where player_id = v_me and jenis = 'peringatan' and dilihat_at is null and dicabut_at is null;
      if s.id is not null or v_n > 0 then
        r := r || jsonb_build_object('sk', jsonb_build_object('aktif', game.sanksi_info(s), 'peringatan', v_n));
      end if;
    end if;
  exception when others then null;
  end;
  return r;
end $$;
select game.expose('api_mppulse');

-- ---------------------------------------------------------------------
-- api_mpPm: saat dagang dibekukan, mengirim PM ditolak (membaca tetap boleh). Bungkus -> game.api_mppm_sk
-- ---------------------------------------------------------------------
do $$ begin
  drop function if exists game.api_mppm_sk(jsonb);
  alter function public.api_mppm(jsonb) rename to api_mppm_sk;
  alter function public.api_mppm_sk(jsonb) set schema game;
end $$;
revoke all on function game.api_mppm_sk(jsonb) from public, anon, authenticated;

create or replace function public.api_mpPm(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare s game.sanksi;
begin
  if game.arg(a, 0) = 'kirim' then
    s := game.sanksi_aktif(game.uid());
    if s.id is not null and s.jenis = 'bekukan' then
      raise exception 'Pesan dibekukan Guardian sampai %. %', game.sanksi_wib(s.sampai), s.alasan;
    end if;
  end if;
  return game.api_mppm_sk(a);
end $$;
select game.expose('api_mppm');
