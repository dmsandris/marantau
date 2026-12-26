-- =====================================================================
-- 0246 · Asgard hidup lagi: lapau Aula Madu dan tamu Balai Penguasa (klien AsLapau).
--   Gerbang AsLapauOpen (+ FiturPenguji), hanya kapten tamat Saga 5: state.s5.lapau = { lapis, asah } (harga di galangan).
--   GM: api_s6 'gm_lapau' 1|0. Tanpa data pemain baru. Pembungkus (akhiran _lp): s5_view, s6_gm_status, api_s6. Aman diulang.
-- =====================================================================
insert into game.config(key, value) values ('AsLapauOpen', '0') on conflict (key) do nothing;

do $$
begin
  drop function if exists game.s5_view_lp(uuid);      alter function game.s5_view(uuid) rename to s5_view_lp;
  drop function if exists game.s6_gm_status_lp(uuid); alter function game.s6_gm_status(uuid) rename to s6_gm_status_lp;
  drop function if exists game.api_s6_lp(jsonb);      alter function public.api_s6(jsonb) rename to api_s6_lp; alter function public.api_s6_lp(jsonb) set schema game;
end $$;

create or replace function game.s5_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb := game.s5_view_lp(p_pid);
begin
  if v is null then return null; end if;
  begin
    if game.s5_tamat(p_pid) and game.fitur_on(p_pid, 'AsLapauOpen') then
      v := v || jsonb_build_object('lapau', jsonb_build_object('lapis', game.cfg_num('AsLapisHarga', 250000), 'asah', game.cfg_num('AsAsahHarga', 250000)));
    end if;
  exception when others then null;
  end;
  return v;
end $$;

create or replace function game.s6_gm_status(p_pid uuid) returns jsonb
language sql stable as $$ select game.s6_gm_status_lp(p_pid) || jsonb_build_object('lapau', coalesce(game.cfg('AsLapauOpen'), '0')) $$;

create or replace function public.api_s6(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid(); v_act text := lower(coalesce(game.arg(a, 0), ''));
begin
  if v_act = 'gm_lapau' then
    if v_pid is null or not game.is_gm(v_pid) then raise exception 'Khusus GM.'; end if;
    perform game.cfg_set('AsLapauOpen', case when game.arg(a, 1) = '1' then '1' else '0' end);
    return jsonb_build_object('ok', true, 'gm', game.s6_gm_status(v_pid));
  end if;
  return game.api_s6_lp(a);
end $$;
select game.expose('api_s6');

revoke all on function game.s5_view_lp(uuid), game.s6_gm_status_lp(uuid), game.api_s6_lp(jsonb), game.s5_view(uuid), game.s6_gm_status(uuid) from public, anon, authenticated;
