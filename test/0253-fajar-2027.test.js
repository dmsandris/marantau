// 0253: First Dawn of 2027. Jendela waktu, pawai 10 kapten terkaya dibekukan sekali, GM dan akun suspend tidak ikut,
// gold tidak bocor, medali digabung (tidak menimpa), sekali per kapten. Jadwal relatif terhadap jam server, jadi tidak bergantung tanggal.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const jam = async m => (await H.sql(`select to_char((now() + make_interval(mins => $1::int)) at time zone 'Asia/Jakarta', 'YYYY-MM-DD"T"HH24:MI:SS"+07:00"') t`, [m]))[0].t;
  const jadwal = async (kunci, mulai, akhir) => { await cfg('Fajar27Kunci', await jam(kunci)); await cfg('Fajar27Mulai', await jam(mulai)); await cfg('Fajar27Akhir', await jam(akhir)); };
  const asli = Object.fromEntries((await H.sql(`select key, value from game.config where key like 'Fajar27%'`)).map(r => [r.key, r.value]));
  ok(asli.Fajar27Mulai === '2027-01-01T00:01:00+07:00' && asli.Fajar27Akhir === '2027-01-02T00:00:00+07:00', 'jadwal bawaan 1 Jan 2027 00.01 sampai akhir hari WIB');
  await cfg('Fajar27On', '1'); await cfg('GmUsernames', 'gmku'); await cfg('RekapSembunyi', '');

  const U = [];
  for (let i = 1; i <= 13; i++) { const u = await H.user('kapten' + i); await u.call('api_createCharacter', ['Kapten ' + i, 'merchant']); U.push(u); }
  const gm = await H.user('gmku'); await gm.call('api_createCharacter', ['Kapten GM', 'merchant']);
  const uang = (u, g, b, d) => H.sql(`update game.players set gold = $2, bank_balance = $3, debt_balance = $4 where player_id = $1`, [u.id, g, b, d]);
  for (let i = 0; i < 13; i++) await uang(U[i], 1000, 1000000 - i * 1000, 0);
  await uang(gm, 0, 99999999, 0);
  await uang(U[1], 2000000, 0, 1990000);                                   // utang mengurangi: jatuh ke bawah
  await H.sql(`insert into game.sanksi(player_id, jenis, kode, alasan) values ($1, 'suspend', 'skrip', 'uji')`, [U[2].id]);

  // sebelum waktunya
  await jadwal(60, 61, 600);
  let s = await U[0].call('api_fajar27', ['status']);
  ok(s.on && !s.sudah && s.mulai > s.now && s.akhir > s.mulai, 'status sebelum mulai memberi jadwal');
  for (const x of ['siap', 'mulai', 'selesai']) await H.expectError(() => U[0].call('api_fajar27', [x]), /Belum waktunya/);
  await H.expectError(() => U[0].call('api_fajar27', ['uji']), /tidak dikenal/);
  const uji = await gm.call('api_fajar27', ['uji']);
  ok(uji.pawai.length === 10 && (await H.sql(`select count(*)::int n from game.fajar27_pawai`))[0].n === 0, 'GM bisa melihat pratinjau tanpa membekukan');

  // sesudah kunci, sebelum mulai: pawai siap, medali belum
  await jadwal(-1, 1, 600);
  const p1 = (await U[5].call('api_fajar27', ['siap'])).pawai;
  ok(p1.map(x => x.nama).join() === [1, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(i => 'Kapten ' + i).join(), 'urutan terkaya, tanpa GM, suspend, dan yang berutang: ' + p1.map(x => x.nama));
  ok(p1.every(x => x.look && x.look.look && x.look.legend === null), 'rupa kapal ikut');
  ok(!/gold|bank|990000|1000000/i.test(JSON.stringify(p1)), 'jumlah kekayaan tidak dikirim');
  await H.expectError(() => U[5].call('api_fajar27', ['mulai']), /Belum waktunya/);
  await uang(U[12], 90000000, 0, 0);
  ok(JSON.stringify((await U[0].call('api_fajar27', ['siap'])).pawai) === JSON.stringify(p1), 'pawai beku: sama untuk semua walau kekayaan berubah');

  // jendela buka
  await jadwal(-3, -2, 600);
  await U[0].call('api_saveMeta', [{ u: { first_trade: 3 }, c: { trade: 7 }, v: ['sunda_empire'] }]);
  await U[0].call('api_fajar27', ['mulai']);
  const meta = async u => (await H.sql(`select meta from game.players where player_id = $1`, [u.id]))[0].meta;
  let m = await meta(U[0]);
  ok(m.u.fajar2027 >= 1 && m.u.first_trade === 3 && m.c.trade === 7 && m.v.includes('sunda_empire'), 'medali digabung, data lama utuh');
  ok((await U[0].call('api_fajar27', ['status'])).sudah === false, 'terputus di tengah: masih akan muncul lagi');
  await U[0].call('api_fajar27', ['selesai']); await U[0].call('api_fajar27', ['mulai']); await U[0].call('api_fajar27', ['selesai']);
  ok((await U[0].call('api_fajar27', ['status'])).sudah === true, 'sesudah selesai: tidak muncul lagi di perangkat mana pun');
  ok(JSON.stringify((await meta(U[0])).u) === JSON.stringify(m.u), 'pengulangan tidak mengubah medali');
  await U[2 + 1].call('api_fajar27', ['selesai']);
  ok((await meta(U[3])).u.fajar2027 >= 1, 'hanya "selesai" yang sampai: medali tetap didapat');

  // lewat hari
  await jadwal(-600, -599, -20);
  ok((await U[6].call('api_fajar27', ['status'])).on === false, 'lewat 1 Januari: mati sendiri');
  for (const x of ['siap', 'mulai']) await H.expectError(() => U[6].call('api_fajar27', [x]), /Belum waktunya/);
  await jadwal(-600, -599, -5);
  await U[7].call('api_fajar27', ['selesai']);
  ok((await meta(U[7])).u.fajar2027 >= 1, 'yang mulai menonton menjelang tengah malam tetap tercatat');
  await cfg('Fajar27On', '0');
  ok((await U[8].call('api_fajar27', ['status'])).on === false, 'sakelar mati');
  await H.expectError(() => U[8].call('api_fajar27', ['selesai']), /tidak dikenal/);
  ok((await H.sql(`select game.s5_rpc_izin('api_fajar27') a, game.s5_rpc_izin('api_getarchetypes') b, game.s5_rpc_izin('api_buy') c`))[0].a === true, 'diizinkan di Asgard');
  const iz = (await H.sql(`select game.s5_rpc_izin('api_getarchetypes') b, game.s5_rpc_izin('api_buy') c`))[0];
  ok(iz.b === true && iz.c === false, 'izin lain tidak berubah');
  console.log('0253 fajar 2027: lulus');
})().catch(e => { console.error(e); process.exit(1); });
