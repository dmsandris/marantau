// Seri Tribun (migrasi 0120): 5 layar Langka 1.500 keping, tanpa syarat, bisa dibeli dan dipasang.
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const A = await H.user('tb_alfa'); await A.call('api_createCharacter', ['Kapten Tribun', 'merchant']);
  await H.sql(`update game.config set value = '0' where key = 'EtalaseJumlah'`);
  await H.sql(`update game.config set value = 'tb_alfa' where key = 'FiturPenguji'`);
  const ids = ['layar_tribun_persib', 'layar_tribun_persija', 'layar_tribun_celtics', 'layar_tribun_bulls', 'layar_tribun_lakers'];
  const items = await H.sql(`select * from game.kd_items where id = any($1) order by sort`, [ids]);
  ok(items.length === 5, '5 layar Tribun ada: ' + items.length);
  ok(items.every(i => i.rak === 'rupa' && i.slot === 'layar' && i.rarity === 'langka' && i.price === 1500 && !i.exclusive && i.active && i.req === null), 'Layar Langka 1.500, dijual, tanpa syarat');
  await H.sql(`update game.players set keping = 5000 where player_id = $1`, [A.id]);
  const kd = (await A.call('api_kedai', ['daftar'])).kedai;
  ok(ids.every(id => kd.items.some(i => i.id === id && !i.locked)), 'tampil di Kedai dan tidak terkunci');
  const beli = await A.call('api_kedai', ['beli', 'layar_tribun_bulls']);
  ok(beli, 'beli berhasil');
  const k = Number((await one('select keping from game.players where player_id = $1', [A.id])).keping);
  ok(k === 3500, 'keping berkurang 1.500: ' + k);
  await A.call('api_kedai', ['pasang', 'layar_tribun_bulls']);
  const vis = (await A.call('api_getGameState', [])).shipVisual;
  ok(vis && vis.kd && vis.kd.layar === 'layar_tribun_bulls', 'layar terpasang terlihat di ship_visual');
  await H.expectError(() => A.call('api_kedai', ['beli', 'layar_tribun_bulls']), /sudah|miliki/i);
  console.log('0120-tribun-layar OK');
})().catch(e => { console.error(e); process.exit(1); });
