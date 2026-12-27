// 0246: lapau Aula Madu dan tamu Balai. Gerbang server, saklar GM; teks klien: maks 220 karakter, tanpa rahasia Saga 6 / skill dewa, tuan rumah dan tamu di enam pulau.
const fs = require('fs'), path = require('path'), ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create(), set = (k, v) => H.sql(`select game.cfg_set($1, $2)`, [k, v]);
  const P = await H.user('lp_ana'); await P.call('api_createCharacter', ['Kapten Ana', 'merchant']);
  const G = await H.user('lp_gm'); await G.call('api_createCharacter', ['Kapten GM', 'merchant']);
  for (const [k, v] of [['S5aOpen', '1'], ['S5cOpen', '1'], ['FiturPenguji', ''], ['GmUsernames', 'lp_gm']]) await set(k, v);
  const lapau = async () => ((await H.sql(`select game.s5_view($1) v`, [P.id]))[0].v || {}).lapau;
  const tolak = async (p, m) => { try { await p; } catch (e) { return; } ok(false, 'harus ditolak: ' + m); };

  ok((await H.sql(`select game.cfg('AsLapauOpen') v`))[0].v === '1', 'dibuka untuk semua sejak 0257'); await set('AsLapauOpen', '0');
  await set('AsLapauOpen', '1'); ok(!(await lapau()), 'belum tamat Saga 5: tidak ada lapau');
  await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, '{"tamat":true}') on conflict (player_id, quest_id) do update set step = 70, data = excluded.data`, [P.id]);
  let l = await lapau(); ok(l && Number(l.lapis) === 250000 && Number(l.asah) === 250000, 'tamat + terbuka: ' + JSON.stringify(l));
  await set('AsLapauOpen', '0'); ok(!(await lapau()), 'tertutup untuk kapten biasa');
  await set('FiturPenguji', 'lp_ana'); ok(await lapau(), 'penguji melihat walau tertutup'); await set('FiturPenguji', '');
  await tolak(P.call('api_s6', ['gm_lapau', '1']), 'bukan GM');
  let g = await G.call('api_s6', ['gm_lapau', '1']); ok(g.gm.lapau === '1' && await lapau(), 'GM membuka');
  g = await G.call('api_s6', ['gm_lapau', '0']); ok(g.gm.lapau === '0' && g.gm.cari !== undefined && !(await lapau()), 'GM menutup, status lama tetap ada');

  // ---------- klien ----------
  const src = f => fs.readFileSync(path.join(__dirname, '..', 'web', 'src', f), 'utf8'), a = src('AsLapau.html');
  const win = { state: { gameDay: 0, city: { CityId: 's5_p1' }, s5: { dunia: 'seberang', lapau: { lapis: 250000, asah: 250000 }, as: { dwarf: true, dotty: 's5_p3' } } } };
  const M = Function('window', 'state', 'formatGold', a.match(/<script>([\s\S]*)<\/script>/)[1] + '\nreturn AsLapau;')(win, win.state, String);
  const teks = []; (function jalan(x) { if (typeof x === 'string') teks.push(x); else if (x && typeof x === 'object') Object.values(x).forEach(jalan); })(M.ISI);
  ok(teks.length > 100, 'teks terbaca: ' + teks.length);
  for (const t of teks) {
    ok(t.length <= 220, 'maks 220 karakter: ' + t);
    ok(!/suinotnaco|suara kelima|halaman kedua|sagawati|tabung|breaker|skill|kitab/i.test(t), 'tidak membocorkan rahasia: ' + t);
  }
  for (let i = 1; i <= 6; i++) {
    const c = 's5_p' + i;
    ok(M.TUAN[c].length && M.TUAN[c].every(k => M.ISI.tuan[k]), 'tuan rumah ' + c);
    ok(M.TAMU[c].length && M.TAMU[c].every(k => { const b = M.ISI.balai[k]; return b && b.pulau && ['awal', 'resah', 'tamat'].every(f => b[f].length && b.pohon[f]); }), 'tamu balai ' + c);
  }
  const s = win.state.s5, fase = n => { s.s6 = n ? { step: n } : null; return [M.fase(), M.pohon()].join(); };
  ok(fase(0) === 'awal,Rimbun' && fase(3) === 'resah,Gelisah' && fase(7) === 'resah,Retak' && fase(28) === 'buron,Goyah' && fase(75) === 'tamat,Pulih', 'fase mengikuti Saga 6');
  s.s6 = null; let j = M.gosip(0); ok(j.map(x => x[0]).join('|') === 'Monster laut|Para dewa|Pohon Yggdrasil|Dwarfsmith', 'empat topik');
  ok(j[3][1].includes('Kabutheim'), 'Dotty sesuai data game: ' + j[3][1]);
  s.s6 = { step: 2 }; for (let n = 0; n < 6; n++) ok(!M.gosip(n).some(x => /tiang cahaya|Naga akar|Retakan|Benteng/.test(x[1])), 'resah awal tidak mendahului cerita');
  s.s6 = { step: 40 }; ok(M.gosip(0).every(x => x[0] === 'Bisik-bisik'), 'buron: bisik-bisik saja');
  ok(M.aktif(), 'aktif di pulau seberang'); s.dunia = 'mare'; ok(!M.aktif(), 'mati di Mare');

  const seb = src('S5Seberang.html');
  ok(seb.includes('AsLapau.aula(w)') && seb.includes('AsLapau.balai(w)') && src('Index.html').includes("include('AsLapau')"), 'terpasang di panel');
  console.log('AS LAPAU TESTS PASSED');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
