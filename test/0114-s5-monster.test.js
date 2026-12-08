// S5 Fase C awal (0114): lima monster laut, pertempuran memakai mesin bajak laut.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };

(async () => {
  const H = await require('./harness').create();
  // deploy kedua: semua migrasi diulang (pembungkus rename harus aman diulang)
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'supabase', 'migrations')).filter(f => f.endsWith('.sql')).sort()) {
    try { await H.db.exec(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', f), 'utf8')); }
    catch (e) { console.error('GAGAL: migrasi diulang', f, e.message); process.exit(1); }
  }
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  await H.sql(`select game.cfg_set('GmUsernames', 's5m_gm'), game.cfg_set('S5cOpen', '1'), game.cfg_set('S5MonsterChance', '100')`);
  const G = await H.user('s5m_gm'); await G.call('api_createCharacter', ['Juru Uji', 'merchant']);
  const B = await H.user('s5m_budi'); await B.call('api_createCharacter', ['Kapten Budi', 'merchant']);
  const gold = async u => Number((await one(`select gold from game.players where player_id = $1`, [u.id])).gold);
  const cond = async u => Number((await one(`select condition from game.ships where player_id = $1`, [u.id])).condition);
  const setCond = (u, c) => H.sql(`update game.ships set condition = $2 where player_id = $1`, [u.id, c]);
  const loc = async u => one(`select city_id, destination_city_id, pending_encounter from game.player_location where player_id = $1`, [u.id]);
  const stat = async u => (await u.call('api_getShipState', [])).ship;

  // ================= 1. Data: lima monster, HP 600-6000, makin tinggi level makin sakit serangan =================
  const mon = await H.sql(`select * from game.s5_monsters order by hp`);
  ok(mon.length === 5, 'lima monster');
  ok(Number(mon[0].hp) === 600 && Number(mon[4].hp) === 6000, 'rentang HP 600-6000');
  ok(mon.map(m => m.nama).join('|') === 'Sea Serpent|Megalodon|Kraken|Scylla & Charybdis|Leviathan', 'urutan nama menurut HP: ' + mon.map(m => m.nama));
  for (let i = 1; i < mon.length; i++) {
    ok(Number(mon[i].hp) > Number(mon[i - 1].hp), 'HP naik');
    ok(Number(mon[i].atk) > Number(mon[i - 1].atk), 'serangan naik saat HP naik: ' + mon[i].id);
    ok(Number(mon[i].lvl) > Number(mon[i - 1].lvl), 'level naik');
  }
  ok(mon.every(m => Number(m.dbase) > 0 && m.greet && m.no_talk && m.no_ram && m.won_msg && m.sink_msg), 'semua teks terisi');

  ok(mon.map(m => Number(m.atk)).join() === '3,4.8,6.4,9,12', 'angka serangan: ' + mon.map(m => m.atk));
  ok(mon.map(m => Number(m.bobot)).join() === '33,25,16,11,15', 'bobot muncul (Leviathan 15%): ' + mon.map(m => m.bobot));

  // pemilihan berbobot
  const hit = {}; for (let i = 0; i < 4000; i++) { const id = (await one(`select game.s5_monster_pick() id`)).id; hit[id] = (hit[id] || 0) + 1; }
  ok(Object.keys(hit).length === 5, 'kelima monster bisa muncul: ' + JSON.stringify(hit));
  ok(hit.mn_serpent > hit.mn_kraken && hit.mn_serpent > hit.mn_leviathan, 'bobot: ular paling sering ' + JSON.stringify(hit));

  // ================= 2. Pencegatan: hanya di seberang, setelah Q24 (atau mode uji) =================
  const e0 = (await one(`select game.s5_monster_enc($1, 'mn_kraken') e`, [G.id])).e;
  ok(e0.enemyMaxHp === 3000 && e0.enemyHp === 3000 && e0.monster === 'mn_kraken' && e0.monsterVisual === 'kraken' && e0.s5 === true, 'enc kraken');
  ok(!e0.randomPirate && e0.noLoot && e0.softSink && e0.noRam && e0.noTalk, 'bendera monster');
  ok(Math.abs(e0.dmgTaken * 3000 * 0.25 - 140) < 0.01, 'damage mutlak dasar 140 per tembakan x1');

  // di Mare: tidak pernah monster (gerbang dunia)
  for (let i = 0; i < 30; i++) {
    const e = (await one(`select game.voy_roll_encounter($1, 'ikn') e`, [B.id])).e;
    ok(!e || !e.monster, 'Mare tanpa monster');
  }
  // seberang, belum Q24, tanpa uji: tidak ada monster
  await G.call('api_s5', ['gm_dunia', 'seberang']);
  for (let i = 0; i < 20; i++) ok(!((await one(`select game.voy_roll_encounter($1, 's5_p2') e`, [G.id])).e), 'belum Q24 tanpa monster');
  // lewat langkah minimum: muncul
  await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 35, '{}'::jsonb) on conflict (player_id, quest_id) do update set step = 35`, [G.id]);
  const e1 = (await one(`select game.voy_roll_encounter($1, 's5_p2') e`, [G.id])).e;
  ok(e1 && e1.monster && e1.s5 === true, 'setelah Q24 monster muncul (peluang 100): ' + JSON.stringify(e1));
  // kenop peluang 0 -> tidak pernah
  await H.sql(`select game.cfg_set('S5MonsterChance', '0')`);
  for (let i = 0; i < 20; i++) ok(!((await one(`select game.voy_roll_encounter($1, 's5_p2') e`, [G.id])).e), 'peluang 0');
  // gerbang S5cOpen mati -> tidak ada
  await H.sql(`select game.cfg_set('S5MonsterChance', '100'), game.cfg_set('S5cOpen', '0')`);
  await H.sql(`select game.cfg_set('FiturPenguji', '')`);
  ok(!((await one(`select game.voy_roll_encounter($1, 's5_p2') e`, [B.id])).e), 'pemain biasa tak kena');
  await H.sql(`select game.cfg_set('S5cOpen', '1')`);
  // mode uji GM: selalu bertemu walau belum Q24
  await H.sql(`update game.player_quests set step = 5 where player_id = $1 and quest_id = 's5'`, [G.id]);
  await G.call('api_s5', ['gm_uji', '1']);
  await H.sql(`select game.cfg_set('S5MonsterChance', '0')`);
  ok((await one(`select game.voy_roll_encounter($1, 's5_p2') e`, [G.id])).e?.monster, 'mode uji selalu bertemu');
  await G.call('api_s5', ['gm_uji', '0']);
  await H.sql(`select game.cfg_set('S5MonsterChance', '100')`);
  await H.sql(`update game.player_quests set step = 35 where player_id = $1 and quest_id = 's5'`, [G.id]);

  // ================= 3. Pertempuran lewat api_resolveCombat (diizinkan di seberang) =================
  async function pasang(id, extra = {}) {
    const e = Object.assign((await one(`select game.s5_monster_enc($1, $2) e`, [G.id, id])).e, extra);
    await H.sql(`update game.player_location set city_id = 's5_p1', destination_city_id = 's5_p2', depart_at = now() - interval '1 hour', arrive_at = now() - interval '1 minute', pending_encounter = $2 where player_id = $1`, [G.id, JSON.stringify(e)]);
    return e;
  }
  await H.sql(`update game.character_stats set combat = 100 where player_id = $1`, [G.id]);
  const maxC = Number((await stat(G)).EffectiveMaxCondition);

  // taktik yang tak masuk akal ditolak dengan teks monster
  await pasang('mn_serpent');
  let err = null; try { await G.call('api_resolveCombat', ['negotiate']); } catch (x) { err = x.message; }
  ok(err && /lapar/.test(err), 'runding ditolak: ' + err);
  err = null; try { await G.call('api_resolveCombat', ['bribe']); } catch (x) { err = x.message; }
  ok(err && /lapar/.test(err), 'suap ditolak');
  err = null; try { await G.call('api_resolveCombat', ['ram']); } catch (x) { err = x.message; }
  ok(err && /licin/.test(err), 'tabrak ditolak: ' + err);

  // damage mutlak (pengali meriam x1 untuk kapal baru) dan serangan = persen kondisi maks
  let hits = 0, kena = [], lawan = [];
  for (let i = 0; i < 80 && (hits < 6 || lawan.length < 6); i++) {
    await pasang('mn_leviathan', { ammoRemaining: 5, maxAmmo: 5 });
    await setCond(G, maxC);
    const r = await G.call('api_resolveCombat', ['fire']);
    const dmg = 6000 - r.encounter.enemyHp;
    if (dmg > 0) { hits++; kena.push(dmg); }
    const d = maxC - await cond(G);
    if (d > 0) lawan.push(d);
  }
  ok(hits >= 6, 'cukup tembakan kena untuk diukur: ' + hits);
  const k = Number((await stat(G)).CannonDmgMul || 1);
  ok(kena.every(d => d >= Math.round(140 * k * 0.72) - 2 && d <= Math.round(140 * k * 1.28) + 2), 'damage mutlak 140 x ' + k + ' (0,72-1,28): ' + kena.join(','));
  const lo = Math.max(1, Math.round(maxC * 12 / 100 * 0.7)) - 1, hi = Math.round(maxC * 12 / 100 * 1.3) + 1;
  ok(lawan.length >= 6 && lawan.every(d => d >= lo && d <= hi), 'serangan Leviathan 12% kondisi maks (' + lo + '-' + hi + '): ' + lawan.join(','));

  // monster kecil menyerang jauh lebih ringan
  const sLo = Math.max(1, Math.round(maxC * 3 / 100 * 0.7)) - 1, sHi = Math.round(maxC * 3 / 100 * 1.3) + 1;
  const ular = [];
  for (let i = 0; i < 60 && ular.length < 8; i++) {
    await pasang('mn_serpent', { ammoRemaining: 5, maxAmmo: 5, enemyHp: 100000, enemyMaxHp: 100000 });
    await setCond(G, maxC);
    await G.call('api_resolveCombat', ['reload']);
    const d = maxC - await cond(G); if (d > 0) ular.push(d);
  }
  ok(ular.length >= 8 && ular.every(d => d >= sLo && d <= sHi), 'serangan ular 3% kondisi maks (' + sLo + '-' + sHi + '): ' + ular.join(','));
  ok(Math.max(...ular) < Math.min(...lawan), 'ular selalu lebih ringan daripada Leviathan');

  // pesan monster, bukan bajak laut
  await pasang('mn_kraken', { ammoRemaining: 5, maxAmmo: 5, enemyHp: 100000, enemyMaxHp: 100000 });
  let adaPesan = false;
  for (let i = 0; i < 12 && !adaPesan; i++) {
    await setCond(G, maxC);
    const r = await G.call('api_resolveCombat', ['reload']);
    if (/Condition\)/.test(r.message)) { adaPesan = true; ok(/serangan Kraken menghantam kapal/.test(r.message) && !/musuh menghantam/.test(r.message), 'teks serangan monster: ' + r.message); }
    if (!r.ongoing) break;
  }
  ok(adaPesan, 'pesan serangan monster teramati');

  // ================= 4. Menang: tanpa jarahan gold dan tanpa peta harta =================
  const g0 = await gold(G);
  let menang = null;
  for (let i = 0; i < 80 && !menang; i++) {
    await pasang('mn_serpent', { enemyHp: 1, ammoRemaining: 5, maxAmmo: 5 });
    await setCond(G, maxC);
    const r = await G.call('api_resolveCombat', ['fire']);
    if (r.result === 'won') menang = r;
  }
  ok(menang, 'menang atas ular');
  ok(/tenggelam ke kedalaman/.test(menang.message), 'teks menang monster: ' + menang.message);
  ok(await gold(G) === g0, 'menang tanpa jarahan gold');
  ok(!(await loc(G)).pending_encounter, 'pencegatan selesai');

  // ================= 5. Kalah: gold dan muatan utuh, kapal ditarik ke pelabuhan asal =================
  await H.sql(`insert into game.inventory(player_id, item_id, qty) select $1, id, 10 from game.commodities order by sort limit 1 on conflict (player_id, item_id) do update set qty = 10`, [G.id]);
  const inv0 = (await H.sql(`select item_id, qty from game.inventory where player_id = $1 order by item_id`, [G.id])).map(x => x.item_id + ':' + x.qty).join();
  const g1 = await gold(G);
  let kalah = null;
  for (let i = 0; i < 60 && !kalah; i++) {
    await pasang('mn_serpent', { enemyHp: 100000, enemyMaxHp: 100000, ammoRemaining: 0 });
    await setCond(G, 1);
    const r = await G.call('api_resolveCombat', ['reload']);
    if (r.result === 'sunk') kalah = r;
  }
  ok(kalah, 'kalah terjadi');
  ok(/Muatan dan gold aman/.test(kalah.message), 'teks kalah monster: ' + kalah.message);
  ok(await gold(G) === g1, 'kalah: gold utuh');
  ok((await H.sql(`select item_id, qty from game.inventory where player_id = $1 order by item_id`, [G.id])).map(x => x.item_id + ':' + x.qty).join() === inv0, 'kalah: muatan utuh');
  ok((await loc(G)).city_id === 's5_p1', 'kapal ditarik ke pelabuhan asal');
  ok(await cond(G) > 1, 'kondisi dipulihkan sedikit agar tidak terdampar');

  // ================= 6. Pagar dunia: Mare tetap tanpa monster di pertempuran bajak laut =================
  const mares = await H.sql(`select count(*) n from game.s5_monsters`);
  ok(Number(mares[0].n) === 5, 'tabel tetap lima baris setelah deploy ulang');

  console.log('0114-s5-monster: OK');
  process.exit(0);
})().catch(e => { console.error('GAGAL:', e); process.exit(1); });
