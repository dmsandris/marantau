-- 0266 · Kedai Rantau: Set Ninja Bulan (13.500), Set Drakula (15.000), dan Bentuk Kapal Rahang Palung (15.000)
--   dibuka untuk semua pemain (permintaan pemilik, 29 Des 2026). Tiap gerbang hanya disetel sekali
--   (penanda RupaNinjaDibuka, RupaDrakulaDibuka, RupaRahangDibuka), jadi ubahan GM sesudahnya tidak tertimpa. Idempoten.
do $$
begin
  insert into game.config(key, value) values ('RupaNinjaDibuka', '1') on conflict (key) do nothing;
  if found then update game.config set value = '1' where key = 'RupaNinjaOpen'; end if;
  insert into game.config(key, value) values ('RupaDrakulaDibuka', '1') on conflict (key) do nothing;
  if found then update game.config set value = '1' where key = 'RupaDrakulaOpen'; end if;
  insert into game.config(key, value) values ('RupaRahangDibuka', '1') on conflict (key) do nothing;
  if found then update game.config set value = '1' where key = 'RupaRahangOpen'; end if;
end $$;
