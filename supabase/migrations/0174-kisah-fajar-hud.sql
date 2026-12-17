-- 0174 Kisah Lapau: "fajar" dan "senja" mengikuti label jam di HUD.
-- Sebelumnya tombol "Sambut Fajar" hanya aktif pukul 04.00-07.00 jam dunia, sedangkan plat jam menulis
-- "Fajar" pukul 00.00-01.40 (DAY_PHASES_ di JavaScript.html). Keduanya tidak pernah bertemu.
-- Hanya DILONGGARKAN: jendela lama tetap berlaku.
--   fajar : 0,93-0,12 hari game (fajar Miss Nansy, memuat seluruh "Fajar" di HUD) + 04.00-07.00
--   senja : "Senja" di HUD (0,55-0,72) + 17.00-19.00
-- Cermin klien: ksWindow() di KisahLapau.html.

create or replace function game.ks_fajar() returns boolean
language sql stable as $$ select game.ks_frac() >= 0.93 or game.ks_frac() < 0.12 or game.ks_jam(4, 7) $$;

create or replace function game.ks_senja() returns boolean
language sql stable as $$ select (game.ks_frac() >= 0.55 and game.ks_frac() < 0.72) or game.ks_jam(17, 19) $$;

-- Ganti pemanggilan jam senja lama di fungsi Kisah (status & aksi "Letakkan Cangkir").
do $$
declare r record;
begin
  for r in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where (n.nspname, p.proname) in (('game', 'kisah_state'), ('public', 'api_kisah'))
              and p.prosrc like '%game.ks_jam(17, 19)%' loop
    execute replace(pg_get_functiondef(r.oid), 'game.ks_jam(17, 19)', 'game.ks_senja()');
  end loop;
end $$;
