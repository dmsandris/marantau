-- =====================================================================
-- 0125 · Saga 5 tamat: Set Kedai "Jantung Bjorneo" lengkap lima slot + pembersihan item quest
--   Lima rupa eksklusif (lambung, layar, panji, jejak, kedatangan), satu set -> Kesaktian Set (butir emas) bila dipasang semua.
--   Langkah 70: item quest (item_*) dibersihkan dari data saga; progres, pilihan, dan tamat tetap.
--   Pemain yang sudah tamat sebelum migrasi ini diberi rupa tambahan saat migrasi berjalan.
-- =====================================================================
insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort)
values
  ('lambung_jantung_emas', 'rupa', 'lambung', 'jantung_bjorneo', 'Lambung Urat Emas', 'legenda', 0, null,
   'Kayu hitam berurat emas yang berpendar pelan, seperti jantung batu yang retak dan sembuh. Hanya untuk Pembawa Jantung.', 'Opung Mossam', null, true, true, 397),
  ('datang_jantung_emas', 'rupa', 'kedatangan', 'jantung_bjorneo', 'Denyut Dermaga', 'legenda', 0, null,
   'Saat merapat, satu denyut emas melebar di air dermaga lalu padam. Hanya untuk Pembawa Jantung.', 'Opung Mossam', null, true, true, 401)
on conflict (id) do update set
  rak = excluded.rak, slot = excluded.slot, set_id = excluded.set_id, name = excluded.name, rarity = excluded.rarity, price = excluded.price,
  info = excluded.info, tokoh = excluded.tokoh, exclusive = excluded.exclusive, active = excluded.active, sort = excluded.sort;
update game.kd_items set set_id = 'jantung_bjorneo' where id in ('layar_jantung_emas', 'panji_jantung_emas', 'jejak_jantung_emas');

do $$
begin
  drop function if exists game.kd_set_name_s5(text);
  alter function game.kd_set_name(text) rename to kd_set_name_s5;
  drop function if exists game.kd_set_info_s5(text);
  alter function game.kd_set_info(text) rename to kd_set_info_s5;
  drop function if exists game.s5_tuntas_set(uuid, int, jsonb);
  alter function game.s5_tuntas(uuid, int, jsonb) rename to s5_tuntas_set;
end $$;
revoke all on function game.kd_set_name_s5(text), game.kd_set_info_s5(text), game.s5_tuntas_set(uuid, int, jsonb) from public, anon, authenticated;

create or replace function game.kd_set_name(p_set text) returns text
language sql immutable as $$ select case p_set when 'jantung_bjorneo' then 'Set Jantung Bjorneo' else game.kd_set_name_s5(p_set) end $$;
create or replace function game.kd_set_info(p_set text) returns text
language sql immutable as $$
  select case p_set when 'jantung_bjorneo' then 'Butir-butir emas naik pelan dari kapal, berdenyut seirama jantung gunung yang sedang tidur.' else game.kd_set_info_s5(p_set) end $$;

create or replace function game.s5_tuntas(p_pid uuid, p_n int, p_tambah jsonb) returns jsonb
language plpgsql as $$
declare r jsonb; v_id text;
begin
  r := game.s5_tuntas_set(p_pid, p_n, p_tambah);
  if p_n = 70 then
    foreach v_id in array array['lambung_jantung_emas', 'datang_jantung_emas'] loop
      begin perform game.kd_grant(p_pid, v_id, 1, 's5'); exception when others then null; end;
    end loop;
    -- item quest tidak lagi dibutuhkan
    update game.player_quests set data = coalesce((select jsonb_object_agg(k, v) from jsonb_each(data) e(k, v) where k not like 'item\_%'), '{}'::jsonb)
     where player_id = p_pid and quest_id = 's5';
  end if;
  return r;
end $$;

-- pemain yang sudah tamat sebelum migrasi ini
do $$
declare q record; v_id text;
begin
  for q in select player_id from game.player_quests where quest_id = 's5' and coalesce((data ->> 'tamat')::boolean, false) loop
    foreach v_id in array array['lambung_jantung_emas', 'datang_jantung_emas'] loop
      begin perform game.kd_grant(q.player_id, v_id, 1, 's5'); exception when others then null; end;
    end loop;
  end loop;
end $$;
