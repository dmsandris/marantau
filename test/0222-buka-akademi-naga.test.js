// 0222: Set Akademi Bintang dan Naga Hitam terbuka untuk semua pemain; ubahan GM sesudahnya bertahan.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0222-buka-akademi-naga.sql'), 'utf8');
  const cfg = async () => (await H.sql(`select value from game.config where key in ('RupaAkademiBintangOpen', 'RupaNagaHitamOpen') order by key`)).map(r => r.value).join();
  ok(await cfg() === '1,1', 'bawaan terbuka');
  await H.sql(`update game.config set value = '1' where key = 'KedaiOpen'`);
  const P = await H.user('t_p'); await P.call('api_createCharacter', ['Kapten P', 'merchant']);
  await H.sql(`update game.players set keping = 5000 where player_id = $1`, [P.id]);
  const items = (await P.call('api_kedai', ['daftar'])).kedai.items;
  for (const set of ['akademi_bintang', 'naga_hitam']) {
    const x = items.filter(i => i.set === set);
    ok(x.length === 10, 'pemain biasa melihat 10 barang ' + set);
    await P.call('api_kedai', ['beli', x[0].id]);
  }
  await H.sql(`update game.config set value = '0' where key in ('RupaAkademiBintangOpen', 'RupaNagaHitamOpen')`);
  await H.db.exec(sql);
  ok(await cfg() === '0,0', 'ubahan GM bertahan saat migrasi diulang');
  console.log('0222-buka-akademi-naga: OK'); process.exit(0);
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
