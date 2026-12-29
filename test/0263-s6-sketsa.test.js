// 0263: Buku Sketsa hanya berisi gambar yang sudah dilihat, tanpa menyebut tabung atau cincinnya; jeda 8 menit dipasang sekali; layar: gambar di kartu dan isi buku.
const fs = require('fs'), path = require('path'), vm = require('vm'), ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const baca = f => fs.readFileSync(path.join(__dirname, '../web/src', f + '.html'), 'utf8'), berkas = fs.readFileSync(path.join(__dirname, '../supabase/migrations/0263-s6-sketsa.sql'), 'utf8');
(async () => {
  const H = await require('./harness').create(), set = (k, v) => H.sql(`select game.cfg_set($1, $2)`, [k, v]), jeda = async () => (await H.sql(`select game.cfg('S6JedaMenit') v`))[0].v;
  ok(await jeda() === '8', 'jeda bawaan 8 menit'); await set('S6JedaMenit', '3'); await H.sql(berkas.match(/do \$\$[\s\S]*?end if;/)[0] + '\nend $$'); ok(await jeda() === '3', 'angka dari Panel GM tidak ditimpa saat migrasi diputar ulang');
  const P = await H.user('s6_sketsa'); await P.call('api_createCharacter', ['Kapten Sketsa', 'merchant']);
  for (const [k, v] of [['S5aOpen', '1'], ['S5bOpen', '1'], ['S5cOpen', '1'], ['S6aOpen', '1'], ['S6bOpen', '1']]) await set(k, v);
  await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, '{"tamat":true,"s70":1}'), ($1, 's6', 0, '{}') on conflict (player_id, quest_id) do update set step = excluded.step, data = excluded.data`, [P.id]);
  await H.sql(`select game.s6_tabung_buat($1)`, [P.id]);
  const steps = (await H.sql(`select game.s6_steps() s`))[0].s, jawab = Object.fromEntries((await H.sql(`select tabung, jawab from game.s6_tabung where player_id = $1`, [P.id])).map(r => [r.tabung, r.jawab]));
  const awal = {}; for (const d of steps) if (d.sisip) { const k = d.sisip.join(); if (!awal[k]) awal[k] = d.n; }
  ok(Object.keys(awal).length === 12, 'dua belas gambar'); const urut = Object.entries(awal).map(([k, n]) => { const [t, c] = k.split(','); return { n, i: jawab[t][c - 1] }; }).sort((a, b) => a.n - b.n);
  for (const s of [0, 3, 4, 12, 45, 51, 58, 64, 75]) {
    await H.sql(`update game.player_quests set step = $2 where player_id = $1 and quest_id = 's6'`, [P.id, s]); const v = (await P.call('api_s6', ['status'])).s6;
    ok(JSON.stringify(v.sketsa) === JSON.stringify(urut.filter(x => x.n <= s)) || JSON.stringify(v.sketsa.map(x => [x.n, x.i])) === JSON.stringify(urut.filter(x => x.n <= s).map(x => [x.n, x.i])), 'langkah ' + s + ': ' + JSON.stringify(v.sketsa));
    ok(v.sketsa.every(x => Object.keys(x).sort().join() === 'i,n'), 'tidak menyebut tabung atau cincin');
  }
  // sebelum tiap tabung, ketiga gambarnya sudah ada di buku
  for (const d of steps.filter(d => d.tabung)) for (const c of [1, 2, 3]) ok(awal[d.tabung + ',' + c] < d.n, 'gambar tabung langkah ' + d.n + ' sudah terlihat');

  // layar
  const kertas = () => ({ getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }), toDataURL: () => 'data:x' }), ctx = { MTTabung: { goresan() {} }, document: { createElement: kertas } }; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(baca('S6Sketsa').match(/<script>([\s\S]*?)<\/script>/)[1], ctx); const K = ctx.S6Sketsa, nama = (await H.sql(`select array(select game.s6_lambang(g) from generate_series(0, 7) g) a`))[0].a;
  ok(JSON.stringify(K.NAMA) === JSON.stringify(nama), 'nama lambang sama dengan server'); ok(JSON.stringify(Object.keys(K.TEMPAT).map(Number).sort((a, b) => a - b)) === JSON.stringify(urut.map(x => x.n)), 'tiap gambar punya tulisan tempat');
  for (const t of Object.values(K.TEMPAT)) for (const s of [t[0], t[1] && t[1][1]].filter(Boolean)) ok(s.length <= 30 && !/tabung|cincin|jawab|kunci|petunjuk/i.test(s), 'tulisan tidak menyebut gunanya: ' + s);
  ok((K.buku(urut, 75).match(/<li>/g) || []).length === 12 && K.buku([], 3) === '' && K.buku(undefined, 3) === '', 'isi buku'); ok(K.tulisan(10, 60) !== K.tulisan(10, 61), 'tulisan ikut bertambah jelas');
  ok(/Gambar kapal/.test(K.sisip('<p>gambar {x}</p>', 'kapal')) && /Gambar ikan/.test(K.sisip('{x2}', ['kapal', 'ikan', 'burung'])) && K.sisip('<p>tanpa gambar</p>', 'kapal') === '' && K.sisip('{x}', null) === '', 'gambar di kartu');
  // pesan Syrmida datang sebelum gambar pertama
  const s3 = baca('S6Cerita'); ok(s3.indexOf('berulang tanpa alasan') > 0 && s3.indexOf('berulang tanpa alasan') < s3.indexOf("4: { judul: 'Tanduk yang Berbunyi Sendiri'") && !/berulang tanpa alasan/.test(baca('S6Bab3')), 'pesan Syrmida di langkah 3');
  console.log('0263 lulus'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
