-- =====================================================================
-- 0134 · Data uji GM: akun GM 'abuy' mendapat Buku Pancing Legenda 21/21
--   (untuk menguji mini quest "Peti yang Menunggu", 0133).
--   Hanya halaman yang belum ada yang ditambah (tidak menimpa tangkapan asli). Hanya bila akun itu GM.
--   Aman diulang: setelah 21/21, deploy berikutnya tidak mengubah apa pun.
-- =====================================================================
do $$
declare v_pid uuid; v_n int;
begin
  select player_id into v_pid from game.players where username = 'abuy';
  if v_pid is null or not game.is_gm(v_pid) then return; end if;
  if game.lg_n(v_pid) >= (select count(*) from game.mp_fish_types where book = 'legenda') then return; end if;
  if game.item_qty(v_pid, 'qi_buku_pancing_maudy') < 1 and game.cb_step(v_pid) < 6 then perform game.item_adjust(v_pid, 'qi_buku_pancing_maudy', 1); end if;
  insert into game.legend_catch(player_id, fish_id, n, best_kg)
  select v_pid, t.id, 1, round((t.kg_min + t.kg_max) / 2, 2) from game.mp_fish_types t where t.book = 'legenda'
  on conflict (player_id, fish_id) do nothing;
  get diagnostics v_n = row_count;
  perform game.log(v_pid, 'Panel GM: Buku Pancing Legenda dilengkapi untuk pengujian (+' || v_n || ' halaman, kini ' || game.lg_n(v_pid) || '/21).');
exception when others then raise warning '[0134] %', sqlerrm;
end $$;
