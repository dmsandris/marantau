// 0267: Saga 7 Tahap A. Pertanda -> gosip -> langkah 1-25. Tertutup untuk umum, hanya untuk yang tamat Saga 6; setoran, rupa, dan pertempuran tidak merugikan kapten.
const fs = require('fs'), path = require('path'), ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const tolak = async (p, m) => { try { await p; } catch (e) { return String(e.message); } ok(false, 'harus ditolak: ' + m); };
(async () => {
  const H = await require('./harness').create(), set = (k, v) => H.sql(`select game.cfg_set($1, $2)`, [k, v]), orang = async (n, k) => { const u = await H.user(n); await u.call('api_createCharacter', [k, 'merchant']); return u; };
  const P = await orang('s7_p', 'Kapten Langit'), B = await orang('s7_b', 'Kapten Belum'), G = await orang('s7_gm', 'Kapten GM'), T = await orang('s7_t', 'Kapten Penguji');
  for (const [k, v] of [['S5aOpen', '1'], ['S5bOpen', '1'], ['S5cOpen', '1'], ['S6aOpen', '1'], ['S6bOpen', '1'], ['FiturPenguji', ''], ['GmUsernames', 's7_gm'], ['KedaiOpen', '1']]) await set(k, v);
  ok((await H.sql(`select value from game.config where key = 'S7aOpen'`))[0].value === '0', 'bawaan: tertutup');
  for (const u of [P, B, G, T]) await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, '{"tamat":true,"s70":1}') on conflict (player_id, quest_id) do update set step = 70, data = excluded.data`, [u.id]);
  for (const [u, n] of [[P, 75], [B, 74], [T, 75]]) await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's6', $2, '{}')`, [u.id, n]);
  const pindah = (u, c) => H.sql(`select game.s5_pindah($1, $2, $3)`, [u.id, /^s5_/.test(c) ? 'seberang' : 'mare', c]), s7 = async u => ((await H.sql(`select game.s5_view($1) v`, [u.id]))[0].v || {}).s7;
  const layar = (u, dari, ke, i) => H.sql(`update game.player_location set city_id = $2, destination_city_id = $3, depart_at = now() - make_interval(secs => $4), arrive_at = now() + interval '5 minutes', pending_encounter = null where player_id = $1`, [u.id, dari, ke, i || 10]);
  const tiba = u => H.sql(`update game.player_location set arrive_at = now() - interval '1 second' where player_id = $1`, [u.id]);
  const maju = (u, n, j) => u.call('api_s7', ['maju', n, j || 'ok']), bebas = u => H.sql(`delete from game.s6_jeda where player_id = $1`, [u.id]);

  // gerbang
  ok(!(await s7(P)), 'gerbang tertutup'); await tolak(P.call('api_s7', ['status']), 'gerbang tertutup');
  await set('FiturPenguji', 's7_t'); ok(!(await s7(P)) && (await s7(T)).p === 0, 'hanya penguji');
  await set('S7aOpen', '1'); ok(!(await s7(B)), 'belum tamat Saga 6'); let v = await s7(P); ok(v.p === 0 && v.step === 0 && !v.d, 'belum ada langkah sebelum pertanda: ' + JSON.stringify(v));

  // pertanda: hanya di pelayaran Mare, satu pelayaran satu kali
  await pindah(P, 'sunda_empire'); await P.call('api_s7', ['pertanda']); ok((await s7(P)).p === 0, 'di dermaga tidak dihitung'); await tolak(maju(P, 1, 'tidak_ada'), 'cerita belum mulai');
  for (let i = 1; i <= 3; i++) { await layar(P, 'sunda_empire', 'joungjava', i * 20); await P.call('api_s7', ['pertanda']); const r = await P.call('api_s7', ['pertanda']); ok(r.s7.p === i, 'pertanda ke-' + i + ', ketukan ganda tidak dihitung: ' + r.s7.p); }
  await layar(P, 'sunda_empire', 'joungjava', 90); ok((await P.call('api_s7', ['pertanda'])).s7.p === 3, 'paling banyak tiga');
  v = await s7(P); ok(v.d && v.d.n === 1 && v.d.at === 'tavern', 'langkah 1 terbuka'); ok((await s7(T)).p === 0, 'pertanda milik sendiri, bukan milik semua');
  await tolak(maju(P, 1, 'tidak_ada'), 'lapau tidak bisa dibuka di tengah laut');

  // langkah 1: jawaban salah memasang jeda
  await pindah(P, 'joungjava'); let r = await maju(P, 1, 'tua'); ok(r.salah && r.s7.step === 0 && r.s7.jeda > 0, 'jawaban salah'); await tolak(maju(P, 1, 'tidak_ada'), 'masih jeda'); await bebas(P);
  await tolak(maju(P, 1, 'ngawur'), 'pilihan asing'); r = await maju(P, 1, 'tidak_ada'); ok(r.maju && r.s7.step === 1 && r.s7.p === 3, 'langkah 1');
  // langkah 2: di pelayaran berikutnya, atau di pelabuhan lain bila gamenya ditutup selama berlayar
  await tolak(maju(P, 2), 'belum berlayar'); await layar(P, 'joungjava', 'sunda_empire'); r = await P.call('api_s7', ['laut']); ok(r.s7.data.laut === true, 'jelaga terlihat'); r = await P.call('api_s7', ['gagal', 2]); ok(r.s7.jeda > 0, 'gagal = jeda'); await tolak(maju(P, 2), 'jeda'); await bebas(P);
  await pindah(P, 'joungjava'); r = await maju(P, 2); ok(r.s7.step === 2 && r.s7.data.item_gigi, 'langkah 2 di pelabuhan yang sama karena jelaganya sudah terlihat');
  // langkah 3-4 di Rantai Lama
  await tolak(maju(P, 3), 'salah kota'); await tolak(maju(P, 4), 'melompat'); await pindah(P, 'rantai_lama'); await tolak(maju(P, 3, 'x'), 'harus ok'); await maju(P, 3); await maju(P, 4);
  // langkah 5: setoran dicicil, tidak bisa lebih, tidak bisa hilang
  await tolak(P.call('api_s7', ['kirim', 5]), 'palka kosong'); await tolak(maju(P, 5), 'belum lengkap');
  const isi = (u, o) => Promise.all(Object.entries(o).map(([k, n]) => H.sql(`insert into game.inventory(player_id, item_id, qty) values ($1, $2, $3) on conflict (player_id, item_id) do update set qty = excluded.qty`, [u.id, k, n])));
  await isi(P, { besi: 25, beras: 230 }); r = await P.call('api_s7', ['kirim', 5]); ok(!r.maju && r.masuk.besi === 25 && r.masuk.beras === 200 && r.s7.step === 4, 'cicilan pertama: ' + JSON.stringify(r.masuk));
  ok(r.s7.kirim.find(k => k.id === 'besi').ada === 25 && r.s7.kirim.length === 6, 'catatan setoran'); ok((await H.sql(`select qty from game.inventory where player_id = $1 and item_id = 'beras'`, [P.id]))[0].qty === 30, 'kelebihan beras tetap di palka');
  await isi(P, { besi: 100, silk: 30, oli_hitam: 50, kayu_cendana: 30, emas: 10 }); r = await P.call('api_s7', ['kirim', 5]); ok(r.maju && r.masuk.besi === 15 && r.s7.step === 5, 'lengkap'); await tolak(P.call('api_s7', ['kirim', 5]), 'setoran kedua kali');
  ok((await H.sql(`select qty from game.inventory where player_id = $1 and item_id = 'besi'`, [P.id]))[0].qty === 85, 'besi hanya diambil secukupnya');
  for (const n of [6, 7, 8]) await maju(P, n);
  // Bab 2
  await tolak(maju(P, 9), 'salah kota'); await pindah(P, 'marie_regal'); await maju(P, 9);
  await tolak(maju(P, 10, 'tidak_ada'), 'tiga robot belum ditanya'); for (const k of ['ship', 'market']) await P.call('api_s7', ['robot', 10, k]); await tolak(P.call('api_s7', ['robot', 10, 'bank']), 'robot asing'); await tolak(maju(P, 10, 'tidak_ada'), 'kurang satu'); await P.call('api_s7', ['robot', 10, 'tavern']);
  r = await maju(P, 10, 'k11'); ok(r.salah, 'menuduh robot'); await bebas(P); await maju(P, 10, 'tidak_ada'); await maju(P, 11);
  await tolak(maju(P, 12), 'lukisannya di TooGood'); await pindah(P, 'toogood'); await maju(P, 12); await pindah(P, 'marie_regal'); for (let n = 13; n <= 18; n++) r = await maju(P, n); ok(r.s7.data.item_flux && r.s7.step === 18, 'flux di tangan');
  // langkah 19: pasti dicegat di jalan ke Rantai Lama, tiga ronde, tanpa kerugian
  await tolak(maju(P, 19), 'belum berlayar'); const enc = async (u, c) => (await H.sql(`select game.voy_roll_encounter($1, $2) e`, [u.id, c]))[0].e;
  ok(!((await enc(P, 'joungjava')) || {}).s7langit && !((await enc(T, 'rantai_lama')) || {}).s7langit, 'hanya kapten ini, hanya ke Rantai Lama');
  await H.sql(`update game.players set gold = 5000 where player_id = $1`, [P.id]); await layar(P, 'marie_regal', 'rantai_lama'); await tiba(P); let st = await P.call('api_getGameState'); ok(st.voyage.encounterPending && st.voyage.encounter.s7langit && st.voyage.encounter.shipLook.khusus === 'airship_gelap', 'dicegat: ' + JSON.stringify(st.voyage).slice(0, 200));
  const kond = async () => (await H.sql(`select condition, (select gold from game.players p where p.player_id = s.player_id) gold from game.ships s where player_id = $1`, [P.id]))[0], k0 = await kond();
  await tolak(P.call('api_resolveCombat', ['bribe']), 'tidak bisa disuap'); r = await P.call('api_resolveCombat', ['fire']); ok(r.ongoing && r.encounter.round === 2 && r.encounter.enemyHp === 9000, 'ronde 1'); r = await P.call('api_resolveCombat', ['flee']); ok(r.ongoing && r.encounter.round === 3, 'ronde 2'); const k1 = await kond(); ok(String(k1.condition) === String(k0.condition), 'lambung utuh selama tiga ronde');
  r = await P.call('api_resolveCombat', ['reload']); ok(r.result === 'usai' && r.s7langit && r.s7.data.langit, 'usai: ' + JSON.stringify(r).slice(0, 300)); st = await P.call('api_getGameState'); ok(st.city.CityId === 'rantai_lama' && !st.voyage.inTransit && Number((await kond()).gold) === 5000, 'merapat di Rantai Lama, gold utuh');
  await layar(P, 'joungjava', 'rantai_lama'); ok(!((await enc(P, 'rantai_lama')) || {}).s7langit, 'hanya sekali'); await pindah(P, 'rantai_lama'); await maju(P, 19); await maju(P, 20);
  // langkah 21: semua rupa dilepas tapi tetap dimiliki
  const daftar = async u => (await u.call('api_kedai', ['daftar'])).kedai; ok(!(await daftar(P)).items.some(i => i.id === 'bentuk_airship'), 'rupa belum terlihat'); await tolak(P.call('api_kedai', ['beli', 'bentuk_airship']), 'tidak dijual');
  const lama = (await H.sql(`select id, slot from game.kd_items where rak = 'rupa' and active and req is null and slot in ('layar', 'lambung') order by slot, sort, id`)); const dua = ['layar', 'lambung'].map(s => lama.find(x => x.slot === s));
  for (const x of dua) { await H.sql(`select game.kd_grant($1, $2, 1, 'uji')`, [P.id, x.id]); await P.call('api_kedai', ['pasang', x.id]); }
  r = await maju(P, 21); ok(r.rupa === 'bentuk_airship', 'langkah 21'); let kd = await daftar(P); ok(JSON.stringify(kd.equipped) === '{"bentuk":"bentuk_airship"}', 'hanya airship terpasang: ' + JSON.stringify(kd.equipped)); ok(dua.every(x => kd.items.find(i => i.id === x.id).qty === 1) && kd.items.some(i => i.id === 'bentuk_airship' && i.qty === 1), 'rupa lama tetap milik kapten');
  await P.call('api_kedai', ['pasang', dua[0].id]); ok(!(await daftar(T)).items.some(i => i.id === 'bentuk_airship'), 'kapten lain tidak melihatnya');
  // langkah 22-23: dinilai server, dengan jeda sendiri
  await tolak(maju(P, 22), 'tali belum dijalin'); await H.sql(`update game.config set value = '0' where key = 'S5MgJedaMs'`); await H.sql(`insert into game.config(key, value) values ('S5MgJedaMs', '0') on conflict (key) do update set value = '0'`);
  await tolak(P.call('api_mg_start', ['tali', 'quest', 'layar', '723']), 'langkah lain'); await tolak(T.call('api_mg_start', ['tali', 'quest', 'layar', '722']), 'kapten lain');
  let m = await P.call('api_mg_start', ['tali', 'quest', 'layar', '722']); r = await P.call('api_mg_finish', [m.session_id, { jalur: [] }]); ok(r.status === 'lost' && r.efek.jeda > 0, 'kalah = jeda walau Saga 6 sudah tamat: ' + JSON.stringify(r)); ok((await s7(P)).jeda > 0, 'jeda terlihat di kartu'); await tolak(P.call('api_mg_start', ['tali', 'quest', 'layar', '722']), 'masih jeda'); await bebas(P);
  const menang = async (kind, preset, n) => { m = await P.call('api_mg_start', [kind, 'quest', preset, String(700 + n)]); await H.sql(`select game.s6_mg_menang($1, s) from game.mg_session s where id = $2`, [P.id, m.session_id]); ok((await s7(P)).data['mg' + n], 'menang ' + kind); await maju(P, n); };
  await menang('tali', 'layar', 22); await menang('batu', 'geladak', 23); await maju(P, 24); r = await maju(P, 25); ok(r.s7.step === 25 && !r.s7.d && r.s7.data.item_halaman, 'Tahap A selesai: ' + JSON.stringify(r.s7).slice(0, 200)); await tolak(maju(P, 26), 'belum ada langkah 26');
  ok(Number((await kond()).gold) === 5000, 'tahap ini tidak memberi gold');

  // di Seberang ceritanya berhenti
  await H.sql(`update game.player_quests set step = 5 where player_id = $1 and quest_id = 's7'`, [P.id]); await pindah(P, 's5_p1'); ok(/Mare/.test(await tolak(maju(P, 6), 'di seberang')), 'cerita menunggu di Mare');

  // GM
  await tolak(P.call('api_s7', ['gm_status']), 'bukan GM'); ok(!(await s7(G)), 'GM yang belum tamat Saga 6 juga belum punya cerita'); r = await G.call('api_s7', ['gm_langkah', 19]); ok(r.s7.d.n === 19 && r.s7.data.item_flux && !r.s7.data.langit && (await H.sql(`select game.current_city($1) c`, [G.id]))[0].c === 'marie_regal', 'GM melompat ke 19: ' + JSON.stringify(r.s7));
  r = await G.call('api_s7', ['gm_langkah', 22]); ok(r.s7.d.n === 22 && r.s7.data.langit, 'GM ke 22'); r = await G.call('api_s7', ['gm_pertanda', 0]); ok(r.s7.p === 0 && r.s7.step === 0 && !r.s7.d, 'GM mengulang pertanda'); r = await G.call('api_s7', ['gm_langkah', 26]); ok(!r.s7.d && r.gm.kapten.length >= 1, 'GM ke ujung'); await tolak(G.call('api_s7', ['gm_langkah', r.gm.ada + 2]), 'di luar batas');
  await G.call('api_s7', ['gm_gerbang', '0']); ok(!(await s7(P)) && (await s7(T)), 'gerbang ditutup lagi: hanya penguji');
  // berkas diulang sendirian: tidak memanggil dirinya sendiri, ubahan GM bertahan
  await G.call('api_s7', ['gm_gerbang', '1']); await H.db.exec(fs.readFileSync(path.join(__dirname, '..', 'supabase/migrations/0267-s7-tahap-a.sql'), 'utf8')); ok((await s7(P)).step === 5, 'berkas diulang');
  console.log('0267 lulus'); process.exit(0);
})().catch(e => { console.error('GAGAL:', String(e.stack || e.message || e).slice(0, 1500)); process.exit(1); });
