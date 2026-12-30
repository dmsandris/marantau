// Tanda Jasa susulan: hitungan yang hanya ada di catatan server dipulihkan, tidak pernah mengurangi
const assert = require('assert');
const fs = require('fs'), path = require('path');
(async () => {
  const H = await require('./harness').create();
  const sql276 = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0276-tanda-jasa-susulan.sql'), 'utf8');
  const kapten = async nama => {
    const u = await H.user(nama.toLowerCase());
    await u.call('api_createCharacter', [nama, 'merchant', null]);
    u.pid = (await H.sql('select player_id from game.players where username = $1', [nama.toLowerCase()]))[0].player_id;
    return u;
  };
  const meta = async u => (await H.sql('select meta from game.players where player_id = $1', [u.pid]))[0].meta;

  const a = await kapten('Alice');
  await H.db.query("insert into game.ps_gugur(player_id, week, babak, status) values ($1, 1, 4, 'juara')", [a.pid]);
  await H.db.query(`insert into game.trek_runs(player_id, kind, rival, ship, seed, expires_at, done, win)
    select $1, 'tembus', 'r', 's', g, now(), true, true from generate_series(1, 11) g`, [a.pid]);
  await H.db.query(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 'duatangan', 5, '{"vetWins":5}')`, [a.pid]);

  // saat HP menyimpan: lantai dari server ikut digabung; hitungan HP yang lebih besar tetap
  let m = await a.call('api_saveMeta', [{ u: { lama: 5 }, c: { mhtembus: 3, dtvet: 9 }, v: [] }]);
  assert.strictEqual(m.c.pacujuara, 1);
  assert.strictEqual(m.c.mhtembus, 11);
  assert.strictEqual(m.c.dtvet, 9);
  assert.strictEqual(m.u.lama, 5);
  assert.strictEqual(m.c.galaquest, undefined);

  // susulan sekali jalan: kapten yang lama tidak membuka game
  const b = await kapten('Budi');
  await H.db.query("insert into game.ps_gugur(player_id, week, babak, status) values ($1, 1, 4, 'juara')", [b.pid]);
  await H.db.query("insert into game.player_log(player_id, game_day, message) values ($1, 1, 'Set sail from Sunda Empire to Zentul.')", [b.pid]);
  await H.db.query(`update game.players set ship_upgrades = '{"cargo":0,"speed":1}' where player_id = $1`, [b.pid]);
  const d = await kapten('Dodi');
  await H.db.query(`update game.players set ship_upgrades = '{"cargo":{"tier":1,"level":1,"accumulated":5}}' where player_id = $1`, [d.pid]);
  const c = await kapten('Cici');   // tidak punya apa-apa: datanya tidak disentuh
  const sebelumC = await meta(c);
  await H.db.query("delete from game.config where key = 'MedaliSusul0276'");
  await H.db.exec(sql276);
  const mb = await meta(b);
  assert.strictEqual(mb.c.pacujuara, 1);
  assert.strictEqual(mb.c.voyage, 1);
  assert.strictEqual(mb.c.upgrade, 1);
  assert.strictEqual((await meta(d)).c.upgrade, 1);
  assert.deepStrictEqual(mb.u, {});   // medal dibuka oleh HP, bukan server
  assert.deepStrictEqual(await meta(c), sebelumC);
  assert.strictEqual((await meta(a)).u.lama, 5);

  // sekali jalan: deploy berikutnya tidak mengulang
  await H.db.query("update game.players set meta = null where player_id = $1", [b.pid]);
  await H.db.exec(sql276);
  assert.strictEqual(await meta(b), null);
  console.log('0276 tanda jasa susulan ok');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
