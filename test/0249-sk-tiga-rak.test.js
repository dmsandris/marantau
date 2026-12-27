// 0249: Kitab Dewa #4-#6 (Apollo di Himinbujang, Hephaestus di Jotunjumbo, Ariadne di Kabutheim), tertutup sampai SkRak3Open.
// Acak dikunci lewat config (balasan 0/100%) atau diuji sebagai batas rentang, bukan nilai.
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const gagal = async (fn, re, m) => {
  let err = null; try { await fn(); } catch (x) { err = x.message; }
  ok(err && re.test(err), m + ' (pesan: ' + err + ')');
};

(async () => {
  const H = await require('./harness').create();
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const set = (k, v) => H.sql(`select game.cfg_set($1, $2)`, [k, v]);
  await H.sql(`select game.cfg_set('GmUsernames', 'r3_gm'), game.cfg_set('S5aOpen', '1'), game.cfg_set('S5cOpen', '1'), game.cfg_set('FiturPenguji', ''),
    game.cfg_set('AsPustakaOpen', '1'), game.cfg_set('SkDewaOpen', '1')`);
  const G = await H.user('r3_gm'); await G.call('api_createCharacter', ['Juru Simpul', 'merchant']);
  const B = await H.user('r3_budi'); await B.call('api_createCharacter', ['Kapten Budi', 'merchant']);
  const tamat = u => H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, '{"tamat":true}'::jsonb)
    on conflict (player_id, quest_id) do update set step = 70, data = '{"tamat":true}'::jsonb`, [u.id]);
  const kota = (u, c) => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [u.id, c]);
  const cond = async u => Number((await one(`select condition c from game.ships where player_id = $1`, [u.id])).c);
  const setCond = (u, v) => H.sql(`update game.ships set condition = $2 where player_id = $1`, [u.id, v]);
  const ship = async u => (await one(`select game.ship_json($1) s`, [u.id])).s;
  const enc = async u => (await one(`select pending_encounter e from game.player_location where player_id = $1`, [u.id])).e;
  async function tempur(u, e) {
    await H.sql(`update game.player_location set city_id = 's5_p1', destination_city_id = 's5_p2', depart_at = now() - interval '1 hour',
      arrive_at = now() - interval '1 minute', pending_encounter = $2 where player_id = $1`, [u.id, JSON.stringify(e)]);
  }
  const monster = async (u, id, extra = {}) => Object.assign((await one(`select game.s5_monster_enc($1, $2) e`, [u.id, id])).e, extra);
  const lawan = async (u, extra = {}) => monster(u, 'mn_leviathan', Object.assign({ ammoRemaining: 30, maxAmmo: 30, enemyHp: 900000, enemyMaxHp: 6000 }, extra));
  const bocor = s => /sk_apollo|sk_forge|sk_ariadne|Delos|Lemnos|Labyrinth|"sk"|skillUsed/i.test(JSON.stringify(s));
  const BUKU = [
    ['bk_god_apollo', 's5_p1', 'Bragitha', 'h', 6, 'sk_apollo', 'v4'],
    ['bk_god_forge', 's5_p2', 'Tante Gerdana', 'j', 6, 'sk_forge', 'v5'],
    ['bk_god_ariadne', 's5_p3', 'Mbak Snotrani', 'k', 5, 'sk_ariadne', 'v6'],
  ];

  await tamat(G); await tamat(B);
  await G.call('api_s5', ['gm_dunia', 'seberang']);
  await H.sql(`update game.players set gold = 200000000 where player_id in ($1, $2)`, [G.id, B.id]);

  // 1. Gerbang tertutup: kartu tidak tampil, tidak bisa dibeli (termasuk oleh GM)
  ok((await one(`select value v from game.config where key = 'SkRak3Open'`)).v === '1', 'dibuka untuk semua sejak 0257');
  await H.sql(`select game.cfg_set('SkRak3Open', '0')`);
  for (const [bk, rak] of BUKU) {
    await kota(G, rak);
    const lib = await G.call('api_getLibrary', []);
    ok(!lib.available.some(x => x.BookId === bk), bk + ' tidak tampil saat tertutup');
    await gagal(() => G.call('api_buyBook', [bk]), /belum dibuka/, bk + ' tidak bisa dibeli saat tertutup');
  }
  await gagal(() => B.call('api_skill', ['gm_rak3', '1']), /Aksi tidak dikenal/, 'bukan GM tidak bisa membuka');
  const bukaGm = await G.call('api_skill', ['gm_rak3', '1']);
  ok(bukaGm.gm && bukaGm.gm.rak3 === '1', 'GM membuka lewat panel: ' + JSON.stringify(bukaGm.gm));
  ok((bukaGm.gm.pratinjau || []).map(p => p.visual).join() === 'v4,v5,v6' && bukaGm.gm.pratinjau.every(p => p.nama && p.buku && p.kata), 'GM mendapat bahan pratinjau tiga sinematik');

  // 2. Katalog, syarat semua buku DG rak itu (dengan nama penjaga), pembelian
  for (const [bk, rak, penjaga, huruf, n, sk, vis] of BUKU) {
    const c = await one(`select * from game.book_catalog where book_id = $1`, [bk]);
    ok(c.tier === 'GOD' && c.source === rak && Number(c.price) === 15000000 && c.ucapan.includes(penjaga), 'buku ' + bk);
    ok((await one(`select visual v from game.sk_catalog where skill_id = $1`, [sk])).v === vis, 'visual ' + sk);
    await kota(G, rak);
    let lib = await G.call('api_getLibrary', []);
    const k = lib.available.find(x => x.BookId === bk);
    ok(k && k.Locked.includes(penjaga) && k.Locked.includes('0/' + n) && !k.Lore && !bocor(lib), 'kartu terkunci tanpa bocor: ' + JSON.stringify(k));
    for (let i = 1; i <= n; i++) await G.call('api_buyBook', ['bk_as_' + huruf + i]);
    const emas = Number((await one(`select gold g from game.players where player_id = $1`, [G.id])).g);
    const rb = await G.call('api_buyBook', [bk]);
    ok(rb.skBaru === sk && rb.lore, 'beli ' + bk + ': skBaru dan lore');
    ok(emas - Number((await one(`select gold g from game.players where player_id = $1`, [G.id])).g) === 15000000, 'harga 15 jt');
    await G.call('api_skill', ['aktifkan', sk]);
  }
  await kota(B, 's5_p1');
  ok(!bocor(await B.call('api_getLibrary', [])), 'non-pemilik: rak tidak membocorkan skill');

  const sh = await ship(G), k = Number(sh.CannonDmgMul || 1), mx = Number(sh.EffectiveMaxCondition);
  const kena = (dt, kali) => [Math.round(6000 * 0.18 * dt * k * kali) - 1, Math.round(6000 * 0.32 * dt * k * kali) + 1];

  // 3. Apollo (slot 1): pasti kena, 3x, tanpa peluru, bisa dipakai lagi setelah jeda
  await set('SkBalasPersen', '0');
  await setCond(G, mx); await tempur(G, await lawan(G));
  let dt = Number((await enc(G)).dmgTaken || 1);
  let r = await G.call('api_resolveCombat', ['skill', 1]);
  let d = 900000 - Number(r.encounter.enemyHp), [lo, hi] = kena(dt, 3);
  ok(r.skillUsed.id === 'sk_apollo' && r.skillUsed.sambaran.length === 1 && d >= lo && d <= hi, 'Apollo 3x (' + d + ' dalam ' + lo + '-' + hi + ')');
  ok(Number(r.encounter.ammoRemaining) === 30 && r.skillUsed.cd >= 20 && r.skillUsed.cd <= 30, 'tanpa amunisi, jeda 20-30');
  await gagal(() => G.call('api_resolveCombat', ['skill', 1]), /belum siap/, 'ada jeda');

  // 4. Forge (slot 2): ditolak bila belum terluka (jatah tidak hangus), lalu pulih 60% luka pertempuran ini, sekali
  await setCond(G, mx - 1); await tempur(G, await lawan(G));      // luka lama (sebelum pertempuran) tidak dihitung
  await gagal(() => G.call('api_resolveCombat', ['skill', 2]), /belum terluka/, 'belum terluka ditolak');
  await G.call('api_resolveCombat', ['fire']);
  await setCond(G, mx - 1 - 50);
  r = await G.call('api_resolveCombat', ['skill', 2]);
  ok(r.skillUsed.id === 'sk_forge' && await cond(G) === mx - 21 && /\+30 Condition/.test(r.message), 'pulih 30 dari 50: ' + await cond(G) + ' · ' + r.message);
  await gagal(() => G.call('api_resolveCombat', ['skill', 2]), /sudah dipakai di pertempuran ini/, 'sekali per pertempuran');
  // balasan musuh tetap bisa terjadi pada ronde pemulihan
  await set('SkBalasPersen', '100');
  await setCond(G, mx); await tempur(G, await lawan(G));
  await set('SkBalasPersen', '0'); await G.call('api_resolveCombat', ['fire']); await set('SkBalasPersen', '100');
  await setCond(G, mx - 50);
  r = await G.call('api_resolveCombat', ['skill', 2]);
  ok(await cond(G) < mx - 20 && /Serangan balasan/.test(r.message) && /\+30 Condition/.test(r.message), 'pulih lalu dibalas: ' + await cond(G) + ' · ' + r.message);
  await set('SkBalasPersen', '0');

  // 5. Ariadne (slot 3): ronde jaring aman, 3 giliran tembakan pasti kena +50%, lalu normal lagi
  await setCond(G, mx); await tempur(G, await lawan(G, { smoke: true, enemyLevel: 30 }));   // peluang kena normal hanya 10%
  dt = Number((await enc(G)).dmgTaken || 1);
  r = await G.call('api_resolveCombat', ['skill', 3]);
  ok(r.skillUsed.id === 'sk_ariadne' && Number(r.encounter.enemyHp) === 900000 && await cond(G) === mx, 'jaring: tanpa damage dua arah');
  let hp = 900000; [lo, hi] = kena(dt, 1.5);
  for (let i = 1; i <= 3; i++) {
    await setCond(G, mx);
    r = await G.call('api_resolveCombat', ['fire']);
    d = hp - Number(r.encounter.enemyHp); hp = Number(r.encounter.enemyHp);
    ok(d >= lo && d <= hi && /menghantam/.test(r.message) && !/meleset/.test(r.message), 'terjerat giliran ' + i + ': pasti kena +50% (' + d + ' dalam ' + lo + '-' + hi + ') ' + r.message);
  }
  ok(Number((await enc(G)).sk.jerat || 0) === 0, 'jerat habis sesudah 3 giliran');

  // tembakan terjerat yang menumbangkan lawan: tidak ada balasan
  await set('SkBalasPersen', '100');
  await setCond(G, mx); await tempur(G, await lawan(G));
  await G.call('api_resolveCombat', ['skill', 3]);
  await H.sql(`update game.player_location set pending_encounter = jsonb_set(pending_encounter, '{enemyHp}', '1') where player_id = $1`, [G.id]);
  r = await G.call('api_resolveCombat', ['fire']);
  ok(!r.ongoing && !/merobek lambung/.test(r.message), 'tumbang oleh tembakan terjerat, tanpa balasan: ' + JSON.stringify([r.ongoing, r.message]));

  // 6. GM menutup lagi: buku tak tampil bagi yang belum punya
  await G.call('api_skill', ['gm_rak3', '0']);
  await H.sql(`insert into game.s5_state(player_id, dunia) values ($1, 'seberang') on conflict (player_id) do update set dunia = 'seberang'`, [B.id]);
  await kota(B, 's5_p1');
  ok(!(await B.call('api_getLibrary', [])).available.some(x => x.BookId === 'bk_god_apollo'), 'tertutup lagi');

  // 7. Laga Bebas: skill v4-v6 ikut dibawa beserta kenopnya
  const sk = (await one(`select game.wb_sk($1) j`, [G.id])).j;
  ok(sk.map(x => x.v).join() === 'v4,v5,v6', 'daftar laga: ' + JSON.stringify(sk));
  const wb = (await one(`select game.wb_cfg($1, 'penggempur') j`, [G.id])).j.wb;
  ok(wb.skV4Kali === 3 && wb.skV5Pulih === 25 && wb.skV6Detik === 4 && wb.skV1Kali === 2.5 && wb.skOn === 1, 'kenop laga: ' + JSON.stringify(wb));
  for (const f of ['game.sk_buku_buka(uuid,text)', 'game.wb_sk(uuid)', 'game.wb_cfg(uuid,text)', 'game.api_skill_bk3(jsonb)', 'game.api_resolvecombat_bk3(jsonb)'])
    for (const role of ['authenticated', 'anon']) ok(!(await one(`select has_function_privilege($1, $2, 'execute') x`, [role, f])).x, f + ' tertutup untuk ' + role);

  console.log('0249 tiga rak: lulus');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
