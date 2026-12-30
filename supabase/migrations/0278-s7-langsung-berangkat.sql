-- =====================================================================
-- 0278 · Saga 7: sejak kapalnya menjadi airship (Quest 22) sampai berangkat (Quest 26), kapal di Rantai Lama tidak bisa berlayar ke pulau mana pun
--   (permintaan pemilik, 30 Des 2026). Tombol Set Sail di klien membuka kisahnya; di sini pelayarannya sendiri yang ditolak, dari jalur mana pun.
--   Hanya di Rantai Lama, dan hanya selama langkahnya memang tersedia: kapten yang sudah telanjur di pulau lain tetap bisa kembali,
--   dan bila S7bOpen masih tertutup kapten yang selesai di Quest 25 bebas berlayar. Tidak mengubah data. Idempoten.
-- =====================================================================
create or replace function game.s7_tertahan(p_pid uuid) returns boolean
language sql stable as $$
  select coalesce((game.s7_kini(p_pid) ->> 'n')::int between 22 and 26, false)
$$;

create or replace function game.s7_tahan_layar() returns trigger
language plpgsql security definer set search_path = game, public as $$
begin
  if game.s7_tertahan(new.player_id) then raise exception 'Kapalmu sudah setengah terbang, Kapten. Ki Dorus menunggu di dermaga.'; end if;
  return new;
end $$;

drop trigger if exists s7_tahan_layar on game.player_location;
create trigger s7_tahan_layar before update of destination_city_id on game.player_location for each row
  when (old.city_id = 'rantai_lama' and coalesce(old.destination_city_id, '') = '' and coalesce(new.destination_city_id, '') <> '') execute function game.s7_tahan_layar();

revoke all on function game.s7_tertahan(uuid), game.s7_tahan_layar() from public, anon, authenticated;
