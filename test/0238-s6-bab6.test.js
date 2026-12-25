// 0238: S6 Bab 6. Langkah laut fajar, tabung timur sebagai syarat langkah, bisikan sesudah tiga kali gagal, kombinasi tidak bocor.
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const tolak = async (p, m) => { try { await p; } catch (e) { return String(e.message); } ok(false, 'harus ditolak: ' + m); };
(async () => {
  const H = await require('./harness').create();
  const P = await H.user('s6_joko'); await P.call('api_createCharacter', ['Kapten Joko', 'merchant']);
  const set = (k, v) => H.sql(`select game.cfg_set($1, $2)`, [k, v]);
  for (const [k, v] of [['S5aOpen', '1'], ['S5bOpen', '1'], ['S5cOpen', '1'], ['S5MgJedaMs', '0'], ['FiturPenguji', ''], ['S6aOpen', '1'], ['S6bOpen', '1'], ['S5MonsterChance', '100'], ['S6Patroli', '100'], ['S6SampanIntai', '100']]) await set(k, v);
  await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, jsonb_build_object('tamat', true, 's70', 1)) on conflict (player_id, quest_id) do update set step = 70, data = excluded.data`, [P.id]);
  await H.sql(`select game.s5_pindah($1, 'seberang', 's5_p3'), game.s6_tabung_buat($1)`, [P.id]);
  await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's6', 41, '{"s28":1}')`, [P.id]);
  await H.sql(`update game.s6_tabung set jawab = '{2,5,7}', susun = '[[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7]]' where player_id = $1 and tabung = 'timur'`, [P.id]);
  const lewat = () => H.sql(`delete from game.s6_jeda`), lihat = async () => (await P.call('api_s6', ['status'])).s6, baris = async (q) => (await H.sql(q, [P.id]))[0];

  // 42: batu hitung
  let v = await lihat(); ok(v.d.n === 42 && !!v.sisip && v.sita, 'petunjuk catatan'); await tolak(P.call('api_s6', ['putar', 'timur', [0, 0, 0]]), 'tabung sebelum waktunya');
  await tolak(P.call('api_s6', ['maju', 42, 'x']), 'batu belum ketemu'); v = await P.call('api_s6', ['gagal', 42]); ok(v.s6.jeda > 590, 'gagal = jeda'); await lewat(); await P.call('api_s6', ['maju', 42, 'ok']);

  // 43: kejar-kejaran di laut, dengan sampan
  await P.call('api_setSail', ['s5_t4']); const c = (await baris(`select data -> 'cegat' c from game.s5_state where player_id = $1`)).c; ok(c.n === 643 && c.preset === 'fajar' && c.asal === 's5_p3', 'pencegatan cerita, bukan patroli: ' + JSON.stringify(c));
  await tolak(P.call('api_s6', ['lolos']), 'bukan patroli');
  const cepat = async () => { await H.sql(`update game.player_location set depart_at = now() - interval '60 seconds', arrive_at = now() - interval '1 second' where player_id = $1`, [P.id]); await H.sql(`update game.s5_state set data = jsonb_set(data, '{cegat,at}', '0') where player_id = $1 and data ? 'cegat'`, [P.id]); };
  const kejar = async (menang) => {
    await cepat(); const s = await P.call('api_mg_start', ['wave', 'encounter', 'fajar', '643']); ok(s.params.kejar === 'kuda', 'soal fajar');
    await H.sql(`update game.mg_session set params = params || jsonb_build_object('course', case when $2 then '[]'::jsonb else '[{"t":2500,"len":700,"m":7,"j":"o"},{"t":5000,"len":700,"m":7,"j":"o"},{"t":7500,"len":700,"m":7,"j":"o"},{"t":10000,"len":700,"m":7,"j":"o"}]'::jsonb end), issued_ms = issued_ms - 42000 where id = $1`, [s.session_id, menang]);
    return P.call('api_mg_finish', [s.session_id, { taps: [] }]);
  };
  let h = await kejar(false), l = await baris(`select city_id c, destination_city_id d from game.player_location where player_id = $1`); ok(h.status !== 'won' && l.c === 's5_p3' && l.d === null, 'kalah: terseret balik: ' + JSON.stringify(h));
  ok(/bergolak/.test(await tolak(P.call('api_setSail', ['s5_t4']), 'masih jeda')), 'jeda laut'); await lewat(); await P.call('api_setSail', ['s5_t4']);
  h = await kejar(true); ok(h.status === 'won', 'bertahan sampai akhir: ' + JSON.stringify(h)); await cepat(); await P.call('api_pollVoyage', []);
  l = await baris(`select city_id c, destination_city_id d, pending_encounter e from game.player_location where player_id = $1`); ok(l.c === 's5_t4' && l.e === null, 'tiba di Ujung Fajar tanpa pertempuran: ' + JSON.stringify(l));

  // 44, 45
  v = await lihat(); ok(v.d.n === 44, 'langkah 43 selesai lewat laut'); await P.call('api_s6', ['maju', 44, 'ok']); await tolak(P.call('api_s6', ['maju', 45, 'x']), 'belum ketemu'); v = await P.call('api_s6', ['maju', 45, 'ok']); ok(v.s6.d.n === 46 && v.s6.tabungBuka === false && !v.s6.bisik, 'tabung menunggu');

  // 46: tabung timur
  ok(/terkunci/.test(await tolak(P.call('api_s6', ['maju', 46, 'tidak']), 'tabung belum terbuka')), 'pesan tabung'); await tolak(P.call('api_s6', ['putar', 'barat', [0, 0, 0]]), 'tabung lain');
  for (let i = 0; i < 3; i++) { await lewat(); v = await P.call('api_s6', ['putar', 'timur', [1, 1, 1]]); ok(v.benar === false && v.jeda > 590 && !v.jawab, 'salah = jeda, tanpa bocoran'); if (i < 2) ok(!(await lihat()).bisik, 'belum ada bisikan'); }
  v = await lihat(); ok(v.bisik.i === 1 && typeof v.bisik.x === 'string', 'bisikan pertama: ' + JSON.stringify(v.bisik)); const pertama = v.bisik.x; await lewat(); await P.call('api_s6', ['putar', 'timur', [1, 1, 1]]); v = await lihat(); ok(v.bisik.i === 2 && v.bisik.x !== pertama, 'bisikan bergilir');
  const semua = JSON.stringify(await P.call('api_getGameState', [])); ok(!/"jawab"/.test(semua) && !semua.includes('[2,5,7]') && !semua.includes('[2, 5, 7]'), 'kombinasi tidak ada di data game');
  await lewat(); v = await P.call('api_s6', ['putar', 'timur', [2, 5, 7]]); ok(v.benar === true, 'terbuka'); v = await lihat(); ok(v.tabungBuka === true && !v.bisik, 'bisikan berhenti');
  await tolak(P.call('api_s6', ['maju', 46, 'datang']), 'kebohongan tidak memajukan cerita'); ok((await lihat()).jeda === 0, 'dan tidak dihukum'); v = await P.call('api_s6', ['maju', 46, 'tidak']); ok(v.s6.data.item_surai === true, 'Surai Fajar');
  v = await P.call('api_s6', ['maju', 47, 'ok']); ok(v.gold === 1350000 && v.s6.step === 47, 'hadiah bab 6'); await tolak(P.call('api_s6', ['tabung', 'timur']), 'tabung sesudah lewat');
  console.log('0238 lulus'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
