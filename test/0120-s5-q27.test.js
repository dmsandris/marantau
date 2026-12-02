// S5 Bagian IV Q27 (0120): langkah 48-52 — Palung, kapal tanpa nama, buku harian, jantung, Garis Selatan (kembali), Valhalalo terbuka.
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
  await H.sql(`select game.cfg_set('GmUsernames', 's5u_gm'), game.cfg_set('S5MgJedaMs', '0'), game.cfg_set('S5MgPerJam', '999'), game.cfg_set('S5aOpen','1'), game.cfg_set('S5bOpen','1')`);
  const G = await H.user('s5u_gm'); await G.call('api_createCharacter', ['Juru Uji', 'merchant']);
  const ke = (u, c) => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [u.id, c]);
  const st = async u => (await u.call('api_s5', ['status'])).s5;
  const gold = async u => Number((await one(`select gold from game.players where player_id = $1`, [u.id])).gold);
  const err = async (fn, re, m) => { let e = null; try { await fn(); } catch (x) { e = x.message; } ok(e && re.test(e), m + ': ' + e); };

  await G.call('api_s5', ['gm_uji', '1']);
  await G.call('api_s5', ['gm_langkah', '48']);
  await ke(G, 's5_t2'); await H.sql(`update game.s5_state set dunia = 'seberang' where player_id = $1`, [G.id]);
  let s = await st(G);
  ok(s.step === 47 && s.d.n === 48 && s.buka.includes('s5_t3') && !s.buka.includes('s5_p5'), 'Palung terbuka, Valhalalo belum: ' + s.buka.join());
  await err(() => G.call('api_s5', ['maju', 48, 'ok']), /dibicarakan di sini/, 'langkah 48 hanya di Palung');
  await ke(G, 's5_t3');
  await G.call('api_s5', ['maju', 48, 'ok']);
  await err(() => G.call('api_s5', ['maju', 49, 'gagal']), /Belum berhasil/, 'selam harus berhasil');
  await G.call('api_s5', ['maju', 49, 'ok']);
  await G.call('api_s5', ['maju', 50, 'ok']);
  s = await st(G); ok(s.step === 50 && s.data.item_buku_harian === true, 'buku harian tercatat');
  await G.call('api_s5', ['maju', 51, 'ok']);
  await err(() => G.call('api_s5', ['maju', 52, 'ok']), /dibicarakan di sini/, 'langkah 52 di Garis Selatan, bukan di Palung');
  await ke(G, 's5_t2');
  const g0 = await gold(G);
  const r = await G.call('api_s5', ['maju', 52, 'ok']);
  ok(r.gold === 350000 && (await gold(G)) === g0 + 350000, 'hadiah Q27 350.000');
  s = await st(G); ok(s.step === 52 && s.buka.includes('s5_p5'), 'Valhalalo terbuka: ' + s.buka.join());
  await err(() => G.call('api_s5', ['maju', 53, 'ok']), /Bersambung|dibicarakan/, 'setelah 52: bersambung / di Valhalalo');
  console.log('OK 0120 Q27: langkah 48-52, Palung, buku harian, Valhalalo');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
