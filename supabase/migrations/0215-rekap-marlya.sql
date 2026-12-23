-- 0215 · Rekap Pelayaran 2026 · quest "Panggilan Ratu Marlya" (0213) ikut dihitung sebagai sidequest
-- Tambahkan 'marlya' ke RekapSideIds dan naikkan pembagi RekapSideTotal satu (34 -> 35).
-- Keduanya hanya bila 'marlya' belum ada di daftar: aman diulang, tidak menimpa angka yang sudah diubah sesudahnya.

do $$ begin
  update game.config set value = value || ',marlya'
   where key = 'RekapSideIds' and not ('marlya' = any (string_to_array(replace(value, ' ', ''), ',')));
  if found then
    update game.config set value = (value::int + 1)::text where key = 'RekapSideTotal' and value ~ '^\d+$';
  end if;
end $$;
