// 0271: Saga 7 Bab 6. Kalah di langit hanya memberi jeda, jawaban diingat, Dengar Tanah dinilai server, hadiahnya sekali.
const fs = require('fs'), path = require('path'), ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const tolak = async (p, m) => { try { await p; } catch (e) { return String(e.message); } ok(false, 'harus ditolak: ' + m); };
(async () => {
  const H = await require('./harness').create(), set = (k, v) => H.sql(`select game.cfg_set($1, $2)`, [k, v]), satu = async (q, p) => (await H.sql(q, p))[0], orang = async (n, k) => { const u = await H.user(n); await u.call('api_createCharacter', [k, 'merchant']); return u; };
  const P = await orang('s7e_p', 'Kapten Enam'), G = await orang('s7e_gm', 'Kapten GM');
  for (const [k, v] of [['S5aOpen', '1'], ['S5bOpen', '1'], ['S5cOpen', '1'], ['S6aOpen', '1'], ['S6bOpen', '1'], ['S7aOpen', '1'], ['S7bOpen', '1'], ['FiturPenguji', ''], ['GmUsernames', 's7e_gm']]) await set(k, v);
  for (const u of [P, G]) { await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, '{"tamat":true,"s70":1}') on conflict (player_id, quest_id) do update set step = 70, data = excluded.data`, [u.id]); await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's6', 75, '{}'), ($1, 's7p', 3, '{}'), ($1, 's7', 49, '{}')`, [u.id]); }
  const lok = async u => (await satu(`select city_id from game.player_location where player_id = $1`, [u.id])).city_id, emas = async u => Number((await satu(`select gold from game.players where player_id = $1`, [u.id])).gold), maju = (u, n, k) => u.call('api_s7', ['maju', n, k || 'ok']), data = async u => (await satu(`select data from game.player_quests where player_id = $1 and quest_id = 's7'`, [u.id])).data;
  await H.sql(`select game.s5_pindah($1, 'mare', 'rantai_lama')`, [P.id]); await H.sql(`select game.s7_pindah($1, 's5_h2')`, [P.id]); await H.sql(`update game.players set gold = 0 where player_id = $1`, [P.id]);

  let r = await maju(P, 50); ok(r.s7.d.n === 51 && await lok(P) === 's5_h3', 'menyambung dari Bab 5');
  // pertempuran: kalah = jeda, tidak ada yang hilang
  const kapal = async () => (await satu(`select condition from game.ships where player_id = $1`, [P.id])).condition, k0 = await kapal(), e0 = await emas(P); r = await P.call('api_s7', ['gagal', 51]); ok(r.s7.jeda > 0 && await kapal() === k0 && await emas(P) === e0, 'kalah tanpa kehilangan'); await tolak(maju(P, 51), 'maju saat jeda'); await H.sql(`delete from game.s6_jeda where player_id = $1`, [P.id]);
  for (const n of [51, 52, 53, 54]) { r = await maju(P, n); ok(r.s7.step === n, 'langkah ' + n); }
  await tolak(maju(P, 55), 'tanpa jawaban'); await tolak(maju(P, 55, 'bohong'), 'jawaban lain'); await maju(P, 55, 'jujur'); ok((await data(P)).pilih55 === 'jujur', 'jawabannya diingat'); await maju(P, 56); await maju(P, 57); await maju(P, 58, 'kursi'); ok((await data(P)).pilih58 === 'kursi', 'jawaban kepada Ranti diingat');

  // Dengar Tanah
  await tolak(maju(P, 59), 'belum mendengar'); const m = await P.call('api_mg_start', ['listen', 'quest', 'kaki_gajah', 759]); ok(m.session_id && m.params.rupa === 'kaki_gajah', 'soalnya memakai rupa sendiri'); await tolak(P.call('api_mg_start', ['listen', 'quest', 'lantai_atlantis', 759]), 'preset langkah lain'); await H.sql(`update game.player_quests set data = data || '{"mg59":"uji"}' where player_id = $1 and quest_id = 's7'`, [P.id]);
  ok((await satu(`select game.s6_dengar('kaki_gajah') a, game.s6_dengar('lantai_atlantis') b, game.s6_dengar('suara_kelima') c, game.s6_dengar('akar_selatan') d`)).a, 'preset dikenal'); await maju(P, 59);
  r = await maju(P, 60); ok(r.s7.babak[2] === 2, 'lembah berubah sebelum payung-payung itu datang'); await maju(P, 61); ok(await emas(P) === 4000000, 'belum ada hadiah');
  r = await maju(P, 62); ok(r.gold === 5000000 && await emas(P) === 9000000 && await lok(P) === 's5_h3', 'hadiah Bab 6, tetap di lembah'); await tolak(maju(P, 62), 'hadiah dua kali'); ok(await emas(P) === 9000000, 'hanya sekali');

  // GM, dan aman diulang
  await H.sql(`select game.s5_pindah($1, 'mare', 'joungjava')`, [G.id]); r = await G.call('api_s7', ['gm_langkah', 61]); ok(r.s7.d.n === 61 && await lok(G) === 's5_h3' && r.s7.babak[2] === 2, 'GM ke langkah 61');
  const dir = path.join(__dirname, '../supabase/migrations'), F = fs.readdirSync(dir).filter(f => /^\d{4}-s7-/.test(f)).sort(), ada = r.gm.ada; for (const dari of ['0271', '0269', '0267', '0271']) { for (const f of F.filter(f => f >= dari)) await H.db.exec(fs.readFileSync(path.join(dir, f), 'utf8')); r = await G.call('api_s7', ['gm_langkah', 59]); ok(r.s7.d.n === 59 && r.gm.ada === ada && (await satu(`select game.s6_dengar('kaki_gajah') a`)).a, 'sesudah diulang dari ' + dari); }
  console.log('0271-s7-bab6 lulus'); process.exit(0);
})().catch(e => { console.error('GAGAL:', String(e.stack || e).slice(0, 900)); process.exit(1); });
