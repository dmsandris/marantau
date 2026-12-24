// 0235: S6 Bab 3. Empat ujung dunia terbuka berurutan dan bisa dilayari, teka-teki + tempaan, napas utara, pencegatan dua raksasa, hadiah.
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const tolak = async (p, m) => { try { await p; } catch (e) { return String(e.message); } ok(false, 'harus ditolak: ' + m); };
const LAMBANG = ['kapal', 'matahari', 'burung', 'ikan', 'pohon', 'gunung', 'tanduk', 'tangan'];
(async () => {
  const H = await require('./harness').create();
  const P = await H.user('s6_fitri'); await P.call('api_createCharacter', ['Kapten Fitri', 'merchant']);
  const L = await H.user('s6_gani'); await L.call('api_createCharacter', ['Kapten Gani', 'merchant']);
  await H.sql(`select game.cfg_set('S5aOpen', '1'), game.cfg_set('S5bOpen', '1'), game.cfg_set('S5cOpen', '1'), game.cfg_set('S5MgJedaMs', '0'), game.cfg_set('FiturPenguji', ''), game.cfg_set('S6aOpen', '1'), game.cfg_set('S5MonsterChance', '0'), game.cfg_set('S6JedaHari', '0')`);
  for (const u of [P, L]) await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, jsonb_build_object('tamat', true, 's70', 1)) on conflict (player_id, quest_id) do update set step = 70, data = excluded.data`, [u.id]);
  const pindah = (u, c) => H.sql(`select game.s5_pindah($1, 'seberang', $2)`, [u.id, c]);
  const lewat = () => H.sql(`delete from game.s6_jeda`);
  const buka = async u => (await H.sql(`select game.s5_buka($1) b`, [u.id]))[0].b.filter(x => /^s5_t[4-7]$/.test(x)).join();
  const kota = async () => (await H.sql(`select city_id from game.player_location where player_id = $1`, [P.id]))[0].city_id;
  await H.sql(`select game.s6_tabung_buat($1)`, [P.id]);
  await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's6', 18, '{}')`, [P.id]);

  // kota baru: tersembunyi, tanpa pasar, tidak bocor ke daftar kota umum
  ok(Number((await H.sql(`select count(*) n from game.market where city_id in ('s5_t4','s5_t5','s5_t6','s5_t7')`))[0].n) === 0, 'tidak punya pasar');
  ok(!/Ujung (Fajar|Angin|Dalam|Dingin)/.test(JSON.stringify((await H.sql(`select game.cities_json() c`))[0].c)), 'tidak bocor ke daftar kota');

  // 19: teka-teki lalu tempa
  await pindah(P, 's5_p6'); await pindah(L, 's5_p6'); ok(await buka(P) === '', 'belum terbuka');
  await tolak(P.call('api_s6', ['maju', 19, 'ok']), 'tanpa jawaban');
  let v = await P.call('api_s6', ['maju', 19, 'angin']); ok(v.salah && v.s6.jeda > 590 && v.s6.step === 18, 'salah = jeda'); await lewat();
  v = await P.call('api_s6', ['gagal', 19]); ok(v.s6.jeda > 590, 'tempaan retak = jeda'); await lewat();
  v = await P.call('api_s6', ['maju', 19, 'sunyi']); ok(v.s6.step === 19 && v.s6.data.item_lentera === true && !('benar' in v.s6.d), 'lentera didapat');

  // 20-22: tiap ujung terbuka sesudah langkah sebelumnya, dan benar-benar bisa dilayari
  const berlayar = async c => {
    await P.call('api_setSail', [c]); await H.sql(`update game.player_location set depart_at = now() - interval '90 seconds', arrive_at = now() - interval '1 second' where player_id = $1`, [P.id]);
    await P.call('api_pollVoyage', []); ok(await kota() === c, 'tiba di ' + c + ': ' + await kota());
  };
  const urut = ['s5_t4', 's5_t5', 's5_t6', 's5_t7'];
  for (let i = 0; i < 4; i++) {
    ok(await buka(P) === urut.slice(0, i + 1).join(), 'terbuka sampai ' + urut[i] + ': ' + await buka(P));
    if (i < 3) await tolak(P.call('api_setSail', [urut[i + 1]]), 'ujung berikutnya belum terbuka');
    await berlayar(urut[i]);
    if (i < 3) { v = await P.call('api_s6', ['maju', 20 + i, 'ok']); ok(v.s6.step === 20 + i, 'langkah ' + (20 + i)); }
  }
  ok(await buka(L) === '', 'kapten lain tidak ikut terbuka'); await tolak(L.call('api_setSail', ['s5_t4']), 'kapten lain tidak bisa ke sana');

  // 23: lima denyut
  const s = await P.call('api_mg_start', ['listen', 'quest', 'napas_utara', '23']), p = s.params; ok(p.rupa === 'napas_utara' && p.beats === 5 && p.interval_ms === 2600, 'napas utara: ' + JSON.stringify(p));
  await H.sql(`update game.mg_session set issued_ms = issued_ms - 60000 where id = $1`, [s.session_id]);
  const taps = []; for (let i = 0; i < 4; i++) taps.push({ t_ms: 6000 + i * p.interval_ms });
  v = await P.call('api_mg_finish', [s.session_id, { dir_answers: [{ d: p.target, t_ms: 3000 }], t0_ms: 6000, taps }]); ok(v.status === 'won' && v.efek.siap, 'napas menang: ' + JSON.stringify(v));
  await P.call('api_s6', ['maju', 23, 'ok']);

  // 24: dua raksasa
  await P.call('api_setSail', ['s5_p6']); let c = (await H.sql(`select game.s5_sdata($1) -> 'cegat' c`, [P.id]))[0].c; ok(c && c.n === 624 && c.preset === 'dua_raksasa', 'pencegatan terpasang');
  await H.sql(`update game.player_location set depart_at = now() - interval '90 seconds', arrive_at = now() - interval '1 second' where player_id = $1`, [P.id]);
  await H.sql(`update game.s5_state set data = jsonb_set(data, '{cegat,at}', '0') where player_id = $1`, [P.id]);
  const w = await P.call('api_mg_start', ['wave', 'encounter', 'dua_raksasa', '624']); ok(w.params.kejar === 'laga' && w.params.dur === 38000 && w.params.course.length > 10, 'preset laga');
  await H.sql(`update game.mg_session set params = params || '{"course":[]}', issued_ms = issued_ms - 60000 where id = $1`, [w.session_id]);
  v = await P.call('api_mg_finish', [w.session_id, { taps: [] }]); ok(v.status === 'won', 'lolos dari laga'); await P.call('api_pollVoyage', []); ok(await kota() === 's5_p6', 'tiba di Glamorheim');

  // 25-26
  await P.call('api_s6', ['maju', 25, 'ok']); await pindah(P, 's5_p5'); v = (await P.call('api_s6', ['status'])).s6;
  const jw = (await H.sql(`select jawab from game.s6_tabung where player_id = $1 and tabung = 'barat'`, [P.id]))[0].jawab; ok(v.sisip === LAMBANG[jw[2]], 'petunjuk cawan');
  v = await P.call('api_s6', ['maju', 26, 'ok']); ok(v.gold === 1200000 && v.s6.data.item_hikayat === true, 'hadiah bab 3'); ok(await buka(P) === urut.join(), 'keempat ujung tetap terbuka');
  await H.sql(`select game.cfg_set('S6aOpen', '0')`); ok(await buka(P) === '', 'gerbang ditutup: ujung dunia ikut tertutup');
  console.log('OK 0235-s6-bab3');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
