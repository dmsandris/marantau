-- =====================================================================
-- 0257 · Asgard dibuka untuk semua kapten tamat Saga 5 (permintaan pemilik, 27 Des 2026):
--   AsLapauOpen (Aula Madu dan Balai Penguasa berpenghuni) dan SkRak3Open (tiga kitab GOD terakhir).
--   Saga 6 (S6aOpen, S6bOpen) TIDAK disentuh: masih diuji GM.
--   Gerbang hanya disetel saat migrasi ini pertama kali jalan (penanda AsgardDibuka), jadi ubahan GM sesudahnya tidak tertimpa.
-- =====================================================================
do $$
begin
  insert into game.config(key, value) values ('AsgardDibuka', '1') on conflict (key) do nothing;
  if found then update game.config set value = '1' where key in ('AsLapauOpen', 'SkRak3Open'); end if;
end $$;
