// 0265: Bentuk Kapal Rahang Palung — 15.000 keping, tertutup untuk umum (penguji saja) sampai RupaRahangOpen = 1; ubahan GM bertahan; gambar tersedia.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  await H.sql(`update game.config set value = '1' where key = 'KedaiOpen'`);
  await H.sql(`update game.config set value = 't_gm' where key = 'FiturPenguji'`);
  await H.sql(`update game.config set value = '0' where key = 'RupaRahangOpen'`);
  const GM = await H.user('t_gm'); await GM.call('api_createCharacter', ['Kapten Uji', 'merchant']);
  const P = await H.user('t_p'); await P.call('api_createCharacter', ['Kapten P', 'merchant']);
  await H.sql(`update game.players set keping = 16000 where player_id in ($1, $2)`, [GM.id, P.id]);
  const lihat = async U => (await U.call('api_kedai', ['daftar'])).kedai.items.find(i => i.id === 'bentuk_rahang');
  const x = await lihat(GM);
  ok(x && x.slot === 'bentuk' && x.name === 'Rahang Palung' && Number(x.price) === 15000, 'penguji melihat Rahang Palung 15.000: ' + JSON.stringify(x));
  ok(!(await lihat(P)), 'pemain biasa belum melihat');
  await H.expectError(() => P.call('api_kedai', ['beli', 'bentuk_rahang']), /Belum dibuka/);
  await H.sql(`update game.config set value = '1' where key = 'RupaRahangOpen'`);
  await H.db.exec(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0265-bentuk-rahang-palung.sql'), 'utf8'));
  ok(await lihat(P), 'dibuka GM: terlihat semua, bertahan saat migrasi diulang');
  await P.call('api_kedai', ['beli', 'bentuk_rahang']); await P.call('api_kedai', ['pasang', 'bentuk_rahang']);
  const sisa = (await H.sql(`select keping from game.players where player_id = $1`, [P.id]))[0].keping;
  ok(Number(sisa) === 1000, 'keping terpotong 15.000: ' + sisa);
  const v = (await H.sql(`select game.kd_visual($1) as v`, [P.id]))[0].v;
  ok(v && v.bentuk === 'bentuk_rahang', 'terpasang di kapal: ' + JSON.stringify(v));
  ok(fs.readFileSync(path.join(__dirname, '..', 'web', 'src', 'KedaiRupa.html'), 'utf8').includes('BENTUK.bentuk_rahang = '), 'punya gambar');
  ok(['badan', 'tiang', 'atas', 'bawah', 'mangsa', 'awak_a', 'awak_b', 'arwah', 'tangan'].every(n => fs.existsSync(path.join(__dirname, '..', 'web', 'gambar', 'rahang', n + '.webp'))), 'berkas gambar ada');
  console.log('0265-bentuk-rahang-palung: OK'); process.exit(0);
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
