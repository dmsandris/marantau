// 0244: hadiah tamat S6. Set tersembunyi sampai dimiliki; enam permainan harian (satu Oli Hitam per permainan per hari, titipan bila palka penuh); kata sumur harian.
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const tolak = async (p, m) => { try { await p; } catch (e) { return String(e.message); } ok(false, 'harus ditolak: ' + m); };
(async () => {
  const H = await require('./harness').create();
  const P = await H.user('s6_tamat'); await P.call('api_createCharacter', ['Kapten Tamat', 'merchant']);
  const satu = async (q, a) => (await H.sql(q, a || [P.id]))[0], hari = (d) => H.sql(`create or replace function game.s6_hari() returns date language sql stable as $f$ select date '${d}' $f$`);
  for (const [k, v] of [['S5aOpen', '1'], ['S5bOpen', '1'], ['S5cOpen', '1'], ['FiturPenguji', ''], ['S6aOpen', '1'], ['S6bOpen', '1'], ['S5MgJedaMs', '0'], ['S5MgPerJam', '500']]) await H.sql(`select game.cfg_set($1, $2)`, [k, v]);
  await hari('2027-01-05');
  await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, '{"tamat":true}') on conflict (player_id, quest_id) do update set step = 70, data = excluded.data`, [P.id]);
  await H.sql(`select game.s6_tabung_buat($1)`, [P.id]); await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's6', 74, '{"s28":1}')`, [P.id]);
  const pindah = (c) => H.sql(`select game.s5_pindah($1, 'seberang', $2)`, [P.id, c]), oli = async () => (await satu(`select game.item_qty($1, 'oli_hitam') n`)).n;
  const SET = ['datang_gerbang_terbuka', 'jejak_alur_emas', 'lambung_benteng_putih', 'layar_sutra_gading', 'panji_perisai_pengawal'];
  const kedai = async () => { const l = (await satu(`select game.kd_list($1) v`)).v, r = (await satu(`select game.kd_rupa_view($1) v`)).v; return { ada: l.items.filter(i => i.set === 'asgardian_guard').map(i => i.id).sort(), set: (r.sets || []).find(s => s.id === 'asgardian_guard') || null, banyak: l.items.length }; };

  // sebelum tamat: tidak ada jejaknya di Kedai, permainan pun belum terbuka
  let k = await kedai(); ok(k.ada.length === 0 && !k.set && k.banyak > 20, 'set tersembunyi: ' + JSON.stringify(k)); ok(!(await satu(`select game.kd_req_ok($1, 'layar_sutra_gading') v`)).v, 'syarat pakai tertutup');
  await pindah('s5_p1'); await tolak(P.call('api_s6', ['main']), 'belum tamat'); await tolak(P.call('api_mg_start', ['tupai', 'quest', 'deret', '']), 'belum tamat');

  // langkah 75: set langsung dimiliki, lengkap
  const v = await P.call('api_s6', ['maju', 75, 'ok']); ok(v.s6.step === 75 && v.pulang && v.rupa === true, 'tamat'); k = await kedai();
  ok(JSON.stringify(k.ada) === JSON.stringify(SET) && k.set && k.set.owned === 5 && k.set.name === 'Set Asgardian Guard', 'set dimiliki: ' + JSON.stringify(k)); ok((await satu(`select game.kd_req_ok($1, 'layar_sutra_gading') v`)).v, 'boleh dipakai');
  const lengkap = (await satu(`select game.kd_sets_complete($1::jsonb) v`, [JSON.stringify({ lambung: SET[2], layar: SET[3], panji: SET[4], jejak: SET[1], kedatangan: SET[0] })])).v; ok(JSON.stringify(lengkap).includes('asgardian_guard'), 'kesaktian set: ' + JSON.stringify(lengkap));

  // enam permainan: hanya di pulaunya sendiri
  const D = { tupai: ['s5_p1', 'deret'], batu: ['s5_p2', 'biasa'], tali: ['s5_p3', 'biasa'], kadet: ['s5_p4', 'biasa'], pesta: ['s5_p5', 'biasa'] };
  await pindah('s5_p6'); await tolak(P.call('api_mg_start', ['tupai', 'quest', 'deret', '']), 'bukan pulaunya'); await pindah('s5_p1'); await tolak(P.call('api_mg_start', ['tupai', 'quest', 'deret_sulit', '']), 'preset lain');
  for (const [j, [c, p]] of Object.entries(D)) {
    await pindah(c); const s = await P.call('api_mg_start', [j, 'quest', p, '']); ok(s.session_id && !('rahasia' in s.params), 'mulai ' + j);
    const menang = async () => (await satu(`select game.s5_mg_efek($1, s, true) e from game.mg_session s where s.id = $2`, [P.id, s.session_id])).e, o0 = await oli();
    let e = await menang(); ok(e.oli === 1 && e.titip === false && await oli() === o0 + 1, j + ' memberi satu oli: ' + JSON.stringify(e)); e = await menang(); ok(e.oli === 0 && await oli() === o0 + 1, j + ' hanya sekali sehari');
    e = (await satu(`select game.s5_mg_efek($1, s, false) e from game.mg_session s where s.id = $2`, [P.id, s.session_id])).e; ok(e.jeda === 0, j + ' kalah tanpa jeda');
  }
  // catatan sungguhan sampai menang: Bisik Tupai
  await hari('2027-01-06'); await pindah('s5_p1'); const s = await P.call('api_mg_start', ['tupai', 'quest', 'deret', '']); await H.sql(`update game.mg_session set issued_ms = issued_ms - 60000 where id = $1`, [s.session_id]);
  const f = await P.call('api_mg_finish', [s.session_id, { ulang: s.params.ronde.map(n => s.params.seq.slice(0, n)) }]); ok(f.status === 'won' && f.efek.oli === 1, 'menang sungguhan: ' + JSON.stringify(f));
  let m = await P.call('api_s6', ['main']); ok(JSON.stringify(m.sudah) === '["tupai"]' && m.oli === 1 && m.titip === 0, 'status harian: ' + JSON.stringify(m));

  // palka penuh: dititipkan, tidak hilang, diserahkan saat lapang
  const brg = await satu(`select id, size from game.commodities where id <> 'oli_hitam' and size = 1 order by id limit 1`, []), isi = (await satu(`select ceil(game.cargo_free($1))::int n`)).n; await H.sql(`select game.adjust_inventory($1, $2, $3::int)`, [P.id, brg.id, isi]);
  const o1 = await oli(); let e = (await satu(`select game.s6_main_menang($1, 'batu') e`)).e; ok(e.oli === 1 && e.titip === true && await oli() === o1, 'dititipkan: ' + JSON.stringify(e)); m = await P.call('api_s6', ['main']); ok(m.titip === 1 && m.serah === 0, 'masih dititipkan');
  await H.sql(`update game.inventory set qty = 0 where player_id = $1 and item_id = $2`, [P.id, brg.id]); m = await P.call('api_s6', ['main']); ok(m.titip === 0 && m.serah === 1 && await oli() === o1 + 1, 'titipan diserahkan: ' + JSON.stringify(m)); m = await P.call('api_s6', ['main']); ok(m.serah === 0 && await oli() === o1 + 1, 'sekali saja');

  // sumur harian
  await tolak(P.call('api_s6', ['sumur', 'harian']), 'sumur bukan di sini'); await pindah('s5_p6'); let w = await P.call('api_s6', ['sumur', 'harian']); ok(w.tebakan.length === 0 && !w.selesai && !w.kata, 'sumur baru, katanya tidak terkirim: ' + JSON.stringify(w));
  const kata = (await satu(`select game.s6_kata_harian(date '2027-01-06') k`, [])).k, lain = kata === 'LAYAR' ? 'OMBAK' : 'LAYAR'; for (let i = 0; i < 6; i++) w = await P.call('api_s6', ['sumur_tebak', 'harian', lain]); ok(w.gagal && !(w.jeda > 0), 'enam salah tanpa jeda: ' + JSON.stringify(w));
  const o2 = await oli(); w = await P.call('api_s6', ['sumur_tebak', 'harian', kata]); ok(w.benar && w.efek.oli === 1 && await oli() === o2 + 1, 'kata benar: ' + JSON.stringify(w)); await P.call('api_s6', ['sumur_tebak', 'harian', kata]); ok(await oli() === o2 + 1, 'sekali sehari');
  await tolak(P.call('api_s6', ['sumur', 'h20270105']), 'sumur kemarin'); await hari('2027-01-07'); w = await P.call('api_s6', ['sumur', 'harian']); ok(!w.selesai && w.tebakan.length === 0, 'besok kata baru');
  const ks = await H.sql(`select game.s6_kata_harian(date '2027-01-01' + i) k from generate_series(0, 40) i`); ok(new Set(ks.map(x => x.k)).size === 41 && ks.every(x => /^[A-Z]{5}$/.test(x.k)), 'tidak terulang dalam 41 hari');

  console.log('0244 lulus'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
