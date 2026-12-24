// 0223: Bentuk Kapal Pari Besi — 12.000 keping, terbuka untuk semua pemain, bisa dibeli dan dipakai; GM bisa menutup.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  await H.sql(`update game.config set value = '1' where key = 'KedaiOpen'`);
  const P = await H.user('t_p'); await P.call('api_createCharacter', ['Kapten P', 'merchant']);
  await H.sql(`update game.players set keping = 13000 where player_id = $1`, [P.id]);
  const lihat = async () => (await P.call('api_kedai', ['daftar'])).kedai.items.find(i => i.id === 'bentuk_pari');
  const x = await lihat();
  ok(x && x.slot === 'bentuk' && x.name === 'Pari Besi' && Number(x.price) === 12000, 'pemain biasa melihat Pari Besi 12.000: ' + JSON.stringify(x));
  await P.call('api_kedai', ['beli', 'bentuk_pari']);
  await P.call('api_kedai', ['pasang', 'bentuk_pari']);
  const sisa = (await H.sql(`select keping from game.players where player_id = $1`, [P.id]))[0].keping;
  ok(Number(sisa) === 1000, 'keping terpotong 12.000: ' + sisa);
  const v = (await H.sql(`select game.kd_visual($1) as v`, [P.id]))[0].v;
  ok(v && v.bentuk === 'bentuk_pari', 'terpasang di kapal: ' + JSON.stringify(v));
  const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0223-bentuk-pari-besi.sql'), 'utf8');
  await H.sql(`update game.config set value = '0' where key = 'RupaPariBesiOpen'`);
  await H.db.exec(sql);
  const Q = await H.user('t_q'); await Q.call('api_createCharacter', ['Kapten Q', 'merchant']);
  const tertutup = (await Q.call('api_kedai', ['daftar'])).kedai.items.find(i => i.id === 'bentuk_pari');
  ok(!tertutup, 'GM menutup: tidak terlihat, dan bertahan saat migrasi diulang');
  console.log('0223-bentuk-pari-besi: OK'); process.exit(0);
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
