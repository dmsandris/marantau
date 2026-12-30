// 0275: rupa lucu (3 penghuni, 3 aura) terbuka untuk semua pemain, bisa dibeli dan dipasang; gerbang yang ditutup GM bertahan; gambar tersedia.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const akar = path.join(__dirname, '..');
(async () => {
  const H = await require('./harness').create();
  await H.sql(`update game.config set value = '1' where key = 'KedaiOpen'`);
  await H.sql(`update game.config set value = '' where key = 'FiturPenguji'`);
  const P = await H.user('t_p'); await P.call('api_createCharacter', ['Kapten P', 'merchant']);
  await H.sql(`update game.players set keping = 13000 where player_id = $1`, [P.id]);
  const HARGA = { penghuni_kapibara: 2500, penghuni_bebek_baris: 2500, penghuni_berang_kembar: 2500, aura_kupu_kupu: 1800, aura_awan_permen: 1800, aura_surat_cinta: 1800 }, ids = Object.keys(HARGA);
  const lihat = async () => (await P.call('api_kedai', ['daftar'])).kedai.items.filter(x => ids.includes(x.id));
  const ada = await lihat();
  ok(ada.length === 6 && ada.every(x => Number(x.price) === HARGA[x.id] && x.slot === x.id.split('_')[0]), 'enam rupa terlihat pemain biasa: ' + JSON.stringify(ada.map(x => [x.id, x.price, x.slot])));
  for (const id of ids) { await P.call('api_kedai', ['beli', id]); await P.call('api_kedai', ['pasang', id]); }
  const sisa = (await H.sql(`select keping from game.players where player_id = $1`, [P.id]))[0].keping;
  ok(Number(sisa) === 100, 'keping terpotong 12.900: ' + sisa);
  const v = (await H.sql(`select game.kd_visual($1) as v`, [P.id]))[0].v;
  ok(v && v.penghuni === 'penghuni_berang_kembar' && v.aura === 'aura_surat_cinta', 'terpasang di kapal: ' + JSON.stringify(v));
  await H.sql(`update game.config set value = '0' where key = 'RupaLucuOpen'`);
  await H.db.exec(fs.readFileSync(path.join(akar, 'supabase', 'migrations', '0275-rupa-lucu.sql'), 'utf8'));
  ok((await H.sql(`select value from game.config where key = 'RupaLucuOpen'`))[0].value === '0', 'migrasi yang diulang tidak membuka gerbang yang ditutup GM');
  const klien = fs.readFileSync(path.join(akar, 'web', 'src', 'KedaiRupa.html'), 'utf8');
  for (const id of ids) ok(klien.includes('.' + id + ' = function'), id + ' punya gambar');
  for (const n of ['kapibara', 'jeruk', 'induk', 'anak', 'berang_a', 'berang_b', 'kerang', 'hati', 'kupu', 'awan', 'permen', 'amplop', 'sayap']) ok(fs.existsSync(path.join(akar, 'web', 'gambar', 'lucu', n + '.webp')), 'berkas gambar ' + n);
  console.log('0275-rupa-lucu: OK'); process.exit(0);
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
