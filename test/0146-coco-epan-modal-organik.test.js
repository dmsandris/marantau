// 0146: Coco Epan hanya meminjam modal ORGANIK. Emas dari pemain lain (kirim gold, taruhan duel,
// kelebihan harga Bursa) tidak bisa dipinjamkan/digandakan. Aturan permanen; titipan dibatasi kekayaan.
const fs = require('fs'), path = require('path');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const dayLenMin = Number((await one(`select game.cfg_num('GameDayLengthRealMinutes', 60) v`)).v);
  const mk = async (name) => {
    const u = await H.user(name); await u.call('api_createCharacter', ['Kapten ' + name, 'merchant']);
    await H.sql('select game.mp_touch($1)', [u.id]);
    return u;
  };
  const sql = (u, q, p) => H.sql(q, [u.id].concat(p || []));
  const gold = async u => Number((await one('select gold from game.players where player_id = $1', [u.id])).gold);
  const taint = async u => Number((await one('select coalesce((select baseline + live from game.cb_taint where player_id = $1), 0) t', [u.id])).t);
  const loanable = async u => Number((await one('select game.cb_loanable($1) v', [u.id])).v);
  const pub = async u => (await u.call('api_mpPulse', [{}])).mePub;
  // kapten siap di Babak 1 (Quest 5 selesai > 2 hari game, di Joungjava, sudah bicara)
  const ready = async (name) => {
    const u = await mk(name);
    await sql(u, `insert into game.player_quests(player_id, quest_id, step, done_at) values
      ($1, 'gala', 6, now()), ($1, 'toogood', 10, now()), ($1, 'warwerwor', 12, now()), ($1, 'barsati', 16, now()), ($1, 'kompas', 8, now())`);
    await sql(u, `update game.player_quests set done_at = now() - (2.1 * $2 || ' minutes')::interval where player_id = $1 and quest_id = 'kompas'`, [dayLenMin]);
    await sql(u, `update game.player_location set city_id = 'joungjava', destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`);
    await sql(u, 'update game.players set gold = 0, bank_balance = 0 where player_id = $1');
    await u.call('api_cocoepan', ['talk']);
    return u;
  };

  // --- 1. Alt menerima 3 juta dari pemain lain lalu menabung: tidak bisa dipinjamkan ---------
  const whale = await mk('paus'), alt = await ready('alt1');
  await sql(whale, 'update game.players set gold = 9000000 where player_id = $1');
  const altPub = await pub(alt);
  for (let i = 0; i < 3; i++) await whale.call('api_mpGift', [altPub, 1000000]);
  assert((await taint(alt)) === 3000000, 'kiriman gold tercatat 3 jt: ' + (await taint(alt)));
  assert((await taint(whale)) === 0, 'pengirim tidak mendapat titipan');
  await sql(alt, 'update game.players set bank_balance = gold, gold = 0 where player_id = $1');   // setor semua ke bank
  assert((await loanable(alt)) === 0, 'seluruh saldo adalah titipan');
  let s = (await alt.call('api_cocoepan', ['status'])).cocoepan;
  assert(s.bankOk === false && s.loanOrganik === 0 && s.bankBalance === 3000000, 'status: ' + JSON.stringify(s));
  await H.expectError(() => alt.call('api_cocoepan', ['loan', '1000000']), /lebih berat dari sakumu/);
  assert((await one('select bank_balance b from game.players where player_id = $1', [alt.id])).b == 3000000, 'bank tidak berubah');

  // --- 2. Modal organik tetap bisa: 2 jt hasil sendiri -> maks 2 jt, dua kali lipat tetap ------
  await sql(alt, 'update game.players set bank_balance = bank_balance + 2000000 where player_id = $1');
  assert((await loanable(alt)) === 2000000, 'organik 2 jt: ' + (await loanable(alt)));
  await H.expectError(() => alt.call('api_cocoepan', ['loan', '3000000']), /Paling banyak 2[.,]000[.,]000/);
  const r = await alt.call('api_cocoepan', ['loan', '2000000']);
  assert(r.cocoepan.step === 2 && r.cocoepan.loan === 2000000 && r.cocoepan.repay === 4000000, 'pinjaman organik jalan: ' + JSON.stringify(r.cocoepan));

  // --- 3. Titipan dibatasi kekayaan sekarang: emas yang sudah habis tidak memblokir selamanya ----
  const c = await ready('alt2'), cPub = await pub(c);
  await whale.call('api_mpGift', [cPub, 1000000]);
  await sql(c, 'update game.players set gold = 0, bank_balance = 3000000 where player_id = $1');
  assert((await taint(c)) === 1000000 && (await loanable(c)) === 3000000, 'titipan 1 jt (batas toleransi) diabaikan: ' + (await loanable(c)));
  await whale.call('api_mpGift', [cPub, 500000]);
  await sql(c, 'update game.players set gold = 0, bank_balance = 2500000 where player_id = $1');   // 1,5 jt titipan terpakai, sisa hasil sendiri
  assert((await taint(c)) === 1500000 && (await loanable(c)) === 1000000, 'di atas toleransi seluruh titipan dihitung: ' + (await loanable(c)));
  await sql(c, 'update game.players set gold = 0, bank_balance = 600000 where player_id = $1');     // kekayaan < titipan
  assert((await loanable(c)) === 0, 'kekayaan di bawah titipan -> 0');

  // --- 4. Pemain bersih tidak terpengaruh: batas lama (saldo bank & maks 5 jt) -----------------
  const d = await ready('bersih');
  await sql(d, 'update game.players set gold = 0, bank_balance = 7000000 where player_id = $1');
  assert((await loanable(d)) === 7000000, 'tanpa titipan = saldo bank');
  await H.expectError(() => d.call('api_cocoepan', ['loan', '6000000']), /Paling banyak 5[.,]000[.,]000/);
  await H.expectError(() => d.call('api_cocoepan', ['loan', '500000']), /minimal 1.000.000/);

  // --- 5. Bursa: hanya kelebihan di atas harga wajar yang jadi titipan -------------------------
  const sell = await mk('penjual'), buy = await mk('pembeli');
  for (const u of [sell, buy]) await sql(u, `update game.player_location set city_id = 'sunda_empire', destination_city_id = null, depart_at = null, arrive_at = null where player_id = $1`);
  await sql(buy, 'update game.players set gold = 5000000 where player_id = $1');
  await sql(sell, `select game.adjust_inventory($1, 'sugar', 4)`);
  const base = Number((await one(`select base b from game.commodities where id = 'sugar'`)).b);
  const wajar = Math.max(1, Math.floor(base));
  await sell.call('api_mpPostOrder', ['sugar', 1, wajar]);
  await sell.call('api_mpPostOrder', ['sugar', 1, 900000]);
  const ords = (await buy.call('api_mpOrders', [])).orders;
  const oWajar = ords.find(o => o.price === wajar), oMahal = ords.find(o => o.price === 900000);
  await buy.call('api_mpBuyOrder', [oWajar.orderId, 1]);
  assert((await taint(sell)) === 0, 'harga wajar tidak jadi titipan: ' + (await taint(sell)));
  await buy.call('api_mpBuyOrder', [oMahal.orderId, 1]);
  const exp = 900000 - Math.round(base * 1.3);
  assert((await taint(sell)) === exp, `kelebihan harga ${exp} jadi titipan: ` + (await taint(sell)));

  // --- 6. Taruhan duel: pemenang menerima bersih sebesar taruhan -------------------------------
  const wa = await mk('dua'), wb = await mk('dub');
  const duel = async (id, kind, stake, winner, st) => {
    await H.sql(`insert into game.mp_duels(id, kind, stake, status, city, created, a_id, b_id, fa, fb, st)
      values ($1, $2, $3, 'active', 'sunda_empire', 1, $4, $5, '{}'::jsonb, '{}'::jsonb, $6::jsonb)`, [id, kind, stake, wa.id, wb.id, st ? JSON.stringify(st) : null]);
    await H.sql(`update game.mp_duels set winner = $2, stake_done = true where id = $1`, [id, winner]);
  };
  await duel('dd1', 'dice', 100000, 'a');
  assert((await taint(wa)) === 100000 && (await taint(wb)) === 0, 'pemenang a dapat titipan = taruhan');
  await duel('dd2', 'dice', 100000, 'draw');
  assert((await taint(wa)) === 100000 && (await taint(wb)) === 0, 'seri tidak menambah');
  await duel('dd3', 'lambung', 250000, null, { stakeWin: 'b' });
  assert((await taint(wb)) === 250000, 'lambung: stakeWin b');
  await duel('dd4', 'dice', 0, 'a');
  assert((await taint(wa)) === 100000, 'tanpa taruhan tidak menambah');
  await H.sql(`update game.mp_duels set stake_done = true, winner = 'b' where id = 'dd1'`);
  assert((await taint(wb)) === 250000, 'update ulang stake_done tidak dihitung dua kali');

  // --- 7. Isi awal dari log (sekali) & aman diulang ---------------------------------------------
  const lg = await mk('lama');
  await sql(lg, `insert into game.player_log(player_id, game_day, message) values
    ($1, 1, 'Paus mengirimimu 700000 gold.'), ($1, 1, 'Menang Duel Dadu melawan X (+50000 gold).'), ($1, 1, 'Mengirim 900 gold ke Y.')`);
  const file = path.join(__dirname, '..', 'supabase', 'migrations', '0146-coco-epan-modal-organik.sql');
  // simulasi migrasi pertama di data lama: log hanya milik 'lama' (log kiriman live di atas bukan riwayat pra-0146)
  await H.sql('delete from game.player_log where player_id <> $1', [lg.id]);
  await H.sql(`update game.config set value = '0' where key = 'CocoEpanTaintBackfill'`);
  await H.db.exec(fs.readFileSync(file, 'utf8'));
  assert((await one('select baseline b from game.cb_taint where player_id = $1', [lg.id])).b == 750000, 'baseline dari log 750 rb');
  await H.db.exec(fs.readFileSync(file, 'utf8'));
  assert((await one('select baseline b from game.cb_taint where player_id = $1', [lg.id])).b == 750000, 'ulang migrasi tidak menggandakan');
  assert((await taint(wb)) === 250000 && (await taint(alt)) === 3000000, 'titipan live tetap utuh setelah ulang');

  console.log('COCO EPAN MODAL ORGANIK TESTS PASSED');
})().catch(e => { console.error(e); process.exit(1); });
