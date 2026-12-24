// 0217: Buru Mata-mata JD: peserta, Paman Ocid, petunjuk bertahap, geledah, kejar, urutan, hadiah akhir.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const mig = path.join(__dirname, '..', 'supabase', 'migrations', '0217-buru-matamata.sql');
  await H.db.exec(fs.readFileSync(mig, 'utf8'));   // idempoten
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const jam = (await one(`select value v from game.config where key = 'MmGelombang'`)).v.split(',').map(w => w.slice(11, 16));
  ok(jam.join(' ') === '09:00 11:00 13:00 15:00 18:00 20:00 22:00', 'tujuh gelombang hari ini');
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  // jadwal relatif terhadap jam server: menit lalu (negatif = nanti) untuk tiap gelombang
  const jadwal = async (...menitLalu) => {
    const w = [];
    for (const m of menitLalu) w.push((await one(`select to_char((now() - make_interval(mins => $1::int)) at time zone 'Asia/Jakarta', 'YYYY-MM-DD"T"HH24:MI:SS"+07:00"') t`, [m])).t);
    await cfg('MmGelombang', w.join(','));
  };
  await cfg('MmOn', '1');
  await cfg('GmUsernames', 't_gm');
  await cfg('FiturPenguji', '');
  await jadwal(-600, -700, -800, -900);

  const buat = async (u, nama, tamatWW) => {
    const U = await H.user(u); await U.call('api_createCharacter', [nama, 'merchant']);
    if (tamatWW) await H.sql(`insert into game.player_quests(player_id, quest_id, step, done_at) values ($1, 'warwerwor', 12, now())`, [U.id]);
    return U;
  };
  const P = await buat('t_p', 'Kapten P', true), Q = await buat('t_q', 'Kapten Q', true), R = await buat('t_r', 'Kapten R', true),
    S = await buat('t_s', 'Kapten S', true), B = await buat('t_baru', 'Kapten Baru', false), GM = await buat('t_gm', 'Kapten GM', true);
  const pergi = (U, kota) => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [U.id, kota]);
  const state = async U => (await U.call('api_getGameState')).matamata || null;
  const api = (U, ...args) => U.call('api_mata', args);
  const tolak = async (U, ...args) => { try { await api(U, ...args); return null; } catch (e) { return e.message; } };
  const keping = async U => Number((await one(`select keping from game.players where player_id = $1`, [U.id])).keping);
  const gel = no => one(`select * from game.mm_gelombang where no = $1`, [no]);
  const bukaKunci = U => H.sql(`update game.player_quests set data = data - 'kunci' - 'kunci_no' where player_id = $1 and quest_id = 'matamata'`, [U.id]);
  const salahTempat = t => (t === 'library' ? 'cargo' : 'library');

  // daftar pulau: semua ada di peta, tanpa Zentul
  const pulau = await H.sql(`select t.kota, c.city_id from game.mm_pulau() t left join game.cities c on c.city_id = t.kota`);
  ok(pulau.every(x => x.city_id) && !pulau.some(x => x.kota === 'zentul') && pulau.length === 15, 'lima belas pulau, tanpa Zentul');

  // peserta & Paman Ocid
  ok(await state(B) === null && await tolak(B, 'temui') !== null, 'belum tamat Warwerwor: tidak ikut');
  let s = await state(P);
  ok(s && s.kenal === false && !s.petunjuk && !s.papan, 'gosip untuk peserta, belum ada petunjuk');
  await pergi(P, 'sunda_empire');
  ok(/Gedung Kubah/.test(await tolak(P, 'temui') || ''), 'Paman Ocid hanya di Gedung Kubah');
  for (const U of [P, Q, R, S]) { await pergi(U, 'empeer_depeer'); await api(U, 'temui'); }
  s = await state(P);
  ok(s.kenal === true && !s.petunjuk && Array.isArray(s.papan) && s.berikut > Date.now(), 'sudah kenal, menunggu jejak');
  ok(!(await gel(0)), 'pemain biasa tidak membuat gelombang uji');
  ok(/Belum ada jejak/.test(await tolak(P, 'geledah', 'library') || ''), 'belum ada gelombang');

  // jam kembali = gelombang berikutnya
  await jadwal(-60, -700, -800, -900);
  s = await state(P);
  ok(s.lanjut > Date.now() + 50 * 60000 && s.lanjut < Date.now() + 70 * 60000, 'Paman Ocid tahu jam berikutnya');
  await jadwal(-600, -700, -800, -900);

  // gelombang uji GM: tidak dihitung
  await pergi(GM, 'empeer_depeer');
  await api(GM, 'temui');
  let g = await gel(0);
  ok(g && (await state(GM)).no === 0, 'GM dapat gelombang uji');
  ok(!(await state(P)).petunjuk, 'gelombang uji tidak terlihat pemain');

  // gelombang 1: petunjuk bertambah tiap 10 menit
  await jadwal(1, -700, -800, -900);
  s = await state(P);
  g = await gel(1);
  ok(g && g.kota !== 'zentul', 'gelombang 1 diundi');
  ok(s.no === 1 && s.petunjuk.length === 1 && !('kota' in s) && !('tempat' in s), 'satu petunjuk, lokasi tidak dikirim');
  for (const [menit, n] of [[11, 2], [21, 3], [31, 4], [44, 4]]) {
    await jadwal(menit, -700, -800, -900);
    ok((await state(P)).petunjuk.length === n, 'petunjuk di menit ' + menit);
  }
  await jadwal(5, -700, -800, -900);
  ok((await gel(1)).kota === g.kota && (await gel(1)).tempat === g.tempat, 'lokasi tetap selama gelombang');

  // salah geledah: kunci
  await pergi(P, g.kota);
  let r = await api(P, 'geledah', salahTempat(g.tempat));
  ok(r.hasil === 'kosong' && r.matamata.kunci === true, 'salah geledah mengunci');
  ok(r.matamata.kunciSisa > 14 * 60 && r.matamata.kunciSisa <= 15 * 60, 'jeda 15 menit dengan hitung mundur');
  // kunci lama 30 menit (tanpa kunci_menit) ikut jadi 15 menit
  await H.sql(`update game.player_quests set data = (data - 'kunci_menit') || jsonb_build_object('kunci', now() + interval '25 minutes') where player_id = $1 and quest_id = 'matamata'`, [P.id]);
  s = await state(P);
  ok(s.kunciSisa > 9 * 60 && s.kunciSisa <= 10 * 60, 'kunci lama diperpendek');
  await H.sql(`update game.player_quests set data = (data - 'kunci_menit') || jsonb_build_object('kunci', now() + interval '14 minutes') where player_id = $1 and quest_id = 'matamata'`, [P.id]);
  ok((await state(P)).kunci === false, 'kunci lama yang sudah lewat 15 menit terbuka');
  await H.sql(`update game.player_quests set data = data || jsonb_build_object('kunci_menit', 15, 'kunci', now() + interval '10 minutes') where player_id = $1 and quest_id = 'matamata'`, [P.id]);
  ok(/buah bibir/.test(await tolak(P, 'geledah', g.tempat) || ''), 'terkunci, walau tempatnya benar');
  const salah = async U => Number((await one(`select coalesce((data ->> 'salah')::int, 0) n from game.player_quests where player_id = $1 and quest_id = 'matamata'`, [U.id])).n);
  ok(await salah(P) === 1, 'salah tercatat');
  await bukaKunci(P);

  // benar: kejar-kejaran; kalah/kabur tidak mengunci dan bisa dikejar lagi
  r = await api(P, 'geledah', g.tempat);
  ok(r.hasil === 'kejar' && r.voyage.encounterPending && r.encounter.matamata && r.encounter.gel === 1, 'perahu mata-mata kabur');
  ok(await tolak(P, 'geledah', g.tempat) !== null, 'tidak bisa dua pertempuran');
  r = await P.call('api_resolveCombat', ['flee']);
  ok(r.result === 'fled' && r.cityId === g.kota, 'kabur: kembali di pelabuhan yang sama');
  ok(!(await one(`select 1 x from game.mm_tangkap where player_id = $1`, [P.id])), 'kabur tidak tercatat');

  const tangkap = async (U, kota, tempat) => {
    await pergi(U, kota);
    await api(U, 'geledah', tempat);
    for (let i = 0; i < 40; i++) {
      // musuh dibuat tinggal satu tembakan supaya tes tidak bergantung pada acak
      await H.sql(`update game.player_location set pending_encounter = pending_encounter || '{"enemyHp":1,"ammoRemaining":3}'::jsonb where player_id = $1 and pending_encounter is not null`, [U.id]);
      await H.sql(`update game.player_ships set condition = 100 where player_id = $1`, [U.id]).catch(() => { });
      const x = await U.call('api_resolveCombat', ['fire']);
      if (!x.ongoing) return x;
    }
    throw new Error('pertempuran tidak selesai');
  };
  const k0 = await keping(P);
  for (const U of [P, Q, R, S]) ok((await tangkap(U, g.kota, g.tempat)).result === 'won', 'menang kejar-kejaran');
  const urut = async (U, no) => (await one(`select urutan from game.mm_tangkap where player_id = $1 and no = $2`, [U.id, no]) || {}).urutan;
  ok(await urut(P, 1) === 1 && await urut(Q, 1) === 2 && await urut(R, 1) === 3 && await urut(S, 1) === 4, 'urutan penangkap');
  ok(await keping(P) === k0, 'hadiah belum dibayar sebelum quest berakhir');
  s = await state(P);
  ok(s.tangkap === true && /sudah kau tangkap/.test(await tolak(P, 'geledah', g.tempat) || ''), 'sekali per gelombang');
  await pergi(P, 'empeer_depeer');
  s = await state(P);
  ok(s.papan.length === 4 && s.papan[0].p === 100 && s.papan[0].aku === true && s.papan[3].p === 30, 'daftar poin di Paman Ocid');

  // GM tidak masuk hitungan
  await pergi(GM, g.kota);
  ok((await tangkap(GM, g.kota, g.tempat)).result === 'won' && await urut(GM, 1) === 0, 'GM tidak mengambil urutan');

  // gelombang 2: hanya Q yang menangkap
  await jadwal(125, 5, -800, -900);
  await state(Q);
  const g2 = await gel(2);
  ok(g2 && g2.kota !== g.kota, 'gelombang 2 di pulau lain');
  ok((await tangkap(Q, g2.kota, g2.tempat)).result === 'won' && await urut(Q, 2) === 1, 'Q pertama di gelombang 2');

  // penutupan: bayar sekali, gosip hilang
  const awal = {}; for (const U of [P, Q, R, S, GM]) awal[U.id] = await keping(U);
  await jadwal(500, 400, 300, 200);
  ok(await state(P) === null && await state(B) === null, 'quest berakhir: gosip & tombol hilang');
  const dapat = async U => await keping(U) - awal[U.id];
  // Q: 800 + 1200, Mata Elang 1 (170 poin) 2000; P: 1200 + elang 1500
  const hasil = { P: await dapat(P), Q: await dapat(Q), R: await dapat(R), S: await dapat(S), GM: await dapat(GM) };
  // Tercepat & Paling Jeli bergantung pada detik tempuh di DB, dihitung dari catatannya
  const cepat = (await one(`select player_id from game.mm_tangkap where no > 0 and urutan > 0 group by player_id order by min(detik), sum(detik), player_id limit 1`)).player_id;
  const bonus = U => (U.id === cepat ? 1000 : 0);
  ok(hasil.Q === 800 + 1200 + 2000 + bonus(Q) + 1000, 'Q: tangkap + Mata Elang + Paling Jeli: ' + hasil.Q);
  ok(hasil.P === 1200 + 1500 + bonus(P), 'P: pernah salah, tidak dapat Paling Jeli: ' + hasil.P);
  ok(hasil.R === 500 + 900 + bonus(R), 'R: ' + hasil.R);
  ok(hasil.S === 200 + bonus(S), 'S: ' + hasil.S);
  ok(hasil.GM === 0, 'GM tidak dibayar');
  const k1 = await keping(Q);
  await state(Q); await state(P);
  ok(await keping(Q) === k1 && await tolak(Q, 'geledah', 'library') !== null, 'hadiah hanya sekali');
  console.log('0217-buru-matamata: OK');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
