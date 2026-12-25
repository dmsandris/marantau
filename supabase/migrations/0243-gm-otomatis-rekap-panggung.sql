-- =====================================================================
-- 0243 · GM Otomatis untuk penutup Murka JD, aturan beku Rekap, halaman Panggung Agung, Besi masuk Rekap.
--   Sakelar: config JdGmAuto (Panel GM). Tidak ada pg_cron: dijalankan malas dari game.jd_cek (muat data pemain)
--   dan dari status Rekap. Tiap tindakan hanya sekali (penanda config GmOto_*), jadi GM tetap bisa mematikan
--   sakelar mana pun sesudahnya tanpa dinyalakan lagi.
--     lumbung jatuh      -> kabar: lapor di TooGood
--     Colosseum jatuh    -> kabar jam Tarik Gerbang, dan pengingat satu jam sebelumnya
--     Gerbang terbuka    -> JdLagaOn=1
--     JdGmPanjang lewat, belum tumbang -> JdAkhir = JdGmAkhirBaru (14 Jan)
--     Jhonpeace tumbang  -> JdHadiahOn, ValodoomOn, LagaBebasOn, RekapOpen = 1
--     event berakhir tanpa tumbang -> RekapOpen = 1
--   Rekap dibekukan pada yang lebih dulu: saat tumbang, atau RekapCutoff (31 Des 00.00 WIB). RekapTahan=1 menunda bukanya.
--   Aman diulang.
-- =====================================================================

insert into game.config(key, value) values
  ('JdGmAuto', '1'), ('RekapTahan', '0'),
  ('JdGmPanjang', '2027-01-08T00:00:00+07:00'), ('JdGmAkhirBaru', '2027-01-14')
on conflict (key) do nothing;

-- tanggal penutupan di surat Rekap: hanya mengganti bawaan lama
update game.config set value = '31 Januari 2027' where key = 'RekapTanggalTutup' and value = '15 Januari 2027';

do $$
declare v_ids text[];
begin
  select string_to_array(replace(value, ' ', ''), ',') into v_ids from game.config where key = 'RekapSideIds';
  if v_ids is null or 'besi' = any (v_ids) then return; end if;
  update game.config set value = array_to_string(v_ids || 'besi'::text, ',') where key = 'RekapSideIds';
  update game.config set value = '27' where key = 'RekapSideTotal';
end $$;

-- ---------------------------------------------------------------------
-- GM Otomatis
-- ---------------------------------------------------------------------
create or replace function game.gm_sekali(p_kunci text) returns boolean
language plpgsql as $$
begin
  if exists (select 1 from game.config where key = 'GmOto_' || p_kunci) then return false; end if;
  insert into game.config(key, value) values ('GmOto_' || p_kunci, now()::text) on conflict (key) do nothing;
  return found;
end $$;
revoke all on function game.gm_sekali(text) from public, anon, authenticated;

-- event sudah usai: Jhonpeace tumbang, atau hari terakhir sudah lewat
create or replace function game.jd_usai() returns boolean
language sql stable as $$
  select coalesce((select selesai_at is not null from game.jd_global where id = 1), false)
      or (coalesce(game.cfg('JdOn'), '1') = '1' and game.jd_hari() > game.jd_cfg_hari('JdAkhir', '2027-01-10'))
$$;
revoke all on function game.jd_usai() from public, anon, authenticated;

create or replace function game.jd_gm_otomatis() returns void
language plpgsql as $$
declare g game.jd_global; t bigint := game.jd_now(); v_jad bigint; v_tahan boolean := coalesce(game.cfg('RekapTahan'), '0') = '1';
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

  if g.col_nol_at is not null and g.gerbang_at is null and g.gerbang_jadwal_at is not null then
    v_jad := (extract(epoch from g.gerbang_jadwal_at) * 1000)::bigint;
    if t < v_jad and game.gm_sekali('jadwal_' || v_jad) then
      perform game.sys_chat('Kabar Laut', 'Tarik Gerbang: ' || to_char(g.gerbang_jadwal_at at time zone 'Asia/Jakarta', 'DD/MM "pukul" HH24.MI') ||
        ' WIB. Gerbang hanya terbuka bila ditarik bersama.');
    end if;
    if t >= v_jad - 3600000 and t < v_jad and game.gm_sekali('ingat_' || v_jad) then
      perform game.sys_chat('Kabar Laut', 'Kurang dari satu jam lagi Gerbang ditarik. Bawa kapalmu ke Panggung Agung, Kapten.');
    end if;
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

-- Salinan 0170 + GM otomatis di ujungnya
create or replace function game.jd_cek() returns void
language plpgsql as $$
begin
  if game.jd_fase() not in ('off', 'gosipA', 'gosipB', 'selesai') then
    if not game.jd_mb_gugur() and game.jd_now() >= game.jd_cfg_ms('JdUmpan', '2026-12-26T20:00:00+07:00') then
      perform game.jd_umpan_jalan();
    end if;
    perform game.jd_gerbang_cek();
  end if;
  begin
    perform game.jd_gm_otomatis();
  exception when others then
    raise warning '[gm otomatis] %', sqlerrm;
  end;
end $$;
revoke all on function game.jd_cek() from public, anon, authenticated;

create or replace function game.jd_gm_oto_view() returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'on', coalesce(game.cfg('JdGmAuto'), '0') = '1', 'tahan', coalesce(game.cfg('RekapTahan'), '0') = '1',
    'laga', coalesce(game.cfg('JdLagaOn'), '0') = '1', 'hadiah', coalesce(game.cfg('JdHadiahOn'), '0') = '1',
    'rekap', coalesce(game.cfg('RekapOpen'), '0') = '1', 'valodoom', coalesce(game.cfg('ValodoomOn'), '0') = '1',
    'lagaBebas', coalesce(game.cfg('LagaBebasOn'), '0') = '1',
    'beku', (select count(*) from game.rekap_snapshot), 'pemain', (select count(*) from game.players))
$$;
revoke all on function game.jd_gm_oto_view() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Rekap: batas data, pembekuan bertahap, status
-- ---------------------------------------------------------------------
create or replace function game.rekap_cutoff() returns timestamptz
language plpgsql stable as $$
declare v text := nullif(btrim(coalesce(game.cfg('RekapCutoff'), '')), ''); c timestamptz;
begin
  begin
    c := v::timestamptz;
  exception when others then
    c := null;
  end;
  c := coalesce(c, '2026-12-31 00:00:00+07'::timestamptz);
  return least(c, (select selesai_at from game.jd_global where id = 1));   -- least mengabaikan null
end $$;

-- Bekukan snapshot yang belum ada selama ~2,5 dtk per panggilan (batas waktu API 8 dtk); sesudah semua, susun Hall of Fame.
create or replace function game.rekap_beku_otomatis() returns void
language plpgsql as $$
declare
  v_tahun int := coalesce(game.cfg_num('RekapTahun', 2026), 2026)::int; v_cut timestamptz := game.rekap_cutoff();
  v_mulai timestamptz := clock_timestamp(); r record;
begin
  if now() < v_cut or exists (select 1 from game.rekap_global where tahun = v_tahun) then return; end if;
  if not pg_try_advisory_xact_lock(hashtext('rekap_beku_otomatis')) then return; end if;
  for r in select p.player_id from game.players p
            where not exists (select 1 from game.rekap_snapshot s where s.player_id = p.player_id)
            order by p.created_at, p.player_id loop
    if clock_timestamp() - v_mulai > interval '2.5 seconds' then return; end if;
    begin
      insert into game.rekap_snapshot(player_id, tahun, cutoff, versi, data)
      values (r.player_id, v_tahun, v_cut, 2, game.rekap_hitung(r.player_id, v_cut))
      on conflict (player_id) do nothing;
    exception when others then
      raise warning '[rekap beku] % gagal: %', r.player_id, sqlerrm;
    end;
  end loop;
  perform game.rekap_susun_global();
end $$;
revoke all on function game.rekap_beku_otomatis() from public, anon, authenticated;

-- Menggantikan 0200: volatile, karena ikut menjalankan GM otomatis dan pembekuan.
-- auto: terbuka, data beku, belum dilihat, dan quest sudah usai (tumbang atau waktunya habis); dengan GM otomatis juga
-- menunggu Hall of Fame tersusun supaya halamannya tidak hilang pada tontonan pertama.
create or replace function game.rekap_status(p_pid uuid) returns jsonb
language plpgsql volatile as $$
declare
  v_oto boolean := coalesce(game.cfg('JdGmAuto'), '0') = '1';
  v_tahun int := coalesce(game.cfg_num('RekapTahun', 2026), 2026)::int;
  v_buka boolean; v_cut timestamptz; v_beku boolean; v_s game.rekap_snapshot; v_usai boolean; v_siap boolean;
begin
  if v_oto then
    begin
      perform game.jd_gm_otomatis();
      if lower(coalesce(game.cfg('RekapOpen'), '0')) in ('1', 'true', 'on', 'ya') then perform game.rekap_beku_otomatis(); end if;
    exception when others then
      raise warning '[rekap oto] %', sqlerrm;
    end;
  end if;
  v_buka := game.fitur_on(p_pid, 'RekapOpen');
  v_cut := game.rekap_cutoff();
  v_beku := now() >= v_cut;
  v_usai := game.jd_usai();
  v_siap := not v_oto or exists (select 1 from game.rekap_global where tahun = v_tahun);
  select * into v_s from game.rekap_snapshot where player_id = p_pid;
  return jsonb_build_object(
    'buka', v_buka, 'beku', v_beku, 'pratinjau', v_buka and not v_beku,
    'auto', v_buka and v_beku and v_siap and v_s.dilihat_at is null and (v_usai or coalesce(game.cfg('RekapTungguJd'), '1') = '0'),
    'dilihat', v_s.dilihat_at is not null, 'lengkap', v_s.lengkap_at is not null,
    'cutoff', v_cut, 'tahun', v_tahun,
    'tutup', coalesce(game.cfg('RekapTanggalTutup'), ''), 'sejak', coalesce(game.cfg('RekapLogSejak'), ''),
    'kelilingMil', coalesce(game.cfg_num('RekapKelilingMil', 0), 0));
end $$;

-- ---------------------------------------------------------------------
-- Halaman Panggung Agung: peran kapten di quest (tanpa angka HP dan tanpa angka hadiah). {} bila tidak ikut.
-- ---------------------------------------------------------------------
create or replace function game.rekap_panggung(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare ps game.jd_peserta; v_cegat int; v_bay int := 0; v_lum jsonb; v_col jsonb; v_dinding boolean;
begin
  if game.jd_now() < game.jd_cfg_ms('JdMulai', '2026-12-20T10:00:00+07:00') then return '{}'::jsonb; end if;
  select * into ps from game.jd_peserta where player_id = p_pid;
  select coalesce(sum(menang), 0) into v_cegat from game.jd_cegat_hari where player_id = p_pid;
  select coalesce(max(tumbang), 0) into v_bay from game.jd_bayangan where player_id = p_pid;
  if coalesce(ps.dmg_lumbung, 0) > 0 then
    select jsonb_build_object('persen', round(100 * ps.dmg_lumbung / sum(dmg_lumbung), 1),
             'no', count(*) filter (where dmg_lumbung > ps.dmg_lumbung) + 1, 'dari', count(*) filter (where dmg_lumbung > 0))
      into v_lum from game.jd_peserta;
  end if;
  if coalesce(ps.dmg_col, 0) > 0 then
    select jsonb_build_object('persen', round(100 * ps.dmg_col / sum(dmg_col), 1),
             'no', count(*) filter (where dmg_col > ps.dmg_col) + 1, 'dari', count(*) filter (where dmg_col > 0))
      into v_col from game.jd_peserta;
  end if;
  v_dinding := exists (select 1 from game.jd_dinding where player_id = p_pid);
  if v_cegat = 0 and v_bay = 0 and v_lum is null and v_col is null and not v_dinding
     and not coalesce(ps.umpan_hadir, false) and coalesce(ps.tarik_n, 0) = 0 and coalesce(ps.laga_n, 0) = 0 then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('panggung', jsonb_build_object(
    'tumbang', coalesce((select selesai_at is not null from game.jd_global where id = 1), false),
    'cegat', v_cegat, 'bayangan', v_bay, 'umpan', coalesce(ps.umpan_hadir, false), 'lumbung', v_lum, 'col', v_col,
    'tarik', coalesce(ps.tarik_n, 0) > 0, 'laga', coalesce(ps.laga_n, 0), 'dinding', v_dinding));
end $$;
revoke all on function game.rekap_panggung(uuid) from public, anon, authenticated;

-- Menggantikan 0225: + Besi yang Belum Dingin.
create or replace function game.rekap_hitung_c(p_pid uuid, p_cutoff timestamptz default null) returns jsonb
language sql stable as $$
  with c as (
    select coalesce(p_cutoff, game.rekap_cutoff()) as cut,
           string_to_array(replace(coalesce(game.cfg('RekapSideIds'), ''), ' ', ''), ',') as ids
  ),
  utama(quest_id, urut, saga, sub) as (values
    ('gala', 1, 1, 'Quest 1'), ('toogood', 2, 1, 'Quest 2'), ('warwerwor', 3, 1, 'Quest 3'), ('barsati', 4, 1, 'Quest 4'),
    ('kompas', 5, 2, 'Quest 5'), ('cocoepan', 6, 2, 'Quest 6'), ('tigasilang', 7, 2, 'Quest 7'), ('limatangan', 8, 2, 'Quest 8'), ('duatangan', 9, 2, 'Quest 9'),
    ('ps10', 10, 3, 'Quest 10'), ('ps11', 11, 3, 'Quest 11'), ('ps12', 12, 3, 'Quest 12'), ('ps13', 13, 3, 'Quest 13'), ('ps14', 14, 3, 'Quest 14'),
    ('mahkota', 15, 4, 'Mahkota'), ('mahkota2', 16, 4, 'Takhta Tanpa Mahkota'), ('s5', 17, 5, 'Jantung Bjorneo')
  ),
  pos as (
    select u.saga, u.sub,
           coalesce(q.done_at < c.cut, false)
           -- Saga 5 tidak mengisi done_at: tamatnya di data.tamat, waktunya di data.s70 (ms, saat langkah 70 selesai)
           or coalesce(u.quest_id = 's5' and q.data ->> 'tamat' = 'true'
                and coalesce(to_timestamp((q.data ->> 's70')::bigint / 1000.0), q.updated_at) < c.cut, false) as tamat
      from c join game.player_quests q on q.player_id = p_pid and q.started_at < c.cut
             join utama u on u.quest_id = q.quest_id
     order by u.urut desc limit 1
  ),
  s as (
    select (select count(*) from game.player_quests q, c where q.player_id = p_pid and q.quest_id = any (c.ids) and q.started_at < c.cut)
         + (select count(*) from game.ks_progress k, c where k.player_id = p_pid and k.bought_at < c.cut and coalesce(game.cfg('RekapSideKisah'), '1') = '1')
         -- kolam IKN hanya menyimpan waktu sumbangan terakhir; kolam yang sudah penuh sebelum batas berarti semua sumbangannya sebelum batas
         + (select count(*) from game.gr_donations d, c where d.player_id = p_pid and d.project_id = 'ikn' and d.total > 0
              and (d.last_at < c.cut or exists (select 1 from game.gr_projects g where g.id = 'ikn' and g.done_at < c.cut)))
         -- server lama: semuanya terjadi sebelum pindah server, jadi selalu sebelum batas data
         + (select count(*) from game.rekap_lama l where l.player_id = p_pid)
         -- Perintah Darurat Istana (0218) tidak memakai player_quests: satu bila pernah mendengar/mengantar pesanan sungguhan (no > 0)
         + (select count(*) from c where 'perintah_darurat' = any (c.ids) and (
              exists (select 1 from game.pd_tahu t join game.pd_pesanan o on o.no = t.no
                       where t.player_id = p_pid and t.no > 0 and o.mulai < c.cut)
              or exists (select 1 from game.pd_antar a where a.player_id = p_pid and a.no > 0 and a.at < c.cut)))
         -- Besi yang Belum Dingin (0230) tidak memakai player_quests: satu bila menempa (bukan tempa uji) atau menyetor besi
         + (select count(*) from c where 'besi' = any (c.ids) and (
              exists (select 1 from game.bd_tempa b where b.player_id = p_pid and b.ke > 0 and b.mulai < c.cut)
              or exists (select 1 from game.bd_setor s where s.player_id = p_pid and s.at < c.cut))) as n
  )
  select jsonb_build_object('posisi', jsonb_build_object(
           'utama', (select to_jsonb(pos) from pos),
           'samping', s.n,
           'sampingTotal', greatest(coalesce(game.cfg_num('RekapSideTotal', 27), 26)::bigint, s.n)))
    from s
$$;


-- Menggantikan 0200: + halaman Panggung Agung.
create or replace function public.api_rekap(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare
  v_pid uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), 'status'));
  v_cut timestamptz := game.rekap_cutoff(); v_s game.rekap_snapshot; v_data jsonb;
begin
  if v_pid is null then raise exception 'Masuk dulu, Kapten.'; end if;
  if v_act = 'status' then return game.rekap_status(v_pid); end if;
  if not game.fitur_on(v_pid, 'RekapOpen') then raise exception 'Belum ada kabar, Kapten.'; end if;

  if v_act = 'muat' then
    if now() < v_cut then
      -- pratinjau (hanya akun penguji yang sampai di sini lewat gerbang tertutup): data sementara, tidak disimpan
      if lower(coalesce(game.cfg('RekapOpen'), '0')) in ('1', 'true', 'on', 'ya') then raise exception 'Rekap belum siap, Kapten.'; end if;
      return jsonb_build_object('pratinjau', true, 'data', game.rekap_hitung(v_pid, now()) || game.rekap_panggung(v_pid), 'dilihat', false);
    end if;
    select * into v_s from game.rekap_snapshot where player_id = v_pid;
    if not found then
      v_data := game.rekap_hitung(v_pid, v_cut);
      insert into game.rekap_snapshot(player_id, tahun, cutoff, versi, data)
        values (v_pid, coalesce(game.cfg_num('RekapTahun', 2026), 2026)::int, v_cut, 1, v_data)
        on conflict (player_id) do nothing;
      select * into v_s from game.rekap_snapshot where player_id = v_pid;
    end if;
    -- halaman Panggung Agung dibaca langsung (tidak dibekukan): catatan quest berhenti berubah saat tamat
    return jsonb_build_object('pratinjau', false, 'data', v_s.data || game.rekap_panggung(v_pid), 'global', game.rekap_global_untuk(v_pid),
      'dilihat', v_s.dilihat_at is not null, 'lengkap', v_s.lengkap_at is not null);
  end if;

  if v_act = 'dilihat' then
    update game.rekap_snapshot set dilihat_at = coalesce(dilihat_at, now()) where player_id = v_pid;
    return jsonb_build_object('ok', true);
  end if;
  if v_act = 'lengkap' then
    update game.rekap_snapshot set lengkap_at = coalesce(lengkap_at, now()), dilihat_at = coalesce(dilihat_at, now()) where player_id = v_pid;
    return jsonb_build_object('ok', true);
  end if;
  raise exception 'Aksi tidak dikenal.';
end $$;
select game.expose('api_rekap');

-- Menggantikan 0192: + ['otomatis', 0|1] dan ['tahan', 0|1].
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
  elsif v_act = 'hadiah_pratinjau' then
    return game.jd_gm_status() || jsonb_build_object('hadiahOn', coalesce(game.cfg('JdHadiahOn'), '0') = '1', 'hadiah', game.jd_hadiah_pratinjau(), 'jadwal', game.jd_jadwal_baca());
  elsif v_act = 'hadiah_on' then
    perform game.cfg_set('JdHadiahOn', case when game.arg(a, 1) in ('1', 'true') then '1' else '0' end);
  elsif v_act = 'jadwal_set' then
    perform game.jd_jadwal_set(game.arg(a, 1), game.arg(a, 2));
  elsif v_act = 'otomatis' then
    perform game.cfg_set('JdGmAuto', case when game.arg(a, 1) in ('1', 'true') then '1' else '0' end);
    perform game.jd_gm_otomatis();
  elsif v_act = 'tahan' then
    perform game.cfg_set('RekapTahan', case when game.arg(a, 1) in ('1', 'true') then '1' else '0' end);
    -- menahan sesudah terbuka otomatis: tutup lagi; melepas: dibuka lagi pada giliran berikut
    if game.arg(a, 1) in ('1', 'true') then
      if exists (select 1 from game.config where key = 'GmOto_rekap') then
        perform game.cfg_set('RekapOpen', '0');
        delete from game.config where key = 'GmOto_rekap';
      end if;
    else
      perform game.jd_gm_otomatis();
    end if;
  elsif v_act not in ('status', 'jadwal') then
    raise exception 'Aksi tidak dikenal.';
  end if;
  return game.jd_gm_status() || jsonb_build_object('hadiahOn', coalesce(game.cfg('JdHadiahOn'), '0') = '1', 'jadwal', game.jd_jadwal_baca(),
    'otomatis', game.jd_gm_oto_view());
end $$;
select game.expose('api_gmjd');
