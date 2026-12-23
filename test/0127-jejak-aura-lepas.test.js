// 0127: 3 Jejak + 3 Aura lepas: katalog, harga, syarat (obor, mahkota), beli, pasang, tanpa set.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  await H.sql(`update game.config set value = '0' where key = 'KedaiTampilSemua'`);   // aturan sembunyi lama (gerbang 0216 mati); tampil semua diuji di 0216
  const dir = path.join(__dirname, '..', 'supabase', 'migrations');
  const run = async f => { try { await H.db.exec(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { console.error('GAGAL: migrasi', f, e.message); process.exit(1); } };
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) await run(f);
  await run('0127-jejak-aura-lepas.sql');   // idempoten
  const one = async (q, p) => (await H.sql(q, p || []))[0];

  const W = { jejak_sapuan_kuas: ['jejak', 'langka', 1400], jejak_kunang_laut: ['jejak', 'langka', 1600], jejak_pita_sutra: ['jejak', 'biasa', 1000],
    aura_sentir_perunggu: ['aura', 'biasa', 1000], aura_tujuh_obor: ['aura', 'langka', 1500], aura_gubug_penceng: ['aura', 'agung', 1800] };
  const rows = await H.sql(`select id, slot, rarity, price, set_id, exclusive, active, req from game.kd_items where id = any($1)`, [Object.keys(W)]);
  ok(rows.length === 6, 'enam barang: ' + rows.length);
  for (const r of rows) { const w = W[r.id]; ok(r.slot === w[0] && r.rarity === w[1] && Number(r.price) === w[2] && r.set_id === null && !r.exclusive && r.active, 'atribut ' + r.id); }
  ok(rows.find(r => r.id === 'aura_tujuh_obor').req.obor === true && rows.find(r => r.id === 'aura_gubug_penceng').req.mahkota === true, 'syarat obor + mahkota');

  await H.sql(`update game.config set value = '1' where key = 'KedaiOpen'`);
  await H.sql(`update game.config set value = '0' where key = 'EtalaseJumlah'`);   // tanpa diskon Etalase
  const A = await H.user('ja_a'); await A.call('api_createCharacter', ['Kapten A', 'merchant']);
  const B = await H.user('ja_b'); await B.call('api_createCharacter', ['Kapten B', 'merchant']);
  await H.sql(`update game.players set keping = 100000 where player_id = any($1)`, [[A.id, B.id]]);
  const beli = async (u, id) => { try { await u.call('api_kedai', ['beli', id]); return null; } catch (x) { return x.message; } };
  const punya = async (u, id) => (await one(`select count(*)::int n from game.kd_owned where player_id = $1 and item_id = $2`, [u.id, id])).n === 1;

  // tanpa syarat: langsung bisa, keping berkurang tepat
  const k0 = Number((await one(`select keping from game.players where player_id = $1`, [A.id])).keping);
  for (const id of ['jejak_sapuan_kuas', 'jejak_kunang_laut', 'jejak_pita_sutra', 'aura_sentir_perunggu']) ok(await beli(A, id) === null && await punya(A, id), 'beli ' + id);
  const k1 = Number((await one(`select keping from game.players where player_id = $1`, [A.id])).keping);
  ok(k0 - k1 === 1400 + 1600 + 1000 + 1000, 'total keping: ' + (k0 - k1));

  // obor: langkah 29 ditolak dengan petunjuk, 30 lolos
  await H.sql(`insert into game.player_quests(player_id, quest_id, step) values ($1, 'mahkota', 29) on conflict (player_id, quest_id) do update set step = 29`, [A.id]);
  let e = await beli(A, 'aura_tujuh_obor'); ok(e && e.includes('Turnamen Obor') && !(await punya(A, 'aura_tujuh_obor')), 'obor 29 ditolak: ' + e);
  await H.sql(`update game.player_quests set step = 30 where player_id = $1 and quest_id = 'mahkota'`, [A.id]);
  ok(await beli(A, 'aura_tujuh_obor') === null && await punya(A, 'aura_tujuh_obor'), 'obor 30 bisa dibeli');

  // Saga Keempat: tersembunyi + tak bisa dibeli sebelum mahkota tamat (langkah >= 40)
  const idsDaftar = async u => (await u.call('api_kedai', ['daftar'])).kedai.items.map(x => x.id);
  ok(!(await idsDaftar(B)).includes('aura_gubug_penceng'), 'tersembunyi sebelum Saga 4 tamat');
  e = await beli(B, 'aura_gubug_penceng'); ok(e && !(await punya(B, 'aura_gubug_penceng')), 'tak bisa dibeli sebelum tamat: ' + e);
  await H.sql(`insert into game.player_quests(player_id, quest_id, step) values ($1, 'mahkota', 40) on conflict (player_id, quest_id) do update set step = 40`, [B.id]);
  ok((await idsDaftar(B)).includes('aura_gubug_penceng'), 'muncul setelah tamat');
  ok(await beli(B, 'aura_gubug_penceng') === null && await punya(B, 'aura_gubug_penceng'), 'bisa dibeli setelah tamat');

  // sudah punya = ditolak; pasang masuk loadout; tampil di kapal (kd_visual)
  e = await beli(A, 'jejak_pita_sutra'); ok(e && /sudah memiliki/i.test(e), 'beli ganda ditolak: ' + e);
  await A.call('api_kedai', ['pasang', 'jejak_kunang_laut']); await A.call('api_kedai', ['pasang', 'aura_tujuh_obor']);
  const v = (await one(`select game.kd_visual($1) v`, [A.id])).v;
  ok(v && v.jejak === 'jejak_kunang_laut' && v.aura === 'aura_tujuh_obor', 'kd_visual: ' + JSON.stringify(v));
  console.log('0127-jejak-aura-lepas: OK');
  process.exit(0);
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
