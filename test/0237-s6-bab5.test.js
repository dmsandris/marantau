// 0237: S6 Bab 5. Kapal disita tanpa menyentuh datanya, sel, Sampan Sepatu yang tidak pernah bertempur, patroli dan intai, pintu darurat GM.
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const tolak = async (p, m) => { try { await p; } catch (e) { return String(e.message); } ok(false, 'harus ditolak: ' + m); };
(async () => {
  const H = await require('./harness').create();
  const P = await H.user('s6_ira'); await P.call('api_createCharacter', ['Kapten Ira', 'merchant']);
  const G = await H.user('s6_gmku'); await G.call('api_createCharacter', ['Kapten GM', 'merchant']);
  const set = (k, v) => H.sql(`select game.cfg_set($1, $2)`, [k, v]);
  for (const [k, v] of [['S5aOpen', '1'], ['S5bOpen', '1'], ['S5cOpen', '1'], ['S5MgJedaMs', '0'], ['FiturPenguji', ''], ['S6aOpen', '1'], ['S6bOpen', '1'], ['S5MonsterChance', '100'], ['GmUsernames', 's6_gmku'], ['S6Patroli', '0'], ['S6PatroliKadet', '0'], ['S6SampanIntai', '0']]) await set(k, v);
  for (const u of [P, G]) {
    await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, jsonb_build_object('tamat', true, 's70', 1)) on conflict (player_id, quest_id) do update set step = 70, data = excluded.data`, [u.id]);
    await H.sql(`select game.s5_pindah($1, 'seberang', 's5_p5'), game.s6_tabung_buat($1)`, [u.id]);
    await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's6', 33, '{"s28":1}')`, [u.id]);
  }
  const baris = async (q, p) => (await H.sql(q, p || [P.id]))[0], lewat = () => H.sql(`delete from game.s6_jeda`);
  const kapal = async () => JSON.stringify([await baris(`select to_jsonb(s) - 'updated_at' j from game.ships s where player_id = $1`), await baris(`select ship_look l, archetype a from game.players where player_id = $1`), await H.sql(`select to_jsonb(c) j from game.inventory c where player_id = $1 order by 1::text`, [P.id])]);
  const rupa = async () => (await baris(`select game.ship_visual($1) v`)).v;
  await H.sql(`update game.ships set condition = 77 where player_id = $1`, [P.id]); const awal = await kapal();
  ok(!(await rupa()).rantai && (await rupa()).legend == null, 'sebelum disita: rupa sendiri');

  // 34 selesai: dibawa ke sel, kapal dirantai, datanya sama persis
  let v = await P.call('api_s6', ['maju', 34, 'ok']); ok(v.s6.sita && v.s6.sel && v.s6.d.n === 35, 'disita dan di sel'); ok((await baris(`select city_id c from game.player_location where player_id = $1`)).c === 's5_p4', 'dibawa ke Folkbarakk');
  ok((await rupa()).rantai === true && (await rupa()).legend == null, 'kapal tampak dirantai'); ok(await kapal() === awal, 'data kapal tidak disentuh');
  ok(/terkunci/.test(await tolak(P.call('api_setSail', ['s5_p3']), 'berlayar dari sel')), 'pesan sel');
  // RPC yang menyentuh kapal ditolak di pre-request, yang lain tetap boleh
  const pra = async (fn) => { await P.call('api_ping', []).catch(() => { }); let w = null; await H.sql(`select set_config('request.path', $1, false)`, ['/rpc/' + fn]); try { await H.sql('select public.mt_pre_request()'); } catch (e) { w = String(e.message); } await H.sql(`select set_config('request.path', '', false)`); return w || ''; };
  for (const fn of ['api_shipupgrade', 'api_repairship', 'api_saveshiplook', 'api_asgard']) ok(/dirantai/.test(await pra(fn)), 'ditolak: ' + fn); ok(await pra('api_getcargo') === '', 'palka tetap boleh dilihat');

  // 35-39
  ok(v.s6.d.c === 's5_p4' && !!v.s6.sisip, 'petunjuk selimut'); v = await P.call('api_s6', ['maju', 35, 'ok']);
  await tolak(P.call('api_s6', ['maju', 36, 'kalah']), 'susun belum selesai'); v = await P.call('api_s6', ['gagal', 36]); ok(v.s6.jeda > 590, 'susun gagal = jeda'); await lewat(); await P.call('api_s6', ['maju', 36, 'ok']);
  const s = await P.call('api_mg_start', ['tupai', 'quest', 'pesan', '37']); ok(s.params.kata.join(' ').includes('Cari') && s.params.banyak === 8 && !s.params.rahasia, 'soal pesan: ' + JSON.stringify(s.params).slice(0, 200));
  const coret = (await H.sql(`select game.s6_bumbu('pesan') b`))[0].b.map((q, i) => q[1] ? i : -1).filter((i) => i >= 0);
  ok((await H.sql(`select game.s6_bumbu('pesan') b`))[0].b.filter((q) => !q[1]).map((q) => q[0]).join(' ') === 'Mereka tidak marah Cari apa yang ia janjikan', 'pesan aslinya utuh');
  await H.sql(`update game.mg_session set issued_ms = issued_ms - 20000 where id = $1`, [s.session_id]);
  const f = await P.call('api_mg_finish', [s.session_id, { coret }]); ok(f.status === 'won', 'pesan aslinya diterima: ' + JSON.stringify(f));
  await P.call('api_s6', ['maju', 37, 'ok']); await tolak(P.call('api_s6', ['maju', 38, 'ok']), 'belum melempar'); const k = await P.call('api_mg_start', ['kadet', 'quest', 'sel', '38']); ok(!!k.params, 'soal tombak');
  await H.sql(`update game.player_quests set data = data || '{"mg38":"uji"}' where player_id = $1 and quest_id = 's6'`, [P.id]); await P.call('api_s6', ['maju', 38, 'ok']);
  await tolak(P.call('api_s6', ['maju', 39, 'ok']), 'tanpa pilihan'); v = await P.call('api_s6', ['maju', 39, 'tinggal']); ok(v.s6.data.pilih39 === 'tinggal' && v.s6.sel, 'pilihan kadet, masih di dok');
  ok(/Dayung/.test(await tolak(P.call('api_setSail', ['s5_p3']), 'berlayar dari dok')), 'pesan dok');
  v = await P.call('api_s6', ['maju', 40, 'ok']); ok(v.s6.sita && !v.s6.sel, 'keluar dengan sampan'); let r = await rupa(); ok(r.legend === 'sepatu' && r.kadet === false && !r.rantai, 'rupa sampan'); ok(/dirantai/.test((await baris(`select game.ship_locked($1) l`)).l), 'kapal asli terkunci');

  // pelayaran sampan: monster 100% pun tidak pernah bertempur, kapal asli tidak aus
  for (const d of ['s5_p3', 's5_p6']) for (let i = 0; i < 100; i++) { const e = (await baris(`select game.voy_roll_encounter($1, $2) e`, [P.id, d])).e; ok(e === null, 'pertempuran di sampan: ' + JSON.stringify(e)); }
  const loc = () => baris(`select city_id c, destination_city_id d, pending_encounter e from game.player_location where player_id = $1`), cegat = async () => (await baris(`select data -> 'cegat' c from game.s5_state where player_id = $1`)).c;
  const tiba = async () => { await H.sql(`update game.player_location set depart_at = now() - interval '1 hour', arrive_at = now() - interval '1 second' where player_id = $1`, [P.id]); await P.call('api_pollVoyage', []); return loc(); };
  const kota = ['s5_p6', 's5_p2', 's5_p4'];
  for (let i = 0; i < 24; i++) { const d = kota[i % 3]; await P.call('api_setSail', [d]); ok(!(await cegat()), 'tanpa patroli'); const l = await tiba(); ok(l.c === d && l.d === null && l.e === null, 'tiba tanpa pertempuran: ' + JSON.stringify(l)); }
  ok(await kapal() === awal, 'dua puluh empat pelayaran: kapal asli tidak berubah');

  // patroli: kadet tinggal memakai angka yang lebih kecil; tertangkap = kembali ke asal, lolos = lanjut
  await set('S6Patroli', '100'); await P.call('api_setSail', ['s5_p6']); ok(!(await cegat()), 'kadet tinggal: memakai S6PatroliKadet'); await tiba();
  await set('S6PatroliKadet', '100'); await P.call('api_setSail', ['s5_p2']); let c = await cegat(); ok(c.n === 690 && c.asal === 's5_p6' && c.dest === 's5_p2', 'patroli: ' + JSON.stringify(c));
  let l = await tiba(); ok(l.d === 's5_p2', 'kapal ditahan sampai lolos'); await tolak(P.call('api_mg_start', ['wave', 'encounter', 'patroli', '690']), 'bukan Susur Ombak');
  await P.call('api_s6', ['hanyut']); l = await loc(); ok(l.c === 's5_p6' && l.d === null && !(await cegat()), 'terseret ke asal'); ok((await P.call('api_s6', ['status'])).s6.jeda === 0, 'tanpa jeda');
  ok(/tenang/.test(await tolak(P.call('api_s6', ['lolos']), 'tidak ada yang mengejar')), 'laut tenang');
  await P.call('api_setSail', ['s5_p2']); await P.call('api_s6', ['lolos']); l = await tiba(); ok(l.c === 's5_p2', 'lolos lalu tiba');
  await P.call('api_setSail', ['s5_p6']); const m = await P.call('api_s5', ['mundur']); ok(m.mundur === true, 'mundur juga bisa');
  await set('S6PatroliKadet', '0'); await set('S6SampanIntai', '100'); await P.call('api_setSail', ['s5_p6']); ok((await cegat()).n === 691, 'intai monster'); await P.call('api_s6', ['lolos']); await tiba();
  // menuju tujuan kisah selalu tenang
  await set('S6PatroliKadet', '100'); await P.call('api_setSail', ['s5_p3']); ok(!(await cegat()), 'pelayaran kisah tenang'); l = await tiba(); ok(l.c === 's5_p3', 'tiba di Kabutheim');
  v = await P.call('api_s6', ['status']); ok(v.s6.d.n === 41 && !!v.s6.sisip, 'petunjuk lonceng'); v = await P.call('api_s6', ['maju', 41, 'ok']); ok(v.gold === 1050000 && v.s6.step === 41 && v.s6.sita, 'hadiah bab 5, kapal masih disita');
  ok(await kapal() === awal, 'sampai akhir bab kapal asli tetap sama');

  // pintu darurat: kapal langsung kembali. Yang tidak disita tidak terpengaruh
  let g = await G.call('api_s6', ['gm_status']); ok(g.gm.kunci.disita.includes('Kapten Ira'), 'daftar disita: ' + JSON.stringify(g.gm.kunci)); await G.call('api_s6', ['gm_lepas', 'kapten ira']);
  v = await P.call('api_s6', ['status']); ok(!v.s6.sita && (await rupa()).legend == null && (await baris(`select game.ship_locked($1) l`)).l === null, 'kapal kembali');
  ok(await pra('api_repairship') === '', 'galangan boleh lagi');
  g = await G.call('api_s6', ['gm_langkah', '35']); ok(g.s6.sel && g.s6.d.n === 35 && (await baris(`select city_id c from game.player_location where player_id = $1`, [G.id])).c === 's5_p4', 'GM lompat ke sel');
  g = await G.call('api_s6', ['gm_langkah', '41']); ok(g.s6.sita && !g.s6.sel, 'GM lompat ke 41 memakai sampan'); g = await G.call('api_s6', ['gm_langkah', '33']); ok(!g.s6.sita, 'GM lompat mundur: kapal kembali');
  console.log('0237 lulus'); await H.close?.(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
