// 0276: daftar belanja Quest 5 yang baru, setoran lama tetap dihitung, dan Quest 15 menunjuk bangunan gudang yang benar.
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const DAFTAR = { besi: 40, silk: 30, oli_hitam: 50, kayu_cendana: 30, emas: 10, beras: 200 }, LAMA = { besi: 40, silk: 30, oli_hitam: 20, kayu_cendana: 10, emas: 5, beras: 20 };
(async () => {
  const H = await require('./harness').create(), P = await H.user('s7_276'); await P.call('api_createCharacter', ['Kapten Belanja', 'merchant']);
  const L = (await H.sql(`select game.s7_steps() v`))[0].v; ok(L.length === 80 && L.every((d, i) => d.n === i + 1), 'delapan puluh langkah utuh'); ok(Object.keys(DAFTAR).length === Object.keys(L[4].kirim).length && Object.entries(DAFTAR).every(([k, n]) => L[4].kirim[k] === n), 'daftar belanja'); ok(L[14].at === 'cargo' && L[14].g && L[14].cari && !JSON.stringify(L).includes('warehouse'), 'gudang');
  for (const [k, v] of [['S5aOpen', '1'], ['S5bOpen', '1'], ['S5cOpen', '1'], ['S6aOpen', '1'], ['S6bOpen', '1'], ['S7aOpen', '1']]) await H.sql(`select game.cfg_set($1, $2)`, [k, v]);
  for (const [q, n, d] of [['s5', 70, { tamat: true, s70: 1 }], ['s6', 75, {}], ['s7p', 3, {}], ['s7', 4, { kirim: { besi: 40, silk: 30, oli_hitam: 20, beras: 20 } }]]) await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, $2, $3, $4::jsonb) on conflict (player_id, quest_id) do update set step = excluded.step, data = excluded.data`, [P.id, q, n, JSON.stringify(d)]);
  await H.sql(`select game.s5_pindah($1, 'mare', 'rantai_lama')`, [P.id]); const isi = o => Promise.all(Object.entries(o).map(([k, n]) => H.sql(`insert into game.inventory(player_id, item_id, qty) values ($1, $2, $3) on conflict (player_id, item_id) do update set qty = excluded.qty`, [P.id, k, n])));
  // kapten yang sudah mencicil sebelum daftarnya diperbesar: hanya kekurangannya yang diambil
  await isi({ besi: 9, oli_hitam: 30, kayu_cendana: 30, emas: 10, beras: 100 }); let r = await P.call('api_s7', ['kirim', 5]); ok(!r.maju && !r.masuk.besi && r.masuk.oli_hitam === 30 && r.masuk.beras === 100 && r.s7.step === 4, 'setoran lama dihitung: ' + JSON.stringify(r.masuk));
  await isi({ beras: 85 }); r = await P.call('api_s7', ['kirim', 5]); ok(r.maju && r.masuk.beras === 80 && r.s7.step === 5, 'lengkap'); const sisa = Object.fromEntries((await H.sql(`select item_id, qty from game.inventory where player_id = $1`, [P.id])).map(x => [x.item_id, x.qty])); ok(sisa.besi === 9 && sisa.beras === 5, 'kelebihan tetap di palka: ' + JSON.stringify(sisa));
  // kapten yang sudah lewat dengan daftar lama tidak ditarik mundur
  await H.sql(`update game.player_quests set step = 14, data = $2::jsonb where player_id = $1 and quest_id = 's7'`, [P.id, JSON.stringify({ kirim: LAMA })]); await H.sql(`select game.s5_pindah($1, 'mare', 'marie_regal')`, [P.id]);
  const v = (await H.sql(`select game.s5_view($1) v`, [P.id]))[0].v.s7; ok(v.step === 14 && v.d.n === 15 && v.d.at === 'cargo' && !v.kirim, 'yang sudah lewat tetap di Quest 15'); r = await P.call('api_s7', ['maju', 15, 'ok']); ok(r.maju && r.s7.step === 15, 'Quest 15 selesai');
  console.log('OK 0276: daftar belanja baru, setoran lama dihitung, gudang benar'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
