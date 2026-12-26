// Lumbung Tengah diperkuat 3x (0251): persen tetap, tidak berulang, lumbung jatuh tidak dihidupkan.
const fs = require('fs'), path = require('path');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0251-jd-lumbung-tengah.sql'), 'utf8');
  const isi = async (hp, putus) => {
    await H.sql('delete from game.jd_lumbung');
    await H.sql(`insert into game.jd_lumbung(id, hp, hp_maks, putus_at) values ('barat', 5000, 30000, null), ('tengah', $1, 30000, $2), ('timur', 28000, 30000, null)`, [hp, putus]);
  };
  const baca = async () => Object.fromEntries((await H.sql('select id, hp::float h, hp_maks::float m from game.jd_lumbung')).map((r) => [r.id, [r.h, r.m]]));

  await isi(28200, null);
  await H.sql(sql);
  let d = await baca();
  assert(d.tengah[0] === 84600 && d.tengah[1] === 90000, 'tengah 3x: ' + d.tengah);
  assert(d.barat[0] === 5000 && d.barat[1] === 30000 && d.timur[0] === 28000 && d.timur[1] === 30000, 'barat dan timur tetap');
  await H.sql(sql);
  d = await baca();
  assert(d.tengah[0] === 84600 && d.tengah[1] === 90000, 'deploy ulang tidak mengalikan lagi');

  await isi(0, new Date().toISOString());
  await H.sql(sql);
  d = await baca();
  assert(d.tengah[0] === 0 && d.tengah[1] === 30000, 'yang sudah jatuh tidak dihidupkan');
  console.log('0251-jd-lumbung-tengah: LULUS');
})().catch((e) => { console.error(e); process.exit(1); });
