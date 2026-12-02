-- =====================================================================
-- 0124 · Hadiah permanen Saga Kelima (langkah 70): Set Kedai hitam-emas "Jantung Bjorneo"
--   Rupa eksklusif (tidak dijual): Layar, Panji, Jejak. Diberikan sekali saat saga tamat (idempoten lewat kd_grant).
--   Gelar & tanda jasa dihitung klien dari data.tamat (lihat Mahkota.html, daftar capaian).
-- =====================================================================
insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, price_admin, info, tokoh, req, exclusive, active, sort)
values
  ('layar_jantung_emas', 'rupa', 'layar', null, 'Layar Hitam-Emas "Jantung Bjorneo"', 'legenda', 0, null,
   'Layar hitam berurat emas, berdenyut pelan seperti jantung yang akhirnya pulang. Hanya untuk kapten yang membawa janji itu sampai.', 'Opung Mossam', null, true, true, 398),
  ('panji_jantung_emas', 'rupa', 'panji', null, 'Panji Jantung Bjorneo', 'legenda', 0, null,
   'Panji hitam dengan satu titik emas yang berdenyut. Hanya untuk Pembawa Jantung.', 'Opung Mossam', null, true, true, 399),
  ('jejak_jantung_emas', 'rupa', 'jejak', null, 'Jejak Denyut Emas', 'legenda', 0, null,
   'Riak emas tertinggal di air di belakang buritan, seirama denyut gunung yang sedang tidur.', 'Opung Mossam', null, true, true, 400)
on conflict (id) do update set
  rak = excluded.rak, slot = excluded.slot, name = excluded.name, rarity = excluded.rarity, price = excluded.price,
  info = excluded.info, tokoh = excluded.tokoh, exclusive = excluded.exclusive, active = excluded.active, sort = excluded.sort;

do $$
begin
  drop function if exists game.s5_tuntas_hadiah(uuid, int, jsonb);
  alter function game.s5_tuntas(uuid, int, jsonb) rename to s5_tuntas_hadiah;
end $$;
revoke all on function game.s5_tuntas_hadiah(uuid, int, jsonb) from public, anon, authenticated;

create or replace function game.s5_tuntas(p_pid uuid, p_n int, p_tambah jsonb) returns jsonb
language plpgsql as $$
declare r jsonb; v_id text;
begin
  r := game.s5_tuntas_hadiah(p_pid, p_n, p_tambah);
  if p_n = 70 then
    foreach v_id in array array['layar_jantung_emas', 'panji_jantung_emas', 'jejak_jantung_emas'] loop
      begin perform game.kd_grant(p_pid, v_id, 1, 's5'); exception when others then null; end;
    end loop;
    r := r || jsonb_build_object('rupa', true);
  end if;
  return r;
end $$;
