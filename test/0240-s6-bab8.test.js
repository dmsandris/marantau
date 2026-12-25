// 0240: S6 Bab 8. Tiga petunjuk tabung selatan sekaligus, pertanyaan tanpa jeda, sumur kedua, tabung selatan, dan kapal asli yang kembali.
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const tolak = async (p, m) => { try { await p; } catch (e) { return String(e.message); } ok(false, 'harus ditolak: ' + m); };
(async () => {
  const H = await require('./harness').create();
  const P = await H.user('s6_kartini'); await P.call('api_createCharacter', ['Kapten Kartini', 'merchant']);
  const set = (k, v) => H.sql(`select game.cfg_set($1, $2)`, [k, v]), satu = async (q, a) => { const r = await H.sql(q, a || [P.id]); return (r.rows || r)[0]; };
  for (const [k, v] of [['S5aOpen', '1'], ['S5bOpen', '1'], ['S5cOpen', '1'], ['FiturPenguji', ''], ['S6aOpen', '1'], ['S6bOpen', '1']]) await set(k, v);
  await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, jsonb_build_object('tamat', true, 's70', 1)) on conflict (player_id, quest_id) do update set step = 70, data = excluded.data`, [P.id]);
  await H.sql(`select game.s5_pindah($1, 'seberang', 's5_p3'), game.s6_tabung_buat($1)`, [P.id]);
  await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's6', 53, '{"s28":1}')`, [P.id]);
  await H.sql(`update game.s6_tabung set jawab = case tabung when 'selatan' then '{2,5,7}'::int[] else '{1,3,6}'::int[] end, susun = '[[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7]]' where player_id = $1`, [P.id]);
  await H.sql(`update game.ships set condition = 37 where player_id = $1`, [P.id]);
  const lewat = () => H.sql(`delete from game.s6_jeda`), lihat = async () => (await P.call('api_s6', ['status'])).s6, pindah = (c) => H.sql(`select game.s5_pindah($1, 'seberang', $2)`, [P.id, c]);
  const lambang = async (n) => (await satu(`select game.s6_lambang($1) l`, [n])).l;

  // 54: ketiga petunjuk selatan, urut cincin; kode tabungnya tidak ikut dikirim
  let v = await lihat(); ok(v.d.n === 54 && v.sita && JSON.stringify(v.sisip) === JSON.stringify([await lambang(2), await lambang(5), await lambang(7)]), 'tiga petunjuk sesuai urutan cincin'); ok(!JSON.stringify(v).includes('selatan'), 'tanpa kode tabung');
  await tolak(P.call('api_s6', ['maju', 54, 'x']), 'muatan belum beres'); v = await P.call('api_s6', ['gagal', 54]); ok(v.s6.jeda > 590, 'gagal = jeda'); await lewat(); await P.call('api_s6', ['maju', 54, 'ok']);

  // 55: Palung
  await tolak(P.call('api_s6', ['maju', 55, 'ok']), 'masih di Kabutheim'); await pindah('s5_t3'); v = await P.call('api_s6', ['maju', 55, 'ok']); ok(v.s6.d.n === 56 && v.s6.d.c === 's5_p6' && v.s6.sisip === null, 'langkah 56 tanpa petunjuk');

  // 56-58: Glamorheim
  await pindah('s5_p6'); await P.call('api_s6', ['maju', 56, 'ok']); await tolak(P.call('api_s6', ['maju', 57, 'siapa']), 'pertanyaan lain tidak memajukan cerita'); ok((await lihat()).jeda === 0, 'dan tidak memasang jeda');
  v = await P.call('api_s6', ['maju', 57, 'mana']); ok(v.s6.d.n === 58 && v.s6.sisip === await lambang(3), 'petunjuk burung di pasir');
  await tolak(P.call('api_s6', ['maju', 58, 'ok']), 'kata belum tertebak'); v = await P.call('api_s6', ['sumur_tebak', 'q58', 'SETIA']); ok(!v.benar && !JSON.stringify(v).includes('KABAR'), 'kata tidak bocor'); v = await P.call('api_s6', ['sumur_tebak', 'q58', 'KABAR']); ok(v.benar, 'KABAR'); await P.call('api_s6', ['maju', 58, 'ok']);

  // 59: nama-nama, lalu tabung selatan
  await pindah('s5_t3'); ok(/terkunci/.test(await tolak(P.call('api_s6', ['maju', 59, 'ok']), 'tabung belum terbuka')), 'pesan tabung'); v = await P.call('api_s6', ['putar', 'selatan', [2, 5, 7]]); ok(v.benar === true, 'tabung selatan terbuka');
  v = await P.call('api_s6', ['maju', 59, 'ok']); ok(v.s6.data.item_sisik === true && v.s6.sita, 'Sisik Selatan, kapal masih disita'); ok((await satu(`select game.ship_legend($1) l`)).l === 'sepatu' && Number((await satu(`select condition c from game.ships where player_id = $1`)).c) === 37, 'data kapal asli belum disentuh');

  // 60: kapal kembali
  v = await P.call('api_s6', ['maju', 60, 'ok']); ok(v.gold === 1950000 && v.s6.step === 60 && v.s6.sita === false, 'hadiah bab 8, sita berakhir');
  const k = await satu(`select s.condition c, game.ship_legend($1) l, game.ship_locked($1) k, game.voy_decay_for_voyage($1) d from game.ships s where player_id = $1`); ok(Number(k.c) >= 100 && !k.l && !k.k && Number(k.d) > 0, 'kapal asli, utuh, dan berlaku aturan biasa lagi: ' + JSON.stringify(k));
  ok((await satu(`select game.s6_terkunci($1) t`)).t === true, 'titian masih tertutup');
  console.log('0240 lulus'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
