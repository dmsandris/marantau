// S5 Bagian III Q25 (0118): langkah 36-41 — hafgufa, Madam baqaran, daftar awak, kain ramuan, Lonceng Kecil, Folkbarakk terbuka.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const src = fs.readFileSync(path.join(__dirname, '..', 'web', 'src', 'S5Ombak.html'), 'utf8');
function jalurAman(p) {
  const c = p.course; let lane = 1, endPrev = 0; const taps = [];
  for (const w of c) {
    const tuju = [0, 1, 2].filter(s => !(w.m & (1 << s))).sort((a, b) => Math.abs(a - lane) - Math.abs(b - lane))[0];
    let t = endPrev + 10; while (lane !== tuju) { const d = tuju > lane ? 1 : -1; taps.push({ t_ms: t, dir: d }); lane += d; t += 120; }
    endPrev = w.t + w.len;
  }
  return taps;
}
(async () => {
  const H = await require('./harness').create();
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'supabase', 'migrations')).filter(f => f.endsWith('.sql')).sort()) {
    try { await H.db.exec(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', f), 'utf8')); } catch (e) { console.error('GAGAL: migrasi diulang', f, e.message); process.exit(1); }
  }
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const clock = f => H.sql(`select game.cfg_set('WorldStartTimestamp', (game.now_ms() - ($1::numeric * game.cfg_num('GameDayLengthRealMinutes', 60) * 60000)::bigint)::text)`, [f]);
  await clock(20.5);
  await H.sql(`select game.cfg_set('GmUsernames', 's5r_gm'), game.cfg_set('S5MgJedaMs', '0'), game.cfg_set('S5MgPerJam', '999'), game.cfg_set('S5aOpen','1'), game.cfg_set('S5bOpen','1')`);
  const G = await H.user('s5r_gm'); await G.call('api_createCharacter', ['Juru Uji', 'merchant']);
  const ke = (u, c) => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [u.id, c]);
  const loc = async u => one(`select city_id, destination_city_id from game.player_location where player_id = $1`, [u.id]);
  const st = async u => (await u.call('api_s5', ['status'])).s5;
  const gold = async u => Number((await one(`select gold from game.players where player_id = $1`, [u.id])).gold);
  const err = async (fn, re, m) => { let e = null; try { await fn(); } catch (x) { e = x.message; } ok(e && re.test(e), m + ': ' + e); };

  await G.call('api_s5', ['gm_uji', '1']);
  await G.call('api_s5', ['gm_langkah', '36']);   // langkah 35 selesai, 36 menunggu
  await ke(G, 's5_p2'); await H.sql(`update game.s5_state set dunia = 'seberang' where player_id = $1`, [G.id]);
  let s = await st(G);
  ok(s.step === 35 && s.d.n === 36 && s.buka.includes('s5_p3') && !s.buka.includes('s5_p4') && !s.buka.includes('s5_t1'), 'langkah 36 menunggu; Folkbarakk belum terbuka: ' + s.buka.join());

  // 36: pencegatan hafgufa menuju Kabutheim; hanya Lari
  await G.call('api_setSail', ['s5_p3']);
  s = await st(G);
  ok(s.cegat && s.cegat.n === 36 && s.cegat.preset === 'hafgufa' && !s.cegat.lawan, 'cegat hafgufa tanpa Lawan: ' + JSON.stringify(s.cegat));
  await H.sql(`update game.s5_state set data = jsonb_set(data, '{cegat,at}', to_jsonb(game.now_ms() - 1)) where player_id = $1`, [G.id]);
  await H.sql(`update game.player_location set arrive_at = now() - interval '1 second' where player_id = $1`, [G.id]);
  await err(() => G.call('api_mg_start', ['wave', 'encounter', 'ular_muda', '36']), /tenang/, 'preset harus hafgufa');
  let m = await G.call('api_mg_start', ['wave', 'encounter', 'hafgufa', '36']);
  await H.sql(`update game.mg_session set issued_ms = issued_ms - $2 where id = $1`, [m.session_id, m.params.dur + 3000]);
  let f = await G.call('api_mg_finish', [m.session_id, { taps: [] }]);
  ok(f.status === 'lost' && (await st(G)).step === 35, 'kalah Lari: langkah tidak maju');
  m = await G.call('api_mg_start', ['wave', 'encounter', 'hafgufa', '36']);
  await H.sql(`update game.mg_session set issued_ms = issued_ms - $2 where id = $1`, [m.session_id, m.params.dur + 3000]);
  f = await G.call('api_mg_finish', [m.session_id, { taps: jalurAman(m.params) }]);
  ok(f.status === 'won' && f.efek.langkah && f.efek.langkah.n === 36, 'lolos dari hafgufa menuntaskan 36: ' + JSON.stringify(f.efek));
  await H.sql(`select game.resolve_arrival_if_due($1)`, [G.id]);
  ok((await loc(G)).city_id === 's5_p3', 'tiba di Kabutheim');

  // 37-40: di Balai Kabutheim, berurutan
  await err(() => G.call('api_s5', ['maju', 38, 'ok']), /bergeser/, 'harus berurutan');
  await ke(G, 's5_p2');
  await err(() => G.call('api_s5', ['maju', 37, 'ok']), /tempat|di sini/, 'langkah 37 hanya di Kabutheim');
  await ke(G, 's5_p3');
  await G.call('api_s5', ['maju', 37, 'ok']);
  await G.call('api_s5', ['maju', 38, 'ok']);
  await G.call('api_s5', ['maju', 39, 'ok']);
  s = await st(G); ok(s.step === 39 && s.d.n === 40, 'sampai langkah 39');
  await G.call('api_s5', ['maju', 40, 'ok']);
  s = await st(G); ok(s.step === 40 && !s.buka.includes('s5_p4'), 'Folkbarakk belum terbuka sebelum titipan');

  // 41: titipan, hadiah Q25, Folkbarakk dan Akar Yggdrasil terbuka
  const g0 = await gold(G);
  const r = await G.call('api_s5', ['maju', 41, 'ok']);
  ok(r.gold === 350000 && (await gold(G)) === g0 + 350000, 'hadiah Q25 350.000');
  s = await st(G);
  ok(s.step === 41 && s.data.item_lonceng_kecil === true && s.data.item_surat_titipan === true, 'Lonceng Kecil dan Surat Titipan tercatat');
  ok(s.buka.includes('s5_p4') && s.buka.includes('s5_t1'), 'Folkbarakk dan Akar Yggdrasil terbuka: ' + s.buka.join());
  await err(() => G.call('api_s5', ['maju', 42, 'ok']), /Bersambung|tempat lain/, 'setelah 41: bersambung / lewat pelayaran');
  console.log('OK 0118 Q25: langkah 36-41, hafgufa, titipan, Folkbarakk');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
