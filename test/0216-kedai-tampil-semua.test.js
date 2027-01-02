// 0216: semua rupa tampil di Kedai (yang bersyarat cerita tetap terkunci), Set Penyihir Besi terbuka, gerbang KedaiTampilSemua.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const dir = path.join(__dirname, '..', 'supabase', 'migrations');
  const run = async f => { try { await H.db.exec(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { console.error('GAGAL: migrasi', f, e.message); process.exit(1); } };
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) await run(f);
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const cfg = async k => ((await one(`select value from game.config where key = $1`, [k])) || {}).value;
  ok(await cfg('KedaiTampilSemua') === '1' && await cfg('RupaSihirBesiOpen') === '1', 'bawaan terbuka');

  await H.sql(`update game.config set value = '1' where key = 'KedaiOpen'`);
  const P = await H.user('t_semua'); await P.call('api_createCharacter', ['Kapten Semua', 'merchant']);
  await H.sql(`update game.players set keping = 30000 where player_id = $1`, [P.id]);
  await H.sql(`update game.config set value = 't_semua' where key = 'FiturPenguji'`);   // gerbang mati pun berlaku untuk penguji
  const daftar = async () => (await P.call('api_kedai', ['daftar'])).kedai.items;
  const beli = async id => { try { await P.call('api_kedai', ['beli', id]); return null; } catch (x) { return x.message; } };

  const semua = (await H.sql(`select id from game.kd_items where active and rak = 'rupa' and not coalesce(req ?| array['s6', 's7', 'gm'], false)`)).map(r => r.id), rahasia = (await H.sql(`select id from game.kd_items where active and coalesce(req ?| array['s6', 's7'], false)`)).map(r => r.id), milikGm = (await H.sql(`select id from game.kd_items where active and coalesce(req ? 'gm', false)`)).map(r => r.id);
  let kd = await daftar(); const tampil = new Set(kd.map(x => x.id));
  ok(rahasia.length === 6 && rahasia.includes('bentuk_airship') && rahasia.every(id => !tampil.has(id)), 'hadiah tamat S6 (0244) dan Kapal Balon Uap (0267) tidak tampil sebelum dimiliki');
  ok(milikGm.length === 10 && milikGm.every(id => !tampil.has(id)), 'Set Sang Dalang (0286) khusus GM: tidak tampil, juga untuk penguji');
  ok(semua.every(id => tampil.has(id)), 'semua rupa tampil: kurang ' + semua.filter(id => !tampil.has(id)).join(','));
  ok(tampil.size === kd.length, 'tanpa barang ganda');
  const tersembunyi = ['aura_pasir', 'layar_surat', 'lambung_pelitur', 'lambung_pelat_keling', 'lambung_rantai', 'jejak_garis_api_jolt', 'jejak_itiak', 'panji_delapan'];
  for (const id of tersembunyi) {
    const x = kd.find(i => i.id === id);
    ok(x && x.locked && x.qty === 0, id + ' tampil terkunci');
    ok(await beli(id) !== null, id + ' tidak bisa dibeli');
  }
  const judul = ['Malam Sebelum Chafik Lahir', 'Kedai Kopi di Pulau Sudyrman', 'Surat untuk Andry', 'Tujuh Pulau, Delapan Nama'];
  ok(!judul.some(j => kd.some(x => ['jejak_itiak', 'datang_senja', 'lambang_segel', 'panji_delapan'].includes(x.id) && x.req.kisahName === j)), 'judul bab tidak ikut terkirim');
  const sets = (await P.call('api_rupa', ['status'])).rupa.sets.map(z => z.id);
  const setDb = (await H.sql(`select distinct set_id from game.kd_items where active and set_id is not null and not coalesce(req ?| array['s6', 'gm'], false)`)).map(r => r.set_id);
  ok(!sets.includes('asgardian_guard'), 'set hadiah tamat S6 tidak tampil sebelum dimiliki');
  ok(setDb.every(s => sets.includes(s)) && new Set(sets).size === sets.length, 'semua set berstatus: ' + setDb.filter(s => !sets.includes(s)).join(','));
  await H.sql(`update game.config set value = '' where key = 'FiturPenguji'`);
  ok(await beli('penghuni_algojo_baja') === null, 'Ksatria Sihir Baja bisa dibeli pemain biasa');
  await H.sql(`update game.config set value = 't_semua' where key = 'FiturPenguji'`);

  // ubahan GM tidak tertimpa saat migrasi diulang, dan gerbang bisa menyembunyikan lagi
  await H.sql(`update game.config set value = '0' where key in ('KedaiTampilSemua', 'RupaSihirBesiOpen')`);
  await run('0216-kedai-tampil-semua.sql');
  ok(await cfg('KedaiTampilSemua') === '0' && await cfg('RupaSihirBesiOpen') === '0', 'ubahan GM bertahan');
  kd = await daftar();
  ok(!kd.some(x => ['aura_pasir', 'lambung_rantai', 'jejak_itiak'].includes(x.id)), 'gerbang tertutup: kembali tersembunyi');
  console.log('OK 0216');
  process.exit(0);
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
