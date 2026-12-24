// 0236: S6 Bab 4. Gerbang kedua, kunci titian, runtunan beku, tiga gelombang yang selalu berakhir kalah tanpa rugi, lepas kunci GM.
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const tolak = async (p, m) => { try { await p; } catch (e) { return String(e.message); } ok(false, 'harus ditolak: ' + m); };
(async () => {
  const H = await require('./harness').create();
  const P = await H.user('s6_hana'); await P.call('api_createCharacter', ['Kapten Hana', 'merchant']);
  const G = await H.user('s6_gmku'); await G.call('api_createCharacter', ['Kapten GM', 'merchant']);
  const set = (k, v) => H.sql(`select game.cfg_set($1, $2)`, [k, v]);
  for (const [k, v] of [['S5aOpen', '1'], ['S5bOpen', '1'], ['S5cOpen', '1'], ['S5MgJedaMs', '0'], ['FiturPenguji', ''], ['S6aOpen', '1'], ['S6bOpen', '0'], ['S5MonsterChance', '0'], ['GmUsernames', 's6_gmku']]) await set(k, v);
  for (const u of [P, G]) {
    await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, jsonb_build_object('tamat', true, 's70', 1)) on conflict (player_id, quest_id) do update set step = 70, data = excluded.data`, [u.id]);
    await H.sql(`select game.s5_pindah($1, 'seberang', 's5_p5'), game.s6_tabung_buat($1)`, [u.id]);
    await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's6', 26, '{}')`, [u.id]);
  }
  const lewat = () => H.sql(`delete from game.s6_jeda`), lihat = async () => (await P.call('api_s6', ['status'])).s6;
  const baris = async (q, p) => (await H.sql(q, p || [P.id]))[0];

  // gerbang kedua tertutup: cerita berhenti sesudah langkah 26
  let v = await lihat(); ok(v.step === 26 && v.d === null && v.kunci === false, 'berhenti sejenak: ' + JSON.stringify(v.d));
  ok(/Bersambung/.test(await tolak(P.call('api_s6', ['maju', 27, 'ok']), 'gerbang tertutup')), 'pesan bersambung');
  await tolak(P.call('api_mg_start', ['pesta', 'quest', 'biasa', '27']), 'mini game sebelum gerbang');
  await set('S6bOpen', '1'); v = await lihat(); ok(v.d && v.d.n === 27, 'langkah 27 terbuka');

  // 27: dapur
  await tolak(P.call('api_s6', ['maju', 27, 'ok']), 'belum memasak');
  const s = await P.call('api_mg_start', ['pesta', 'quest', 'biasa', '27']); ok(s.params.tamu.length === 14, 'soal pesta');
  await H.sql(`update game.player_quests set data = data || '{"mg27":"uji"}' where player_id = $1 and quest_id = 's6'`, [P.id]);
  v = await P.call('api_s6', ['maju', 27, 'ok']); ok(v.s6.step === 27, 'dapur selesai');

  // 28: masih boleh pulang sebelum menjawab siap
  v = await P.call('api_s6', ['maju', 28, 'belum']); ok(!v.maju && v.s6.step === 27 && !v.s6.kunci && v.s6.jeda === 0, 'belum siap: tidak ada yang berubah');
  await H.sql(`insert into game.hr_streak(player_id, cur, best, last_day) values ($1, 5, 5, game.hr_today() - 1) on conflict (player_id) do update set cur = 5, best = 5, last_day = excluded.last_day`, [P.id]);
  v = await P.call('api_s6', ['maju', 28, 'siap']); ok(v.s6.kunci === true, 'terkunci');
  await H.sql(`select game.s5_pindah($1, 'seberang', 's5_p1')`, [P.id]);
  ok(/menghadap Raja/.test(await tolak(P.call('api_s5', ['pulang']), 'pulang')), 'pesan sebelum sabda');

  // runtunan beku: terkunci empat hari, lalu mengisi lagi
  await H.sql(`update game.player_quests set data = data || jsonb_build_object('s28', game.now_ms() - 4 * 86400000::bigint) where player_id = $1 and quest_id = 's6'`, [P.id]);
  await H.sql(`update game.hr_streak set last_day = game.hr_today() - 4 where player_id = $1`, [P.id]);
  let j = (await baris(`select game.hr_streak_json($1) j`)).j; ok(j.alive && j.cur === 5 && j.beku, 'runtunan beku: ' + JSON.stringify(j));
  j = (await baris(`select game.hr_streak_tick($1, game.hr_today()) j`)).j; ok(j.cur === 6 && j.how === 'lanjut', 'berlanjut tanpa bolong: ' + JSON.stringify(j));
  await H.sql(`insert into game.hr_streak(player_id, cur, best, last_day) values ($1, 5, 5, game.hr_today() - 4) on conflict (player_id) do update set cur = 5, last_day = excluded.last_day`, [G.id]);
  ok(!(await baris(`select game.hr_streak_json($1) j`, [G.id])).j.alive, 'yang tidak terkunci tetap putus');
  await H.sql(`update game.hr_streak set last_day = game.hr_today() - 9 where player_id = $1`, [P.id]); ok(!(await baris(`select game.hr_streak_json($1) j`)).j.alive, 'yang sudah putus sebelum terkunci tetap putus');

  // 29-32
  await H.sql(`select game.s5_pindah($1, 'seberang', 's5_p5')`, [P.id]);
  await tolak(P.call('api_s6', ['maju', 29, 'ok']), 'tanpa pilihan'); v = await P.call('api_s6', ['gagal', 29]); ok(v.s6.jeda > 590, 'sajak gagal = jeda'); await lewat();
  v = await P.call('api_s6', ['maju', 29, 'sejak']); ok(v.s6.data.pilih29 === 'sejak', 'pilihan lapor tercatat');
  await P.call('api_s6', ['maju', 30, 'ok']); await tolak(P.call('api_s6', ['maju', 31, 'ok']), 'tanpa pembelaan'); v = await P.call('api_s6', ['maju', 31, 'tahu']); ok(v.s6.step === 31, 'sabda');
  ok(!!v.s6.sisip, 'petunjuk pecahan cawan'); await P.call('api_s6', ['maju', 32, 'ok']);
  await H.sql(`select game.s5_pindah($1, 'seberang', 's5_p1')`, [P.id]); ok(/padam/.test(await tolak(P.call('api_s5', ['pulang']), 'pulang')), 'pesan sesudah sabda');
  await tolak(P.call('api_s6', ['tempur', 33]), 'bukan di tempatnya'); await H.sql(`select game.s5_pindah($1, 'seberang', 's5_p5')`, [P.id]);

  // 33: tiga gelombang
  ok(/Belum selesai/.test(await tolak(P.call('api_s6', ['maju', 33, 'ok']), 'melewati pertempuran')), 'tidak bisa dilewati');
  await H.sql(`update game.ships set condition = 40 where player_id = $1`, [P.id]);
  const awal = await baris(`select gold, (select sum(quantity) from game.cargo where player_id = $1) k from game.players where player_id = $1`).catch(async () => baris(`select gold from game.players where player_id = $1`));
  await P.call('api_s6', ['tempur', 33]); const enc = async () => (await baris(`select pending_encounter e from game.player_location where player_id = $1`)).e;
  const penuh = async () => (await baris(`select condition c, game.voy_max_cond($1) m from game.ships where player_id = $1`));
  let e = await enc(); ok(e.s6sabda === 1 && e.enemyMaxHp === 1600, 'gelombang 1'); ok((await baris(`select game.sk_konteks(pending_encounter) k from game.player_location where player_id = $1`)).k === 'monster', 'kitab dewa berlaku'); let k = await penuh(); ok(Number(k.c) === Number(k.m), 'kapal penuh saat mulai');
  await tolak(P.call('api_s6', ['tempur', 33]), 'tidak bisa dimulai dua kali'); ok(/celah/.test(await tolak(P.call('api_resolveCombat', ['flee']), 'lari')), 'tidak ada celah');
  await tolak(P.call('api_resolveCombat', ['bribe']), 'suap'); await tolak(P.call('api_resolveCombat', ['ram']), 'tabrak');
  // tembakan pasti kena dan pasti tumbang: HP musuh dibuat 1, lalu tembak sampai kena
  const kuat = () => H.sql(`update game.ships set condition = game.voy_max_cond($1) where player_id = $1`, [P.id]);
  const tumbang = async () => { for (let i = 0; i < 200; i++) { await kuat(); await H.sql(`update game.player_location set pending_encounter = pending_encounter || '{"enemyHp":1,"ammoRemaining":9,"atkPct":0.1}' where player_id = $1`, [P.id]); const r = await P.call('api_resolveCombat', ['fire']); if (r.chained) return r; ok(r.ongoing, 'tidak berakhir di tengah: ' + JSON.stringify(r)); } ok(false, 'tak pernah kena'); };
  let r = await tumbang(); ok(r.encounter.s6sabda === 2 && r.encounter.enemyHp === 2600, 'gelombang 2 langsung datang');
  r = await tumbang(); ok(r.encounter.s6sabda === 3 && r.encounter.enemyName === 'Gudrunita', 'gelombang 3'); const tot = r.encounter.rTot; ok(tot >= 2 && r.encounter.r3 === 0, 'ronde dihitung');
  await kuat(); r = await P.call('api_resolveCombat', ['reload']); ok(r.ongoing && r.encounter.r3 === 1 && r.encounter.atkPct === 8, 'makin keras: ' + JSON.stringify(r.encounter));
  await H.sql(`update game.player_location set pending_encounter = pending_encounter || '{"enemyHp":100}' where player_id = $1`, [P.id]); await kuat();
  r = await P.call('api_resolveCombat', ['reload']); ok(r.encounter.enemyHp === 2700, 'ia tidak berhenti datang: ' + r.encounter.enemyHp);
  r = await tumbang(); ok(r.encounter.s6sabda === 3 && r.encounter.r3 >= 3 && r.encounter.atkPct === 6 + 2 * r.encounter.r3, 'tumbang pun digantikan, kerasnya terbawa');
  await H.sql(`update game.player_location set pending_encounter = pending_encounter || '{"r3":24}' where player_id = $1`, [P.id]); await kuat();
  r = await P.call('api_resolveCombat', ['reload']); ok(r.ongoing === false && r.result === 'usai' && r.s6sabda.ronde === 25, 'malam itu berakhir: ' + JSON.stringify(r.s6sabda));
  ok(r.s6.step === 33 && r.s6.data.ronde === 25 && r.s6.data.gelombang === 3, 'ronde dicatat'); k = await penuh(); ok(Number(k.c) === Number(k.m), 'kapal utuh sesudahnya');
  const l = await baris(`select city_id, destination_city_id d, pending_encounter e from game.player_location where player_id = $1`); ok(l.city_id === 's5_p5' && l.d === null && l.e === null, 'kembali berlabuh');
  ok(Number((await baris(`select gold from game.players where player_id = $1`)).gold) === Number(awal.gold), 'gold tidak berkurang');

  // kapal lemah: tenggelam di gelombang pertama pun ceritanya berlanjut
  await H.sql(`update game.player_quests set step = 32 where player_id = $1 and quest_id = 's6'`, [P.id]); await P.call('api_s6', ['tempur', 33]);
  for (let i = 0; i < 300; i++) { await H.sql(`update game.ships set condition = 1 where player_id = $1`, [P.id]); await H.sql(`update game.player_location set pending_encounter = pending_encounter || '{"atkPct":100,"enemyHp":1600}' where player_id = $1`, [P.id]); r = await P.call('api_resolveCombat', ['reload']); if (!r.ongoing) break; }
  ok(r.result === 'usai' && r.s6.step === 33 && r.s6.data.ronde === 0 && r.s6.data.gelombang === 1, 'kalah di gelombang 1 tetap lanjut: ' + JSON.stringify(r.s6sabda)); k = await penuh(); ok(Number(k.c) === Number(k.m), 'tetap utuh');

  // 34, lalu pintu darurat GM
  v = await P.call('api_s6', ['maju', 34, 'ok']); ok(v.gold === 1050000 && v.s6.step === 34 && v.s6.kunci, 'hadiah bab 4');
  await tolak(P.call('api_s6', ['gm_lepas']), 'bukan GM'); await tolak(G.call('api_s6', ['gm_lepas', 'Tidak Ada']), 'nama salah');
  let g = await G.call('api_s6', ['gm_status']); ok(g.gm.kunci.daftar.length === 1 && g.gm.kunci.daftar[0].nama === 'Kapten Hana', 'daftar terkunci: ' + JSON.stringify(g.gm.kunci));
  await G.call('api_s6', ['gm_lepas', 'kapten hana']); ok(!(await lihat()).kunci, 'kunci dilepas');
  await H.sql(`select game.s5_pindah($1, 'seberang', 's5_p1')`, [P.id]); await H.sql(`update game.s5_state set cross_day = null where player_id = $1`, [P.id]); const b = await P.call('api_s5', ['pulang']); ok(b.pulang === true, 'bisa pulang');
  g = await G.call('api_s6', ['gm_langkah', '33']); ok(g.s6.kunci && g.s6.d.n === 33, 'GM lompat ke 33 dalam keadaan terkunci');
  await set('S6bOpen', '0'); ok(!(await baris(`select game.s6_terkunci($1) t`, [G.id])).t, 'gerbang ditutup lagi: tak seorang pun terjebak');
  console.log('OK 0236-s6-bab4');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
