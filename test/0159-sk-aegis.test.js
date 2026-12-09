// Kitab Dewa #2 (0159): Athena's Aegis di Folkbarakk, skill perisai (jenis 'tameng'), teks penjaga & lore.
// Tidak bergantung acak: yang diuji adalah invarian (kerusakan ke kapal selalu 0 selama perisai) dan sk_tahan langsung.
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const gagal = async (fn, re, m) => {
  let err = null; try { await fn(); } catch (x) { err = x.message; }
  ok(err && re.test(err), m + ' (pesan: ' + err + ')');
};

(async () => {
  const H = await require('./harness').create();
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  await H.sql(`select game.cfg_set('GmUsernames', 'ag_gm'), game.cfg_set('S5aOpen', '1'), game.cfg_set('S5cOpen', '1'), game.cfg_set('FiturPenguji', ''),
    game.cfg_set('AsPustakaOpen', '1'), game.cfg_set('SkDewaOpen', '1')`);
  const G = await H.user('ag_gm'); await G.call('api_createCharacter', ['Juru Perisai', 'merchant']);
  const B = await H.user('ag_budi'); await B.call('api_createCharacter', ['Kapten Budi', 'merchant']);
  const tamat = u => H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, '{"tamat":true}'::jsonb)
    on conflict (player_id, quest_id) do update set step = 70, data = '{"tamat":true}'::jsonb`, [u.id]);
  const kota = (u, c) => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [u.id, c]);
  const cond = async u => Number((await one(`select condition c from game.ships where player_id = $1`, [u.id])).c);
  const ship = async u => (await one(`select game.ship_json($1) s`, [u.id])).s;
  const enc = async u => (await one(`select pending_encounter e from game.player_location where player_id = $1`, [u.id])).e;
  async function tempur(u, e) {
    await H.sql(`update game.player_location set city_id = 's5_p1', destination_city_id = 's5_p2', depart_at = now() - interval '1 hour',
      arrive_at = now() - interval '1 minute', pending_encounter = $2 where player_id = $1`, [u.id, JSON.stringify(e)]);
  }
  const monster = async (u, id, extra = {}) => Object.assign((await one(`select game.s5_monster_enc($1, $2) e`, [u.id, id])).e, extra);
  const bocor = s => /sk_aegis|tameng|"sk"|Gorgon|skillUsed/i.test(JSON.stringify(s));

  for (const u of [G, B]) await tamat(u);
  await G.call('api_s5', ['gm_dunia', 'seberang']);
  await B.call('api_s5', ['gm_dunia', 'seberang']).catch(() => H.sql(`update game.player_location set city_id = 's5_p4' where player_id = $1`, [B.id]));

  // 1. Katalog & Thor x2
  const bk = await one(`select * from game.book_catalog where book_id = 'bk_god_aegis'`);
  ok(bk && bk.tier === 'GOD' && bk.source === 's5_p4' && Number(bk.price) === 15000000 && bk.name === 'Athena’s Aegis: Shield of the Unconquered', 'buku Aegis: ' + JSON.stringify(bk));
  ok(bk.deskripsi === 'Athiná: I Aigída ton Anikíton' && /Gorgoneion/.test(bk.lore) && /Eirawati/.test(bk.ucapan), 'deskripsi, lore, ucapan');
  const sc = await one(`select * from game.sk_catalog where skill_id = 'sk_aegis'`);
  ok(sc && sc.nama === 'AEGIS' && sc.jenis === 'tameng' && sc.visual === 'v2', 'katalog skill AEGIS');
  ok(Number((await one(`select game.sk_p('sk_thor', 'Kali', 0) v`)).v) === 1.6, 'Breaker\'s Strike: pengali 1,6 (2x)');

  // 2. Rak Folkbarakk: syarat semua buku DG rak ini
  await kota(G, 's5_p4'); await H.sql(`update game.players set gold = 100000000 where player_id = $1`, [G.id]);
  let lib = await G.call('api_getLibrary', []);
  let kartu = lib.available.find(b => b.BookId === 'bk_god_aegis');
  ok(kartu && /Eirawati/.test(kartu.Locked || '') && /0\/6/.test(kartu.Locked) && /Eirawati/.test(kartu.Ucapan) && !kartu.Lore, 'kartu terkunci 0/6, ucapan tampil, lore tidak: ' + JSON.stringify(kartu));
  ok(!lib.available.some(b => b.BookId === 'bk_god_thor'), 'Thor tidak dijual di Folkbarakk');
  ok(!bocor(lib), 'rak tidak membocorkan skill');
  await gagal(() => G.call('api_buyBook', ['bk_god_aegis']), /Eirawati.*\(0\/6\)/, 'belum punya 6 buku Folkbarakk');
  for (const v of ['bk_as_f1', 'bk_as_f2', 'bk_as_f3', 'bk_as_f4', 'bk_as_f5']) await G.call('api_buyBook', [v]);
  await gagal(() => G.call('api_buyBook', ['bk_god_aegis']), /\(5\/6\)/, 'masih kurang satu');
  await G.call('api_buyBook', ['bk_as_f6']);
  const rb = await G.call('api_buyBook', ['bk_god_aegis']);
  ok(rb.skBaru === 'sk_aegis' && /Gorgoneion/.test(rb.lore || '') && rb.sk.milik.find(m => m.id === 'sk_aegis').jenis === 'tameng', 'sesudah beli: skBaru, lore, jenis');
  lib = await G.call('api_getLibrary', []);
  ok(/Gorgoneion/.test(lib.owned.find(b => b.BookId === 'bk_god_aegis').Lore || ''), 'rak pribadi memuat lore');
  await G.call('api_skill', ['aktifkan', 'sk_aegis']);

  // 3. Non-pemilik tidak tahu apa-apa
  await kota(B, 's5_p4');
  const libB = await B.call('api_getLibrary', []);
  ok(!bocor(libB) && !('sk' in await B.call('api_getGameState', [null])), 'non-pemilik: tanpa skill di rak & state');
  await gagal(() => B.call('api_skill', ['daftar']), /^Aksi tidak dikenal\.$/, 'non-pemilik: api_skill asing');

  // 4. sk_tahan (unit): kerusakan ditahan, pesan diganti
  const t = (await one(`select set_config('mt.sk_tameng', 'sk_aegis', true) x,
      game.sk_tahan('{"conditionDelta":-40,"message":"Ronde 3: balasan merobek lambung (-40 Condition)."}'::jsonb, '{"enemyName":"Kraken"}'::jsonb) r`)).r;
  ok(Number(t.conditionDelta) === 0 && /\(ditahan\)/.test(t.message) && /AEGIS menelan serangan Kraken \(40 Condition ditahan\)/.test(t.message), 'sk_tahan: ' + JSON.stringify(t));
  const t2 = (await one(`select set_config('mt.sk_tameng', '', true) x, game.sk_tahan('{"conditionDelta":-40}'::jsonb, '{}'::jsonb) r`)).r;
  ok(Number(t2.conditionDelta) === -40, 'tanpa perisai: tidak diubah');

  // 5. Pertempuran: pemanggilan aman, 2 giliran kebal, lalu habis
  const mx = Number((await ship(G)).EffectiveMaxCondition);
  for (let n = 0; n < 4; n++) {   // diulang supaya invarian tidak kebetulan
    await H.sql(`update game.ships set condition = $2 where player_id = $1`, [G.id, mx]);
    await tempur(G, await monster(G, 'mn_kraken', { ammoRemaining: 9, maxAmmo: 9, enemyHp: 900000, enemyMaxHp: 3000, atkPct: 30 }));
    let r = await G.call('api_resolveCombat', ['skill', 1]);
    ok(r.ongoing && r.skillUsed.id === 'sk_aegis' && r.skillUsed.jenis === 'tameng' && Number(r.encounter.enemyHp) === 900000, 'ronde pemanggilan: tanpa tembakan');
    ok(await cond(G) === mx && (await enc(G)).sk.tameng === 2 && (await enc(G)).sk.tamengId === 'sk_aegis', 'ronde pemanggilan aman, perisai 2 giliran');
    r = await G.call('api_resolveCombat', ['fire']);
    ok(await cond(G) === mx && (await enc(G)).sk.tameng === 1, 'giliran 1: kebal (' + r.message + ')');
    if (r.ditahan) ok(Number(r.ditahan) > 0 && /ditahan/.test(r.message), 'ditahan dilaporkan');
    r = await G.call('api_resolveCombat', ['reload']);
    ok(await cond(G) === mx && (await enc(G)).sk.tameng === 0, 'giliran 2: kebal');
    await gagal(() => G.call('api_resolveCombat', ['skill', 1]), /AEGIS belum siap/, 'jeda berlaku');
  }
  // sesudah perisai habis: tidak ada lagi penanda perisai, tidak ada laporan 'ditahan'
  for (let n = 0; n < 3; n++) {
    await H.sql(`update game.player_location set pending_encounter = pending_encounter || '{"ammoRemaining":9}'::jsonb where player_id = $1`, [G.id]);
    const r = await G.call('api_resolveCombat', ['fire']);
    ok(!('ditahan' in r) && (await enc(G)).sk.tameng === 0 && !/AEGIS menelan/.test(r.message), 'perisai habis: kerusakan tidak ditahan lagi');
  }

  console.log('0159 Aegis: lulus');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
