-- =====================================================================
-- 0129 · Set "Syahbandar Emas" (Kedai Rantau Batch 3). 5 rupa Langka untuk saudagar golongan Pinisi ke atas
--   (kunci req `gol` = 2, dibaca game.golongan; kd_req_ok_kf dari 0126). Dibayar keping rantau. Kesaktian "Tamu Agung". Idempoten.
-- =====================================================================
insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort) values
  ('lambung_mahoni_emas', 'rupa', 'lambung', 'syahbandar_emas', 'Mahoni Garis Emas', 'langka', 1400, null,
   'Mahoni berpelitur dengan garis emas dan jendela bulat berbingkai kuningan.', null, '{"gol":2,"hint":"Untuk saudagar golongan Pinisi ke atas."}', false, true, 440),
  ('layar_brokat', 'rupa', 'layar', 'syahbandar_emas', 'Brokat Saudagar', 'langka', 1600, null,
   'Layar brokat damask berenda emas, dengan monogram abstrak dan pita anggur.', null, '{"gol":2,"hint":"Untuk saudagar golongan Pinisi ke atas."}', false, true, 441),
  ('haluan_kuda_laut', 'rupa', 'haluan', 'syahbandar_emas', 'Kuda Laut Emas', 'langka', 1400, null,
   'Kuda laut emas melingkar di haluan; siripnya bergetar, gelembung naik sesekali.', null, '{"gol":2,"hint":"Untuk saudagar golongan Pinisi ke atas."}', false, true, 442),
  ('panji_lambang_keluarga', 'rupa', 'panji', 'syahbandar_emas', 'Panji Lambang Keluarga', 'langka', 1200, null,
   'Panji perisai empat dengan jangkar dan dua kunci silang, berumbai emas.', null, '{"gol":2,"hint":"Untuk saudagar golongan Pinisi ke atas."}', false, true, 443),
  ('datang_karpet_merah', 'rupa', 'kedatangan', 'syahbandar_emas', 'Karpet Merah', 'langka', 1400, null,
   'Saat merapat: karpet merah menggelinding ke dermaga, kelopak mawar berguguran.', null, '{"gol":2,"hint":"Untuk saudagar golongan Pinisi ke atas."}', false, true, 444)
on conflict (id) do update set
  rak = excluded.rak, slot = excluded.slot, set_id = excluded.set_id, name = excluded.name, rarity = excluded.rarity,
  price = excluded.price, info = excluded.info, tokoh = excluded.tokoh, req = excluded.req, exclusive = excluded.exclusive,
  active = excluded.active, sort = excluded.sort;

do $$
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and p.proname = 'kd_set_name_sy') then
    alter function game.kd_set_name(text) rename to kd_set_name_sy;
    alter function game.kd_set_info(text) rename to kd_set_info_sy;
  end if;
end $$;
create or replace function game.kd_set_name(p_set text) returns text
language sql immutable as $$
  select case p_set when 'syahbandar_emas' then 'Set Syahbandar Emas' else game.kd_set_name_sy(p_set) end
$$;
create or replace function game.kd_set_info(p_set text) returns text
language sql immutable as $$
  select case p_set when 'syahbandar_emas' then 'Kapal saudagar agung: mahoni berpelitur, brokat, dan emas.' else game.kd_set_info_sy(p_set) end
$$;
revoke all on function game.kd_set_name_sy(text) from public, anon, authenticated;
revoke all on function game.kd_set_info_sy(text) from public, anon, authenticated;
