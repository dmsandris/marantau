-- =====================================================================
-- 0276 · Saga 7: daftar belanja Quest 5 diperbesar, dan bangunan Quest 15 dibetulkan (permintaan pemilik, 30 Des 2026)
--   Quest 5: 40 Besi, 30 Sutra, 50 Oli Hitam, 30 Kayu Cendana, 10 Emas, 200 Beras. Setoran yang sudah masuk tetap dihitung.
--   Quest 15: gudang dibuka dengan kunci 'cargo', bukan 'warehouse'; karena itu G-05 tidak pernah menyapa.
--   Yang diganti hanya dua nilai itu di game.s7_steps() (isi lengkapnya di 0273). Kapten yang sudah lewat tidak terpengaruh. Idempoten.
-- =====================================================================
do $$
declare f text := pg_get_functiondef('game.s7_steps()'::regprocedure);
begin
  f := replace(f, '"kirim":{"besi":40,"silk":30,"oli_hitam":20,"kayu_cendana":10,"emas":5,"beras":20}', '"kirim":{"besi":40,"silk":30,"oli_hitam":50,"kayu_cendana":30,"emas":10,"beras":200}');
  f := replace(f, '"at":"warehouse"', '"at":"cargo"');
  execute f;
  if game.s7_steps() -> 4 -> 'kirim' is distinct from '{"besi":40,"silk":30,"oli_hitam":50,"kayu_cendana":30,"emas":10,"beras":200}'::jsonb or game.s7_steps() -> 14 ->> 'at' is distinct from 'cargo' then
    raise exception '0276: isi game.s7_steps() tidak seperti yang diharapkan';
  end if;
end $$;
revoke all on function game.s7_steps() from public, anon, authenticated;
