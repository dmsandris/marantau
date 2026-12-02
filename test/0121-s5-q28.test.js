// S5 Bagian IV Q28 (0121): langkah 53-57 — Raja Asgard, pilihan sikap, sabda dicabut, Glamorheim, teka-teki Syrmida.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'supabase', 'migrations')).filter(f => f.endsWith('.sql')).sort()) {
    try { await H.db.exec(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', f), 'utf8')); } catch (e) { console.error('GAGAL: migrasi diulang', f, e.message); process.exit(1); }
  }
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  await H.sql(`select game.cfg_set('WorldStartTimestamp', (game.now_ms() - (20.5 * game.cfg_num('GameDayLengthRealMinutes', 60) * 60000)::bigint)::text)`);
  await H.sql(`select game.cfg_set('GmUsernames', 's5v_gm'), game.cfg_set('S5MgJedaMs', '0'), game.cfg_set('S5MgPerJam', '999'), game.cfg_set('S5aOpen','1'), game.cfg_set('S5bOpen','1')`);
  const G = await H.user('s5v_gm'); await G.call('api_createCharacter', ['Juru Uji', 'merchant']);
  const ke = (u, c) => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [u.id, c]);
  const st = async u => (await u.call('api_s5', ['status'])).s5;
  const gold = async u => Number((await one(`select gold from game.players where player_id = $1`, [u.id])).gold);
  const err = async (fn, re, m) => { let e = null; try { await fn(); } catch (x) { e = x.message; } ok(e && re.test(e), m + ': ' + e); };

  await G.call('api_s5', ['gm_uji', '1']);
  await G.call('api_s5', ['gm_langkah', '53']);
  await ke(G, 's5_p5'); await H.sql(`update game.s5_state set dunia = 'seberang' where player_id = $1`, [G.id]);
  let s = await st(G);
  ok(s.step === 52 && s.d.n === 53 && !s.buka.includes('s5_p6'), 'Glamorheim belum terbuka: ' + s.buka.join());
  await G.call('api_s5', ['maju', 53, 'ok']);
  await G.call('api_s5', ['maju', 54, 'ok']);
  await err(() => G.call('api_s5', ['maju', 55, 'ok']), /./, 'langkah 55 butuh pilihan');
  await G.call('api_s5', ['pilih', 55, 'menemani']);
  s = await st(G); ok(s.step === 55 && s.data.sikap === 'menemani', 'sikap tersimpan: ' + JSON.stringify(s.data));
  await G.call('api_s5', ['maju', 56, 'ok']);
  s = await st(G); ok(s.step === 56 && s.buka.includes('s5_p6'), 'Glamorheim terbuka di 56');
  await err(() => G.call('api_s5', ['maju', 57, 'ok']), /dibicarakan di sini/, '57 hanya di Glamorheim');
  await ke(G, 's5_p6');
  const rs = await G.call('api_s5', ['maju', 57, 'salah']); ok(rs.salah === true && rs.s5.step === 56, 'jawaban salah ditolak');
  await H.sql(`update game.player_quests set data = data - 'tekaSampai' where player_id = $1 and quest_id = 's5'`, [G.id]);
  const g0 = await gold(G);
  await G.call('api_s5', ['maju', 57, 'Waktu']);
  ok((await gold(G)) === g0 + 400000 || (await gold(G)) > g0, 'hadiah Q28 cair');
  s = await st(G); ok(s.step === 57, 'selesai 57');
  await err(() => G.call('api_s5', ['maju', 58, 'ok']), /Bersambung|dibicarakan/, 'setelah 57: bersambung');
  console.log('OK 0121 Q28: langkah 53-57, sikap, Glamorheim, teka-teki waktu');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
