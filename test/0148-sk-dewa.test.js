// Kitab Dewa (0148): buku GOD, slot kitab, Jam Tempur, ronde kitab, kerahasiaan bagi non-pemilik.
// Tidak bergantung acak: peluang kena/balasan dikunci 0 atau 100 lewat game.config, damage diuji dalam rentang rumus.
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const gagal = async (fn, re, m) => {
  let err = null; try { await fn(); } catch (x) { err = x.message; }
  ok(err && re.test(err), m + ' (pesan: ' + err + ')');
};

(async () => {
  const H = await require('./harness').create();
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  await H.sql(`select game.cfg_set('GmUsernames', 'sk_gm'), game.cfg_set('S5aOpen', '1'), game.cfg_set('S5cOpen', '1'), game.cfg_set('FiturPenguji', ''),
    game.cfg_set('AsPustakaOpen', '1'), game.cfg_set('SkDewaOpen', '0')`);
  const G = await H.user('sk_gm'); await G.call('api_createCharacter', ['Juru Petir', 'merchant']);
  const B = await H.user('sk_budi'); await B.call('api_createCharacter', ['Kapten Budi', 'merchant']);
  const tamat = u => H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, '{"tamat":true}'::jsonb)
    on conflict (player_id, quest_id) do update set step = 70, data = '{"tamat":true}'::jsonb`, [u.id]);
  const gold = async u => Number((await one(`select gold from game.players where player_id = $1`, [u.id])).gold);
  const setGold = (u, n) => H.sql(`update game.players set gold = $2 where player_id = $1`, [u.id, n]);
  const kota = (u, c) => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [u.id, c]);
  const cond = async u => Number((await one(`select condition c from game.ships where player_id = $1`, [u.id])).c);
  const ship = async u => (await one(`select game.ship_json($1) s`, [u.id])).s;
  const enc = async u => (await one(`select pending_encounter e from game.player_location where player_id = $1`, [u.id])).e;
  const cfg = (k, v) => H.sql(`select game.cfg_set($1, $2)`, [k, String(v)]);
  async function tempur(u, e) {
    await H.sql(`update game.player_location set city_id = 's5_p1', destination_city_id = 's5_p2', depart_at = now() - interval '1 hour',
      arrive_at = now() - interval '1 minute', pending_encounter = $2 where player_id = $1`, [u.id, JSON.stringify(e)]);
  }
  const monster = async (u, id, extra = {}) => Object.assign((await one(`select game.s5_monster_enc($1, $2) e`, [u.id, id])).e, extra);
  const bocor = s => /sk_thor|Breaker's|"sk"|SkDewa|sk_cd|skillUsed/i.test(JSON.stringify(s));

  for (const u of [G, B]) await tamat(u);
  await G.call('api_s5', ['gm_dunia', 'seberang']);

  // ================= 1. Katalog =================
  const bk = await one(`select * from game.book_catalog where book_id = 'bk_god_thor'`);
  ok(bk && bk.tier === 'GOD' && bk.source === 's5_p5' && Number(bk.price) === 15000000, 'buku GOD Thor: ' + JSON.stringify(bk));
  ok(bk.name === 'Thor: Hammer of the Stormbreaker' && bk.deskripsi === 'Thor: I Sfýra tou Thyellomáchou', 'judul & deskripsi');
  ok(bk.special_effect === '' && bk.stat_effects === '{}', 'tanpa kode efek & tanpa stat di kartu');
  const sc = await one(`select * from game.sk_catalog where skill_id = 'sk_thor'`);
  ok(sc && sc.nama === "Breaker's Strike" && sc.book_id === 'bk_god_thor' && sc.visual === 'v1', 'katalog kitab');

  // ================= 2. Pustaka Valhalalo =================
  await kota(G, 's5_p5'); await setGold(G, 100000000);
  let lib = await G.call('api_getLibrary', []);
  ok(!lib.available.some(b => b.Tier === 'GOD'), 'gerbang tertutup: buku GOD tidak tampil');
  await gagal(() => G.call('api_buyBook', ['bk_god_thor']), /belum dibuka/, 'gerbang tertutup: tak bisa beli');

  await cfg('SkDewaOpen', 1);
  lib = await G.call('api_getLibrary', []);
  const kartu = lib.available.find(b => b.BookId === 'bk_god_thor');
  ok(kartu && kartu.Desc === 'Thor: I Sfýra tou Thyellomáchou' && /0\/5/.test(kartu.Locked || ''), 'kartu GOD terkunci 0/5: ' + JSON.stringify(kartu));
  ok(!bocor(lib), 'rak tidak membocorkan kitab: ' + JSON.stringify(kartu));
  await gagal(() => G.call('api_buyBook', ['bk_god_thor']), /Sagawati/, 'belum punya 5 buku Valhalalo');
  for (const v of ['bk_as_v1', 'bk_as_v2', 'bk_as_v3', 'bk_as_v4', 'bk_as_v5']) await G.call('api_buyBook', [v]);
  lib = await G.call('api_getLibrary', []);
  ok(!lib.available.find(b => b.BookId === 'bk_god_thor').Locked, 'syarat terpenuhi: kartu terbuka');
  await kota(G, 's5_p1');
  await gagal(() => G.call('api_buyBook', ['bk_god_thor']), /tidak dijual di kota ini/, 'hanya di Valhalalo');
  await kota(G, 's5_p5');
  const g0 = await gold(G);
  const rb = await G.call('api_buyBook', ['bk_god_thor']);
  ok(await gold(G) === g0 - 15000000, 'beli 15.000.000');
  ok(rb.sk && rb.sk.milik.length === 1 && rb.sk.milik[0].id === 'sk_thor' && rb.sk.milik[0].slot === null, 'sesudah beli: kitab dimiliki, belum aktif');
  lib = await G.call('api_getLibrary', []);
  ok(lib.owned.find(b => b.BookId === 'bk_god_thor').Desc, 'rak pribadi memuat deskripsi');
  await gagal(() => G.call('api_buyBook', ['bk_god_thor']), /sudah punya/, 'tidak bisa dua kali');
  // Mare tidak menjual buku GOD
  await kota(B, 'sunda_empire');
  await gagal(() => B.call('api_buyBook', ['bk_god_thor']), /tidak dijual di kota ini/, 'Mare tak bisa beli');

  // ================= 3. Rahasia bagi kapten tanpa kitab =================
  const sB = await B.call('api_getGameState', []);
  ok(!('sk' in sB), 'state non-pemilik tanpa kunci sk');
  await gagal(() => B.call('api_skill', ['daftar']), /^Aksi tidak dikenal\.$/, 'api_skill: pesan umum');
  await tempur(B, await monster(B, 'mn_kraken', { ammoRemaining: 5, maxAmmo: 5, enemyHp: 100000, enemyMaxHp: 100000 }));
  await gagal(() => B.call('api_resolveCombat', ['skill', 1]), /^Taktik tidak dikenali: skill$/, 'taktik skill: sama dengan taktik asing');
  await gagal(() => B.call('api_resolveCombat', ['sihir']), /^Taktik tidak dikenali: sihir$/, 'pembanding: taktik asing');
  const rB = await B.call('api_resolveCombat', ['reload']);
  ok(!('sk' in (rB.encounter || {})) && !('sk' in (await enc(B))), 'pertempuran non-pemilik tanpa Jam Tempur');
  ok(!bocor(rB), 'respons tempur non-pemilik bersih');

  // pemilik: gerbang tertutup = semua hilang
  await cfg('SkDewaOpen', 0);
  ok(!('sk' in await G.call('api_getGameState', [])), 'gerbang tertutup: pemilik pun tanpa kunci sk');
  await gagal(() => G.call('api_skill', ['daftar']), /^Aksi tidak dikenal\.$/, 'gerbang tertutup: api_skill');
  await cfg('SkDewaOpen', 1);

  // ================= 4. Slot =================
  const sG = (await G.call('api_getGameState', [])).sk;
  ok(sG && sG.maks === 3 && sG.milik.length === 1 && sG.jam.fire === 2 && sG.jam.skill === 3, 'state pemilik: ' + JSON.stringify(sG));
  await tempur(G, await monster(G, 'mn_kraken'));
  await gagal(() => G.call('api_skill', ['aktifkan', 'sk_thor']), /Merapat/, 'aktifkan hanya saat merapat');
  await kota(G, 's5_p5');
  await gagal(() => G.call('api_skill', ['aktifkan', 'sk_lain']), /bukan milikmu/, 'kitab yang tidak dimiliki');
  let ra = await G.call('api_skill', ['aktifkan', 'sk_thor']);
  ok(ra.sk.milik[0].slot === 1, 'masuk slot 1');
  await gagal(() => G.call('api_skill', ['aktifkan', 'sk_thor']), /sudah kau bawa/, 'tidak dua kali');
  // batas slot: kitab uji kedua (memakai buku V1 yang sudah dimiliki), SkSlotMaks 1
  await H.sql(`insert into game.sk_catalog(skill_id, nama, teks, log, book_id, visual, konteks, cfg) values
    ('sk_uji', 'Kitab Uji', 'uji', '{musuh} {sambaran}', 'bk_as_v1', 'v0', array['pirate'], 'SkUji')`);
  await cfg('SkSlotMaks', 1);
  await gagal(() => G.call('api_skill', ['aktifkan', 'sk_uji']), /Hanya 1 kitab/, 'slot penuh');
  await cfg('SkSlotMaks', 3);
  ra = await G.call('api_skill', ['aktifkan', 'sk_uji']);
  ok(ra.sk.milik.find(m => m.id === 'sk_uji').slot === 2, 'kitab kedua di slot 2');
  ra = await G.call('api_skill', ['lepas', 'sk_uji']);
  ok(ra.sk.milik.find(m => m.id === 'sk_uji').slot === null, 'lepas');
  await gagal(() => G.call('api_skill', ['lepas', 'sk_uji']), /tidak sedang/, 'lepas dua kali');
  await H.sql(`delete from game.sk_catalog where skill_id = 'sk_uji'`);

  // ================= 5. Cooldown menurut stat (Combat + Luck) =================
  const cdHarap = async () => {
    const s = (await one(`select game.stats_json($1) s`, [G.id])).s;
    return Math.round(Math.max(10, Math.min(20, 20 - (Number(s.Combat) + Number(s.Luck) - 200) / 40)));
  };
  await H.sql(`update game.character_stats set combat = 130, luck = 100 where player_id = $1`, [G.id]);
  const cd1 = Number((await one(`select game.sk_cd($1, 'sk_thor') c`, [G.id])).c);
  ok(cd1 === await cdHarap() && cd1 > 10 && cd1 < 20, 'cooldown sedang: ' + cd1);
  await H.sql(`update game.character_stats set combat = 600, luck = 600 where player_id = $1`, [G.id]);
  ok(Number((await one(`select game.sk_cd($1, 'sk_thor') c`, [G.id])).c) === 10, 'batas bawah 10 dtk');
  await H.sql(`update game.character_stats set combat = 1, luck = 1 where player_id = $1`, [G.id]);
  ok(Number((await one(`select game.sk_cd($1, 'sk_thor') c`, [G.id])).c) === 20, 'batas atas 20 dtk');
  await H.sql(`update game.character_stats set combat = 130, luck = 100 where player_id = $1`, [G.id]);
  const CD = await cdHarap();

  // ================= 6. Ronde kitab melawan monster =================
  await cfg('SkThorKena', 100); await cfg('SkBalasPersen', 0);
  const sh = await ship(G), k = Number(sh.CannonDmgMul || 1), mx = Number(sh.EffectiveMaxCondition);
  await H.sql(`update game.ships set condition = $2 where player_id = $1`, [G.id, mx]);
  await tempur(G, await monster(G, 'mn_leviathan', { ammoRemaining: 4, maxAmmo: 4, enemyHp: 100000, enemyMaxHp: 6000 }));
  let r = await G.call('api_resolveCombat', ['skill', 1]);
  const dmg = 100000 - Number(r.encounter.enemyHp);
  const lo = 3 * Math.round(140 * k * 1.6 * 0.72) - 3, hi = 3 * Math.round(140 * k * 1.6 * 1.28) + 3;
  ok(r.ongoing && dmg >= lo && dmg <= hi, 'tiga sambaran = 3 x 140 x ' + k + ' x 1,6 (' + lo + '-' + hi + '): ' + dmg);
  ok(Number(r.encounter.ammoRemaining) === 4, 'amunisi tidak berkurang');
  ok(await cond(G) === mx, 'tanpa balasan (peluang 0)');
  ok(/Breaker's Strike turun, tiga sambaran: -\d+, -\d+, -\d+\./.test(r.message), 'teks ronde: ' + r.message);
  ok(r.skillUsed && r.skillUsed.id === 'sk_thor' && r.skillUsed.cd === CD, 'skillUsed + cooldown');
  ok(Array.isArray(r.skillUsed.sambaran) && r.skillUsed.sambaran.length === 3 && r.skillUsed.sambaran.reduce((x, y) => x + Number(y), 0) === dmg, 'sambaran per petir untuk animasi: ' + JSON.stringify(r.skillUsed.sambaran));
  ok(Number(r.encounter.sk.jam) === 3 && Number(r.encounter.sk.siap.sk_thor) === 3 + CD, 'Jam Tempur: ' + JSON.stringify(r.encounter.sk));
  await gagal(() => G.call('api_resolveCombat', ['skill', 1]), new RegExp(`belum siap \\(${CD} dtk lagi\\)`), 'cooldown berjalan');
  await gagal(() => G.call('api_resolveCombat', ['skill', 2]), /Slot itu kosong/, 'slot kosong');
  // tembakan memajukan jam 2 dtk; isi ulang 3 dtk
  await cfg('SkJamFire', 2);
  let jam = 3;
  while (jam < 3 + CD) {
    const e = await enc(G);
    const t = Number(e.ammoRemaining) > 0 ? 'fire' : 'reload';
    await H.sql(`update game.ships set condition = $2 where player_id = $1`, [G.id, mx]);   // balasan Leviathan tak boleh menenggelamkan
    r = await G.call('api_resolveCombat', [t]);
    jam += t === 'fire' ? 2 : 3;
    ok(Number(r.encounter.sk.jam) === jam, 'jam maju ' + t + ': ' + r.encounter.sk.jam + ' vs ' + jam);
  }
  r = await G.call('api_resolveCombat', ['skill', 1]);
  ok(r.skillUsed && Number(r.encounter.sk.siap.sk_thor) === jam + 3 + CD, 'kitab siap lagi setelah jam cukup');

  // semua meleset
  await cfg('SkThorKena', 0);
  await tempur(G, await monster(G, 'mn_kraken', { enemyHp: 100000, enemyMaxHp: 3000 }));
  r = await G.call('api_resolveCombat', ['skill', 1]);
  ok(Number(r.encounter.enemyHp) === 100000 && /meleset, meleset, meleset/.test(r.message), 'semua meleset: ' + r.message);
  ok(Number(r.encounter.sk.jam) === 3, 'pertempuran baru: jam mulai dari 0');

  // balasan monster = persen kondisi maks
  await cfg('SkBalasPersen', 100);
  await H.sql(`update game.ships set condition = $2 where player_id = $1`, [G.id, mx]);
  await tempur(G, await monster(G, 'mn_leviathan', { enemyHp: 100000, enemyMaxHp: 6000 }));
  r = await G.call('api_resolveCombat', ['skill', 1]);
  const luka = mx - await cond(G);
  ok(luka >= Math.round(mx * 0.19 * 0.7) - 1 && luka <= Math.round(mx * 0.19 * 1.3) + 1 && /Serangan balasan Leviathan/.test(r.message), 'balasan Leviathan: ' + luka + ' / ' + r.message);
  await cfg('SkBalasPersen', 0); await cfg('SkThorKena', 100);

  // ================= 7. Konteks: bos & Tony ditolak, bajak laut acak boleh =================
  await H.sql(`update game.ships set condition = $2 where player_id = $1`, [G.id, mx]);
  await tempur(G, { enemyLevel: 3, enemyName: 'Bos Uji', enemyMaxHp: 500, enemyHp: 500, maxAmmo: 3, ammoRemaining: 3, round: 1, boss: 'uji' });
  await gagal(() => G.call('api_resolveCombat', ['skill', 1]), /Langit diam/, 'bos quest ditolak');
  await tempur(G, { enemyLevel: 3, enemyName: 'Tony', enemyMaxHp: 5000, enemyHp: 5000, maxAmmo: 3, ammoRemaining: 3, round: 1, kind: 'tony', boss: 'tony' });
  await gagal(() => G.call('api_resolveCombat', ['skill', 1]), /Langit diam/, 'Tony ditolak');
  ok(!('sk' in (await enc(G))), 'Tony: jam tidak ditulis');
  await tempur(G, { enemyLevel: 2, enemyName: 'Bajak Uji', enemyMaxHp: 90, enemyHp: 100000, maxAmmo: 3, ammoRemaining: 0, round: 1, randomPirate: true });
  r = await G.call('api_resolveCombat', ['skill', 1]);
  const dP = 100000 - Number(r.encounter.enemyHp);
  ok(dP >= 3 * Math.round(90 * 0.18 * k * 1.6) - 3 && dP <= 3 * Math.round(90 * 0.32 * k * 1.6) + 3, 'bajak laut: persen HP x pengali (' + dP + ')');
  ok(Number(r.encounter.ammoRemaining) === 0, 'boleh dipakai saat meriam kosong');
  // kemenangan lewat kitab = kemenangan biasa (jarahan gold)
  await tempur(G, { enemyLevel: 2, enemyName: 'Bajak Uji', enemyMaxHp: 90, enemyHp: 1, maxAmmo: 3, ammoRemaining: 3, round: 1, randomPirate: true });
  const gW = await gold(G);
  r = await G.call('api_resolveCombat', ['skill', 1]);
  ok(!r.ongoing && r.result === 'won' && await gold(G) > gW, 'menang lewat kitab + jarahan: ' + r.message);
  ok(!(await enc(G)), 'pertempuran selesai');

  // ================= 9. Alat uji GM (0149) =================
  await gagal(() => B.call('api_skill', ['gm_ulang']), /^Aksi tidak dikenal\.$/, 'non-GM: gm_ulang = aksi asing');
  await gagal(() => B.call('api_skill', ['gm_status']), /^Aksi tidak dikenal\.$/, 'non-GM: gm_status = aksi asing');
  await kota(G, 's5_p5');
  let gs = await G.call('api_skill', ['gm_status']);
  ok(gs.gm.buku.length === 1, 'gm_status: buku GOD tercatat');
  const gU = await gold(G);
  gs = await G.call('api_skill', ['gm_ulang']);
  ok(gs.gm.buku.length === 0 && Number(gs.gm.kembali) === 15000000 && await gold(G) === gU + 15000000, 'gm_ulang: buku dihapus, gold kembali');
  ok(Number((await one(`select count(*) n from game.sk_slot where player_id = $1`, [G.id])).n) === 0, 'gm_ulang: slot kosong');
  ok(!('sk' in (await G.call('api_getGameState', [null]))), 'gm_ulang: state kembali tanpa kunci sk');
  const rb2 = await G.call('api_buyBook', ['bk_god_thor']);
  ok(rb2.sk && rb2.sk.milik[0].slot === null, 'GM bisa membeli ulang dan melihat alur pertama kali');

  console.log('0148 Kitab Dewa: lulus');
  process.exit(0);
})().catch(e => { console.error('GAGAL:', e.stack); process.exit(1); });
