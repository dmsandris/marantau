-- =====================================================================
-- 0280 · BroomBack Island: pulau mini game sementara di bawah TooGood (Januari 2027).
--   Satu sakelar: Panel GM > "Nyalakan" (PmOn = 1). Sesudah itu semuanya otomatis: berita lapau, pulau di peta, papan,
--   penutupan (PmTutup), pembayaran keping sekali, pulau hilang (PmAkhir), kapal yang masih di sana pindah ke TooGood.
--   Sebelum dinyalakan, GM dan FiturPenguji sudah bisa masuk untuk mencoba; nilainya tidak masuk papan.
--
--   Nilai tidak pernah diterima dari HP. Alur: mulai (server memberi bibit soal) -> [siap] -> kirim catatan ketukan -> antre
--   -> layanan marantau-pm memainkan ulang catatan itu dengan inti yang sama (deploy/selfhost/pm/inti) -> pm_nilai.
--   Kalau layanan mati, catatan tetap antre. Sumur Ingatan: kata dan tebakan dipegang di sini.
--
--   Bungkus (akhiran _pm): spot_city, city_flavor, city_open, player_unlocks, quest_arrival_redirect, heal_city, ragam_pick.
--   paradiso_tick ditulis ulang: laju pemulihan per kota (pulau 1 detik, lainnya tetap 5 detik). Aman diulang.
-- =====================================================================
insert into game.config(key, value) values
  ('PmOn', '0'), ('PmMulai', ''), ('PmTutup', '2027-01-04T12:00:00+07:00'), ('PmCair', '2027-01-04T12:59:00+07:00'), ('PmAkhir', '2027-01-04T12:59:00+07:00'),
  ('PmDibayar', '0'), ('PmPerJam', '60'), ('PmHpDetik', '1'), ('PmAkunSebelum', '2026-12-31T00:00:00+07:00')
on conflict (key) do nothing;
-- jadwal dimajukan pemilik (31 Des 2026): papan ditutup 4 Jan 12.00, pulau hilang sekaligus hadiah dibayar 12.59. Hanya mengganti nilai bawaan yang lama.
update game.config c set value = x.baru
  from (values ('PmTutup', '2027-01-05T21:00:00+07:00', '2027-01-04T12:00:00+07:00'), ('PmCair', '2027-01-05T21:30:00+07:00', '2027-01-04T12:59:00+07:00'), ('PmAkhir', '2027-01-05T23:59:00+07:00', '2027-01-04T12:59:00+07:00')) x(key, lama, baru)
 where c.key = x.key and c.value = x.lama;

-- permainan dan hadiah juara 1-3 (keputusan pemilik, Hadiah-BroomBack-Island.xlsx; lima di antaranya direvisi 31 Des 2026)
create table if not exists game.pm_game (
  kode text primary key, urut int not null, nama text not null, jenis text not null, h1 int not null, h2 int not null, h3 int not null
);
alter table game.pm_game enable row level security;
insert into game.pm_game(kode, urut, nama, jenis, h1, h2, h3)
select k, o, n, j, coalesce(y.a, case t when 'B' then 800 when 'S' then 500 else 300 end), coalesce(y.b, case t when 'B' then 500 when 'S' then 300 else 200 end), coalesce(y.c, case t when 'B' then 300 when 'S' then 200 else 100 end)
  from (values
  ('ombak', 1, 'Susur Ombak', 'aksi', 'B'), ('tombak', 2, 'Tombak Laut', 'aksi', 'S'), ('lempar', 3, 'Lempar Tombak', 'aksi', 'S'), ('dapur', 4, 'Dapur Ramai', 'aksi', 'S'),
  ('batu', 5, 'Timbang Batu', 'waktu', 'S'), ('tali', 6, 'Jalin Tali', 'waktu', 'S'), ('tupai', 7, 'Bisik Tupai', 'aksi', 'S'), ('dengar', 8, 'Dengar Tanah', 'aksi', 'S'),
  ('tempa', 9, 'Tempa Pengait', 'aksi', 'B'), ('trek', 10, 'Trektrek-an', 'aksi', 'B'), ('peti', 11, 'Susun Peti', 'waktu', 'B'), ('manifest', 12, 'Cocokkan Manifest', 'waktu', 'R'),
  ('koin', 13, 'Timbang Koin', 'waktu', 'S'), ('kas', 14, 'Hitung Kas', 'waktu', 'R'), ('cap', 15, 'Urut Cap', 'waktu', 'R'), ('sumur', 16, 'Sumur Ingatan', 'waktu', 'S'),
  ('pantun', 17, 'Balas Pantun', 'waktu', 'R'), ('syahbandar', 18, 'Mata Syahbandar', 'waktu', 'R'), ('mercusuar', 19, 'Sandi Mercusuar', 'aksi', 'S'), ('pusaran', 20, 'Arus Pusaran', 'aksi', 'B'),
  ('gasing', 21, 'Adu Gasing', 'aksi', 'B'), ('angin', 22, 'Jaring Angin', 'aksi', 'S'), ('genderang', 23, 'Tari Genderang', 'aksi', 'S'), ('jejak', 24, 'Olah Jejak', 'waktu', 'R'),
  ('pesta', 25, 'Mata Pesta', 'waktu', 'R'), ('jarum', 26, 'Kunci Dua Jarum', 'waktu', 'S'), ('sandi', 27, 'Sandi Pelikan', 'waktu', 'R'), ('selam', 28, 'Selam Mutiara', 'aksi', 'B'),
  ('sembunyi', 29, 'Menyelinap', 'aksi', 'S'), ('buntuti', 30, 'Buntuti di Keramaian', 'aksi', 'R')) x(k, o, n, j, t)
  left join (values ('syahbandar', 500, 300, 200), ('jarum', 800, 500, 300), ('sandi', 1000, 800, 500), ('genderang', 1500, 1200, 900), ('dengar', 1000, 800, 500)) y(kode, a, b, c) on y.kode = x.k
on conflict (kode) do update set urut = excluded.urut, nama = excluded.nama, jenis = excluded.jenis, h1 = excluded.h1, h2 = excluded.h2, h3 = excluded.h3;

-- batas "cepat sekali" (ms): hanya tanda untuk GM di daftar periksa, tidak menolak apa pun
alter table game.pm_game add column if not exists cek_ms int not null default 0;
update game.pm_game g set cek_ms = x.ms from (values ('batu', 12000), ('tali', 15000), ('peti', 25000), ('manifest', 12000), ('koin', 12000), ('kas', 18000), ('cap', 6000), ('sumur', 12000),
  ('pantun', 25000), ('syahbandar', 8000), ('jejak', 8000), ('pesta', 8000), ('jarum', 8000), ('sandi', 15000)) x(k, ms) where g.kode = x.k;

create table if not exists game.pm_main (
  id        uuid primary key default gen_random_uuid(),
  player_id uuid not null references game.players(player_id) on delete cascade on update cascade,
  kode      text not null references game.pm_game(kode),
  bibit     bigint not null,
  uji       boolean not null default false,     -- GM / penguji: tidak masuk papan
  mulai     timestamptz not null default clock_timestamp(),
  siap      timestamptz,                        -- permainan aksi: saat hitung mundur selesai
  kirim     timestamptz,
  versi     int,
  log       jsonb,
  rahasia   jsonb,                              -- jawaban yang dipegang server. Sumur Ingatan: { kata, tebakan }, Timbang Koin: { odd, ronde, w, pick }
  status    text not null default 'main',       -- main | menunggu | sah | tolak | batal | coret (GM)
  ambil     timestamptz,
  s bigint, w bigint, alasan text
);
create index if not exists pm_main_antre on game.pm_main(kirim) where status = 'menunggu';
create index if not exists pm_main_pemain on game.pm_main(player_id, mulai desc);
alter table game.pm_main enable row level security;

create table if not exists game.pm_terbaik (
  player_id uuid not null references game.players(player_id) on delete cascade on update cascade,
  kode      text not null references game.pm_game(kode),
  s bigint not null, w bigint not null, at timestamptz not null, id uuid,
  primary key (player_id, kode)
);
alter table game.pm_terbaik enable row level security;

create table if not exists game.pm_bayar (      -- satu baris per juara: kunci ini mencegah bayar dua kali
  kode text not null, juara int not null, player_id uuid, nama text, keping int not null, at timestamptz not null default now(),
  primary key (kode, juara)
);
alter table game.pm_bayar enable row level security;
revoke all on game.pm_game, game.pm_main, game.pm_terbaik, game.pm_bayar from public, anon, authenticated;

create or replace function game.pm_jam(p_key text) returns timestamptz
language sql stable as $$ select nullif(btrim(coalesce(game.cfg(p_key), '')), '')::timestamptz $$;

-- off · buka · tutup (papan ditutup, pulau masih ada)
create or replace function game.pm_fase() returns text
language sql stable as $$
  select case when coalesce(game.cfg('PmOn'), '0') <> '1' or now() >= game.pm_jam('PmAkhir') then 'off'
              when now() >= game.pm_jam('PmTutup') then 'tutup' else 'buka' end
$$;
create or replace function game.pm_penguji(p_pid uuid) returns boolean
language sql stable as $$ select game.pm_fase() = 'off' and now() < game.pm_jam('PmAkhir') and (game.is_gm(p_pid) or game.fitur_on(p_pid, 'PmOn')) $$;
-- pulau hanya ada di Mare masa kini
create or replace function game.pm_ada(p_pid uuid) returns boolean
language sql stable as $$
  select p_pid is not null and (game.pm_fase() <> 'off' or game.pm_penguji(p_pid)) and not game.s5_di_seberang(p_pid) and coalesce(game.pasir_era(p_pid), 'kini') = 'kini'
$$;
-- boleh masuk papan: akun lama yang sudah tamat Harta Uda Gala, bukan GM
create or replace function game.pm_berhak(p_pid uuid) returns boolean
language sql stable as $$
  select not game.is_gm(p_pid) and game.gala_step(p_pid) >= 6
     and exists (select 1 from game.players where player_id = p_pid and created_at < game.pm_jam('PmAkunSebelum'))
$$;

-- ---------------------------------------------------------------------
-- Pulau
-- ---------------------------------------------------------------------
insert into game.cities(city_id, name, type, repair_cost_rate, image_url, map_x, map_y, sort, hidden) values
  ('pm_pulau', 'BroomBack Island', 'PmPulau', 1.0, '', 15, 98, 44, true)
on conflict (city_id) do update set name = excluded.name, type = excluded.type, map_x = excluded.map_x, map_y = excluded.map_y, sort = excluded.sort, hidden = true;
delete from game.market where city_id = 'pm_pulau';
-- CitiesVersion tidak dinaikkan: sejak 0168 versinya ikut berubah sendiri saat daftar kota pemain berubah.

do $$
begin
  drop function if exists game.spot_city_pm(text);                          alter function game.spot_city(text) rename to spot_city_pm;
  drop function if exists game.city_flavor_pm(text);                        alter function game.city_flavor(text) rename to city_flavor_pm;
  drop function if exists game.city_open_pm(uuid, text);                    alter function game.city_open(uuid, text) rename to city_open_pm;
  drop function if exists game.player_unlocks_pm(uuid);                     alter function game.player_unlocks(uuid) rename to player_unlocks_pm;
  drop function if exists game.quest_arrival_redirect_pm(uuid, text, text); alter function game.quest_arrival_redirect(uuid, text, text) rename to quest_arrival_redirect_pm;
  drop function if exists game.heal_city_pm(uuid, text);                    alter function game.heal_city(uuid, text) rename to heal_city_pm;
  drop function if exists game.ragam_pick_pm(uuid, text, int);              alter function game.ragam_pick(uuid, text, int) rename to ragam_pick_pm;
end $$;

create or replace function game.spot_city(p_city text) returns boolean
language sql immutable as $$ select p_city = 'pm_pulau' or game.spot_city_pm(p_city) $$;

create or replace function game.city_flavor(p_type text) returns text
language sql immutable as $$
  select case when p_type = 'PmPulau' then 'Lampu warna-warni di laut dalam. Tenda-tenda permainan berjejer di pasirnya, dan angin di sini entah kenapa menambal kapal.'
              else game.city_flavor_pm(p_type) end
$$;

create or replace function game.city_open(p_pid uuid, p_city text) returns boolean
language plpgsql stable as $$
begin
  if p_city = 'pm_pulau' then return game.pm_ada(p_pid); end if;
  return game.city_open_pm(p_pid, p_city);
end $$;

create or replace function game.player_unlocks(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare u jsonb := game.player_unlocks_pm(p_pid);
begin
  begin
    if game.pm_ada(p_pid) and not (coalesce(u, '[]'::jsonb) ? 'pm_pulau') then u := coalesce(u, '[]'::jsonb) || '["pm_pulau"]'::jsonb; end if;
  exception when others then null;
  end;
  return u;
end $$;

create or replace function game.quest_arrival_redirect(p_pid uuid, p_origin text, p_dest text) returns jsonb
language plpgsql as $$
begin
  if p_dest = 'pm_pulau' then
    if game.pm_ada(p_pid) then return null; end if;
    return jsonb_build_object('city', 'toogood', 'message', 'Lampu-lampu di laut dalam sudah padam. Kapalmu merapat di TooGood.');
  end if;
  return game.quest_arrival_redirect_pm(p_pid, p_origin, p_dest);
end $$;

create or replace function game.heal_city(p_pid uuid, p_city text) returns boolean
language plpgsql stable as $$
begin
  if p_city = 'pm_pulau' then return game.pm_ada(p_pid); end if;
  return game.heal_city_pm(p_pid, p_city);
end $$;

-- Buddy The Clown sedang libur merompak
create or replace function game.ragam_pick(p_pid uuid, p_dest text, p_lvl int) returns text
language plpgsql stable as $$
declare v text := game.ragam_pick_pm(p_pid, p_dest, p_lvl);
begin
  if v = 'buddy_clown' and game.pm_fase() <> 'off' then return case when p_lvl <= 2 then 'bon_krieq' else 'slimrabbit' end; end if;
  return v;
end $$;

create or replace function game.pm_heal_detik(p_city text) returns numeric
language sql stable as $$ select case when p_city = 'pm_pulau' then greatest(0.2, game.cfg_num('PmHpDetik', 1)) else 5 end $$;

-- salinan 0014 dengan laju per kota
create or replace function game.paradiso_tick(p_pid uuid) returns jsonb
language plpgsql as $$
declare l game.player_location; v_at timestamptz; n int; ship jsonb; eff_max numeric; cond numeric; gain numeric; v_dt numeric;
begin
  select * into l from game.player_location where player_id = p_pid;
  if not found or not game.heal_city(p_pid, l.city_id) or coalesce(l.destination_city_id, '') <> '' then
    delete from game.paradiso_heal where player_id = p_pid;
    return null;
  end if;
  v_dt := game.pm_heal_detik(l.city_id);
  select at into v_at from game.paradiso_heal where player_id = p_pid for update;
  if v_at is null then
    insert into game.paradiso_heal(player_id, at) values (p_pid, now()) on conflict (player_id) do nothing;
    return jsonb_build_object('healed', 0, 'full', false, 'nextMs', 5000, 'tiapMs', (v_dt * 1000)::int);
  end if;
  ship := game.ship_json(p_pid);
  eff_max := game.voy_num(ship -> 'EffectiveMaxCondition');
  cond := game.voy_num(ship -> 'Condition');
  n := floor(extract(epoch from (now() - v_at)) / v_dt)::int;
  if cond >= eff_max then
    update game.paradiso_heal set at = now() where player_id = p_pid;
    return jsonb_build_object('healed', 0, 'full', true, 'condition', cond, 'max', eff_max);
  end if;
  if n <= 0 then
    return jsonb_build_object('healed', 0, 'full', false, 'condition', cond, 'max', eff_max, 'tiapMs', (v_dt * 1000)::int,
      'nextMs', greatest(0, (v_dt * 1000)::int - floor(extract(epoch from (now() - v_at)) * 1000)::int));
  end if;
  gain := least(n, eff_max - cond);
  update game.ships set condition = least(eff_max, condition + gain) where player_id = p_pid;
  update game.paradiso_heal set at = v_at + make_interval(secs => (n * v_dt)::double precision) where player_id = p_pid;
  return jsonb_build_object('healed', gain, 'full', cond + gain >= eff_max, 'condition', cond + gain, 'max', eff_max, 'nextMs', 5000, 'tiapMs', (v_dt * 1000)::int);
end $$;

do $$
declare f text;
begin
  foreach f in array array['spot_city_pm(text)', 'city_flavor_pm(text)', 'city_open_pm(uuid, text)', 'player_unlocks_pm(uuid)', 'quest_arrival_redirect_pm(uuid, text, text)', 'heal_city_pm(uuid, text)', 'ragam_pick_pm(uuid, text, int)'] loop
    execute 'revoke all on function game.' || f || ' from public, anon, authenticated';
  end loop;
  if exists (select 1 from pg_roles where rolname = 'mt_ops_ro') then grant execute on function game.spot_city_pm(text) to mt_ops_ro; end if;   -- lihat 0181
end $$;

-- ---------------------------------------------------------------------
-- Papan, hadiah, penutupan
-- ---------------------------------------------------------------------
create or replace function game.pm_papan(p_kode text) returns table(r int, player_id uuid, nama text, s bigint, w bigint)
language sql stable as $$
  select (row_number() over (order by t.s desc, t.w, t.at, t.player_id))::int, t.player_id, coalesce(nullif(btrim(p.character_name), ''), 'Kapten'), t.s, t.w
    from game.pm_terbaik t join game.players p on p.player_id = t.player_id where t.kode = p_kode and t.s > 0
$$;

create or replace function game.pm_siar(p_tx text) returns void
language plpgsql as $$
declare v_mid bigint; v_msg jsonb;
begin
  insert into game.mp_chat_channels as ch (channel, last_id) values ('g', 1)
  on conflict (channel) do update set last_id = ch.last_id + 1 returning last_id into v_mid;
  v_msg := jsonb_build_object('id', v_mid, 'p', 'sys', 'n', 'Buddy The Clown', 'a', '', 'ts', game.now_ms(), 'city', 'toogood', 'tx', p_tx);
  insert into game.mp_chat(channel, id, msg) values ('g', v_mid, v_msg);
  delete from game.mp_chat where channel = 'g' and id <= v_mid - 60;
  perform game.mp_rt('chat:global', 'chat', v_msg);
end $$;

create or replace function game.pm_usir() returns void
language plpgsql as $$
begin
  update game.player_location set destination_city_id = 'toogood' where destination_city_id = 'pm_pulau' and not game.pm_ada(player_id);
  update game.player_location set city_id = 'toogood' where city_id = 'pm_pulau' and coalesce(destination_city_id, '') = '' and not game.pm_ada(player_id);
end $$;

-- Dipanggil layanan tiap beberapa detik, dan saat pemain memuat game (cadangan bila layanan mati).
create or replace function game.pm_rawat() returns void
language plpgsql as $$
declare g game.pm_game; b record; v_h int; v_emas text := ''; v_n int := 0; v_total bigint := 0; x record;
begin
  if game.pm_fase() = 'off' and exists (select 1 from game.player_location where 'pm_pulau' in (city_id, destination_city_id)) then perform game.pm_usir(); end if;
  if coalesce(game.cfg('PmOn'), '0') <> '1' or coalesce(game.cfg('PmDibayar'), '0') <> '0' or now() < greatest(game.pm_jam('PmCair'), game.pm_jam('PmTutup') + interval '2 minutes') then return; end if;
  -- catatan yang masih antre dinilai dulu; paling lama ditunggu 20 menit
  if exists (select 1 from game.pm_main where status = 'menunggu' and not uji) and now() < game.pm_jam('PmCair') + interval '20 minutes' then return; end if;
  update game.config set value = '1' where key = 'PmDibayar' and value = '0';
  if not found then return; end if;
  for g in select * from game.pm_game order by urut loop
    for b in select * from game.pm_papan(g.kode) q where q.r <= 3 order by q.r loop
      v_h := case b.r when 1 then g.h1 when 2 then g.h2 else g.h3 end;
      insert into game.pm_bayar(kode, juara, player_id, nama, keping) values (g.kode, b.r, b.player_id, b.nama, v_h) on conflict do nothing;
      if found then
        perform game.keping_add(b.player_id, v_h, 'pulau', 'BroomBack Island: ' || g.nama || ' juara ' || b.r);
        v_n := v_n + 1; v_total := v_total + v_h;
      end if;
    end loop;
  end loop;
  for x in select y.player_id, sum(y.keping) k, count(*) n, count(*) filter (where y.juara = 1) satu from game.pm_bayar y group by y.player_id loop
    perform game.log(x.player_id, 'Buddy membayar ' || x.k || ' Keping Rantau untuk ' || x.n || ' papan di BroomBack Island' || case when x.satu > 0 then ', ' || x.satu || ' di antaranya juara satu.' else '.' end);
  end loop;
  select string_agg('Kapten ' || z.nama || ' (' || z.n || ')', ', ') into v_emas
    from (select max(nama) nama, count(*) n from game.pm_bayar where juara = 1 group by player_id order by count(*) desc, max(nama) limit 5) z;
  if v_n > 0 then
    begin perform game.pm_siar('Papan ditutup, hadiahnya sudah kubayar. Juara satu terbanyak: ' || v_emas || '. Besok aku merompak lagi, jadi jangan rindu.');
    exception when others then raise warning '[pulau] siar gagal: %', sqlerrm; end;
  end if;
end $$;

-- Key 'pulau' di getGameState. NULL = pulau tidak ada bagi pemain ini.
create or replace function game.pm_view(p_pid uuid) returns jsonb
language plpgsql as $$
declare v_fase text;
begin
  perform game.pm_rawat();
  if not game.pm_ada(p_pid) then return null; end if;
  v_fase := game.pm_fase();
  return jsonb_build_object('fase', case when v_fase = 'off' then 'uji' else v_fase end, 'gosip', v_fase = 'buka',
    'tutup', (extract(epoch from game.pm_jam('PmTutup')) * 1000)::bigint, 'akhir', (extract(epoch from game.pm_jam('PmAkhir')) * 1000)::bigint,
    'disini', not game.in_transit(p_pid) and game.current_city(p_pid) = 'pm_pulau', 'hp', game.cfg_num('PmHpDetik', 1));
end $$;

create or replace function game.pm_daftar(p_pid uuid) returns jsonb
language sql stable as $$
  select jsonb_agg(jsonb_build_object('k', g.kode, 'h', jsonb_build_array(g.h1, g.h2, g.h3),
      'aku', (select jsonb_build_object('r', q.r, 's', q.s, 'w', q.w) from game.pm_papan(g.kode) q where q.player_id = p_pid),
      'satu', (select jsonb_build_object('n', q.nama, 's', q.s, 'w', q.w) from game.pm_papan(g.kode) q where q.r = 1)) order by g.urut)
    from game.pm_game g
$$;

-- Hall of Fame: siapa paling sering berdiri di juara 1-3 dari semua papan. Seri: emas, perak, lalu keping yang sedang dipegang.
create or replace function game.pm_sohor(p_pid uuid) returns jsonb
language sql stable as $$
  with q as (select g.kode, x.r, x.player_id, x.nama, case x.r when 1 then g.h1 when 2 then g.h2 else g.h3 end keping from game.pm_game g cross join lateral game.pm_papan(g.kode) x where x.r <= 3),
  t as (select player_id, max(nama) nama, count(*) filter (where r = 1) e, count(*) filter (where r = 2) p, count(*) filter (where r = 3) b, count(*) n, sum(keping) k from q group by player_id),
  u as (select t.*, (row_number() over (order by n desc, e desc, p desc, k desc, nama, player_id))::int r from t)
  select jsonb_build_object('kosong', (select count(*) from game.pm_game g where not exists (select 1 from q where q.kode = g.kode)), 'papan',
    (select coalesce(jsonb_agg(jsonb_build_object('r', u.r, 'n', u.nama, 'e', u.e, 'p', u.p, 'b', u.b, 'k', u.k, 'aku', u.player_id = p_pid)
       || case when u.r <= 3 then jsonb_build_object('ap', pl.appearance, 'ar', pl.archetype) else '{}'::jsonb end order by u.r), '[]'::jsonb)
       from u join game.players pl on pl.player_id = u.player_id where u.r <= 20 or u.player_id = p_pid))
$$;
revoke all on function game.pm_sohor(uuid) from public, anon, authenticated;

-- Timbang Koin: koin beratnya hanya diketahui server; tiap timbangan dijawab di sini.
create or replace function game.pm_koin_baru(p_ronde int) returns jsonb
language sql volatile as $$ select jsonb_build_object('odd', 'c' || (1 + floor(random() * 12))::int, 'ronde', p_ronde, 'w', '[]'::jsonb) $$;

create or replace function game.pm_koin(p_id uuid, p_act text, p jsonb) returns jsonb
language plpgsql as $$
declare r jsonb; v_w jsonb; v_o int; k int; v_n int;
begin
  select rahasia into r from game.pm_main where id = p_id for update;
  if coalesce((p ->> 'ronde')::int, 0) <> (r ->> 'ronde')::int then return jsonb_build_object('ulang', true, 'ronde', r -> 'ronde'); end if;   -- jawaban sebelumnya hilang di jalan
  v_w := r -> 'w';
  if p_act = 'timbang' then
    k := coalesce((p ->> 'k')::int, -1);
    if k >= 0 and k < jsonb_array_length(v_w) then return jsonb_build_object('o', v_w -> k -> 'o'); end if;   -- kiriman ulang: jawaban yang sama
    if k <> jsonb_array_length(v_w) or k >= 3 then raise exception 'Lilinnya habis, Kapten.'; end if;
    if jsonb_typeof(p -> 'l') <> 'array' or jsonb_typeof(p -> 'r') <> 'array' or jsonb_array_length(p -> 'l') = 0 or jsonb_array_length(p -> 'l') <> jsonb_array_length(p -> 'r')
      then raise exception 'Isi piringnya harus sama banyak, Kapten.'; end if;
    select count(distinct x) into v_n from jsonb_array_elements_text((p -> 'l') || (p -> 'r')) x where x ~ '^c([1-9]|1[0-2])$';
    if v_n <> 2 * jsonb_array_length(p -> 'l') then raise exception 'Isi piringnya harus sama banyak, Kapten.'; end if;
    v_o := (p -> 'l' ? (r ->> 'odd'))::int - (p -> 'r' ? (r ->> 'odd'))::int;
    update game.pm_main set rahasia = r || jsonb_build_object('w', v_w || jsonb_build_array(jsonb_build_object('l', p -> 'l', 'r', p -> 'r', 'o', v_o))) where id = p_id;
    return jsonb_build_object('o', v_o);
  elsif p_act = 'tunjuk' then
    if r ? 'pick' then return jsonb_build_object('benar', true); end if;
    -- koin yang masih mungkin menurut semua timbangan: harus tinggal satu
    select count(*) into v_n from generate_series(1, 12) c
     where not exists (select 1 from jsonb_array_elements(v_w) q where (q -> 'l' ? ('c' || c))::int - (q -> 'r' ? ('c' || c))::int <> (q ->> 'o')::int);
    if p ->> 'pick' = r ->> 'odd' and v_n = 1 then
      update game.pm_main set rahasia = r || jsonb_build_object('pick', jsonb_build_array(r ->> 'odd')) where id = p_id;
      return jsonb_build_object('benar', true);
    end if;
    update game.pm_main set rahasia = game.pm_koin_baru((r ->> 'ronde')::int + 1) where id = p_id;
    return jsonb_build_object('benar', false, 'untung', p ->> 'pick' = r ->> 'odd', 'ronde', (r ->> 'ronde')::int + 1);
  end if;
  raise exception 'Aksi tidak dikenal.';
end $$;
revoke all on function game.pm_koin_baru(int), game.pm_koin(uuid, text, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Pintu pemain
-- ---------------------------------------------------------------------
create or replace function public.api_pulau(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare
  v_me game.players := game.me(true); v_pid uuid := v_me.player_id; v_act text := lower(coalesce(game.arg(a, 0), 'lihat'));
  v_kode text := lower(coalesce(game.arg(a, 1), '')); v_uji boolean; g game.pm_game; m game.pm_main; v_n int; v_log jsonb; v_t text; v_tb jsonb; v_id uuid;
begin
  if not game.pm_ada(v_pid) then raise exception 'Lampunya sudah padam, Kapten.'; end if;
  v_uji := game.pm_fase() = 'off' or game.is_gm(v_pid);

  if v_act = 'lihat' then
    return jsonb_build_object('pulau', game.pm_view(v_pid), 'berhak', v_uji or game.pm_berhak(v_pid), 'daftar', game.pm_daftar(v_pid));
  end if;
  if v_act = 'sohor' then return game.pm_sohor(v_pid); end if;
  if v_act = 'papan' then
    select * into g from game.pm_game where kode = v_kode; if not found then raise exception 'Permainan tidak dikenal.'; end if;
    return jsonb_build_object('k', g.kode, 'h', jsonb_build_array(g.h1, g.h2, g.h3), 'papan',
      (select coalesce(jsonb_agg(jsonb_build_object('r', q.r, 'n', q.nama, 's', q.s, 'w', q.w, 'aku', q.player_id = v_pid) order by q.r), '[]'::jsonb) from game.pm_papan(g.kode) q where q.r <= 10 or q.player_id = v_pid));
  end if;

  if v_act = 'mulai' then
    select * into g from game.pm_game where kode = v_kode; if not found then raise exception 'Permainan tidak dikenal.'; end if;
    if game.in_transit(v_pid) or game.current_city(v_pid) is distinct from 'pm_pulau' then raise exception 'Tendanya ada di BroomBack Island, Kapten.'; end if;
    if game.pm_fase() = 'tutup' then raise exception 'Papannya sudah ditutup, Kapten. Buddy sedang menghitung keping.'; end if;
    select count(*) into v_n from game.pm_main where player_id = v_pid and mulai > now() - interval '1 hour' and status <> 'batal';
    if v_n >= game.cfg_num('PmPerJam', 60) and not v_uji then raise exception 'Istirahat dulu, Kapten. Tendanya masih di sini sejam lagi.'; end if;
    update game.pm_main set status = 'batal', rahasia = null where player_id = v_pid and status = 'main';
    insert into game.pm_main(player_id, kode, bibit, uji, rahasia) values (v_pid, g.kode, 1 + floor(random() * 2000000000)::bigint, v_uji,
      case g.kode when 'sumur' then jsonb_build_object('kata', game.s6_sumur_acak(), 'tebakan', '[]'::jsonb) when 'koin' then game.pm_koin_baru(1) end) returning * into m;
    return jsonb_build_object('id', m.id, 'bibit', m.bibit);
  end if;

  begin v_id := game.arg(a, 1)::uuid; exception when others then raise exception 'Permainan tidak dikenal.'; end;
  select * into m from game.pm_main where id = v_id and player_id = v_pid for update;
  if not found then raise exception 'Permainan tidak dikenal.'; end if;

  if v_act = 'siap' then   -- hitung mundur selesai; hanya sekali, dan tidak bisa ditunda lama
    if m.status = 'main' and m.siap is null then update game.pm_main set siap = least(clock_timestamp(), m.mulai + interval '25 seconds') where id = m.id; end if;
    return jsonb_build_object('ok', true);
  elsif v_act = 'tebak' then
    if m.kode <> 'sumur' or m.status <> 'main' then raise exception 'Sumurnya sudah tenang, Kapten.'; end if;
    v_t := upper(btrim(coalesce(game.arg(a, 2), ''))); if v_t !~ '^[A-Z]{5}$' then raise exception 'Lima huruf, Kapten.'; end if;
    v_tb := m.rahasia -> 'tebakan'; if jsonb_array_length(v_tb) >= 6 then raise exception 'Tebakannya sudah habis.'; end if;
    v_tb := v_tb || to_jsonb(v_t); update game.pm_main set rahasia = m.rahasia || jsonb_build_object('tebakan', v_tb) where id = m.id;
    return jsonb_build_object('warna', game.s6_sumur_nilai(m.rahasia ->> 'kata', v_t), 'tepat', v_t = m.rahasia ->> 'kata', 'sisa', 6 - jsonb_array_length(v_tb))
      || case when v_t = m.rahasia ->> 'kata' or jsonb_array_length(v_tb) >= 6 then jsonb_build_object('kata', m.rahasia ->> 'kata') else '{}'::jsonb end;
  elsif v_act = 'koin' then
    if m.kode <> 'koin' or m.status <> 'main' then raise exception 'Neracanya sudah dibereskan, Kapten.'; end if;
    return game.pm_koin(m.id, lower(coalesce(game.arg(a, 2), '')), a -> 3);
  elsif v_act = 'kirim' then
    if m.status <> 'main' then return jsonb_build_object('status', m.status, 's', m.s, 'w', m.w); end if;   -- kiriman ulang karena sinyal: tidak apa-apa
    if game.pm_fase() = 'off' and not m.uji then raise exception 'Lampunya sudah padam, Kapten.'; end if;
    if not m.uji and clock_timestamp() > game.pm_jam('PmTutup') + interval '90 seconds' then raise exception 'Terlambat, Kapten. Papannya sudah ditutup.'; end if;
    v_log := case when m.kode in ('sumur', 'koin') then m.rahasia else a -> 3 end;
    if v_log is null or jsonb_typeof(v_log) <> 'object' or length(v_log::text) > 600000 then raise exception 'Catatan permainan tidak terbaca.'; end if;
    update game.pm_main set status = 'menunggu', kirim = clock_timestamp(), versi = coalesce(game.arg_int(a, 2), 0), log = v_log where id = m.id;
    return jsonb_build_object('status', 'menunggu');
  elsif v_act = 'cek' then
    return jsonb_build_object('status', m.status, 's', m.s, 'w', m.w, 'alasan', m.alasan, 'uji', m.uji,
      'r', (select q.r from game.pm_papan(m.kode) q where q.player_id = v_pid), 'terbaik', exists (select 1 from game.pm_terbaik t where t.id = m.id), 'berhak', m.uji or game.pm_berhak(v_pid),
      'atas', (select jsonb_build_object('n', q2.nama, 's', q2.s, 'w', q2.w) from game.pm_papan(m.kode) q join game.pm_papan(m.kode) q2 on q2.r = q.r - 1 where q.player_id = v_pid));
  elsif v_act = 'batal' then
    if m.status = 'main' then update game.pm_main set status = 'batal', rahasia = null where id = m.id; end if;
    return jsonb_build_object('ok', true);
  end if;
  raise exception 'Aksi tidak dikenal.';
end $$;
select game.expose('api_pulau');

-- ---------------------------------------------------------------------
-- Pintu layanan marantau-pm (peran mt_pm; tidak punya hak atas tabel)
-- ---------------------------------------------------------------------
create or replace function game.pm_ambil(p_versi int, p_n int default 10) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare r jsonb;
begin
  perform game.pm_rawat();
  -- tanda hidup untuk Panel GM, paling sering tiap 15 detik
  if coalesce(nullif(game.cfg('PmDetak'), ''), '0')::numeric < extract(epoch from clock_timestamp()) * 1000 - 15000 then perform game.cfg_set('PmDetak', (extract(epoch from clock_timestamp()) * 1000)::bigint::text); end if;
  with q as (
    select id from game.pm_main where status = 'menunggu' and versi <= p_versi and (ambil is null or ambil < now() - interval '30 seconds')
     order by kirim limit least(greatest(p_n, 1), 30) for update skip locked),
  u as (update game.pm_main m set ambil = now() from q where m.id = q.id returning m.*)
  select jsonb_agg(jsonb_build_object('id', u.id, 'kode', u.kode, 'bibit', u.bibit, 'log', u.log,
      'lewat', floor(extract(epoch from (u.kirim - case when g.jenis = 'aksi' then coalesce(u.siap, u.mulai) else u.mulai end)) * 1000)::bigint) order by u.kirim)
    into r from u join game.pm_game g on g.kode = u.kode;
  return jsonb_build_object('main', coalesce(r, '[]'::jsonb), 'ramai', game.pm_fase() <> 'off' or exists (select 1 from game.pm_main where mulai > now() - interval '15 minutes'));
end $$;

create or replace function game.pm_nilai(p_id uuid, p_h jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare m game.pm_main; v_s bigint; v_w bigint;
begin
  select * into m from game.pm_main where id = p_id for update;
  if not found or m.status <> 'menunggu' then return jsonb_build_object('ok', false); end if;
  if coalesce((p_h ->> 'ok')::boolean, false) then
    v_s := (p_h ->> 's')::bigint; v_w := (p_h ->> 'w')::bigint;
    update game.pm_main set status = 'sah', s = v_s, w = v_w, log = null, rahasia = null where id = m.id;
    if not m.uji and v_s > 0 and game.pm_berhak(m.player_id) then
      insert into game.pm_terbaik as t(player_id, kode, s, w, at, id) values (m.player_id, m.kode, v_s, v_w, m.kirim, m.id)
      on conflict (player_id, kode) do update set s = excluded.s, w = excluded.w, at = excluded.at, id = excluded.id
        where excluded.s > t.s or (excluded.s = t.s and excluded.w < t.w);
    end if;
  else
    -- catatan yang ditolak disimpan untuk diperiksa
    update game.pm_main set status = 'tolak', alasan = left(coalesce(p_h ->> 'alasan', ''), 120), rahasia = null where id = m.id;
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function game.pm_ambil(int, int), game.pm_nilai(uuid, jsonb), game.pm_rawat(), game.pm_usir(), game.pm_view(uuid), game.pm_siar(text) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'mt_pm') then grant usage on schema game to mt_pm; grant execute on function game.pm_ambil(int, int), game.pm_nilai(uuid, jsonb) to mt_pm; end if;
end $$;

-- ---------------------------------------------------------------------
-- Panel GM: satu sakelar, dan daftar periksa nilai
-- ---------------------------------------------------------------------
-- nilai terbaik dihitung ulang dari permainan sah yang tersisa (dipakai saat GM mencoret atau mengembalikan)
create or replace function game.pm_susun(p_pid uuid, p_kode text) returns void
language plpgsql as $$
begin
  delete from game.pm_terbaik where player_id = p_pid and kode = p_kode;
  insert into game.pm_terbaik(player_id, kode, s, w, at, id)
  select player_id, kode, s, w, kirim, id from game.pm_main
   where player_id = p_pid and kode = p_kode and status = 'sah' and not uji and s > 0 and game.pm_berhak(p_pid)
   order by s desc, w, kirim limit 1;
end $$;
revoke all on function game.pm_susun(uuid, text) from public, anon, authenticated;

create or replace function public.api_gmPulau(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), 'status')); m game.pm_main; v_kode text;
begin
  if not game.is_gm(v_pid) then raise exception 'Aksi tidak dikenal.'; end if;
  if v_act in ('nilai', 'coret', 'pulih') then
    if v_act = 'nilai' then v_kode := lower(coalesce(game.arg(a, 1), ''));
    else
      if coalesce(game.cfg('PmDibayar'), '0') <> '0' then raise exception 'Hadiahnya sudah dibayar, nilainya tidak bisa diubah lagi.'; end if;
      select * into m from game.pm_main where id = game.arg(a, 1)::uuid for update;
      if not found or m.uji or m.status <> (case v_act when 'coret' then 'sah' else 'coret' end) then raise exception 'Nilai itu sudah berubah. Buka lagi daftarnya.'; end if;
      update game.pm_main set status = case v_act when 'coret' then 'coret' else 'sah' end where id = m.id;
      perform game.pm_susun(m.player_id, m.kode); v_kode := m.kode;
    end if;
    return jsonb_build_object('k', v_kode,
      'papan', (select coalesce(jsonb_agg(jsonb_build_object('r', q.r, 'n', q.nama, 's', q.s, 'w', q.w, 'id', t.id, 'cek', q.w < g.cek_ms) order by q.r), '[]'::jsonb)
                  from game.pm_papan(v_kode) q join game.pm_terbaik t on t.player_id = q.player_id and t.kode = v_kode join game.pm_game g on g.kode = v_kode where q.r <= 10),
      'coret', (select coalesce(jsonb_agg(jsonb_build_object('n', coalesce(nullif(btrim(p.character_name), ''), 'Kapten'), 's', x.s, 'w', x.w, 'id', x.id) order by x.kirim), '[]'::jsonb)
                  from game.pm_main x join game.players p on p.player_id = x.player_id where x.kode = v_kode and x.status = 'coret'));
  end if;
  if v_act = 'nyalakan' then
    if now() >= game.pm_jam('PmTutup') then raise exception 'Tanggal tutupnya sudah lewat.'; end if;
    perform game.cfg_set('PmOn', '1'); if coalesce(game.cfg('PmMulai'), '') = '' then perform game.cfg_set('PmMulai', to_char(now() at time zone 'Asia/Jakarta', 'YYYY-MM-DD"T"HH24:MI:SS"+07:00"')); end if;
  elsif v_act = 'matikan' then perform game.cfg_set('PmOn', '0'); perform game.pm_usir();
  end if;
  return jsonb_build_object('on', coalesce(game.cfg('PmOn'), '0') = '1', 'fase', game.pm_fase(), 'tutup', game.cfg('PmTutup'), 'dibayar', coalesce(game.cfg('PmDibayar'), '0') = '1',
    'detak', case when coalesce(game.cfg('PmDetak'), '') = '' then null else floor(extract(epoch from clock_timestamp()) - game.cfg('PmDetak')::numeric / 1000) end,
    'antre', (select count(*) from game.pm_main where status = 'menunggu'), 'main', (select count(*) from game.pm_main where status = 'sah' and not uji),
    'kapten', (select count(distinct player_id) from game.pm_terbaik), 'tolak', (select count(*) from game.pm_main where status = 'tolak' and not uji),
    'keping', (select coalesce(sum(keping), 0) from game.pm_bayar), 'cair', game.cfg('PmCair'),
    'cek', (select coalesce(jsonb_object_agg(z.kode, z.n), '{}'::jsonb) from (select t.kode, count(*) n from game.pm_terbaik t join game.pm_game g on g.kode = t.kode where t.w < g.cek_ms group by t.kode) z));
end $$;
select game.expose('api_gmpulau');
