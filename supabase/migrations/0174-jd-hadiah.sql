-- =====================================================================
-- 0174 · Murka Jhonpeace dandy · Fase F2 · hadiah kolam, Dinding Nama, tamat (KONSEP §13, §12)
--   - Kolam 30.000.000 gold + 10.000 keping rantau, dibagi proporsional menurut kontribusi Colosseum yang DIBEKUKAN (jd_peserta.kontribusi_beku).
--     Bobot = kontribusi^JdHadiahBobot (bawaan 1). Hanya kontribusi_beku > 0. Dibayar sekali di kartu penutup sesudah S8 (idempoten: hadiah_at).
--   - JdHadiahOn bawaan 0: klaim ditolak dengan kalimat tokoh. GM melihat pratinjau lewat api_gmJd(['hadiah_pratinjau']) sebelum menyalakan.
--   - Dinding Nama (jd_dinding): daftar nama kapal peserta yang dibekukan saat Jhonpeace terusir; TANPA peringkat (urut abjad).
--   - Tamat: step 10/11 -> 12 sesudah S7 dan S8 (api_jdAkhir 'tamat').
--   - Aturan keras: tidak ada hadiah, angka, atau petunjuk hadiah di jd_view, jurnal, chat dunia, atau kartu sebelum kartu penutup.
--     Angka bagian hanya keluar dari api_jdAkhir 'kartu' (dipanggil klien saat kartu penutup tampil). Aman diulang.
--   - Kosmetik Panji Biru Cawan dan Lentera Pengawal DITUNDA (garis potong KONSEP nomor 4): butuh gambar kapal baru di klien.
-- =====================================================================

insert into game.config(key, value) values
  ('JdHadiahOn',     '0'),
  ('JdHadiahGold',   '30000000'),
  ('JdHadiahKeping', '10000'),
  ('JdHadiahBobot',  '1')
on conflict (key) do nothing;

alter table game.jd_peserta add column if not exists hadiah_at     timestamptz;
alter table game.jd_peserta add column if not exists hadiah_gold   bigint not null default 0;
alter table game.jd_peserta add column if not exists hadiah_keping bigint not null default 0;

create table if not exists game.jd_dinding (
  player_id uuid primary key references game.players(player_id) on delete cascade on update cascade,
  kapal     text not null,
  kapten    text not null default '',
  at_ms     bigint not null default 0
);
alter table game.jd_dinding enable row level security;

-- ---------------------------------------------------------------------
-- Dinding Nama: dibekukan sekali sesudah Jhonpeace terusir (dipanggil malas dari jd_view dan api_jdAkhir)
-- ---------------------------------------------------------------------
create or replace function game.jd_dinding_isi() returns void
language plpgsql as $$
declare n int;
begin
  if not exists (select 1 from game.jd_global where id = 1 and selesai_at is not null) then return; end if;
  -- titik peta Panggung Agung menjadi Gelanggang Valodoom (permanen); versi kota naik sekali supaya cache klien terbarui
  update game.cities set name = 'Gelanggang Valodoom' where city_id = 'jd_colosseum' and name <> 'Gelanggang Valodoom';
  get diagnostics n = row_count;
  if n > 0 then perform game.cfg_set('CitiesVersion', '15-gelanggang-valodoom'); end if;
  if exists (select 1 from game.jd_dinding) then return; end if;
  insert into game.jd_dinding(player_id, kapal, kapten, at_ms)
  select jp.player_id, coalesce(nullif(btrim(s.ship_name), ''), 'Kapal'), coalesce(nullif(btrim(p.character_name), ''), p.username, ''), game.jd_now()
    from game.jd_peserta jp
    join game.players p on p.player_id = jp.player_id
    left join game.ships s on s.player_id = jp.player_id
   where jp.dmg_lumbung > 0 or jp.dmg_col > 0 or jp.kontribusi_beku > 0 or jp.laga_n > 0 or jp.umpan_hadir
  on conflict (player_id) do nothing;
end $$;
revoke all on function game.jd_dinding_isi() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Bobot satu kapten dari kontribusi beku: kontribusi^JdHadiahBobot (bobot dijepit 0,1..2; bawaan 1 = lurus proporsional)
-- ---------------------------------------------------------------------
create or replace function game.jd_hadiah_w(p_kb numeric) returns numeric
language sql stable as $$
  select case when p_kb is null or p_kb <= 0 then 0::numeric
              when game.cfg_num('JdHadiahBobot', 1) = 1 then p_kb
              else power(p_kb, greatest(0.1, least(2, game.cfg_num('JdHadiahBobot', 1)))) end
$$;
revoke all on function game.jd_hadiah_w(numeric) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Bagian kolam satu kapten (dari kontribusi beku). Σ bagian <= kolam: lantai tiap bagian.
-- ---------------------------------------------------------------------
create or replace function game.jd_hadiah_bagian(p_pid uuid, out gold bigint, out keping bigint) returns record
language plpgsql stable as $$
declare v_kb numeric; v_sw numeric; v_w numeric;
begin
  gold := 0; keping := 0;
  select kontribusi_beku into v_kb from game.jd_peserta where player_id = p_pid;
  if coalesce(v_kb, 0) <= 0 then return; end if;
  select coalesce(sum(game.jd_hadiah_w(kontribusi_beku)), 0) into v_sw from game.jd_peserta where kontribusi_beku > 0;
  v_w := game.jd_hadiah_w(v_kb);
  if v_sw <= 0 or v_w <= 0 then return; end if;
  gold   := floor(greatest(0, game.cfg_num('JdHadiahGold', 30000000)) * v_w / v_sw)::bigint;
  keping := floor(greatest(0, game.cfg_num('JdHadiahKeping', 10000)) * v_w / v_sw)::bigint;
end $$;
revoke all on function game.jd_hadiah_bagian(uuid) from public, anon, authenticated;

-- Kartu penutup perlu tampil: Jhonpeace terusir, sakelar menyala, ada bagian, belum diambil
create or replace function game.jd_kartu_akhir(p_pid uuid) returns boolean
language plpgsql stable as $$
declare b record; v_sudah timestamptz;
begin
  if game.jd_fase() <> 'selesai' or coalesce(game.cfg('JdHadiahOn'), '0') <> '1' then return false; end if;
  select hadiah_at into v_sudah from game.jd_peserta where player_id = p_pid;
  if v_sudah is not null then return false; end if;
  select * into b from game.jd_hadiah_bagian(p_pid);
  return coalesce(b.gold, 0) > 0 or coalesce(b.keping, 0) > 0;
end $$;
revoke all on function game.jd_kartu_akhir(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Klaim: kredit gold (di tangan) dan keping, sekali saja
-- ---------------------------------------------------------------------
create or replace function game.jd_hadiah_terima(p_pid uuid) returns jsonb
language plpgsql as $$
declare ps game.jd_peserta; b record;
begin
  if game.jd_fase() <> 'selesai' then raise exception 'Belum ada kabar, Kapten.'; end if;
  if coalesce(game.cfg('JdHadiahOn'), '0') <> '1' then raise exception 'Syahbandar belum membuka petinya, Kapten. Datanglah lagi nanti.'; end if;
  select * into ps from game.jd_peserta where player_id = p_pid for update;
  if not found then raise exception 'Tidak ada bagian atas namamu, Kapten.'; end if;
  if ps.hadiah_at is not null then return jsonb_build_object('ok', true, 'sudah', true, 'gold', ps.hadiah_gold, 'keping', ps.hadiah_keping); end if;
  select * into b from game.jd_hadiah_bagian(p_pid);
  if coalesce(b.gold, 0) <= 0 and coalesce(b.keping, 0) <= 0 then raise exception 'Tidak ada bagian atas namamu, Kapten.'; end if;
  if b.gold > 0 then perform game.add_gold(p_pid, b.gold); end if;
  if b.keping > 0 then perform game.keping_add(p_pid, b.keping, 'jd', 'Panggung Agung'); end if;
  update game.jd_peserta set hadiah_at = now(), hadiah_gold = b.gold, hadiah_keping = b.keping where player_id = p_pid;
  perform game.log(p_pid, 'Syahbandar menyerahkan bagianmu dari peti Panggung Agung: ' || b.gold || ' gold dan ' || b.keping || ' keping rantau.');
  return jsonb_build_object('ok', true, 'sudah', false, 'gold', b.gold, 'keping', b.keping);
end $$;
revoke all on function game.jd_hadiah_terima(uuid) from public, anon, authenticated;

-- Tamat: peserta yang sudah melewati Gerbang (step 10 atau 11) -> step 12
create or replace function game.jd_tamat(p_pid uuid) returns jsonb
language plpgsql as $$
begin
  if game.jd_fase() <> 'selesai' then raise exception 'Belum ada kabar, Kapten.'; end if;
  if game.jd_step(p_pid) < 10 then raise exception 'Belum waktunya, Kapten.'; end if;
  update game.player_quests set step = 12, data = data || jsonb_build_object('t42', game.jd_now()), updated_at = now()
   where player_id = p_pid and quest_id = 'jd' and step in (10, 11);
  return game.jd_quest_view(p_pid);
end $$;
revoke all on function game.jd_tamat(uuid) from public, anon, authenticated;

-- Dinding Nama untuk klien: tanpa peringkat (urut abjad), nama kapal pemain sendiri ditandai
create or replace function game.jd_dinding_view(p_pid uuid) returns jsonb
language plpgsql as $$
declare v_saya text;
begin
  if game.jd_fase() <> 'selesai' then raise exception 'Belum ada kabar, Kapten.'; end if;
  perform game.jd_dinding_isi();
  select kapal into v_saya from game.jd_dinding where player_id = p_pid;
  return jsonb_build_object('n', (select count(*) from game.jd_dinding), 'saya', v_saya,
    'nama', (select coalesce(jsonb_agg(kapal order by lower(kapal), player_id), '[]'::jsonb) from (select kapal, player_id from game.jd_dinding order by lower(kapal), player_id limit 300) x));
end $$;
revoke all on function game.jd_dinding_view(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Pratinjau GM (KONSEP 13.3): total kontribusi, penerima, 50 bagian terbesar, penanda ganjil (> 3x median), Σ, sisa pembulatan.
-- Sebelum Colosseum beku dipakai dmg_col langsung (perkiraan); sesudahnya kontribusi_beku (yang dibayar).
-- ---------------------------------------------------------------------
create or replace function game.jd_hadiah_pratinjau() returns jsonb
language plpgsql stable as $$
declare v_g numeric := greatest(0, game.cfg_num('JdHadiahGold', 30000000)); v_k numeric := greatest(0, game.cfg_num('JdHadiahKeping', 10000));
        v_beku boolean; v_r jsonb;
begin
  select col_nol_at is not null into v_beku from game.jd_global where id = 1;
  v_beku := coalesce(v_beku, false);
  with k as (
    select jp.player_id pid, (case when v_beku then jp.kontribusi_beku else jp.dmg_col end) kb
      from game.jd_peserta jp where (case when v_beku then jp.kontribusi_beku else jp.dmg_col end) > 0
  ), t as (select coalesce(sum(game.jd_hadiah_w(kb)), 0) sw, coalesce(sum(kb), 0) tot, count(*) n from k),
  h as (
    select k.pid, k.kb,
           case when t.sw > 0 then floor(v_g * game.jd_hadiah_w(k.kb) / t.sw)::bigint else 0 end gold,
           case when t.sw > 0 then floor(v_k * game.jd_hadiah_w(k.kb) / t.sw)::bigint else 0 end keping
      from k, t
  ), m as (select coalesce(percentile_cont(0.5) within group (order by gold), 0) med, coalesce(sum(gold), 0) sg, coalesce(sum(keping), 0) sk from h)
  select jsonb_build_object('beku', v_beku, 'on', coalesce(game.cfg('JdHadiahOn'), '0') = '1', 'penerima', (select n from t), 'totalKontribusi', (select tot from t),
      'bobot', game.cfg_num('JdHadiahBobot', 1), 'kolamGold', v_g, 'kolamKeping', v_k, 'sumGold', m.sg, 'sumKeping', m.sk,
      'sisaGold', v_g - m.sg, 'sisaKeping', v_k - m.sk, 'median', m.med,
      'top', (select coalesce(jsonb_agg(jsonb_build_object('kapal', coalesce(nullif(s.ship_name, ''), 'Kapal'), 'kapten', coalesce(nullif(p.character_name, ''), p.username, ''),
                  'kontribusi', x.kb, 'gold', x.gold, 'keping', x.keping, 'ganjil', m.med > 0 and x.gold > 3 * m.med) order by x.gold desc, x.pid), '[]'::jsonb)
                from (select * from h order by gold desc, pid limit 50) x
                join game.players p on p.player_id = x.pid left join game.ships s on s.player_id = x.pid))
    into v_r from m;
  return v_r;
end $$;
revoke all on function game.jd_hadiah_pratinjau() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- jd_view (menggantikan 0170): + cine.selesai (S7), kartuAkhir (kartu penutup perlu tampil); Dinding Nama dibekukan malas.
-- Kunci memakai kata netral: tidak ada kata hadiah di state.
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
      if g.selesai_at is not null then
        perform game.jd_dinding_isi();
        cn := cn || jsonb_build_object('selesai', (extract(epoch from g.selesai_at) * 1000)::bigint);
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
      if f = 'selesai' then v := v || jsonb_build_object('kartuAkhir', game.jd_kartu_akhir(p_pid)); end if;
    end if;
  exception when others then null;
  end;
  return v;
exception when others then
  return null;
end $$;

-- ---------------------------------------------------------------------
-- api_jdAkhir: ['dinding'] · ['tamat'] · ['kartu'] (lihat bagian, tanpa kredit) · ['terima'] (kredit sekali)
-- ---------------------------------------------------------------------
create or replace function public.api_jdAkhir(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_me game.players := game.me(); v_pid uuid := v_me.player_id; v_act text := lower(coalesce(game.arg(a, 0), 'dinding')); b record;
begin
  if coalesce(game.cfg('JdOn'), '1') <> '1' then raise exception 'Belum ada kabar, Kapten.'; end if;
  if game.jd_fase() <> 'selesai' then raise exception 'Belum ada kabar, Kapten.'; end if;
  if v_act = 'dinding' then return game.jd_dinding_view(v_pid); end if;
  if v_act = 'tamat' then return jsonb_build_object('ok', true, 'q', game.jd_tamat(v_pid)); end if;
  if v_act = 'kartu' then
    if coalesce(game.cfg('JdHadiahOn'), '0') <> '1' then raise exception 'Syahbandar belum membuka petinya, Kapten. Datanglah lagi nanti.'; end if;
    select * into b from game.jd_hadiah_bagian(v_pid);
    if coalesce(b.gold, 0) <= 0 and coalesce(b.keping, 0) <= 0 then raise exception 'Tidak ada bagian atas namamu, Kapten.'; end if;
    return jsonb_build_object('gold', b.gold, 'keping', b.keping, 'sudah', exists (select 1 from game.jd_peserta where player_id = v_pid and hadiah_at is not null));
  end if;
  if v_act = 'terima' then return game.jd_hadiah_terima(v_pid); end if;
  raise exception 'Aksi tidak dikenal.';
end $$;
select game.expose('api_jdakhir');

-- ---------------------------------------------------------------------
-- api_gmJd (menggantikan 0161): + ['hadiah_pratinjau'] (pratinjau pembagian) dan ['hadiah_on', 0|1]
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
  elsif v_act = 'hadiah_pratinjau' then
    return game.jd_gm_status() || jsonb_build_object('hadiahOn', coalesce(game.cfg('JdHadiahOn'), '0') = '1', 'hadiah', game.jd_hadiah_pratinjau());
  elsif v_act = 'hadiah_on' then
    perform game.cfg_set('JdHadiahOn', case when game.arg(a, 1) in ('1', 'true') then '1' else '0' end);
  elsif v_act <> 'status' then
    raise exception 'Aksi tidak dikenal.';
  end if;
  return game.jd_gm_status() || jsonb_build_object('hadiahOn', coalesce(game.cfg('JdHadiahOn'), '0') = '1');
end $$;
select game.expose('api_gmjd');

-- ---------------------------------------------------------------------
-- jd_fase() TIDAK diubah (0161): lewat JdAkhir tetap 'off', seperti KONSEP §3. Bagian hadiah yang belum diambil sesudah JdAkhir tidak dapat diambil lagi
-- (GM dapat memundurkan JdAkhir lewat config sebelum tanggalnya bila perlu).
-- ---------------------------------------------------------------------

-- Izin merapat di titik itu: peserta quest (step >= 8) atau, sesudah Jhonpeace terusir, siapa saja (Dinding Nama terbuka untuk semua)
create or replace function game.jd_izin_col(p_pid uuid) returns boolean
language sql stable as $$ select game.jd_step(p_pid) >= 8 or game.jd_fase() = 'selesai' $$;

-- Sudah selesai saat migrasi diterapkan ulang (deploy): nama titik dan versi kota dipulihkan (0163 mengembalikan nama lama tiap deploy)
do $$ begin perform game.jd_dinding_isi(); exception when others then raise warning '[jd 0174] %', sqlerrm; end $$;

-- ---------------------------------------------------------------------
-- jd_war_cfg (menggantikan 0173): + 'kapal' (nama kapal) supaya S6 menyapa tiap kapten dengan nama kapalnya. Kunci tak dikenal diabaikan simulasi (cfgBersih).
-- ---------------------------------------------------------------------
create or replace function game.jd_war_cfg(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare b jsonb := game.jd_cfg_kapal(p_pid); sj jsonb := '{}'::jsonb; sm numeric := 1; am numeric := 3; lk jsonb := null; kp text := '';
begin
  begin sj := game.ship_json(p_pid); exception when others then sj := '{}'::jsonb; end;
  begin sm := coalesce(nullif(sj ->> 'SpeedMultiplier', '')::numeric, 1); exception when others then sm := 1; end;
  begin am := coalesce(nullif(sj ->> 'MaxCannonAmmo', '')::numeric, 3); exception when others then am := 3; end;
  begin lk := game.ship_visual(p_pid); exception when others then lk := null; end;
  begin select coalesce(nullif(btrim(ship_name), ''), '') into kp from game.ships where player_id = p_pid; exception when others then kp := ''; end;
  return b || jsonb_build_object(
      'vmax', round(least(80, greatest(30, game.cfg_num('JdVmaxDasar', 55) * (1 + greatest(0, 1 - sm) * 0.6)))::numeric, 1),
      'turn', game.cfg_num('JdBelok', 0.9), 'reload', game.cfg_num('JdReload', 2.6),
      'ammo', greatest(10, round(am * game.cfg_num('JdAmmoKali', 10))))
    || case when lk is null then '{}'::jsonb else jsonb_build_object('look', lk) end
    || case when coalesce(kp, '') = '' then '{}'::jsonb else jsonb_build_object('kapal', left(kp, 40)) end;
end $$;
revoke all on function game.jd_war_cfg(uuid) from public, anon, authenticated;
