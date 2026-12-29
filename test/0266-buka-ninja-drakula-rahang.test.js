// 0266: Set Ninja Bulan, Set Drakula, dan Rahang Palung terbuka untuk semua pemain; gerbang yang ditutup GM tidak tertimpa saat migrasi diulang.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  await H.sql(`update game.config set value = '1' where key = 'KedaiOpen'`);
  await H.sql(`update game.config set value = '' where key = 'FiturPenguji'`);
  const P = await H.user('t_p'); await P.call('api_createCharacter', ['Kapten P', 'merchant']);
  const kelompok = async () => {
    const it = (await P.call('api_kedai', ['daftar'])).kedai.items, jum = a => a.reduce((s, x) => s + Number(x.price), 0);
    const n = it.filter(x => x.set === 'ninja_bulan'), d = it.filter(x => x.set === 'drakula'), r = it.filter(x => x.id === 'bentuk_rahang');
    return [n.length, jum(n), d.length, jum(d), r.length, jum(r)].join(',');
  };
  const buka = '8,13500,9,15000,1,15000';
  ok(await kelompok() === buka, 'terbuka untuk pemain biasa: ' + await kelompok());
  for (const id of ['lambung_ninja_bulan', 'layar_sayap_malam', 'bentuk_rahang']) {
    await H.sql(`update game.players set keping = 20000 where player_id = $1`, [P.id]);
    await P.call('api_kedai', ['beli', id]); await P.call('api_kedai', ['pasang', id]);
  }
  const sisa = (await H.sql(`select keping from game.players where player_id = $1`, [P.id]))[0].keping;
  ok(Number(sisa) === 5000, 'keping terpotong sesuai harga: ' + sisa);
  await H.sql(`update game.config set value = '0' where key in ('RupaNinjaOpen', 'RupaDrakulaOpen', 'RupaRahangOpen')`);
  await H.db.exec(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0266-buka-ninja-drakula-rahang.sql'), 'utf8'));
  const tutup = (await H.sql(`select count(*)::int as n from game.config where key in ('RupaNinjaOpen', 'RupaDrakulaOpen', 'RupaRahangOpen') and value = '0'`))[0].n;
  ok(tutup === 3, 'migrasi yang diulang tidak membuka gerbang yang ditutup GM: ' + tutup);
  console.log('0266-buka-ninja-drakula-rahang: OK'); process.exit(0);
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
