// Tide v106 · Turtle Race (0142). Waktu dikendalikan lewat WorldStartTimestamp (posisi dalam hari game),
// hasil acak dibaca dari server, matematika odds diuji pas dari bobot. Tidak bergantung jam dinding.
const crypto = require('crypto');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const num = v => Number(v);
  let nn = 0; const nonce = () => 'tr-' + (++nn) + '-x';
  const LEN = 180 * 60000;
  // Tempatkan "sekarang" di hari game `d`, porsi `f`.
  const at = async (d, f) => H.sql(`select game.cfg_set('GameDayLengthRealMinutes', '180'),
      game.cfg_set('WorldStartTimestamp', (game.now_ms() - ($1::bigint * $3::bigint + floor($2::numeric * $3::bigint)::bigint))::text)`, [d, f, LEN]);

  await H.sql(`select game.cfg_set('GmUsernames', 'tr_gm'), game.cfg_set('KasinoJedaMs', '0'), game.cfg_set('KasinoOpen', '1')`);
  const G = await H.user('tr_gm'); await G.call('api_createCharacter', ['Bandar GM', 'merchant']);
  const mk = async (u, n) => { const x = await H.user(u); await x.call('api_createCharacter', [n, 'merchant']);
    await H.sql(`update game.player_location set city_id = 'paradiso', destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [x.id]);
    await H.sql(`update game.players set gold = 5000000, bank_balance = 0, debt_balance = 0 where player_id = $1`, [x.id]); return x; };
  const A = await mk('tr_ana', 'Kapten Ana'), B = await mk('tr_budi', 'Kapten Budi'), C = await mk('tr_cici', 'Kapten Cici');
  const gold = async (u) => num((await one(`select gold from game.players where player_id = $1`, [u.id])).gold);
  const st = async (u) => (await u.call('api_kasino', ['status'])).kasino;

  await at(1000, 0.10);
  // ---------- Gerbang ----------
  let s = await st(A);
  ok(s.tables.turtle === false && s.turtle && s.turtle.fase === 'buka' && s.turtle.day === 1000, 'turtle tertutup bawaan, status tetap ada');
  await H.expectError(() => A.call('api_kasino', ['turtle', 1, 'menang', 1000, nonce()]), /Loket Turtle Race sedang ditutup/);
  let gm = await G.call('api_gmKasino', ['gate', 'turtle', true]);
  ok(gm.tables.turtle === true && num(gm.edges.turtle) === 6, 'GM: buka loket, Edge bawaan 6%');

  // ---------- Odds pas ----------
  const tangga = (await one(`select game.ks_tr_tangga() t`)).t.map(Number);
  const h0 = await one(`select * from game.kasino_turtle_hari where game_day = 1000`);
  const k = h0.kekuatan.map(Number), w = k.map(x => Math.pow(x, 2.2)), W = w.reduce((a, b) => a + b, 0), e = num(h0.edge);
  const p1 = w.map(x => x / W), p3 = w.map((x, i) => {
    let t = x / W;
    for (let a = 0; a < 8; a++) { if (a === i) continue; t += w[a] / W * x / (W - w[a]);
      for (let b = 0; b < 8; b++) { if (b === i || b === a) continue; t += w[a] / W * w[b] / (W - w[a]) * x / (W - w[a] - w[b]); } }
    return t; });
  ok(Math.abs(p1.reduce((a, b) => a + b, 0) - 1) < 1e-9 && Math.abs(p3.reduce((a, b) => a + b, 0) - 3) < 1e-9, 'peluang: jumlah p1 = 1, p3 = 3');
  for (let i = 0; i < 8; i++) {
    ok(Math.abs(num(h0.p1[i]) - p1[i]) < 1e-9 && Math.abs(num(h0.p3[i]) - p3[i]) < 1e-9, 'peluang server = enumerasi Plackett-Luce, penyu ' + (i + 1));
    const om = num(h0.odds_m[i]), ot = num(h0.odds_t[i]), cm = (1 - e) / p1[i], ct = (1 - e) / p3[i];
    const want = tangga.filter(x => x <= cm + 1e-12).pop() || 1;
    ok(om === want && om * p1[i] <= 1 - e + 1e-9, 'odds Menang = tangga di bawah (1-e)/p1, penyu ' + (i + 1));
    ok(ot >= 1 && (ot === 1 || ot * p3[i] <= 1 - e + 1e-9) && Math.abs(ot / 0.05 - Math.round(ot / 0.05)) < 1e-9, 'odds Tempat kelipatan 0,05 di bawah (1-e)/p3, penyu ' + (i + 1));
  }
  ok(new Set(h0.urutan.map(Number)).size === 8, 'urutan finis 8 penyu berbeda');
  s = await st(A);
  ok(s.turtle.penyu.length === 8 && s.turtle.penyu.every((p, i) => p.no === i + 1 && num(p.om) === num(h0.odds_m[i]) && num(p.ot) === num(h0.odds_t[i]) && p.nama && p.kondisi), 'status: 8 penyu dengan odds');
  ok(s.turtle.lomba == null && !/kekuatan|"p1"|"p3"|urutan|edge|garam|salt/i.test(JSON.stringify(s)), 'status saat loket buka: tanpa kekuatan, peluang, urutan, garam, Edge');

  // ---------- Pasang ----------
  await H.expectError(() => A.call('api_kasino', ['turtle', 9, 'menang', 1000, nonce()]), /1 sampai 8/);
  await H.expectError(() => A.call('api_kasino', ['turtle', 1, 'kuda', 1000, nonce()]), /Menang atau Tempat/);
  await H.expectError(() => A.call('api_kasino', ['turtle', 1, 'menang', 99, nonce()]), /minimal 100/);
  let g0 = await gold(A);
  const n1 = nonce();
  const b1 = (await A.call('api_kasino', ['turtle', 4, 'menang', 200000, n1])).round;
  ok(b1.no === 4 && b1.jenis === 'menang' && b1.a === 200000 && num(b1.odds) === num(h0.odds_m[3]) && await gold(A) === g0 - 200000, 'pasang 200.000 pada Lumut, gold dipotong, odds terkunci');
  const rep = await A.call('api_kasino', ['turtle', 4, 'menang', 200000, n1]);
  ok(rep.replay === true && rep.round.id === b1.id && await gold(A) === g0 - 200000, 'nonce ganda tidak memotong dua kali');
  await H.expectError(() => A.call('api_kasino', ['turtle', 4, 'tempat', 60000, nonce()]), /maksimal 250\.000 gold per race \(sisa 50\.000\)/);
  const b2 = (await A.call('api_kasino', ['turtle', 4, 'tempat', 50000, nonce()])).round;
  ok(b2.jenis === 'tempat' && num(b2.odds) === num(h0.odds_t[3]), 'Menang + Tempat pada satu penyu sampai 250.000');
  let row = await one(`select * from game.kasino_round where id = $1`, [b1.id]);
  ok(row.status === 'pending' && num(row.net_delta) === -200000 && num(row.gold_after) === num(row.gold_before) - 200000, 'money trace: pending, gold sudah dipotong');
  s = await st(A);
  ok(s.turtle.taruhan.length === 2 && s.turtle.taruhan.every(t => t.status === 'pending'), 'status: taruhan saya hari ini');
  ok(s.catatan[0].st === 'pending' && s.catatan[0].game === 'turtle', 'catatan kasino: taruhan menunggu race');
  // Batal
  g0 = await gold(A);
  let bt = (await A.call('api_kasino', ['tbatal', b2.id])).round;
  ok(bt.batal === true && await gold(A) === g0 + 50000, 'batal: gold kembali utuh');
  await H.expectError(() => A.call('api_kasino', ['tbatal', b2.id]), /tidak bisa dibatalkan/);
  await H.expectError(() => B.call('api_kasino', ['tbatal', b1.id]), /tidak ditemukan/);
  s = await st(A);
  ok(s.turtle.taruhan.length === 1 && !s.catatan.some(c => c.id === b2.id), 'taruhan batal tidak tampil');
  // Pasang pada semua penyu (A: Menang 1.000 ×8 di luar Lumut; B: Tempat 1.000 ×8; C: Menang 10.000 pada pemenang)
  for (let i = 1; i <= 8; i++) if (i !== 4) await A.call('api_kasino', ['turtle', i, 'menang', 1000, nonce()]);
  for (let i = 1; i <= 8; i++) await B.call('api_kasino', ['turtle', i, 'tempat', 1000, nonce()]);
  await C.call('api_kasino', ['turtle', Number(h0.urutan[0]), 'menang', 10000, nonce()]);   // C memasang pada pemenang (dibaca dari server)
  // Taruhan tidak mengunci meja lain
  const dd = await A.call('api_kasino', ['dadu', 100, nonce()]);
  ok(dd.round && dd.round.game === 'dadu', 'taruhan Turtle tidak menahan meja lain');

  // ---------- Loket tutup ----------
  await at(1000, 0.60);
  s = await st(A);
  ok(s.turtle.fase === 'tutup' && s.turtle.lomba == null, 'fase tutup, urutan belum dibuka');
  await H.expectError(() => A.call('api_kasino', ['turtle', 1, 'menang', 1000, nonce()]), /Loket sudah tutup/);
  await H.expectError(() => A.call('api_kasino', ['tbatal', b1.id]), /Loket sudah tutup/);

  // ---------- Race berlangsung ----------
  await at(1000, 0.7201);
  g0 = await gold(A);
  s = await st(A);
  const ur = s.turtle.lomba && s.turtle.lomba.urutan.map(Number);
  ok(s.turtle.fase === 'lomba' && ur && ur.length === 8 && JSON.stringify(ur) === JSON.stringify(h0.urutan.map(Number)), 'fase lomba: urutan finis dikirim untuk animasi');
  ok(crypto.createHash('md5').update(s.turtle.lomba.garam + '|' + ur.join(',')).digest('hex') === s.turtle.seal, 'segel cocok dengan urutan');
  ok((await one(`select status from game.kasino_round where id = $1`, [b1.id])).status === 'pending' && await gold(A) === g0, 'selama race taruhan belum dibayar');

  // ---------- Hasil ----------
  await at(1000, 0.80);
  const pos = no => ur.indexOf(no) + 1, oddM = no => num(h0.odds_m[no - 1]), oddT = no => num(h0.odds_t[no - 1]);
  g0 = await gold(A);
  s = await st(A);
  ok(s.turtle.fase === 'hasil' && s.turtle.hasil.day === 1000, 'fase hasil, papan hasil hari ini');
  let expA = 0; for (let i = 1; i <= 8; i++) if (pos(i) === 1) expA += Math.floor((i === 4 ? 200000 : 1000) * oddM(i) + 1e-9);
  ok(await gold(A) === g0 + expA, 'A: bayaran Menang = taruhan × odds pemenang');
  const rows = await H.sql(`select * from game.kasino_round where player_id = $1 and game_type = 'turtle' and status = 'settled'`, [A.id]);
  ok(rows.length === 8 && rows.every(r => num(r.payout_amount) === (pos(num(r.state_json.no)) === 1 ? Math.floor(num(r.bet_amount) * num(r.state_json.odds) + 1e-9) : 0) && num(r.state_json.pos) === pos(num(r.state_json.no))), 'A: tiap taruhan selesai sesuai posisi');
  // B diselesaikan lewat getGameState (tanpa membuka kasino), walau sedang di pulau lain
  await H.sql(`update game.player_location set city_id = 'sunda_empire' where player_id = $1`, [B.id]);
  g0 = await gold(B);
  await B.call('api_getGameState', []);
  let expB = 0; for (let i = 1; i <= 8; i++) if (pos(i) <= 3) expB += Math.floor(1000 * oddT(i) + 1e-9);
  ok(await gold(B) === g0 + expB, 'B: Tempat membayar 3 besar, lewat getGameState di pulau lain');
  ok((await one(`select count(*)::int c from game.kasino_round where player_id = $1 and game_type = 'turtle' and status = 'pending'`, [B.id])).c === 0, 'B: tidak ada taruhan tertinggal');
  // C: kuota harian memotong bayaran
  await H.sql(`select game.cfg_set('KasinoMenangHarian', '1')`);
  g0 = await gold(C);
  await C.call('api_getGameState', []);
  const win = ur[0], rc = await one(`select * from game.kasino_round where player_id = $1 and game_type = 'turtle' and (state_json ->> 'no')::int = $2`, [C.id, win]);
  ok(num(rc.payout_amount) === 10001 && rc.capped === true && await gold(C) === g0 + 10001, 'C: bayaran dipotong ke sisa kuota');
  await H.sql(`select game.cfg_set('KasinoMenangHarian', '2500000')`);
  const dsum = await one(`select (select net from game.kasino_daily where player_id = $1 and ks_day = game.ks_day()) d,
      (select sum(net_delta) from game.kasino_round where player_id = $1 and status in ('settled', 'expired')) r`, [A.id]);
  ok(num(dsum.d) === num(dsum.r), 'ringkasan harian = jumlah ronde selesai');

  // ---------- Hari berikutnya ----------
  await at(1001, 0.10);
  s = await st(A);
  ok(s.turtle.day === 1001 && s.turtle.fase === 'buka' && s.turtle.hasil.day === 1000 && s.turtle.lomba == null, 'hari baru: loket buka, hasil kemarin di papan');
  ok(s.turtle.penyu.every(p => p.form.length === 1 && p.form[0] === pos(p.no)), 'form 5 race terakhir berisi posisi kemarin');
  // Hari yang tak dikunjungi siapa pun tetap punya race
  await at(1002, 0.60);
  s = await st(A);
  ok(s.turtle.day === 1002 && s.turtle.fase === 'tutup', 'hari tanpa pengunjung: baris dibuat saat loket tutup');
  // Edge GM berlaku untuk hari berikutnya
  gm = await G.call('api_gmKasino', ['edge', 'turtle', 10, 'uji edge']);
  ok(num(gm.edges.turtle) === 10 && gm.audit[0].game === 'turtle', 'GM: Edge Turtle + audit');
  ok(num((await one(`select edge from game.kasino_turtle_hari where game_day = 1002`)).edge) === 0.06, 'Edge hari yang sudah berjalan tidak berubah');
  await at(1003, 0.10); await st(A);
  const h3 = await one(`select * from game.kasino_turtle_hari where game_day = 1003`);
  ok(num(h3.edge) === 0.1 && h3.odds_m.every((o, i) => num(o) * num(h3.p1[i]) <= 0.9 + 1e-9), 'hari baru memakai Edge baru');
  gm = await G.call('api_gmKasino', ['status']);
  ok(gm.stats.turtle && gm.stats.turtle.rounds === 17, 'GM: statistik hanya taruhan selesai, tanpa batal (17)');

  // GM: margin nyata Turtle
  await H.expectError(() => A.call('api_gmTurtle', ['status']), /khusus GM/);
  const gt = await G.call('api_gmTurtle', ['status']);
  const h4 = await one(`select * from game.kasino_turtle_hari where game_day = 1003`);
  const mm = 1 - h4.odds_m.reduce((t, o, i) => t + num(o) * num(h4.p1[i]), 0) / 8;
  ok(gt.day === 1003 && num(gt.edge) === 10 && Math.abs(num(gt.marginMenang) - Math.round(mm * 10000) / 100) < 0.011 && num(gt.marginMenang) >= 10 - 1e-9 && gt.penyu.length === 8, 'GM: margin nyata >= Edge');
  // ---------- Ops ----------
  const KAS = require('../deploy/selfhost/ops/kasino.js');
  ok(KAS.GAMES.includes('turtle') && KAS.STATUS.includes('pending'), 'ops: saringan meja & status');
  const mj = await H.sql(KAS.Q.meja, [null]);
  ok(mj.some(x => x.meja === 'Turtle Race'), 'ops: nama meja Turtle Race');
  const PJ = require('../deploy/selfhost/ops/penjaga.js');
  const pk = await H.sql(PJ.Q.kasino, [24]);
  ok(pk.length > 0 && pk.every(x => typeof x.turtle_jitu === 'number'), 'penjaga: kolom turtle_jitu');

  console.log('0142 turtle race: semua lulus');
  process.exit(0);
})().catch((e) => { console.error('GAGAL:', e && e.message || e); process.exit(1); });
