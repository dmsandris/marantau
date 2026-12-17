// Tombol Sambut Fajar harus aktif saat HUD menulis "Fajar" (migrasi 0174).
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const jam = async f => { // set jam dunia ke porsi hari f (0..1)
    const len = Number((await one(`select game.cfg_num('GameDayLengthRealMinutes', 60) v`)).v) * 60000;
    const now = Number((await one(`select game.now_ms() v`)).v);
    await H.sql(`insert into game.config(key, value) values ('WorldStartTimestamp', $1) on conflict (key) do update set value = excluded.value`, [String(Math.round(now - f * len))]);
  };
  const src = fs.readFileSync(path.join(__dirname, '..', 'web', 'src', 'JavaScript.html'), 'utf8');
  const P = JSON.parse(src.match(/DAY_PHASES_ = (\[\[.*?\]\]);/)[1].replace(/'/g, '"'));
  const span = n => { const i = P.findIndex(p => p[0] === n); return [P[i][1], i + 1 < P.length ? P[i + 1][1] : 1]; };
  for (const [nama, fn] of [['Fajar', 'ks_fajar'], ['Senja', 'ks_senja']]) {
    const [a, b] = span(nama);
    for (const f of [a + 0.01, (a + b) / 2, b - 0.01]) {
      await jam(f);
      ok((await one(`select game.${fn}() v`)).v === true, `${fn} benar saat HUD ${nama} (f=${f.toFixed(3)})`);
    }
  }
  // jendela lama 04.00-07.00 & 17.00-19.00 tetap berlaku; siang tetap ditolak
  await jam(5.5 / 24); ok((await one('select game.ks_fajar() v')).v === true, '05.30 tetap fajar');
  await jam(18.5 / 24); ok((await one('select game.ks_senja() v')).v === true, '18.30 tetap senja');
  await jam(0.4); ok((await one('select (game.ks_fajar() or game.ks_senja()) v')).v !== true, 'siang: bukan fajar/senja');

  const c = await H.user('kf_alfa');
  await c.call('api_createCharacter', ['Kapten Alfa Fajar', 'merchant']);
  await H.sql(`update game.config set value = 'kf_alfa' where key = 'FiturPenguji'`);
  await H.sql(`insert into game.ks_progress(player_id, kisah, step) values ($1, 'malam_chafik', 4)`, [c.id]);
  await H.sql(`update game.player_location set city_id = 'skitraw', destination_city_id = null, arrive_at = null, depart_at = null where player_id = $1`, [c.id]);
  await jam(0.4);
  await H.expectError(() => c.call('api_kisah', ['aksi', 'malam_chafik', 'fajar']), /Tunggu fajar/);
  await jam(0.03);
  const r = await c.call('api_kisah', ['aksi', 'malam_chafik', 'fajar']);
  ok(r.scene === 'tamat', 'Sambut Fajar berhasil saat HUD menulis Fajar');

  // fungsi senja lama sudah diganti
  const sisa = await one(`select count(*)::int n from pg_proc where prosrc like '%game.ks_jam(17, 19)%' and proname in ('kisah_state', 'api_kisah')`);
  ok(sisa.n === 0, 'status & aksi senja memakai ks_senja');
  console.log('OK 0174 kisah fajar HUD');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
