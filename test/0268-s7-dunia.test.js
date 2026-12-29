// 0268: Saga 7 Tahap B, fondasi. Dunia ketiga terkunci rapat dari Mare, data kapten utuh, pintu darurat selalu membawa pulang.
const fs = require('fs'), path = require('path'), ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const tolak = async (p, m) => { try { await p; } catch (e) { return String(e.message); } ok(false, 'harus ditolak: ' + m); };
(async () => {
  const H = await require('./harness').create(), set = (k, v) => H.sql(`select game.cfg_set($1, $2)`, [k, v]), satu = async (q, p) => (await H.sql(q, p))[0], orang = async (n, k) => { const u = await H.user(n); await u.call('api_createCharacter', [k, 'merchant']); return u; };
  const P = await orang('s7b_p', 'Kapten Hilang'), G = await orang('s7b_gm', 'Kapten GM');
  for (const [k, v] of [['S5aOpen', '1'], ['S5bOpen', '1'], ['S5cOpen', '1'], ['S6aOpen', '1'], ['S6bOpen', '1'], ['S7aOpen', '1'], ['FiturPenguji', ''], ['GmUsernames', 's7b_gm']]) await set(k, v);
  for (const u of [P, G]) { await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, '{"tamat":true,"s70":1}') on conflict (player_id, quest_id) do update set step = 70, data = excluded.data`, [u.id]); await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's6', 75, '{}'), ($1, 's7p', 3, '{}'), ($1, 's7', 25, '{}')`, [u.id]); }
  const lihat = async u => (await satu(`select game.s5_view($1) v`, [u.id])).v, lok = u => satu(`select city_id, destination_city_id from game.player_location where player_id = $1`, [u.id]), dunia = async u => (await satu(`select game.s5_dunia($1) d`, [u.id])).d;
  ok((await satu(`select value from game.config where key = 'S7bOpen'`)).value === '0', 'bawaan: tertutup');

  // rahasia dari luar
  ok(!JSON.stringify(await P.call('api_getGameState', [null])).includes('Zunglaland') && !JSON.stringify(await P.call('api_getCities', [])).includes('s5_h'), 'pulaunya tidak terlihat dari Mare');
  ok(Number((await satu(`select count(*) n from game.market where city_id like 's5\\_h%'`)).n) === 0, 'tidak ada pasar'); await tolak(P.call('api_s7', ['sapa', 'crumb']), 'menyapa dari Mare'); await tolak(P.call('api_setSail', ['s5_h1']), 'berlayar langsung dari Mare');

  // masuk: kota asal dicatat, Mare terkunci, harta utuh
  await H.sql(`select game.s5_pindah($1, 'mare', 'rantai_lama')`, [P.id]); await H.sql(`update game.players set gold = 12345 where player_id = $1`, [P.id]);
  await H.sql(`insert into game.kd_owned(player_id, item_id, qty) values ($1, 'bentuk_airship', 1) on conflict do nothing`, [P.id]); await H.sql(`insert into game.kd_loadout(player_id, equipped) values ($1, '{"layar":"layar_batik"}') on conflict (player_id) do update set equipped = excluded.equipped`, [P.id]);
  await H.sql(`insert into game.inventory(player_id, item_id, qty) values ($1, 'sugar', 7) on conflict (player_id, item_id) do update set qty = 7`, [P.id]);
  const titian = await satu(`select cross_day, cross_n from game.s5_state where player_id = $1`, [P.id]);
  await H.sql(`select game.s7_pindah($1, 's5_h1')`, [P.id]); let v = await lihat(P);
  ok(v.dunia === 'seberang' && v.s7.hilang === true && v.kota.length === 1 && v.kota[0].CityId === 's5_h1' && v.buka.join() === 's5_h1', 'kapten di Atlantis: ' + JSON.stringify(v).slice(0, 300));
  ok(v.s7.babak.join() === '1,1,1' && v.s7.kenal.length === 0 && !v.papan && !v.cegat, 'babak pertama, belum kenal siapa pun'); ok(JSON.stringify(await satu(`select cross_day, cross_n from game.s5_state where player_id = $1`, [P.id])) === JSON.stringify(titian), 'jatah titian tidak tersentuh');
  const izin = async f => { await H.sql(`select set_config('request.jwt.claim.sub', $1, false), set_config('request.path', $2, false)`, [P.id, '/rest/v1/rpc/' + f]); try { await H.sql(`select public.mt_pre_request()`); return true; } catch (e) { return false; } };
  for (const f of ['api_buy', 'api_bank', 'api_kedai', 'api_bursa', 'api_kongsi', 'api_warehouse']) ok(!(await izin(f)), f + ' terkunci'); for (const f of ['api_s7', 'api_getgamestate', 'api_getcargo', 'api_setsail', 'api_pollvoyage', 'api_mpchat', 'api_mg_start']) ok(await izin(f), f + ' tetap jalan'); await H.sql(`select set_config('request.path', '', false)`);
  ok((await satu(`select c, sea, dest from game.mp_presence where player_id = $1`, [P.id])).c === '', 'pemain lain tidak melihat namanya di pulau rahasia');
  const vis = (await satu(`select game.ship_visual($1) v`, [P.id])).v; ok(vis.kd.bentuk === 'bentuk_airship' && !vis.legend, 'kapalnya airship: ' + JSON.stringify(vis.kd)); ok((await satu(`select equipped from game.kd_loadout where player_id = $1`, [P.id])).equipped.layar === 'layar_batik', 'rupa yang terpasang tidak diubah');
  await tolak(P.call('api_setSail', ['sunda_empire']), 'pulang lewat Set Sail'); await tolak(P.call('api_setSail', ['s5_p1']), 'ke Asgard'); await tolak(P.call('api_setSail', ['s5_h3']), 'pulau yang belum terbuka');
  await tolak(P.call('api_s5', ['pulang']), 'pintu titian'); await tolak(P.call('api_s7', ['gm_pulang']), 'pintu GM untuk pemain biasa'); await tolak(P.call('api_s7', ['gm_pulau', 's5_h2']), 'pintu GM untuk pemain biasa');

  // sapaan: hanya penghuni pulau ini, dicatat sekali
  let r = await P.call('api_s7', ['sapa', 'crumb']); ok(r.baru && r.s7.kenal.join() === 'crumb', 'kenalan pertama'); r = await P.call('api_s7', ['sapa', 'crumb']); ok(!r.baru && r.s7.kenal.length === 1, 'tidak dihitung dua kali'); await tolak(P.call('api_s7', ['sapa', 'mande']), 'penghuni pulau lain'); await tolak(P.call('api_s7', ['sapa', 'ngawur']), 'bukan penghuni');
  const W = (await satu(`select game.s7_warga() w`)).w; ok(W.s5_h1.length === 25 && W.s5_h2.length === 17 && W.s5_h3.length === 20 && new Set([].concat(...Object.values(W))).size === 62, 'enam puluh dua penghuni');

  // pulau dan babak ucapan mengikuti cerita
  const langkah = n => H.sql(`update game.player_quests set step = $2 where player_id = $1 and quest_id = 's7'`, [P.id, n]);
  for (const [n, b, k] of [[26, '1,1,1', 's5_h1'], [38, '2,1,1', 's5_h2'], [46, '2,2,1', 's5_h2'], [50, '2,2,1', 's5_h3'], [60, '2,2,2', 's5_h3'], [64, '2,2,2', 's5_h2,s5_h3'], [66, '2,3,2', 's5_h1,s5_h2,s5_h3'], [74, '3,3,3', 's5_h1,s5_h2,s5_h3']]) { await langkah(n); const q = await satu(`select game.s7_babak($1) b, game.s5_buka($1) k`, [P.id]); ok(q.b.join() === b && q.k.join() === k, `langkah ${n}: ${q.b} / ${q.k}`); }
  // berlayar antar pulau: tidak dicegat, tidak aus, tiba dengan kapal pulih
  await H.sql(`update game.ships set condition = 40 where player_id = $1`, [P.id]); await P.call('api_setSail', ['s5_h3']); ok((await lok(P)).destination_city_id === 's5_h3', 'berangkat'); await tolak(P.call('api_s7', ['sapa', 'crumb']), 'menyapa di tengah jalan');
  await H.sql(`update game.player_location set arrive_at = now() - interval '1 second' where player_id = $1`, [P.id]); const t = await P.call('api_pollVoyage', []); ok(!(t.voyage || {}).encounter && (await lok(P)).city_id === 's5_h3', 'tiba tanpa dicegat');
  const kon = await satu(`select s.condition c, game.voy_max_cond($1) m from game.ships s where player_id = $1`, [P.id]); ok(Number(kon.c) === Number(kon.m), 'kapal pulih: ' + JSON.stringify(kon)); await langkah(25);

  ok(Number((await satu(`select gold from game.players where player_id = $1`, [P.id])).gold) === 12345 && /Angin di atas sana/.test((await satu(`select message from game.player_log where player_id = $1 order by id desc limit 1`, [P.id])).message), 'tidak ada kejadian laut Mare di jalan');
  // runtunan harian beku, dan pencatatannya tidak menghidupkan runtunan yang sudah putus
  const hari = (await satu(`select game.hr_today()::text d`)).d, geser = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10), beku = async (m, k, last, hr) => { await H.sql(`update game.s5_state set data = (data - 's7keluar') || $2::jsonb where player_id = $1`, [P.id, JSON.stringify(Object.assign({ s7masuk: m }, k ? { s7keluar: k } : {}))]); return (await satu(`select game.s7_beku($1, $2::date, $3::date)::text d`, [P.id, last, hr])).d; };
  ok(await beku(geser(hari, -9), null, geser(hari, -10), hari) === geser(hari, -1), 'masih di sana: beku'); ok(await beku(geser(hari, -9), geser(hari, -2), geser(hari, -9), geser(hari, -2)) === geser(hari, -3), 'hari kepulangan bisa langsung dilanjutkan'); ok(await beku(geser(hari, -9), geser(hari, -5), geser(hari, -9), hari) === geser(hari, -6), 'sesudah pulang tidak beku lagi'); ok(await beku(geser(hari, -9), null, geser(hari, -20), hari) === geser(hari, -20), 'runtunan lama tetap putus');

  // gerbang ditutup GM saat kapten di sana: dunianya tetap terkirim, dan pintu darurat membawanya pulang dengan harta utuh
  await set('S7aOpen', '0'); v = await lihat(P); ok(v.dunia === 'seberang' && v.s7.hilang && v.kota.some(k => k.CityId === 's5_h3'), 'tetap tahu ia di mana'); await set('S7aOpen', '1');
  ok(/tidak ditemukan/.test(await tolak(G.call('api_s7', ['gm_pulang', 'siapa_ini']), 'kapten asing')), 'pesan jelas'); r = await G.call('api_s7', ['gm_status']); ok(r.gm.diHilang.length === 1 && r.gm.diHilang[0].u === 's7b_p' && r.gm.bukaB === '0', 'GM melihat siapa yang di sana');
  r = await G.call('api_s7', ['gm_pulang', 'S7B_P']); ok(r.gm.diHilang.length === 0 && await dunia(P) === 'mare' && (await lok(P)).city_id === 'rantai_lama', 'pulang ke kota asal'); v = await lihat(P); ok(v.dunia === 'mare' && !v.s7.hilang && !v.kota, 'layar Mare kembali');
  ok(Number((await satu(`select gold from game.players where player_id = $1`, [P.id])).gold) === 12345 && (await satu(`select qty from game.inventory where player_id = $1 and item_id = 'sugar'`, [P.id])).qty === 7 && (await satu(`select game.ship_visual($1) v`, [P.id])).v.kd.layar === 'layar_batik', 'emas, muatan, dan rupa utuh');
  ok((await satu(`select game.s7_kenal($1) k`, [P.id])).k.crumb && await tolak(G.call('api_s7', ['gm_pulang', 's7b_p']), 'sudah pulang'), 'kenalan tidak hilang');

  // alat GM: hanya akunnya sendiri, semua pulau, babak bisa dipilih
  await H.sql(`select game.s5_pindah($1, 'mare', 'joungjava')`, [G.id]); await tolak(G.call('api_s7', ['gm_pulau', 'sunda_empire']), 'bukan pulau Saga 7'); r = await G.call('api_s7', ['gm_pulau', 's5_h2']); ok(r.gm.pulau === 's5_h2' && (await lihat(G)).buka.length === 3 && await dunia(P) === 'mare', 'GM di Zunglaland');
  await G.call('api_s7', ['gm_pulau', 's5_h3']); r = await G.call('api_s7', ['gm_babak', 3]); ok(r.s7.babak.join() === '3,3,3', 'babak dipilih'); r = await G.call('api_s7', ['gm_babak', 0]); ok(r.s7.babak.join() === '1,1,1', 'kembali ikut cerita'); await G.call('api_s7', ['gm_gerbang_b', '1']); ok((await satu(`select value from game.config where key = 'S7bOpen'`)).value === '1', 'gerbang');
  await G.call('api_s7', ['gm_babak', 2]); r = await G.call('api_s7', ['gm_pulang']); ok(!r.gm.hilang && (await lok(G)).city_id === 'joungjava' && !(await satu(`select data from game.s5_state where player_id = $1`, [G.id])).data.s7babak, 'GM pulang, sisa ujinya bersih');

  // aman diulang: sendirian, bersama 0267, dan tidak menimpa sakelar
  const ulang = f => H.db.exec(fs.readFileSync(path.join(__dirname, '../supabase/migrations', f), 'utf8')); await H.sql(`select game.s7_pindah($1, 's5_h1')`, [P.id]);
  for (const urut of [['0268-s7-dunia.sql'], ['0267-s7-tahap-a.sql', '0268-s7-dunia.sql'], ['0268-s7-dunia.sql']]) { for (const f of urut) await ulang(f); v = await lihat(P); ok(v.s7.hilang && v.s7.step === 25 && v.s7.kenal.includes('crumb') && (await satu(`select game.ship_visual($1) v`, [P.id])).v.kd.bentuk === 'bentuk_airship', 'sesudah diulang ' + urut + ' ' + JSON.stringify(v.s7).slice(0, 300)); r = await P.call('api_s7', ['sapa', 'quill']); ok(r.s7.kenal.includes('quill'), 'masih bekerja'); }
  ok((await satu(`select value from game.config where key = 'S7bOpen'`)).value === '1', 'sakelar tidak ditimpa'); await H.sql(`select game.s7_pulangkan($1)`, [P.id]); ok(await dunia(P) === 'mare', 'pulang');
  // Asgard tidak berubah
  await H.sql(`select game.s5_pindah($1, 'seberang', 's5_p1')`, [P.id]); v = await lihat(P); ok(v.dunia === 'seberang' && !v.s7.hilang && v.buka.includes('s5_p1') && !v.buka.some(k => /_h/.test(k)), 'Asgard seperti biasa');
  console.log('0268-s7-dunia lulus'); process.exit(0);
})().catch(e => { console.error('GAGAL:', String(e.stack || e).slice(0, 900)); process.exit(1); });
