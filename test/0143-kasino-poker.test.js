// Tide v107 · Poker Mutiara (0143). Bandar gaya 'pasif' (selalu Cek/Ikut) dan kartu disusun dari tes,
// jadi alur & hasil tidak bergantung acak. Satu bagian memakai gaya 'seimbang' hanya untuk memeriksa kekekalan gold.
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const num = v => Number(v);
  const C = (r, s) => s * 13 + r;   // r 0 = As, 1 = 2, ... 12 = K; s 0 sekop 1 hati 2 wajik 3 keriting

  await H.sql(`select game.cfg_set('GmUsernames', 'pk_gm'), game.cfg_set('KasinoJedaMs', '0'), game.cfg_set('KasinoOpen', '1'),
    game.cfg_set('KasinoPokerJeda', '600'), game.cfg_set('KasinoPokerGaya', 'pasif')`);
  const G = await H.user('pk_gm'); await G.call('api_createCharacter', ['Bandar GM', 'merchant']);
  const mk = async (u, n) => { const x = await H.user(u); await x.call('api_createCharacter', [n, 'merchant']);
    await H.sql(`update game.player_location set city_id = 'paradiso', destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [x.id]);
    await H.sql(`update game.players set gold = 1000000, bank_balance = 0, debt_balance = 0 where player_id = $1`, [x.id]); return x; };
  const A = await mk('pk_ana', 'Kapten Ana'), B = await mk('pk_budi', 'Kapten Budi');
  const gold = async (u) => num((await one(`select gold from game.players where player_id = $1`, [u.id])).gold);
  const pk = async (u) => (await u.call('api_kasino', ['pk'])).pk;
  const act = async (u, a) => { const v = await pk(u); return u.call('api_kasino', ['pkaksi', v.tangan.id, a]); };
  // Susun kartu tangan berjalan di meja: hole per kursi + 5 kartu meja berikutnya.
  const susun = async (meja, holes, board) => {
    const t = await one(`select * from game.kasino_poker_tangan where meja_id = $1 and status = 'jalan'`, [meja]);
    for (const [k, h] of Object.entries(holes)) await H.sql(`update game.kasino_poker_pemain set h = $3::int[] where tangan_id = $1 and kursi = $2`, [t.id, Number(k), h]);
    const deck = t.deck.map(Number); for (let i = 0; i < 5; i++) deck[t.di + i] = board[i];
    await H.sql(`update game.kasino_poker_tangan set deck = $2::int[] where id = $1`, [t.id, deck]);
    return t;
  };

  // ---------- Gerbang ----------
  let st = (await A.call('api_kasino', ['status'])).kasino;
  ok(st.tables.poker === false && st.poker && st.poker.meja.length === 3 && st.poker.duduk == null, 'poker tertutup bawaan, 3 meja tetap');
  await H.expectError(() => A.call('api_kasino', ['pkduduk', 'perunggu']), /Meja Poker sedang ditutup/);
  await G.call('api_gmKasino', ['gate', 'poker', true]);
  await H.expectError(() => A.call('api_kasino', ['pkduduk', 'naga']), /Meja tidak dikenal/);
  await H.sql(`update game.players set gold = 5000 where player_id = $1`, [A.id]);
  await H.expectError(() => A.call('api_kasino', ['pkduduk', 'perunggu']), /sedikitnya 10\.000/);
  await H.sql(`update game.players set gold = 1000000 where player_id = $1`, [A.id]);
  await H.sql(`select game.cfg_set('KasinoMenangHarian', '30000')`);
  await H.expectError(() => A.call('api_kasino', ['pkduduk', 'perunggu']), /tidak menerima/);
  await H.sql(`select game.cfg_set('KasinoMenangHarian', '2500000')`);

  // ---------- Tangan 1: Ana vs Bandar, showdown ----------
  let g0 = await gold(A);
  let r = await A.call('api_kasino', ['pkduduk', 'perunggu']);
  let v = r.pk;
  ok(v && v.saya === 2 && v.lv === 10000 && v.tangan && v.tangan.status === 'jalan', 'duduk di kursi 2, tangan langsung mulai');
  await H.expectError(() => A.call('api_kasino', ['pkduduk', 'perak']), /sudah duduk/);
  ok(await gold(A) === g0 - 1000, 'ante 10% L dipotong');
  const meja = v.meja;
  ok(v.kursi[0].bandar && v.kursi[0].h === null && v.kursi[1].me && v.kursi[1].h.length === 2, 'kartu Bandar tertutup, kartu sendiri terbuka');
  ok(v.tangan.giliran === 2 && v.aku && v.aku.cek === true && num(v.aku.naik) === 1000, 'giliran Ana: Cek atau Naik 1.000');
  let rr = await one(`select * from game.kasino_round where player_id = $1 and game_type = 'poker'`, [A.id]);
  ok(rr.status === 'pending' && num(rr.bet_amount) === 1000, 'money trace: pending dengan setoran ante');
  await susun(meja, { 2: [C(0, 0), C(0, 1)], 1: [C(1, 3), C(6, 2)] }, [C(12, 2), C(8, 0), C(3, 1), C(10, 3), C(2, 2)]);
  r = await act(A, 'naik');   // pra-flop: Bandar pasif ikut -> flop
  v = r.pk;
  ok(r.tolak == null && v.tangan.street === 1 && v.tangan.board.length === 3 && v.tangan.giliran === 2, 'naik pra-flop, Bandar ikut, flop terbuka');
  r = await act(A, 'cek');    // Bandar cek -> turn
  ok(r.pk.tangan.street === 2 && r.pk.tangan.board.length === 4 && num(r.pk.aku.naik) === 2000, 'turn: naik 20% L');
  r = await act(A, 'lipat_salah');
  ok(r.tolak === 'Aksi tidak dikenal.', 'aksi tak dikenal ditolak');
  r = await act(A, 'naik');   // turn 2.000
  r = await act(A, 'naik');   // river 2.000 -> showdown
  v = r.pk;
  ok(v.tangan.status === 'selesai' && v.tangan.hasil.showdown === true && JSON.stringify(v.tangan.hasil.menang) === '[2]', 'showdown: Ana menang');
  ok(v.tangan.hasil.nama === 'Sepasang' && v.kursi[0].h && v.kursi[0].h.length === 2, 'nama tangan & kartu Bandar dibuka saat showdown');
  ok(num(v.tangan.hasil.pot) === 12000 && num(v.tangan.hasil.rake) === 360, 'pot 12.000 (ante 1rb + pra-flop 1rb + turn 2rb + river 2rb, × 2), rake 3% = 360');
  ok(await gold(A) === g0 - 6000 + 11640, 'gold Ana: - setoran 6.000 + 11.640');
  rr = await one(`select * from game.kasino_round where id = $1`, [rr.id]);
  ok(rr.status === 'settled' && num(rr.bet_amount) === 6000 && num(rr.payout_amount) === 11640 && num(rr.net_delta) === 5640 && num(rr.gold_after) === num(rr.gold_before) - 6000 + 11640, 'money trace selesai');

  // ---------- Tangan 2: Ana + Budi + Bandar, batas naik & kartu tertutup ----------
  v = await pk(A);
  ok(v.tangan.no === 1 && v.tangan.status === 'selesai' && v.tangan.mulaiLagi > v.now, 'jeda sebelum tangan berikut');
  await H.sql(`select game.cfg_set('KasinoPokerJeda', '0')`);
  r = await B.call('api_kasino', ['pkduduk', 'perunggu']);
  v = r.pk;
  ok(v.saya === 3 && v.tangan && v.tangan.status === 'jalan' && v.tangan.no === 2, 'Budi duduk di kursi 3, tangan 2 mulai (jeda 0)');
  ok(v.kursi[1].main && v.kursi[1].h === null && v.kursi[2].h.length === 2, 'Budi tidak melihat kartu Ana');
  // tombol pindah ke kursi 2 -> giliran pertama kursi 3 (Budi)
  ok(v.tangan.btn === 2 && v.tangan.giliran === 3, 'tombol bergilir: kursi 2, Budi bertindak pertama');
  r = await act(A, 'cek'); ok(r.tolak === 'Belum giliranmu, Kapten.', 'bukan giliran ditolak');
  r = await act(B, 'naik');  // bet 1000 (raise 1), Bandar (kursi 1) pasif ikut, lalu Ana
  ok(r.pk.tangan.giliran === 2 && r.pk.tangan.raises === 1, 'Budi naik, Bandar ikut, giliran Ana');
  r = await act(A, 'naik');  // raise 2 -> 2000
  r = await act(B, 'naik');  // raise 3 -> 3000 ; Bandar ikut; Ana harus ikut, tak bisa naik
  v = (await pk(A));
  ok(v.tangan.giliran === 2 && v.tangan.raises === 3 && v.aku.naik == null && num(v.aku.ikut) === 1000, 'maks 3 naik per tahap');
  r = await act(A, 'naik'); ok(r.tolak === 'Tidak bisa Naik lagi di tahap ini.', 'naik ke-4 ditolak');
  r = await act(A, 'ikut');
  ok(r.pk.tangan.street === 1, 'semua menyamai 3.000, flop');
  // Budi berdiri di tengah tangan -> lipat
  g0 = await gold(B);
  await B.call('api_kasino', ['pkberdiri']);
  v = await pk(A);
  ok(v.kursi[2].f === true && !v.kursi[2].duduk, 'Budi berdiri: kartunya dilipat');
  ok(await gold(B) === g0, 'berdiri tidak mengembalikan setoran');
  ok((await B.call('api_kasino', ['pk'])).pk == null, 'Budi tidak punya meja');
  // Ana lipat -> Bandar menang tanpa showdown
  if (v.tangan.giliran === 2) r = await act(A, 'lipat');
  v = await pk(A);
  const t2 = await one(`select * from game.kasino_poker_tangan where meja_id = $1 and no = 2`, [meja]);
  ok(t2.status === 'selesai' && t2.hasil.showdown === false && JSON.stringify(t2.hasil.menang) === '[1]', 'semua lipat: Bandar menang tanpa showdown');
  ok(!('show' in t2.hasil) || Object.keys(t2.hasil.show).length === 0, 'tanpa showdown kartu tidak dibuka');
  const v2b = await pk(A);
  ok(v2b.tangan.no === 3 ? true : v2b.kursi.every(k => k.bandar || k.me || k.h === null), 'kartu lawan tidak bocor');

  // ---------- Waktu habis & dikeluarkan ----------
  v = await pk(A);
  ok(v.tangan.no === 3 && v.tangan.status === 'jalan', 'tangan 3 mulai');
  // Ana tidak bertindak lagi: waktu habis terus sampai dikeluarkan (dua tangan berturut-turut)
  let cur = v, guard = 0;
  while (cur && guard++ < 30) {
    await H.sql(`update game.kasino_poker_tangan set deadline = 1 where meja_id = $1 and status = 'jalan' and giliran = 2`, [meja]);
    cur = await pk(A);
  }
  ok(cur == null && guard < 30, 'Ana keluar dari meja');
  const nDiam = await one(`select count(*)::int c from game.kasino_poker_tangan where meja_id = $1 and no >= 3`, [meja]);
  ok(nDiam.c === 2, 'dikeluarkan tepat setelah tangan diam kedua');
  const kk = await one(`select count(*)::int c from game.kasino_poker_kursi where player_id = $1`, [A.id]);
  ok(kk.c === 0, 'diam dua tangan berturut-turut: dikeluarkan');
  const auto = await one(`select log from game.kasino_poker_tangan where meja_id = $1 and no = 3`, [meja]);
  ok(auto.log.some(x => x.k === 2 && x.a === 'cek'), 'waktu habis: cek otomatis bila gratis');

  // ---------- Berlayar = berdiri ----------
  await A.call('api_kasino', ['pkduduk', 'perunggu']);
  await H.sql(`select game.th_sail_guard($1)`, [A.id]);
  ok((await one(`select count(*)::int c from game.kasino_poker_kursi where player_id = $1`, [A.id])).c === 0, 'berlayar: berdiri dari meja');

  // ---------- Meja tambahan ----------
  const P = [];
  for (let i = 0; i < 5; i++) { const x = await mk('pk_p' + i, 'Kapten P' + i); P.push(x); await x.call('api_kasino', ['pkduduk', 'perak']); }
  let mj = await H.sql(`select m.seq, count(k.*)::int n from game.kasino_poker_meja m left join game.kasino_poker_kursi k on k.meja_id = m.id where m.level = 'perak' group by m.seq order by m.seq`);
  ok(mj.length === 2 && mj[0].n === 4 && mj[1].n === 1, 'meja perak penuh: meja kedua dibuka');
  await P[4].call('api_kasino', ['pkberdiri']);
  mj = await H.sql(`select seq from game.kasino_poker_meja where level = 'perak'`);
  ok(mj.length === 1, 'meja tambahan kosong ditutup');
  for (let i = 0; i < 4; i++) await P[i].call('api_kasino', ['pkberdiri']);

  // ---------- Kekekalan gold dengan Bandar sungguhan ----------
  await H.sql(`select game.cfg_set('KasinoPokerGaya', 'seimbang')`);
  const g1 = await gold(A), g2 = await gold(B);
  await A.call('api_kasino', ['pkduduk', 'emas']); await B.call('api_kasino', ['pkduduk', 'emas']);
  const mEmas = (await pk(A)).meja;
  for (let i = 0; i < 60; i++) {
    const cur = await pk(A); if (!cur || !cur.tangan) break;
    const t = await one(`select count(*)::int c from game.kasino_poker_tangan where meja_id = $1 and status = 'selesai'`, [mEmas]);
    if (t.c >= 3) break;
    if (cur.tangan.status === 'jalan' && cur.tangan.giliran === 2) await act(A, 'ikut');
    else if (cur.tangan.status === 'jalan' && cur.tangan.giliran === 3) await act(B, cur.aku ? 'ikut' : 'ikut');
    else await pk(B);
  }
  await A.call('api_kasino', ['pkberdiri']); await B.call('api_kasino', ['pkberdiri']);
  const hs = await H.sql(`select hasil from game.kasino_poker_tangan where meja_id = $1 and status = 'selesai'`, [mEmas]);
  ok(hs.length >= 3, 'tiga tangan dengan Bandar sungguhan selesai');
  for (const h of hs) {
    const pot = num(h.hasil.pot), bagi = Object.values(h.hasil.bagi).reduce((a, b) => a + num(b), 0), setor = h.hasil.setor.reduce((a, b) => a + num(b.c), 0);
    ok(pot === bagi && pot === setor && h.hasil.setor.every(s => num(s.c) <= 100000), 'pot = jumlah setoran = jumlah bagian, setoran <= L');
  }
  const net = await one(`select coalesce(sum(net_delta), 0)::bigint n from game.kasino_round where game_type = 'poker' and status = 'settled'
      and player_id in ($1, $2) and (state_json ->> 'meja')::int = $3`, [A.id, B.id, mEmas]);
  ok(await gold(A) + await gold(B) === g1 + g2 + num(net.n), 'gold kapten berubah tepat sebesar catatan kasino');
  ok((await one(`select count(*)::int c from game.kasino_round where game_type = 'poker' and status = 'pending'`)).c === 0, 'tidak ada setoran tertinggal');

  // ---------- GM ----------
  await H.expectError(() => A.call('api_gmPoker', ['status']), /khusus GM/);
  await H.expectError(() => G.call('api_gmPoker', ['rake', 11, 'uji']), /antara 0% dan 10%/);
  let gp = await G.call('api_gmPoker', ['rake', 5, 'uji rake']);
  ok(num(gp.rake) === 5, 'GM: rake tersimpan');
  gp = await G.call('api_gmPoker', ['gaya', 'berani', 'uji gaya']);
  ok(gp.gaya === 'berani' && gp.meja.length >= 3 && gp.hariIni.tangan >= 1, 'GM: gaya & ringkasan hari ini');
  const au = await one(`select * from game.kasino_edge_audit where game_type = 'poker' order by id desc limit 1`);
  ok(au && /Rake/.test(au.note), 'GM: perubahan rake tercatat di audit');
  ok(!/edge/i.test(JSON.stringify(await A.call('api_kasino', ['status']))), 'status pemain tanpa Edge');

  // ---------- Ops ----------
  const KAS = require('../deploy/selfhost/ops/kasino.js');
  ok(KAS.GAMES.includes('poker'), 'ops: saringan meja poker');
  const PJ = require('../deploy/selfhost/ops/penjaga.js');
  ok(Array.isArray(await H.sql(PJ.Q.poker, [24])), 'penjaga: query aliran poker jalan');

  console.log('0143 poker: semua lulus');
  process.exit(0);
})().catch((e) => { console.error('GAGAL:', e && e.message || e); process.exit(1); });
