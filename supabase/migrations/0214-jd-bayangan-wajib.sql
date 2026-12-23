-- =====================================================================
-- 0214 · Bayangan Panggung: setiap kapten pasti bertemu sekali tiap hari game
--   - Pelayaran pertama pada tiap hari game (game.game_day) dicegat Bayangan, juga di laut yang sepi.
--   - Hanya menggantikan laut kosong, bajak laut acak, atau perwira JD. Cegatan bos/quest tidak disentuh.
--   - Kecuali: sedang di Saga 3 (pg_frozen), rute yang tak dijaga (jd_rute_aman), di luar fase event (termasuk hari tenang).
--   - Sakelar tetap JdBayanganOn. Aman diulang (tes 0099). Harus tetap memanggil voy_roll_encounter_bay (dibaca 0202).
-- =====================================================================

alter table game.jd_bayangan add column if not exists hari_game int;

create or replace function game.jd_bay_muncul(p_pid uuid) returns boolean
language plpgsql volatile as $$
begin
  if game.jd_bay_uji(p_pid) then return true; end if;
  if coalesce(game.cfg('JdBayanganOn'), '0') <> '1' then return false; end if;
  if game.pg_frozen(p_pid) then return false; end if;                       -- sedang di Saga 3
  return not exists (select 1 from game.jd_bayangan where player_id = p_pid and hari_game = game.game_day());
end $$;
revoke all on function game.jd_bay_muncul(uuid) from public, anon, authenticated;

create or replace function game.voy_roll_encounter(p_pid uuid, p_dest text) returns jsonb
language plpgsql volatile as $$
declare v jsonb; b jsonb; asal text;
begin
  v := game.voy_roll_encounter_bay(p_pid, p_dest);
  begin
    if game.jd_fase() in ('cegat1', 'cegat2', 'serbu', 'gelanggang')
       and (v is null or jsonb_typeof(v) <> 'object' or v ->> 'jd' = 'true' or v ->> 'randomPirate' = 'true') then
      select city_id into asal from game.player_location where player_id = p_pid;
      if asal is distinct from p_dest and not game.jd_rute_aman(p_pid, asal, p_dest) and game.jd_bay_muncul(p_pid) then
        b := game.jd_bay_enc(p_pid);
        if b is not null then
          insert into game.jd_bayangan as t (player_id, temu, hari, hari_game) values (p_pid, 1, game.jd_hari(), game.game_day())
          on conflict (player_id) do update set temu = t.temu + 1, hari = excluded.hari, hari_game = excluded.hari_game;
          return b;
        end if;
      end if;
    end if;
  exception when others then
    raise warning '[jd bayangan] gagal: %', sqlerrm;
  end;
  return v;
end $$;
