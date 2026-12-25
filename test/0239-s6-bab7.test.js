// 0239: S6 Bab 7. Dua petunjuk tabung barat di Himinbujang, langkah tanpa kegagalan di Ujung Angin, tabung barat sebagai syarat, hadiah bab.
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const tolak = async (p, m) => { try { await p; } catch (e) { return String(e.message); } ok(false, 'harus ditolak: ' + m); };
(async () => {
  const H = await require('./harness').create();
  const P = await H.user('s6_joko'); await P.call('api_createCharacter', ['Kapten Joko', 'merchant']);
  const set = (k, v) => H.sql(`select game.cfg_set($1, $2)`, [k, v]);
  for (const [k, v] of [['S5aOpen', '1'], ['S5bOpen', '1'], ['S5cOpen', '1'], ['FiturPenguji', ''], ['S6aOpen', '1'], ['S6bOpen', '1']]) await set(k, v);
  await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, jsonb_build_object('tamat', true, 's70', 1)) on conflict (player_id, quest_id) do update set step = 70, data = excluded.data`, [P.id]);
  await H.sql(`select game.s5_pindah($1, 'seberang', 's5_p1'), game.s6_tabung_buat($1)`, [P.id]);
  await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's6', 47, '{"s28":1,"pilih29":"sejak"}')`, [P.id]);
  await H.sql(`update game.s6_tabung set jawab = '{1,4,6}', susun = '[[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7]]' where player_id = $1 and tabung = 'barat'`, [P.id]);
  const lewat = () => H.sql(`delete from game.s6_jeda`), lihat = async () => (await P.call('api_s6', ['status'])).s6, pindah = (c) => H.sql(`select game.s5_pindah($1, 'seberang', $2)`, [P.id, c]);

  // 48, 49: Himinbujang
  let v = await lihat(); ok(v.d.n === 48 && v.sita, 'langkah 48'); const gunung = v.sisip; ok(gunung, 'petunjuk layang-layang');
  await tolak(P.call('api_s6', ['maju', 48, 'x']), 'sandi belum terbaca'); v = await P.call('api_s6', ['gagal', 48]); ok(v.s6.jeda > 590, 'gagal = jeda'); await lewat();
  v = await P.call('api_s6', ['maju', 48, 'ok']); ok(v.s6.d.n === 49 && v.s6.d.c === 's5_p1' && v.s6.sisip && v.s6.sisip !== gunung, 'petunjuk penunjuk angin, lambang berbeda');
  await tolak(P.call('api_s6', ['maju', 49, 'x']), 'kesaksian belum cocok'); await P.call('api_s6', ['maju', 49, 'ok']);

  // 50, 51: harus di Ujung Angin
  await tolak(P.call('api_s6', ['maju', 50, 'ok']), 'masih di Himinbujang'); await pindah('s5_t5'); await P.call('api_s6', ['maju', 50, 'ok']); v = await P.call('api_s6', ['maju', 51, 'ok']);
  ok(v.s6.d.n === 52 && v.s6.tabungBuka === false && v.s6.data.pilih29 === 'sejak', 'pertanyaan elang memakai pilihan di aula');

  // 52: tabung barat
  ok(/terkunci/.test(await tolak(P.call('api_s6', ['maju', 52, 'jujur']), 'tabung belum terbuka')), 'pesan tabung'); await tolak(P.call('api_s6', ['putar', 'timur', [0, 0, 0]]), 'tabung lain');
  for (let i = 0; i < 3; i++) { await lewat(); v = await P.call('api_s6', ['putar', 'barat', [0, 0, 0]]); ok(v.benar === false && !v.jawab, 'salah tanpa bocoran'); }
  v = await lihat(); ok(v.bisik.i === 1 && v.bisik.x, 'bisikan sesudah tiga kali gagal'); await lewat(); v = await P.call('api_s6', ['putar', 'barat', [1, 4, 6]]); ok(v.benar === true, 'terbuka');
  await tolak(P.call('api_s6', ['maju', 52, 'bohong']), 'kebohongan tidak memajukan cerita'); v = await P.call('api_s6', ['maju', 52, 'jujur']); ok(v.s6.data.item_bulu === true, 'Bulu Angin');

  // 53
  v = await P.call('api_s6', ['maju', 53, 'ok']); ok(v.gold === 1350000 && v.s6.step === 53, 'hadiah bab 7'); await tolak(P.call('api_s6', ['tabung', 'barat']), 'tabung sesudah lewat');
  console.log('0239 lulus'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
