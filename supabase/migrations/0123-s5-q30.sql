-- =====================================================================
-- 0123 · S5 Bagian IV, Q30 "Janji yang Sampai" (langkah 63-70), konsep 11C
--
--   63 Garis yang menunggu   64 Turun sekali lagi (Selam)   65 Lagu di dasar laut (Dengar Tanah lagu_tidur_pendek + pilihan lonceng)
--   66 Tanduk yang utuh (Himinbujang)   67 Fajar di titian (pulang, Opung)   68 Gua yang menunggu   69 Jantung pulang (klimaks, tahan Nyanyikan, klien)
--   70 Seribu tahun tenang: hadiah Q30 (S5GoldQ33), saga tamat (data.tamat = true)
--   Pilihan langkah 65 disimpan sebagai data.lonceng ('letakkan' | 'bawa').
--   Pulang terakhir (langkah 66 selesai): boleh di hari game yang sama dengan penyeberangan sebelumnya (keputusan disetujui),
--   tanpa menunggu hari berikutnya.
--   Pembungkus (akhiran _s5x / _s5y): s5_steps, s5_tuntas, s5_bisa_seberang.   Aman diulang.
-- =====================================================================

do $$
begin
  drop function if exists game.s5_steps_s5x();
  alter function game.s5_steps() rename to s5_steps_s5x;
  drop function if exists game.s5_tuntas_s5x(uuid, int, jsonb);
  alter function game.s5_tuntas(uuid, int, jsonb) rename to s5_tuntas_s5x;
  drop function if exists game.s5_bisa_seberang_s5y(uuid, boolean);
  alter function game.s5_bisa_seberang(uuid, boolean) rename to s5_bisa_seberang_s5y;
end $$;
revoke all on function game.s5_steps_s5x(), game.s5_tuntas_s5x(uuid, int, jsonb), game.s5_bisa_seberang_s5y(uuid, boolean) from public, anon, authenticated;

create or replace function game.s5_steps() returns jsonb
language sql immutable as $$
  select game.s5_steps_s5x() || '[
    {"n":63,"q":33, "c":"s5_t2", "p":"titik", "b":"hadap", "w":"seberang", "gb":true},
    {"n":64,"q":33, "c":"s5_t3", "p":"titik", "b":"turun", "g":"selam", "w":"seberang", "gb":true},
    {"n":65,"q":33, "c":"s5_t3", "p":"titik", "b":"nyanyi", "mg":"lagu_tidur_pendek", "pilih":["letakkan","bawa"], "w":"seberang", "gb":true},
    {"n":66,"q":33, "c":"s5_p1", "p":"dermaga", "b":"hadap", "w":"seberang", "gb":true},
    {"n":67,"q":33, "c":"bjorneo", "p":"tavern", "b":"bawa"},
    {"n":68,"q":33, "c":"bjorneo", "p":"tavern", "b":"ikut"},
    {"n":69,"q":33, "c":"bjorneo", "p":"tavern", "b":"letakkan"},
    {"n":70,"q":33, "c":"bjorneo", "p":"tavern", "b":"turun", "gold":"S5GoldQ33"}
  ]'::jsonb
$$;

-- pilihan langkah 65 -> data.lonceng ; langkah 70 -> data.tamat
create or replace function game.s5_tuntas(p_pid uuid, p_n int, p_tambah jsonb) returns jsonb
language plpgsql as $$
begin
  if p_n = 65 and p_tambah ? 'kabar_buku' then
    p_tambah := (p_tambah - 'kabar_buku') || jsonb_build_object('lonceng', p_tambah ->> 'kabar_buku');
  end if;
  if p_n = 70 then
    p_tambah := coalesce(p_tambah, '{}'::jsonb) || jsonb_build_object('tamat', true);
  end if;
  return game.s5_tuntas_s5x(p_pid, p_n, p_tambah);
end $$;

-- pulang terakhir (setelah langkah 66) bebas dari batas satu penyeberangan per hari game
create or replace function game.s5_bisa_seberang(p_pid uuid, p_bebas boolean default false) returns jsonb
language plpgsql stable as $$
begin
  return game.s5_bisa_seberang_s5y(p_pid, coalesce(p_bebas, false) or game.s5_step(p_pid) = 66);
end $$;

-- saga tamat?
create or replace function game.s5_tamat(p_pid uuid) returns boolean
language sql stable as $$
  select coalesce((select (data ->> 'tamat')::boolean from game.player_quests where player_id = p_pid and quest_id = 's5'), false)
$$;
