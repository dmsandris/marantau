// 0256 · Pria di Pojok (lapau Sowtour): tiga kali memberi (hari game berbeda) -> bertamu sekali ke 40 tahun lalu
// (buku Pustaka Agung + memancing bersama Miss Nansy) -> selesai selamanya. Era pemain di server tetap 'kini'.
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
  const lihat = async u => (await u.call('api_getGameState', [])).aldilah;
  const api = (u, ...a) => u.call('api_aldilah', a);
  const hari = Number((await one(`select game.ww_day_ms() v`)).v);
  const besok = () => H.shiftTime(hari);
  const lamaMenggulung = p => H.sql(`update game.player_quests set data = data || jsonb_build_object('pancing', (data ->> 'pancing')::bigint - 15000) where player_id = $1 and quest_id = 'aldilah'`, [p]);
  await cfg('GmUsernames', 'abuy'); await cfg('PasirOpen', '1');

  /* ---------- gerbang & syarat ---------- */
  const u = await mk('ald_ani'), p = u.id;
  await quest(p, 'mahkota', 40); await di(p, 'sowtour'); await beriGold(p, 4000000);
  assert.strictEqual(await lihat(u), undefined, 'gerbang tertutup: tidak ada jejak di state');
  await H.expectError(() => api(u, 'bayar', 1), /kosong/);
  await cfg('AldilahOpen', '1');
  assert.deepStrictEqual(await lihat(u), { step: 0, siap: true, uji: false, minta: 500000 }, 'langkah 0');
  await quest(p, 'mahkota', 39);
  assert.strictEqual(await lihat(u), undefined, 'Saga 4 belum tamat: tidak muncul');
  await quest(p, 'mahkota', 40); await quest(p, 'peregrin', 7);
  assert.strictEqual(await lihat(u), undefined, 'side quest lain sedang berjalan: menunggu');
  await quest(p, 'peregrin', 30, true);
  assert((await lihat(u)).step === 0, 'side quest lain selesai: muncul');

  /* ---------- tiga kali memberi ---------- */
  await di(p, 'joungjava');
  await H.expectError(() => api(u, 'bayar', 1), /Sowtour/);
  await di(p, 'sowtour');
  await H.expectError(() => api(u, 'bayar', 2), /tidak dikenal/);
  await H.expectError(() => api(u, 'berangkat'), /tidak dikenal/);
  await beriGold(p, 499999);
  await H.expectError(() => api(u, 'bayar', 1), /kurang/);
  assert.strictEqual((await one(`select count(*)::int n from game.player_quests where player_id = $1 and quest_id = 'aldilah'`, [p])).n, 0, 'gagal bayar: quest belum dimulai');
  await beriGold(p, 4000000);
  let r = await api(u, 'bayar', 1);
  assert(r.newGold === 3500000 && r.aldilah.step === 1 && r.aldilah.siap === false && r.aldilah.minta === undefined, 'pemberian pertama ' + JSON.stringify(r));
  assert(r.aldilah.menit >= 1 && r.aldilah.menit <= hari / 60000, 'sisa tunggu masuk akal');
  assert.strictEqual((await one(`select game.side_quest_active($1) s`, [p])).s, 'aldilah', 'side quest lain tertahan');
  await api(u, 'bayar', 1);
  assert.strictEqual(await gold(p), 3500000, 'ketuk ganda tidak memotong dua kali');
  await H.expectError(() => api(u, 'bayar', 2), /Besok/);
  await besok();
  assert.strictEqual((await lihat(u)).minta, 800000, 'hari kedua');
  assert.strictEqual((await api(u, 'bayar', 2)).newGold, 2700000);
  await besok();
  // gerbang ditutup di tengah jalan: yang sudah memberi tetap bisa melanjutkan
  await cfg('AldilahOpen', '0');
  assert.strictEqual((await api(u, 'bayar', 3)).newGold, 700000, 'hari ketiga');
  await H.expectError(() => api(u, 'berangkat'), /Besok/);
  await H.expectError(() => api(u, 'buku', 'bk_pa_angin'), /tidak dikenal/);
  await besok();
  await cfg('AldilahOpen', '1');

  /* ---------- bertamu ---------- */
  assert.strictEqual((await lihat(u)).siap, true, 'hari keempat');
  r = await api(u, 'berangkat');
  assert(r.aldilah.step === 4 && r.aldilah.buku.length === 7 && r.aldilah.nansy === false, 'tiba di 40 tahun lalu');
  assert.strictEqual((await one(`select game.pasir_era($1) e`, [p])).e, 'kini', 'era server tidak berubah');
  assert((await api(u, 'berangkat')).aldilah.step === 4, 'kiriman ulang aman');
  assert((await lihat(u)).buku.length === 7, 'muat ulang: kunjungan masih terbuka');

  const stat = () => one(`select sailing from game.character_stats where player_id = $1`, [p]);
  const s0 = Number((await stat()).sailing);
  r = await api(u, 'buku', 'bk_pa_angin');
  assert(r.newGold === 580000 && r.aldilah.buku.find(b => b.id === 'bk_pa_angin').owned, 'beli buku');
  assert.strictEqual(Number((await stat()).sailing), s0 + 15, 'efek buku terpasang');
  await H.expectError(() => api(u, 'buku', 'bk_pa_angin'), /sudah punya/);
  await H.expectError(() => api(u, 'buku', 'bk_ps_kadet'), /tidak ada di rak/);
  await beriGold(p, 1000);
  await H.expectError(() => api(u, 'buku', 'bk_pa_meriam'), /kurang/);

  await H.expectError(() => api(u, 'nansy'), /belum naik/);
  await api(u, 'pancing');
  await H.expectError(() => api(u, 'nansy'), /belum naik/);
  await lamaMenggulung(p);
  r = await api(u, 'nansy');
  assert(r.aldilah.nansy === true && r.halaman === 1, 'Matahari Penari tercatat');
  await api(u, 'nansy');
  const l = await one(`select n, (select riak ? 'nansy_buku' from game.pasir_state where player_id = $1) riak from game.legend_catch where player_id = $1 and fish_id = 'matahari_penari'`, [p]);
  assert(Number(l.n) === 1 && l.riak === true, 'tidak tercatat ganda, nama ada di buku Nansy');

  /* ---------- pulang: sekali seumur hidup ---------- */
  r = await api(u, 'pulang');
  assert.strictEqual(r.aldilah, null);
  assert.strictEqual(await lihat(u), undefined, 'tidak tampil lagi');
  await besok();
  for (const a of [['bayar', 1], ['berangkat'], ['buku', 'bk_pa_meriam'], ['pulang']]) await H.expectError(() => api(u, ...a), /kosong/);
  assert.strictEqual((await one(`select game.side_quest_active($1) s`, [p])).s, null, 'side quest lain boleh jalan lagi');

  /* ---------- kapten yang sudah lengkap tetap bertemu (keputusan 27 Des 2026) ---------- */
  const v = await mk('ald_budi');
  await quest(v.id, 'mahkota', 40); await di(v.id, 'sowtour');
  await H.sql(`select game.ps_book_grant($1, book_id) from game.book_catalog where source = 'ps_pustaka'`, [v.id]);
  await H.sql(`select game.lg_record($1, 'matahari_penari', 1)`, [v.id]);
  assert.strictEqual((await lihat(v)).step, 0, 'kapten lengkap tetap bertemu');

  /* ---------- GM: uji tanpa mengubah harta ---------- */
  await H.expectError(() => api(v, 'gm_reset'), /tidak dikenal/);
  const g = await mk('abuy');
  await di(g.id, 'sowtour'); await beriGold(g.id, 10);
  await cfg('AldilahOpen', '0'); await cfg('FiturPenguji', 'abuy');
  assert.strictEqual((await lihat(g)).uji, true, 'GM selalu mode uji');
  for (let i = 1; i <= 3; i++) { await api(g, 'bayar', i); await api(g, 'gm_hari'); }
  await api(g, 'berangkat');
  r = await api(g, 'buku', 'bk_pa_angin');
  assert(r.newGold === 10 && r.aldilah.buku[0].owned, 'uji: gold utuh, buku hanya ditandai');
  await api(g, 'pancing'); await lamaMenggulung(g.id);
  assert((await api(g, 'nansy')).aldilah.nansy === true);
  assert.strictEqual((await one(`select (select count(*) from game.player_books where player_id = $1 and book_id like 'bk_pa_%') + (select count(*) from game.legend_catch where player_id = $1) n`, [g.id])).n * 1, 0, 'uji: tidak ada yang diberikan');
  await api(g, 'pulang');
  assert.strictEqual(await lihat(g), undefined);
  assert.strictEqual((await api(g, 'gm_reset')).aldilah.step, 0, 'GM bisa mengulang');
  r = await api(g, 'gm_buka', '1');
  assert(r.buka === true && r.tamat === 1 && r.jalan === 0, 'ringkasan GM');

  console.log('ALDILAH TESTS PASSED');
  process.exit(0);
})().catch(e => { console.error('ERROR:', e); process.exit(1); });
