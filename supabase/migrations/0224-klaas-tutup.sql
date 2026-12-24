-- =====================================================================
-- 0224 · Event Natal Mr. Klaas ditutup pada jam tertentu (bukan hanya tanggal).
--   KlaasTutup (WIB) = 2026-12-25 23:00. Sesudahnya: fase 'selesai', tanpa gosip (penutup 26-28 Des ikut hilang),
--   key 'klaas' hilang dari state (tombol lapau & kartu Rumah Mahjong ikut hilang), aksi ditolak.
--   Hadiah dan data pemain tidak disentuh. Kosongkan KlaasTutup untuk kembali ke jadwal per tanggal.
--   Aman diulang.
-- =====================================================================
insert into game.config(key, value) values ('KlaasTutup', '2026-12-25T23:00:00+07:00')
on conflict (key) do nothing;

create or replace function game.klaas_tutup() returns timestamptz
language plpgsql stable as $$
begin return nullif(btrim(game.cfg('KlaasTutup')), '')::timestamptz;
exception when others then return '2026-12-25T23:00:00+07:00'::timestamptz;
end $$;

create or replace function game.klaas_sudah_tutup() returns boolean
language sql stable as $$ select coalesce(now() >= game.klaas_tutup(), false) $$;

create or replace function game.klaas_fase() returns text
language plpgsql stable as $$
declare d date := game.klaas_hari();
begin
  if coalesce(game.cfg('KlaasOn'), '1') <> '1' then return 'off'; end if;
  if game.klaas_sudah_tutup() then return 'selesai'; end if;
  if d < game.klaas_tgl('KlaasMulai', '2026-12-05') then return 'off'; end if;
  if d < game.klaas_tgl('KlaasQuest', '2026-12-10') then return 'rumor'; end if;
  if d <= game.klaas_tgl('KlaasAkhir', '2026-12-25') then return 'aktif'; end if;
  return 'selesai';
end $$;

create or replace function game.klaas_gosip() returns int
language plpgsql stable as $$
declare d date := game.klaas_hari(); f text := game.klaas_fase(); m date := game.klaas_tgl('KlaasMulai', '2026-12-05'); z date := game.klaas_tgl('KlaasAkhir', '2026-12-25');
begin
  if game.klaas_sudah_tutup() then return null; end if;
  if f = 'rumor' then return case when d < m + 2 then 1 else 2 end; end if;
  if f = 'aktif' then return case when d < z then 3 else 4 end; end if;
  if f = 'selesai' and d <= z + 3 then return 4; end if;
  return null;
end $$;

-- sama seperti 0137, ditambah 'tutup' (ms) supaya layar yang masih terbuka ikut bersih tepat waktu
create or replace function game.klaas_view(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare f text := game.klaas_fase(); gs int := game.klaas_gosip(); d jsonb; b boolean; v jsonb;
begin
  if gs is null and f <> 'aktif' then return null; end if;
  v := jsonb_build_object('fase', f, 'gosip', gs, 'tutup', (extract(epoch from game.klaas_tutup()) * 1000)::bigint);
  b := game.klaas_boleh(p_pid);
  if not b then return v || jsonb_build_object('boleh', false); end if;
  d := game.klaas_data(p_pid);
  return v || jsonb_build_object('boleh', true, 'temu', coalesce((d ->> 'temu')::boolean, false),
    'punya', coalesce(d -> 'punya', '[]'::jsonb), 'serah', coalesce(d -> 'serah', '[]'::jsonb),
    'n', jsonb_array_length(coalesce(d -> 'serah', '[]'::jsonb)), 'akhir', game.klaas_hari() >= game.klaas_tgl('KlaasAkhir', '2026-12-25') - 2);
exception when others then return null;
end $$;
