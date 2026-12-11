-- =====================================================================
-- 0162 · Murka Jhonpeace dandy · Fase A: sakelar Tony and Gank
--   Rancangan: KONSEP-Murka-Jhonpeace-Dandy.md §5. Keputusan GM 11 Des: Tony hilang sampai GM menekan "Kembalikan Tony".
--
--   game.jd_tony_beku(): true = Tony and Gank dan Perburuan Tony (Kabut Abu-abu) dibekukan.
--     - JdOn <> 1                       -> false (rem darurat seluruh event ikut mengembalikan Tony)
--     - JdTonyMode = 'normal'           -> false (tombol GM "Kembalikan Tony")
--     - JdTonyMode = 'beku'             -> true  (paksa hilang)
--     - JdTonyMode kosong               -> true mulai JdMulai (ikut jadwal)
--   TIDAK membaca jd_fase() dan TIDAK membaca JdAkhir: selesainya event atau lewatnya JdAkhir tidak mengembalikan Tony.
--
--   Dua titik kait (pola rename + revoke, gagal-terbuka seperti 0114):
--     game.tony_active(asal, tujuan)  -> baris kosong (id null) saat beku; tony_roll dan pemakai lain sudah menangani itu
--     game.th_rabu()                  -> false saat beku; Marlya tidak membuka lobi, th_open() false, th_harta() tidak bergerak
--   TonyHuntForce tidak disentuh (pilihan lama GM tidak ditimpa diam-diam).
--   Aman diulang (penjaga: rename hanya bila fungsi yang ada bukan pembungkus kita).
-- =====================================================================

create or replace function game.jd_tony_beku() returns boolean
language plpgsql stable as $$
declare m text := lower(btrim(coalesce(game.cfg('JdTonyMode'), '')));
begin
  if coalesce(game.cfg('JdOn'), '1') <> '1' then return false; end if;
  if m = 'normal' then return false; end if;
  if m = 'beku' then return true; end if;
  return game.jd_now() >= game.jd_cfg_ms('JdMulai', '2026-12-20T10:00:00+07:00');
end $$;

-- ---------------------------------------------------------------------
-- tony_active -> pembungkus
-- ---------------------------------------------------------------------
do $$
begin
  if position('tony_active_jd' in pg_get_functiondef('game.tony_active(text,text)'::regprocedure)) = 0 then
    drop function if exists game.tony_active_jd(text, text);
    alter function game.tony_active(text, text) rename to tony_active_jd;
  end if;
end $$;
revoke all on function game.tony_active_jd(text, text) from public, anon, authenticated;

create or replace function game.tony_active(p_origin text, p_dest text) returns game.tony_raid
language plpgsql stable as $$
declare r game.tony_raid;
begin
  -- gagal-terbuka: bila penentuan beku error, perilaku sebelumnya tetap jalan
  begin
    if game.jd_tony_beku() then return r; end if;   -- r belum terisi = baris kosong (id null)
  exception when others then
    raise warning '[jd tony] gagal: %', sqlerrm;
  end;
  return game.tony_active_jd(p_origin, p_dest);
end $$;

-- ---------------------------------------------------------------------
-- th_rabu -> pembungkus
-- ---------------------------------------------------------------------
do $$
begin
  if position('th_rabu_jd' in pg_get_functiondef('game.th_rabu()'::regprocedure)) = 0 then
    drop function if exists game.th_rabu_jd();
    alter function game.th_rabu() rename to th_rabu_jd;
  end if;
end $$;
revoke all on function game.th_rabu_jd() from public, anon, authenticated;

create or replace function game.th_rabu() returns boolean
language plpgsql stable as $$
begin
  begin
    if game.jd_tony_beku() then return false; end if;
  exception when others then
    raise warning '[jd tony] gagal: %', sqlerrm;
  end;
  return game.th_rabu_jd();
end $$;
