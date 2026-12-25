-- =====================================================================
-- 0245 · "Tiba, lalu mencari" (S5 dan S6)
--   Sakelar CariSendiri: 1 = pemain mencari sendiri tokohnya di bangunan yang benar, 0 = perilaku lama (kartu terbuka sendiri saat tiba).
--   Untuk langkah yang dicari (s6_cari_panel), petunjuk bertingkat dihitung server supaya sama di semua perangkat:
--     1 samar  : langsung
--     2 sedang : sesudah CariSalah (3) bangunan salah, atau bertanya sekali di Aula Madu
--     3 jelas  : HANYA dengan bertanya di Aula Madu sesudah CariSalah bangunan salah. Tidak pernah muncul karena waktu.
--   Catatan: data.cari = { n, b: ["kota:bangunan", ...], t: jumlah tingkat dari bertanya }. Langkah berganti = mulai dari nol.
--   Pembungkus (akhiran _s6l): s5_view, s6_view, s6_gm_status, api_s6. Aman diulang.
-- =====================================================================
insert into game.config(key, value) values ('CariSendiri', '1'), ('CariSalah', '3') on conflict (key) do nothing;

do $$
begin
  drop function if exists game.s5_view_s6l(uuid);      alter function game.s5_view(uuid) rename to s5_view_s6l;
  drop function if exists game.s6_view_s6l(uuid);      alter function game.s6_view(uuid) rename to s6_view_s6l;
  drop function if exists game.s6_gm_status_s6l(uuid); alter function game.s6_gm_status(uuid) rename to s6_gm_status_s6l;
  drop function if exists game.api_s6_s6l(jsonb);      alter function public.api_s6(jsonb) rename to api_s6_s6l; alter function public.api_s6_s6l(jsonb) set schema game;
end $$;

create or replace function game.cari_on() returns boolean
language sql stable as $$ select coalesce(game.cfg('CariSendiri'), '0') = '1' $$;

-- bangunan tempat tokohnya; null = langkah yang tetap terbuka sendiri
create or replace function game.s6_cari_panel(p_n int) returns text
language sql immutable as $$
  select case when p_n in (4, 41, 48, 54, 75) then 'dermaga' when p_n in (5, 27, 49) then 'aula' when p_n in (1, 8, 9, 12, 15, 18, 25, 29, 56, 61, 67, 74) then 'balai'
              when p_n in (6, 10, 13, 14, 16, 17, 26, 42, 57, 58) then 'library' when p_n in (19, 28) then 'ship' end
$$;

create or replace function game.s6_cari_json(p_pid uuid, p_n int) returns jsonb
language sql stable as $$
  select jsonb_build_object('n', p_n, 'salah', x.s, 'tingkat', case when x.t >= 2 then 3 when x.t = 1 or x.s >= x.m then 2 else 1 end, 'cukup', x.s >= x.m)
    from (select case when (q.c ->> 'n')::int = p_n then jsonb_array_length(q.c -> 'b') else 0 end s, case when (q.c ->> 'n')::int = p_n then (q.c ->> 't')::int else 0 end t, game.cfg_num('CariSalah', 3) m
            from (select (select data -> 'cari' from game.player_quests where player_id = p_pid and quest_id = 's6') c) q) x
$$;

create or replace function game.s6_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb := game.s6_view_s6l(p_pid); n int := (v -> 'd' ->> 'n')::int;
begin
  if v is null then return null; end if;
  if v ? 'data' then v := jsonb_set(v, '{data}', (v -> 'data') - 'cari'); end if;
  if n is null or not game.cari_on() or game.s6_cari_panel(n) is null then return v; end if;
  return v || jsonb_build_object('cari', game.s6_cari_json(p_pid, n));
end $$;

create or replace function game.s5_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb := game.s5_view_s6l(p_pid);
begin
  if v is null then return null; end if;
  return v || jsonb_build_object('cari', game.cari_on());
end $$;

create or replace function game.s6_gm_status(p_pid uuid) returns jsonb
language sql stable as $$ select game.s6_gm_status_s6l(p_pid) || jsonb_build_object('cari', game.cari_on()) $$;

-- p_act 'cari': membuka bangunan yang salah. p_act 'tanya': bertanya di Aula Madu.
create or replace function game.s6_cari_act(p_pid uuid, p_act text, p_panel text) returns jsonb
language plpgsql as $$
declare d jsonb; n int; v_kota text := game.current_city(p_pid); v_panel text; c jsonb; j jsonb; v_belum boolean := false;
begin
  if not game.s6_eligible(p_pid) then raise exception 'Aksi tidak dikenal.'; end if;
  d := game.s6_view(p_pid) -> 'd'; n := (d ->> 'n')::int; v_panel := game.s6_cari_panel(n);
  if v_panel is null or not game.cari_on() then return jsonb_build_object('s6', game.s6_view(p_pid)); end if;
  if game.in_transit(p_pid) or not game.s5_di_seberang(p_pid) or v_kota !~ '^s5_p[1-6]$' then raise exception 'Merapat dulu di pelabuhan, Kapten.'; end if;
  insert into game.player_quests(player_id, quest_id, step, data) values (p_pid, 's6', 0, '{}'::jsonb) on conflict (player_id, quest_id) do nothing;
  select data -> 'cari' into c from game.player_quests where player_id = p_pid and quest_id = 's6' for update;
  if (c ->> 'n')::int is distinct from n then c := jsonb_build_object('n', n, 'b', '[]'::jsonb, 't', 0); end if;
  if p_act = 'cari' then
    if p_panel is null or p_panel not in ('dermaga', 'aula', 'balai', 'library', 'ship') then raise exception 'Aksi tidak dikenal.'; end if;
    if not (v_kota = d ->> 'c' and p_panel = v_panel) and not (c -> 'b' @> to_jsonb(v_kota || ':' || p_panel)) then c := jsonb_set(c, '{b}', (c -> 'b') || to_jsonb(v_kota || ':' || p_panel)); end if;
  elsif (c ->> 't')::int < 2 then
    if jsonb_array_length(c -> 'b') >= game.cfg_num('CariSalah', 3) then c := jsonb_set(c, '{t}', '2');
    elsif (c ->> 't')::int = 0 then c := jsonb_set(c, '{t}', '1');
    else v_belum := true; end if;
  end if;
  update game.player_quests set data = coalesce(data, '{}'::jsonb) || jsonb_build_object('cari', c), updated_at = now() where player_id = p_pid and quest_id = 's6';
  return jsonb_build_object('s6', game.s6_view(p_pid), 'belum', v_belum);
end $$;

create or replace function public.api_s6(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), ''));
begin
  if v_act in ('cari', 'tanya') then
    if v_pid is null then raise exception 'Aksi tidak dikenal.'; end if;
    return game.s6_cari_act(v_pid, v_act, lower(game.arg(a, 1)));
  elsif v_act = 'gm_cari' then
    if v_pid is null or not game.is_gm(v_pid) then raise exception 'Khusus GM.'; end if;
    perform game.cfg_set('CariSendiri', case when game.arg(a, 1) = '1' then '1' else '0' end);
    return jsonb_build_object('ok', true, 'gm', game.s6_gm_status(v_pid));
  end if;
  return game.api_s6_s6l(a);
end $$;
select game.expose('api_s6');

revoke all on function game.s5_view_s6l(uuid), game.s6_view_s6l(uuid), game.s6_gm_status_s6l(uuid), game.api_s6_s6l(jsonb), game.cari_on(), game.s6_cari_panel(int), game.s6_cari_json(uuid, int), game.s6_view(uuid), game.s5_view(uuid),
  game.s6_gm_status(uuid), game.s6_cari_act(uuid, text, text) from public, anon, authenticated;
