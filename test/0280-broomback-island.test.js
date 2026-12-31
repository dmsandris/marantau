// BroomBack Island (0280): sakelar GM, pulau hanya di Mare, HP pulih, nilai lewat antrean, papan, bayar sekali, pulau hilang.
// Semua batas waktu disetel relatif terhadap jam sekarang, jadi tidak bergantung pada tanggal.
const assert = require('assert'), fs = require('fs'), path = require('path');
const { main, I } = require('../tools/pulau-bot');
(async () => {
  const H = await require('./harness').create();
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, String(v)]);
  const jam = ms => new Date(Date.now() + ms).toISOString(), JAM = 3600e3;
  const satu = async (q, p) => (await H.sql(q, p))[0];
  await cfg('GmUsernames', 'gm'); await cfg('PmTutup', jam(48 * JAM)); await cfg('PmAkhir', jam(51 * JAM)); await cfg('PmAkunSebelum', jam(JAM));
  const orang = async (n, tamat = true) => {
    const u = await H.user(n); await u.call('api_createCharacter', ['Kapten ' + n, 'merchant']);
    if (tamat) await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 'gala', 6, '{}'::jsonb) on conflict (player_id, quest_id) do update set step = 6`, [u.id]);
    return u;
  };
  const di = (u, c, d) => H.sql(`update game.player_location set city_id = $2, destination_city_id = $3, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [u.id, c, d || null]);
  const gm = await orang('gm'), a = await orang('ani'), b = await orang('budi'), c = await orang('cici'), d = await orang('dodi'), baru = await orang('baru', false);
  assert.strictEqual((await satu('select game.gala_step($1) n', [a.id])).n, 6);
  assert.strictEqual((await satu('select game.gala_step($1) n', [baru.id])).n < 6, true);
  const lihat = async u => { const s = await u.call('api_getGameState', [null]); return { p: s.pulau || null, peta: s.unlocks.includes('pm_pulau'), daftar: s.cities.some(x => x.CityId === 'pm_pulau') }; };

  // 1. sebelum dinyalakan: pemain biasa tidak melihat apa pun, GM bisa mencoba
  let r = await lihat(a); assert(!r.p && !r.peta && !r.daftar, 'belum dinyalakan: tersembunyi ' + JSON.stringify(r));
  await H.expectError(() => a.call('api_pulau', ['lihat']), /padam/);
  await H.expectError(() => a.call('api_gmPulau', ['nyalakan']), /tidak dikenal/);
  r = await lihat(gm); assert(r.p && r.p.fase === 'uji' && !r.p.gosip && r.peta && r.daftar, 'GM bisa mencoba ' + JSON.stringify(r));

  // 2. satu tombol
  r = await gm.call('api_gmPulau', ['nyalakan']); assert(r.on && r.fase === 'buka');
  r = await lihat(a); assert(r.p.fase === 'buka' && r.p.gosip && r.peta && r.daftar && !r.p.disini);
  assert((await a.call('api_getSailOptions', [])).some(o => o.cityId === 'pm_pulau'), 'tujuan ada di daftar berlayar');

  // 3. hanya Mare masa kini
  await H.sql(`insert into game.s5_state(player_id, dunia) values ($1, 'seberang') on conflict (player_id) do update set dunia = 'seberang'`, [d.id]);
  r = await lihat(d); assert(!r.p && !r.peta, 'Asgard: tidak ada'); await H.expectError(() => d.call('api_pulau', ['mulai', 'kas']), /padam/);
  await H.sql(`update game.s5_state set dunia = 'mare' where player_id = $1`, [d.id]);
  await H.sql(`insert into game.pasir_state(player_id, era) values ($1, 'lampau') on conflict (player_id) do update set era = 'lampau'`, [d.id]);
  assert.strictEqual((await satu('select game.pm_ada($1) x', [d.id])).x, (await satu(`select coalesce(game.pasir_era($1), 'kini') = 'kini' x`, [d.id])).x, 'mengikuti zaman');
  await H.sql(`update game.pasir_state set era = 'kini' where player_id = $1`, [d.id]);

  // 4. HP pulih tiap detik; kota lain tetap 5 detik
  await H.expectError(() => a.call('api_pulau', ['mulai', 'kas']), /ada di BroomBack/);
  await di(a, 'pm_pulau'); await H.sql('update game.ships set condition = 10 where player_id = $1', [a.id]);
  await H.sql('select game.paradiso_tick($1)', [a.id]);
  await H.sql(`update game.paradiso_heal set at = now() - interval '7 seconds' where player_id = $1`, [a.id]);
  r = (await satu('select game.paradiso_tick($1) t', [a.id])).t; assert(r.healed >= 7 && r.healed <= 9 && r.tiapMs === 1000, 'HP +1 tiap detik ' + JSON.stringify(r));
  assert.strictEqual(Number((await satu(`select game.pm_heal_detik('paradiso') n`)).n), 5);

  // 5. main: nilai hanya dari catatan yang dimainkan ulang
  const layanan = async () => { const q = (await satu('select game.pm_ambil($1, 30) r', [I.V])).r; for (const m of q.main) await H.sql('select game.pm_nilai($1, $2::jsonb)', [m.id, JSON.stringify(I.periksa(m.kode, Number(m.bibit), m.log, Number(m.lewat)))]); return q.main.length; };
  const mainkan = async (u, kode, ubah) => {
    await di(u, 'pm_pulau');
    const m = await u.call('api_pulau', ['mulai', kode]), o = main(kode, m.bibit); if (ubah) ubah(o);
    await H.sql(`update game.pm_main set mulai = mulai - ($2 || ' milliseconds')::interval where id = $1`, [m.id, String(o.lewat)]);   // seolah waktu bermain sudah lewat
    if (kode !== 'sumur') { const k = await u.call('api_pulau', ['kirim', m.id, I.V, o.log]); assert.strictEqual(k.status, 'menunggu'); }
    return m.id;
  };
  let id = await mainkan(a, 'manifest'); assert.strictEqual(await layanan(), 1);
  r = await a.call('api_pulau', ['cek', id]); assert(r.status === 'sah' && r.r === 1 && r.terbaik, JSON.stringify(r));
  assert.strictEqual((await a.call('api_pulau', ['kirim', id, I.V, {}])).status, 'sah', 'kiriman ulang tidak dihitung lagi');
  await H.expectError(() => b.call('api_pulau', ['cek', id]), /tidak dikenal/);

  // catatan palsu: waktu mengaku 1 detik padahal jam server 25 detik -> dipakai jam server; isi salah -> ditolak
  id = await mainkan(b, 'manifest', o => { o.log.t = 1000; o.log.pilih = o.log.pilih.slice(1); }); await layanan();
  r = await b.call('api_pulau', ['cek', id]); assert(r.status === 'sah' && r.w > 15000, 'waktu ikut jam server ' + JSON.stringify(r));
  id = await mainkan(c, 'manifest', o => { o.log.pilih = [o.log.pilih[0]]; }); await layanan();
  r = await c.call('api_pulau', ['cek', id]); assert(r.status === 'tolak' && r.r == null, JSON.stringify(r));
  // akun yang belum tamat Harta Uda Gala dan GM: boleh main, tidak masuk papan
  id = await mainkan(baru, 'manifest'); const idg = await mainkan(gm, 'manifest'); await layanan();
  r = await baru.call('api_pulau', ['cek', id]); assert(r.status === 'sah' && r.r == null && !r.berhak);
  r = await gm.call('api_pulau', ['cek', idg]); assert(r.status === 'sah' && r.r == null && r.uji);

  // 6. sumur: kata dipegang server, tidak pernah bocor sebelum selesai
  await di(c, 'pm_pulau'); let m = await c.call('api_pulau', ['mulai', 'sumur']); assert(!/kata/i.test(JSON.stringify(m)));
  const kata = (await satu(`select rahasia ->> 'kata' k from game.pm_main where id = $1`, [m.id])).k;
  r = await c.call('api_pulau', ['tebak', m.id, kata === 'OMBAK' ? 'KAPAL' : 'OMBAK']); assert(!r.tepat && !r.kata && r.sisa === 5);
  r = await c.call('api_pulau', ['tebak', m.id, kata]); assert(r.tepat && r.kata === kata);
  await c.call('api_pulau', ['kirim', m.id, I.V, { kata: 'PALSU', tebakan: ['PALSU'] }]); await layanan();
  r = await c.call('api_pulau', ['cek', m.id]); assert(r.status === 'sah' && r.r === 1 && r.s === 8, JSON.stringify(r));

  // 7. papan: terbaik disimpan, urut benar
  await H.sql(`insert into game.pm_terbaik(player_id, kode, s, w, at) values ($1,'ombak',500,1,now()), ($2,'ombak',500,1,now() - interval '1 minute'), ($3,'ombak',900,1,now()), ($4,'ombak',10,1,now())`, [a.id, b.id, c.id, d.id]);
  r = await d.call('api_pulau', ['papan', 'ombak']); assert.deepStrictEqual(r.papan.map(x => x.n), ['Kapten cici', 'Kapten budi', 'Kapten ani', 'Kapten dodi']); assert.deepStrictEqual(r.h, [800, 500, 300]); assert(r.papan[3].aku && !/player/i.test(JSON.stringify(r)));
  assert.strictEqual((await satu('select sum(h1 + h2 + h3)::int n from game.pm_game')).n, 30600);

  // 8. tutup: tunggu antrean, bayar tepat sekali
  const keping = async u => Number((await satu(`select coalesce(sum(delta), 0) n from game.keping_log where player_id = $1 and sumber = 'pulau'`, [u.id])).n);
  await cfg('PmTutup', jam(-60e3)); await H.expectError(() => a.call('api_pulau', ['mulai', 'kas']), /ditutup/);
  await cfg('PmTutup', jam(-5 * 60e3)); await H.sql(`update game.pm_main set status = 'menunggu', ambil = now() where id = $1`, [m.id]);
  await H.sql('select game.pm_rawat()'); assert.strictEqual(await keping(c), 0, 'menunggu antrean dulu');
  await H.sql(`update game.pm_main set status = 'sah' where id = $1`, [m.id]);
  await H.sql('select game.pm_rawat()'); await H.sql('select game.pm_rawat()'); await cfg('PmDibayar', '0'); await H.sql('select game.pm_rawat()');
  assert.strictEqual(await keping(c), 800 + 500, 'ombak juara 1 + sumur juara 1, sekali saja');
  assert.strictEqual(await keping(b), 500 + 300, 'budi tanpa salah ketuk: juara 1 manifest'); assert.strictEqual(await keping(a), 300 + 200); assert.strictEqual(await keping(d), 0); assert.strictEqual(await keping(gm), 0);
  assert((await H.sql(`select 1 from game.mp_chat where msg ->> 'n' = 'Buddy The Clown'`)).length >= 1, 'siaran penutup');

  // 9. pulau hilang: kapal di sana dan yang menuju ke sana pindah ke TooGood
  await di(a, 'pm_pulau'); await di(b, 'bjorneo', 'pm_pulau'); await cfg('PmAkhir', jam(-60e3));
  r = await lihat(a); assert(!r.p && !r.peta && !r.daftar);
  assert.strictEqual((await satu('select city_id c from game.player_location where player_id = $1', [a.id])).c, 'toogood');
  assert.strictEqual((await satu('select destination_city_id c from game.player_location where player_id = $1', [b.id])).c, 'toogood');

  // 10. deploy ulang: bungkus tetap benar, setelan pemilik tidak tertimpa
  await cfg('PmAkhir', jam(5 * JAM)); await cfg('PmTutup', jam(3 * JAM));
  const dir = path.join(__dirname, '..', 'supabase', 'migrations');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) await H.db.exec(fs.readFileSync(path.join(dir, f), 'utf8'));
  r = await lihat(b); assert(r.p && r.p.fase === 'buka' && r.peta && r.daftar, 'sesudah deploy ulang');
  assert.strictEqual((await satu(`select game.city_open($1, 'bjorneo') o`, [b.id])).o, true);
  console.log('OK 0280 BroomBack Island'); process.exit(0);
})().catch(e => { console.error('GAGAL:', e.stack || e); process.exit(1); });
