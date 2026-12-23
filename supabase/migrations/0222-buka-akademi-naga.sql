-- =====================================================================
-- 0222 · Kedai Rantau: Set Akademi Bintang dan Set Naga Hitam dibuka untuk semua pemain (permintaan pemilik, 23 Des).
--   Gerbang hanya disetel saat migrasi ini pertama kali jalan (penanda RupaAkademiNagaDibuka),
--   jadi ubahan GM sesudahnya tidak tertimpa. Idempoten.
-- =====================================================================
do $$
begin
  insert into game.config(key, value) values ('RupaAkademiNagaDibuka', '1') on conflict (key) do nothing;
  if found then update game.config set value = '1' where key in ('RupaAkademiBintangOpen', 'RupaNagaHitamOpen'); end if;
end $$;
