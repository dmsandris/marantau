-- =====================================================================
-- 0168 Daftar kota per pemain.
-- Kota tersembunyi hanya ikut terkirim bila pemain memang sudah mengenalnya.
-- Aturan buka/tutup kota (city_open, player_unlocks) TIDAK diubah; hanya isi daftar yang dikirim.
-- Semua respons yang memuat daftar kota memakai dua fungsi di bawah, jadi cukup diubah di sini.
-- =====================================================================

create or replace function game.kota_dikenal(p_pid uuid) returns text[]
language plpgsql stable as $$
declare v text[];
begin
  if p_pid is null then return '{}'; end if;   -- belum login: hanya kota umum
  select coalesce(array_agg(s.x), '{}') into v from (
    select jsonb_array_elements_text(coalesce(game.player_unlocks(p_pid), '[]'::jsonb)) as x
    union
    select unnest(array[city_id, destination_city_id]) from game.player_location where player_id = p_pid
    union
    -- tahap quest yang lokasinya hanya tampak pada waktu tertentu: datanya dikirim lebih dulu,
    -- tampil atau tidaknya tetap ditentukan 'unlocks'
    select 'titik_buta'
     where game.bx_step(p_pid) = 4 or game.ts_step(p_pid) = 7
        or exists (select 1 from game.ks_progress where player_id = p_pid and kisah = 'surat_andry' and step = 4 and done_at is null)
  ) s where s.x is not null;
  return v;
end $$;
revoke all on function game.kota_dikenal(uuid) from public, anon, authenticated;

-- Sama seperti 0113 (tanpa 'Ps*' dan 'S5*'), ditambah saring per pemain
create or replace function game.cities_json() returns jsonb
language plpgsql stable as $$
declare k text[] := game.kota_dikenal(auth.uid());
begin
  return (select coalesce(jsonb_agg(game.city_json(c) order by c.sort, c.city_id), '[]'::jsonb) from game.cities c
           where c.type not like 'Ps%' and c.type not like 'S5%' and (not c.hidden or c.city_id = any(k)));
end $$;

-- Versi ikut berubah bila isi daftar pemain berubah, supaya cache browser diambil ulang
create or replace function game.cities_version() returns text
language plpgsql stable as $$
declare k text[] := game.kota_dikenal(auth.uid());
begin
  return coalesce(game.cfg('CitiesVersion'), '1') || '.' || (
    select substr(md5(coalesce(string_agg(c.city_id, ',' order by c.city_id), '')), 1, 10) from game.cities c
     where c.hidden and c.type not like 'Ps%' and c.type not like 'S5%' and c.city_id = any(k));
end $$;
