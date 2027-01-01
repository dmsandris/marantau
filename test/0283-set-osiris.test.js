// 0283: Set Osiris (10 rupa, 15.000) khusus penguji; lengkap = sakti; gerbang dan rantai nama set bertahan saat migrasi diulang; gambar dan kait klien ada.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const akar = path.join(__dirname, '..');
(async () => {
  const H = await require('./harness').create(), one = async (q, p) => (await H.sql(q, p))[0];
  await H.sql(`update game.config set value = '1' where key = 'KedaiOpen'`);
  await H.sql(`update game.config set value = 't_gm' where key = 'FiturPenguji'`);
  ok((await one(`select value from game.config where key = 'RupaOsirisOpen'`)).value === '0', 'gerbang awal tertutup');
  const GM = await H.user('t_gm'); await GM.call('api_createCharacter', ['Kapten Uji', 'merchant']);
  const P = await H.user('t_p'); await P.call('api_createCharacter', ['Kapten P', 'merchant']);
  await H.sql(`update game.players set keping = 16000 where player_id in ($1, $2)`, [GM.id, P.id]);
  const lihat = async U => (await U.call('api_kedai', ['daftar'])).kedai.items.filter(i => i.set === 'osiris');
  const it = await lihat(GM), slot = it.map(x => x.slot).sort().join(',');
  ok(it.length === 10 && it.reduce((s, x) => s + Number(x.price), 0) === 15000, 'sepuluh rupa, 15.000 keping: ' + it.length);
  ok(slot === 'aura,haluan,jejak,kedatangan,lambang,lambung,layar,meriam,panji,penghuni', 'satu rupa per slot: ' + slot);
  ok((await lihat(P)).length === 0, 'pemain biasa belum melihat'); await H.expectError(() => P.call('api_kedai', ['beli', 'aura_badai_pasir']), /Belum dibuka/);
  const visual = async () => (await one(`select game.kd_visual($1) as v`, [GM.id])).v;
  for (const [n, x] of it.entries()) {
    await GM.call('api_kedai', ['beli', x.id]); await GM.call('api_kedai', ['pasang', x.id]);
    const sakti = (await visual()).sakti || []; ok(sakti.includes('osiris') === (n === 9), 'sakti hanya saat lengkap: ' + (n + 1));
  }
  ok(Number((await one(`select keping from game.players where player_id = $1`, [GM.id])).keping) === 1000, 'keping terpotong 15.000');
  await H.sql(`update game.config set value = '1' where key = 'RupaOsirisOpen'`);
  for (const f of ['0231-rupa-dek-drakula-ninja.sql', '0232-set-drakula-mewah.sql', '0283-set-osiris.sql', '0283-set-osiris.sql']) await H.db.exec(fs.readFileSync(path.join(akar, 'supabase', 'migrations', f), 'utf8'));
  ok((await lihat(P)).length === 10, 'terbuka saat gerbang 1, dan migrasi yang diulang tidak menutupnya');
  const nama = await one(`select game.kd_set_name('osiris') a, game.kd_set_name('drakula') b, game.kd_set_name('christmas') c, game.kd_set_info('osiris') d`);
  ok(nama.a === 'Set Osiris' && nama.b === 'Set Drakula' && nama.c === 'Christmas Set' && /Raja Gurun/.test(nama.d), 'nama set: ' + JSON.stringify(nama));
  const klien = fs.readFileSync(path.join(akar, 'web', 'src', 'KedaiRupa.html'), 'utf8');
  for (const x of it) ok(klien.includes('.' + x.id + ' = function'), x.id + ' punya gambar');
  ok(/datang_raja_pasir: 7000/.test(klien) && klien.includes('SAKTI_U.osiris = function'), 'lama kedatangan dan kesaktian terdaftar');
  for (const n of ['raja', 'piramida', 'kobra', 'kumbang', 'kuil', 'jakal', 'badai', 'debu']) ok(fs.existsSync(path.join(akar, 'web', 'gambar', 'osiris', n + '.webp')), 'berkas gambar ' + n);
  console.log('0283-set-osiris: OK'); process.exit(0);
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
