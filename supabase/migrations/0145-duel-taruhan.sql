-- =====================================================================
-- 0145 Nominal taruhan duel antar kapten.
--   * duel kapal maks 1.000.000, duel dadu maks 100.000 (game.config)
--   * nominal tidak valid / di atas batas DITOLAK (dulu dipotong diam-diam)
--   * akun yang sedang disanksi tidak bisa duel bertaruhan
--   * api_mpProfile membawa 'duelMaks' untuk kolom isian di klien
-- api_mpDuelChallenge & api_mpDuelRespond didefinisikan ulang dari 0026. Aman diulang.
-- =====================================================================

insert into game.config(key, value) values
  ('DuelTaruhanMaks', '1000000'), ('DuelDaduTaruhanMaks', '100000')
on conflict (key) do nothing;

create or replace function game.duel_maks(p_kind text) returns bigint
language sql stable security definer set search_path = game, public as $$
  select greatest(0, floor(case when p_kind = 'dice' then game.cfg_num('DuelDaduTaruhanMaks', 100000)
                                else game.cfg_num('DuelTaruhanMaks', 1000000) end))::bigint
$$;
revoke all on function game.duel_maks(text) from public, anon, authenticated;

create or replace function public.api_mpDuelChallenge(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_id uuid := game.uid(); v_target uuid; v_kind text; v_stake bigint; t game.mp_presence; me_p game.mp_presence;
  v_loc text; v_gold bigint; d game.mp_duels; v_raw text; v_max bigint;
begin
  v_target := game.mp_unpub(game.arg(a, 0));
  v_kind := case when game.arg(a, 2) = 'dice' then 'dice' else 'lambung' end;
  if v_target = v_id then raise exception 'Tidak bisa menantang diri sendiri.'; end if;
  -- 0145: nominal harus bilangan bulat polos; tidak dipotong diam-diam
  v_raw := btrim(coalesce(game.arg(a, 1), ''));
  if v_raw = '' then v_raw := '0'; end if;
  if v_raw !~ '^[0-9]{1,12}$' then raise exception 'Nominal taruhan harus angka bulat tanpa titik atau koma.'; end if;
  v_stake := v_raw::bigint;
  v_max := game.duel_maks(v_kind);
  if v_stake > v_max then
    raise exception 'Taruhan % maksimal % gold.', case when v_kind = 'dice' then 'duel dadu' else 'duel kapal' end, v_max;
  end if;
  perform game.mp_xlock(v_id);
  if v_stake > 0 and (game.sanksi_aktif(v_id)).id is not null then
    raise exception 'Akunmu sedang dibekukan Guardian: duel bertaruhan tidak bisa dilakukan.';
  end if;
  select * into t from game.mp_presence where player_id = v_target;
  if not found or not game.mp_online(t) then raise exception 'Kapten itu sedang tidak online.'; end if;
  me_p := game.mp_presence_sync(v_id);
  if me_p.player_id is null then raise exception 'Muat ulang game dulu sebelum mengobrol.'; end if;
  perform game.mp_duel_refresh(game.mp_slot(v_id));
  if game.mp_slot(v_id) is not null then raise exception 'Kamu masih punya duel yang belum selesai.'; end if;
  perform game.mp_duel_refresh(game.mp_slot(v_target));
  if game.mp_slot(v_target) is not null then raise exception '% sedang berduel dengan kapten lain.', t.n; end if;
  v_loc := game.current_city(v_id);
  if game.in_transit(v_id) then raise exception 'Duel hanya bisa saat kapal merapat.'; end if;
  if t.sea or t.c <> v_loc then raise exception '% tidak berada di pelabuhan yang sama.', t.n; end if;
  select gold into v_gold from game.players where player_id = v_id;
  if coalesce(v_gold, 0) < v_stake then raise exception 'Gold-mu tidak cukup untuk taruhan %.', v_stake; end if;
  if v_stake > 0 and (game.sanksi_aktif(v_target)).id is not null then
    raise exception '% sedang tidak bisa menerima duel bertaruhan.', t.n;
  end if;
  insert into game.mp_duels(id, kind, stake, status, city, created, a_id, b_id, fa, fb)
  values (game.mp_uid('d'), v_kind, v_stake, 'invited', v_loc, game.now_ms(), v_id, v_target,
          game.mp_fighter(v_id), game.mp_fighter(v_target))
  returning * into d;
  perform game.mp_push_inbox(v_target, jsonb_build_object('type', 'duel_invite', 'duelId', d.id, 'kind', v_kind,
    'from', d.fa ->> 'n', 'fromId', d.fa ->> 'pub', 'stake', v_stake, 'fa', d.fa ->> 'a', 'ff', d.fa -> 'f'));
  return game.mp_view(d, v_id);
end $$;
select game.expose('api_mpduelchallenge');

create or replace function public.api_mpDuelRespond(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_id uuid := game.uid(); v_duel text := game.arg(a, 0); v_accept boolean := game.mp_truthy(game.arg_json(a, 1));
  d game.mp_duels; v_slot text; ga bigint; gb bigint; v_w float8;
begin
  perform game.mp_xlock(v_id);
  select * into d from game.mp_duels where id = v_duel for update;
  if not found or d.b_id <> v_id then raise exception 'Tantangan tidak ditemukan atau sudah kedaluwarsa.'; end if;
  if d.status <> 'invited' then return game.mp_view(d, v_id); end if;
  if game.now_ms() - d.created > 60000 then raise exception 'Tantangan sudah kedaluwarsa.'; end if;
  if not v_accept then
    d.status := 'declined';
    perform game.mp_duel_save(d);
    perform game.mp_push_inbox(d.a_id, jsonb_build_object('type', 'duel_declined', 'duelId', d.id, 'from', d.fb ->> 'n'));
    return game.mp_view(d, v_id);
  end if;
  v_slot := game.mp_slot(v_id);
  if v_slot is not null and v_slot <> d.id then
    perform game.mp_duel_refresh(v_slot);
    v_slot := game.mp_slot(v_id);
    if v_slot is not null and v_slot <> d.id then raise exception 'Selesaikan duelmu yang lain dulu.'; end if;
  end if;
  -- 0145: sanksi bisa jatuh di antara tantangan dan jawaban
  if d.stake > 0 then
    if (game.sanksi_aktif(v_id)).id is not null then
      raise exception 'Akunmu sedang dibekukan Guardian: duel bertaruhan tidak bisa dilakukan.';
    end if;
    if (game.sanksi_aktif(d.a_id)).id is not null then
      raise exception '% sedang tidak bisa berduel dengan taruhan.', d.fa ->> 'n';
    end if;
  end if;
  select gold into ga from game.players where player_id = d.a_id;
  select gold into gb from game.players where player_id = v_id;
  if coalesce(gb, 0) < d.stake then raise exception 'Gold-mu tidak cukup untuk taruhan %.', d.stake; end if;
  if coalesce(ga, 0) < d.stake then raise exception '% sudah tidak punya cukup gold untuk taruhan ini.', d.fa ->> 'n'; end if;
  if game.current_city(v_id) <> d.city or game.in_transit(v_id) then raise exception 'Kamu harus berada di pelabuhan yang sama.'; end if;
  -- audit #3: penantang harus masih merapat di pelabuhan yang sama
  if coalesce(game.current_city(d.a_id), '') <> d.city or game.in_transit(d.a_id) then
    raise exception '% sudah meninggalkan pelabuhan.', d.fa ->> 'n';
  end if;
  if d.stake > 0 then
    update game.players set gold = gold - d.stake where player_id = d.a_id and gold >= d.stake;
    if not found then raise exception '% sudah tidak punya cukup gold untuk taruhan ini.', d.fa ->> 'n'; end if;
    update game.players set gold = gold - d.stake where player_id = v_id and gold >= d.stake;
    if not found then raise exception 'Gold-mu tidak cukup untuk taruhan %.', d.stake; end if;
  end if;
  d.status := 'active';
  if d.kind = 'dice' then
    d := game.mp_roll_dice(d);
    d := game.mp_finish(d);
  elsif d.kind = 'lambung' then
    v_w := random() * 2 * pi() - pi();
    d.round := 1; d.phase := 'plan'; d.afk_a := 0; d.afk_b := 0; d.stake_done := false; d.fin := null;
    d.round_ts := game.now_ms() + 4500;   -- salvo kehormatan sebelum giliran pertama
    d.st := jsonb_build_object('w', v_w,
      'a', game.lb_ship0(d.fa, 836, 900, 0.9),
      'b', game.lb_ship0(d.fb, 1364, 600, -2.25));
  else
    d.round := 1; d.round_ts := game.now_ms();
    d.hp_a := (d.fa ->> 'maxHp')::numeric; d.hp_b := (d.fb ->> 'maxHp')::numeric;
    d.ammo_a := (d.fa ->> 'ammoMax')::numeric; d.ammo_b := (d.fb ->> 'ammoMax')::numeric;
    d.afk_a := 0; d.afk_b := 0;
  end if;
  perform game.mp_duel_save(d);
  perform game.mp_push_inbox(d.a_id, jsonb_build_object('type', 'duel_start', 'duelId', d.id, 'from', d.fb ->> 'n', 'kind', d.kind));
  return game.mp_view(d, v_id);
end $$;
select game.expose('api_mpduelrespond');

-- api_mpProfile membawa batas taruhan
do $$ begin
  drop function if exists game.api_mpprofile_dl(jsonb);
  alter function public.api_mpprofile(jsonb) rename to api_mpprofile_dl;
  alter function public.api_mpprofile_dl(jsonb) set schema game;
end $$;
revoke all on function game.api_mpprofile_dl(jsonb) from public, anon, authenticated;

create or replace function public.api_mpProfile(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare r jsonb;
begin
  r := game.api_mpprofile_dl(a);
  return r || jsonb_build_object('duelMaks',
    jsonb_build_object('kapal', game.duel_maks('lambung'), 'dadu', game.duel_maks('dice')));
end $$;
select game.expose('api_mpprofile');
