// 0269: Saga 7 Bab 4. Berangkat mengunci Mare, tiga belas langkah berurutan, hadiahnya sekali, dan lompatan GM menaruh kapten di tempat yang benar.
const fs = require('fs'), path = require('path'), ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const tolak = async (p, m) => { try { await p; } catch (e) { return String(e.message); } ok(false, 'harus ditolak: ' + m); };
(async () => {
  const H = await require('./harness').create(), set = (k, v) => H.sql(`select game.cfg_set($1, $2)`, [k, v]), satu = async (q, p) => (await H.sql(q, p))[0], orang = async (n, k) => { const u = await H.user(n); await u.call('api_createCharacter', [k, 'merchant']); return u; };
  const P = await orang('s7c_p', 'Kapten Empat'), G = await orang('s7c_gm', 'Kapten GM');
  for (const [k, v] of [['S5aOpen', '1'], ['S5bOpen', '1'], ['S5cOpen', '1'], ['S6aOpen', '1'], ['S6bOpen', '1'], ['S7aOpen', '1'], ['FiturPenguji', ''], ['GmUsernames', 's7c_gm'], ['S5MgJedaMs', '0']]) await set(k, v);
  for (const u of [P, G]) { await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, '{"tamat":true,"s70":1}') on conflict (player_id, quest_id) do update set step = 70, data = excluded.data`, [u.id]); await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's6', 75, '{}'), ($1, 's7p', 3, '{}'), ($1, 's7', 25, '{}')`, [u.id]); }
  const lok = u => satu(`select city_id, destination_city_id, extract(epoch from arrive_at - depart_at)::int lama from game.player_location where player_id = $1`, [u.id]), dunia = async u => (await satu(`select game.s5_dunia($1) d`, [u.id])).d, emas = async u => Number((await satu(`select gold from game.players where player_id = $1`, [u.id])).gold), maju = (u, n, k) => u.call('api_s7', ['maju', n, k || 'ok']);
  await H.sql(`select game.s5_pindah($1, 'mare', 'rantai_lama')`, [P.id]); await H.sql(`update game.players set gold = 1000 where player_id = $1`, [P.id]);

  // gerbang tertutup: ceritanya berhenti di langkah 25
  let r = await P.call('api_s7', ['status']); ok(r.s7.step === 25 && r.s7.d === null, 'tertutup: berhenti di Rantai Lama'); await tolak(maju(P, 26), 'berangkat saat gerbang tertutup'); ok(await dunia(P) === 'mare', 'tetap di Mare');
  await set('S7bOpen', '1'); r = await P.call('api_s7', ['status']); ok(r.s7.d.n === 26 && r.s7.ada >= 38, 'terbuka: menunggu Set Sail');
  await H.sql(`select game.s5_pindah($1, 'mare', 'joungjava')`, [P.id]); await tolak(maju(P, 26), 'berangkat dari kota lain'); await H.sql(`select game.s5_pindah($1, 'mare', 'rantai_lama')`, [P.id]);

  // berangkat
  await tolak(maju(P, 27), 'melompati langkah'); r = await maju(P, 26); ok(r.maju && r.s7.hilang && r.s7.d.n === 27 && await dunia(P) === 'hilang' && (await lok(P)).city_id === 's5_h1', 'berangkat ke pulau pertama'); await tolak(maju(P, 26), 'berangkat dua kali');
  ok((await satu(`select data ->> 's7asal' a from game.s5_state where player_id = $1`, [P.id])).a === 'rantai_lama', 'kota asal dicatat'); await tolak(P.call('api_setSail', ['rantai_lama']), 'kembali ke Mare'); await tolak(P.call('api_setSail', ['s5_h2']), 'pulau berikutnya belum terbuka');
  for (const n of [27, 28, 29, 30, 31, 32]) { r = await maju(P, n); ok(r.s7.step === n, 'langkah ' + n); }

  // langkah 33: harus menang di server; kalah memberi jeda milik Saga 7
  await tolak(maju(P, 33), 'tanpa Dengar Tanah'); await tolak(P.call('api_mg_start', ['listen', 'quest', 'panggilan', 733]), 'preset lain');
  const dengar = async benar => {
    const m = await P.call('api_mg_start', ['listen', 'quest', 'lantai_atlantis', 733]), p = m.params, taps = []; ok(p.rupa === 'lantai_atlantis', 'soalnya memakai rupa Atlantis'); await H.sql(`update game.mg_session set issued_ms = issued_ms - 60000 where id = $1`, [m.session_id]);
    for (let i = 0; i < p.beats; i++) taps.push({ t_ms: 5000 + i * p.interval_ms }); return P.call('api_mg_finish', [m.session_id, benar ? { dir_answers: [{ d: p.target, t_ms: 3000 }], t0_ms: 5000, taps } : { dir_answers: [{ d: (p.target + 1) % 8, t_ms: 1000 }, { d: (p.target + 2) % 8, t_ms: 2000 }], t0_ms: 0, taps: [] }]);
  };
  ok((await dengar(false)).status === 'lost', 'kalah'); r = await P.call('api_s7', ['status']); ok(r.s7.jeda > 300 && r.s7.jeda <= 480, 'kalah: istirahat ' + r.s7.jeda); await tolak(dengar(true), 'main saat jeda'); await tolak(maju(P, 33), 'maju saat jeda');
  await H.sql(`delete from game.s6_jeda where player_id = $1`, [P.id]); ok((await dengar(true)).status === 'won', 'menang'); r = await maju(P, 33); ok(r.s7.d.n === 34, 'menang: lanjut');

  // langkah 34: kedua jawaban sama-sama maju
  await tolak(maju(P, 34, 'ngawur'), 'jawaban tak dikenal'); r = await maju(P, 34, 'salah'); ok(r.maju && !r.salah && r.s7.d.n === 35 && (await satu(`select data ->> 'pilih34' p from game.player_quests where player_id = $1 and quest_id = 's7'`, [P.id])).p === 'salah', 'jawabannya dicatat, alurnya sama');
  for (const n of [35, 36]) await maju(P, n); r = await maju(P, 37); ok(r.s7.babak[0] === 2, 'kota berubah sesudah pintu air'); ok(await emas(P) === 1000, 'belum ada hadiah');

  // langkah 38: hadiah sekali, lalu hanyut
  r = await maju(P, 38); ok(r.gold === 2500000 && r.newGold === 2501000 && await emas(P) === 2501000, 'hadiah Bab 4'); await tolak(maju(P, 38), 'hadiah dua kali'); ok(await emas(P) === 2501000, 'tetap sekali');
  let l = await lok(P); ok(l.destination_city_id === 's5_h2' && l.lama === 120, 'hanyut: ' + JSON.stringify(l)); ok(/bab 4 selesai \(\+2500000 gold\)/.test((await satu(`select string_agg(message, '|') m from game.player_log where player_id = $1`, [P.id])).m), 'tercatat di jurnal');
  await H.sql(`update game.player_location set arrive_at = now() - interval '1 second' where player_id = $1`, [P.id]); await P.call('api_pollVoyage', []); ok((await lok(P)).city_id === 's5_h2' && await emas(P) === 2501000, 'tiba di pulau kedua'); await tolak(P.call('api_setSail', ['s5_h1']), 'pulau pertama tertutup');
  ok(await H.sql(`select game.s7_pulangkan($1)`, [P.id]) && (await lok(P)).city_id === 'rantai_lama', 'pintu darurat tetap membawa pulang');

  // lompatan GM
  await H.sql(`select game.s5_pindah($1, 'mare', 'joungjava')`, [G.id]);
  r = await G.call('api_s7', ['gm_langkah', 30]); ok(r.s7.d.n === 30 && r.s7.hilang && (await lok(G)).city_id === 's5_h1' && r.s7.data.item_halaman, 'GM ke langkah 30'); r = await G.call('api_s7', ['gm_langkah', 24]); ok(r.s7.d.n === 24 && await dunia(G) === 'mare' && (await lok(G)).city_id === 'rantai_lama', 'GM mundur ke Mare');
  const ada = r.gm.ada; r = await G.call('api_s7', ['gm_langkah', 26]); ok(r.s7.d.n === 26 && await dunia(G) === 'mare', 'GM di dermaga'); await tolak(G.call('api_s7', ['gm_langkah', ada + 2]), 'di luar batas'); await tolak(P.call('api_s7', ['gm_langkah', 5]), 'bukan GM');

  // aman diulang: sendirian, dan bersama berkas-berkas sebelumnya
  const ulang = f => H.db.exec(fs.readFileSync(path.join(__dirname, '../supabase/migrations', f), 'utf8')), A = '0267-s7-tahap-a.sql', B = '0268-s7-dunia.sql', C = '0269-s7-bab4.sql';
  for (const urut of [[C], [B, C], [A, B, C], [C]]) { for (const f of urut) await ulang(f); r = await G.call('api_s7', ['gm_langkah', 33]); ok(r.s7.d.n === 33 && r.gm.ada === ada && r.s7.hilang, 'sesudah diulang ' + urut); const x = (await satu(`select game.s6_dengar('lantai_atlantis') a, game.s6_dengar('suara_kelima') b, game.s6_dengar('akar_selatan') c`)); ok(x.a && x.b && !x.c, 'preset lama dan baru'); }
  console.log('0269-s7-bab4 lulus'); process.exit(0);
})().catch(e => { console.error('GAGAL:', String(e.stack || e).slice(0, 900)); process.exit(1); });
