// 0242: S6 Bab 10. Tanpa jeda gagal, tiga fase Kapal Singgasana (HP tersimpan, tanpa rugi), nama penyanyi, dan pulang ke Bjorneo.
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const tolak = async (p, m) => { try { await p; } catch (e) { return String(e.message); } ok(false, 'harus ditolak: ' + m); };
(async () => {
  const H = await require('./harness').create();
  const P = await H.user('s6_hamka'); await P.call('api_createCharacter', ['Kapten Hamka', 'merchant']);
  const K1 = await H.user('s6_kawan'); await K1.call('api_createCharacter', ['Kapten Kawan', 'merchant']); const K2 = await H.user('s6_rahasia'); await K2.call('api_createCharacter', ['Kapten Rahasia', 'merchant']); const K3 = await H.user('s6_belum'); await K3.call('api_createCharacter', ['Kapten Belum', 'merchant']);
  const set = (k, v) => H.sql(`select game.cfg_set($1, $2)`, [k, v]), satu = async (q, a) => (await H.sql(q, a || [P.id]))[0];
  for (const [k, v] of [['S5aOpen', '1'], ['S5bOpen', '1'], ['S5cOpen', '1'], ['FiturPenguji', ''], ['S6aOpen', '1'], ['S6bOpen', '1'], ['S5MgJedaMs', '0'], ['RekapSembunyi', 's6_rahasia']]) await set(k, v);
  for (const u of [P, K1, K2]) await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, jsonb_build_object('tamat', true, 's70', 1)) on conflict (player_id, quest_id) do update set step = 70, data = excluded.data`, [u.id]);
  await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 40, '{}') on conflict (player_id, quest_id) do update set step = 40`, [K3.id]);
  const pindah = (c) => H.sql(`select game.s5_pindah($1, 'seberang', $2)`, [P.id, c]); await pindah('s5_p6'); await H.sql(`select game.s6_tabung_buat($1)`, [P.id]);
  await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's6', 66, '{"s28":1,"ronde":12}')`, [P.id]);
  const lihat = async () => (await P.call('api_s6', ['status'])).s6, loc = () => satu(`select city_id c, destination_city_id d, pending_encounter e from game.player_location where player_id = $1`);
  const kapal = async () => { const k = await satu(`select condition c, game.voy_max_cond($1) m from game.ships where player_id = $1`); return [Number(k.c), Number(k.m)]; }, pulih = () => H.sql(`select game.s6_kapal_pulih($1)`, [P.id]);
  const ubah = (o) => H.sql(`update game.player_location set pending_encounter = pending_encounter || $2::jsonb where player_id = $1`, [P.id, JSON.stringify(o)]);

  // 67: suara kelima, gagal tanpa jeda
  let v = await lihat(); ok(v.d.n === 67 && v.kunci, 'langkah 67'); const m = await P.call('api_mg_start', ['listen', 'quest', 'suara_kelima', '67']); ok(m.params.beats === 5, 'lima denyut: ' + JSON.stringify(m.params));
  await H.sql(`update game.mg_session set issued_ms = issued_ms - 60000 where player_id = $1`, [P.id]); const f = await P.call('api_mg_finish', [m.session_id, { dir_answers: [], t0_ms: 0, taps: [] }]); ok(f.status !== 'won' && !(f.efek && f.efek.jeda > 0) && (await lihat()).jeda === 0, 'gagal tanpa jeda: ' + JSON.stringify(f));
  await tolak(P.call('api_s6', ['maju', 67, 'ok']), 'belum mendengar'); await H.sql(`update game.player_quests set data = data || '{"mg67":"uji"}' where player_id = $1 and quest_id = 's6'`, [P.id]); await P.call('api_s6', ['maju', 67, 'ok']);

  // 68: genderang
  await pindah('s5_t1'); v = await P.call('api_s6', ['gagal', 68]); ok(v.s6.jeda === 0, 'genderang gagal tanpa jeda'); await tolak(P.call('api_s6', ['maju', 68, 'x']), 'belum menabuh'); await P.call('api_s6', ['maju', 68, 'ok']);

  // 69: Kapal Singgasana
  ok(/Singgasana/.test(await tolak(P.call('api_s6', ['maju', 69, 'ok']), 'dilewati')), 'pesan 69'); await H.sql(`update game.ships set condition = 20 where player_id = $1`, [P.id]);
  await P.call('api_s6', ['tempur', 69]); let e = (await loc()).e; ok(e.s6raja === 1 && e.enemyHp === 7200 && e.rantai === 8 && Number(e.atkPct) === 2.55, 'fase 1, gentar karena langkah 33: ' + JSON.stringify(e)); let k = await kapal(); ok(k[0] === k[1], 'kapal penuh saat mulai');
  ok((await satu(`select game.sk_konteks(pending_encounter) k from game.player_location where player_id = $1`)).k === 'monster', 'kitab dewa berlaku'); await tolak(P.call('api_resolveCombat', ['bribe']), 'suap'); await tolak(P.call('api_resolveCombat', ['ram']), 'tabrak');
  // hitungan rantai: ronde ke-8 menggores, tidak menenggelamkan
  let r; for (let i = 0; i < 7; i++) { await pulih(); await ubah({ atkPct: 0.01, enemyHp: 7200 }); r = await P.call('api_resolveCombat', ['reload']); ok(r.ongoing && r.encounter.rantai === 7 - i && !('rantaiLepas' in r), 'hitungan ' + i + ': ' + r.encounter.rantai); } ok(/menghujani musuh/.test(r.message), 'sekutu ikut menembak: ' + r.message);
  await H.sql(`update game.ships set condition = 5 where player_id = $1`, [P.id]); await ubah({ atkPct: 0.01, enemyHp: 7200 }); r = await P.call('api_resolveCombat', ['reload']); ok(r.ongoing && r.rantaiLepas > 0 && r.encounter.rantai === 8 && (await kapal())[0] >= 1, 'rantai lepas: ' + JSON.stringify([r.rantaiLepas, await kapal()]));
  // mundur, lalu kembali dengan luka yang sama
  await ubah({ enemyHp: 3333 }); r = await P.call('api_resolveCombat', ['flee']); ok(r.result === 'fled' && r.s6raja === false && r.cityId === 's5_t1', 'mundur: ' + JSON.stringify(r)); let l = await loc(); ok(l.c === 's5_t1' && l.d === null && l.e === null, 'tetap berlabuh'); k = await kapal(); ok(k[0] === k[1], 'pulih');
  await P.call('api_s6', ['tempur', 69]); e = (await loc()).e; ok(e.s6raja === 1 && e.enemyHp === 3333, 'lukanya tersimpan');
  const tumbang = async () => { for (let i = 0; i < 200; i++) { await pulih(); await ubah({ enemyHp: 1, hpFloor: 0, allyDmg: 0, ammoRemaining: 9, atkPct: 0.01, rantai: 8 }); const q = await P.call('api_resolveCombat', ['fire']); if (q.chained || !q.ongoing) return q; } ok(false, 'tak pernah kena'); };
  r = await tumbang(); ok(r.chained && r.encounter.s6raja === 2 && r.encounter.shipLook.perisai === 1 && !('rantai' in r.encounter), 'fase 2: ' + JSON.stringify(r.encounter)); r = await tumbang(); ok(r.chained && r.encounter.s6raja === 3 && r.encounter.hpFloor === 1000 && r.encounter.enemyHp === 10000, 'fase 3');
  // fase 3 berhenti di sepuluh persen
  for (let i = 0; i < 200; i++) { await pulih(); await ubah({ enemyHp: 1010, ammoRemaining: 9, atkPct: 0.01, allyDmg: 200 }); r = await P.call('api_resolveCombat', ['fire']); if (!r.ongoing) break; }
  ok(r.result === 'won' && r.s6raja === true && r.s6.step === 69 && r.s6.d.n === 70, 'melompat: ' + JSON.stringify(r)); ok(!('raja' in (await satu(`select data d from game.player_quests where player_id = $1 and quest_id = 's6'`)).d), 'catatan bersih'); l = await loc(); ok(l.c === 's5_t1' && l.e === null, 'tetap di akar pohon');

  // 70-73
  await tolak(P.call('api_s6', ['maju', 70, 'ok']), 'tanpa pilihan'); v = await P.call('api_s6', ['maju', 70, 'serahkan']); ok(v.s6.data.pilih70 === 'serahkan', 'pilihan halaman'); await tolak(P.call('api_s6', ['nyanyi']), 'belum waktunya bernyanyi'); await P.call('api_s6', ['maju', 71, 'ok']);
  v = await P.call('api_s6', ['nyanyi']); ok(JSON.stringify(v.nama) === '["Kapten Kawan"]', 'hanya yang tamat Saga 5, tidak disembunyikan, bukan diri sendiri: ' + JSON.stringify(v.nama)); await P.call('api_s6', ['maju', 72, 'ok']); await P.call('api_s6', ['maju', 73, 'ok']);

  // 74-75
  await pindah('s5_p5'); v = await P.call('api_s6', ['maju', 74, 'keluarga']); ok(v.s6.data.pilih74 === 'keluarga' && v.s6.kunci === true, 'pulangnya lewat langkah 75');
  await tolak(P.call('api_s6', ['maju', 75, 'ok']), 'bukan di dermaga'); await pindah('s5_p1'); const g0 = Number((await satu(`select gold g from game.players where player_id = $1`)).g); v = await P.call('api_s6', ['maju', 75, 'ok']);
  ok(v.gold === 3300000 && v.pulang === true && v.s6.step === 75 && v.s6.data.tamat === true && v.s6.d === null, 'tamat: ' + JSON.stringify(v.s6)); ok(Number((await satu(`select gold g from game.players where player_id = $1`)).g) === g0 + 3300000, 'gold bab 10'); l = await loc(); ok(l.c === 'bjorneo', 'pulang ke Bjorneo'); ok((await satu(`select game.s5_di_seberang($1) s`)).s === false, 'di Mare');
  const tot = (await H.sql(`select sum(value::numeric) t from game.config where key ~ '^S6Gold[0-9]+$'`))[0].t; ok(Number(tot) === 15000000, 'gold total 15 juta: ' + tot);

  // sesudah tamat, jeda gagal berlaku lagi untuk yang lain
  await H.sql(`update game.player_quests set step = 20 where player_id = $1 and quest_id = 's6'`, [P.id]); ok((await satu(`select game.s6_jeda_pasang($1, 'uji') j`)).j > 500, 'jeda di bab lain tetap ada');
  console.log('0242 lulus'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
