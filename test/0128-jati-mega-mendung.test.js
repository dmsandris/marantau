// 0128: Set Jati Mega Mendung: 5 item Langka, tanpa syarat, set lengkap = kesaktian jati_mendung.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const dir = path.join(__dirname, '..', 'supabase', 'migrations');
  const run = async f => { try { await H.db.exec(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { console.error('GAGAL: migrasi', f, e.message); process.exit(1); } };
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) await run(f);
  await run('0128-jati-mega-mendung.sql');   // idempoten
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  await H.sql(`update game.config set value = '1' where key = 'KedaiOpen'`);
  await H.sql(`update game.config set value = '0' where key = 'EtalaseJumlah'`);
  const A = await H.user('t_a'); await A.call('api_createCharacter', ['Kapten A', 'merchant']);
  await H.sql(`update game.players set keping = 100000 where player_id = $1`, [A.id]);
  const beli = async id => { try { await A.call('api_kedai', ['beli', id]); return null; } catch (x) { return x.message; } };
  const punya = async id => (await one(`select count(*)::int n from game.kd_owned where player_id = $1 and item_id = $2`, [A.id, id])).n === 1;
  const pasang = async id => A.call('api_kedai', ['pasang', id]);

  const W = { lambung_jati_ukir: ['lambung', 1200], layar_mega_mendung: ['layar', 1400], haluan_enggang: ['haluan', 1500], panji_lontar: ['panji', 1200], datang_gamelan: ['kedatangan', 1200] };
  const rows = await H.sql(`select id, slot, rarity, price, set_id, req from game.kd_items where set_id = 'jati_mendung'`);
  ok(rows.length === 5, 'lima item: ' + rows.length);
  for (const r of rows) { const w = W[r.id]; ok(w && r.slot === w[0] && Number(r.price) === w[1] && r.rarity === 'langka' && !r.req, 'atribut ' + r.id); }
  ok((await one(`select game.kd_set_name('jati_mendung') n`)).n === 'Set Jati Mega Mendung', 'nama set');
  ok((await one(`select game.kd_set_name('takhta_bebas') n`)).n === 'Set Takhta Bebas', 'nama set lama utuh');
  const ids = Object.keys(W);
  for (const id of ids.slice(0, 4)) ok(await beli(id) === null && await punya(id), 'beli ' + id);
  for (const id of ids.slice(0, 4)) await pasang(id);
  let v = await one(`select game.kd_visual($1) v`, [A.id]);
  ok(!(v.v && v.v.sakti && v.v.sakti.includes('jati_mendung')), 'empat item belum sakti');
  ok(await beli(ids[4]) === null, 'beli item kelima'); await pasang(ids[4]);
  v = await one(`select game.kd_visual($1) v`, [A.id]);
  ok(v.v && v.v.sakti && v.v.sakti.includes('jati_mendung'), 'lima item = sakti: ' + JSON.stringify(v.v));
  ok(await beli('lambung_jati_ukir') !== null, 'beli ulang ditolak');
  console.log('0128-jati-mega-mendung: OK'); process.exit(0);
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
