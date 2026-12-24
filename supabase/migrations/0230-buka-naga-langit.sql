-- =====================================================================
-- 0230 · Kedai Rantau: 6 penghuni Naga Langit dibuka untuk semua pemain (permintaan pemilik, 24 Des).
--   Gerbang hanya disetel saat migrasi ini pertama kali jalan (penanda RupaNagaLangitDibuka),
--   jadi ubahan GM sesudahnya tidak tertimpa. Idempoten.
-- =====================================================================
do $$
begin
  insert into game.config(key, value) values ('RupaNagaLangitDibuka', '1') on conflict (key) do nothing;
  if found then update game.config set value = '1' where key = 'RupaNagaLangitOpen'; end if;
end $$;
