// 0241: S6 Bab 9. Kawanan tiga gelombang di jalur utara (HP tersimpan, mundur dan kalah tanpa rugi), simpul tanpa jeda, tabung utara, hadiah.
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const tolak = async (p, m) => { try { await p; } catch (e) { return String(e.message); } ok(false, 'harus ditolak: ' + m); };
(async () => {
  const H = await require('./harness').create();
  const P = await H.user('s6_yamin'); await P.call('api_createCharacter', ['Kapten Yamin', 'merchant']);
  const set = (k, v) => H.sql(`select game.cfg_set($1, $2)`, [k, v]), satu = async (q, a) => (await H.sql(q, a || [P.id]))[0];
  for (const [k, v] of [['S5aOpen', '1'], ['S5bOpen', '1'], ['S5cOpen', '1'], ['FiturPenguji', ''], ['S6aOpen', '1'], ['S6bOpen', '1'], ['S5MonsterChance', '100'], ['S5MgJedaMs', '0']]) await set(k, v);
  await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, jsonb_build_object('tamat', true, 's70', 1)) on conflict (player_id, quest_id) do update set step = 70, data = excluded.data`, [P.id]);
  await H.sql(`select game.s5_pindah($1, 'seberang', 's5_p2'), game.s6_tabung_buat($1)`, [P.id]);
  await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's6', 60, '{"s28":1}')`, [P.id]);
  await H.sql(`update game.s6_tabung set jawab = case tabung when 'utara' then '{1,3,6}'::int[] else '{2,5,7}'::int[] end, susun = '[[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7]]' where player_id = $1`, [P.id]);
  const lihat = async () => (await P.call('api_s6', ['status'])).s6, lambang = async (n) => (await satu(`select game.s6_lambang($1) l`, [n])).l;
  const loc = () => satu(`select city_id c, destination_city_id d, pending_encounter e from game.player_location where player_id = $1`), pulih = () => H.sql(`select game.s6_kapal_pulih($1)`, [P.id]);
  const kapal = async () => { const k = await satu(`select condition c, game.voy_max_cond($1) m from game.ships where player_id = $1`); return [Number(k.c), Number(k.m)]; };
  const sampai = async () => { await H.sql(`update game.player_location set depart_at = now() - interval '1 hour', arrive_at = now() - interval '1 second' where player_id = $1`, [P.id]); await P.call('api_pollVoyage', []); };
  const ubah = (o) => H.sql(`update game.player_location set pending_encounter = pending_encounter || $2::jsonb where player_id = $1`, [P.id, JSON.stringify(o)]);

  // 61: jejak di salju, petunjuk utara pertama
  let v = await lihat(); ok(v.d.n === 61 && v.sisip === await lambang(1) && !v.sita, 'langkah 61'); await P.call('api_s6', ['maju', 61, 'ok']);

  // 62: hanya lewat laut
  ok(/Berlayarlah/.test(await tolak(P.call('api_s6', ['maju', 62, 'ok']), 'dilewati')), 'pesan 62'); await tolak(P.call('api_s6', ['tempur', 62]), 'tempur dari kartu');
  await P.call('api_setSail', ['s5_t7']); ok(!(await satu(`select game.s5_sdata($1) -> 'cegat' c`)).c, 'bukan pencegatan ombak'); await sampai();
  let e = (await loc()).e; ok(e && e.s6taring === 1 && e.enemyHp === 2500 && e.monsterVisual === 'taring_muda', 'gelombang pertama: ' + JSON.stringify(e)); ok((await satu(`select game.sk_konteks(pending_encounter) k from game.player_location where player_id = $1`)).k === 'monster', 'kitab dewa berlaku');
  await tolak(P.call('api_resolveCombat', ['bribe']), 'suap'); await tolak(P.call('api_resolveCombat', ['ram']), 'tabrak');

  // luka lawan tersimpan; mundur selalu berhasil dan kembali ke asal
  await ubah({ enemyHp: 1200, atkPct: 0.1 }); let r = await P.call('api_resolveCombat', ['reload']); ok(r.ongoing && (await loc()).d === 's5_t7', 'ronde biasa, tujuan tidak bergeser');
  const gold = async () => Number((await satu(`select gold g from game.players where player_id = $1`)).g); const g0 = await gold();
  r = await P.call('api_resolveCombat', ['flee']); ok(r.result === 'fled' && r.cityId === 's5_p2' && r.s6taring === false, 'mundur: ' + JSON.stringify(r)); let k = await kapal(); ok(k[0] === k[1] && await gold() === g0, 'tanpa rugi');
  v = await lihat(); ok(v.step === 61 && v.jeda === 0, 'boleh langsung kembali, tanpa jeda');
  await P.call('api_setSail', ['s5_t7']); await sampai(); e = (await loc()).e; ok(e.s6taring === 1 && e.enemyHp === 1200, 'lukanya tidak menutup');

  // lompatan GM memulai kawanan dari awal
  const G = await H.user('s6_gmtaring'); await G.call('api_createCharacter', ['Kapten GM', 'merchant']); await set('GmUsernames', 's6_gmtaring');
  await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, jsonb_build_object('tamat', true, 's70', 1)), ($1, 's6', 61, '{"taring":{"w":3,"hp":5}}') on conflict (player_id, quest_id) do update set step = excluded.step, data = excluded.data`, [G.id]); await H.sql(`select game.s5_pindah($1, 'seberang', 's5_p2')`, [G.id]);
  await G.call('api_s6', ['gm_langkah', '62']); const gd = (await satu(`select data d from game.player_quests where player_id = $1 and quest_id = 's6'`, [G.id])).d; ok(!('taring' in gd) && gd.s61 > 1, 'GM mulai segar: ' + JSON.stringify(gd));

  // menang gelombang 1 dan 2: rantai, kapal tetap di laut
  const tumbang = async () => { for (let i = 0; i < 200; i++) { await pulih(); await ubah({ enemyHp: 1, ammoRemaining: 9, atkPct: 0.1 }); const q = await P.call('api_resolveCombat', ['fire']); if (q.chained || !q.ongoing) return q; } ok(false, 'tak pernah kena'); };
  await ubah({ sk: { uji: 1 } }); r = await tumbang(); ok(r.chained && r.encounter.s6taring === 2 && r.encounter.enemyHp === 4000 && r.encounter.sk, 'gelombang 2: ' + JSON.stringify(r.encounter));
  let l = await loc(); ok(l.c === 's5_p2' && l.d === 's5_t7' && l.e.s6taring === 2, 'masih berlayar'); k = await kapal(); ok(k[0] >= k[1] - 5, 'penyusutan pelayaran tidak dihitung di tengah rantai: ' + k);

  // kalah: kembali ke asal, kapal utuh, gelombang tersimpan
  await ubah({ enemyHp: 777 }); for (let i = 0; i < 300; i++) { await H.sql(`update game.ships set condition = 1 where player_id = $1`, [P.id]); await ubah({ atkPct: 100 }); r = await P.call('api_resolveCombat', ['reload']); if (!r.ongoing) break; }
  ok(r.result === 'sunk' && r.cityId === 's5_p2', 'kalah: ' + JSON.stringify(r)); k = await kapal(); ok(k[0] === k[1] && await gold() === g0, 'kalah tanpa rugi'); ok((await lihat()).step === 61, 'langkah tetap');
  await P.call('api_setSail', ['s5_t7']); await sampai(); e = (await loc()).e; ok(e.s6taring === 2 && e.enemyHp === 777, 'gelombang dan lukanya tersimpan');
  r = await tumbang(); ok(r.chained && r.encounter.enemyName === 'Induk Lolongan' && r.encounter.enemyHp === 6000, 'gelombang 3');
  r = await tumbang(); ok(!r.ongoing && r.result === 'won' && r.s6taring === true && r.s6.step === 62 && r.s6.d.n === 63, 'menang: ' + JSON.stringify(r.s6)); l = await loc(); ok(l.c === 's5_t7' && l.d === null && l.e === null, 'merapat di utara'); ok(!('taring' in (await satu(`select data d from game.player_quests where player_id = $1 and quest_id = 's6'`)).d), 'catatan kawanan dibersihkan');

  // 63-64: napas, lalu simpul tanpa jeda
  ok(r.s6.sisip === await lambang(6), 'petunjuk di pita'); await tolak(P.call('api_s6', ['maju', 63, 'ok']), 'belum mengikuti napasnya'); const beri = (n) => H.sql(`update game.player_quests set data = data || jsonb_build_object('mg' || $2::text, 'uji') where player_id = $1 and quest_id = 's6'`, [P.id, String(n)]);
  await beri(63); v = await P.call('api_s6', ['maju', 63, 'ok']); ok(v.s6.d.n === 64 && v.s6.sisip === await lambang(6), 'langkah 64');
  const m = await P.call('api_mg_start', ['tali', 'quest', 'sulit', '64']); ok(m.params.n === 7, 'papan tersulit'); await H.sql(`update game.mg_session set issued_ms = issued_ms - 20000 where player_id = $1`, [P.id]);
  const f = await P.call('api_mg_finish', [m.session_id, { jalur: [] }]); ok(f.status !== 'open' && f.efek && f.efek.jeda === 0, 'gagal tanpa jeda: ' + JSON.stringify(f)); ok((await lihat()).jeda === 0, 'boleh langsung mencoba lagi'); await P.call('api_mg_start', ['tali', 'quest', 'sulit', '64']);
  await beri(64); await P.call('api_s6', ['maju', 64, 'ok']);

  // 65: tabung utara
  ok(/terkunci/.test(await tolak(P.call('api_s6', ['maju', 65, 'ok']), 'tabung belum terbuka')), 'pesan tabung'); v = await P.call('api_s6', ['putar', 'utara', [1, 3, 6]]); ok(v.benar === true, 'tabung utara terbuka');
  v = await P.call('api_s6', ['maju', 65, 'ok']); ok(v.s6.data.item_pita === true && v.s6.step === 65, 'pita');
  v = await P.call('api_s6', ['maju', 66, 'ok']); ok(v.gold === 1800000 && v.s6.step === 66, 'hadiah bab 9');

  // sesudah kawanan pergi, jalur utara kembali ke aturan biasa
  ok((await satu(`select game.s6_taring_di($1, 's5_t7') t`)).t === false, 'tidak muncul lagi'); await H.sql(`select game.s5_pindah($1, 'seberang', 's5_p2')`, [P.id]); await P.call('api_setSail', ['s5_t7']); await sampai(); e = (await loc()).e; ok(e && !e.s6taring && /^mn_/.test(e.monster), 'monster biasa: ' + JSON.stringify(e));
  console.log('0241 lulus'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
