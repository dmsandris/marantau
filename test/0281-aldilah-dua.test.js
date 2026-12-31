// 0281 · Pria di Pojok bagian kedua (lapau Gading): 1,5 jt -> menghilang 2..5 hari game (acak per pemain, rahasia) -> 500 rb -> besok
// -> bertamu sekali (enam Pusaka Kapal) -> selesai. Waktu acak diuji lewat batasnya, bukan lewat nilainya.
const assert = require('assert');
(async () => {
  const H = await require('./harness').create();
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const mk = async n => { const u = await H.user(n); await u.call('api_createCharacter', ['Kapten ' + n, 'explorer']); return u; };
  const di = (p, c) => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [p, c]);
  const quest = (p, id, s, done) => H.sql(`insert into game.player_quests(player_id, quest_id, step, data, done_at) values ($1, $2, $3, '{}'::jsonb, case when $4::boolean then now() end)
    on conflict (player_id, quest_id) do update set step = excluded.step, done_at = excluded.done_at`, [p, id, s, !!done]);
  const beriGold = (p, g) => H.sql(`update game.players set gold = $2 where player_id = $1`, [p, g]);
  const gold = async p => Number((await one(`select gold from game.players where player_id = $1`, [p])).gold);
  const lihat = async u => (await u.call('api_getGameState', [])).aldilah2;
  const api = (u, ...a) => u.call('api_aldilah2', a);
  const hari = Number((await one(`select game.ww_day_ms() v`)).v);
  await cfg('GmUsernames', 'abuy'); await cfg('PasirOpen', '1');

  /* ---------- syarat ---------- */
  const u = await mk('ald2_ani'), p = u.id;
  await quest(p, 'mahkota', 40); await quest(p, 'aldilah', 5, true); await di(p, 'gading_island'); await beriGold(p, 3000000);
  assert.strictEqual(await lihat(u), undefined, 'gerbang tertutup: tidak ada jejak');
  await H.expectError(() => api(u, 'bayar', 1), /kosong/);
  await cfg('Aldilah2Open', '1');
  assert.deepStrictEqual(await lihat(u), { step: 0, siap: true, uji: false, minta: 1500000 });
  await quest(p, 'aldilah', 3);
  assert.strictEqual(await lihat(u), undefined, 'bagian pertama belum selesai: tidak muncul');
  await quest(p, 'aldilah', 5, true); await quest(p, 'peregrin', 7);
  assert.strictEqual(await lihat(u), undefined, 'side quest lain berjalan: menunggu');
  await quest(p, 'peregrin', 30, true);

  /* ---------- 1,5 jt lalu menghilang ---------- */
  await di(p, 'sowtour'); await H.expectError(() => api(u, 'bayar', 1), /Gading/); await di(p, 'gading_island');
  await H.expectError(() => api(u, 'bayar', 2), /tidak dikenal/); await H.expectError(() => api(u, 'berangkat'), /tidak dikenal/);
  await beriGold(p, 1499999); await H.expectError(() => api(u, 'bayar', 1), /kurang/); await beriGold(p, 3000000);
  let r = await api(u, 'bayar', 1);
  assert.strictEqual(r.newGold, 1500000);
  assert.deepStrictEqual(r.aldilah2, { step: 1, siap: false, uji: false, absen: 0 }, 'waktu kembalinya tidak bocor ke klien');
  await api(u, 'bayar', 1); assert.strictEqual(await gold(p), 1500000, 'ketuk ganda tidak memotong lagi');
  const d = await one(`select (data ->> 'kembali')::bigint - game.ald2_jam() sisa from game.player_quests where player_id = $1 and quest_id = 'aldilah2'`, [p]);
  assert(Number(d.sisa) > 2 * hari - 60000 && Number(d.sisa) <= 5 * hari, 'kembali dalam 2..5 hari game: ' + d.sisa / hari);
  await H.shiftTime(2 * hari - 60000);
  r = await lihat(u); assert(r.siap === false && r.absen >= 1 && r.absen <= 2, 'belum dua hari: pasti belum kembali');
  await H.expectError(() => api(u, 'bayar', 2), /kosong/); assert.strictEqual(await gold(p), 1500000);
  await cfg('Aldilah2Open', '0');       // ditutup di tengah jalan: yang sudah memberi tetap bisa melanjutkan
  await H.shiftTime(3 * hari + 60000);
  assert.deepStrictEqual(await lihat(u), { step: 1, siap: true, uji: false, minta: 500000 }, 'lima hari: pasti sudah kembali');

  /* ---------- 500 rb, besok, bertamu ---------- */
  r = await api(u, 'bayar', 2); assert(r.newGold === 1000000 && r.aldilah2.siap === false, 'pabean');
  await H.expectError(() => api(u, 'berangkat'), /kosong/); await H.expectError(() => api(u, 'pusaka', 'lunas_ulin'), /tidak dikenal/);
  await H.shiftTime(hari); await cfg('Aldilah2Open', '1');
  r = await api(u, 'berangkat');
  assert(r.aldilah2.step === 3 && r.aldilah2.pusaka.length === 6 && r.aldilah2.pusaka.every(x => !x.owned), 'enam pusaka');
  assert.strictEqual((await one(`select game.pasir_era($1) e`, [p])).e, 'kini');
  r = await api(u, 'pusaka', 'lunas_ulin');
  assert(r.newGold === 800000 && r.aldilah2.pusaka.find(x => x.id === 'lunas_ulin').owned);
  await H.expectError(() => api(u, 'pusaka', 'lunas_ulin'), /sudah memilikinya/); await H.expectError(() => api(u, 'pusaka', 'jangkar'), /tidak dijual/);
  await beriGold(p, 1000); await H.expectError(() => api(u, 'pusaka', 'layar_garuda'), /kurang/);
  assert.strictEqual((await one(`select count(*)::int n from game.pv_pusaka where player_id = $1 and slot is null`, [p])).n, 1, 'masuk koleksi, belum terpasang');

  /* ---------- pulang ---------- */
  assert.strictEqual((await api(u, 'pulang')).aldilah2, null); assert.strictEqual(await lihat(u), undefined);
  await quest(p, 'duatangan', 5, true); await H.sql(`insert into game.world_flags(key) values ('saga3') on conflict do nothing`); await H.sql(`insert into game.pasir_state(player_id, era, data) values ($1, 'kini', '{}'::jsonb) on conflict do nothing`, [p]);
  await u.call('api_pasir', ['pasang', 'lunas_ulin', 2]);
  assert.strictEqual((await one(`select slot from game.pv_pusaka where player_id = $1 and pusaka_id = 'lunas_ulin'`, [p])).slot, 2, 'dapat dipasang di zaman kini');
  for (const a of [['bayar', 1], ['berangkat'], ['pusaka', 'layar_garuda'], ['pulang']]) await H.expectError(() => api(u, ...a), /kosong/);
  assert.strictEqual((await one(`select game.side_quest_active($1) s`, [p])).s, null, 'side quest lain boleh jalan lagi');

  /* ---------- acak per pemain: tersebar, tetapi selalu di dalam batas ---------- */
  await cfg('Aldilah2HilangMin', '3'); await cfg('Aldilah2HilangMax', '3');
  const v = await mk('ald2_budi'); await quest(v.id, 'aldilah', 5, true); await di(v.id, 'gading_island'); await beriGold(v.id, 2000000); await api(v, 'bayar', 1);
  await H.shiftTime(3 * hari - 60000); assert.strictEqual((await lihat(v)).siap, false); await H.shiftTime(120000); assert.strictEqual((await lihat(v)).siap, true, 'batas mengikuti config');

  /* ---------- GM ---------- */
  await H.expectError(() => api(v, 'gm_reset'), /tidak dikenal/);
  const g = await mk('abuy'); await di(g.id, 'gading_island'); await beriGold(g.id, 10); await cfg('Aldilah2Open', '0'); await cfg('FiturPenguji', 'abuy');
  assert.strictEqual((await lihat(g)).uji, true);
  for (let i = 1; i <= 2; i++) { await api(g, 'bayar', i); await api(g, 'gm_hari'); }
  await api(g, 'berangkat'); r = await api(g, 'pusaka', 'lunas_ulin');
  assert(r.newGold === 10 && r.aldilah2.pusaka.find(x => x.id === 'lunas_ulin').owned, 'uji: hanya ditandai');
  assert.strictEqual((await one(`select count(*)::int n from game.pv_pusaka where player_id = $1`, [g.id])).n, 0);
  await api(g, 'pulang'); assert.strictEqual((await api(g, 'gm_reset')).aldilah2.step, 0);
  r = await api(g, 'gm_buka', '1'); assert(r.buka === true && r.tamat === 1 && r.jalan === 1 && r.hilang === 0, JSON.stringify(r));

  console.log('ALDILAH DUA TESTS PASSED');
  process.exit(0);
})().catch(e => { console.error('ERROR:', e); process.exit(1); });
