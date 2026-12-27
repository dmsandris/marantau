-- =====================================================================
-- 0255 · Asgard tanpa unsur Mare (audit 27 Des 2026). Hanya untuk kapten yang sedang di seberang; Mare tidak berubah.
--   1. Upgrade kapal hanya di tiga Dwarfsmith (s5_dwarf). Sebelumnya server menerimanya di pulau Dotty, bahkan di laut
--      terbuka, padahal Dotty Kelana hanya melayani Tambal Darurat (KONSEP Asgard Hidup, aturan D).
--   2. Catatan log saat dicegat monster tidak lagi menyebut "kapal bajak laut" (di Asgard tidak ada bajak laut).
--   Pembungkus (akhiran _am): api_shipUpgrade. Aman diulang: 0003 membuat ulang kedua fungsi asli di tiap deploy.
-- =====================================================================
do $$
declare v_def text; v_lama text := $q$perform game.log(p_pid, 'Layar terlihat di cakrawala - kapal bajak laut mendekat!');$q$;
begin
  drop function if exists game.api_shipupgrade_am(jsonb);
  alter function public.api_shipUpgrade(jsonb) rename to api_shipupgrade_am;
  alter function public.api_shipupgrade_am(jsonb) set schema game;

  -- badan aslinya (0003) kini bernama resolve_arrival_if_due_tdl (0103)
  v_def := pg_get_functiondef('game.resolve_arrival_if_due_tdl(uuid)'::regprocedure);
  if position(v_lama in v_def) = 0 then raise exception '0255: baris log cegatan di resolve_arrival_if_due_tdl berubah'; end if;
  execute replace(v_def, v_lama,
    $q$perform game.log(p_pid, case when enc ? 's5' then coalesce(enc ->> 'enemyName', 'Sesuatu') || ' menghadang di depan haluan!'
                                    else 'Layar terlihat di cakrawala - kapal bajak laut mendekat!' end);$q$);
end $$;
revoke all on function game.api_shipupgrade_am(jsonb) from public, anon, authenticated;

create or replace function public.api_shipUpgrade(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_pid uuid := game.uid();
begin
  if v_pid is not null and game.s5_di_seberang(v_pid) and not game.s5_dwarf(game.current_city(v_pid)) then
    raise exception 'Tak ada Dwarfsmith di sini, Kapten. Upgrade hanya di tempat para Mpu.';
  end if;
  return game.api_shipupgrade_am(a);
end $$;
select game.expose('api_shipupgrade');
