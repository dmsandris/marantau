// Lumbung Timur diperkuat 5x (0252): persen tetap, tidak berulang, lumbung jatuh tidak dihidupkan.
const fs = require('fs'), path = require('path');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0252-jd-lumbung-timur.sql'), 'utf8');
  const isi = async (hp, putus) => {
    await H.sql('delete from game.jd_lumbung');
    await H.sql(`insert into game.jd_lumbung(id, hp, hp_maks, putus_at) values ('barat', 0, 30000, now()), ('tengah', 45000, 90000, null), ('timur', $1, 30000, $2)`, [hp, putus]);
  };
  const baca = async () => Object.fromEntries((await H.sql('select id, hp::float h, hp_maks::float m from game.jd_lumbung')).map((r) => [r.id, [r.h, r.m]]));

  await isi(23708, null);
  await H.sql(sql);
  let d = await baca();
  assert(d.timur[0] === 118540 && d.timur[1] === 150000, 'timur 5x: ' + d.timur);
  assert(d.barat[0] === 0 && d.barat[1] === 30000 && d.tengah[0] === 45000 && d.tengah[1] === 90000, 'barat dan tengah tetap');
  await H.sql(sql);
  d = await baca();
  assert(d.timur[0] === 118540 && d.timur[1] === 150000, 'deploy ulang tidak mengalikan lagi');

  await isi(0, new Date().toISOString());
  await H.sql(sql);
  d = await baca();
  assert(d.timur[0] === 0 && d.timur[1] === 30000, 'yang sudah jatuh tidak dihidupkan');
  console.log('0252-jd-lumbung-timur: LULUS');
})().catch((e) => { console.error(e); process.exit(1); });
