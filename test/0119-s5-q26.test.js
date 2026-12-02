// S5 Bagian III Q26 (0119): langkah 42-47 — Akar Yggdrasil, Dengar Tanah, Folkbarakk, Ujian Tombak, Kain Ramuan, Garis Selatan.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'supabase', 'migrations')).filter(f => f.endsWith('.sql')).sort()) {
    try { await H.db.exec(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', f), 'utf8')); } catch (e) { console.error('GAGAL: migrasi diulang', f, e.message); process.exit(1); }
  }
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const clock = f => H.sql(`select game.cfg_set('WorldStartTimestamp', (game.now_ms() - ($1::numeric * game.cfg_num('GameDayLengthRealMinutes', 60) * 60000)::bigint)::text)`, [f]);
  await clock(20.5);
  await H.sql(`select game.cfg_set('GmUsernames', 's5s_gm'), game.cfg_set('S5MgJedaMs', '0'), game.cfg_set('S5MgPerJam', '999'), game.cfg_set('S5aOpen','1'), game.cfg_set('S5bOpen','1')`);
  const G = await H.user('s5s_gm'); await G.call('api_createCharacter', ['Juru Uji', 'merchant']);
  const ke = (u, c) => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [u.id, c]);
  const st = async u => (await u.call('api_s5', ['status'])).s5;
  const gold = async u => Number((await one(`select gold from game.players where player_id = $1`, [u.id])).gold);
  const err = async (fn, re, m) => { let e = null; try { await fn(); } catch (x) { e = x.message; } ok(e && re.test(e), m + ': ' + e); };
  const mg = n => H.sql(`update game.player_quests set data = data || jsonb_build_object('mg' || $2::text, 'uji') where player_id = $1 and quest_id = 's5'`, [G.id, n]);

  await G.call('api_s5', ['gm_uji', '1']);
  await G.call('api_s5', ['gm_langkah', '42']);
  await ke(G, 's5_t1'); await H.sql(`update game.s5_state set dunia = 'seberang' where player_id = $1`, [G.id]);
  let s = await st(G);
  ok(s.step === 41 && s.d.n === 42 && s.buka.includes('s5_t1') && !s.buka.includes('s5_t2'), 'langkah 42 menunggu di Akar Yggdrasil: ' + s.buka.join());
  await ke(G, 's5_p4');
  await err(() => G.call('api_s5', ['maju', 42, 'ok']), /dibicarakan di sini/, 'langkah 42 hanya di Akar Yggdrasil');
  await ke(G, 's5_t1');
  await G.call('api_s5', ['maju', 42, 'ok']);
  await err(() => G.call('api_s5', ['maju', 43, 'ok']), /belum menjawab/, 'langkah 43 butuh Dengar Tanah');
  await mg(43);
  await G.call('api_s5', ['maju', 43, 'ok']);
  s = await st(G); ok(s.step === 43, 'sampai 43');

  await ke(G, 's5_t1');
  await err(() => G.call('api_s5', ['maju', 44, 'ok']), /dibicarakan di sini/, 'langkah 44 hanya di Folkbarakk');
  await ke(G, 's5_p4');
  await G.call('api_s5', ['maju', 44, 'ok']);
  await err(() => G.call('api_s5', ['maju', 45, 'ok']), /belum menjawab/, 'langkah 45 butuh Tombak Laut');
  await mg(45);
  await G.call('api_s5', ['maju', 45, 'ok']);
  s = await st(G); ok(s.step === 45 && !s.buka.includes('s5_t2'), 'Garis Selatan belum terbuka sebelum 46');

  const g0 = await gold(G);
  const r = await G.call('api_s5', ['maju', 46, 'ok']);
  ok(r.gold === 350000 && (await gold(G)) === g0 + 350000, 'hadiah Q26 350.000');
  s = await st(G); ok(s.step === 46 && s.data.item_kain_ramuan === true && s.buka.includes('s5_t2'), 'Kain Ramuan; Garis Selatan terbuka: ' + s.buka.join());

  await ke(G, 's5_t2');
  await G.call('api_s5', ['maju', 47, 'ok']);
  s = await st(G); ok(s.step === 47, 'langkah 47 tuntas');
  await err(() => G.call('api_s5', ['maju', 48, 'ok']), /dibicarakan di sini/, 'langkah 48 menunggu di Palung');
  console.log('OK 0119 Q26: langkah 42-47, Akar, Folkbarakk, Kain Ramuan, Garis Selatan');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
