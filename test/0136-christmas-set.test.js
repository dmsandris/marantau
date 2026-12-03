// 0136: Christmas Set: 6 rupa eksklusif (tidak bisa dibeli), set lengkap = kesaktian christmas (Holly Night).
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const dir = path.join(__dirname, '..', 'supabase', 'migrations');
  const run = async f => { try { await H.db.exec(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { console.error('GAGAL: migrasi', f, e.message); process.exit(1); } };
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) await run(f);
  await run('0136-christmas-set.sql');   // idempoten
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  await H.sql(`update game.config set value = '1' where key = 'KedaiOpen'`);
  await H.sql(`update game.config set value = '0' where key = 'EtalaseJumlah'`);
  const A = await H.user('t_a'); await A.call('api_createCharacter', ['Kapten A', 'merchant']);
  await H.sql(`update game.players set keping = 100000 where player_id = $1`, [A.id]);
  const beli = async id => { try { await A.call('api_kedai', ['beli', id]); return null; } catch (x) { return x.message; } };
  const punya = async id => (await one(`select count(*)::int n from game.kd_owned where player_id = $1 and item_id = $2`, [A.id, id])).n === 1;
  const pasang = async id => A.call('api_kedai', ['pasang', id]);

  const ids = ['layar_bintang_natal', 'lambung_pita_kado', 'aura_salju_pertama', 'jejak_kristal_es', 'lambang_cemara_lampu', 'penghuni_pak_salju'];
  const rows = await H.sql(`select id, exclusive, set_id from game.kd_items where set_id = 'christmas'`);
  ok(rows.length === 6 && rows.every(r => r.exclusive), 'enam item eksklusif');
  ok((await one(`select game.kd_set_name('christmas') n`)).n === 'Christmas Set', 'nama set');
  ok((await one(`select game.kd_set_name('bandar_ungu') n`)).n === 'Set Bandar Ungu Mutiara', 'nama set lama utuh');
  for (const id of ids) ok(await beli(id) !== null && !(await punya(id)), 'tidak bisa dibeli: ' + id);
  for (const id of ids.slice(0, 5)) await H.sql(`select game.kd_grant($1, $2, 1, 'uji')`, [A.id, id]);
  for (const id of ids.slice(0, 5)) await pasang(id);
  let v = await one(`select game.kd_visual($1) v`, [A.id]);
  ok(!(v.v.sakti && v.v.sakti.includes('christmas')), 'lima item belum sakti');
  await H.sql(`select game.kd_grant($1, $2, 1, 'uji')`, [A.id, ids[5]]); await pasang(ids[5]);
  v = await one(`select game.kd_visual($1) v`, [A.id]);
  ok(v.v.sakti && v.v.sakti.includes('christmas') && v.v.penghuni === 'penghuni_pak_salju', 'set lengkap = sakti: ' + JSON.stringify(v.v));
  console.log('0136-christmas-set: OK'); process.exit(0);
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
