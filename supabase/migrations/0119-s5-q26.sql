-- =====================================================================
-- 0119 · S5 Bagian III, Q26 "Pohon Dunia dan Garis Selatan" (langkah 42-47), konsep 11B
--
--   42 Ke pusat laut: tiba di Akar Yggdrasil (titik laut)   43 Akar yang berdetak (Dengar Tanah, akar_selatan)
--   44 Barak di pulau batu: Gudrunita di Balai Folkbarakk    45 Ujian Tombak (Tombak Laut, ujian_valkyrie)
--   46 Garis di selatan: Kain Ramuan + hadiah Q26 (S5GoldQ29)  47 Garis Selatan: tiba di garis kabut; Bagian III tuntas
--   Garis Selatan (s5_t2) terbuka saat langkah >= 46.   Pembungkus (akhiran _s5s): s5_steps, s5_buka.
-- Aman diulang.
-- =====================================================================

do $$
begin
  drop function if exists game.s5_steps_s5s();
  alter function game.s5_steps() rename to s5_steps_s5s;
  drop function if exists game.s5_buka_s5s(uuid);
  alter function game.s5_buka(uuid) rename to s5_buka_s5s;
end $$;
revoke all on function game.s5_steps_s5s(), game.s5_buka_s5s(uuid) from public, anon, authenticated;

create or replace function game.s5_steps() returns jsonb
language sql immutable as $$
  select game.s5_steps_s5s() || '[
    {"n":42,"q":29, "c":"s5_t1", "p":"titik", "b":"rasa", "w":"seberang", "gb":true},
    {"n":43,"q":29, "c":"s5_t1", "p":"titik", "b":"dengar", "mg":"akar_selatan", "w":"seberang", "gb":true},
    {"n":44,"q":29, "c":"s5_p4", "p":"balai", "b":"hadap", "w":"seberang", "gb":true},
    {"n":45,"q":29, "c":"s5_p4", "p":"balai", "b":"ujian", "mg":"ujian_valkyrie", "mgk":"spear", "w":"seberang", "gb":true},
    {"n":46,"q":29, "c":"s5_p4", "p":"balai", "b":"selatan", "item":"kain_ramuan", "gold":"S5GoldQ29", "w":"seberang", "gb":true},
    {"n":47,"q":29, "c":"s5_t2", "p":"titik", "b":"garis", "w":"seberang", "gb":true}
  ]'::jsonb
$$;

create or replace function game.s5_buka(p_pid uuid) returns text[]
language plpgsql stable as $$
declare r text[] := game.s5_buka_s5s(p_pid);
begin
  if r <> array[]::text[] and game.s5_step(p_pid) >= 46 and not ('s5_t2' = any (r)) then r := array_append(r, 's5_t2'); end if;
  return r;
end $$;
