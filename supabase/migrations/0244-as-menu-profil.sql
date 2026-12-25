-- 0244 · Asgard: menu Character bisa dibuka. Panelnya butuh api_getArchetypes (cerita dan perk kapten), hanya baca.
-- Items tidak perlu migrasi: api_getItems, api_equipArtifact, dan api_unequipArtifact sudah diizinkan sejak 0105.
-- Jual artefak dan beli peta tetap ditolak di seberang. Aman diulang.
do $$
begin
  drop function if exists game.s5_rpc_izin_mn(text);
  alter function game.s5_rpc_izin(text) rename to s5_rpc_izin_mn;
end $$;
revoke all on function game.s5_rpc_izin_mn(text) from public, anon, authenticated;
create or replace function game.s5_rpc_izin(p_fn text) returns boolean
language sql immutable as $$ select game.s5_rpc_izin_mn(p_fn) or lower(coalesce(p_fn, '')) = 'api_getarchetypes' $$;
