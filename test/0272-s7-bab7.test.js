// 0272: Saga 7 Bab 7. Berlayar di antara tiga pulau mengikuti cerita, jawaban diingat dan dikirim ke klien, kalah hanya jeda, hadiahnya sekali.
const fs = require('fs'), path = require('path'), ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const tolak = async (p, m) => { try { await p; } catch (e) { return String(e.message); } ok(false, 'harus ditolak: ' + m); };
(async () => {
  const H = await require('./harness').create(), set = (k, v) => H.sql(`select game.cfg_set($1, $2)`, [k, v]), satu = async (q, p) => (await H.sql(q, p))[0], orang = async (n, k) => { const u = await H.user(n); await u.call('api_createCharacter', [k, 'merchant']); return u; };
  const P = await orang('s7f_p', 'Kapten Tujuh'), G = await orang('s7f_gm', 'Kapten GM');
  for (const [k, v] of [['S5aOpen', '1'], ['S5bOpen', '1'], ['S5cOpen', '1'], ['S6aOpen', '1'], ['S6bOpen', '1'], ['S7aOpen', '1'], ['S7bOpen', '1'], ['FiturPenguji', ''], ['GmUsernames', 's7f_gm']]) await set(k, v);
  for (const u of [P, G]) { await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, '{"tamat":true,"s70":1}') on conflict (player_id, quest_id) do update set step = 70, data = excluded.data`, [u.id]); await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's6', 75, '{}'), ($1, 's7p', 3, '{}'), ($1, 's7', 61, '{"pilih55":"jujur"}')`, [u.id]); }
  const lok = async u => (await satu(`select city_id from game.player_location where player_id = $1`, [u.id])).city_id, emas = async u => Number((await satu(`select gold from game.players where player_id = $1`, [u.id])).gold), maju = (u, n, k) => u.call('api_s7', ['maju', n, k || 'ok']), buka = async u => (await satu(`select game.s7_buka($1) b`, [u.id])).b;
  await H.sql(`select game.s5_pindah($1, 'mare', 'rantai_lama')`, [P.id]); await H.sql(`select game.s7_pindah($1, 's5_h3')`, [P.id]); await H.sql(`update game.players set gold = 0 where player_id = $1`, [P.id]);

  let r = await maju(P, 62); ok(r.s7.d.n === 63 && await lok(P) === 's5_h3', 'menyambung dari Bab 6'); ok(r.s7.data.pilih55 === 'jujur', 'jawaban lama sampai ke klien'); ok((await buka(P)).join() === 's5_h3', 'belum bisa ke mana-mana');
  await maju(P, 63); r = await maju(P, 64); ok(r.s7.d.n === 65 && (await buka(P)).join() === 's5_h2,s5_h3', 'taman terbuka lagi'); await tolak(maju(P, 65, 'tonton'), 'masih di lembah');
  const layar = async k => { await P.call('api_setSail', [k]); const w = (await satu(`select extract(epoch from arrive_at - depart_at)::int d from game.player_location where player_id = $1`, [P.id])).d; ok(w > 0 && w <= 240, 'pelayaran antar pulau singkat: ' + w + ' detik'); await H.sql(`update game.player_location set arrive_at = now() - interval '1 second' where player_id = $1`, [P.id]); await P.call('api_pollVoyage', []); ok(await lok(P) === k, 'tiba di ' + k); };
  await layar('s5_h2'); await tolak(maju(P, 65), 'tanpa jawaban'); await tolak(maju(P, 65, 'pergi'), 'jawaban lain'); r = await maju(P, 65, 'tonton'); ok(r.s7.data.pilih65 === 'tonton', 'jawabannya diingat');
  r = await P.call('api_s7', ['gagal', 66]); ok(r.s7.jeda > 0, 'kalah = jeda'); await tolak(maju(P, 66), 'maju saat jeda'); await H.sql(`delete from game.s6_jeda where player_id = $1`, [P.id]);
  r = await maju(P, 66); ok(r.s7.babak[1] === 3 && (await buka(P)).length === 3, 'pestanya selesai, semua pulau terbuka'); await tolak(maju(P, 67), 'masih di taman'); await layar('s5_h1');
  for (const n of [67, 68, 69, 70]) { r = await maju(P, n); ok(r.s7.step === n, 'langkah ' + n); } const e0 = await emas(P); ok(e0 >= 0 && e0 < 5400000, 'baru hadiah Bab 6');
  await tolak(maju(P, 71), 'tanpa jawaban di gerbang'); r = await maju(P, 71, 'berdiri'); ok(r.gold === 5500000 && await emas(P) === e0 + 5500000 && r.s7.babak[2] === 3, 'hadiah Bab 7'); await tolak(maju(P, 71, 'berdiri'), 'hadiah dua kali'); ok(await emas(P) === e0 + 5500000, 'hanya sekali');

  // GM, dan aman diulang
  await H.sql(`select game.s5_pindah($1, 'mare', 'joungjava')`, [G.id]); r = await G.call('api_s7', ['gm_langkah', 66]); ok(r.s7.d.n === 66 && await lok(G) === 's5_h2' && (await buka(G)).length >= 2, 'GM ke langkah 66');
  const dir = path.join(__dirname, '../supabase/migrations'), F = fs.readdirSync(dir).filter(f => /^\d{4}-s7-/.test(f)).sort(), ada = r.gm.ada; for (const dari of ['0272', '0271', '0268', '0267', '0272']) { for (const f of F.filter(f => f >= dari)) await H.db.exec(fs.readFileSync(path.join(dir, f), 'utf8')); r = await G.call('api_s7', ['gm_langkah', 70]); ok(r.s7.d.n === 70 && r.gm.ada === ada && (await satu(`select game.s7_view($1) v`, [P.id])).v.data.pilih55 === 'jujur' && await lok(G) === 's5_h1', 'sesudah diulang dari ' + dari); }
  console.log('0272-s7-bab7 lulus'); process.exit(0);
})().catch(e => { console.error('GAGAL:', String(e.stack || e).slice(0, 900)); process.exit(1); });
