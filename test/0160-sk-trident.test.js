// Kitab Dewa #3 (0160): Poseidon's Trident di Glamorheim, skill Astrape's Judgment (1 tombak, pasti kena, 5x, sekali per pertempuran).
// Acak hanya pada rentang damage inti (0,18-0,32 HP maks); yang diuji adalah batas rentang, bukan nilai.
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const gagal = async (fn, re, m) => {
  let err = null; try { await fn(); } catch (x) { err = x.message; }
  ok(err && re.test(err), m + ' (pesan: ' + err + ')');
};

(async () => {
  const H = await require('./harness').create();
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  await H.sql(`select game.cfg_set('GmUsernames', 'tr_gm'), game.cfg_set('S5aOpen', '1'), game.cfg_set('S5cOpen', '1'), game.cfg_set('FiturPenguji', ''),
    game.cfg_set('AsPustakaOpen', '1'), game.cfg_set('SkDewaOpen', '1')`);
  const G = await H.user('tr_gm'); await G.call('api_createCharacter', ['Juru Tombak', 'merchant']);
  const B = await H.user('tr_budi'); await B.call('api_createCharacter', ['Kapten Budi', 'merchant']);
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
  const bocor = s => /sk_astrape|Astrape|"sk"|halilintar|skillUsed/i.test(JSON.stringify(s));

  for (const u of [G, B]) await tamat(u);
  await G.call('api_s5', ['gm_dunia', 'seberang']);
  await B.call('api_s5', ['gm_dunia', 'seberang']).catch(() => H.sql(`update game.player_location set city_id = 's5_p4' where player_id = $1`, [B.id]));

  // 1. Katalog
  const bk = await one(`select * from game.book_catalog where book_id = 'bk_god_trident'`);
  ok(bk && bk.tier === 'GOD' && bk.source === 's5_p6' && Number(bk.price) === 15000000 && bk.name === 'Poseidon’s Trident', 'buku Trident: ' + JSON.stringify(bk));
  ok(bk.deskripsi === 'I Tríaina tou Poseidóna' && /Leviathan/.test(bk.lore) && /Vorindah/.test(bk.ucapan), 'deskripsi, lore, ucapan');
  const sc = await one(`select * from game.sk_catalog where skill_id = 'sk_astrape'`);
  ok(sc && sc.nama === 'Astrape’s Judgment' && sc.visual === 'v3' && sc.jenis === 'damage', 'katalog skill');

  // 2. Rak Glamorheim: syarat semua buku DG rak ini (5)
  await kota(G, 's5_p6'); await H.sql(`update game.players set gold = 100000000 where player_id = $1`, [G.id]);
  let lib = await G.call('api_getLibrary', []);
  const kartu = lib.available.find(b => b.BookId === 'bk_god_trident');
  ok(kartu && /Vorindah/.test(kartu.Locked || '') && /0\/5/.test(kartu.Locked) && /Vorindah/.test(kartu.Ucapan) && !kartu.Lore, 'kartu terkunci 0/5: ' + JSON.stringify(kartu));
  ok(!bocor(lib), 'rak tidak membocorkan skill');
  await gagal(() => G.call('api_buyBook', ['bk_god_trident']), /Vorindah.*\(0\/5\)/, 'belum punya 5 buku Glamorheim');
  for (const v of ['bk_as_g1', 'bk_as_g2', 'bk_as_g3', 'bk_as_g4']) await G.call('api_buyBook', [v]);
  await gagal(() => G.call('api_buyBook', ['bk_god_trident']), /\(4\/5\)/, 'masih kurang satu');
  await G.call('api_buyBook', ['bk_as_g5']);
  const rb = await G.call('api_buyBook', ['bk_god_trident']);
  const m = rb.sk.milik.find(x => x.id === 'sk_astrape');
  ok(rb.skBaru === 'sk_astrape' && /Leviathan/.test(rb.lore || '') && m.sekali === true && m.cd === 0, 'sesudah beli: skBaru, lore, sekali, tanpa jeda');
  await G.call('api_skill', ['aktifkan', 'sk_astrape']);

  // 3. Non-pemilik
  await kota(B, 's5_p6');
  ok(!bocor(await B.call('api_getLibrary', [])) && !('sk' in await B.call('api_getGameState', [null])), 'non-pemilik: tanpa skill di rak & state');

  // 4. Pertempuran: 1 tombak pasti kena, 5x satu tembakan kena, sekali per pertempuran
  const sh = await ship(G), k = Number(sh.CannonDmgMul || 1), mx = Number(sh.EffectiveMaxCondition);
  for (let n = 0; n < 5; n++) {
    await H.sql(`update game.ships set condition = $2 where player_id = $1`, [G.id, mx]);
    await tempur(G, await monster(G, 'mn_leviathan', { ammoRemaining: 9, maxAmmo: 9, enemyHp: 900000, enemyMaxHp: 6000 }));
    const dt = Number((await enc(G)).dmgTaken || 1);
    const r = await G.call('api_resolveCombat', ['skill', 1]);
    const d = 900000 - Number(r.encounter.enemyHp);
    ok(r.skillUsed.id === 'sk_astrape' && r.skillUsed.sambaran.length === 1 && Number(r.skillUsed.sambaran[0]) === d, 'satu tombak, angka cocok');
    ok(d >= Math.round(6000 * 0.18 * dt * k * 5) - 1 && d <= Math.round(6000 * 0.32 * dt * k * 5) + 1, 'pasti kena, 5x tembakan (' + d + ')');
    ok(/tiang layar utama/.test(r.message), 'log menyebut tiang layar utama');
    await H.sql(`update game.ships set condition = $2 where player_id = $1`, [G.id, mx]);
    await gagal(() => G.call('api_resolveCombat', ['skill', 1]), /Astrape’s Judgment sudah dipakai di pertempuran ini\./, 'sekali per pertempuran');
    await G.call('api_resolveCombat', ['reload']);
    await H.sql(`update game.ships set condition = $2 where player_id = $1`, [G.id, mx]);
    await gagal(() => G.call('api_resolveCombat', ['skill', 1]), /sudah dipakai/, 'tetap habis sesudah tindakan lain');
  }
  // pertempuran baru: bisa dipakai lagi (sudah diuji di awal tiap putaran di atas)

  console.log('0160 Trident: lulus');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
