// 0135 · Panel GM Kelangkaan premium: peredaran komoditas premium terpilih dihentikan & dilanjutkan.
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const mk = async (name, arch) => { const u = await H.user(name); await u.call('api_createCharacter', ['Kapten ' + name, arch || 'explorer']); return u; };
  const go = (p, c) => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null where player_id = $1`, [p, c]);
  const gm = await mk('abuy');
  await H.sql(`select game.cfg_set('GmUsernames', 'abuy')`);
  const u = await mk('dagang'), s = await mk('selundup', 'smuggler');
  await H.sql(`update game.players set gold = 5000000 where player_id in ($1, $2)`, [u.id, s.id]);
  const item = async (P, city, id) => (await P.call('api_getMarket', [city])).items.find(i => i.commodityId === id);

  // hanya GM, hanya premium
  await H.expectError(() => u.call('api_gmLangka', ['status']), /khusus GM/);
  let r = await gm.call('api_gmLangka', ['status']);
  assert(r.henti.length === 0 && r.items.length >= 10 && r.items.every(x => x.henti === false), 'status awal: tidak ada yang dihentikan');
  assert(r.items.find(x => x.id === 'emas').produsen.length >= 1, 'produsen emas tercantum');
  await H.expectError(() => gm.call('api_gmLangka', ['set', ['emas', 'garam']]), /Bukan barang premium: garam/);
  assert((await u.call('api_getGameState', [])).langka === undefined, 'tanpa key langka');

  // sebelum: emas bisa dibeli di Bjorneo
  await go(u.id, 'bjorneo');
  const e0 = await item(u, 'bjorneo', 'emas');
  assert(e0.role === 'produce' && e0.stock > 0, 'emas tersedia di Bjorneo: ' + e0.stock);
  const harga0 = e0.buyPrice;

  // hentikan emas + mutiara
  r = await gm.call('api_gmLangka', ['set', ['emas', 'mutiara'], 'event uji']);
  assert(r.henti.length === 2 && r.henti.includes('emas'), 'dua dihentikan');
  assert(JSON.stringify((await u.call('api_getGameState', [])).langka.sort()) === '["emas","mutiara"]', 'key langka di state');
  const e1 = await item(u, 'bjorneo', 'emas');
  assert(e1.stock === 0 && e1.buyPrice > harga0, 'stok produsen 0, harga naik: ' + e1.buyPrice + ' > ' + harga0);
  await H.expectError(() => u.call('api_buy', ['bjorneo', 'emas', 1]), /tinggal|habis|stok|Stok/i);
  const lada = await item(u, 'bjorneo', 'lada');
  assert(lada.stock > 0, 'barang lain tidak terpengaruh');

  // tetap habis walau siklus pasar berganti (tidak dipasok ulang)
  await H.shiftTime(3 * 60 * 60000);
  assert((await item(u, 'bjorneo', 'emas')).stock === 0, 'tidak dipasok ulang');

  // jalan pintas ditutup: Hak Lot & Kenalan Lama
  await H.sql(`update game.players set reputation = '{"bjorneo": 100}'::jsonb where player_id = $1`, [u.id]);
  const goods = (await u.call('api_getGameState', [])).honor;
  void goods;
  await H.expectError(() => u.call('api_kehormatan', ['lot', 'bjorneo', 'emas', 1]), /Pasokan barang itu sedang terhenti/);
  await go(s.id, 'bjorneo');
  await H.expectError(() => s.call('api_surat', ['kenalan', 'emas']), /kapal pemasoknya/);

  // menjual tetap boleh: pemain yang menyimpan emas bisa menjualnya
  await H.sql(`select game.adjust_inventory($1, 'emas', 2)`, [u.id]);
  await go(u.id, 'skitraw');
  const jual = await u.call('api_sell', ['skitraw', 'emas', 2]);
  assert(jual && (jual.ok !== false), 'jual emas di kota lain tetap bisa');

  // dilanjutkan: pasokan kembali bertahap per siklus
  await gm.call('api_gmLangka', ['set', ['mutiara']]);
  await go(u.id, 'bjorneo');
  await H.shiftTime(70 * 60000);
  const e2 = await item(u, 'bjorneo', 'emas');
  const cap = Number((await one(`select game.mkt_eq('produce', 'premium', ref, id, '{}'::jsonb) v from game.commodities where id = 'emas'`)).v);
  assert(e2.stock > 0 && e2.stock <= Math.ceil(cap), 'pasokan kembali (tidak melebihi batas stok): ' + e2.stock + ' / ' + cap);
  assert((await item(u, 'bjorneo', 'mutiara')) === undefined || (await item(u, 'bjorneo', 'mutiara')).role !== 'produce' || (await item(u, 'bjorneo', 'mutiara')).stock === 0, 'mutiara masih dihentikan');
  r = await gm.call('api_gmLangka', ['set', []]);
  assert(r.henti.length === 0, 'semua dilanjutkan');
  assert((await u.call('api_getGameState', [])).langka === undefined, 'key langka hilang');

  console.log('PREMIUM LANGKA TESTS PASSED');
  process.exit(0);
})().catch(e => { console.error('ERROR:', e); process.exit(1); });
