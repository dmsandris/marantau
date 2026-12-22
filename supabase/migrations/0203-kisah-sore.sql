-- Kisah Lapau Bab III: coco epan harus menyeduh saat HUD menulis "Senja" (kartu menyebut "sore"),
-- bukan baru 16.00 jam dunia. Jendela hanya diperlebar: fase Senja ATAU jam 16.00-19.00. Aman diulang.
-- Aksi cerita ada di game.ks2_act (0174 melewatkannya), jadi "Letakkan Cangkir" ikut dipindah ke ks_senja().
create or replace function game.ks_sore() returns boolean
language sql stable as $$ select (game.ks_frac() >= 0.55 and game.ks_frac() < 0.72) or game.ks_jam(16, 19) $$;

do $$
declare r record; v_def text;
begin
  for r in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where (n.nspname, p.proname) in (('game', 'kisah_state'), ('game', 'ks2_act')) loop
    v_def := pg_get_functiondef(r.oid);
    v_def := replace(v_def, 'game.ks_jam(16, 19)', 'game.ks_sore()');
    v_def := replace(v_def, 'game.ks_jam(17, 19)', 'game.ks_senja()');
    if position('''sore'', game.ks_sore()' in v_def) = 0 then
      v_def := replace(v_def, '''senja'', game.ks_senja(),', '''senja'', game.ks_senja(), ''sore'', game.ks_sore(),');
    end if;
    if v_def <> pg_get_functiondef(r.oid) then execute v_def; end if;
  end loop;
end $$;
