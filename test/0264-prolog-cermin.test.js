// 0264: prolog. Kabar lapau -> cermin di Sowtour -> mimpi di Bjorneo -> barulah Nona Syrmida bisa ditemui. Kapten yang ceritanya sudah berjalan tidak diminta mengulang.
const fs = require('fs'), path = require('path'), vm = require('vm'), ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const tolak = async (p, m) => { try { await p; } catch (e) { return String(e.message); } ok(false, 'harus ditolak: ' + m); };
const baca = f => fs.readFileSync(path.join(__dirname, '../web/src', f + '.html'), 'utf8'), skrip = f => baca(f).match(/<script>([\s\S]*)<\/script>/)[1];
(async () => {
  const H = await require('./harness').create(), set = (k, v) => H.sql(`select game.cfg_set($1, $2)`, [k, v]), orang = async (n, k) => { const u = await H.user(n); await u.call('api_createCharacter', [k, 'merchant']); return u; };
  const P = await orang('pro_a', 'Kapten Awal'), L = await orang('pro_l', 'Kapten Lama'), B = await orang('pro_b', 'Kapten Belum'), G = await orang('pro_gm', 'Kapten GM');
  for (const [k, v] of [['S5aOpen', '1'], ['S5bOpen', '1'], ['S5cOpen', '1'], ['FiturPenguji', ''], ['S6aOpen', '0'], ['S6JedaHari', '0'], ['GmUsernames', 'pro_gm']]) await set(k, v);
  for (const u of [P, L, G]) await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, '{"tamat":true,"s70":1}') on conflict (player_id, quest_id) do update set step = 70, data = excluded.data`, [u.id]);
  for (const [u, n] of [[L, 5], [G, 75]]) await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's6', $2, '{}')`, [u.id, n]);
  const pindah = (u, c) => H.sql(`select game.s5_pindah($1, $2, $3)`, [u.id, /^s5_/.test(c) ? 'seberang' : 'mare', c]), view = async u => (await H.sql(`select game.s5_view($1) v`, [u.id]))[0].v || {};

  await pindah(P, 'sowtour'); ok(!(await view(P)).s6p, 'gerbang tertutup: tidak ada kabar'); await tolak(P.call('api_s6', ['prolog', 1]), 'gerbang tertutup');
  await set('S6aOpen', '1'); let v = await view(P); ok(v.s6p.n === 0 && !v.s6, 'kabar beredar, cerita belum terbuka: ' + JSON.stringify(v.s6p));
  ok(!(await view(B)).s6p, 'belum tamat: tidak ada kabar'); v = await view(L); ok(!v.s6p && v.s6.step === 5, 'yang sudah berjalan tidak mengulang');
  // Nona Syrmida belum bisa ditemui
  await pindah(P, 's5_p6'); await tolak(P.call('api_s6', ['maju', 1, 'ok']), 'belum lewat prolog'); await tolak(P.call('api_s6', ['tanya']), 'bertanya tidak boleh membuka jalan pintas');
  // urutan dan tempat
  await pindah(P, 'bjorneo'); await tolak(P.call('api_s6', ['prolog', 2]), 'mimpi sebelum cermin'); await tolak(P.call('api_s6', ['prolog', 1]), 'cermin hanya di Sowtour'); await tolak(P.call('api_s6', ['prolog', 3]), 'langkah asing');
  await pindah(P, 'sowtour'); let r = await P.call('api_s6', ['prolog', 1]); ok(r.s6p.n === 1 && !r.s6, 'cermin'); r = await P.call('api_s6', ['prolog', 1]); ok(r.s6p.n === 1, 'ketukan ganda tidak apa-apa');
  await pindah(P, 'bjorneo'); r = await P.call('api_s6', ['prolog', 2]); ok(r.s6p.n === 2 && r.s6 && r.s6.step === 0 && r.s6.d.n === 1, 'mimpi membuka cerita: ' + JSON.stringify(r.s6p));
  ok((await view(P)).s6p.n === 2, 'kabar masih beredar sebelum ceritanya dimulai'); await pindah(P, 's5_p6'); await P.call('api_s6', ['maju', 1, 'ok']); v = await view(P); ok(!v.s6p && v.s6.step === 1, 'kabar hilang sesudah dimulai');
  // GM mengulang prolognya sendiri tanpa kehilangan langkah
  await tolak(P.call('api_s6', ['gm_prolog']), 'bukan GM'); r = await G.call('api_s6', ['gm_prolog']); ok(r.gm.prolog === 0, 'status GM'); await pindah(G, 'sowtour'); await G.call('api_s6', ['prolog', 1]); await pindah(G, 'bjorneo'); r = await G.call('api_s6', ['prolog', 2]);
  ok(!r.s6p && r.s6.step === 75, 'langkah GM tidak berubah: ' + JSON.stringify(r.s6p));

  // klien
  const ctx = { console, state: null, currentPanel: null, S5M: { alat: {} }, wrap_() { }, rumors_: () => ['gosip lama'], openPanel() { } }; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(skrip('S6Prolog'), ctx); const K = ctx.S6Prolog, polos = t => t.replace(/<[^>]+>/g, '');
  const di = (n, kota, dunia, jalan) => { ctx.state = { s5: Object.assign({ dunia: dunia || 'mare' }, n == null ? {} : { s6p: { n } }), city: { CityId: kota }, voyage: { inTransit: !!jalan } }; return [K.kini(), ctx.rumors_(4).includes(K.GOSIP)].join(); };
  ok(di(0, 'sowtour') === '1,true' && di(1, 'bjorneo') === '2,true' && di(0, 'bjorneo') === '0,true' && di(1, 'sowtour') === '0,true' && di(2, 'bjorneo') === '0,true', 'tempat dan kabar'); ok(di(null, 'sowtour') === '0,false' && di(0, 's5_p1', 'seberang') === '0,false' && di(0, 'sowtour', 'mare', true) === '0,false', 'tanpa hak, di seberang, atau di laut: tidak ada apa-apa');
  const semua = Object.values(K.ISI).flatMap(d => [].concat(d.awal, d.akhir, d.cine.slides, d.b, d.tutup)).concat(K.GOSIP);
  for (const d of Object.values(K.ISI)) { ok(d.awal.length <= 4 && d.akhir.length <= 4 && [...d.awal, ...d.akhir].every(t => polos(t).length <= 220), 'panjang kartu'); ok(baca('CinemaS6p').includes(`MTCine.register('${d.cine.kind}'`), 'sinematik terdaftar'); }
  ok(semua.every(t => !/saga|quest|prolog|langkah \d/i.test(polos(t))), 'tidak ada embel-embel saga'); ok(semua.slice(0, 8).every(t => !/bjorneo|mossam|lapau/i.test(polos(t))), 'Om Baayu tidak menunjuk ke mana harus pergi');
  const idx = baca('Index'), urut = n => idx.indexOf(`include('${n}')`); for (const n of ['S5Mare', 'LimaTangan', 'S6Cerita', 'Aldilah', 'CinemaS6p']) ok(urut(n) > 0 && urut(n) < urut('S6Prolog'), n + ' dimuat lebih dulu');
  console.log('0264 lulus'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
