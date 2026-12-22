// coco epan menyeduh saat HUD menulis "Senja" (migrasi 0203); siang tetap ditolak.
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
  const sore = async () => (await one('select game.ks_sore() v')).v;
  const src = fs.readFileSync(path.join(__dirname, '..', 'web', 'src', 'JavaScript.html'), 'utf8');
  const P = JSON.parse(src.match(/DAY_PHASES_ = (\[\[.*?\]\]);/)[1].replace(/'/g, '"'));
  const i = P.findIndex(p => p[0] === 'Senja'), a = P[i][1], b = P[i + 1][1];
  // cermin di klien harus sama dengan server
  const kl = fs.readFileSync(path.join(__dirname, '..', 'web', 'src', 'KisahLapau.html'), 'utf8');
  const ksWindow = new Function(kl.match(/function ksWindow\(t, f\) \{[\s\S]*?\n  \}/)[0] + '; return ksWindow;')();
  for (const f of [0.3, a + 0.01, (a + b) / 2, b - 0.01, 0.78, 0.85]) {
    await jam(f);
    const harap = (f >= a && f < b) || (f >= 16 / 24 && f < 19 / 24);
    ok((await sore()) === harap, `ks_sore f=${f.toFixed(3)} harus ${harap}`);
    ok(ksWindow('sore', f) === harap, `ksWindow sore f=${f.toFixed(3)} harus ${harap}`);
  }

  const c = await H.user('ks_sore');
  await c.call('api_createCharacter', ['Kapten Sore', 'merchant']);
  await H.sql(`update game.config set value = 'ks_sore' where key = 'FiturPenguji'`);
  await H.sql(`insert into game.ks_progress(player_id, kisah, step) values ($1, 'kedai_kopi', 1)`, [c.id]);
  await H.sql(`update game.player_location set city_id = 'joungjava', destination_city_id = null, arrive_at = null, depart_at = null where player_id = $1`, [c.id]);
  await jam(0.3);
  await H.expectError(() => c.call('api_kisah', ['dengar', 'kedai_kopi']), /jam sore/);
  await jam(a + 0.01);
  ok((await one('select game.kisah_state($1) j', [c.id])).j.sore === true, 'status membawa bendera sore');
  const r = await c.call('api_kisah', ['dengar', 'kedai_kopi']);
  ok(r.scene === 'cerita', 'cerita coco terbuka di awal Senja');
  // langkah 4: "Letakkan Cangkir" harus diterima saat HUD menulis "Senja"
  await H.sql(`update game.ks_progress set step = 4, data = '{"last":"joungjava"}'::jsonb where player_id = $1 and kisah = 'kedai_kopi'`, [c.id]);
  await H.sql(`update game.player_location set destination_city_id = 'gading_island', depart_at = now(), arrive_at = now() + interval '1 hour' where player_id = $1`, [c.id]);
  await jam(0.3);
  await H.expectError(() => c.call('api_kisah', ['aksi', 'kedai_kopi', 'cangkir']), /Tunggu senja/);
  await jam(a + 0.01);
  ok((await c.call('api_kisah', ['aksi', 'kedai_kopi', 'cangkir'])).scene === 'tamat', 'cangkir diterima di awal Senja');
  console.log('OK 0203 kisah sore');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
