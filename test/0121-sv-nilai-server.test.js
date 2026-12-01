// 0119: penilaian server mini game side quest veteran (sabun, kontra, wawancara, bukti, lorong) + paritas JS=SQL Selinap Lorong.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const src = fs.readFileSync(path.join(__dirname, '..', 'web', 'src', 'SvGames.html'), 'utf8');
const a0 = src.indexOf('var LORONG = (function'), b0 = src.indexOf('})();', a0) + 5;
const L = new Function(src.slice(a0, b0) + ';return LORONG;')();
(async () => {
  const H = await require('./harness').create();
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'supabase', 'migrations')).filter(f => f.endsWith('.sql')).sort()) {
    try { await H.db.exec(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', f), 'utf8')); } catch (e) { console.error('GAGAL: migrasi', f, e.message); process.exit(1); }
  }
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const err = async (fn, re, m) => { let e = null; try { await fn(); } catch (x) { e = x.message; } ok(e && re.test(e), m + ': ' + e); };
  // ---------- paritas lorong: JS vs SQL ----------
  const lor = async (lv, acts) => (await one(`select game.sv_lor_main($1, $2::jsonb) r`, [lv, JSON.stringify(acts)])).r;
  const jsMain = (lv, acts) => { let s = L.mulai(lv); for (const x of acts) { if (s.dead || s.win) return 'X'; s = L.langkah(s, x); if (!s) return 'X'; } return s.win ? 'menang' : s.dead ? 'mati' : 'belum'; };
  for (let i = 0; i < 4; i++) {
    const sol = L.selesaikan(i);
    ok(await lor(i, sol) === 'menang', 'SQL memutar solusi BFS babak ' + (i + 1));
    ok(await lor(i, sol.slice(0, -1)) !== 'menang', 'solusi terpotong tidak menang ' + (i + 1));
  }
  let seed = 7; const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  const AK = ['U', 'D', 'L', 'R', 'W', 'S'];
  let beda = 0, sah = 0;
  for (let t = 0; t < 400; t++) {
    const lv = rnd(4), n = 1 + rnd(14), acts = []; for (let k = 0; k < n; k++) acts.push(AK[rnd(6)]);
    const j = jsMain(lv, acts);
    let q; try { q = await lor(lv, acts); } catch (e) { q = 'X'; }
    if (j !== 'X') sah++;
    if (j !== q) { beda++; console.error('beda', lv, acts.join(''), j, q); }
  }
  ok(beda === 0 && sah > 15, `paritas JS=SQL (${sah} sah, ${beda} beda)`);
  await err(() => lor(0, ['X']), /tidak sah/, 'aksi asing ditolak');

  // ---------- alur server ----------
  await H.sql(`select game.cfg_set('GmUsernames', 'sv_gm'), game.cfg_set('WorldStartTimestamp', (game.now_ms() - (30.5 * game.cfg_num('GameDayLengthRealMinutes', 60) * 60000)::bigint)::text)`);
  const G = await H.user('sv_gm'); await G.call('api_createCharacter', ['Juru Kisah', 'merchant']);
  const ke = c => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [G.id, c]);
  const nightFix = v => H.sql(`create or replace function game.s5_malam() returns boolean language sql stable as $f$ select ${v} $f$`);
  await H.sql(`select game.cfg_set('S5MgJedaMs', '0'), game.cfg_set('S5MgPerJam', '500')`);
  await G.call('api_sv', ['gm_uji', '1']);
  const lama = r => H.sql(`update game.mg_session set issued_ms = issued_ms - 200000 where id = $1`, [r.session_id]);
  const main = async (kind, n, log, q = 1) => {
    const r = await G.call('api_mg_start', [kind, 'quest', `sv${q}s${n}`, n]); await lama(r);
    let f; try { f = await G.call('api_mg_finish', [r.session_id, typeof log === 'function' ? log(r.params) : log]); } catch (e) { f = { status: 'error', pesan: e.message }; }
    return { r, f };
  };
  const maju = (n, res) => G.call('api_sv', ['maju', n, res || 'ok']);
  const gm = (q, n) => G.call('api_sv', ['gm_langkah', q, n]);
  await nightFix('true');

  // sv1 langkah 2: sabun (siang/malam bebas), butuh sesi menang
  await gm(1, 2); await ke('skitraw');
  await err(() => maju(2), /Belum berhasil/, 'sabun tanpa sesi ditolak');
  await err(() => G.call('api_mg_start', ['kontra', 'quest', 'sv1s2', 2]), /bergeser/, 'jenis salah untuk langkah');
  await err(() => G.call('api_mg_start', ['sabun', 'quest', 'sv1s3', 2]), /bergeser/, 'preset salah');
  const kalah = await main('sabun', 2, { k: [0, 0, 0, 0] });
  ok(kalah.f.status !== 'won', 'log sabun salah kalah');
  await err(() => maju(2), /Belum berhasil/, 'kalah tidak memajukan');
  const benar = (p, ok_) => { const k = []; for (let i = 0; i < 3; i++) k.push((p.kunci[i] + p.ok[i]) % 3); return { k }; };
  const sb = await main('sabun', 2, p => benar(p));
  ok(sb.f.status === 'won', 'sabun benar menang: ' + JSON.stringify(sb.f));
  let dua = null; try { dua = await G.call('api_mg_finish', [sb.r.session_id, { k: [] }]); } catch (e) { dua = { status: 'error' }; }
  ok(dua.status !== 'lost', 'sesi menang tidak berbalik jadi kalah: ' + JSON.stringify(dua));
  await maju(2); ok((await G.call('api_sv', ['status'])).sv.step === 2, 'sabun menang -> langkah maju');

  // terlalu cepat
  await gm(1, 2);
  const cepat = await G.call('api_mg_start', ['sabun', 'quest', 'sv1s2', 2]);
  let fc; try { fc = await G.call('api_mg_finish', [cepat.session_id, benar(cepat.params)]); } catch (e) { fc = { status: 'error' }; }
  ok(fc.status !== 'won', 'selesai terlalu cepat ditolak: ' + JSON.stringify(fc));

  // kontra (sv1 langkah 5), wawancara (6), bukti (7)
  await ke('joungjava'); await gm(1, 5);
  ok((await main('kontra', 5, { pil: [0, 4, 1] })).f.status === 'lost', 'kontra: dua baris sepasang kalah');
  ok((await main('kontra', 5, { pil: [0, 1, 7] })).f.status === 'lost', 'kontra: pengecoh kalah');
  ok((await main('kontra', 5, { pil: [4, 1, 6] })).f.status === 'won', 'kontra: satu per pasangan menang');
  await maju(5);
  await ke('skitraw'); await gm(1, 6);
  ok((await main('wawancara', 6, { q: [0, 1, 2] })).f.status !== 'won', 'wawancara: jawaban salah belum cukup');
  ok((await main('wawancara', 6, { q: [0, 0, 1, 3] })).f.status !== 'won', 'wawancara: duplikat tak sah');
  const wr = await G.call('api_mg_start', ['wawancara', 'quest', 'sv1s6', 6]); await H.sql(`update game.mg_session set issued_ms = issued_ms - 6000 where id = $1`, [wr.session_id]);
  ok((await G.call('api_mg_finish', [wr.session_id, { q: [2, 0, 1, 3] }])).status === 'lost', 'wawancara: salah tanpa jeda menunggu kalah');
    ok((await main('wawancara', 6, { q: [0, 1, 3] })).f.status === 'won', 'wawancara benar menang');
  await maju(6);
  await gm(1, 7);
  ok((await main('bukti', 7, { h: [0, 1] })).f.status !== 'won', 'bukti: tanpa dugaan benar');
  ok((await main('bukti', 7, { h: [2] })).f.status === 'won', 'bukti benar menang');
  await maju(7);

  // sv2 langkah 2 (lorong babak 0-2) & 4 (babak 3); malam
  await H.sql(`delete from game.player_quests where player_id = $1 and quest_id = 'sv1'`, [G.id]);
  await ke('toogood'); await gm(2, 2);
  const sol = i => L.selesaikan(i);
  ok((await main('lorong', 2, { a: [sol(0), sol(1)] }, 2)).f.status !== 'won', 'lorong: babak kurang');
  ok((await main('lorong', 2, { a: [sol(0), sol(1), sol(3)] }, 2)).f.status !== 'won', 'lorong: babak salah tidak menang');
  ok((await main('lorong', 2, { a: [sol(0), sol(1), sol(2)] }, 2)).f.status === 'won', 'lorong 1-3 menang');
  await maju(2);
  await gm(2, 4);
  ok((await main('lorong', 4, { a: [sol(3)] }, 2)).f.status === 'won', 'lorong 4 menang');
  await maju(4);
  // siang menolak langkah malam
  await gm(2, 4); await nightFix('false');
  await err(() => G.call('api_mg_start', ['lorong', 'quest', 'sv2s4', 4]), /lampu dinyalakan/, 'lorong malam ditolak siang');
  await nightFix('true');
  // beku saat S5 aktif
  await H.sql(`insert into game.player_quests(player_id, quest_id, step) values ($1, 's5', 0)`, [G.id]);
  await err(() => G.call('api_mg_start', ['lorong', 'quest', 'sv2s4', 4]), /./, 'S5 aktif membekukan sv');
  console.log('OK sv-nilai-server');
})().catch(e => { console.error('GAGAL', e); process.exit(1); });
