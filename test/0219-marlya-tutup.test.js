// 0219: jadwal tutup Panggilan Ratu Marlya maju ke 23 Des; nilai lain tidak ditimpa.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0219-marlya-tutup-23des.sql'), 'utf8');
  const jalan = async awal => {
    await H.sql(`update game.config set value = $1 where key = 'MrSelesai'`, [awal]);
    await H.db.exec(sql);
    await H.db.exec(sql);   // idempoten
    return (await H.sql(`select value from game.config where key = 'MrSelesai'`))[0].value;
  };
  ok(await jalan('2026-12-24T23:59:59+07:00') === '2026-12-23T23:59:59+07:00', 'jadwal lama dimajukan');
  ok(await jalan('2027-01-05T23:59:59+07:00') === '2027-01-05T23:59:59+07:00', 'jadwal lain tidak ditimpa');
  console.log('0219-marlya-tutup: OK');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
