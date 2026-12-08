// Tide v105 · Kasino Mutiara meja baru gelombang 1 (0141): Kerang Bertuah + Air Terjun Mutiara.
// Tidak bergantung pada hasil acak: letak gurita dibaca dari server, matematika Edge diuji analitik.
const crypto = require('crypto');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const num = v => Number(v);
  let nn = 0; const nonce = () => 'kt-' + (++nn) + '-x';
  const near = (a, b, eps) => Math.abs(a - b) < (eps || 1e-9);

  await H.sql(`select game.cfg_set('GmUsernames', 'kt_gm'), game.cfg_set('KasinoJedaMs', '0'), game.cfg_set('KasinoOpen', '1')`);
  const G = await H.user('kt_gm'); await G.call('api_createCharacter', ['Bandar GM', 'merchant']);
  const A = await H.user('kt_ana'); await A.call('api_createCharacter', ['Kapten Ana', 'merchant']);
  await H.sql(`update game.player_location set city_id = 'paradiso', destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [A.id]);
  await H.sql(`update game.players set gold = 5000000, bank_balance = 0, debt_balance = 0 where player_id = $1`, [A.id]);
  const gold = async () => num((await one(`select gold from game.players where player_id = $1`, [A.id])).gold);
  const row = async (id) => one(`select * from game.kasino_round where id = $1`, [id]);

  // ---------- Gerbang meja baru ----------
  let st = (await A.call('api_kasino', ['status'])).kasino;
  ok(st.tables.kerang === false && st.tables.terjun === false, 'meja baru tertutup bawaan');
  ok(st.tables.dadu === true && st.tables.blackjack === true, 'meja lama tetap buka');
  ok(st.terjun && st.terjun.tabel && st.terjun.tabel.badai.length === 13 && num(st.terjun.tabel.badai[0]) === 100 && num(st.terjun.tabel.badai[6]) === 0.2, 'status: tabel Air Terjun 13 kantong');
  await H.expectError(() => A.call('api_kasino', ['kerang', 1000, 3, nonce()]), /Meja ini sedang ditutup/);
  await H.expectError(() => A.call('api_kasino', ['terjun', 1000, 1, 'tenang', nonce()]), /Meja ini sedang ditutup/);
  let gm = await G.call('api_gmKasino', ['gate', 'kerang', true]);
  ok(gm.tables.kerang === true && gm.tables.terjun === false, 'GM: buka meja kerang');
  await G.call('api_gmKasino', ['gate', 'terjun', true]);
  gm = await G.call('api_gmKasino', ['edge', 'kerang', 0, 'netral untuk uji']);
  ok(num(gm.edges.kerang) === 0 && num(gm.edges.terjun) === 2 && gm.audit[0].game === 'kerang', 'GM: Edge meja baru (bawaan 2%) + audit');
  await G.call('api_gmKasino', ['edge', 'terjun', 0, 'netral untuk uji']);

  // ---------- Kerang Bertuah: matematika ----------
  const mult = async (g, k, e) => (await one(`select game.ks_kr_mult($1, $2, $3) m`, [g, k, e])).m;
  ok(num(await mult(3, 5, 0)) === 2.01 && num(await mult(3, 12, 0)) === 8.04 && num(await mult(10, 7, 0)) === 74.70, 'kerang: pengali contoh konsep');
  ok(num(await mult(3, 0, 0)) === 1 && (await mult(3, 23, 0)) === null, 'kerang: k=0 ×1, lewat batas null');
  const comb = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };
  for (const g of [1, 3, 5, 10]) for (const e of [-0.1, 0, 0.05]) for (let k = 1; k <= 25 - g; k++) {
    const p = comb(25 - g, k) / comb(25, k), m = num(await mult(g, k, e)), exact = (1 - e) / p;
    if (exact > 1000) break;
    ok(m <= exact + 1e-9 && exact - m < 0.01 + 1e-9, `kerang: EV ambil di k=${k} g=${g} e=${e} = 1-e (dibulatkan ke bawah 2 desimal)`);
  }

  // ---------- Kerang Bertuah: alur ----------
  await H.expectError(() => A.call('api_kasino', ['kerang', 1000, 4, nonce()]), /1, 3, 5, atau 10/);
  await H.expectError(() => A.call('api_kasino', ['kerang', 99, 3, nonce()]), /Taruhan harus antara/);
  let g0 = await gold();
  const n1 = nonce();
  let k1 = (await A.call('api_kasino', ['kerang', 10000, 3, n1])).round;
  ok(k1.active === true && k1.g === 3 && k1.o.length === 0 && num(k1.mult) === 1 && num(k1.next) === num(await mult(3, 1, 0)), 'kerang: ronde aktif');
  ok(!('m' in k1) && !('salt' in k1) && /^[0-9a-f]{32}$/.test(k1.seal), 'kerang: letak gurita & garam tidak dikirim, segel ada');
  ok(await gold() === g0 - 10000, 'kerang: taruhan dipotong saat mulai');
  const rep = await A.call('api_kasino', ['kerang', 10000, 3, n1]);
  ok(rep.replay === true && rep.round.id === k1.id && await gold() === g0 - 10000, 'kerang: nonce ganda tidak memotong dua kali');
  st = (await A.call('api_kasino', ['status'])).kasino;
  ok(st.kerang && st.kerang.id === k1.id && st.bj == null, 'status: kerang aktif, bj kosong');
  ok(!/"m":|salt|edge/i.test(JSON.stringify(st)), 'status: tanpa letak gurita / garam / Edge');
  await H.expectError(() => A.call('api_kasino', ['dadu', 100, nonce()]), /Selesaikan dulu ronde Kerang Bertuah/);
  await H.expectError(() => A.call('api_kasino', ['kerang', 100, 3, nonce()]), /Selesaikan dulu ronde Kerang Bertuah/);
  await H.expectError(() => A.call('api_kasino', ['bjact', k1.id, 'hit', nonce()]), /Ronde tidak ditemukan/);
  await H.expectError(() => A.call('api_kasino', ['kambil', k1.id, nonce()]), /minimal satu kerang/);
  await H.expectError(() => A.call('api_kasino', ['kbuka', k1.id, 25, nonce()]), /tidak dikenal/);
  let s = (await row(k1.id)).state_json; const mines = s.m.map(Number);
  const safe = [...Array(25).keys()].filter(i => !mines.includes(i));
  ok(mines.length === 3 && new Set(mines).size === 3, 'kerang: 3 gurita berbeda');
  const an = nonce();
  let v = (await A.call('api_kasino', ['kbuka', k1.id, safe[0], an])).round;
  const v2 = (await A.call('api_kasino', ['kbuka', k1.id, safe[0], an])).round;
  ok(v.o.length === 1 && v2.o.length === 1 && num(v.mult) === num(await mult(3, 1, 0)), 'kerang: buka aman, nonce sama tidak dihitung dua kali');
  v = (await A.call('api_kasino', ['kbuka', k1.id, safe[0], nonce()])).round;
  ok(v.o.length === 1, 'kerang: kerang yang sudah terbuka tidak dihitung lagi');
  for (let i = 1; i < 5; i++) v = (await A.call('api_kasino', ['kbuka', k1.id, safe[i], nonce()])).round;
  ok(v.active && v.o.length === 5 && num(v.mult) === 2.01, 'kerang: 5 kerang aman = ×2,01');
  g0 = await gold();
  v = (await A.call('api_kasino', ['kambil', k1.id, nonce()])).round;
  ok(v.active === false && v.hasil === 'ambil' && num(v.payout) === 20100 && num(v.net) === 10100, 'kerang: Ambil 10.000 × 2,01 = 20.100');
  ok(await gold() === g0 + 20100, 'kerang: gold bertambah sebesar bayaran');
  ok(crypto.createHash('md5').update(v.salt + '|' + v.m.join(',')).digest('hex') === k1.seal, 'kerang: segel cocok dengan letak gurita yang dibuka');
  const rk = await row(k1.id);
  ok(rk.status === 'settled' && num(rk.gold_after) === num(rk.gold_before) - 10000 + 20100 && !('acts' in rk.state_json), 'kerang: money trace & state rapi');
  v = (await A.call('api_kasino', ['kbuka', k1.id, safe[6], nonce()])).round;
  ok(v.active === false && v.o.length === 5, 'kerang: ronde selesai tidak bisa dibuka lagi');

  // Kena gurita
  let k2 = (await A.call('api_kasino', ['kerang', 5000, 5, nonce()])).round;
  s = (await row(k2.id)).state_json;
  const safe2 = [...Array(25).keys()].filter(i => !s.m.map(Number).includes(i));
  await A.call('api_kasino', ['kbuka', k2.id, safe2[0], nonce()]);
  g0 = await gold();
  v = (await A.call('api_kasino', ['kbuka', k2.id, Number(s.m[0]), nonce()])).round;
  ok(v.active === false && v.hasil === 'gurita' && num(v.payout) === 0 && num(v.boom) === Number(s.m[0]) && v.m.length === 5, 'kerang: kena gurita, taruhan hilang, letak dibuka');
  ok(await gold() === g0, 'kerang: kena gurita tidak menambah gold');

  // Semua kerang aman dibuka (1 gurita) -> Ambil otomatis
  let k3 = (await A.call('api_kasino', ['kerang', 1000, 1, nonce()])).round;
  s = (await row(k3.id)).state_json;
  const safe3 = [...Array(25).keys()].filter(i => i !== Number(s.m[0]));
  for (const i of safe3) v = (await A.call('api_kasino', ['kbuka', k3.id, i, nonce()])).round;
  ok(v.active === false && v.hasil === 'ambil' && v.o.length === 24 && num(v.payout) === 25000, 'kerang: 24 kerang aman dengan 1 gurita = ×25, selesai sendiri');

  // Batas ×100 (10 gurita: kerang ke-8 = ×168)
  let k4 = (await A.call('api_kasino', ['kerang', 100, 10, nonce()])).round;
  s = (await row(k4.id)).state_json;
  const safe4 = [...Array(25).keys()].filter(i => !s.m.map(Number).includes(i));
  for (let i = 0; i < 7; i++) v = (await A.call('api_kasino', ['kbuka', k4.id, safe4[i], nonce()])).round;
  ok(v.active && num(v.mult) === 74.70 && v.next === null, 'kerang: setelah ×74,70 kerang berikut tidak ditawarkan');
  await H.expectError(() => A.call('api_kasino', ['kbuka', k4.id, safe4[7], nonce()]), /puncak/);
  v = (await A.call('api_kasino', ['kambil', k4.id, nonce()])).round;
  ok(num(v.payout) === 7470, 'kerang: Ambil di ×74,70');

  // Ditinggal -> Ambil otomatis (0 kerang = taruhan kembali)
  let k5 = (await A.call('api_kasino', ['kerang', 3000, 3, nonce()])).round;
  g0 = await gold();
  await H.sql(`update game.kasino_round set state_json = state_json || '{"last": 1000}'::jsonb where id = $1`, [k5.id]);
  st = (await A.call('api_kasino', ['status'])).kasino;
  v = await row(k5.id);
  ok(st.kerang == null && v.status === 'expired' && v.state_json.hasil === 'otomatis' && num(v.payout_amount) === 3000, 'kerang: ditinggal tanpa membuka = taruhan kembali');
  ok(await gold() === g0 + 3000, 'kerang: gold kembali');
  // Berlayar -> Ambil otomatis di pengali terakhir
  let k6 = (await A.call('api_kasino', ['kerang', 10000, 3, nonce()])).round;
  s = (await row(k6.id)).state_json;
  const safe6 = [...Array(25).keys()].filter(i => !s.m.map(Number).includes(i));
  await A.call('api_kasino', ['kbuka', k6.id, safe6[0], nonce()]);
  await H.sql(`select game.th_sail_guard($1)`, [A.id]);
  v = await row(k6.id);
  ok(v.status === 'expired' && v.state_json.hasil === 'otomatis' && num(v.payout_amount) === Math.round(10000 * num(await mult(3, 1, 0))), 'kerang: berlayar = Ambil otomatis');
  // Kerang tidak mengganggu Blackjack: expire dua jenis ronde terpisah
  let bj = null, guard = 0;
  do { bj = (await A.call('api_kasino', ['bj', 1000, nonce()])).round; guard++; } while (!bj.active && guard < 30);
  st = (await A.call('api_kasino', ['status'])).kasino;
  ok(st.bj && st.bj.id === bj.id && st.kerang == null, 'status: bj aktif terbaca sebagai bj');
  await H.expectError(() => A.call('api_kasino', ['kerang', 100, 3, nonce()]), /Selesaikan dulu ronde Blackjack/);
  await H.expectError(() => A.call('api_kasino', ['kbuka', bj.id, 0, nonce()]), /Ronde tidak ditemukan/);
  await A.call('api_kasino', ['bjact', bj.id, 'stand', nonce()]);

  // ---------- Air Terjun Mutiara: matematika ----------
  const C = [1, 12, 66, 220, 495, 792, 924, 792, 495, 220, 66, 12, 1].map(x => x / 4096);
  const HALF = { tenang: [9, 3, 1.7, 1.4, 1.1, 1, 0.55], arus: [30, 10, 4, 2, 1.2, 0.6, 0.3], badai: [100, 25, 8, 2.5, 0.7, 0.2, 0.2] };
  for (const a of ['tenang', 'arus', 'badai']) {
    const full = HALF[a].concat(HALF[a].slice(0, 6).reverse()), r0 = full.reduce((t, m, i) => t + m * C[i], 0);
    const db = await one(`select game.ks_tj_r0($1) r0, game.ks_tj_tabel() -> $1 tb`, [a]);
    ok(near(num(db.r0), r0, 1e-12) && JSON.stringify(db.tb.map(Number)) === JSON.stringify(full), 'terjun: tabel & RTP dasar ' + a);
    const c0 = full[6], cond = (r0 - C[6] * c0) / (1 - C[6]);
    for (const e of [-0.10, -0.05, -0.02, 0, 0.02, 0.05, 0.10]) {
      const w = num((await one(`select game.ks_tj_swap($1, $2) w`, [a, e])).w);
      const rtp = w >= 0 ? (1 - w) * r0 + w * c0 : (1 + w) * r0 + (-w) * cond;
      ok(Math.abs(w) <= 1 && near(rtp, 1 - e, 1e-9), `terjun: RTP efektif = 1 - Edge (${a}, ${e})`);
    }
  }

  // ---------- Air Terjun Mutiara: alur ----------
  await H.expectError(() => A.call('api_kasino', ['terjun', 1000, 3, 'tenang', nonce()]), /1, 5, atau 10/);
  await H.expectError(() => A.call('api_kasino', ['terjun', 1000, 5, 'topan', nonce()]), /Pilih arus/);
  await H.expectError(() => A.call('api_kasino', ['terjun', 99, 1, 'arus', nonce()]), /minimal 100/);
  await H.expectError(() => A.call('api_kasino', ['terjun', 20000, 10, 'arus', nonce()]), /Taruhan harus antara/);
  for (const a of ['tenang', 'arus', 'badai']) {
    g0 = await gold();
    const n2 = nonce();
    const r = (await A.call('api_kasino', ['terjun', 1000, 10, a, n2])).round;
    const b = r.result.balls;
    ok(r.game === 'terjun' && r.bet === 10000 && b.length === 10 && r.result.arus === a, 'terjun: 10 mutiara, taruhan total ' + a);
    let sum = 0;
    for (const x of b) {
      ok(/^[01]{12}$/.test(x.p) && x.k === x.p.split('1').length - 1 && num(x.m) === HALF[a][Math.min(x.k, 12 - x.k)] && num(x.pay) === Math.round(1000 * num(x.m)), 'terjun: jalur, kantong & bayaran konsisten');
      sum += num(x.pay);
    }
    ok(num(r.payout) === sum && await gold() === g0 - 10000 + sum, 'terjun: bayaran = jumlah per mutiara, gold sesuai');
    const rr = await A.call('api_kasino', ['terjun', 1000, 10, a, n2]);
    ok(rr.replay === true && rr.round.id === r.id && await gold() === g0 - 10000 + sum, 'terjun: nonce ganda tidak memotong dua kali');
  }

  // ---------- Money trace & ringkasan ----------
  const bad = await one(`select count(*)::int c from game.kasino_round where game_type in ('kerang', 'terjun') and status <> 'active'
      and (gold_after is null or net_delta <> payout_amount - bet_amount)`);
  ok(bad.c === 0, 'money trace meja baru lengkap');
  const tr = await one(`select count(*)::int c from game.kasino_round where game_type = 'terjun' and gold_after <> gold_before - bet_amount + payout_amount`);
  ok(tr.c === 0, 'terjun: gold_before - taruhan + bayaran = gold_after');
  const dsum = await one(`select (select net from game.kasino_daily where player_id = $1 and ks_day = game.ks_day()) d,
      (select sum(net_delta) from game.kasino_round where player_id = $1 and status <> 'active') r`, [A.id]);
  ok(num(dsum.d) === num(dsum.r), 'ringkasan harian = jumlah ronde (termasuk meja baru)');
  gm = await G.call('api_gmKasino', ['status']);
  ok(gm.stats.kerang && gm.stats.kerang.rounds > 0 && gm.stats.terjun && gm.stats.terjun.rounds === 3, 'GM: statistik meja baru');

  // ---------- Ops ----------
  const KAS = require('../deploy/selfhost/ops/kasino.js');
  ok(KAS.GAMES.includes('kerang') && KAS.GAMES.includes('terjun'), 'ops: saringan meja baru');
  const mj = await H.sql(KAS.Q.meja, [null]);
  ok(mj.some(x => x.meja === 'Kerang Bertuah') && mj.some(x => x.meja === 'Air Terjun'), 'ops: nama meja baru');

  console.log('0141 kasino kerang & terjun: semua lulus');
  process.exit(0);
})().catch((e) => { console.error('GAGAL:', e && e.message || e); process.exit(1); });
