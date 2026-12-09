-- =====================================================================
-- 0149 Kitab Dewa: alat uji GM.
--   api_skill('gm_status')  -> buku GOD yang dimiliki akun GM ini
--   api_skill('gm_ulang')   -> lepas semua slot, hapus buku GOD milik akun GM ini,
--                              kembalikan harganya; GM bisa membeli ulang dan melihat
--                              seluruh alur (rak, sinematik, modal Skill baru).
-- Hanya game.is_gm(). Bagi akun lain sama persis dengan aksi asing ("Aksi tidak dikenal.").
-- Aman diulang (pola bungkus: api_skill 0148 -> game.api_skill_gm).
-- =====================================================================
do $$
begin
  drop function if exists game.api_skill_gm(jsonb);
  alter function public.api_skill(jsonb) rename to api_skill_gm;
  alter function public.api_skill_gm(jsonb) set schema game;
end $$;
revoke all on function game.api_skill_gm(jsonb) from public, anon, authenticated;

create or replace function public.api_skill(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), '')); v_harga bigint := 0; v_buku jsonb;
begin
  if v_act not like 'gm\_%' then return game.api_skill_gm(a); end if;
  if v_pid is null or not game.is_gm(v_pid) then raise exception 'Aksi tidak dikenal.'; end if;
  perform 1 from game.players where player_id = v_pid for update;
  if v_act = 'gm_ulang' then
    if game.in_transit(v_pid) then raise exception 'Merapat dulu di pelabuhan, Kapten.'; end if;
    delete from game.sk_slot where player_id = v_pid;
    select coalesce(sum(bc.price), 0) into v_harga
      from game.player_books pb join game.book_catalog bc using (book_id)
     where pb.player_id = v_pid and bc.tier = 'GOD';
    delete from game.player_books pb using game.book_catalog bc
     where pb.player_id = v_pid and bc.book_id = pb.book_id and bc.tier = 'GOD';
    if v_harga > 0 then perform game.add_gold(v_pid, v_harga); end if;
  elsif v_act <> 'gm_status' then
    raise exception 'Aksi tidak dikenal.';
  end if;
  select coalesce(jsonb_agg(bc.name order by bc.book_id), '[]'::jsonb) into v_buku
    from game.player_books pb join game.book_catalog bc using (book_id)
   where pb.player_id = v_pid and bc.tier = 'GOD';
  return jsonb_build_object('gm', jsonb_build_object('buku', v_buku, 'kembali', v_harga,
    'buka', coalesce(game.cfg('SkDewaOpen'), '0'), 'gold', (select gold from game.players where player_id = v_pid)));
end $$;
select game.expose('api_skill');
