// S5 Bagian IV Q30 (0123): langkah 63-70 — selam, lagu, tanduk, pulang bebas hari, gua, jantung pulang, tamat.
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
  await G.call('api_s5', ['gm_langkah', '63']);
  await ke(G, 's5_t2'); await dunia('seberang');
  let s = await st(G);
  ok(s.step === 62 && s.d.n === 63, 'langkah 63 menunggu');
  await G.call('api_s5', ['maju', 63, 'ok']);
  await ke(G, 's5_t3');
  await err(() => G.call('api_s5', ['maju', 64, 'gagal']), /./, '64 butuh selam berhasil');
  await G.call('api_s5', ['maju', 64, 'ok']);
  s = await st(G); ok(s.step === 64, 'selam 64');

  // 65: lagu + pilihan lonceng
  await err(() => G.call('api_s5', ['maju', 65, 'ok']), /./, '65 butuh pilihan');
  await G.call('api_s5', ['pilih', 65, 'letakkan']).catch(() => null);
  await H.sql(`update game.player_quests set data = data || '{"mg65":"x"}'::jsonb where player_id = $1 and quest_id = 's5'`, [G.id]);
  await err(() => G.call('api_s5', ['pilih', 65, 'lainnya']), /Pilihan tidak dikenali/, 'pilihan asing ditolak');
  await G.call('api_s5', ['pilih', 65, 'letakkan']);
  s = await st(G); ok(s.step === 65 && s.data.lonceng === 'letakkan' && !s.data.kabar_buku, 'lonceng tersimpan: ' + JSON.stringify(s.data));

  // 66: tanduk di Himinbujang
  await ke(G, 's5_p1');
  await G.call('api_s5', ['maju', 66, 'ok']);
  s = await st(G); ok(s.step === 66, '66 tuntas');

  // pulang terakhir: boleh di hari game yang sama dengan penyeberangan sebelumnya
  await H.sql(`update game.s5_state set cross_day = game.game_day() where player_id = $1`, [G.id]);
  await G.call('api_s5', ['pulang']);
  s = await st(G); ok(s.dunia === 'mare' || (s.d && s.d.n === 67), 'pulang tanpa menunggu fajar: ' + JSON.stringify(s.d));

  // 67-69 di Lapau Bjorneo
  await ke(G, 'bjorneo'); await dunia('mare');
  await G.call('api_s5', ['maju', 67, 'ok']);
  await G.call('api_s5', ['maju', 68, 'ok']);
  await G.call('api_s5', ['maju', 69, 'ok']);
  s = await st(G); ok(s.step === 69 && !s.data.tamat, '69 belum tamat');

  // 70: hadiah + tamat
  const g0 = await gold(G);
  const r = await G.call('api_s5', ['maju', 70, 'ok']);
  ok(r.gold === 600000 && (await gold(G)) === g0 + 600000, 'hadiah Q30 600.000');
  s = await st(G); ok(s.step === 70 && s.data.tamat === true, 'saga tamat');
  const rp = await H.sql(`select item_id from game.kd_owned where player_id = $1 and item_id like '%jantung_emas'`, [G.id]);
  ok(rp.length === 5, 'lima rupa hadiah masuk inventori: ' + JSON.stringify(rp));
  s = await st(G); ok(!Object.keys(s.data).some(k => k.startsWith('item_')) && s.data.tamat === true && s.data.lonceng === 'letakkan', 'item quest dibersihkan, pilihan dan tamat tetap: ' + JSON.stringify(s.data));
  await err(() => G.call('api_s5', ['maju', 71, 'ok']), /Bersambung/, 'setelah 70: bersambung');
  console.log('OK 0123 Q30: langkah 63-70, lonceng, pulang bebas hari, tamat');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
