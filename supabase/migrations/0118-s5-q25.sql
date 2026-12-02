-- =====================================================================
-- 0118 · S5 Bagian III, Q25 "Dermaga yang Menunggu" (langkah 36-41), konsep 11B
--
--   36 Laut Berkabut: pencegatan pasti hafgufa (hanya Lari, Susur Ombak preset hafgufa) menuju Kabutheim
--   37 Tali yang tak pernah pulang (Madam baqaran, Balai Penguasa)   38 Daftar awak (Cocokkan Manifest)
--   39 Gagak yang pulang sendirian                                   40 Kain berbau ramuan (Olah Jejak)
--   41 Lonceng Kecil + Surat Titipan: membuka Folkbarakk dan Akar Yggdrasil, hadiah Q25 (S5GoldQ28)
--   Pembungkus (akhiran _s5r): s5_steps, s5_buka, s5_tuntas.
-- Aman diulang.
-- =====================================================================

do $$
begin
  drop function if exists game.s5_steps_s5r();
  alter function game.s5_steps() rename to s5_steps_s5r;
  drop function if exists game.s5_buka_s5r(uuid);
  alter function game.s5_buka(uuid) rename to s5_buka_s5r;
  drop function if exists game.s5_tuntas_s5r(uuid, int, jsonb);
  alter function game.s5_tuntas(uuid, int, jsonb) rename to s5_tuntas_s5r;
end $$;
revoke all on function game.s5_steps_s5r(), game.s5_buka_s5r(uuid), game.s5_tuntas_s5r(uuid, int, jsonb) from public, anon, authenticated;

create or replace function game.s5_steps() returns jsonb
language sql immutable as $$
  select game.s5_steps_s5r() || '[
    {"n":36,"q":28, "p":"laut", "dest":"s5_p3", "cegat":"hafgufa", "auto":"encounter", "w":"seberang", "gb":true},
    {"n":37,"q":28, "c":"s5_p3", "p":"balai", "b":"sebut", "w":"seberang", "gb":true},
    {"n":38,"q":28, "c":"s5_p3", "p":"balai", "b":"baca", "g":"manifest", "w":"seberang", "gb":true},
    {"n":39,"q":28, "c":"s5_p3", "p":"balai", "b":"dengar", "w":"seberang", "gb":true},
    {"n":40,"q":28, "c":"s5_p3", "p":"balai", "b":"periksa", "g":"jejak", "w":"seberang", "gb":true},
    {"n":41,"q":28, "c":"s5_p3", "p":"balai", "b":"titip", "item":"lonceng_kecil", "gold":"S5GoldQ28", "w":"seberang", "gb":true}
  ]'::jsonb
$$;

-- Folkbarakk dan Akar Yggdrasil terbuka setelah titipan diterima (langkah 41 selesai)
create or replace function game.s5_buka(p_pid uuid) returns text[]
language plpgsql stable as $$
declare r text[] := game.s5_buka_s5r(p_pid);
begin
  if r <> array[]::text[] and game.s5_step(p_pid) >= 41 then
    if not ('s5_p4' = any (r)) then r := array_append(r, 's5_p4'); end if;
    if not ('s5_t1' = any (r)) then r := array_append(r, 's5_t1'); end if;
  end if;
  return r;
end $$;

-- Langkah 41 menyerahkan dua benda: Lonceng Kecil (item langkah) dan Surat Titipan (bendera tambahan)
create or replace function game.s5_tuntas(p_pid uuid, p_n int, p_tambah jsonb) returns jsonb
language plpgsql as $$
begin
  if p_n = 41 then
    p_tambah := coalesce(p_tambah, '{}'::jsonb) || '{"item_surat_titipan": true}'::jsonb;
  end if;
  return game.s5_tuntas_s5r(p_pid, p_n, p_tambah);
end $$;
