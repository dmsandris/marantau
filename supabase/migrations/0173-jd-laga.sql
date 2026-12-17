-- =====================================================================
-- 0173 · Murka Jhonpeace dandy · Fase F1 · laga Bab 4 di Server Gelanggang (mode 'jd')
--   Rancangan: claude/KONSEP-Murka-Jhonpeace-Dandy-Lanjutan.md §11 (Bab 4) dan §17 (Fase F). Hadiah, S6-S8, Dinding Nama = F2 (0167).
--   - kapal asli dibekukan saat laga dibuat (jd_war_cfg: HP/damage dari jd_cfg_kapal, kecepatan, amunisi, rupa)
--   - dua pintu: Pertunjukan Malam (JdLagaMalam) dan antrean; satu laga sekaligus (JdLagaBersamaan)
--   - HP Jhonpeace kolektif disimpan tiap 5 dtk (war_simpan_hp), tidak pernah mundur; laga uji GM tidak menyentuh dunia
--   - hasil laga: jd_global.jhon_hp, selesai_at (terusir), step peserta 10 -> 11, catatan jd_peserta
--   Sakelar JdLagaOn bawaan 0 (GM boleh menguji lewat api_gmWar uji mode jd). Aman diulang.
-- =====================================================================

insert into game.config(key, value) values
  ('JdLagaOn',          '0'),     -- Bab 4 dibuka untuk pemain (hanya berlaku setelah Gerbang tertarik)
  ('JdLagaDurasi',      '900'),   -- dtk durasi satu laga
  ('JdLagaHitungMundur','20'),    -- dtk dari laga dibuat sampai simulasi mulai (klien memutar S6 di sini)
  ('JdLagaMin',         '8'),     -- kapten minimal Pertunjukan Malam
  ('JdLagaMaks',        '16'),    -- kapten maksimal satu laga
  ('JdLagaMalam',       '20:00'), -- jam Pertunjukan Malam (WIB)
  ('JdLagaMalamBuka',   '15'),    -- menit lobi dibuka sebelum jam tayang
  ('JdLagaMalamTunggu', '10'),    -- menit menunggu kapten tambahan sesudah jam tayang
  ('JdLagaMalamMin',    '6'),     -- kapten minimal bila sudah menunggu
  ('JdAntreanMin',      '6'),     -- antrean mulai otomatis di luar jam pertunjukan
  ('JdLagaBersamaan',   '1'),     -- laga Bab 4 sekaligus (HP Jhonpeace bersama)
  ('JdHpMaks',          '9000'),  -- stat kapal (KONSEP 11.3)
  ('JdHpDasar',         '3000'),
  ('JdHpPerKondisi',    '2'),
  ('JdSelaHpMaks',      '5000'),
  ('JdVmaxDasar',       '55'),
  ('JdBelok',           '0.9'),
  ('JdReload',          '2.6'),
  ('JdAmmoKali',        '10'),    -- amunisi = MaxCannonAmmo kapal asli x ini (terisi pelan, lihat JdAmmoIsi)
  ('JdAmmoIsi',         '0.35'),  -- amunisi per dtk
  ('JdDefKali',         '0.06'),  -- damage ke Jhonpeace di luar jendela rentan (kenop kalibrasi, tools/sim-jd.js)
  ('JdTerpesonaKali',   '0.35'),  -- ... saat terpesona menatap Sorotan
  ('JdRentanKali',      '0.7'),   -- ... saat jendela rentan sesudah tantrum
  ('JdLagaDmgMaks',     '25000'), -- batas damage efektif ke Jhonpeace per laga (tirai turun); 80000 HP = minimal 4 laga
  ('JdBossDmg',         '130'),   -- damage tiap peluru tembakan Jhonpeace
  ('JdSorotanDmg',      '1500'),  -- damage tiap salvo Sorotan (tiga salvo)
  ('JdSorotanJeda',     '75'),    -- dtk antar Sorotan
  ('JdTiraiDps',        '0.03')   -- bagian HP kapal yang hilang tiap dtk di luar zona aman
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- Kolom baru
-- ---------------------------------------------------------------------
alter table game.war_laga add column if not exists uji boolean not null default false;     -- laga uji GM: tidak menyentuh HP dunia
alter table game.war_laga add column if not exists jd_cfg jsonb;                           -- {hpMaks, cfg{kenop core/jd.js}} dibekukan saat laga dibuat
alter table game.jd_peserta add column if not exists laga_n int not null default 0;        -- laga Bab 4 yang diikuti (selesai)
alter table game.jd_peserta add column if not exists laga_dmg numeric not null default 0;  -- damage efektif total ke Jhonpeace di laga Bab 4

-- ---------------------------------------------------------------------
-- Bantu
-- ---------------------------------------------------------------------
-- Bab 4 terbuka: Gerbang sudah tertarik, Jhonpeace belum terusir, sakelar menyala
create or replace function game.jd_laga_buka() returns boolean
language sql stable as $$ select coalesce(game.cfg('JdLagaOn'), '0') = '1' and game.jd_fase() = 'gelanggang' $$;

-- Pertunjukan Malam berikutnya (ms jam JD). Sesudah jendela menunggu lewat, mengacu ke malam berikutnya.
create or replace function game.jd_malam() returns jsonb
language plpgsql stable as $$
declare t bigint := game.jd_now(); v_jam text := coalesce(nullif(btrim(game.cfg('JdLagaMalam')), ''), '20:00'); v_m bigint;
        v_buka bigint := greatest(0, game.cfg_num('JdLagaMalamBuka', 15))::bigint * 60000; v_tunggu bigint := greatest(0, game.cfg_num('JdLagaMalamTunggu', 10))::bigint * 60000;
begin
  begin v_m := (extract(epoch from ((game.jd_hari()::text || ' ' || v_jam)::timestamp at time zone 'Asia/Jakarta')) * 1000)::bigint;
  exception when others then v_m := (extract(epoch from ((game.jd_hari()::text || ' 20:00')::timestamp at time zone 'Asia/Jakarta')) * 1000)::bigint; end;
  if t >= v_m + v_tunggu + 300000 then v_m := v_m + 86400000; end if;
  return jsonb_build_object('mulai', v_m, 'buka', v_m - v_buka, 'tunggu', v_tunggu);
end $$;

-- kenop mesin laga (core/jd.js) dari config; dibekukan di war_laga.jd_cfg
create or replace function game.jd_laga_cfg() returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'defKali', game.cfg_num('JdDefKali', 0.06), 'terpesonaKali', game.cfg_num('JdTerpesonaKali', 0.35), 'rentanKali', game.cfg_num('JdRentanKali', 0.7),
    'lagaMaks', game.cfg_num('JdLagaDmgMaks', 25000), 'bossDmg', game.cfg_num('JdBossDmg', 130), 'sorotanDmg', game.cfg_num('JdSorotanDmg', 1500),
    'sorotanJeda', game.cfg_num('JdSorotanJeda', 75), 'tiraiDps', game.cfg_num('JdTiraiDps', 0.03), 'ammoIsi', game.cfg_num('JdAmmoIsi', 0.35),
    'selaHpMaks', game.cfg_num('JdSelaHpMaks', 5000))
$$;

-- Stat kapal Bab 4, dibekukan sekali saat laga dibuat (KONSEP 11.3, "kapal asli, hargai Warlord")
create or replace function game.jd_war_cfg(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare b jsonb := game.jd_cfg_kapal(p_pid); sj jsonb := '{}'::jsonb; sm numeric := 1; am numeric := 3; lk jsonb := null;
begin
  begin sj := game.ship_json(p_pid); exception when others then sj := '{}'::jsonb; end;
  begin sm := coalesce(nullif(sj ->> 'SpeedMultiplier', '')::numeric, 1); exception when others then sm := 1; end;
  begin am := coalesce(nullif(sj ->> 'MaxCannonAmmo', '')::numeric, 3); exception when others then am := 3; end;
  begin lk := game.ship_visual(p_pid); exception when others then lk := null; end;
  return b || jsonb_build_object(
      'vmax', round(least(80, greatest(30, game.cfg_num('JdVmaxDasar', 55) * (1 + greatest(0, 1 - sm) * 0.6)))::numeric, 1),
      'turn', game.cfg_num('JdBelok', 0.9), 'reload', game.cfg_num('JdReload', 2.6),
      'ammo', greatest(10, round(am * game.cfg_num('JdAmmoKali', 10))))
    || case when lk is null then '{}'::jsonb else jsonb_build_object('look', lk) end;
end $$;

create or replace function game.jd_bot_cfg() returns jsonb
language sql stable as $$
  select jsonb_build_object('hp', 3250, 'dmg', 88, 'vmax', game.cfg_num('JdVmaxDasar', 55), 'turn', game.cfg_num('JdBelok', 0.9),
    'reload', game.cfg_num('JdReload', 2.6), 'ammo', 40)
$$;

-- ---------------------------------------------------------------------
-- Membuat laga Bab 4: semua kapten satu tim melawan Jhonpeace. p_uji = laga uji GM (HP bos penuh atau p_hp, tidak menyentuh dunia).
-- ---------------------------------------------------------------------
create or replace function game.war_buat_jd(p_pemain uuid[], p_bot int default 0, p_uji boolean default false, p_hp bigint default null) returns bigint
language plpgsql as $$
declare
  v_id bigint; v_n int := coalesce(array_length(p_pemain, 1), 0); v_bot int := greatest(0, least(coalesce(p_bot, 0), 32 - coalesce(array_length(p_pemain, 1), 0)));
  v_slot int := 0; i int; v_cfg jsonb; v_nama text; v_hp bigint; v_maks bigint := game.cfg_num('JdJhonHp', 80000)::bigint; v_sela numeric := game.cfg_num('JdSelaHpMaks', 5000);
begin
  if v_n + v_bot < 1 then raise exception 'Laga butuh minimal satu kapal.'; end if;
  if p_uji then v_hp := least(v_maks, greatest(1, coalesce(p_hp, v_maks)));
  else select jhon_hp into v_hp from game.jd_global where id = 1; end if;
  if coalesce(v_hp, 0) <= 0 then raise exception 'Jhonpeace sudah tidak berdiri di panggung.'; end if;
  insert into game.war_laga(mode, status, mulai_at, seed, durasi, jhon_hp_awal, uji, jd_cfg)
  values ('jd', 'lobi', now() + make_interval(secs => game.cfg_num('JdLagaHitungMundur', 20)), floor(random() * 2147483646)::int + 1,
    greatest(60, least(game.cfg_num('JdLagaDurasi', 900)::int, 1800)), v_hp, coalesce(p_uji, false),
    jsonb_build_object('hpMaks', v_maks, 'cfg', game.jd_laga_cfg()))
  returning id into v_id;
  for i in 1 .. v_n loop
    v_slot := v_slot + 1; v_cfg := game.jd_war_cfg(p_pemain[i]);
    select coalesce(nullif(btrim(character_name), ''), username, 'Kapten ' || v_slot) into v_nama from game.players where player_id = p_pemain[i];
    insert into game.war_peserta(laga, slot, player_id, nama, tim, bot, peran, cfg)
    values (v_id, v_slot, p_pemain[i], coalesce(v_nama, 'Kapten ' || v_slot), 0, false, case when (v_cfg ->> 'hp')::numeric <= v_sela then 'sela' else '' end, v_cfg);
  end loop;
  for i in 1 .. v_bot loop
    v_slot := v_slot + 1;
    insert into game.war_peserta(laga, slot, player_id, nama, tim, bot, peran, cfg)
    values (v_id, v_slot, null, 'Bot ' || v_slot, 0, true, 'sela', game.jd_bot_cfg());
  end loop;
  return v_id;
end $$;

-- ---------------------------------------------------------------------
-- Antrean Bab 4 -> laga (dipanggil malas dari api_war lobi). Pertunjukan Malam: lobi buka JdLagaMalamBuka menit sebelum jam tayang,
-- mulai bila >= JdLagaMin siap; menunggu JdLagaMalamTunggu menit lalu mulai dengan >= JdLagaMalamMin. Di luar itu: >= JdAntreanMin.
-- ---------------------------------------------------------------------
create or replace function game.war_cocok_jd() returns bigint
language plpgsql as $$
declare
  v_ids uuid[]; v_n int; m jsonb; t bigint := game.jd_now(); v_el bigint; v_perlu int; v_buka bigint; v_tunggu bigint;
begin
  if not game.jd_laga_buka() then return null; end if;
  perform pg_advisory_xact_lock(hashtext('war_cocok_jd'));
  delete from game.war_antre where lihat_at < now() - interval '60 seconds';
  if (select count(*) from game.war_laga where mode = 'jd' and status in ('lobi', 'jalan')) >= greatest(1, game.cfg_num('JdLagaBersamaan', 1)) then return null; end if;
  if (select count(*) from game.war_laga where status in ('lobi', 'jalan')) >= game.cfg_num('WarLagaBersamaan', 4) then return null; end if;
  select coalesce(array_agg(player_id order by masuk_at), '{}') into v_ids from (
    select a.player_id, a.masuk_at from game.war_antre a
    where a.mode = 'jd' and a.lihat_at > now() - interval '20 seconds' and game.war_aktif(a.player_id) is null and game.jd_step(a.player_id) >= 10
    order by a.masuk_at limit greatest(1, game.cfg_num('JdLagaMaks', 16))::int) q;
  v_n := coalesce(array_length(v_ids, 1), 0);
  if v_n = 0 then return null; end if;
  m := game.jd_malam(); v_el := t - (m ->> 'mulai')::bigint; v_buka := (m ->> 'mulai')::bigint - (m ->> 'buka')::bigint; v_tunggu := (m ->> 'tunggu')::bigint;
  if v_el < 0 and v_el >= -v_buka then return null;                                            -- lobi Pertunjukan Malam: menunggu jam tayang
  elsif v_el >= 0 and v_el < v_tunggu then v_perlu := game.cfg_num('JdLagaMin', 8)::int;
  elsif v_el >= v_tunggu then v_perlu := least(game.cfg_num('JdLagaMin', 8), game.cfg_num('JdLagaMalamMin', 6))::int;
  else v_perlu := game.cfg_num('JdAntreanMin', 6)::int; end if;
  if v_n < v_perlu then return null; end if;
  delete from game.war_antre where player_id = any(v_ids);
  return game.war_buat_jd(v_ids, 0, false, null);
end $$;

-- ---------------------------------------------------------------------
-- Fungsi untuk Server Gelanggang (menggantikan 0172): + data Bab 4 di war_laga_ambil, HP global di war_simpan_hp, akibat dunia di war_selesai.
-- Tetap SECURITY DEFINER dengan search_path terkunci (peran mt_war tidak punya hak tabel).
-- ---------------------------------------------------------------------
create or replace function game.war_laga_ambil(p_laga bigint) returns jsonb
language plpgsql stable security definer set search_path = game, public as $$
declare l game.war_laga;
begin
  select * into l from game.war_laga where id = p_laga;
  if not found or l.status <> 'jalan' then return null; end if;
  return jsonb_build_object('id', l.id, 'mode', l.mode, 'seed', l.seed, 'durasi', l.durasi,
    'mulaiMs', floor(extract(epoch from l.mulai_at) * 1000)::bigint,
    'jd', case when l.mode = 'jd' then jsonb_build_object('hpAwal', l.jhon_hp_awal, 'hpMaks', coalesce((l.jd_cfg ->> 'hpMaks')::bigint, l.jhon_hp_awal), 'cfg', coalesce(l.jd_cfg -> 'cfg', '{}'::jsonb)) end,
    'peserta', coalesce((select jsonb_agg(jsonb_build_object('slot', p.slot, 'pid', p.player_id, 'nama', p.nama, 'tim', p.tim,
      'bot', p.bot, 'peran', p.peran, 'cfg', p.cfg) order by p.slot) from game.war_peserta p where p.laga = l.id), '[]'::jsonb));
end $$;

create or replace function game.war_simpan_hp(p_laga bigint, p_hp bigint default null, p_tick int default 0) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare l game.war_laga;
begin
  update game.war_laga set tick = greatest(tick, coalesce(p_tick, 0)), hb_at = now(),
    jhon_hp_awal = case when p_hp is null then jhon_hp_awal else coalesce(jhon_hp_awal, p_hp) end,
    jhon_hp_akhir = case when p_hp is null then jhon_hp_akhir else least(coalesce(jhon_hp_akhir, p_hp), p_hp) end
  where id = p_laga and status = 'jalan' returning * into l;
  if not found then return jsonb_build_object('ok', false); end if;
  -- HP Jhonpeace kolektif: tersimpan terus selama laga, tidak pernah mundur; laga uji GM tidak menyentuh dunia
  if l.mode = 'jd' and not l.uji and p_hp is not null then
    update game.jd_global set jhon_hp = least(jhon_hp, greatest(0, p_hp)) where id = 1;
  end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function game.war_selesai(p_laga bigint, p_hasil jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare l game.war_laga; e jsonb; v_akhir bigint; v_hp bigint;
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
  if l.mode = 'jd' and not l.uji then
    v_akhir := nullif(p_hasil #>> '{jd,bossHpAkhir}', '')::bigint;
    if v_akhir is not null then
      update game.war_laga set jhon_hp_akhir = least(coalesce(jhon_hp_akhir, v_akhir), v_akhir) where id = p_laga;
      update game.jd_global set jhon_hp = least(jhon_hp, greatest(0, v_akhir)) where id = 1 returning jhon_hp into v_hp;
      if v_hp <= 0 then
        update game.jd_global set selesai_at = coalesce(selesai_at, now()) where id = 1;
        perform game.sys_chat('Kabar Laut', 'Jhonpeace tak lagi berdiri di Panggung Agung.');
      end if;
    end if;
    insert into game.jd_peserta(player_id, laga_n, laga_dmg)
      select p.player_id, 1, p.dmg from game.war_peserta p where p.laga = p_laga and p.player_id is not null
    on conflict (player_id) do update set laga_n = game.jd_peserta.laga_n + 1, laga_dmg = game.jd_peserta.laga_dmg + excluded.laga_dmg, updated_at = now();
    update game.player_quests set step = 11, data = data || jsonb_build_object('t41', game.jd_now()), updated_at = now()
     where quest_id = 'jd' and step = 10 and player_id in (select player_id from game.war_peserta where laga = p_laga and player_id is not null);
  end if;
  return jsonb_build_object('ok', true, 'sudah', false);
end $$;

-- ---------------------------------------------------------------------
-- Lobi dan api_war (menggantikan 0166): + antrean 'jd', pintu Bab 4, hasil dengan penghargaan
--   ['antre', 'jd']  masuk antrean Bab 4 (peserta step >= 10, Bab 4 terbuka; GM boleh kapan saja)
-- ---------------------------------------------------------------------
create or replace function game.jd_hp_persen() returns int
language sql stable as $$
  select case when g.jhon_hp <= 0 then 0 else greatest(1, ceil(100.0 * g.jhon_hp / greatest(1, game.cfg_num('JdJhonHp', 80000))))::int end
  from game.jd_global g where g.id = 1
$$;

create or replace function game.war_lobi_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v_laga bigint := game.war_aktif(p_pid); l game.war_laga; v_mode text;
begin
  if v_laga is not null then select * into l from game.war_laga where id = v_laga; end if;
  select mode into v_mode from game.war_antre where player_id = p_pid;
  return jsonb_build_object(
    'on', game.war_on(), 'min', game.cfg_num('WarAntreMin', 2)::int, 'maks', game.cfg_num('WarAntreMaks', 16)::int,
    'antre', v_mode is not null, 'antreMode', v_mode,
    'nAntre', (select count(*) from game.war_antre where lihat_at > now() - interval '20 seconds' and mode = 'bebas'),
    'laga', case when v_laga is null then null else jsonb_build_object('id', l.id, 'status', l.status, 'mode', l.mode,
      'mulaiMs', floor(extract(epoch from l.mulai_at) * 1000)::bigint, 'durasi', l.durasi,
      'peserta', (select count(*) from game.war_peserta where laga = l.id)) end,
    'jd', jsonb_build_object('buka', game.jd_laga_buka(), 'boleh', game.jd_step(p_pid) >= 10, 'malam', game.jd_malam(), 'now', game.jd_now(),
      'min', game.cfg_num('JdLagaMin', 8)::int, 'minMalam', game.cfg_num('JdLagaMalamMin', 6)::int, 'minAntre', game.cfg_num('JdAntreanMin', 6)::int,
      'maks', game.cfg_num('JdLagaMaks', 16)::int, 'hpPersen', game.jd_hp_persen(),
      'nAntre', (select count(*) from game.war_antre where lihat_at > now() - interval '20 seconds' and mode = 'jd')),
    'sekarang', floor(extract(epoch from now()) * 1000)::bigint);
end $$;

create or replace function public.api_war(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare
  v_me game.players := game.me(true); v_id uuid := v_me.player_id; v_act text := lower(coalesce(game.arg(a, 0), 'lobi'));
  v_gm boolean := game.is_gm(v_id); v_laga bigint; v_slot int; v_tim int; l game.war_laga; v_exp bigint; v_q bigint; v_mode text;
begin
  if v_act = 'lobi' then
    update game.war_antre set lihat_at = now() where player_id = v_id;
    perform game.war_cocok();
    perform game.war_cocok_jd();
    return game.war_lobi_view(v_id);
  elsif v_act = 'antre' then
    v_mode := lower(coalesce(nullif(game.arg(a, 1), ''), 'bebas'));
    if v_mode not in ('bebas', 'jd') then raise exception 'Aksi tidak dikenal.'; end if;
    if v_mode = 'jd' then
      if not (game.jd_laga_buka() or v_gm) then raise exception 'Panggung itu belum dibuka, Kapten.'; end if;
      if not v_gm and game.jd_step(v_id) < 10 then raise exception 'Panggung itu belum menerimamu, Kapten.'; end if;
    elsif not (game.war_on() or v_gm) then raise exception 'Gelanggang belum dibuka.'; end if;
    if game.war_aktif(v_id) is not null then raise exception 'Kamu sedang berada di sebuah laga.'; end if;
    insert into game.war_antre(player_id, mode) values (v_id, v_mode)
    on conflict (player_id) do update set lihat_at = now(), mode = excluded.mode;
    return game.war_lobi_view(v_id);
  elsif v_act = 'keluar' then
    delete from game.war_antre where player_id = v_id;
    return game.war_lobi_view(v_id);
  elsif v_act = 'tiket' then
    v_laga := game.war_aktif(v_id);
    if v_laga is null then
      if not (game.war_on() or v_gm) then raise exception 'Gelanggang belum dibuka.'; end if;
      raise exception 'Kamu tidak sedang berada di sebuah laga.';
    end if;
    select * into l from game.war_laga where id = v_laga;
    if l.mode <> 'jd' and not (game.war_on() or v_gm) then raise exception 'Gelanggang belum dibuka.'; end if;
    select slot, tim into v_slot, v_tim from game.war_peserta where laga = v_laga and player_id = v_id;
    v_exp := floor(extract(epoch from now()))::bigint + game.cfg_num('WarTiketDetik', 120)::bigint;
    return jsonb_build_object('laga', v_laga, 'slot', v_slot, 'tim', v_tim, 'mode', l.mode, 'tiket', game.war_tiket(v_id, v_laga, v_exp),
      'ws', '/war/ws', 'mulaiMs', floor(extract(epoch from l.mulai_at) * 1000)::bigint,
      'sekarang', floor(extract(epoch from now()) * 1000)::bigint);
  elsif v_act = 'hasil' then
    v_q := game.arg_int(a, 1);
    select l2.* into l from game.war_laga l2 join game.war_peserta p on p.laga = l2.id
    where p.player_id = v_id and l2.status = 'selesai' and (v_q is null or l2.id = v_q) order by l2.id desc limit 1;
    if not found then return null; end if;
    select slot into v_slot from game.war_peserta where laga = l.id and player_id = v_id;
    return jsonb_build_object('laga', l.id, 'mode', l.mode, 'saya', v_slot, 'timMenang', (l.hasil ->> 'timMenang')::int, 'sebab', l.hasil ->> 'sebab',
      'durasiMs', (l.hasil ->> 'durasiMs')::bigint, 'jd', l.hasil -> 'jd',
      'peserta', (select jsonb_agg(jsonb_build_object('slot', p.slot, 'nama', p.nama, 'tim', p.tim, 'bot', p.bot, 'peran', p.peran, 'dmg', p.dmg,
        'ditahan', p.ditahan, 'tenggelamkan', p.tenggelamkan, 'selamat', p.selamat, 'tenggelamMs', p.tenggelam_ms) order by p.slot)
        from game.war_peserta p where p.laga = l.id));
  end if;
  raise exception 'Aksi tidak dikenal.';
end $$;
select game.expose('api_war');

-- ---------------------------------------------------------------------
-- GM (menggantikan 0166): + ['uji', {mode:'jd', bot, hp}] laga uji Bab 4 (HP bos penuh atau hp; tidak menyentuh dunia) dan ['jdon', 0|1]
-- ---------------------------------------------------------------------
create or replace function game.war_gm_status() returns jsonb
language sql stable as $$
  select jsonb_build_object('on', game.war_on(), 'maks', game.cfg_num('WarLagaBersamaan', 4)::int, 'durasi', game.cfg_num('WarDurasi', 300)::int,
    'rahasia', game.war_rahasia() <> '',
    'jdOn', coalesce(game.cfg('JdLagaOn'), '0') = '1', 'jdBuka', game.jd_laga_buka(), 'jdHpPersen', game.jd_hp_persen(),
    'antre', (select coalesce(jsonb_agg(coalesce(nullif(pl.character_name, ''), pl.username) order by a.masuk_at), '[]'::jsonb)
      from game.war_antre a join game.players pl on pl.player_id = a.player_id where a.mode = 'bebas'),
    'antreJd', (select coalesce(jsonb_agg(coalesce(nullif(pl.character_name, ''), pl.username) order by a.masuk_at), '[]'::jsonb)
      from game.war_antre a join game.players pl on pl.player_id = a.player_id where a.mode = 'jd'),
    'laga', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'status', l.status, 'mode', l.mode, 'uji', l.uji, 'tick', l.tick, 'durasi', l.durasi,
      'hbDtk', case when l.hb_at is null then null else floor(extract(epoch from now() - l.hb_at))::int end,
      'peserta', (select count(*) from game.war_peserta p where p.laga = l.id),
      'manusia', (select count(*) from game.war_peserta p where p.laga = l.id and not p.bot)) order by l.id), '[]'::jsonb)
      from game.war_laga l where l.status in ('lobi', 'jalan')))
$$;

create or replace function public.api_gmWar(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_id uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), 'status')); o jsonb; v_ids uuid[]; v_laga bigint; v_mode text;
begin
  if not game.is_gm(v_id) then raise exception 'Perintah ini khusus GM.'; end if;
  if v_act = 'on' then
    perform game.cfg_set('WarOn', case when game.arg(a, 1) in ('1', 'true') then '1' else '0' end);
  elsif v_act = 'jdon' then
    perform game.cfg_set('JdLagaOn', case when game.arg(a, 1) in ('1', 'true') then '1' else '0' end);
  elsif v_act = 'uji' then
    o := coalesce(game.arg_json(a, 1), '{}'::jsonb);
    v_mode := case when lower(coalesce(o ->> 'mode', '')) = 'jd' then 'jd' else 'bebas' end;
    if game.war_aktif(v_id) is not null then raise exception 'Kamu sedang berada di sebuah laga.'; end if;
    select coalesce(array_agg(player_id order by masuk_at), '{}') into v_ids from (
      select player_id, masuk_at from game.war_antre where mode = v_mode and game.war_aktif(player_id) is null order by masuk_at limit 32) q;
    if v_mode = 'jd' then
      v_laga := game.war_buat_jd(v_ids, greatest(0, least(coalesce((o ->> 'bot')::int, 0), 31)), true, nullif(o ->> 'hp', '')::bigint);
    else
      v_laga := game.war_buat('bebas', v_ids, greatest(0, least(coalesce((o ->> 'bot')::int, 0), 31)), nullif(o ->> 'durasi', '')::int);
    end if;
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

-- ---------------------------------------------------------------------
-- Kartu quest: Bab 4 terbuka (jd_quest_view menggantikan 0170, + bab4 dan bab4hp)
-- ---------------------------------------------------------------------
create or replace function game.jd_quest_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare q game.player_quests; t bigint := game.jd_now(); v jsonb; tgt int; g game.jd_global;
begin
  select * into g from game.jd_global where id = 1;
  v := jsonb_build_object('boleh', t >= game.jd_cfg_ms('JdBab1Jam', '2026-12-20T12:00:00+07:00'),
                          'bab2', t >= game.jd_cfg_ms('JdBab2Buka', '2026-12-25T00:00:00+07:00'),
                          'umpan', g.umpan_at is not null, 'putus', g.lumbung_putus_at is not null,
                          'col', g.col_nol_at is not null, 'gerbang', g.gerbang_at is not null,
                          'bab4', game.jd_laga_buka(), 'bab4hp', game.jd_hp_persen(),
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

-- Pagar akses: fungsi baru hanya untuk peran server / fungsi security definer
do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'game' and p.proname in ('war_buat_jd', 'war_cocok_jd', 'jd_war_cfg', 'jd_bot_cfg', 'jd_laga_cfg', 'war_laga_ambil', 'war_simpan_hp', 'war_selesai') loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end $$;
