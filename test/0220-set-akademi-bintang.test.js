// 0220: Set Akademi Bintang: 10 rupa (10.000 keping), tertutup untuk pemain biasa sampai RupaAkademiBintangOpen, set lengkap = sakti.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  await H.sql(`update game.config set value = '0' where key = 'RupaAkademiBintangOpen'`);   // 0222 membukanya; di sini gerbangnya yang diuji
  const dir = path.join(__dirname, '..', 'supabase', 'migrations');
  const run = async f => { try { await H.db.exec(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { console.error('GAGAL: migrasi', f, e.message); process.exit(1); } };
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) await run(f);   // ulang semua (seperti tiap deploy)
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  await H.sql(`update game.config set value = '1' where key = 'KedaiOpen'`);
  await H.sql(`update game.config set value = 't_gm' where key = 'FiturPenguji'`);
  const GM = await H.user('t_gm'); await GM.call('api_createCharacter', ['Kapten Uji', 'merchant']);
  const P = await H.user('t_p'); await P.call('api_createCharacter', ['Kapten P', 'merchant']);
  await H.sql(`update game.players set keping = 10000 where player_id in ($1, $2)`, [GM.id, P.id]);

  const rows = await H.sql(`select id, slot, price from game.kd_items where set_id = 'akademi_bintang' order by sort`);
  ok(rows.length === 10 && new Set(rows.map(r => r.slot)).size === 10, 'sepuluh slot berbeda');
  ok(rows.reduce((a, r) => a + r.price, 0) === 10000, 'total 10.000');
  const ids = rows.map(r => r.id);
  const gambar = fs.readFileSync(path.join(__dirname, '..', 'web', 'src', 'KedaiRupa.html'), 'utf8');
  ok(ids.every(id => gambar.includes('.' + id + ' = ')), 'tiap barang punya gambar');
  ok(['penyihir', 'hantu', 'kitab', 'ramal', 'lambang', 'tembok', 'paus'].every(n => fs.existsSync(path.join(__dirname, '..', 'web', 'gambar', 'akademi', n + '.webp'))), 'berkas gambar ada');

  const terlihat = async U => (await U.call('api_kedai', ['daftar'])).kedai.items.filter(x => x.set === 'akademi_bintang');
  const setTampil = async U => (await U.call('api_rupa', ['status'])).rupa.sets.some(z => z.id === 'akademi_bintang');
  const beli = async (U, id) => { try { await U.call('api_kedai', ['beli', id]); return null; } catch (x) { return x.message; } };

  ok((await terlihat(P)).length === 0 && !(await setTampil(P)), 'pemain biasa tidak melihat');
  ok(/Belum dibuka/.test(await beli(P, ids[0]) || ''), 'pemain biasa tidak bisa membeli');
  ok((await terlihat(GM)).length === 10 && await setTampil(GM), 'penguji melihat 10 barang');
  for (const id of ids) { const e = await beli(GM, id); ok(e === null, 'penguji membeli ' + id + ': ' + e); }
  ok((await one(`select keping::int k from game.players where player_id = $1`, [GM.id])).k === 0, 'tepat 10.000 keping');
  for (const id of ids.slice(0, 9)) await GM.call('api_kedai', ['pasang', id]);
  let v = (await one(`select game.kd_visual($1) v`, [GM.id])).v;
  ok(!(v.sakti && v.sakti.includes('akademi_bintang')), 'sembilan belum sakti');
  await GM.call('api_kedai', ['pasang', ids[9]]);
  v = (await one(`select game.kd_visual($1) v`, [GM.id])).v;
  ok(v.sakti && v.sakti.includes('akademi_bintang'), 'sepuluh = sakti');
  ok((await one(`select game.kd_set_name('akademi_bintang') n`)).n === 'Set Akademi Bintang', 'nama set');
  ok((await one(`select game.kd_set_name('sihir_besi') n`)).n === 'Set Penyihir Besi', 'nama set lama utuh');

  await H.sql(`update game.config set value = '1' where key = 'RupaAkademiBintangOpen'`);
  ok((await terlihat(P)).length === 10 && await setTampil(P), 'sesudah dibuka semua melihat');
  ok(await beli(P, ids[0]) === null, 'sesudah dibuka bisa dibeli');
  console.log('0220-set-akademi-bintang: OK'); process.exit(0);
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
