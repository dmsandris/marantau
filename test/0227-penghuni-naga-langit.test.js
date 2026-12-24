// 0227: Penghuni Naga Langit — 6 naga 2.500 keping, tertutup untuk pemain biasa sampai GM membuka, bisa dibeli dan dipakai; gambar tersedia.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const ID = ['hitam', 'biru', 'merah', 'merah_emas', 'hitam_emas', 'perak_biru'].map(x => 'penghuni_naga_' + x);
(async () => {
  const H = await require('./harness').create();
  await H.sql(`update game.config set value = '1' where key = 'KedaiOpen'`);
  const P = await H.user('t_p'); await P.call('api_createCharacter', ['Kapten P', 'merchant']);
  await H.sql(`update game.players set keping = 3000 where player_id = $1`, [P.id]);
  const daftar = async () => (await P.call('api_kedai', ['daftar'])).kedai.items.filter(i => ID.includes(i.id));
  ok((await daftar()).length === 0, 'gerbang tertutup: pemain biasa belum melihat naga');
  await H.expectError(() => P.call('api_kedai', ['beli', 'penghuni_naga_merah_emas']), /./);
  await H.sql(`update game.config set value = '1' where key = 'RupaNagaLangitOpen'`);
  const x = await daftar();
  ok(x.length === 6 && x.every(i => i.slot === 'penghuni' && Number(i.price) === 2500), 'GM membuka: 6 naga 2.500 keping: ' + x.map(i => i.id + ':' + i.price));
  ok(x.find(i => i.id === 'penghuni_naga_merah_emas').name === 'Shenlong Merah Biru Emas', 'nama Shenlong');
  await P.call('api_kedai', ['beli', 'penghuni_naga_merah_emas']);
  await P.call('api_kedai', ['pasang', 'penghuni_naga_merah_emas']);
  const sisa = (await H.sql(`select keping from game.players where player_id = $1`, [P.id]))[0].keping;
  ok(Number(sisa) === 500, 'keping terpotong 2.500: ' + sisa);
  const v = (await H.sql(`select game.kd_visual($1) as v`, [P.id]))[0].v;
  ok(v && v.penghuni === 'penghuni_naga_merah_emas', 'terpasang di kapal: ' + JSON.stringify(v));
  await H.db.exec(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0227-penghuni-naga-langit.sql'), 'utf8'));
  ok((await H.sql(`select value from game.config where key = 'RupaNagaLangitOpen'`))[0].value === '1', 'ubahan GM bertahan saat migrasi diulang');
  ok(['eropa_hitam', 'eropa_biru', 'eropa_merah', 'timur_merah', 'timur_hitam', 'timur_perak', 'napas', 'napas_merah'].every(n => fs.existsSync(path.join(__dirname, '..', 'web', 'gambar', 'naga', n + '.webp'))), 'berkas gambar ada');
  console.log('0227-penghuni-naga-langit: OK'); process.exit(0);
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
