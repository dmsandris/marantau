-- 0262 · Permintaan pemilik 29 Des 2026:
--   1. Tarik Gerbang 60 menit sesudah dinding runtuh (bukan jam 20.00); sepi -> dicoba lagi 15 menit kemudian.
--   2. zafachmie mengabarkan jamnya (awal, 30 menit, 10 menit, saat ditarik, saat terbuka); pamitnya ditunda sampai gerbang terbuka.
--   3. Laga lawan Jhonpeace tanpa Pertunjukan Malam: kapan saja begitu JdAntreanMin kapten berkumpul.
--   4. Butuh minimal 6 laga (batas damage satu laga 13.334 dari 80.000).
--   JdGerbangJam yang diisi 'jj:mm' mengembalikan cara lama; JdLagaMalam '20:00' menghidupkan lagi Pertunjukan Malam.

create or replace function game.jd_gerbang_waktu(p_base timestamptz, p_tunggu boolean default true) returns timestamptz
language plpgsql stable as $$
declare v_jam text := btrim(coalesce(game.cfg('JdGerbangJam'), '')); v_dasar timestamptz; v_cand timestamptz;
begin
  if v_jam !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
    return p_base + make_interval(secs => greatest(0, case when p_tunggu then game.cfg_num('JdGerbangTunggu', 60)
                                                           else game.cfg_num('JdGerbangUlang', 15) end) * 60);
  end if;
  v_dasar := p_base + make_interval(secs => case when p_tunggu then greatest(0, game.cfg_num('JdGerbangTunggu', 60)) else 0 end * 60);
  v_cand := ((v_dasar at time zone 'Asia/Jakarta')::date + v_jam::time) at time zone 'Asia/Jakarta';
  if v_cand < v_dasar then v_cand := v_cand + interval '1 day'; end if;
  return v_cand;
end $$;

create or replace function game.jd_col_nol() returns boolean
language plpgsql as $$
declare g game.jd_global; v_tot numeric; v_now timestamptz := to_timestamp(game.jd_now() / 1000.0); v_jad timestamptz;
begin
  select * into g from game.jd_global where id = 1 for update;
  if g.col_hp > 0 or g.col_nol_at is not null then return false; end if;
  update game.jd_peserta set kontribusi_beku = dmg_col where dmg_col > 0;
  select coalesce(sum(dmg_col), 0) into v_tot from game.jd_peserta where dmg_col > 0;
  v_jad := game.jd_gerbang_waktu(v_now, true);
  update game.jd_global set col_nol_at = v_now, kontribusi_total = v_tot, gerbang_jadwal_at = v_jad where id = 1;
  update game.player_quests set step = 9, data = data || jsonb_build_object('t32', game.jd_now()), updated_at = now()
   where quest_id = 'jd' and step = 8;
  perform game.sys_chat('Kabar Laut', 'Dinding Panggung Agung runtuh.');
  begin
    perform game.jd_siar();                               -- zafachmie langsung menyebut jam Tarik Gerbang
  exception when others then
    raise warning '[jd siar] %', sqlerrm;
  end;
  return true;
end $$;
revoke all on function game.jd_col_nol() from public, anon, authenticated;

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
    perform game.sys_chat('Kabar Laut', 'Gerbang belum sempat ditarik. Kita coba lagi sebentar lagi.');
    return;
  end if;
  update game.jd_global set gerbang_at = v_akhir where id = 1;
  update game.player_quests set step = 10, data = data || jsonb_build_object('t33', t), updated_at = now()
   where quest_id = 'jd' and step between 8 and 9;
  perform game.sys_chat('Kabar Laut', 'Gerbang Panggung Agung terbuka. Kapal-kapal hitam berbalik ke utara.');
end $$;
revoke all on function game.jd_gerbang_cek() from public, anon, authenticated;

-- Salinan 0243 tanpa kabar jam 20.00 dan pengingat satu jam (diganti kabar zafachmie di jd_siar)
create or replace function game.jd_gm_otomatis() returns void
language plpgsql as $$
declare g game.jd_global; t bigint := game.jd_now(); v_tahan boolean := coalesce(game.cfg('RekapTahan'), '0') = '1';
begin
  if coalesce(game.cfg('JdGmAuto'), '0') <> '1' or coalesce(game.cfg('JdOn'), '1') <> '1' then return; end if;
  if t < game.jd_cfg_ms('JdMulai', '2026-12-20T10:00:00+07:00') then return; end if;
  select * into g from game.jd_global where id = 1;
  if not found then return; end if;

  if g.selesai_at is not null then
    if game.gm_sekali('tamat') then
      perform game.cfg_set('JdHadiahOn', '1');
      perform game.cfg_set('ValodoomOn', '1');
      perform game.cfg_set('LagaBebasOn', '1');
    end if;
    if not v_tahan and game.gm_sekali('rekap') then perform game.cfg_set('RekapOpen', '1'); end if;
    return;
  end if;

  if game.jd_usai() then
    if not v_tahan and game.gm_sekali('rekap') then perform game.cfg_set('RekapOpen', '1'); end if;
    return;
  end if;

  if g.lumbung_putus_at is not null and g.col_nol_at is null and game.gm_sekali('lapor') then
    perform game.sys_chat('Kabar Laut', 'zafachmie menunggu di TooGood. Kapten yang ikut memutus pasokan, laporkan kabarnya ke sana.');
  end if;

  if g.gerbang_at is not null and game.gm_sekali('laga') then
    perform game.cfg_set('JdLagaOn', '1');
    perform game.sys_chat('Kabar Laut', 'Jalan ke geladak Jhonpeace terbuka. Kumpulkan armada di Panggung Agung.');
  end if;

  if t >= game.jd_cfg_ms('JdGmPanjang', '2027-01-08T00:00:00+07:00')
     and game.jd_cfg_hari('JdAkhir', '2027-01-10') < game.jd_cfg_hari('JdGmAkhirBaru', '2027-01-14') and game.gm_sekali('panjang') then
    perform game.cfg_set('JdAkhir', to_char(game.jd_cfg_hari('JdGmAkhirBaru', '2027-01-14'), 'YYYY-MM-DD'));
    perform game.sys_chat('Kabar Laut', 'Panggung Agung belum jatuh. Armada diberi waktu sampai ' ||
      to_char(game.jd_cfg_hari('JdGmAkhirBaru', '2027-01-14'), 'DD/MM') || '.');
  end if;
end $$;
revoke all on function game.jd_gm_otomatis() from public, anon, authenticated;

create or replace function game.jd_siar() returns void
language plpgsql as $$
declare g game.jd_global; v_hari text; t bigint := game.jd_now(); v_jad bigint; v_sisa bigint; v_tahap text; v_jam text; v_teks text;
        v_buka bigint := greatest(30, game.cfg_num('JdGerbangBuka', 150))::bigint * 1000;
begin
  select * into g from game.jd_global where id = 1;
  if game.jd_usai() then
    delete from game.config where key = 'JdSiarHari';
    perform game.jd_siar_bersih();
    return;
  end if;
  if game.jd_fase() = 'off' then return; end if;

  if g.col_nol_at is not null then
    if g.gerbang_at is null then                              -- hitung mundur Tarik Gerbang (tidak bergantung JdSiarOn)
      if g.gerbang_jadwal_at is null then return; end if;
      v_jad := (extract(epoch from g.gerbang_jadwal_at) * 1000)::bigint;
      v_sisa := v_jad - t;
      if v_sisa <= -v_buka then return; end if;
      v_tahap := case when v_sisa <= 0 then 'tarik' when v_sisa <= 600000 then '10' when v_sisa <= 1800000 then '30' else 'awal' end;
      if not game.gm_sekali('zf_' || v_tahap || '_' || v_jad) then return; end if;
      v_jam := to_char(g.gerbang_jadwal_at at time zone 'Asia/Jakarta', 'HH24.MI');
      v_teks := case
        when v_tahap = 'tarik' then 'Sekarang, Kapten! Tarik rantai gerbang itu bersama-sama!'
        when v_tahap = 'awal' then 'Dindingnya sudah runtuh, Kapten! Pukul ' || v_jam || ' WIB kita tarik gerbangnya bersama-sama. Yang belum lapor padaku di TooGood, datanglah sekarang.'
        else 'Tinggal ' || ceil(v_sisa / 60000.0)::int || ' menit, Kapten. Pukul ' || v_jam || ' WIB kita tarik gerbang itu bersama-sama. Jangan jauh dari kemudimu.' end;
      perform game.jd_siar_bersih();
      perform game.sys_chat('zafachmie', v_teks, 'toogood');
      return;
    end if;
    if game.gm_sekali('zf_terbuka') then                      -- pamit sekali, sesudah gerbang terbuka
      delete from game.config where key = 'JdSiarHari';
      perform game.jd_siar_bersih();
      perform game.sys_chat('zafachmie', 'Gerbang terbuka! Naiklah ke Panggung Agung lewat jurnalmu. Rombongan berangkat begitu ' ||
        greatest(1, game.cfg_num('JdAntreanMin', 6))::int || ' kapten berkumpul, dan Jhonpeace takkan tumbang oleh satu rombongan.', 'toogood');
    end if;
    return;
  end if;

  if coalesce(game.cfg('JdSiarOn'), '0') <> '1' or g.lumbung_putus_at is null then return; end if;
  v_hari := game.game_day()::text;
  if game.cfg('JdSiarHari') is not distinct from v_hari then return; end if;   -- tanpa mengunci baris di tiap muat data
  insert into game.config as c (key, value) values ('JdSiarHari', v_hari)
    on conflict (key) do update set value = excluded.value where c.value is distinct from excluded.value;
  if not found then return; end if;                    -- pemanggil lain sudah menyiarkan hari game ini
  perform game.jd_siar_bersih();
  perform game.sys_chat('zafachmie', game.jd_siar_teks(), 'toogood');
end $$;
revoke all on function game.jd_siar() from public, anon, authenticated;

create or replace function game.jd_malam() returns jsonb
language plpgsql stable as $$
declare t bigint := game.jd_now(); v_jam text := coalesce(nullif(btrim(game.cfg('JdLagaMalam')), ''), '20:00'); v_m bigint;
        v_buka bigint := greatest(0, game.cfg_num('JdLagaMalamBuka', 15))::bigint * 60000; v_tunggu bigint := greatest(0, game.cfg_num('JdLagaMalamTunggu', 10))::bigint * 60000;
begin
  if v_jam = 'off' then return null; end if;                -- tanpa Pertunjukan Malam
  begin v_m := (extract(epoch from ((game.jd_hari()::text || ' ' || v_jam)::timestamp at time zone 'Asia/Jakarta')) * 1000)::bigint;
  exception when others then v_m := (extract(epoch from ((game.jd_hari()::text || ' 20:00')::timestamp at time zone 'Asia/Jakarta')) * 1000)::bigint; end;
  if t >= v_m + v_tunggu + 300000 then v_m := v_m + 86400000; end if;
  return jsonb_build_object('mulai', v_m, 'buka', v_m - v_buka, 'tunggu', v_tunggu);
end $$;

-- dinding sudah telanjur runtuh dengan jadwal lama: geser ke 60 menit sesudah runtuh (paling cepat 10 menit dari sekarang)
create or replace function game.jd_gerbang_geser() returns void
language sql as $$
  update game.jd_global set gerbang_jadwal_at = greatest(
      col_nol_at + make_interval(secs => game.cfg_num('JdGerbangTunggu', 60) * 60),
      to_timestamp(game.jd_now() / 1000.0) + interval '10 minutes')
   where id = 1 and col_nol_at is not null and gerbang_at is null and tarik_mulai_at is null
$$;
revoke all on function game.jd_gerbang_geser() from public, anon, authenticated;

-- nilai baru dipasang sekali; sesudahnya bebas diubah GM
do $$
begin
  if game.gm_sekali('gerbang60') then
    perform game.cfg_set('JdGerbangJam', '');
    perform game.cfg_set('JdGerbangTunggu', '60');
    perform game.cfg_set('JdGerbangUlang', '15');
    perform game.cfg_set('JdLagaMalam', 'off');
    perform game.cfg_set('JdLagaDmgMaks', '13334');
    perform game.jd_gerbang_geser();
  end if;
end $$;
