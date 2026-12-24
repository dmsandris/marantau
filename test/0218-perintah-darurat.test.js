// 0218: Perintah Darurat Istana: dengar di Marie Regal, antar ke gubernur, lima tercepat, bonus 3x juara 1.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const mig = path.join(__dirname, '..', 'supabase', 'migrations', '0218-perintah-darurat.sql');
  await H.db.exec(fs.readFileSync(mig, 'utf8'));   // idempoten
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const iso = async menitLalu => (await one(`select to_char((now() - make_interval(mins => $1::int)) at time zone 'Asia/Jakarta', 'YYYY-MM-DD"T"HH24:MI:SS"+07:00"') t`, [menitLalu])).t;
  // jadwal relatif terhadap jam server: sepuluh slot, menit lalu (negatif = nanti)
  const jadwal = async (aktif) => {
    const w = [];
    for (let n = 1; n <= 10; n++) w.push(await iso(n === aktif ? 1 : n < aktif ? 600 + 10 * (aktif - n) : -600 - 10 * n));
    await cfg('PdJadwal', w.join(','));
  };
  await cfg('PdOn', '1'); await cfg('GmUsernames', 't_gm'); await cfg('FiturPenguji', '');
  await cfg('PdGosip', await iso(5));
  await jadwal(0);

  const buat = async (u, nama, tamatWW) => {
    const U = await H.user(u); await U.call('api_createCharacter', [nama, 'merchant']);
    if (tamatWW) await H.sql(`insert into game.player_quests(player_id, quest_id, step, done_at) values ($1, 'warwerwor', 12, now())`, [U.id]);
    return U;
  };
  const K = [];
  for (const i of [1, 2, 3, 4, 5, 6]) K.push(await buat('t_k' + i, 'Kapten ' + i, true));
  const [P] = K, B = await buat('t_baru', 'Kapten Baru', false), GM = await buat('t_gm', 'Kapten GM', true);
  const pergi = (U, kota) => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [U.id, kota]);
  const state = async U => (await U.call('api_getGameState')).perintah || null;
  const tolak = async (U, ...a) => { try { await U.call('api_perintah', a); return null; } catch (e) { return e.message; } };
  const keping = async U => Number((await one(`select keping from game.players where player_id = $1`, [U.id])).keping);
  const isi = (U, barang, n) => H.sql(`insert into game.inventory(player_id, item_id, qty, cost) values ($1, $2, $3, 0) on conflict (player_id, item_id) do update set qty = excluded.qty`, [U.id, barang, n]);
  const punya = async (U, barang) => Number((await one(`select coalesce((select qty from game.inventory where player_id = $1 and item_id = $2), 0) n`, [U.id, barang])).n);

  ok(await state(B) === null, 'belum tamat Warwerwor: tidak ikut');
  await pergi(P, 'marie_regal');
  let s = await state(P);
  ok(s && !s.pesanan && Array.isArray(s.daftar), 'sebelum jadwal: gosip saja, belum ada pesanan');
  ok(s.lanjut > Date.now(), 'di istana diberi tahu jam kembali');
  await pergi(P, 'sunda_empire');
  ok(!(await state(P)).lanjut, 'jam kembali hanya di istana');
  await pergi(P, 'marie_regal');

  // pesanan uji GM: tidak terlihat pemain, tidak dibayar
  await pergi(GM, 'marie_regal');
  let g = (await state(GM)).pesanan;
  ok(g && g.no === 0 && g.jumlah === 200, 'GM dapat pesanan uji');
  ok(!(await state(P)).pesanan, 'pesanan uji tidak terlihat pemain');
  await pergi(GM, g.tujuan); await isi(GM, g.barang, 200);
  let r = await GM.call('api_perintah', ['antar', '0']);
  ok(r.hasil.urutan === 0 && r.hasil.keping === 0 && await punya(GM, g.barang) === 0, 'uji: barang terpakai, tanpa hadiah');

  // pesanan 1: hanya yang mendengar di Marie Regal
  await jadwal(1);
  await pergi(P, 'sunda_empire');
  ok(!(await state(P)).pesanan, 'di luar istana belum tahu');
  await pergi(P, 'marie_regal');
  const p1 = (await state(P)).pesanan;
  ok(p1 && p1.no === 1 && p1.sisa === 5 && p1.jumlah >= 200 && p1.jumlah <= 400 && p1.jumlah % 50 === 0, 'pesanan 1');
  ok(['tuak', 'rum', 'besi', 'mesiu', 'arms'].includes(p1.barang) && ['sunda_empire', 'joungjava', 'bjorneo', 'skitraw', 'toogood', 'ikn'].includes(p1.tujuan), 'barang hari pertama, tujuan pulau utama');

  const antar = async (U, p, dengar = true) => {
    if (dengar) { await pergi(U, 'marie_regal'); await state(U); }
    await pergi(U, p.tujuan); await isi(U, p.barang, p.jumlah + 7);
    return U.call('api_perintah', ['antar', String(p.no)]);
  };
  await pergi(K[1], p1.tujuan); await isi(K[1], p1.barang, p1.jumlah);
  ok(/Marie Regal/.test(await tolak(K[1], 'antar', '1') || ''), 'belum mendengar: ditolak');
  await pergi(K[1], 'marie_regal'); await state(K[1]);
  ok(/pulau lain/.test(await tolak(K[1], 'antar', '1') || ''), 'harus di tujuan');
  await pergi(K[1], p1.tujuan); await isi(K[1], p1.barang, p1.jumlah - 1);
  ok(/belum cukup/.test(await tolak(K[1], 'antar', '1') || '') && await punya(K[1], p1.barang) === p1.jumlah - 1, 'muatan kurang tidak terpotong');

  await pergi(K[5], 'marie_regal'); await state(K[5]);   // mendengar, tapi terlambat
  const awal = await keping(P);
  const bayar = [1000, 800, 600, 400, 250];
  for (let i = 0; i < 5; i++) {
    r = await antar(K[i], p1);
    ok(r.hasil.urutan === i + 1 && r.hasil.keping === bayar[i] && await punya(K[i], p1.barang) === 7, 'urutan ' + (i + 1));
  }
  ok(await keping(P) - awal === 1000, 'dibayar langsung');
  await pergi(K[5], p1.tujuan); await isi(K[5], p1.barang, p1.jumlah);
  ok(/Terlambat/.test(await tolak(K[5], 'antar', '1') || '') && await punya(K[5], p1.barang) === p1.jumlah, 'keenam ditolak, barang utuh');
  s = await state(K[5]);
  ok(!s.pesanan && s.penuh === true, 'pesanan penuh tidak ditampilkan lagi');

  // pesanan 2 & 3: P juara satu lagi; bonus sekali pada yang ketiga
  for (const no of [2, 3, 4]) {
    await jadwal(no); await pergi(P, 'marie_regal');
    const p = (await state(P)).pesanan;
    ok(p && p.no === no, 'pesanan ' + no);
    ok(await tolak(P, 'antar', String(no - 1)) !== null, 'nomor lama ditolak');
    r = await antar(P, p, false);
    ok(r.hasil.urutan === 1 && r.hasil.bonus === (no === 3 ? 1500 : 0), 'bonus di pesanan ' + no + ': ' + r.hasil.bonus);
  }
  const barang = (await H.sql(`select barang from game.pd_pesanan where no between 1 and 4`)).map(x => x.barang);
  ok(new Set(barang).size === 4, 'barang tidak berulang dalam sehari');
  await pergi(P, 'marie_regal');
  const daftar = (await state(P)).daftar;
  ok(daftar[0].aku && daftar[0].a === 4 && daftar[0].j === 4, 'daftar jasa');

  // hari kedua memakai daftar barang kedua
  await jadwal(6); await pergi(P, 'marie_regal');
  ok(['beras', 'sugar', 'besi', 'mesiu', 'arms'].includes((await state(P)).pesanan.barang), 'barang hari kedua');

  // selesai: pesanan terakhir penuh -> gosip hilang
  await jadwal(10);
  await pergi(P, 'marie_regal');
  const akhir = (await state(P)).pesanan;
  for (let i = 0; i < 5; i++) await antar(K[i], akhir);
  ok(await state(P) === null && await state(K[5]) === null, 'quest selesai');
  ok(await tolak(K[5], 'antar', '10') !== null, 'sesudah selesai ditolak');
  ok(!(await one(`select 1 x from game.mp_chat where msg::text ilike '%perintah%'`)), 'tidak menulis ke chat');
  console.log('0218-perintah-darurat: OK');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
