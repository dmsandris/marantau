-- 0144 Raja Minyak: sinkron tempur lebih ringan & tahan Realtime putus.
-- Aksi baru api_rm ['pos', armada, {x,y,h,v,s}]: simpan posisi kapalmu, kembalikan snap (posisi kapten lain + HP musuh).
-- Tanpa mengunci rm_armada dan tanpa menyentuh damage/kena_ms, jadi pagar DPS 'hit' tidak berubah.
-- Dipakai klien saat siaran Realtime sepi (cadangan 1 dtk), di samping laporan 'hit' tiap 2 dtk.
do $$
begin
  if to_regprocedure('game.rm_act_sinkron(uuid, jsonb)') is null then
    alter function game.rm_act(uuid, jsonb) rename to rm_act_sinkron;
  end if;
end $$;
revoke all on function game.rm_act_sinkron(uuid, jsonb) from public, anon, authenticated;

create or replace function game.rm_act(p_pid uuid, a jsonb) returns jsonb
language plpgsql as $$
declare
  v_id text; ar game.rm_armada; p jsonb; t bigint := game.now_ms();
begin
  if game.arg(a, 0) is distinct from 'pos' then return game.rm_act_sinkron(p_pid, a); end if;
  v_id := coalesce(nullif(game.arg(a, 1), ''), game.rm_armada_aktif(p_pid));
  select * into ar from game.rm_armada where id = v_id;
  if not found or not exists (select 1 from game.rm_anggota where armada = ar.id and player_id = p_pid) then
    raise exception 'Kabut sudah tersibak, Kapten.';
  end if;
  p := coalesce(game.arg_json(a, 2), '{}'::jsonb);
  if ar.status = 'tempur' and jsonb_typeof(p) = 'object' and jsonb_typeof(p -> 'x') = 'number' and jsonb_typeof(p -> 'y') = 'number' then
    update game.rm_anggota set pos = jsonb_build_object('x', p -> 'x', 'y', p -> 'y', 'h', coalesce(p -> 'h', '0'::jsonb), 'v', coalesce(p -> 'v', '0'::jsonb), 's', coalesce(p -> 's', '1'::jsonb)), pos_ms = t
     where armada = ar.id and player_id = p_pid and state = 'in';
  end if;
  return jsonb_build_object('snap', game.rm_snap(ar, p_pid));
end $$;
revoke all on function game.rm_act(uuid, jsonb) from public, anon, authenticated;
