// 0132 Sanksi Kapten: peringatan, bekukan, suspend, banned; gerbang, pembekuan & pemulihan, GM, Ops.
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const one = async (q, p) => (await H.sql(q, p))[0];
  const a = await H.user('sk_a'), b = await H.user('sk_b'), gm = await H.user('abuy');
  await a.call('api_createCharacter', ['Kapten Arga', 'merchant']);
  await b.call('api_createCharacter', ['Kapten Bayu', 'pirate']);
  await gm.call('api_createCharacter', ['Syahbandar', 'diplomat']);
  for (const u of [a, b, gm]) await u.call('api_mpPulse', []);

  const gate = async (u, fn) => {
    await H.sql(`select set_config('request.jwt.claim.sub', $1, false), set_config('request.path', $2, false)`, [u.id, '/rpc/' + fn]);
    try { await H.sql('select public.mt_pre_request()'); return null; } catch (e) { return e.message; }
  };
  const ops = (p) => one(`select game.ops_sanksi($1::jsonb) r`, [JSON.stringify(p)]).then(x => x.r);

  // tanpa sanksi: gerbang lolos
  assert(await gate(a, 'api_buy') === null, 'tanpa sanksi lolos');
  let st = await a.call('api_sanksiStatus', ['cek']);
  assert(st.aktif === null && st.peringatan.length === 0, 'status kosong');

  // daftar alasan & validasi
  const d0 = await ops({ aksi: 'daftar' });
  assert(d0.alasan.length >= 6 && d0.alasan.every(x => /^Guardian menemukan/.test(x.kalimat)), 'daftar alasan Guardian');
  await H.expectError(() => ops({ aksi: 'beri', username: 'sk_a', jenis: 'suspend', kode: 'entah', jam: 24 }), /Alasan tidak dikenal/);
  await H.expectError(() => ops({ aksi: 'beri', username: 'sk_a', jenis: 'suspend', kode: 'skrip' }), /Durasi tidak sah/);
  await H.expectError(() => ops({ aksi: 'beri', username: 'abuy', jenis: 'banned', kode: 'skrip' }), /GM tidak bisa/);
  await H.expectError(() => ops({ aksi: 'beri', username: 'tidakada', jenis: 'banned', kode: 'skrip' }), /tidak ditemukan/);
  await H.expectError(() => ops({ aksi: 'hapus' }), /Aksi tidak dikenal/);

  // peringatan: tidak memblok, muncul sekali
  let r = await ops({ aksi: 'beri', username: 'sk_a', jenis: 'peringatan', kode: 'bursa', oleh: 'uji' });
  assert(r.ok && r.id, 'peringatan dibuat');
  assert(await gate(a, 'api_buy') === null, 'peringatan tidak memblok');
  let pu = await a.call('api_mpPulse', [{}]);
  assert(pu.sk && pu.sk.peringatan === 1 && pu.sk.aktif === null, 'pulse membawa peringatan: ' + JSON.stringify(pu.sk));
  st = await a.call('api_sanksiStatus', ['cek']);
  assert(st.peringatan.length === 1 && /Bursa/.test(st.peringatan[0].alasan), 'status peringatan');
  await a.call('api_sanksiStatus', ['lihat', st.peringatan[0].id]);
  st = await a.call('api_sanksiStatus', ['cek']);
  assert(st.peringatan.length === 0, 'peringatan sudah dilihat');
  pu = await a.call('api_mpPulse', [{}]);
  assert(!pu.sk, 'pulse bersih setelah dilihat');

  // bekukan: dagang & kirim PM ditolak, berlayar/state boleh
  r = await ops({ aksi: 'beri', username: 'sk_a', jenis: 'bekukan', kode: 'pindah_gold', jam: 24, catatan: 'uji' });
  assert(/memindahkan gold antar akun/.test(r.alasan) && /WIB/.test(r.sampai), 'bekukan dibuat');
  const msgBuy = await gate(a, 'api_buy');
  assert(msgBuy && /Dagang akunmu dibekukan Guardian/.test(msgBuy) && /memindahkan gold antar akun/.test(msgBuy), 'beli ditolak: ' + msgBuy);
  for (const fn of ['api_sell', 'api_mpgift', 'api_kasino', 'api_buytreasuremap', 'api_mppostorder']) assert(await gate(a, fn), fn + ' ditolak');
  for (const fn of ['api_getgamestate', 'api_setsail', 'api_mppulse', 'api_mpchat']) assert(await gate(a, fn) === null, fn + ' boleh');
  assert(await gate(b, 'api_buy') === null, 'pemain lain tidak terkena');
  const pbu = (await one(`select game.mp_pub_of($1) p`, [b.id])).p;
  await H.expectError(() => a.call('api_mpPm', ['kirim', pbu, 'halo']), /Pesan dibekukan Guardian/);
  await a.call('api_mpPm', ['daftar']);
  pu = await a.call('api_mpPulse', [{}]);
  assert(pu.sk && pu.sk.aktif && pu.sk.aktif.jenis === 'bekukan', 'pulse membawa bekukan');
  const bekuId = r.id;
  // habis waktu -> lolos lagi
  await H.sql(`update game.sanksi set sampai = now() - interval '1 minute' where id = $1`, [bekuId]);
  assert(await gate(a, 'api_buy') === null, 'bekukan habis -> lolos');
  assert((await one(`select pulih_at is not null x from game.sanksi where id = $1`, [bekuId])).x, 'bekukan habis ditutup');

  // suspend: semua ditolak MT_SANKSI; kapal, Kongsi, bunga dibekukan
  await H.sql(`update game.player_location set depart_at = now() - interval '60 seconds', arrive_at = now() + interval '120 seconds' where player_id = $1`, [a.id]);
  await H.sql(`update game.players set bank_last_interest_day = game.game_day(), debt_last_interest_day = game.game_day() where player_id = $1`, [a.id]);
  await H.sql(`insert into game.kongsi(player_id, tier, modal, outcome, depart_at, kabar_at, return_at, kabar_good)
               values ($1, 'moderat', 1000, 120, now() - interval '1 hour', now() + interval '1 hour', now() + interval '23 hours', true)`, [a.id]);
  await H.sql(`delete from realtime.sent`);
  r = await ops({ aksi: 'beri', username: 'sk_a', jenis: 'suspend', kode: 'pindah_gold', jam: 24, oleh: 'uji', bukti: { skor: 7 } });
  const susId = r.id;
  const rt = await H.sql(`select topic, event from realtime.sent where event = 'sanksi'`);
  assert(rt.length === 1 && /^player:/.test(rt[0].topic), 'bel realtime sanksi');
  const m = await gate(a, 'api_getgamestate');
  assert(m && /MT_SANKSI/.test(m) && /memindahkan gold antar akun/.test(m), 'suspend memblok semua: ' + m);
  const det = JSON.parse(JSON.parse(m).details);
  assert(det.jenis === 'suspend' && det.sampaiTx, 'detail membawa jenis');
  for (const fn of ['api_mpchat', 'api_mppm', 'api_mppulse', 'api_setsail']) assert(/MT_SANKSI/.test(await gate(a, fn) || ''), fn + ' tertutup');
  for (const fn of ['api_sanksistatus', 'api_ping']) assert(await gate(a, fn) === null, fn + ' tetap boleh');
  st = await a.call('api_sanksiStatus', []);
  assert(st.aktif && st.aktif.jenis === 'suspend' && st.aktif.sampaiTx, 'status suspend');
  let loc = await one(`select arrive_at > now() + interval '50 years' x from game.player_location where player_id = $1`, [a.id]);
  assert(loc.x, 'kapal dihentikan');
  let kg = await one(`select return_at > now() + interval '50 years' x from game.kongsi where player_id = $1`, [a.id]);
  assert(kg.x, 'Kongsi dibekukan');

  // simulasi 2 hari game berlalu: geser potret ke masa lalu
  await H.sql(`update game.sanksi set beku = jsonb_set(jsonb_set(beku, '{day}', to_jsonb((beku->>'day')::int - 2)), '{t}', to_jsonb(game.iso(now() - interval '3 hours'))) where id = $1`, [susId]);
  const bankDay0 = (await one(`select bank_last_interest_day d from game.players where player_id = $1`, [a.id])).d;
  // suspend habis -> pulih lewat gerbang
  await H.sql(`update game.sanksi set sampai = now() - interval '1 second' where id = $1`, [susId]);
  assert(await gate(a, 'api_getgamestate') === null, 'suspend habis -> lolos');
  loc = await one(`select extract(epoch from arrive_at - now()) s, extract(epoch from now() - depart_at) l from game.player_location where player_id = $1`, [a.id]);
  assert(Math.abs(loc.s - 120) < 5 && Math.abs(loc.l - 60) < 5, 'pelayaran dilanjutkan dari titik yang sama: ' + JSON.stringify(loc));
  kg = await one(`select extract(epoch from return_at - now()) / 3600 h from game.kongsi where player_id = $1`, [a.id]);
  assert(Math.abs(kg.h - 26) < 0.1, 'Kongsi digeser selama suspend (23 + 3 jam): ' + kg.h);
  const bankDay1 = (await one(`select bank_last_interest_day d from game.players where player_id = $1`, [a.id])).d;
  assert(bankDay1 === bankDay0 + 2, 'hari bunga digeser 2: ' + bankDay0 + ' -> ' + bankDay1);

  // banned lalu dicabut GM
  await H.expectError(() => a.call('api_gmSanksi', ['daftar']), /Aksi tidak dikenal/);
  r = await gm.call('api_gmSanksi', ['beri', 'sk_b', 'banned', 'skrip', '', 'bot jelas']);
  assert(r.ok && r.sampai === null, 'banned tanpa batas');
  assert(/MT_SANKSI/.test(await gate(b, 'api_buy') || ''), 'banned memblok');
  // ganti dengan suspend: pembekuan tidak dobel
  const r2 = await gm.call('api_gmSanksi', ['beri', 'sk_b', 'suspend', 'eksploit', '72', '']);
  const rows = await H.sql(`select id, dicabut_at is not null c, beku is not null b from game.sanksi where player_id = $1 order by id`, [b.id]);
  assert(rows.length === 2 && rows[0].c && rows[1].b, 'banned digantikan suspend, potret dipindah');
  let dl = await gm.call('api_gmSanksi', ['daftar']);
  assert(dl.list.some(x => x.id === r2.id && x.aktif && x.kapten === 'Kapten Bayu'), 'daftar GM');
  await gm.call('api_gmSanksi', ['cabut', r2.id]);
  assert(await gate(b, 'api_buy') === null, 'dicabut -> lolos');
  const log = await H.sql(`select message from game.player_log where player_id = $1 and message like 'Guardian:%' order by id`, [b.id]);
  assert(log.length >= 3, 'catatan Guardian di log kapten');

  console.log('0132 sanksi kapten: OK');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
