// Murka Jhonpeace dandy · Bab 1 · target poin Papan Buruan dinaikkan (0199).
// Dijaga: nilai bawaan baru; naik di semua tier dan tidak turun menurut tier; kemenangan yang dibutuhkan masuk rentang wajar
// (dihitung dari bobot perwira dan poin per kemenangan yang asli); migrasi tidak menimpa nilai hasil ubahan GM dan idempoten;
// ujung ke ujung: kapten tier 0 butuh 8 kemenangan atas perwira terendah, bukan kurang.
// Tanpa acak, jam asli, atau urutan tes lain: jam lewat DtClockOffset, peluang cegat dan perwira dipaksa lewat config.
const fs = require('fs'), path = require('path');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const WIB = (s) => Date.parse(s + '+07:00');
  const at = (s) => H.sql(`update game.config set value = $1 where key = 'DtClockOffset'`, [String(WIB(s) - Date.now())]);
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const q1 = async (sql, p) => (await H.sql(sql, p))[0];
  const c = async (k) => (await q1('select value from game.config where key = $1', [k])).value;
  const BARU = '0:18,1:20,2:36,3:42,4:58,5:68,6:70', LAMA = '0:3,1:4,2:6,3:8,4:9,5:9,6:9';
  const peta = async (key, def, L) => Number((await q1('select game.jd_peta($1, $2, $3) v', [key, def, L])).v);

  // ---- nilai bawaan dan bentuknya ----
  assert((await c('JdPapanTarget')) === BARU, 'JdPapanTarget bawaan baru: ' + await c('JdPapanTarget'));
  const baru = [], lama = [];
  for (let L = 0; L <= 6; L++) { baru.push(await peta('JdPapanTarget', '', L)); }
  const lamaMap = Object.fromEntries(LAMA.split(',').map((p) => p.split(':').map(Number)));
  for (let L = 0; L <= 6; L++) lama.push(lamaMap[L]);
  assert(JSON.stringify(baru) === '[18,20,36,42,58,68,70]', 'target per tier: ' + JSON.stringify(baru));
  for (let L = 0; L <= 6; L++) assert(baru[L] >= 2 * lama[L], 'tier ' + L + ' sekurangnya dua kali target lama');
  for (let L = 1; L <= 6; L++) assert(baru[L] >= baru[L - 1], 'target tidak turun menurut tier (tier ' + L + ')');

  // ---- kemenangan yang dibutuhkan (bobot perwira dan poin per menang yang asli) ----
  const poin = { 1: await peta('JdPapanPoin', '', 1), 2: await peta('JdPapanPoin', '', 2), 3: await peta('JdPapanPoin', '', 3) };
  assert(poin[1] === 1 && poin[2] === 2 && poin[3] === 3, 'poin per pangkat tidak berubah: ' + JSON.stringify(poin));
  for (let L = 0; L <= 6; L++) {
    const g = await peta('JdBobotGs', '', L), m = await peta('JdBobotMr', '', L), t = await peta('JdBobotTr', '', L);
    const rata = (g * poin[1] + m * poin[2] + t * poin[3]) / (g + m + t);
    const menang = baru[L] / rata;
    assert(menang >= 17 && menang <= 33, 'tier ' + L + ': butuh ' + menang.toFixed(1) + ' kemenangan (harus 17-33)');
  }

  // ---- migrasi: tidak menimpa nilai GM, idempoten ----
  const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0199-jd-papan-target.sql'), 'utf8');
  await cfg('JdPapanTarget', '0:5,1:5,2:5,3:5,4:5,5:5,6:5');                       // ubahan GM
  await H.db.exec(sql);
  assert((await c('JdPapanTarget')) === '0:5,1:5,2:5,3:5,4:5,5:5,6:5', 'ubahan GM tidak ditimpa');
  await cfg('JdPapanTarget', LAMA);                                                // masih bawaan lama -> naik
  await H.db.exec(sql);
  assert((await c('JdPapanTarget')) === BARU, 'bawaan lama dinaikkan');
  await H.db.exec(sql);
  assert((await c('JdPapanTarget')) === BARU, 'diulang: tetap');

  // ---- ujung ke ujung: tier 0 butuh tepat 18 kemenangan atas Gagak Sorak (1 poin) ----
  await at('2026-12-21T12:00:00');
  await cfg('JdOn', '1'); await cfg('JdSalt', 'garam-uji');
  await cfg('JdCegatTinggi', '100'); await cfg('JdCegatRendah', '100');
  await cfg('JdCegatTier', '0:1,1:1,2:1,3:1,4:1,5:1,6:1');
  const gm = await H.user('abuy'); await gm.call('api_createCharacter', ['Abuy GM', 'merchant']);
  const A = await H.user('tier0'); await A.call('api_createCharacter', ['Kapten Nol', 'merchant']);
  await H.sql('update game.players set gold = 10000 where player_id = $1', [A.id]);
  assert((await q1('select game.jd_tier($1) t', [A.id])).t === 0, 'kapten uji tier 0');
  assert(Number((await q1('select game.jd_papan_target($1) t', [A.id])).t) === 18, 'target kapten tier 0 = 18');
  const loc = async (id) => q1('select * from game.player_location where player_id = $1', [id]);
  const baris = () => q1(`select * from game.player_quests where player_id = $1 and quest_id = 'jd'`, [A.id]);
  const qv = async () => (await q1('select game.jd_view($1) j', [A.id])).j.q;
  await H.sql(`update game.player_location set city_id = 'sunda_empire', destination_city_id = null, pending_encounter = null where player_id = $1`, [A.id]);
  const r0 = await A.call('api_jd', ['mulai']);
  assert(r0.ok === true && r0.q.step === 1 && r0.q.target === 18 && r0.q.poin === 0, 'mulai: 0/18');
  await cfg('JdPerwiraPaksa', 'gs');
  const menang = async () => {
    await H.sql(`update game.ships set condition = game.voy_max_cond($1) where player_id = $1`, [A.id]);
    await H.sql(`delete from game.jd_cegat_hari where player_id = $1`, [A.id]);
    await H.sql(`update game.player_location set city_id = 'sunda_empire', destination_city_id = 'joungjava', depart_at = now() - interval '2 minutes',
                 arrive_at = now() - interval '1 second', pending_encounter = null where player_id = $1`, [A.id]);
    const v = (await A.call('api_pollVoyage', [])).voyage;
    assert(v && v.encounterPending && v.encounter && v.encounter.jd === true && v.encounter.perwira === 'gs', 'dicegat Gagak Sorak');
    await H.sql(`update game.player_location set pending_encounter = pending_encounter || '{"enemyHp": 1, "enemyMaxHp": 100}'::jsonb where player_id = $1`, [A.id]);
    for (let i = 0; i < 400; i++) {
      const enc = (await loc(A.id)).pending_encounter;
      const r = await A.call('api_resolveCombat', [Number(enc.ammoRemaining) > 0 ? 'fire' : 'reload']);
      if (r.ongoing === false) { assert(r.result === 'won', 'menang atas Gagak Sorak'); return; }
    }
    throw new Error('pertempuran tidak selesai');
  };
  for (let n = 1; n <= 17; n++) {
    await menang();
    assert((await baris()).step === 1 && (await qv()).poin === n, n + ' kemenangan: ' + n + '/18, masih step 1');
  }
  await menang();
  assert((await baris()).step === 2 && (await qv()).poin === 18, 'kemenangan ke-18: step 2 (Papan tuntas)');

  console.log('0199-jd-papan-target: LULUS');
})().catch((e) => { console.error(e); process.exit(1); });
