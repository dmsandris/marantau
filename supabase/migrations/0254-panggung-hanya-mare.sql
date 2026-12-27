-- =====================================================================
-- 0254 · Panggung Agung hanya ada di Mare Nusantara masa kini.
--   0163 menempelkan jd_colosseum ke daftar kota semua pemain SESUDAH saringan dunia (0113) dan era (0054),
--   jadi titiknya bocor ke peta Asgard dan peta 40 Tahun Lalu, dan server menerima pelayaran ke sana.
--   Di sini kedua fungsi 0163 ditulis ulang dengan pagar dunia + era. Aturan di Mare tidak berubah.
--   Aman diulang: isi fungsi tetap memanggil city_open_jd / player_unlocks_jd (dibaca penjaga rename di 0163).
-- =====================================================================
create or replace function game.jd_di_mare(p_pid uuid) returns boolean
language sql stable as $$
  select not game.s5_di_seberang(p_pid) and coalesce(game.pasir_era(p_pid), 'kini') = 'kini'
$$;
revoke all on function game.jd_di_mare(uuid) from public, anon, authenticated;

create or replace function game.city_open(p_pid uuid, p_city text) returns boolean
language plpgsql stable as $$
begin
  if p_city = 'jd_colosseum' then return game.jd_col_terbuka() and game.jd_di_mare(p_pid); end if;
  return game.city_open_jd(p_pid, p_city);
end $$;

create or replace function game.player_unlocks(p_pid uuid) returns jsonb
language plpgsql stable as $$
declare u jsonb := game.player_unlocks_jd(p_pid);
begin
  begin
    if game.jd_col_terbuka() and game.jd_di_mare(p_pid) and not (coalesce(u, '[]'::jsonb) ? 'jd_colosseum') then
      u := coalesce(u, '[]'::jsonb) || '["jd_colosseum"]'::jsonb;
    end if;
  exception when others then null;
  end;
  return u;
end $$;
