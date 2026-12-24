// 0231: Maung & Kelinci (2.500), Set Drakula (10 rupa, 10.000), Set Ninja Bulan (9 rupa tanpa layar, 8.700): tertutup sampai dibuka, set lengkap = sakti.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  await H.sql(`update game.config set value = '0' where key in ('RupaMaungOpen', 'RupaDrakulaOpen', 'RupaKelinciOpen', 'RupaNinjaOpen')`);
  const dir = path.join(__dirname, '..', 'supabase', 'migrations');
  const run = async f => { try { await H.db.exec(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { console.error('GAGAL: migrasi', f, e.message); process.exit(1); } };
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) await run(f);   // ulang semua (seperti tiap deploy)
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  await H.sql(`update game.config set value = '1' where key = 'KedaiOpen'`);
  await H.sql(`update game.config set value = 't_gm' where key = 'FiturPenguji'`);
  const GM = await H.user('t_gm'); await GM.call('api_createCharacter', ['Kapten Uji', 'merchant']);
  const P = await H.user('t_p'); await P.call('api_createCharacter', ['Kapten P', 'merchant']);
  await H.sql(`update game.players set keping = 12500 where player_id in ($1, $2)`, [GM.id, P.id]);

  const rows = await H.sql(`select id, slot, price from game.kd_items where set_id = 'drakula' order by sort`);
  ok(rows.length === 10 && new Set(rows.map(r => r.slot)).size === 10, 'sepuluh slot berbeda');
  ok(rows.reduce((a, r) => a + r.price, 0) === 10000, 'total 10.000');
  const ids = rows.map(r => r.id);
  const gambar = fs.readFileSync(path.join(__dirname, '..', 'web', 'src', 'KedaiRupa.html'), 'utf8');
  ok(ids.every(id => gambar.includes('.' + id + ' = ')), 'tiap barang punya gambar');
  ok(gambar.includes('.penghuni_maung = '), 'maung punya gambar');
  ok(['maung', 'bangsawan'].every(n => fs.existsSync(path.join(__dirname, '..', 'web', 'gambar', 'dek', n + '.webp'))), 'berkas gambar ada');

  const terlihat = async U => (await U.call('api_kedai', ['daftar'])).kedai.items.filter(x => x.set === 'drakula');
  const setTampil = async U => (await U.call('api_rupa', ['status'])).rupa.sets.some(z => z.id === 'drakula');
  const beli = async (U, id) => { try { await U.call('api_kedai', ['beli', id]); return null; } catch (x) { return x.message; } };

  ok((await terlihat(P)).length === 0 && !(await setTampil(P)), 'pemain biasa tidak melihat');
  ok(/Belum dibuka/.test(await beli(P, ids[0]) || ''), 'pemain biasa tidak bisa membeli');
  ok((await terlihat(GM)).length === 10 && await setTampil(GM), 'penguji melihat 10 barang');
  for (const id of ids) { const e = await beli(GM, id); ok(e === null, 'penguji membeli ' + id + ': ' + e); }
  ok((await one(`select keping::int k from game.players where player_id = $1`, [GM.id])).k === 2500, 'set tepat 10.000 keping');
  const maung = async U => (await U.call('api_kedai', ['daftar'])).kedai.items.find(x => x.id === 'penghuni_maung');
  ok(!(await maung(P)), 'pemain biasa tidak melihat maung');
  ok(/Belum dibuka/.test(await beli(P, 'penghuni_maung') || ''), 'pemain biasa tidak bisa membeli maung');
  ok((await maung(GM)) && (await maung(GM)).price === 2500, 'penguji melihat maung 2.500');
  ok(await beli(GM, 'penghuni_maung') === null, 'penguji membeli maung');
  ok((await one(`select keping::int k from game.players where player_id = $1`, [GM.id])).k === 0, 'maung 2.500 keping');
  await GM.call('api_kedai', ['pasang', 'penghuni_maung']);
  ok((await one(`select game.kd_visual($1) v`, [GM.id])).v.penghuni === 'penghuni_maung', 'maung terpasang');
  for (const id of ids.slice(0, 9)) await GM.call('api_kedai', ['pasang', id]);
  let v = (await one(`select game.kd_visual($1) v`, [GM.id])).v;
  ok(!(v.sakti && v.sakti.includes('drakula')), 'sembilan belum sakti');
  await GM.call('api_kedai', ['pasang', ids[9]]);
  v = (await one(`select game.kd_visual($1) v`, [GM.id])).v;
  ok(v.sakti && v.sakti.includes('drakula'), 'sepuluh = sakti');
  ok((await one(`select game.kd_set_name('drakula') n`)).n === 'Set Drakula', 'nama set');
  ok((await one(`select game.kd_set_name('naga_hitam') n`)).n === 'Set Naga Hitam', 'nama set lama utuh');

  // Kelinci Pesulap dan Set Ninja Bulan
  await H.sql(`update game.players set keping = 11200 where player_id = $1`, [GM.id]);
  const nb = await H.sql(`select id, slot, price from game.kd_items where set_id = 'ninja_bulan' order by sort`);
  ok(nb.length === 9 && !nb.some(r => r.slot === 'layar') && new Set(nb.map(r => r.slot)).size === 9, 'sembilan slot tanpa layar');
  ok(nb.reduce((a, r) => a + r.price, 0) === 8700, 'total 8.700');
  ok(nb.every(r => gambar.includes('.' + r.id + ' = ')) && gambar.includes('.penghuni_kelinci_sulap = '), 'ninja dan kelinci punya gambar');
  ok(['kelinci', 'ninja', 'penjaga', 'sayap', 'rusukb', 'rusukd'].every(n => fs.existsSync(path.join(__dirname, '..', 'web', 'gambar', 'dek', n + '.webp'))), 'berkas gambar ninja ada');
  const tokoNinja = async U => (await U.call('api_kedai', ['daftar'])).kedai.items.filter(x => x.set === 'ninja_bulan' || x.id === 'penghuni_kelinci_sulap');
  ok((await tokoNinja(P)).length === 0 && /Belum dibuka/.test(await beli(P, nb[0].id) || '') && /Belum dibuka/.test(await beli(P, 'penghuni_kelinci_sulap') || ''), 'pemain biasa tidak bisa');
  ok((await tokoNinja(GM)).length === 10, 'penguji melihat ninja dan kelinci');
  for (const id of nb.map(r => r.id).concat('penghuni_kelinci_sulap')) { const e = await beli(GM, id); ok(e === null, 'penguji membeli ' + id + ': ' + e); }
  ok((await one(`select keping::int k from game.players where player_id = $1`, [GM.id])).k === 0, 'tepat 8.700 + 2.500');
  for (const r of nb.slice(0, 8)) await GM.call('api_kedai', ['pasang', r.id]);
  v = (await one(`select game.kd_visual($1) v`, [GM.id])).v;
  ok(!(v.sakti && v.sakti.includes('ninja_bulan')), 'delapan belum sakti');
  await GM.call('api_kedai', ['pasang', nb[8].id]);
  v = (await one(`select game.kd_visual($1) v`, [GM.id])).v;
  ok(v.sakti && v.sakti.includes('ninja_bulan'), 'sembilan = sakti');
  ok((await one(`select game.kd_set_name('ninja_bulan') n`)).n === 'Set Ninja Bulan', 'nama set ninja');
  await GM.call('api_kedai', ['pasang', 'penghuni_kelinci_sulap']);
  ok((await one(`select game.kd_visual($1) v`, [GM.id])).v.penghuni === 'penghuni_kelinci_sulap', 'kelinci terpasang');

  await H.sql(`update game.config set value = '1' where key in ('RupaMaungOpen', 'RupaDrakulaOpen', 'RupaKelinciOpen', 'RupaNinjaOpen')`);
  ok((await maung(P)) && (await terlihat(P)).length === 10 && await setTampil(P), 'sesudah dibuka semua melihat');
  ok(await beli(P, ids[0]) === null, 'sesudah dibuka bisa dibeli');
  console.log('0231-maung-drakula: OK'); process.exit(0);
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
