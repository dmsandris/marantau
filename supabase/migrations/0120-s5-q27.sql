-- =====================================================================
-- 0120 · S5 Bagian IV, Q27 "Laut yang Berhenti Bernapas" (langkah 48-52), konsep 11C
--
--   48 Tiba di Palung (titik laut)  49 Kapal tanpa nama (Selam Mutiara)  50 Buku harian (Surat Tercecer)
--   51 Jantung yang menolak (buka peti)  52 Sabda yang tak tahu: kembali ke Garis Selatan, Gudrunita, hadiah Q27 (S5GoldQ30)
--   Palung (s5_t3) terbuka saat langkah >= 47; Valhalalo (s5_p5) saat langkah >= 52.  Pembungkus (akhiran _s5u): s5_steps, s5_buka.
-- Aman diulang.
-- =====================================================================

do $$
begin
  drop function if exists game.s5_steps_s5u();
  alter function game.s5_steps() rename to s5_steps_s5u;
  drop function if exists game.s5_buka_s5u(uuid);
  alter function game.s5_buka(uuid) rename to s5_buka_s5u;
end $$;
revoke all on function game.s5_steps_s5u(), game.s5_buka_s5u(uuid) from public, anon, authenticated;

create or replace function game.s5_steps() returns jsonb
language sql immutable as $$
  select game.s5_steps_s5u() || '[
    {"n":48,"q":30, "c":"s5_t3", "p":"titik", "b":"dengar", "w":"seberang", "gb":true},
    {"n":49,"q":30, "c":"s5_t3", "p":"titik", "b":"turun", "g":"selam", "w":"seberang", "gb":true},
    {"n":50,"q":30, "c":"s5_t3", "p":"titik", "b":"ruang", "g":"tercecer", "item":"buku_harian", "w":"seberang", "gb":true},
    {"n":51,"q":30, "c":"s5_t3", "p":"titik", "b":"peti", "w":"seberang", "gb":true},
    {"n":52,"q":30, "c":"s5_t2", "p":"titik", "b":"serahkan", "gold":"S5GoldQ30", "w":"seberang", "gb":true}
  ]'::jsonb
$$;

create or replace function game.s5_buka(p_pid uuid) returns text[]
language plpgsql stable as $$
declare r text[] := game.s5_buka_s5u(p_pid); s int := game.s5_step(p_pid);
begin
  if r <> array[]::text[] then
    if s >= 47 and not ('s5_t3' = any (r)) then r := array_append(r, 's5_t3'); end if;
    if s >= 52 and not ('s5_p5' = any (r)) then r := array_append(r, 's5_p5'); end if;
  end if;
  return r;
end $$;
