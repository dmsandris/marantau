-- =====================================================================
-- 0121 · S5 Bagian IV, Q28 "Ayah yang Menunggu" (langkah 53-57), konsep 11C
--
--   53 Singgasana (Raja Asgard, Balai Valhalalo)  54 Pesan dari bawah gunung (Opung)  55 Surat untuk Ayahanda (pilihan sikap)
--   56 Sabda yang dicabut: Glamorheim terbuka     57 Menara yang tak pernah gelap (Syrmida, teka-teki "waktu"), hadiah Q28 (S5GoldQ31)
--   Pilihan langkah 55 disimpan sebagai data.sikap ('menemani' | 'menyampaikan').
--   Pembungkus (akhiran _s5v): s5_steps, s5_buka, s5_tuntas.   Aman diulang.
-- =====================================================================

do $$
begin
  drop function if exists game.s5_steps_s5v();
  alter function game.s5_steps() rename to s5_steps_s5v;
  drop function if exists game.s5_buka_s5v(uuid);
  alter function game.s5_buka(uuid) rename to s5_buka_s5v;
  drop function if exists game.s5_tuntas_s5v(uuid, int, jsonb);
  alter function game.s5_tuntas(uuid, int, jsonb) rename to s5_tuntas_s5v;
end $$;
revoke all on function game.s5_steps_s5v(), game.s5_buka_s5v(uuid), game.s5_tuntas_s5v(uuid, int, jsonb) from public, anon, authenticated;

create or replace function game.s5_steps() returns jsonb
language sql immutable as $$
  select game.s5_steps_s5v() || '[
    {"n":53,"q":31, "c":"s5_p5", "p":"balai", "b":"hadap", "w":"seberang", "gb":true},
    {"n":54,"q":31, "c":"s5_p5", "p":"balai", "b":"pesan", "w":"seberang", "gb":true},
    {"n":55,"q":31, "c":"s5_p5", "p":"balai", "b":"surat", "pilih":["menemani","menyampaikan"], "w":"seberang", "gb":true},
    {"n":56,"q":31, "c":"s5_p5", "p":"balai", "b":"saksi", "w":"seberang", "gb":true},
    {"n":57,"q":31, "c":"s5_p6", "p":"balai", "b":"sebut", "jawab":"waktu", "gold":"S5GoldQ31", "w":"seberang", "gb":true}
  ]'::jsonb
$$;

create or replace function game.s5_buka(p_pid uuid) returns text[]
language plpgsql stable as $$
declare r text[] := game.s5_buka_s5v(p_pid);
begin
  if r <> array[]::text[] and game.s5_step(p_pid) >= 56 and not ('s5_p6' = any (r)) then r := array_append(r, 's5_p6'); end if;
  return r;
end $$;

-- Mesin langkah menyimpan semua pilihan sebagai 'kabar_buku'; pilihan langkah 55 dipindah ke 'sikap'
create or replace function game.s5_tuntas(p_pid uuid, p_n int, p_tambah jsonb) returns jsonb
language plpgsql as $$
begin
  if p_n = 55 and p_tambah ? 'kabar_buku' then
    p_tambah := (p_tambah - 'kabar_buku') || jsonb_build_object('sikap', p_tambah ->> 'kabar_buku');
  end if;
  return game.s5_tuntas_s5v(p_pid, p_n, p_tambah);
end $$;
