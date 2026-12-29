-- =====================================================================
-- 0264 · Prolog sebelum langkah 1: cermin di Sowtour, lalu mimpi di lapau Bjorneo
--   player_quests 's6p': step 0 (belum), 1 (sudah melihat cermin), 2 (sudah mendengar mimpi).
--   s6_siap      = syarat lama (gerbang, tamat saga sebelumnya, jeda hari).
--   s6_eligible  = s6_siap DAN prolog selesai. Kapten yang ceritanya sudah berjalan (punya baris 's6') tidak diminta mengulang.
--   s5_view.s6p  = { n } selama kabarnya masih beredar di lapau: dari syarat terpenuhi sampai langkah 1 selesai. Tidak ada kunci ini = tidak ada kabar.
--   api_s6 ['prolog', n]    : n = 1 di Sowtour, n = 2 di Bjorneo. ['gm_prolog'] : GM mengulang prolognya sendiri, langkah ceritanya tidak berubah.
--   Pembungkus (akhiran _s6n): s6_eligible, s5_view, s6_gm_status, api_s6. Aman diulang.
-- =====================================================================
do $$
begin
  drop function if exists game.s6_siap(uuid);          alter function game.s6_eligible(uuid) rename to s6_siap;
  drop function if exists game.s5_view_s6n(uuid);      alter function game.s5_view(uuid) rename to s5_view_s6n;
  drop function if exists game.s6_gm_status_s6n(uuid); alter function game.s6_gm_status(uuid) rename to s6_gm_status_s6n;
  drop function if exists game.api_s6_s6n(jsonb);      alter function public.api_s6(jsonb) rename to api_s6_s6n; alter function public.api_s6_s6n(jsonb) set schema game;
end $$;

create or replace function game.s6_eligible(p_pid uuid) returns boolean
language sql stable as $$
  select game.s6_siap(p_pid) and exists (select 1 from game.player_quests where player_id = p_pid and (quest_id = 's6' or (quest_id = 's6p' and step >= 2)))
$$;

create or replace function game.s6p_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v int; u boolean;
begin
  select step, coalesce((data ->> 'uji')::boolean, false) into v, u from game.player_quests where player_id = p_pid and quest_id = 's6p';
  if not game.s6_siap(p_pid) then return null; end if;
  if game.s6_step(p_pid) > 0 and not (coalesce(u, false) and v < 2) then return null; end if;
  return jsonb_build_object('n', case when v is null and exists (select 1 from game.player_quests where player_id = p_pid and quest_id = 's6') then 2 else coalesce(v, 0) end)
    || case when u then '{"uji":true}'::jsonb else '{}'::jsonb end;
end $$;

create or replace function game.s6p_act(p_pid uuid, p_n bigint) returns jsonb
language plpgsql as $$
declare v int := (game.s6p_view(p_pid) ->> 'n')::int;
begin
  if v is null or p_n is null or p_n not in (1, 2) then raise exception 'Aksi tidak dikenal.'; end if;
  if game.in_transit(p_pid) or game.current_city(p_pid) is distinct from (case p_n when 1 then 'sowtour' else 'bjorneo' end) then raise exception 'Tidak ada yang perlu dibicarakan di sini, Kapten.'; end if;
  if v + 1 < p_n then raise exception 'Tidak ada yang perlu dibicarakan di sini, Kapten.'; end if;
  if v + 1 = p_n then
    insert into game.player_quests(player_id, quest_id, step, data) values (p_pid, 's6p', p_n::int, jsonb_build_object('s' || p_n, game.now_ms()))
      on conflict (player_id, quest_id) do update set step = p_n::int, updated_at = now(), data = coalesce(game.player_quests.data, '{}'::jsonb) || excluded.data;
  end if;   -- ketukan ganda: tidak mengubah apa pun
  return jsonb_build_object('s6p', game.s6p_view(p_pid), 's6', game.s6_view(p_pid));
end $$;

create or replace function game.s5_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb := game.s5_view_s6n(p_pid); p jsonb;
begin
  if v is null then return null; end if;
  p := game.s6p_view(p_pid);
  return case when p is null then v else v || jsonb_build_object('s6p', p) end;
end $$;

create or replace function game.s6_gm_status(p_pid uuid) returns jsonb
language sql stable as $$ select game.s6_gm_status_s6n(p_pid) || jsonb_build_object('prolog', game.s6p_view(p_pid) -> 'n') $$;

create or replace function public.api_s6(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), ''));
begin
  if v_act = 'prolog' then
    if v_pid is null then raise exception 'Aksi tidak dikenal.'; end if;
    return game.s6p_act(v_pid, game.arg_int(a, 1));
  elsif v_act = 'gm_prolog' then
    if v_pid is null or not game.is_gm(v_pid) then raise exception 'Khusus GM.'; end if;
    insert into game.player_quests(player_id, quest_id, step, data) values (v_pid, 's6p', 0, '{"uji":true}'::jsonb) on conflict (player_id, quest_id) do update set step = 0, updated_at = now(), data = excluded.data;
    return jsonb_build_object('ok', true, 'gm', game.s6_gm_status(v_pid));
  end if;
  return game.api_s6_s6n(a);
end $$;
select game.expose('api_s6');

revoke all on function game.s6_siap(uuid), game.s6_eligible(uuid), game.s6p_view(uuid), game.s6p_act(uuid, bigint), game.s5_view_s6n(uuid), game.s5_view(uuid), game.s6_gm_status_s6n(uuid), game.s6_gm_status(uuid), game.api_s6_s6n(jsonb)
  from public, anon, authenticated;
