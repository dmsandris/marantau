// 0284: skill di pencegatan Tony and Gank. Tertutup sampai SkTonyOpen; penguji selalu bisa.
// Acak dikunci lewat config/param (balasan tetap 10%, sambaran pasti kena, gudang mesiu 0/100%).
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const gagal = async (fn, re, m) => {
  let err = null; try { await fn(); } catch (x) { err = x.message; }
  ok(err && re.test(err), m + ' (pesan: ' + err + ')');
};

(async () => {
  const H = await require('./harness').create();
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const set = (k, v) => H.sql(`select game.cfg_set($1, $2)`, [k, String(v)]);
  await set('GmUsernames', 'tn_gm'); await set('FiturPenguji', 'tn_gm'); await set('SkDewaOpen', '1'); await set('JdTonyMode', 'normal');
  await set('TonyHitPctMin', 10); await set('TonyHitPctMax', 10); await set('TonyPowderChance', 0);
  await set('SkThorKena', 100);
  ok((await one(`select value v from game.config where key = 'SkTonyOpen'`)).v === '0', 'bawaan tertutup');

  const buat = async (nama, ch) => { const u = await H.user(nama); await u.call('api_createCharacter', [ch, 'merchant']); return u; };
  const G = await buat('tn_gm', 'Juru Uji'), B = await buat('tn_budi', 'Kapten Budi'), N = await buat('tn_nina', 'Kapten Nina');
  const milik = async (u, ids) => {
    await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, '{"tamat":true}'::jsonb)
      on conflict (player_id, quest_id) do update set step = 70, data = '{"tamat":true}'::jsonb`, [u.id]);
    await H.sql(`delete from game.sk_slot where player_id = $1`, [u.id]);
    let n = 0;
    for (const id of ids) {
      await H.sql(`insert into game.player_books(player_id, book_id) select $1, book_id from game.sk_catalog where skill_id = $2 on conflict do nothing`, [u.id, id]);
      await H.sql(`insert into game.sk_slot(player_id, slot, skill_id) values ($1, $2, $3)`, [u.id, ++n, id]);
    }
  };
  const maxc = async u => Number((await one(`select game.voy_max_cond($1) m`, [u.id])).m);
  const cond = async u => Number((await one(`select condition c from game.ships where player_id = $1`, [u.id])).c);
  const enc = async u => (await one(`select pending_encounter e from game.player_location where player_id = $1`, [u.id])).e;
  const kepung = async (u, extra = {}) => {
    const e = Object.assign({ kind: 'tony', boss: 'tony', raidId: 0, goldPct: 60, enemyName: 'Armada Tony and Gank', enemyLevel: 8,
      enemyMaxHp: 1000000, enemyHp: 1000000, dmgTaken: 0.04, noTalkMsg: 'Tidak.', maxAmmo: 30, ammoRemaining: 30, round: 1, fought: false,
      rolledAt: new Date().toISOString(), lastAt: Date.now() }, extra);
    await H.sql(`update game.ships set condition = game.voy_max_cond($1) where player_id = $1`, [u.id]);
    await H.sql(`update game.player_location set city_id = 'sunda_empire', destination_city_id = 'toogood', depart_at = now() - interval '2 minutes',
      arrive_at = now() + interval '1 hour', pending_encounter = $2 where player_id = $1`, [u.id, JSON.stringify(e)]);
  };
  const pakai = (u, slot = 1) => u.call('api_resolveCombat', ['skill', slot]);
  const aksi = (u, t) => u.call('api_resolveCombat', [t]);
  const lihat = async u => (await u.call('api_getGameState', [null])).sk;

  await milik(G, ['sk_thor', 'sk_aegis', 'sk_forge']); await milik(B, ['sk_thor']);

  // 1. Gerbang tertutup: pemain biasa seperti sebelumnya, penguji bisa
  await kepung(B);
  ok(!(await lihat(B)).tony, 'penanda klien tidak ada saat tertutup');
  await gagal(() => pakai(B), /Langit diam/, 'tertutup: ditolak dengan pesan lama');
  let r = await aksi(B, 'reload');
  ok(!r.encounter.sk, 'tertutup: encounter tidak disentuh');
  await kepung(N);
  await gagal(() => pakai(N), /Taktik tidak dikenali: skill/, 'tanpa buku: seperti taktik asing');
  await gagal(() => B.call('api_skill', ['gm_tony', '1']), /Aksi tidak dikenal/, 'bukan GM tidak bisa membuka');
  await kepung(G);
  ok((await lihat(G)).tony === true, 'penguji mendapat penanda');
  await gagal(() => G.call('api_tonyRaid', ['skill']), /Taktik tidak dikenali/, 'api lama tidak menerima skill');

  // 2. Serangan: tiga sambaran x tembakan biasa, tanpa amunisi, tanpa undian gudang mesiu, armada tetap membalas
  await set('TonyPowderChance', 100);
  await kepung(G);
  const m = await maxc(G), satu = Number((await one(`select game.voy_round(1000000 * 0.18 * 0.04 * coalesce(nullif(game.voy_num(game.ship_json($1) -> 'CannonDmgMul'), 0), 1) * 2.8) v`, [G.id])).v);
  r = await pakai(G, 1);
  const s = r.skillUsed.sambaran;
  ok(r.ongoing && s.length === 3 && s.every(d => d >= satu * 1.6 - 2 && d <= satu * 1.6 * 0.32 / 0.18 + 2), 'sambaran = tembakan x 1.6: ' + s + ' / ' + satu);
  ok(r.encounter.enemyHp === 1000000 - s.reduce((a, b) => a + b, 0) && r.encounter.ammoRemaining === 30, 'HP berkurang sebesar sambaran, amunisi utuh');
  ok(r.conditionDelta < 0 && (await cond(G)) < m, 'armada membalas');
  await gagal(() => pakai(G, 1), /belum siap/, 'jeda berlaku');
  await set('TonyPowderChance', 0);

  // 3. Perisai: ronde memanggil tanpa balasan, dua giliran berikutnya ditahan, sesudahnya kena lagi
  await kepung(G);
  r = await pakai(G, 2);
  ok(r.conditionDelta === 0 && (await cond(G)) === m && r.encounter.sk.tameng === 2, 'memanggil perisai');
  for (const n of [1, 2]) {
    r = await aksi(G, 'reload');
    ok(r.ditahan > 0 && r.conditionDelta === 0 && (await cond(G)) === m && /ditahan/.test(r.message), 'ditahan ' + n);
  }
  r = await aksi(G, 'reload');
  ok(!r.ditahan && r.conditionDelta < 0 && (await cond(G)) < m, 'perisai habis');

  // 4. Pemulihan: ditolak bila belum terluka, 60% luka, sekali per pertempuran
  await kepung(G);
  await gagal(() => pakai(G, 3), /belum terluka/, 'belum terluka');
  await aksi(G, 'reload'); await aksi(G, 'reload');
  const luka = m - (await cond(G));
  r = await pakai(G, 3);
  const pulih = Number((await one(`select game.voy_round($1::numeric * 0.6) v`, [luka])).v);
  ok(new RegExp('\\(\\+' + pulih + ' Condition\\)').test(r.message) && (await cond(G)) > m - luka, 'dipulihkan ' + pulih + ': ' + r.message);
  await gagal(() => pakai(G, 3), /sudah dipakai/, 'sekali saja');

  // 5. Jerat: tiga tembakan pasti kena dan lebih keras; isi ulang tidak menghabiskan jatah
  await milik(G, ['sk_ariadne', 'sk_astrape']);
  await kepung(G);
  r = await pakai(G, 1);
  ok(r.conditionDelta === 0 && r.encounter.sk.jerat === 3, 'memanggil jerat');
  r = await aksi(G, 'reload');
  ok(r.encounter.sk.jerat === 3, 'isi ulang tidak mengurangi');
  await H.sql(`update game.ships set condition = game.voy_max_cond($1) where player_id = $1`, [G.id]);
  for (const sisa of [2, 1, 0]) {
    r = await aksi(G, 'fire');
    ok(r.hit === true && r.encounter.sk.jerat === sisa && r.damage >= satu * 1.5 - 2, 'tembakan pasti, sisa ' + sisa + ' dmg ' + r.damage);
  }

  // 6. Astrape: sekali; hasil akhir tetap membawa animasi skill
  await kepung(G, { enemyMaxHp: 1000000, enemyHp: 100001 });
  await H.sql(`update game.ships set condition = game.voy_max_cond($1) where player_id = $1`, [G.id]);
  r = await pakai(G, 2);
  ok(r.ongoing === false && r.result === 'repelled' && r.skillUsed.sambaran.length === 1 && !r.gold, 'Tony kabur oleh sambaran, tanpa hadiah: ' + r.result);

  // 7. GM membuka untuk semua
  const buka = await G.call('api_skill', ['gm_tony', '1']);
  ok(buka.gm.tony === '1', 'GM membuka');
  await kepung(B);
  ok((await lihat(B)).tony === true && (await pakai(B)).skillUsed.id === 'sk_thor', 'pemilik buku bisa');
  await kepung(N);
  await gagal(() => pakai(N), /Taktik tidak dikenali: skill/, 'tanpa buku tetap tidak bisa');
  ok(!(await aksi(N, 'reload')).encounter.sk && !(await lihat(N)), 'tanpa buku: tidak ada jejak skill');

  console.log('OK 0284 skill tony');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
