-- =====================================================================
-- 0192 · Murka Jhonpeace dandy · GM menggeser jadwal event dari Panel GM (18 Des 2026)
--
-- Masalah: tanggal event (JdMulai, JdBab1Jam, JdBab2Buka, JdUmpan, JdBobby, JdAkhir) hanya berupa baris config, dan Panel GM
--   tidak punya tombol untuk mengubahnya. Menggeser jadwal berarti mengubah data produksi lewat jalur lain.
--
-- Perubahan (tanpa mengubah nilai config yang ada; migrasi ini TIDAK menulis config):
--   game.jd_jadwal_baca()  daftar jadwal untuk Panel GM (nilai sekarang, sudah lewat atau belum, boleh diubah atau tidak)
--   game.jd_jadwal_set()   memeriksa lalu menyimpan satu jadwal. Pengaman:
--                            · hanya enam kunci (gosip A dan B sudah lewat dan tidak dapat diubah)
--                            · format: tanggal+jam WIB 'tahun-bulan-tanggal jam:menit' atau tanggal 'tahun-bulan-tanggal'
--                            · jadwal yang SUDAH LEWAT tidak boleh diubah (supaya dunia tidak mundur ke fase sebelumnya)
--                            · waktu baru harus di depan jam JD sekarang
--                            · urutan tetap: gosip B <= JdMulai <= JdBab1Jam <= JdBab2Buka <= JdUmpan; hari Bobby >= hari JdUmpan;
--                              hari JdAkhir >= hari Bobby (jadi otomatis sesudah Malam Umpan)
--   api_gmJd (menggantikan 0174): + ['jadwal'] dan ['jadwal_set', kunci, nilai]; setiap jawaban memuat 'jadwal'
--
-- Aman diulang (create or replace saja). Pemicu waktu klien ikut bergeser sendiri karena game.jd_tunggu() (0188) membaca config.
-- =====================================================================

create or replace function game.jd_jadwal_baca() returns jsonb
language plpgsql stable as $$
declare n bigint := game.jd_now(); r jsonb := '[]'::jsonb; i int; m bigint; lewat boolean;
  kunci text[] := array['JdGosipA', 'JdGosipB', 'JdMulai', 'JdBab1Jam', 'JdBab2Buka', 'JdUmpan', 'JdBobby', 'JdAkhir'];
  bawaan text[] := array['2026-12-12', '2026-12-16', '2026-12-20T10:00:00+07:00', '2026-12-20T12:00:00+07:00', '2026-12-25T00:00:00+07:00', '2026-12-26T20:00:00+07:00', '2026-12-27', '2027-01-10'];
  jenis text[] := array['d', 'd', 'w', 'w', 'w', 'w', 'd', 'd'];
begin
  for i in 1 .. array_length(kunci, 1) loop
    m := game.jd_cfg_ms(kunci[i], bawaan[i]);
    lewat := (m + case when kunci[i] = 'JdAkhir' then 86400000 else 0 end) <= n;
    r := r || jsonb_build_array(jsonb_build_object('kunci', kunci[i], 'jenis', jenis[i], 'ms', m, 'lewat', lewat,
      'ubah', kunci[i] not in ('JdGosipA', 'JdGosipB') and not lewat));
  end loop;
  return r;
end $$;
revoke all on function game.jd_jadwal_baca() from public, anon, authenticated;

create or replace function game.jd_jadwal_set(p_kunci text, p_nilai text) returns void
language plpgsql as $$
declare n bigint := game.jd_now(); v text := btrim(coalesce(p_nilai, '')); w boolean; m bigint; lama bigint; sisip bigint;
  gb bigint; mu bigint; b1 bigint; b2 bigint; um bigint; bo bigint; ak bigint; um_hari bigint;
begin
  if p_kunci is null or p_kunci not in ('JdMulai', 'JdBab1Jam', 'JdBab2Buka', 'JdUmpan', 'JdBobby', 'JdAkhir') then
    raise exception 'Jadwal ini tidak bisa diubah dari sini.';
  end if;
  w := p_kunci in ('JdMulai', 'JdBab1Jam', 'JdBab2Buka', 'JdUmpan');
  if w then
    if v !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}[T ][0-9]{2}:[0-9]{2}(:[0-9]{2})?$' then raise exception 'Format jam: tahun-bulan-tanggal jam:menit (WIB).'; end if;
    v := replace(substr(v, 1, 16), ' ', 'T') || ':00+07:00';
  else
    if v !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'Format tanggal: tahun-bulan-tanggal.'; end if;
  end if;
  m := game.jd_ms_of(v);
  if m is null then raise exception 'Tanggal atau jam tidak valid.'; end if;
  sisip := case when p_kunci = 'JdAkhir' then 86400000 else 0 end;      -- JdAkhir berlaku sampai akhir harinya

  lama := game.jd_cfg_ms(p_kunci, case p_kunci when 'JdMulai' then '2026-12-20T10:00:00+07:00' when 'JdBab1Jam' then '2026-12-20T12:00:00+07:00'
    when 'JdBab2Buka' then '2026-12-25T00:00:00+07:00' when 'JdUmpan' then '2026-12-26T20:00:00+07:00' when 'JdBobby' then '2026-12-27' else '2027-01-10' end);
  if lama + sisip <= n then raise exception 'Jadwal ini sudah lewat dan tidak bisa diubah lagi.'; end if;
  if m + sisip <= n + 30000 then raise exception 'Waktu baru harus di depan (paling cepat 30 detik dari sekarang).'; end if;

  gb := game.jd_cfg_ms('JdGosipB', '2026-12-16');
  mu := case when p_kunci = 'JdMulai'    then m else game.jd_cfg_ms('JdMulai',    '2026-12-20T10:00:00+07:00') end;
  b1 := case when p_kunci = 'JdBab1Jam'  then m else game.jd_cfg_ms('JdBab1Jam',  '2026-12-20T12:00:00+07:00') end;
  b2 := case when p_kunci = 'JdBab2Buka' then m else game.jd_cfg_ms('JdBab2Buka', '2026-12-25T00:00:00+07:00') end;
  um := case when p_kunci = 'JdUmpan'    then m else game.jd_cfg_ms('JdUmpan',    '2026-12-26T20:00:00+07:00') end;
  bo := case when p_kunci = 'JdBobby'    then m else game.jd_cfg_ms('JdBobby',    '2026-12-27') end;
  ak := case when p_kunci = 'JdAkhir'    then m else game.jd_cfg_ms('JdAkhir',    '2027-01-10') end;
  um_hari := game.jd_ms_of(((to_timestamp(um / 1000.0) at time zone 'Asia/Jakarta')::date)::text);

  if mu < gb then raise exception 'S1 (JdMulai) tidak boleh sebelum gosip B.'; end if;
  if b1 < mu then raise exception 'Tombol Bab 1 tidak boleh sebelum S1.'; end if;
  if b2 < b1 then raise exception 'Bab 2 tidak boleh dibuka sebelum tombol Bab 1.'; end if;
  if um < b2 then raise exception 'Malam Umpan tidak boleh sebelum Bab 2 dibuka.'; end if;
  if bo < um_hari then raise exception 'Bobby tidak boleh tampil sebelum hari Malam Umpan.'; end if;
  if ak < bo then raise exception 'Akhir event tidak boleh sebelum hari Bobby.'; end if;

  perform game.cfg_set(p_kunci, v);
end $$;
revoke all on function game.jd_jadwal_set(text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- api_gmJd (menggantikan 0174): + ['jadwal'] (lihat) dan ['jadwal_set', kunci, nilai]; setiap jawaban memuat 'jadwal'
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
    return game.jd_gm_status() || jsonb_build_object('hadiahOn', coalesce(game.cfg('JdHadiahOn'), '0') = '1', 'hadiah', game.jd_hadiah_pratinjau(), 'jadwal', game.jd_jadwal_baca());
  elsif v_act = 'hadiah_on' then
    perform game.cfg_set('JdHadiahOn', case when game.arg(a, 1) in ('1', 'true') then '1' else '0' end);
  elsif v_act = 'jadwal_set' then
    perform game.jd_jadwal_set(game.arg(a, 1), game.arg(a, 2));
  elsif v_act not in ('status', 'jadwal') then
    raise exception 'Aksi tidak dikenal.';
  end if;
  return game.jd_gm_status() || jsonb_build_object('hadiahOn', coalesce(game.cfg('JdHadiahOn'), '0') = '1', 'jadwal', game.jd_jadwal_baca());
end $$;
select game.expose('api_gmjd');
