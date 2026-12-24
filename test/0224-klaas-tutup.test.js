// 0224 · Event Natal ditutup pada jam KlaasTutup: gosip, state, dan aksi hilang; sebelum jam itu tetap jalan.
// Semua jadwal dibuat relatif terhadap jam server uji, jadi tidak bergantung pada tanggal nyata.
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const u = await H.user('klaas_tutup'); await u.call('api_createCharacter', ['Kapten Tutup', 'merchant']);
  await H.sql(`select game.cfg_set('KlaasMulai', (game.klaas_hari() - 20)::text), game.cfg_set('KlaasQuest', (game.klaas_hari() - 15)::text), game.cfg_set('KlaasAkhir', game.klaas_hari()::text)`);
  const tutup = geser => H.sql(`select game.cfg_set('KlaasTutup', to_char((now() + $1::interval) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"+00:00"'))`, [geser]);

  await tutup('1 hour');
  let f = await one(`select game.klaas_fase() f, game.klaas_gosip() g`);
  assert(f.f === 'aktif' && f.g === 4, 'sebelum tutup ' + JSON.stringify(f));
  let gs = await u.call('api_getGameState', []);
  assert(gs.klaas && gs.klaas.gosip === 4 && gs.klaas.tutup > 0, 'state membawa jam tutup ' + JSON.stringify(gs.klaas));

  await tutup('-1 minute');
  f = await one(`select game.klaas_fase() f, game.klaas_gosip() g`);
  assert(f.f === 'selesai' && f.g === null, 'sesudah tutup ' + JSON.stringify(f));
  gs = await u.call('api_getGameState', []);
  assert(gs.klaas === undefined, 'tanpa key klaas ' + JSON.stringify(gs.klaas));
  await H.expectError(() => u.call('api_klaas', ['temu']), /Aksi tidak dikenal/);

  // penutup 26-28 Des juga tidak muncul
  await H.sql(`select game.cfg_set('KlaasAkhir', (game.klaas_hari() - 2)::text)`);
  assert((await one(`select game.klaas_gosip() g`)).g === null, 'penutup ikut hilang');
  console.log('0224-klaas-tutup: OK'); process.exit(0);
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
