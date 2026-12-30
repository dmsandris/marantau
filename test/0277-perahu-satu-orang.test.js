// 0277: empat perahu satu orang tertutup untuk umum (penguji saja), tiap gerbang membuka satu perahu, ubahan GM bertahan; gambar dan ukurannya tersedia.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const akar = path.join(__dirname, '..');
(async () => {
  const H = await require('./harness').create();
  await H.sql(`update game.config set value = '1' where key = 'KedaiOpen'`);
  await H.sql(`update game.config set value = 't_gm' where key = 'FiturPenguji'`);
  const DAFTAR = { bentuk_gondola: [6000, 'RupaGondolaOpen', 'gerhana'], bentuk_sandeq: [6000, 'RupaSandeqOpen', 'sandeq'], bentuk_gagak: [7500, 'RupaGagakOpen', 'gagak'], bentuk_jet: [7500, 'RupaJetOpen', 'jet'] }, ids = Object.keys(DAFTAR);
  for (const id of ids) ok((await H.sql(`select value from game.config where key = $1`, [DAFTAR[id][1]]))[0].value === '0', 'gerbang awal tertutup: ' + id);
  const GM = await H.user('t_gm'); await GM.call('api_createCharacter', ['Kapten Uji', 'merchant']);
  const P = await H.user('t_p'); await P.call('api_createCharacter', ['Kapten P', 'merchant']);
  await H.sql(`update game.players set keping = 30000 where player_id in ($1, $2)`, [GM.id, P.id]);
  const lihat = async U => (await U.call('api_kedai', ['daftar'])).kedai.items.filter(i => ids.includes(i.id));
  const gm = await lihat(GM);
  ok(gm.length === 4 && gm.every(x => x.slot === 'bentuk' && Number(x.price) === DAFTAR[x.id][0]), 'penguji melihat keempatnya: ' + JSON.stringify(gm.map(x => [x.id, x.price])));
  ok((await lihat(P)).length === 0, 'pemain biasa belum melihat');
  for (const id of ids) await H.expectError(() => P.call('api_kedai', ['beli', id]), /Belum dibuka/);
  for (const id of ids) {
    await GM.call('api_kedai', ['beli', id]); await GM.call('api_kedai', ['pasang', id]);
    const v = (await H.sql(`select game.kd_visual($1) as v`, [GM.id]))[0].v; ok(v && v.bentuk === id, 'terpasang di kapal penguji: ' + JSON.stringify(v));
  }
  ok(Number((await H.sql(`select keping from game.players where player_id = $1`, [GM.id]))[0].keping) === 3000, 'keping terpotong 27.000');
  await H.sql(`update game.config set value = '1' where key = 'RupaJetOpen'`);
  await H.db.exec(fs.readFileSync(path.join(akar, 'supabase', 'migrations', '0277-perahu-satu-orang.sql'), 'utf8'));
  const p = await lihat(P); ok(p.length === 1 && p[0].id === 'bentuk_jet', 'satu gerbang membuka satu perahu dan bertahan saat migrasi diulang: ' + JSON.stringify(p.map(x => x.id)));
  await P.call('api_kedai', ['beli', 'bentuk_jet']);
  const klien = fs.readFileSync(path.join(akar, 'web', 'src', 'KedaiRupa.html'), 'utf8');
  for (const id of ids) {
    ok(klien.includes('BENTUK.' + id + ' = function') && new RegExp(id + ': \\{ bentang: \\[').test(klien), id + ' punya gambar dan ukuran');
    ok(fs.existsSync(path.join(akar, 'web', 'gambar', 'perahu', DAFTAR[id][2] + '.webp')), 'berkas gambar ' + id);
  }
  console.log('0277-perahu-satu-orang: OK'); process.exit(0);
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
