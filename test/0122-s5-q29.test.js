// S5 Bagian IV Q29 (0122): langkah 58-62 — sisik (hanya Lawan), serpih, abu, wadah, hadiah.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'supabase', 'migrations')).filter(f => f.endsWith('.sql')).sort()) {
    try { await H.db.exec(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', f), 'utf8')); } catch (e) { console.error('GAGAL: migrasi diulang', f, e.message); process.exit(1); }
  }
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  await H.sql(`select game.cfg_set('WorldStartTimestamp', (game.now_ms() - (20.5 * game.cfg_num('GameDayLengthRealMinutes', 60) * 60000)::bigint)::text)`);
  await H.sql(`select game.cfg_set('GmUsernames', 's5w_gm'), game.cfg_set('S5MgJedaMs', '0'), game.cfg_set('S5MgPerJam', '999'), game.cfg_set('S5aOpen','1'), game.cfg_set('S5bOpen','1')`);
  const G = await H.user('s5w_gm'); await G.call('api_createCharacter', ['Juru Uji', 'merchant']);
  const ke = (u, c) => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [u.id, c]);
  const dunia = d => H.sql(`update game.s5_state set dunia = $2 where player_id = $1`, [G.id, d]);
  const st = async u => (await u.call('api_s5', ['status'])).s5;
  const gold = async u => Number((await one(`select gold from game.players where player_id = $1`, [u.id])).gold);
  const err = async (fn, re, m) => { let e = null; try { await fn(); } catch (x) { e = x.message; } ok(e && re.test(e), m + ': ' + e); };
  const hapusCegat = () => H.sql(`update game.s5_state set data = jsonb_set(data, '{cegat,at}', to_jsonb(game.now_ms() - 1)) where player_id = $1`, [G.id]);

  await G.call('api_s5', ['gm_uji', '1']);
  await G.call('api_s5', ['gm_langkah', '58']);
  await ke(G, 's5_p6'); await dunia('seberang');
  let s = await st(G);
  ok(s.step === 57 && s.d.n === 58, 'langkah 58 menunggu');
  await err(() => G.call('api_s5', ['maju', 58, 'ok']), /tempat lain/, '58 hanya lewat pencegatan');

  // 58: ular laut dewasa, hanya Lawan
  await G.call('api_setSail', ['s5_p2']);
  s = await st(G);
  ok(s.cegat && s.cegat.n === 58 && s.cegat.lawan === 'monster_biasa' && s.cegat.tanpaLari === true, 'cegat tanpa Lari: ' + JSON.stringify(s.cegat));
  await hapusCegat();
  await H.sql(`update game.player_location set arrive_at = now() - interval '1 second' where player_id = $1`, [G.id]);
  await err(() => G.call('api_mg_start', ['wave', 'encounter', 'lari_biasa', '58']), /tak bisa dihindari/, 'Lari ditolak server');
  let m = await G.call('api_mg_start', ['spear', 'encounter', 'monster_biasa', '58']);
  await H.sql(`update game.mg_session set issued_ms = issued_ms - 40000 where id = $1`, [m.session_id]);
  const taps = m.params.schedule.map(q => ({ t_ms: q.t, x: q.x, y: q.y })).slice(0, m.params.hits);
  const f = await G.call('api_mg_finish', [m.session_id, { taps }]);
  ok(f.status === 'won' && f.efek.langkah && f.efek.langkah.n === 58, 'Lawan menang menuntaskan 58: ' + JSON.stringify(f.efek));
  await H.sql(`select game.resolve_arrival_if_due($1)`, [G.id]);
  s = await st(G); ok(s.step === 58 && s.data.item_sisik === true, 'sisik tercatat');

  // 59: serpih di Akar
  await ke(G, 's5_t1');
  await G.call('api_s5', ['maju', 59, 'ok']);
  s = await st(G); ok(s.step === 59 && s.data.item_serpih === true, 'serpih tercatat');

  // 60: abu di Mare
  await ke(G, 'bjorneo'); await dunia('mare');
  await G.call('api_s5', ['maju', 60, 'ok']);
  s = await st(G); ok(s.step === 60 && s.data.item_abu === true, 'abu tercatat');

  // 61-62: wadah di Glamorheim
  await ke(G, 's5_p6'); await dunia('seberang');
  await err(() => G.call('api_s5', ['maju', 62, 'ok']), /./, '62 menunggu 61');
  await G.call('api_s5', ['maju', 61, 'ok']);
  const g0 = await gold(G);
  const r = await G.call('api_s5', ['maju', 62, 'ok']);
  ok(r.gold === 400000 && (await gold(G)) === g0 + 400000, 'hadiah Q29 400.000');
  s = await st(G); ok(s.step === 62 && s.data.item_wadah_jantung === true, 'wadah tercatat');
  await err(() => G.call('api_s5', ['maju', 63, 'ok']), /dibicarakan di sini|tempat lain|./, 'setelah 62: lanjut ke Q30');
  console.log('OK 0122 Q29: langkah 58-62, sisik, serpih, abu, wadah');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
