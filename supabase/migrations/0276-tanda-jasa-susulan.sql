-- =====================================================================
-- 0276 · Tanda Jasa susulan: hitungan yang tertinggal dipulihkan dari catatan server.
--   Sebagian hitungan hanya dinaikkan di HP (players.meta.c), jadi bisa tertinggal
--   walau server sudah mencatat kejadiannya (mis. juara Pacu Gugur baru: tidak pernah
--   menaikkan 'pacujuara'). Di sini server memberi "lantai" hitungan; digabung dengan
--   aturan yang sudah ada (ambil yang terbesar), jadi TIDAK ada hitungan atau medali
--   yang berkurang. Medalnya dibuka oleh HP saat game dibuka, lengkap dengan pemberitahuan.
--   Aman diulang (migrasi dijalankan ulang tiap deploy).
-- =====================================================================
create or replace function game.medali_susul(p_pid uuid) returns jsonb
language plpgsql stable security definer set search_path = game, public as $$
declare c jsonb := '{}'::jsonb;
begin
  -- selama kapten ada di masa lalu (Saga 3) Tanda Jasa disembunyikan: jangan diusik
  if game.pasir_era(p_pid) <> 'kini'
     or not exists (select 1 from game.players where player_id = p_pid and archetype <> '') then return c; end if;
  c := jsonb_build_object(
    'pacujuara', (exists (select 1 from game.ps_gugur where player_id = p_pid and status = 'juara')
                  or exists (select 1 from game.gugur_run where player_id = p_pid and status = 'juara'))::int,
    'mhtembus',  (select count(*) from game.trek_runs where player_id = p_pid and kind = 'tembus' and win),
    'dtvet',     coalesce((game.dt_data(p_pid) ->> 'vetWins')::int, 0),
    'legendbook',(select count(*) from game.legend_catch where player_id = p_pid),
    'fish',      (select coalesce(sum(n), 0) from game.mp_fish_book where player_id = p_pid),
    'fishlegend',(select coalesce(sum(b.n), 0) from game.mp_fish_book b
                    join game.mp_fish_types t on t.id = b.fish_id where b.player_id = p_pid and t.rarity >= 6),
    'galaquest', (game.gala_step(p_pid) >= 6)::int);
  return coalesce((select jsonb_object_agg(key, value) from jsonb_each(c) where value <> '0'::jsonb), '{}'::jsonb);
end $$;
revoke all on function game.medali_susul(uuid) from public, anon, authenticated;

-- setiap kali HP menyimpan Tanda Jasa, lantai dari server ikut digabung (mencegah terulang)
create or replace function public.api_saveMeta(a jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = game, public as $$
declare v_me game.players := game.me(true); merged jsonb;
begin
  merged := game.meta_merge(v_me.meta, game.arg_json(a, 0));
  if game.eco_meta_json_len(merged) > 32000 then raise exception 'Data Tanda Jasa terlalu besar.'; end if;
  begin
    merged := game.meta_merge(merged, jsonb_build_object('c', game.medali_susul(v_me.player_id)));
  exception when others then raise warning '[medali_susul] %', sqlerrm;
  end;
  update game.players set meta = merged where player_id = v_me.player_id;
  return merged;
end $$;
select game.expose('api_savemeta');

-- Susulan sekali jalan untuk semua kapten
do $$
declare r record; m jsonb; c jsonb;
begin
  if exists (select 1 from game.config where key = 'MedaliSusul0276') then return; end if;
  for r in select player_id, meta, ship_upgrades from game.players
           where meta is null or jsonb_typeof(meta) = 'object' loop
    m := game.meta_clean(r.meta);
    c := game.medali_susul(r.player_id);
    -- medali "pertama kali" dari masa sebelum hitungan disimpan di server: cukup 1
    if game.pasir_era(r.player_id) = 'kini' then
      if not (m -> 'u' ? 'first_voyage') and exists (select 1 from game.player_log where player_id = r.player_id and message like 'Set sail from %')
        then c := c || '{"voyage":1}'; end if;
      if not (m -> 'u' ? 'first_trade') and exists (select 1 from game.player_log where player_id = r.player_id and (message like 'Bought %' or message like 'Sold %'))
        then c := c || '{"trade":1}'; end if;
      if not (m -> 'u' ? 'repair_1') and exists (select 1 from game.player_log where player_id = r.player_id and message like 'Repaired the ship%')
        then c := c || '{"repair":1}'; end if;
      if not (m -> 'u' ? 'first_battle') and exists (select 1 from game.combat_log where player_id = r.player_id)
        then c := c || '{"battle":1}'; end if;
      if not (m -> 'u' ? 'mission_1') and exists (select 1 from game.player_missions where player_id = r.player_id and status = 'completed')
        then c := c || '{"mission":1}'; end if;
      if not (m -> 'u' ? 'upgrade_1') and (jsonb_path_exists(coalesce(r.ship_upgrades, '{}'::jsonb), '$.* ? (@ > 0)')
           or jsonb_path_exists(coalesce(r.ship_upgrades, '{}'::jsonb), '$.*.level ? (@ > 0)')
           or jsonb_path_exists(coalesce(r.ship_upgrades, '{}'::jsonb), '$.*.tier ? (@ > 0)'))
        then c := c || '{"upgrade":1}'; end if;
    end if;
    -- hanya tulis bila memang ada hitungan yang naik
    if exists (select 1 from jsonb_each_text(c) x where x.value::numeric > coalesce((m -> 'c' ->> x.key)::numeric, 0)) then
      update game.players set meta = game.meta_merge(meta, jsonb_build_object('c', c)) where player_id = r.player_id;
    end if;
  end loop;
  insert into game.config(key, value) values ('MedaliSusul0276', '1') on conflict (key) do nothing;
end $$;
