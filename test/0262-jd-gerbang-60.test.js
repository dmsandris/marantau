// Tarik Gerbang 60 menit sesudah dinding runtuh, hitung mundur zafachmie, laga tanpa jam tayang (0262).
// Jam lewat DtClockOffset dan seluruh batas diberi jarak menit; tidak ada acak.
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const c = async (k) => (await H.sql('select value from game.config where key = $1', [k]))[0].value;
  const WIB = (s) => Date.parse(s + '+07:00');
  const at = (s) => cfg('DtClockOffset', String(WIB(s) - Date.now()));
  const cek = () => H.sql('select game.jd_cek()');
  const kabar = async () => (await H.sql(`select msg ->> 'tx' tx from game.mp_chat where channel = 'g' and msg ->> 'n' = 'zafachmie' order by id`)).map((r) => r.tx);
  const jadwal = async () => Number((await H.sql('select extract(epoch from gerbang_jadwal_at) * 1000 ms from game.jd_global where id = 1'))[0].ms);

  for (const [k, v] of [['JdGerbangJam', ''], ['JdGerbangTunggu', '60'], ['JdGerbangUlang', '15'], ['JdLagaMalam', 'off'], ['JdLagaDmgMaks', '13334']]) assert(await c(k) === v, k + ' bawaan');
  assert(Math.ceil(80000 / 13334) === 6, 'minimal enam laga');
  assert((await H.sql('select game.jd_malam() m'))[0].m === null, 'tanpa Pertunjukan Malam');
  const waktu = async (iso, t) => Number((await H.sql('select extract(epoch from game.jd_gerbang_waktu($1::timestamptz, $2)) * 1000 ms', [iso, t]))[0].ms);
  assert(await waktu('2026-12-29T09:10:00+07:00', true) === WIB('2026-12-29T10:10:00'), '60 menit sesudah runtuh');
  assert(await waktu('2026-12-29T10:13:00+07:00', false) === WIB('2026-12-29T10:28:00'), 'sepi: 15 menit kemudian');

  // dinding telanjur runtuh dengan jadwal jam 20.00: digeser ke 60 menit sesudah runtuh
  await cfg('JdOn', '1');
  await at('2026-12-29T09:15:00');
  await H.sql(`update game.jd_global set umpan_at = now(), lumbung_putus_at = now(), col_hp = 0, col_nol_at = '2026-12-29T09:00:00+07', gerbang_jadwal_at = '2026-12-29T20:00:00+07' where id = 1`);
  await H.sql('select game.jd_gerbang_geser()');
  assert(await jadwal() === WIB('2026-12-29T10:00:00'), 'digeser');

  // hitung mundur: satu baris per tahap, baris lama diganti
  const tahap = async (jam, pola, nama) => {
    await at('2026-12-29T' + jam); await cek(); await cek();
    const k = await kabar();
    assert(k.length === 1 && pola.test(k[0]) && k[0].length <= 220, nama + ': ' + JSON.stringify(k));
  };
  await tahap('09:16:00', /10\.00 WIB/, 'awal');
  await tahap('09:35:00', /Tinggal 25 menit/, '30 menit');
  await tahap('09:55:00', /Tinggal 5 menit/, '10 menit');
  await tahap('10:00:30', /Sekarang, Kapten/, 'tarik');
  await H.sql(`update game.jd_global set gerbang_at = now() where id = 1`);
  await tahap('10:04:00', /Gerbang terbuka/, 'terbuka');
  console.log('OK 0262 gerbang 60 menit');
})().catch((e) => { console.error(e); process.exit(1); });
