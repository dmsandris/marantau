-- 0248 · Surat penutup Rekap: server berhenti 15 Januari 2027 (keputusan pemilik, 26 Des).
-- 0243 sempat menulis 31 Januari. Dibetulkan sekali saja (penanda RekapTutup15Jan), jadi ubahan GM sesudahnya tidak tertimpa.
do $$
begin
  insert into game.config(key, value) values ('RekapTutup15Jan', '1') on conflict (key) do nothing;
  if found then
    update game.config set value = '15 Januari 2027' where key = 'RekapTanggalTutup' and value = '31 Januari 2027';
  end if;
end $$;
