// 0257: Aula Madu dan tiga kitab GOD dibuka sekali; Saga 6 tetap tertutup; saklar GM tidak tertimpa deploy berikutnya.
// Klien: sampan Dotty di peta hanya digambar di tiga pulau gilirannya dan mengikuti data server.
const assert = require('assert'), fs = require('fs'), path = require('path');
(async () => {
  const H = await require('./harness').create();
  const cfg = async k => (await H.sql('select game.cfg($1) v', [k]))[0].v;
  const gerbang = async () => Object.fromEntries(await Promise.all(['AsLapauOpen', 'SkRak3Open', 'S6aOpen', 'S6bOpen'].map(async k => [k, await cfg(k)])));
  assert.deepStrictEqual(await gerbang(), { AsLapauOpen: '1', SkRak3Open: '1', S6aOpen: '0', S6bOpen: '0' }, 'dibuka, kecuali Saga 6');
  await H.sql(`select game.cfg_set('AsLapauOpen', '0'), game.cfg_set('SkRak3Open', '0')`);   // GM menutup lagi
  const dir = path.join(__dirname, '..', 'supabase', 'migrations');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) await H.db.exec(fs.readFileSync(path.join(dir, f), 'utf8'));
  assert.deepStrictEqual(await gerbang(), { AsLapauOpen: '0', SkRak3Open: '0', S6aOpen: '0', S6bOpen: '0' }, 'pilihan GM bertahan sesudah deploy');

  const src = f => fs.readFileSync(path.join(__dirname, '..', 'web', 'src', f), 'utf8');
  const giliran = [];   // pulau giliran Dotty menurut server, tiga hari game berturut-turut
  for (let d = 0; d < 3; d++) {
    await H.sql(`select game.cfg_set('WorldStartTimestamp', (game.now_ms() - ($1::numeric * game.cfg_num('GameDayLengthRealMinutes', 60) * 60000)::bigint)::text)`, [30.5 + d]);
    giliran.push((await H.sql('select game.as_dotty_kota() k'))[0].k);
  }
  const peta = src('S5Peta.html'), tempat = new Function('return ' + /var SAMPAN = (\{[^}]*\})/.exec(peta)[1])();
  assert.deepStrictEqual(Object.keys(tempat).sort(), giliran.sort(), 'peta punya tempat sampan di setiap pulau giliran Dotty');
  assert(/dotty: window\.AsH \? AsH\.dottyDi\(\)/.test(src('S5Seberang.html')), 'peta menerima letak Dotty dari server');
  console.log('OK 0257 asgard buka');
  process.exit(0);
})().catch(e => { console.error('GAGAL:', e.stack || e); process.exit(1); });
