// 0270: Saga 7 Bab 5. Tiga wahana dicatat server, gagal hanya memberi jeda, hadiahnya sekali, dan kapal hanyut ke pulau ketiga.
const fs = require('fs'), path = require('path'), ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const tolak = async (p, m) => { try { await p; } catch (e) { return String(e.message); } ok(false, 'harus ditolak: ' + m); };
(async () => {
  const H = await require('./harness').create(), set = (k, v) => H.sql(`select game.cfg_set($1, $2)`, [k, v]), satu = async (q, p) => (await H.sql(q, p))[0], orang = async (n, k) => { const u = await H.user(n); await u.call('api_createCharacter', [k, 'merchant']); return u; };
  const P = await orang('s7d_p', 'Kapten Lima'), G = await orang('s7d_gm', 'Kapten GM');
  for (const [k, v] of [['S5aOpen', '1'], ['S5bOpen', '1'], ['S5cOpen', '1'], ['S6aOpen', '1'], ['S6bOpen', '1'], ['S7aOpen', '1'], ['S7bOpen', '1'], ['FiturPenguji', ''], ['GmUsernames', 's7d_gm']]) await set(k, v);
  for (const u of [P, G]) { await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, '{"tamat":true,"s70":1}') on conflict (player_id, quest_id) do update set step = 70, data = excluded.data`, [u.id]); await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's6', 75, '{}'), ($1, 's7p', 3, '{}'), ($1, 's7', 37, '{}')`, [u.id]); }
  const lok = u => satu(`select city_id, destination_city_id from game.player_location where player_id = $1`, [u.id]), emas = async u => Number((await satu(`select gold from game.players where player_id = $1`, [u.id])).gold), maju = (u, n, k) => u.call('api_s7', ['maju', n, k || 'ok']);
  await H.sql(`select game.s5_pindah($1, 'mare', 'rantai_lama')`, [P.id]); await H.sql(`select game.s7_pindah($1, 's5_h1')`, [P.id]); await H.sql(`update game.players set gold = 0 where player_id = $1`, [P.id]);

  let r = await maju(P, 38); ok(r.gold === 2500000 && r.s7.d.n === 39 && (await lok(P)).city_id === 's5_h2' && !(await lok(P)).destination_city_id, 'dari Bab 4 ke Bab 5 tanpa menunggu'); ok(r.s7.babak.join() === '2,1,1', 'babak: ' + r.s7.babak);
  for (const n of [39, 40, 41, 42]) { r = await maju(P, n); ok(r.s7.step === n, 'langkah ' + n); }

  // tiga wahana, urutan bebas
  await tolak(maju(P, 43), 'belum main apa pun'); await tolak(P.call('api_s7', ['robot', 43, 'ship']), 'bukan wahana'); for (const w of ['mata', 'lempar']) { r = await P.call('api_s7', ['robot', 43, w]); ok(r.s7.data['r_' + w] && r.s7.step === 42, w); } await tolak(maju(P, 43), 'baru dua'); await P.call('api_s7', ['robot', 43, 'komidi']); r = await maju(P, 43); ok(r.s7.step === 43 && r.s7.jeda === 0, 'ketiganya sudah');
  r = await maju(P, 44); r = await P.call('api_s7', ['gagal', 45]); ok(r.s7.jeda > 0, 'gagal: istirahat'); await tolak(maju(P, 45), 'maju saat jeda'); await H.sql(`delete from game.s6_jeda where player_id = $1`, [P.id]); await maju(P, 45); r = await maju(P, 46); ok(r.s7.babak[1] === 2, 'taman berubah sesudah lampu padam'); for (const n of [47, 48, 49]) r = await maju(P, n); await tolak(P.call('api_setSail', ['s5_h3']), 'pulau ketiga belum terbuka'); ok(await emas(P) === 2500000, 'emas belum bertambah, dan tagihan Miss Tally tidak memotongnya');

  // hadiah sekali, lalu hanyut
  r = await maju(P, 50); ok(r.gold === 4000000 && await emas(P) === 6500000, 'hadiah Bab 5'); await tolak(maju(P, 50), 'hadiah dua kali'); ok(await emas(P) === 6500000 && (await lok(P)).city_id === 's5_h3', 'di pulau ketiga'); ok(await H.sql(`select game.s7_pulangkan($1)`, [P.id]) && (await lok(P)).city_id === 'rantai_lama', 'pintu darurat');

  // GM, dan aman diulang
  await H.sql(`select game.s5_pindah($1, 'mare', 'joungjava')`, [G.id]); r = await G.call('api_s7', ['gm_langkah', 47]); ok(r.s7.d.n === 47 && (await lok(G)).city_id === 's5_h2' && r.s7.babak[1] === 2, 'GM ke langkah 47'); r = await G.call('api_s7', ['gm_langkah', 30]); ok((await lok(G)).city_id === 's5_h1', 'GM mundur ke pulau pertama');
  const dir = path.join(__dirname, '../supabase/migrations'), F = fs.readdirSync(dir).filter(f => /^\d{4}-s7-/.test(f)).sort(), ada = r.gm.ada; for (const dari of ['0270', '0269', '0267', '0270']) { for (const f of F.filter(f => f >= dari)) await H.db.exec(fs.readFileSync(path.join(dir, f), 'utf8')); r = await G.call('api_s7', ['gm_langkah', 44]); ok(r.s7.d.n === 44 && r.gm.ada === ada, 'sesudah diulang dari ' + dari); }
  console.log('0270-s7-bab5 lulus'); process.exit(0);
})().catch(e => { console.error('GAGAL:', String(e.stack || e).slice(0, 900)); process.exit(1); });
