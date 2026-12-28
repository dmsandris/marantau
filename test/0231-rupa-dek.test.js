// 0231/0232: Maung & Kelinci (2.500), Set Drakula (9 rupa, 15.000), Set Ninja Bulan (8 rupa tanpa layar, 13.500): tertutup sampai dibuka, set lengkap = sakti.
// Penghuni kedua set dipensiunkan (0232): tidak tampil, tidak bisa dibeli, dilepas dari kapal; kepemilikan tetap tercatat, keping dikembalikan sekali.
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
  await H.sql(`update game.players set keping = 17500 where player_id in ($1, $2)`, [GM.id, P.id]);

  const rows = await H.sql(`select id, slot, price from game.kd_items where set_id = 'drakula' and active order by sort`);
  ok(rows.length === 9 && new Set(rows.map(r => r.slot)).size === 9 && !rows.some(r => r.slot === 'penghuni'), 'sembilan slot tanpa penghuni');
  ok(rows.reduce((a, r) => a + r.price, 0) === 15000, 'total 15.000');
  const ids = rows.map(r => r.id);
  const gambar = fs.readFileSync(path.join(__dirname, '..', 'web', 'src', 'KedaiRupa.html'), 'utf8');
  ok(ids.every(id => gambar.includes('.' + id + ' = ')), 'tiap barang punya gambar');
  ok(gambar.includes('.penghuni_maung = '), 'maung punya gambar');
  ok(['dek/maung', 'drakula/istana', 'drakula/lambang', 'drakula/haluan', 'drakula/buritan', 'drakula/kandil'].every(n => fs.existsSync(path.join(__dirname, '..', 'web', 'gambar', n + '.webp'))), 'berkas gambar ada');

  const terlihat = async U => (await U.call('api_kedai', ['daftar'])).kedai.items.filter(x => x.set === 'drakula');
  const setTampil = async U => (await U.call('api_rupa', ['status'])).rupa.sets.some(z => z.id === 'drakula');
  const beli = async (U, id) => { try { await U.call('api_kedai', ['beli', id]); return null; } catch (x) { return x.message; } };

  ok((await terlihat(P)).length === 0 && !(await setTampil(P)), 'pemain biasa tidak melihat');
  ok(/Belum dibuka/.test(await beli(P, ids[0]) || ''), 'pemain biasa tidak bisa membeli');
  ok((await terlihat(GM)).length === 9 && await setTampil(GM), 'penguji melihat 9 barang');
  for (const id of ids) { const e = await beli(GM, id); ok(e === null, 'penguji membeli ' + id + ': ' + e); }
  ok((await one(`select keping::int k from game.players where player_id = $1`, [GM.id])).k === 2500, 'set tepat 15.000 keping');
  const maung = async U => (await U.call('api_kedai', ['daftar'])).kedai.items.find(x => x.id === 'penghuni_maung');
  ok(!(await maung(P)), 'pemain biasa tidak melihat maung');
  ok(/Belum dibuka/.test(await beli(P, 'penghuni_maung') || ''), 'pemain biasa tidak bisa membeli maung');
  ok((await maung(GM)) && (await maung(GM)).price === 2500, 'penguji melihat maung 2.500');
  ok(await beli(GM, 'penghuni_maung') === null, 'penguji membeli maung');
  ok((await one(`select keping::int k from game.players where player_id = $1`, [GM.id])).k === 0, 'maung 2.500 keping');
  await GM.call('api_kedai', ['pasang', 'penghuni_maung']);
  ok((await one(`select game.kd_visual($1) v`, [GM.id])).v.penghuni === 'penghuni_maung', 'maung terpasang');
  for (const id of ids.slice(0, 8)) await GM.call('api_kedai', ['pasang', id]);
  let v = (await one(`select game.kd_visual($1) v`, [GM.id])).v;
  ok(!(v.sakti && v.sakti.includes('drakula')), 'delapan belum sakti');
  await GM.call('api_kedai', ['pasang', ids[8]]);
  v = (await one(`select game.kd_visual($1) v`, [GM.id])).v;
  ok(v.sakti && v.sakti.includes('drakula'), 'sembilan = sakti');
  ok((await one(`select game.kd_set_name('drakula') n`)).n === 'Set Drakula', 'nama set');
  ok((await one(`select game.kd_set_name('naga_hitam') n`)).n === 'Set Naga Hitam', 'nama set lama utuh');

  // Kelinci Pesulap dan Set Ninja Bulan
  await H.sql(`update game.players set keping = 16000 where player_id = $1`, [GM.id]);
  const nb = await H.sql(`select id, slot, price from game.kd_items where set_id = 'ninja_bulan' and active order by sort`);
  ok(nb.length === 8 && !nb.some(r => r.slot === 'layar' || r.slot === 'penghuni') && new Set(nb.map(r => r.slot)).size === 8, 'delapan slot tanpa layar dan penghuni');
  ok(nb.reduce((a, r) => a + r.price, 0) === 13500, 'total 13.500');
  ok(nb.every(r => gambar.includes('.' + r.id + ' = ')) && gambar.includes('.penghuni_kelinci_sulap = '), 'ninja dan kelinci punya gambar');
  ok(['kelinci', 'penjaga', 'sayap', 'rusukb', 'rusukd'].every(n => fs.existsSync(path.join(__dirname, '..', 'web', 'gambar', 'dek', n + '.webp'))), 'berkas gambar ninja ada');
  const tokoNinja = async U => (await U.call('api_kedai', ['daftar'])).kedai.items.filter(x => x.set === 'ninja_bulan' || x.id === 'penghuni_kelinci_sulap');
  ok((await tokoNinja(P)).length === 0 && /Belum dibuka/.test(await beli(P, nb[0].id) || '') && /Belum dibuka/.test(await beli(P, 'penghuni_kelinci_sulap') || ''), 'pemain biasa tidak bisa');
  ok((await tokoNinja(GM)).length === 9, 'penguji melihat ninja dan kelinci');
  for (const id of nb.map(r => r.id).concat('penghuni_kelinci_sulap')) { const e = await beli(GM, id); ok(e === null, 'penguji membeli ' + id + ': ' + e); }
  ok((await one(`select keping::int k from game.players where player_id = $1`, [GM.id])).k === 0, 'tepat 13.500 + 2.500');
  for (const r of nb.slice(0, 7)) await GM.call('api_kedai', ['pasang', r.id]);
  v = (await one(`select game.kd_visual($1) v`, [GM.id])).v;
  ok(!(v.sakti && v.sakti.includes('ninja_bulan')), 'tujuh belum sakti');
  await GM.call('api_kedai', ['pasang', nb[7].id]);
  v = (await one(`select game.kd_visual($1) v`, [GM.id])).v;
  ok(v.sakti && v.sakti.includes('ninja_bulan'), 'delapan = sakti');
  ok((await one(`select game.kd_set_name('ninja_bulan') n`)).n === 'Set Ninja Bulan', 'nama set ninja');
  await GM.call('api_kedai', ['pasang', 'penghuni_kelinci_sulap']);
  ok((await one(`select game.kd_visual($1) v`, [GM.id])).v.penghuni === 'penghuni_kelinci_sulap', 'kelinci terpasang');

  // penghuni set dipensiunkan: pemilik lama tidak kehilangan catatan, hanya dilepas dari kapal dan lemari
  const lama = ['penghuni_bangsawan_malam', 'penghuni_ninja_bulan'];
  for (const id of lama) {
    ok(/tidak ada/.test(await beli(GM, id) || ''), id + ' tidak bisa dibeli');
    ok(!(await GM.call('api_kedai', ['daftar'])).kedai.items.some(x => x.id === id), id + ' tidak tampil');
    await H.sql(`insert into game.kd_owned(player_id, item_id, qty, source) values ($1, $2, 1, 'kedai') on conflict do nothing`, [GM.id, id]);
    await H.sql(`update game.kd_loadout set equipped = equipped || jsonb_build_object('penghuni', $2::text) where player_id = $1`, [GM.id, id]);
    await run('0232-set-drakula-mewah.sql');
    ok(!(await one(`select game.kd_visual($1) v`, [GM.id])).v.penghuni, id + ' dilepas dari kapal');
    ok((await one(`select count(*)::int n from game.kd_owned where player_id = $1 and item_id = $2`, [GM.id, id])).n === 1, id + ' kepemilikan tetap ada');
  }

  // pengembalian keping: persis yang dibayar, sekali saja walau migrasi diulang tiap deploy
  const saldo = async () => (await one(`select keping::int k from game.players where player_id = $1`, [GM.id])).k;
  await H.sql(`update game.players set keping = 3000 where player_id = $1`, [GM.id]);
  for (const id of lama) await H.sql(`select game.keping_add($1, -900, 'kedai', 'beli ' || $2::text)`, [GM.id, id]);
  ok(await saldo() === 1200, 'sudah membayar dua penghuni');
  await run('0232-set-drakula-mewah.sql');
  ok(await saldo() === 3000, 'dikembalikan 1.800');
  await run('0232-set-drakula-mewah.sql');
  ok(await saldo() === 3000, 'tidak dikembalikan dua kali');
  await H.sql(`update game.players set keping = 16000 where player_id = $1`, [P.id]);

  // 0261: sekali jalan membuka Maung dan Kelinci saja; GM yang menutup lagi tidak tertimpa
  ok(!(await maung(P)) && (await tokoNinja(P)).length === 0, '0261 yang diulang tidak menimpa gerbang yang ditutup GM');
  await H.sql(`delete from game.config where key in ('RupaMaungDibuka', 'RupaKelinciDibuka')`);
  await run('0261-buka-maung-kelinci.sql');
  const buka = await tokoNinja(P);
  ok((await maung(P)) && buka.length === 1 && buka[0].id === 'penghuni_kelinci_sulap', '0261 membuka Maung dan Kelinci untuk semua');
  ok((await terlihat(P)).length === 0, 'Drakula tetap tertutup');
  for (const id of ['penghuni_maung', 'penghuni_kelinci_sulap']) ok(await beli(P, id) === null, 'pemain biasa bisa membeli ' + id);
  await H.sql(`update game.players set keping = 16000 where player_id = $1`, [P.id]);

  await H.sql(`update game.config set value = '1' where key in ('RupaMaungOpen', 'RupaDrakulaOpen', 'RupaKelinciOpen', 'RupaNinjaOpen')`);
  ok((await maung(P)) && (await terlihat(P)).length === 9 && await setTampil(P), 'sesudah dibuka semua melihat');
  ok(await beli(P, ids[0]) === null, 'sesudah dibuka bisa dibeli');
  console.log('0231-maung-drakula: OK'); process.exit(0);
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
