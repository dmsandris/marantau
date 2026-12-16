-- =====================================================================
-- Murka Jhonpeace dandy · Fase E · Bab 3 "Dinding yang Retak" (KONSEP Lanjutan §9, §10; NASKAH §6 Bab 3, §7 S4 dan S5)
--
--   3.1  Lapor pada zafachmie : TooGood, step 7 -> 8 (izin merapat di Panggung Agung)        api_jd(['lapor'])
--   3.2  Mengikis Panggung    : serbu solo ke dinding Colosseum (HP bersama jd_global.col_hp), kontribusi per kapten
--                               (jd_peserta.dmg_col). Titik balik 75/50/25 -> genderang dunia (S4).
--                               HP 0 -> kontribusi DIBEKUKAN (kontribusi_beku, kontribusi_total), step 8 -> 9, Tarik Gerbang dijadwalkan
--   3.3  Tarik Gerbang (S5)   : jendela JdGerbangBuka dtk pada JdGerbangJam (min. JdGerbangTunggu menit sesudah Colosseum 0);
--                               ketukan bertumpuk api_jd(['tarik', n]); tak pernah gagal (Bang Rimba menutup selisih);
--                               jendela habis -> gerbang_at, fase gelanggang (cegatan berhenti), step 8..9 -> 10.
--                               Bila tak seorang pun menarik, jadwal digeser ke malam berikutnya (malam tidak terbuang).
--   Papan Penyerbu tab Colosseum (publik, urut, tanpa HP, tanpa hadiah).
--
-- ATURAN KERAS (GM): tidak ada hadiah, jumlah hadiah, atau petunjuk hadiah di mana pun di bab ini.
-- Hadiah dan pembagian kolam masuk Fase F; di sini kontribusi hanya DIBEKUKAN dan dicatat.
-- Aman diulang: create or replace / add column if not exists; tiap peristiwa dunia idempotent (kolom jd_global).
-- =====================================================================

insert into game.config(key, value) values
  ('JdGerbangJam',    '20:00'),     -- jam Tarik Gerbang (WIB)
  ('JdGerbangTunggu', '30'),        -- tunggu minimal (menit) sesudah Colosseum 0 supaya semua sempat berkumpul
  ('JdGerbangBuka',   '150'),       -- lama jendela Tarik Gerbang (dtk); klien memutar S5 sendiri selama jendela terbuka
  ('JdTarikPerOrang', '25'),        -- ketukan sasaran per kapten yang menarik (menentukan isi bar bersama)
  ('JdTarikMaks',     '6'),         -- ketukan maksimal per kapten per panggilan
  ('JdTarikJedaMs',   '800')        -- jeda minimal antar panggilan tarik per kapten (ms)
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- Kolom baru
-- ---------------------------------------------------------------------
alter table game.jd_global add column if not exists col_maks bigint;
alter table game.jd_global add column if not exists titik_info jsonb not null default '{}'::jsonb;   -- {"75": {"at": ms, "nama": [...]}, ...}
alter table game.jd_global add column if not exists gerbang_jadwal_at timestamptz;
alter table game.jd_global add column if not exists tarik_mulai_at timestamptz;
alter table game.jd_global add column if not exists tarik_orang int not null default 0;
update game.jd_global set col_maks = greatest(1, col_hp) where id = 1 and col_maks is null;

alter table game.jd_peserta add column if not exists dmg_col numeric not null default 0;           -- kontribusi efektif ke Colosseum (dasar Papan dan, di Fase F, kolam)
alter table game.jd_peserta add column if not exists kontribusi_beku numeric;                      -- salinan dmg_col saat Colosseum 0 (null sebelumnya)
alter table game.jd_peserta add column if not exists col_asal text;                                -- pelabuhan asal sebelum merapat di Panggung Agung (tujuan mundur)
alter table game.jd_peserta add column if not exists tarik_n bigint not null default 0;            -- ketukan Tarik Gerbang (> 0 = hadir)
alter table game.jd_peserta add column if not exists tarik_ms bigint not null default 0;
create index if not exists jd_peserta_col_idx on game.jd_peserta (dmg_col desc) where dmg_col > 0;

-- ---------------------------------------------------------------------
-- Bantu
-- ---------------------------------------------------------------------
create or replace function game.jd_col_pct() returns int
language sql stable as $$
  select coalesce((select case when col_hp <= 0 then 0
                               else greatest(1, ceil(100.0 * col_hp / greatest(1, coalesce(col_maks, col_hp)))::int) end
                     from game.jd_global where id = 1), 100)
$$;

-- izin merapat di Panggung Agung = sudah lapor pada zafachmie (3.1). Menggantikan 0163 (dulu selalu false).
create or replace function game.jd_izin_col(p_pid uuid) returns boolean
language sql stable as $$ select game.jd_step(p_pid) >= 8 $$;

-- saat kapal tiba di Panggung Agung dengan izin: catat pelabuhan asal (tujuan mundur sesudah serbu). Tanpa izin: S2 (0163).
create or replace function game.quest_arrival_redirect(p_pid uuid, p_origin text, p_dest text) returns jsonb
language plpgsql as $$
begin
  if p_dest = 'jd_colosseum' and p_origin is distinct from 'jd_colosseum' then
    begin
      if game.jd_col_terbuka() and not game.jd_izin_col(p_pid) then
        insert into game.jd_usir as u (player_id, at_ms, n) values (p_pid, game.jd_now(), 1)
        on conflict (player_id) do update set at_ms = excluded.at_ms, n = u.n + 1;
        return jsonb_build_object('city', p_origin, 'quiet', true, 'jdUsir', true,
          'message', 'Jhonpeace dandy: "Belum waktunya, Kapten. Pulanglah. Ceritakan pada semua orang bahwa panggungku sudah buka."');
      end if;
      if game.jd_col_terbuka() and p_origin is not null then
        perform game.jd_peserta_pastikan(p_pid);
        update game.jd_peserta set col_asal = p_origin, updated_at = now() where player_id = p_pid;
      end if;
    exception when others then
      raise warning '[jd usir] gagal: %', sqlerrm;
    end;
  end if;
  return game.quest_arrival_redirect_jd(p_pid, p_origin, p_dest);
end $$;

-- ---------------------------------------------------------------------
-- Titik balik 75 / 50 / 25 (sekali tiap bit; idempotent). Genderang dunia: cine.genderang + satu baris chat tanpa angka.
-- Nama kapal = penyumbang terbaru (maks 5 kapten berbeda dari serbu Colosseum terakhir), dibekukan bersama titiknya.
-- ---------------------------------------------------------------------
create or replace function game.jd_col_titik() returns void
language plpgsql as $$
declare g game.jd_global; v_pct numeric; v_nama jsonb; v_info jsonb; v_bits int; t bigint := game.jd_now();
        v_arr int[] := array[75, 50, 25]; v_bit int[] := array[1, 2, 4]; i int;
begin
  select * into g from game.jd_global where id = 1 for update;
  v_pct := case when g.col_hp <= 0 then 0 else 100.0 * g.col_hp / greatest(1, coalesce(g.col_maks, g.col_hp)) end;
  v_info := g.titik_info; v_bits := g.titik;
  for i in 1..3 loop
    if v_pct <= v_arr[i] and (v_bits & v_bit[i]) = 0 then
      select coalesce(jsonb_agg(x.n order by x.m desc), '[]'::jsonb) into v_nama from (
        select coalesce(nullif(s.ship_name, ''), 'Kapal') n, r.m
          from (select player_id, max(kena_ms) m from game.jd_serbu where target = 'col' and kena_ms is not null
                 group by player_id order by max(kena_ms) desc limit 5) r
          join game.ships s on s.player_id = r.player_id) x;
      v_info := v_info || jsonb_build_object(v_arr[i]::text, jsonb_build_object('at', t, 'nama', v_nama));
      v_bits := v_bits | v_bit[i];
    end if;
  end loop;
  if v_bits <> g.titik then
    update game.jd_global set titik = v_bits, titik_info = v_info where id = 1;
    perform game.sys_chat('Kabar Laut', 'Dinding Panggung Agung retak.');     -- sekali per panggilan, walau satu pukulan melewati beberapa titik
  end if;
end $$;
revoke all on function game.jd_col_titik() from public, anon, authenticated;

-- jadwal Tarik Gerbang: JdGerbangJam WIB, paling cepat p_base + JdGerbangTunggu menit (bila p_tunggu)
create or replace function game.jd_gerbang_waktu(p_base timestamptz, p_tunggu boolean default true) returns timestamptz
language plpgsql stable as $$
declare v_jam text := btrim(coalesce(game.cfg('JdGerbangJam'), '20:00')); v_min numeric; v_dasar timestamptz; v_cand timestamptz;
begin
  if v_jam !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then v_jam := '20:00'; end if;
  v_min := case when p_tunggu then greatest(0, game.cfg_num('JdGerbangTunggu', 30)) else 0 end;
  v_dasar := p_base + make_interval(secs => v_min * 60);
  v_cand := ((v_dasar at time zone 'Asia/Jakarta')::date + v_jam::time) at time zone 'Asia/Jakarta';
  if v_cand < v_dasar then v_cand := v_cand + interval '1 day'; end if;
  return v_cand;
end $$;

-- Colosseum tumbang (sekali): bekukan kontribusi, jadwalkan Tarik Gerbang, pengumuman dunia tanpa angka, step 8 -> 9
create or replace function game.jd_col_nol() returns boolean
language plpgsql as $$
declare g game.jd_global; v_tot numeric; v_now timestamptz := to_timestamp(game.jd_now() / 1000.0); v_jad timestamptz; v_kata text;
begin
  select * into g from game.jd_global where id = 1 for update;
  if g.col_hp > 0 or g.col_nol_at is not null then return false; end if;
  update game.jd_peserta set kontribusi_beku = dmg_col where dmg_col > 0;
  select coalesce(sum(dmg_col), 0) into v_tot from game.jd_peserta where dmg_col > 0;
  v_jad := game.jd_gerbang_waktu(v_now, true);
  update game.jd_global set col_nol_at = v_now, kontribusi_total = v_tot, gerbang_jadwal_at = v_jad where id = 1;
  update game.player_quests set step = 9, data = data || jsonb_build_object('t32', game.jd_now()), updated_at = now()
   where quest_id = 'jd' and step = 8;
  v_kata := case when (v_jad at time zone 'Asia/Jakarta')::date = (v_now at time zone 'Asia/Jakarta')::date then 'malam ini' else 'besok malam' end;
  perform game.sys_chat('Kabar Laut', 'Dinding Panggung Agung runtuh. Gerbang akan ditarik ' || v_kata || '.');
  return true;
end $$;
revoke all on function game.jd_col_nol() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Tarik Gerbang
-- ---------------------------------------------------------------------
create or replace function game.jd_gerbang_view() returns jsonb
language plpgsql stable as $$
declare g game.jd_global; t bigint := game.jd_now(); v_buka bigint := greatest(30, game.cfg_num('JdGerbangBuka', 150))::bigint * 1000; v_m bigint;
begin
  select * into g from game.jd_global where id = 1;
  if g.col_nol_at is null then return null; end if;
  v_m := case when g.tarik_mulai_at is null then null else (extract(epoch from g.tarik_mulai_at) * 1000)::bigint end;
  return jsonb_build_object(
    'jadwal', case when g.gerbang_jadwal_at is null then null else (extract(epoch from g.gerbang_jadwal_at) * 1000)::bigint end,
    'mulai', v_m, 'akhir', case when v_m is null then null else v_m + v_buka end,
    'buka', v_m is not null and g.gerbang_at is null and t >= v_m and t < v_m + v_buka,
    'selesai', g.gerbang_at is not null,
    'total', g.tarik, 'orang', g.tarik_orang, 'per', greatest(1, game.cfg_num('JdTarikPerOrang', 25)::int));
end $$;

-- buka dan tutup jendela secara malas (dipanggil dari jd_cek). Idempotent.
create or replace function game.jd_gerbang_cek() returns void
language plpgsql as $$
declare g game.jd_global; t bigint := game.jd_now(); v_buka bigint := greatest(30, game.cfg_num('JdGerbangBuka', 150))::bigint * 1000;
        v_m bigint; v_akhir timestamptz;
begin
  select * into g from game.jd_global where id = 1;
  if g.col_nol_at is null or g.gerbang_at is not null or g.gerbang_jadwal_at is null then return; end if;
  if g.tarik_mulai_at is null and t < (extract(epoch from g.gerbang_jadwal_at) * 1000)::bigint then return; end if;
  select * into g from game.jd_global where id = 1 for update;
  if g.col_nol_at is null or g.gerbang_at is not null or g.gerbang_jadwal_at is null then return; end if;
  if g.tarik_mulai_at is null then
    if t < (extract(epoch from g.gerbang_jadwal_at) * 1000)::bigint then return; end if;
    update game.jd_global set tarik_mulai_at = gerbang_jadwal_at where id = 1;
    g.tarik_mulai_at := g.gerbang_jadwal_at;
  end if;
  v_m := (extract(epoch from g.tarik_mulai_at) * 1000)::bigint;
  if t < v_m + v_buka then return; end if;                           -- jendela masih terbuka
  v_akhir := to_timestamp((v_m + v_buka) / 1000.0);
  if g.tarik_orang = 0 then
    -- sepi: tak seorang pun menarik. Geser ke malam berikutnya supaya adegan ini tidak terbuang.
    update game.jd_global set tarik_mulai_at = null, tarik = 0,
           gerbang_jadwal_at = game.jd_gerbang_waktu(greatest(v_akhir, to_timestamp(t / 1000.0)), false) where id = 1;
    perform game.sys_chat('Kabar Laut', 'Gerbang belum sempat ditarik. Kabarnya ditunda hingga malam berikutnya.');
    return;
  end if;
  update game.jd_global set gerbang_at = v_akhir where id = 1;
  update game.player_quests set step = 10, data = data || jsonb_build_object('t33', t), updated_at = now()
   where quest_id = 'jd' and step between 8 and 9;
  perform game.sys_chat('Kabar Laut', 'Gerbang Panggung Agung terbuka. Kapal-kapal hitam berbalik ke utara.');
end $$;
revoke all on function game.jd_gerbang_cek() from public, anon, authenticated;

-- ketukan bertumpuk (maks JdTarikMaks per panggilan, jeda JdTarikJedaMs). n = 0 hanya membaca keadaan bar bersama.
create or replace function game.jd_tarik(p_pid uuid, p_n int) returns jsonb
language plpgsql as $$
declare g game.jd_global; ps game.jd_peserta; t bigint := game.jd_now(); v_buka bigint := greatest(30, game.cfg_num('JdGerbangBuka', 150))::bigint * 1000;
        v_m bigint; v_n int := least(greatest(1, game.cfg_num('JdTarikMaks', 6)::int), greatest(0, coalesce(p_n, 0)));
        v_jeda bigint := greatest(0, game.cfg_num('JdTarikJedaMs', 800))::bigint;
begin
  select * into g from game.jd_global where id = 1 for update;
  if g.col_nol_at is null or g.gerbang_at is not null or g.tarik_mulai_at is null then
    if g.gerbang_at is not null then raise exception 'Gerbang itu sudah terbuka, Kapten.'; end if;
    raise exception 'Gerbang itu belum waktunya ditarik, Kapten.';
  end if;
  v_m := (extract(epoch from g.tarik_mulai_at) * 1000)::bigint;
  if t < v_m or t >= v_m + v_buka then raise exception 'Rantai itu sudah lewat waktunya, Kapten.'; end if;
  if game.jd_step(p_pid) < 8 then raise exception 'Kau tidak ikut barisan, Kapten.'; end if;          -- hanya yang sudah melapor pada zafachmie
  if v_n > 0 then
    perform game.jd_peserta_pastikan(p_pid);
    select * into ps from game.jd_peserta where player_id = p_pid for update;
    if t - ps.tarik_ms >= v_jeda then
      update game.jd_peserta set tarik_n = tarik_n + v_n, tarik_ms = t, updated_at = now() where player_id = p_pid;
      update game.jd_global set tarik = tarik + v_n, tarik_orang = tarik_orang + case when ps.tarik_n = 0 then 1 else 0 end where id = 1;
    end if;
  end if;
  return game.jd_gerbang_view();
end $$;
revoke all on function game.jd_tarik(uuid, int) from public, anon, authenticated;

create or replace function game.jd_cek() returns void
language plpgsql as $$
begin
  if game.jd_fase() in ('off', 'gosipA', 'gosipB', 'selesai') then return; end if;
  if not game.jd_mb_gugur() and game.jd_now() >= game.jd_cfg_ms('JdUmpan', '2026-12-26T20:00:00+07:00') then
    perform game.jd_umpan_jalan();
  end if;
  perform game.jd_gerbang_cek();
end $$;
revoke all on function game.jd_cek() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Kontribusi pribadi per tab (persen dan peringkat; tanpa angka HP)
-- ---------------------------------------------------------------------
create or replace function game.jd_kontribusi(p_pid uuid, p_tab text) returns jsonb
language plpgsql stable as $$
declare v_tot numeric; v_d numeric; v_rk int; v_n int;
begin
  if lower(coalesce(p_tab, 'lumbung')) not in ('col', 'colosseum') then return game.jd_kontribusi(p_pid); end if;
  select coalesce(sum(dmg_col), 0), count(*) filter (where dmg_col > 0) into v_tot, v_n from game.jd_peserta;
  select dmg_col into v_d from game.jd_peserta where player_id = p_pid;
  if coalesce(v_d, 0) <= 0 or v_tot <= 0 then return jsonb_build_object('persen', 0, 'peringkat', 0, 'penyerbu', v_n); end if;
  select count(*) + 1 into v_rk from game.jd_peserta where dmg_col > v_d;
  return jsonb_build_object('persen', round(100 * v_d / v_tot, 1), 'peringkat', v_rk, 'penyerbu', v_n);
end $$;

create or replace function game.jd_serbu_hasil(p_pid uuid, p_sesi bigint) returns jsonb
language plpgsql stable as $$
declare s game.jd_serbu;
begin
  select * into s from game.jd_serbu where id = p_sesi and player_id = p_pid;
  if not found then return null; end if;
  if s.target = 'col' then
    return game.jd_kontribusi(p_pid, 'col') || jsonb_build_object('alasan', coalesce(s.hasil, ''), 'col', game.jd_col_pct(),
      'runtuh', (select col_nol_at is not null from game.jd_global where id = 1));
  end if;
  return game.jd_kontribusi(p_pid) || jsonb_build_object('alasan', coalesce(s.hasil, ''), 'lumbung', game.jd_lumbung_pct());
end $$;

-- ---------------------------------------------------------------------
-- Serbu: tutup (+ mundur ke pelabuhan asal untuk Colosseum), mulai, lapor
-- ---------------------------------------------------------------------
create or replace function game.jd_serbu_tutup(p_pid uuid, p_sesi bigint, p_alasan text, p_akhir bigint default null) returns void
language plpgsql as $$
declare s game.jd_serbu; mx numeric; rus numeric; sisa numeric; v_asal text; v_nama text;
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
  if s.target = 'col' and p_alasan = 'basi' then
    -- sesi basi (tab ditutup): kapal dibiarkan di tempatnya; memindahkannya di tengah serbu_mulai yang lalu ditolak akan terkunci selamanya
    perform game.log(p_pid, 'Serbuan ke Panggung Agung yang tertinggal dicatat selesai. Lambungmu berbekas.');
  elsif s.target = 'col' then
    -- Colosseum: kapal mundur ke pelabuhan asal (gold dan muatan utuh)
    begin
      select coalesce(nullif(col_asal, ''), 'bjorneo') into v_asal from game.jd_peserta where player_id = p_pid;
      select name into v_nama from game.cities where city_id = v_asal;
      if v_nama is null then v_asal := 'bjorneo'; select name into v_nama from game.cities where city_id = v_asal; end if;
      update game.player_location set city_id = v_asal, arrived_game_day = game.game_day(), destination_city_id = null,
             depart_at = null, arrive_at = null, pending_encounter = null where player_id = p_pid;
      perform game.log(p_pid, 'Serbuan ke Panggung Agung selesai. Kapalmu mundur ke ' || coalesce(v_nama, 'pelabuhan asal') || ' dengan lambung berbekas.');
    exception when others then
      raise warning '[jd serbu] mundur gagal: %', sqlerrm;
    end;
  else
    perform game.log(p_pid, 'Serbuan ke lumbung terapung selesai. Kapalmu mundur dengan lambung berbekas.');
  end if;
end $$;
revoke all on function game.jd_serbu_tutup(uuid, bigint, text, bigint) from public, anon, authenticated;

create or replace function game.jd_serbu_mulai(p_pid uuid, p_target text) returns jsonb
language plpgsql as $$
declare g game.jd_global; l game.jd_lumbung; ps game.jd_peserta; s game.jd_serbu; t bigint := game.jd_now(); v_cfg jsonb;
        v_hari date := game.jd_hari(); v_n int; v_id bigint; v_detik int := greatest(10, game.cfg_num('JdSerbuDetik', 120)::int);
        v_jeda bigint := greatest(0, game.cfg_num('JdSerbuJeda', 600))::bigint * 1000; v_maks int := greatest(1, game.cfg_num('JdSerbuMaksHari', 6)::int);
        v_mx numeric; v_cond numeric; v_tgt text := lower(coalesce(p_target, '')); v_col boolean := v_tgt = 'col'; v_nama text;
begin
  perform game.jd_cek();
  select * into g from game.jd_global where id = 1;
  if game.jd_fase() in ('off', 'gosipA', 'gosipB', 'selesai') or g.umpan_at is null then raise exception 'Belum ada lumbung yang terlihat, Kapten.'; end if;
  if v_col then
    if g.lumbung_putus_at is null then raise exception 'Panggung itu masih diberi makan, Kapten. Putuskan lumbungnya dulu.'; end if;
    if g.col_nol_at is not null then raise exception 'Dindingnya sudah runtuh, Kapten.'; end if;
  elsif g.lumbung_putus_at is not null then raise exception 'Pasokan sudah terputus, Kapten.';
  end if;
  if game.jd_step(p_pid) < 3 then raise exception 'Kau belum ikut barisan, Kapten.'; end if;
  if game.in_transit(p_pid) then raise exception 'Merapatlah dulu, Kapten.'; end if;
  if game.s5_di_seberang(p_pid) or coalesce(game.pasir_era(p_pid), 'kini') <> 'kini' then raise exception 'Laut ini bukan laut lumbung, Kapten.'; end if;
  if v_col then
    if game.jd_step(p_pid) < 8 then raise exception 'Kau belum melapor pada zafachmie, Kapten. Kapalmu tak diizinkan mendekat.'; end if;
    if game.current_city(p_pid) is distinct from 'jd_colosseum' then raise exception 'Merapatlah di Panggung Agung dulu, Kapten.'; end if;
  else
    select * into l from game.jd_lumbung where id = v_tgt;
    if not found then raise exception 'Lumbung itu tidak ada, Kapten.'; end if;
    if l.hp <= 0 then raise exception 'Lumbung itu sudah jatuh, Kapten. Pilih yang lain.'; end if;
  end if;

  perform game.jd_peserta_pastikan(p_pid);
  select * into ps from game.jd_peserta where player_id = p_pid for update;       -- serialkan permintaan kapten yang sama
  -- sesi lama yang tertinggal (tab ditutup): tutup dulu, akhirnya dihitung dari waktu rencananya
  for s in select * from game.jd_serbu where player_id = p_pid and status = 'jalan' for update loop
    if t <= s.akhir_ms + 20000 then raise exception 'Kau masih dalam serbuan, Kapten.'; end if;
    perform game.jd_serbu_tutup(p_pid, s.id, 'basi', s.akhir_ms);
  end loop;
  select * into ps from game.jd_peserta where player_id = p_pid;
  -- sesi Colosseum yang basi memindahkan kapal ke pelabuhan asal; serbu baru ke Colosseum harus merapat lagi
  if v_col and game.current_city(p_pid) is distinct from 'jd_colosseum' then raise exception 'Merapatlah di Panggung Agung dulu, Kapten.'; end if;
  if ps.serbu_akhir_ms > 0 and t < ps.serbu_akhir_ms + v_jeda then raise exception 'Layar dan meriammu belum siap, Kapten. Tunggu sebentar.'; end if;
  v_n := case when ps.serbu_hari = v_hari then ps.serbu_hari_n else 0 end;
  if v_n >= v_maks then raise exception 'Hari ini kapalmu sudah cukup, Kapten.'; end if;
  v_mx := coalesce(game.voy_max_cond(p_pid), 100);
  select condition into v_cond from game.ships where player_id = p_pid;
  if coalesce(v_cond, 0) < v_mx * game.cfg_num('JdSerbuKondisiMin', 30) / 100 then raise exception 'Lambungmu terlalu rusak untuk menyerbu, Kapten. Reparasi dulu.'; end if;

  v_cfg := game.jd_cfg_kapal(p_pid) || jsonb_build_object('detik', v_detik);
  v_nama := case when v_col then 'col' else l.id end;
  insert into game.jd_serbu(player_id, target, cfg, mulai_ms, akhir_ms) values (p_pid, v_nama, v_cfg, t, t + v_detik * 1000) returning id into v_id;
  update game.jd_peserta set serbu_n = serbu_n + 1, serbu_hari = v_hari, serbu_hari_n = v_n + 1, updated_at = now() where player_id = p_pid;
  return jsonb_build_object('sesi', v_id, 'arena', jsonb_build_object(
    'seed', (hashtextextended(p_pid::text || ':' || v_id::text, 0) & 2147483647), 'target', v_nama, 'mulai', t, 'detik', v_detik,
    'hp', (v_cfg ->> 'hp')::numeric, 'dmg', (v_cfg ->> 'dmg')::numeric, 'lumbung', game.jd_lumbung_pct(), 'col', game.jd_col_pct()));
end $$;
revoke all on function game.jd_serbu_mulai(uuid, text) from public, anon, authenticated;

create or replace function game.jd_serbu_hit(p_pid uuid, p_sesi bigint, p_h numeric, p_mundur boolean, p_akhir boolean) returns jsonb
language plpgsql as $$
declare s game.jd_serbu; l game.jd_lumbung; g game.jd_global; t bigint := game.jd_now(); v_dmgku numeric; v_el numeric; v_cap numeric; v_allow numeric;
        v_kena numeric; v_alasan text := null; v_putus boolean := false; v_kali numeric := greatest(0, game.cfg_num('JdDmgKali', 0.22)); v_col boolean;
        v_nol boolean := false;
begin
  select * into s from game.jd_serbu where id = p_sesi and player_id = p_pid for update;
  if not found then raise exception 'Serbuan itu tidak ada, Kapten.'; end if;
  v_col := s.target = 'col';
  if s.status <> 'jalan' then
    return jsonb_build_object('selesai', true, 'hasil', game.jd_serbu_hasil(p_pid, s.id), 'lumbung', game.jd_lumbung_pct(), 'col', game.jd_col_pct());
  end if;
  v_dmgku := (s.cfg ->> 'dmg')::numeric;

  if t <= s.akhir_ms + 3000 and coalesce(p_h, 0) > 0 then          -- laporan yang datang terlalu lambat tidak menambah damage
    -- pagar DPS Raja Minyak (dua lambung, isi ulang 2,6 dtk, +35%, ledakan awal), dihitung KUMULATIF sejak mulai
    v_el := least((s.akhir_ms - s.mulai_ms) / 1000.0, greatest(0, (t - s.mulai_ms) / 1000.0) + 1.5);
    v_cap := v_dmgku * 2 / 2.6 * 1.35 * v_el + v_dmgku * 2.2;
    v_allow := greatest(0, least(least(1e7, p_h), v_cap - s.raw));
    if v_col then
      select * into g from game.jd_global where id = 1 for update;     -- kunci baris: pengurangan HP atomik antar kapten
      v_kena := least(g.col_hp, round(v_allow * v_kali));              -- HP Colosseum bilangan bulat: damage efektif bulat
      if v_kena > 0 then
        update game.jd_global set col_hp = col_hp - v_kena::bigint where id = 1;
        update game.jd_serbu set raw = raw + v_allow, dmg = dmg + v_kena, kena_ms = t where id = s.id;
        update game.jd_peserta set dmg_col = dmg_col + v_kena, updated_at = now() where player_id = p_pid;
        perform game.jd_col_titik();
        if g.col_hp - v_kena <= 0 then
          v_nol := game.jd_col_nol();
          v_alasan := 'jatuh';
        end if;
      elsif g.col_hp <= 0 then
        v_alasan := 'jatuh';
      end if;
    else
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
  end if;
  if v_alasan is null then
    if v_col then
      if (select col_hp from game.jd_global where id = 1) <= 0 then v_alasan := 'jatuh'; end if;
    else
      select * into l from game.jd_lumbung where id = s.target;
      if l.hp <= 0 then v_alasan := 'jatuh'; end if;
    end if;
  end if;
  if v_alasan is null and coalesce(p_mundur, false) then v_alasan := 'mundur'; end if;
  if v_alasan is null and (coalesce(p_akhir, false) or t >= s.akhir_ms) then v_alasan := 'waktu'; end if;

  if v_alasan is not null then
    perform game.jd_serbu_tutup(p_pid, s.id, v_alasan, least(t, s.akhir_ms));
    return jsonb_build_object('selesai', true, 'putus', v_putus or v_nol, 'hasil', game.jd_serbu_hasil(p_pid, s.id),
                              'lumbung', game.jd_lumbung_pct(), 'col', game.jd_col_pct());
  end if;
  return jsonb_build_object('selesai', false, 'lumbung', game.jd_lumbung_pct(), 'col', game.jd_col_pct());
end $$;
revoke all on function game.jd_serbu_hit(uuid, bigint, numeric, boolean, boolean) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Papan Penyerbu: + tab Colosseum (publik; tanpa angka HP; tanpa hadiah). Beku sesudah Colosseum 0.
-- ---------------------------------------------------------------------
create or replace function game.jd_penyerbu(p_pid uuid, p_tab text) returns jsonb
language plpgsql stable as $$
declare v_tot numeric; v_n int; v_rows jsonb; v_tab text := lower(coalesce(p_tab, 'lumbung'));
begin
  if coalesce(game.cfg('JdPenyerbuOn'), '1') <> '1' then return jsonb_build_object('off', true); end if;
  if v_tab in ('col', 'colosseum') then
    select coalesce(sum(dmg_col), 0), count(*) into v_tot, v_n from game.jd_peserta where dmg_col > 0;
    with r as (
      select p.player_id, row_number() over (order by p.dmg_col desc, p.player_id) rk, p.dmg_col d, p.serbu_n
        from game.jd_peserta p where p.dmg_col > 0)
    select coalesce(jsonb_agg(jsonb_build_object('rk', rk, 'nama', game.rm_nama(player_id),
             'kapal', coalesce((select nullif(ship_name, '') from game.ships where player_id = r.player_id), 'Kapal'),
             'serbu', serbu_n, 'persen', round(100 * d / v_tot, 1), 'aku', player_id = p_pid) order by rk), '[]'::jsonb)
      into v_rows from r where rk <= 50 or player_id = p_pid;
    return jsonb_build_object('tab', 'colosseum', 'n', v_n, 'baris', v_rows, 'col', game.jd_col_pct(),
      'beku', coalesce((select col_nol_at is not null from game.jd_global where id = 1), false), 'lumbung', game.jd_lumbung_pct());
  end if;
  if v_tab <> 'lumbung' then
    return jsonb_build_object('tab', v_tab, 'n', 0, 'baris', '[]'::jsonb, 'lumbung', game.jd_lumbung_pct());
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
-- Tampilan quest: + col (Colosseum tumbang), gerbang (Gerbang tertarik)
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
-- jd_view (menggantikan 0165): + col (persen), colBeku, cine.genderang [{b, at, nama}], gerbang {jadwal, mulai, akhir, buka, selesai, total, orang, per}
-- ---------------------------------------------------------------------
create or replace function game.jd_view(p_pid uuid) returns jsonb
language plpgsql as $$
declare f text; gug boolean; bob boolean; v jsonb; mulai bigint; usir bigint; g game.jd_global; cn jsonb; hadir boolean; nama jsonb; ps game.jd_peserta; gd jsonb;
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
      if g.titik_info <> '{}'::jsonb then
        cn := cn || jsonb_build_object('genderang', (
          select jsonb_agg(jsonb_build_object('b', e.key::int, 'at', (e.value ->> 'at')::bigint, 'nama', e.value -> 'nama') order by e.key::int desc)
            from jsonb_each(g.titik_info) e));
      end if;
      v := v || jsonb_build_object('cine', cn, 'usirAt', coalesce(usir, 0), 'cukup', game.jd_cukup(p_pid), 'q', game.jd_quest_view(p_pid));
      if g.umpan_at is not null then
        v := v || jsonb_build_object('lumbung', game.jd_lumbung_pct(), 'putus', g.lumbung_putus_at is not null);
        if game.jd_step(p_pid) >= 3 then v := v || jsonb_build_object('serbu', game.jd_serbu_info(p_pid)); end if;
      end if;
      if g.lumbung_putus_at is not null then
        v := v || jsonb_build_object('col', game.jd_col_pct(), 'colBeku', g.col_nol_at is not null);
      end if;
      gd := game.jd_gerbang_view();
      if gd is not null then v := v || jsonb_build_object('gerbang', gd); end if;
    end if;
  exception when others then null;
  end;
  return v;
exception when others then
  return null;
end $$;

-- ---------------------------------------------------------------------
-- Status GM (menggantikan 0165): + Colosseum (HP asli untuk GM), titik, Tarik Gerbang, proyeksi hari Colosseum
-- ---------------------------------------------------------------------
create or replace function game.jd_gm_status() returns jsonb
language plpgsql stable as $$
declare m text := lower(btrim(coalesce(game.cfg('JdTonyMode'), ''))); g game.jd_global; v_sisa numeric; v_24 numeric; v_proy numeric; v_c24 numeric; v_cproy numeric;
begin
  if m not in ('beku', 'normal') then m := ''; end if;
  select * into g from game.jd_global where id = 1;
  select coalesce(sum(hp), 0) into v_sisa from game.jd_lumbung;
  select coalesce(sum(dmg), 0) into v_24 from game.jd_serbu where target <> 'col' and mulai_ms >= game.jd_now() - 86400000;
  v_proy := case when v_24 > 0 then round(v_sisa / v_24, 1) else null end;
  select coalesce(sum(dmg), 0) into v_c24 from game.jd_serbu where target = 'col' and mulai_ms >= game.jd_now() - 86400000;
  v_cproy := case when v_c24 > 0 and g.col_hp > 0 then round(g.col_hp / v_c24, 1) else null end;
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
    'proyeksiHari', v_proy,
    'colHp', g.col_hp, 'colMaks', coalesce(g.col_maks, g.col_hp), 'colTitik', g.titik, 'colNol', g.col_nol_at is not null,
    'colPenyerbu', (select count(*) from game.jd_peserta where dmg_col > 0),
    'colProyeksiHari', v_cproy,
    'gerbang', game.jd_gerbang_view());
end $$;

-- ---------------------------------------------------------------------
-- api_jd (menggantikan 0165): + lapor (3.1), tarik (S5)
-- ---------------------------------------------------------------------
create or replace function public.api_jd(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_me game.players := game.me(); v_pid uuid := v_me.player_id; v_act text := lower(coalesce(game.arg(a, 0), 'status'));
        v_f text; v_city text; q game.player_quests; g game.jd_global; p jsonb; v_h numeric; v_sesi bigint; v_umpan bigint; v_n int;
begin
  perform game.jd_cek();
  v_f := game.jd_fase();
  if v_act = 'status' then return jsonb_build_object('q', game.jd_quest_view(v_pid), 'now', game.jd_now(), 'gerbang', game.jd_gerbang_view(), 'col', game.jd_col_pct()); end if;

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

  -- Tarik Gerbang (S5): ketukan bertumpuk; n = 0 hanya membaca bar bersama
  if v_act = 'tarik' then
    if v_f in ('off', 'gosipA', 'gosipB', 'selesai') then raise exception 'Belum ada kabar, Kapten.'; end if;
    v_n := case when coalesce(game.arg(a, 1), '') ~ '^[0-9]{1,3}$' then game.arg(a, 1)::int else 0 end;
    return game.jd_tarik(v_pid, v_n);
  end if;

  if v_act not in ('mulai', 'dengar', 'bhims', 'togar', 'lapor') then raise exception 'Aksi tidak dikenal.'; end if;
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

  -- 3.1 Lapor pada zafachmie: TooGood, pasokan sudah terputus (step 7). Peserta yang menyusul melompat ke tahap dunia sekarang.
  if v_act = 'lapor' then
    if v_city is distinct from 'toogood' then raise exception 'Aksi tidak dikenal.'; end if;
    select * into q from game.player_quests where player_id = v_pid and quest_id = 'jd' for update;
    if not found or q.step < 7 then raise exception 'Belum waktunya, Kapten.'; end if;
    if q.step >= 8 then return jsonb_build_object('ok', true, 'q', game.jd_quest_view(v_pid)); end if;
    select * into g from game.jd_global where id = 1;
    update game.player_quests set step = case when g.gerbang_at is not null then 10 when g.col_nol_at is not null then 9 else 8 end,
           data = data || jsonb_build_object('t31', game.jd_now()), updated_at = now()
     where player_id = v_pid and quest_id = 'jd';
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
