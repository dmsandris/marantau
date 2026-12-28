-- 0261 · Kedai Rantau: penghuni Maung Biru dan Kelinci Pesulap (masing-masing 2.500 keping) dibuka untuk semua pemain
--   (permintaan pemilik, 28 Des 2026). Tiap gerbang hanya disetel sekali (penanda RupaMaungDibuka, RupaKelinciDibuka),
--   jadi ubahan GM sesudahnya tidak tertimpa. Set Drakula dan Set Ninja Bulan tetap tertutup. Idempoten.
do $$
begin
  insert into game.config(key, value) values ('RupaMaungDibuka', '1') on conflict (key) do nothing;
  if found then update game.config set value = '1' where key = 'RupaMaungOpen'; end if;
  insert into game.config(key, value) values ('RupaKelinciDibuka', '1') on conflict (key) do nothing;
  if found then update game.config set value = '1' where key = 'RupaKelinciOpen'; end if;
end $$;
