// 0133 · Buku Miss Nansy "Peti yang Menunggu": serahkan buku -> coco epan -> Paman Ocid (Tata Gudang) ->
// coco menangis (tunggu 2 hari game) -> dokumen -> felyx membuka peti 5.000.000 gold -> rak kopi 7 karung/hari.
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const SOL = require('./duneks-solver');
(async () => {
  const H = await require('./harness').create();
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const mk = async name => { const u = await H.user(name); await u.call('api_createCharacter', ['Kapten ' + name, 'explorer']); return u; };
  const go = (p, c) => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [p, c]);
  const gold = async p => Number((await one(`select gold from game.players where player_id = $1`, [p])).gold);
  const dayLen = Number((await one(`select game.cfg_num('GameDayLengthRealMinutes', 60) v`)).v);

  // level gudang arsip bisa diselesaikan, dan server menerima solusinya
  const L = (await one(`select game.lgn_level() l`)).l;
  const sol = SOL.solve(L, 1);
  assert(sol && sol.first, 'level arsip bisa diselesaikan');
  assert((await one('select game.dn_check_susun($1, $2) e', [L, sol.first])).e === null, 'server menerima solusi solver');

  const u = await mk('nansy_ani'), pid = u.id;
  await H.sql(`select game.item_adjust($1, 'qi_buku_pancing_maudy', 1)`, [pid]);
  assert((await u.call('api_getGameState', [])).nansy === undefined, 'belum mulai: tanpa key nansy');
  await H.expectError(() => u.call('api_legendBook', ['nansy', 'coco']), /Aksi tidak dikenal/);
  await H.expectError(() => u.call('api_legendBook', ['kopi', 'kopi_sumatera_gayo', 1]), /rak kopinya/);

  // 21 halaman
  for (const f of (await H.sql(`select id from game.mp_fish_types where book = 'legenda'`))) await H.sql(`select game.lg_record($1, $2, 1)`, [pid, f.id]);
  await go(pid, 'gading_island');
  const g0 = await gold(pid);
  let r = await u.call('api_legendBook', ['stumpy']);
  assert(r.ok && r.nansy.step === 1 && await gold(pid) === g0, 'serah buku: langkah 1, belum ada gold');
  assert((await u.call('api_getGameState', [])).nansy.step === 1, 'key nansy di state');
  assert((await u.call('api_legendBook', [])).closed === true, 'buku tertutup');

  // coco epan
  await H.expectError(() => u.call('api_legendBook', ['nansy', 'coco']), /Javasche Bank/);
  await go(pid, 'joungjava');
  r = await u.call('api_legendBook', ['nansy', 'coco']);
  assert(r.nansy.step === 2, 'coco minta bukti Ocid');
  await H.expectError(() => u.call('api_legendBook', ['nansy', 'coco']), /sibuk/);

  // Paman Ocid: Tata Gudang
  await H.expectError(() => u.call('api_legendBook', ['nansy', 'level']), /tidak dikenal/);
  await go(pid, 'empeer_depeer');
  const lv = (await u.call('api_legendBook', ['nansy', 'level'])).level;
  assert(lv && lv.theme === 'arsip', 'level arsip dikirim');
  await H.expectError(() => u.call('api_legendBook', ['nansy', 'gudang', {}]), /Belum rapi/);
  r = await u.call('api_legendBook', ['nansy', 'gudang', sol.first]);
  assert(r.nansy.step === 3, 'bukti verifikasi');
  await H.expectError(() => u.call('api_legendBook', ['nansy', 'gudang', sol.first]), /sudah rapi/);

  // coco menangis, tunggu 2 hari game
  await go(pid, 'joungjava');
  r = await u.call('api_legendBook', ['nansy', 'coco']);
  assert(r.nansy.step === 4 && r.nansy.siap === false && r.nansy.hariLagi === 2, 'menunggu 2 hari ' + JSON.stringify(r.nansy));
  await H.expectError(() => u.call('api_legendBook', ['nansy', 'coco']), /belum siap/);
  await H.shiftTime(2 * dayLen * 60000 + 60000);
  assert((await u.call('api_getGameState', [])).nansy.siap === true, 'sudah 2 hari');
  r = await u.call('api_legendBook', ['nansy', 'coco']);
  assert(r.nansy.step === 5, 'dokumen dari coco');

  // felyx membuka peti
  await H.expectError(() => u.call('api_legendBook', ['nansy', 'felyx']), /Kedai Stumpy/);
  await go(pid, 'gading_island');
  const g1 = await gold(pid);
  r = await u.call('api_legendBook', ['nansy', 'felyx']);
  assert(r.gold === 5000000 && await gold(pid) === g1 + 5000000 && r.nansy.step === 6, 'peti 5.000.000 gold');
  await H.expectError(() => u.call('api_legendBook', ['nansy', 'felyx']), /tidak dikenal/);
  assert(r.nansy.kopiSisa === 7 && r.nansy.kopi.length === 3, 'rak kopi terbuka ' + JSON.stringify(r.nansy));

  // kopi Stumpy: harga dasar, maks 7 per hari game
  await H.sql(`update game.players set gold = 100000000 where player_id = $1`, [pid]);
  await H.sql(`update game.ships set cargo_capacity = 500 where player_id = $1`, [pid]).catch(() => {});
  const base = Number((await one(`select base from game.commodities where id = 'kopi_sumatera_gayo'`)).base);
  const gk = await gold(pid);
  r = await u.call('api_legendBook', ['kopi', 'kopi_sumatera_gayo', 4]);
  assert(r.total === base * 4 && await gold(pid) === gk - base * 4 && r.nansy.kopiSisa === 3, 'beli 4 Gayo harga dasar');
  assert(Number((await one(`select qty from game.inventory where player_id = $1 and item_id = 'kopi_sumatera_gayo'`, [pid])).qty) === 4, '4 karung di palka');
  await H.expectError(() => u.call('api_legendBook', ['kopi', 'kopi_flores_bajawa', 4]), /hanya menyisakan 3/);
  await u.call('api_legendBook', ['kopi', 'kopi_flores_bajawa', 3]);
  await H.expectError(() => u.call('api_legendBook', ['kopi', 'kopi_flores_bajawa', 1]), /sudah habis/);
  await H.expectError(() => u.call('api_legendBook', ['kopi', 'garam', 1]), /tidak menjual/);
  await H.shiftTime(dayLen * 60000 + 60000);
  assert((await u.call('api_getGameState', [])).nansy.kopiSisa === 7, 'hari berikutnya: 7 lagi');
  await go(pid, 'joungjava');
  await H.expectError(() => u.call('api_legendBook', ['kopi', 'kopi_sumatera_gayo', 1]), /hanya ada di Kedai Stumpy/);

  console.log('NANSY PETI TESTS PASSED');
  process.exit(0);
})().catch(e => { console.error('ERROR:', e); process.exit(1); });
