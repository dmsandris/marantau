-- =====================================================================
-- 0286 · Set Sang Dalang: sepuluh rupa khusus Game Master, penanda bahwa GM hadir di pelabuhan.
--   * Tidak dijual. Diberikan otomatis ke akun GM (GmUsernames) setiap deploy. Rupa yang sedang terpasang tidak disentuh.
--   * Pemain biasa tidak pernah melihatnya di Kedai. Bila sebuah akun berhenti jadi GM, rupanya langsung hilang dari kapalnya.
--   Idempoten.
-- =====================================================================
insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort)
select v.id, 'rupa', v.slot, 'sang_dalang', v.name, 'legenda', 0, null, v.info, null, '{"uji":"RupaGm","gm":true,"hint":"Khusus Game Master."}'::jsonb, true, true, v.sort
from (values
    ('gm_layar_kelir', 'layar', 'Layar Kelir Semesta', 'Kain kelir yang diterangi blencong. Bayangan wayang lewat perlahan di atasnya.', 590),
    ('gm_lambung_prada', 'lambung', 'Lambung Prada Agung', 'Lak hitam berukir prada emas, dengan lampu blencong menyala di buritan.', 591),
    ('gm_haluan_makara', 'haluan', 'Haluan Makara Agung', 'Makara emas penjaga gerbang, mengangkat bola cahaya di ujung belalainya.', 592),
    ('gm_panji_agung', 'panji', 'Panji Agung GM', 'Panji merah panjang bertumpal emas dengan medali GM di tengahnya.', 593),
    ('gm_aura_dunia', 'aura', 'Aura Dunia di Ujung Benang', 'Kapal, pulau, dan hewan laut Marantau mengitari kapal sebagai wayang emas yang digantung benang cahaya.', 594),
    ('gm_lambang_mahkota', 'lambang', 'Lambang Mahkota GM', 'Medali GM bermahkota lidah api. Tanda yang dikenali seluruh pelabuhan.', 595),
    ('gm_jejak_prada', 'jejak', 'Jejak Prada', 'Jalan cahaya emas bertabur kertas prada di belakang kapal.', 596),
    ('gm_meriam_blencong', 'meriam', 'Meriam Blencong', 'Moncong matahari emas yang menyemburkan lidah api bergiliran.', 597),
    ('gm_datang_dalang', 'kedatangan', 'Sang Dalang Membuka Kelir', 'Gunungan turun dari langit dan tertancap di laut, gerbangnya terbelah, lalu tangan dalang menurunkan kapalmu.', 598),
    ('gm_penghuni_abdi', 'penghuni', 'Abdi Dalang', 'Wayang golek kecil yang selalu mengibaskan gunungan di geladak.', 599)
  ) as v(id, slot, name, info, sort)
on conflict (id) do update set
  rak = excluded.rak, slot = excluded.slot, set_id = excluded.set_id, name = excluded.name, rarity = excluded.rarity,
  price = excluded.price, info = excluded.info, tokoh = excluded.tokoh, req = excluded.req, exclusive = excluded.exclusive,
  active = excluded.active, sort = excluded.sort;

-- Menyambung rantai fungsi yang ada (pola 0283/0285): nama set, syarat barang, dan rupa yang dilihat kapten lain.
do $$
begin
  if position('sang_dalang' in (select prosrc from pg_proc where oid = 'game.kd_set_name(text)'::regprocedure)) = 0 then
    drop function if exists game.kd_set_name_sd(text); alter function game.kd_set_name(text) rename to kd_set_name_sd;
  end if;
  if position('sang_dalang' in (select prosrc from pg_proc where oid = 'game.kd_set_info(text)'::regprocedure)) = 0 then
    drop function if exists game.kd_set_info_sd(text); alter function game.kd_set_info(text) rename to kd_set_info_sd;
  end if;
  if position('kd_req_ok_sd' in (select prosrc from pg_proc where oid = 'game.kd_req_ok(uuid,text)'::regprocedure)) = 0 then
    drop function if exists game.kd_req_ok_sd(uuid, text); alter function game.kd_req_ok(uuid, text) rename to kd_req_ok_sd;
  end if;
  if position('kd_visual_sd' in (select prosrc from pg_proc where oid = 'game.kd_visual(uuid)'::regprocedure)) = 0 then
    drop function if exists game.kd_visual_sd(uuid); alter function game.kd_visual(uuid) rename to kd_visual_sd;
  end if;
end $$;
create or replace function game.kd_set_name(p_set text) returns text
language sql immutable as $$ select case p_set when 'sang_dalang' then 'Set Sang Dalang' else game.kd_set_name_sd(p_set) end $$;
create or replace function game.kd_set_info(p_set text) returns text
language sql immutable as $$ select case p_set when 'sang_dalang' then 'Kelir Dibuka: gunungan raksasa berwajah Kala tertancap di belakang kapal, diputari cakra kompas dan dijaga dua naga. Tanda bahwa GM hadir.' else game.kd_set_info_sd(p_set) end $$;

create or replace function game.kd_req_ok(p_pid uuid, p_id text) returns boolean
language plpgsql stable as $$
begin
  if exists (select 1 from game.kd_items i where i.id = p_id and coalesce(i.req ? 'gm', false)) then return game.is_gm(p_pid); end if;
  return game.kd_req_ok_sd(p_pid, p_id);
end $$;

-- Rupa GM hanya tampil di kapal GM, apa pun isi loadout-nya.
create or replace function game.kd_visual(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare v jsonb := game.kd_visual_sd(p_pid);
begin
  if v is null or position('"gm_' in v::text) = 0 or game.is_gm(p_pid) then return v; end if;
  return (select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) from jsonb_each(v) e where not (jsonb_typeof(e.value) = 'string' and e.value #>> '{}' like 'gm\_%'))
    || case when v ? 'sakti' then jsonb_build_object('sakti', (v -> 'sakti') - 'sang_dalang') else '{}'::jsonb end;
end $$;

revoke all on function game.kd_set_name(text) from public, anon, authenticated;
revoke all on function game.kd_set_info(text) from public, anon, authenticated;
revoke all on function game.kd_req_ok(uuid, text) from public, anon, authenticated;
revoke all on function game.kd_visual(uuid) from public, anon, authenticated;
revoke all on function game.kd_set_name_sd(text) from public, anon, authenticated;
revoke all on function game.kd_set_info_sd(text) from public, anon, authenticated;
revoke all on function game.kd_req_ok_sd(uuid, text) from public, anon, authenticated;
revoke all on function game.kd_visual_sd(uuid) from public, anon, authenticated;

-- Akun GM langsung memilikinya (tidak memasang apa pun).
insert into game.kd_owned(player_id, item_id, qty, source)
select p.player_id, i.id, 1, 'gm' from game.players p cross join game.kd_items i
 where i.set_id = 'sang_dalang' and lower(coalesce(p.username, '')) = any (string_to_array(lower(replace(coalesce(game.cfg('GmUsernames'), ''), ' ', '')), ',')) and coalesce(p.username, '') <> ''
on conflict (player_id, item_id) do nothing;
