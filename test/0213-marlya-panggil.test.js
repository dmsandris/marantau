// 0213: mini quest "Panggilan Ratu Marlya": peserta, 9 kabar berurutan, bekal istana, keping, penutupan.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const mig = path.join(__dirname, '..', 'supabase', 'migrations', '0213-marlya-panggil.sql');
  await H.db.exec(fs.readFileSync(mig, 'utf8'));   // idempoten
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  await cfg('MrOn', '1');
  await cfg('GmUsernames', 't_gm');
  await cfg('FiturPenguji', '');
  await cfg('MrMulai', '2000-01-01T00:00:00+07:00');
  await cfg('MrSelesai', '2999-01-01T00:00:00+07:00');

  const buat = async (u, nama, tamatWW) => {
    const U = await H.user(u); await U.call('api_createCharacter', [nama, 'merchant']);
    if (tamatWW) await H.sql(`insert into game.player_quests(player_id, quest_id, step, done_at) values ($1, 'warwerwor', 12, now())`, [U.id]);
    return U;
  };
  const P = await buat('t_p', 'Kapten P', true), Q = await buat('t_q', 'Kapten Q', true), B = await buat('t_baru', 'Kapten Baru', false), GM = await buat('t_gm', 'Kapten GM', true);
  const pergi = (U, kota) => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null where player_id = $1`, [U.id, kota]);
  const state = async U => (await U.call('api_getGameState')).marlya || null;
  const api = (U, ...args) => U.call('api_marlya', args);
  const tolak = async (U, ...args) => { try { await api(U, ...args); return null; } catch (e) { return e.message; } };
  const keping = async U => Number((await one(`select keping from game.players where player_id = $1`, [U.id])).keping);
  const orang = await H.sql(`select * from game.mr_orang()`);
  ok(orang.length === 9 && new Set(orang.map(o => o.kota)).size === 9 && new Set(orang.map(o => o.nama)).size === 9, 'sembilan nama di sembilan pulau');

  // peserta & jadwal
  ok(await state(B) === null, 'belum tamat Quest 3: tidak ada quest');
  ok(/mengenal Ratu Marlya/.test(await tolak(B, 'jawab') || ''), 'belum tamat Quest 3: ditolak');
  await cfg('MrMulai', '2998-01-01T00:00:00+07:00');
  ok(await state(P) === null && /tidak sedang berlaku/.test(await tolak(P, 'jawab') || ''), 'sebelum mulai tertutup');
  ok((await state(GM)).gosip === true, 'GM bisa menguji sebelum mulai');
  await cfg('MrMulai', '2000-01-01T00:00:00+07:00');
  let s = await state(P);
  ok(s && s.gosip === true && s.step === 0 && !s.sini && !s.target, 'gosip untuk yang belum menjawab');

  await pergi(P, 'sunda_empire');
  ok(/istana Marie Regal/.test(await tolak(P, 'jawab') || ''), 'menjawab hanya di Marie Regal');
  await pergi(P, 'marie_regal');
  let r = await api(P, 'jawab');
  ok(r.dapat.keping === 250 && await keping(P) === 250, 'jawab = 250 keping');
  ok(r.marlya.gosip === false && r.marlya.step === 1 && r.marlya.st === 'cari' && r.marlya.target, 'gosip hilang, dapat nama pertama');
  ok(!('kota' in r.marlya) && !r.marlya.sini, 'lokasi tidak dibocorkan');
  r = await api(P, 'jawab');
  ok(r.dapat.keping === 0 && await keping(P) === 250, 'jawab ulang tidak membayar lagi');

  // sembilan kabar
  const urut = (await one(`select data -> 'urutan' u from game.player_quests where player_id = $1 and quest_id = 'marlya'`, [P.id])).u;
  const byId = Object.fromEntries(orang.map(o => [o.id, o]));
  ok(urut.length === 9 && urut.slice(0, 6).every(i => byId[i].kel === 1) && urut.slice(6).every(i => byId[i].kel === 2), 'Mare dulu, pulau tersembunyi terakhir');
  for (let i = 0; i < 9; i++) {
    const t = byId[urut[i]];
    ok((await state(P)).target === t.nama, 'target ke-' + (i + 1));
    await pergi(P, byId[urut[(i + 1) % 9]].kota);
    ok(/tidak ada di sini/.test(await tolak(P, 'sampaikan') || ''), 'pulau salah ditolak');
    ok((await state(P)).sini.target === false, 'pulau lain: nama tampil, bukan sasaran');
    await pergi(P, t.kota);
    s = await state(P);
    ok(s.sini.nama === t.nama && s.sini.peran === t.peran && s.sini.target === true, 'pulau sasaran: nama & panel');
    const k0 = await keping(P);
    r = await api(P, 'sampaikan');
    ok(r.orang.nama === t.nama && r.orang.jawab && await keping(P) === k0 + 200, 'kabar ke-' + (i + 1) + ' = 200 keping');
    ok(await tolak(P, 'sampaikan') !== null && await keping(P) === k0 + 200, 'tidak bisa dua kali');
    ok(await tolak(P, 'lapor') !== null, 'lapor hanya di istana');
    await pergi(P, 'marie_regal');
    r = await api(P, 'lapor');
  }
  ok(r.marlya.step === 2 && r.marlya.kabar === 9 && r.marlya.bekal.length === 6, 'masuk tahap bekal');
  ok(r.marlya.bekal[0].item === 'oli_hitam' && r.marlya.bekal[0].butuh === 50 && r.marlya.bekal.slice(1).every(b => b.butuh === 75 && !b.wajib), 'oli 50, istimewa 75');

  // bekal
  const beri = (U, item, n) => H.sql(`select game.adjust_inventory($1, $2, $3)`, [U.id, item, n]);
  const punya = async (U, item) => Number((await one(`select coalesce(game.item_qty($1, $2), 0) n`, [U.id, item])).n);
  ok(/tidak membawa/.test(await tolak(P, 'setor', 'oli_hitam') || ''), 'palka kosong');
  ok(/tidak meminta/.test(await tolak(P, 'setor', 'beras') || ''), 'barang lain ditolak');
  let k = await keping(P);
  await beri(P, 'oli_hitam', 30);
  r = await api(P, 'setor', 'oli_hitam');
  ok(r.setor.qty === 30 && !r.setor.penuh && await keping(P) === k && r.marlya.step === 2, 'boleh dicicil');
  await beri(P, 'oli_hitam', 30);
  r = await api(P, 'setor', 'oli_hitam');
  ok(r.setor.qty === 20 && await punya(P, 'oli_hitam') === 10, 'hanya mengambil yang dibutuhkan');
  ok(r.marlya.step === 3 && await keping(P) === k + 350, 'wajib = 350 keping, tuntas');
  ok((await H.sql(`select 1 from game.mp_chat where channel = 'g' and msg ->> 'n' = 'Ratu Marlya'`)).length === 1, 'diumumkan di chat Dunia');
  await beri(P, 'emas', 80);
  k = await keping(P);
  r = await api(P, 'setor', 'emas');
  ok(r.setor.qty === 75 && await punya(P, 'emas') === 5 && await keping(P) === k + 350, 'istimewa penuh = 350 keping');
  ok(r.marlya.poin === 10 + 9 * 15 + 60 + 20, 'poin ' + r.marlya.poin);
  ok(await tolak(P, 'setor', 'emas') !== null, 'sudah penuh');
  ok(await keping(P) === 250 + 9 * 200 + 350 + 350, 'total keping');

  // papan: GM tidak ikut
  await pergi(Q, 'marie_regal'); await api(Q, 'jawab');
  await pergi(GM, 'marie_regal'); await api(GM, 'jawab');
  s = await state(Q);
  ok(s.papan.length === 2 && s.papan[0].n === 'Kapten P' && s.papan[1].aku === true, 'papan tanpa GM');

  // tutup: hadiah tiga teratas sekali saja, quest & gosip hilang
  const kp = await keping(P), kq = await keping(Q), kg = await keping(GM);
  await cfg('MrSelesai', '2000-01-02T00:00:00+07:00');
  ok(await state(P) === null && await state(Q) === null, 'sesudah berakhir quest hilang');
  await state(P); await state(GM);
  ok(await keping(P) === kp + 1500 && await keping(Q) === kq + 1000 && await keping(GM) === kg, 'hadiah tiga teratas sekali');
  ok(/tidak sedang berlaku/.test(await tolak(P, 'setor', 'keris') || ''), 'aksi ditutup');
  console.log('0213-marlya-panggil: OK'); process.exit(0);
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
