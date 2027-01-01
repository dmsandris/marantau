// 0282 Hemat gambar (HP panas): gerbang HematGambar (uji/1/0), saklar hanya GM, dan klien hanya berhenti menggambar
// bila layar penutup benar-benar pekat dan seluas layar.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const akar = path.join(__dirname, '..'), baca = (f) => fs.readFileSync(path.join(akar, f), 'utf8');

function klien(sentuh) {
  const d = { el: [] };
  const badan = {};
  const w = {
    innerWidth: 360, innerHeight: 740, matchMedia: () => ({ matches: sentuh }), setTimeout: () => 0,
    localStorage: { getItem: () => null, setItem: () => {} },
    getComputedStyle: (e) => Object.assign({ display: 'block', visibility: 'visible', opacity: '1', clipPath: 'none', maskImage: 'none', backgroundColor: 'rgb(5, 6, 10)' }, e.gaya),
    document: { readyState: 'complete', getElementById: () => null, querySelector: () => null, querySelectorAll: () => d.el }
  };
  w.window = w; vm.createContext(w);
  vm.runInContext(baca('web/src/HematGambar.html').match(/<script>([\s\S]*?)<\/script>/)[1], w);
  d.api = w.MTHemat;
  d.lapis = (gaya, kotak, isi) => ({ gaya, parentNode: w.document.body = w.document.body || badan, contains: (c) => c === isi, getBoundingClientRect: () => Object.assign({ left: 0, top: 0, right: 360, bottom: 740 }, kotak) });
  return d;
}

{ // klien: mati = tidak mengubah apa pun; nyala = batas hanya di layar sentuh
  const hp = klien(true), pc = klien(false), cv = {};
  hp.el = [hp.lapis()]; assert.strictEqual(hp.api.batas(), 0); assert.strictEqual(hp.api.tertutup(cv), false);
  hp.api.pasang(true); pc.api.pasang(true);
  assert.strictEqual(hp.api.batas(), 1000 / 30); assert.strictEqual(pc.api.batas(), 0);
  assert.strictEqual(hp.api.tertutup(cv), true);
  // memudar, tembus pandang, tidak seluas layar, berpotongan, atau memuat kanvas itu sendiri: pelabuhan tetap digambar
  for (const [nama, l] of [['memudar', hp.lapis({ opacity: '0.5' })], ['tembus', hp.lapis({ backgroundColor: 'rgba(5, 6, 10, 0.78)' })],
    ['bening', hp.lapis({ backgroundColor: 'rgba(0, 0, 0, 0)' })], ['sembunyi', hp.lapis({ visibility: 'hidden' })],
    ['sebagian', hp.lapis({}, { top: 200 })], ['potong', hp.lapis({ clipPath: 'circle(10%)' })], ['pemilik kanvas', hp.lapis({}, {}, cv)]]) {
    hp.el = [l]; assert.strictEqual(hp.api.tertutup(cv), false, nama);
  }
}

(async () => {
  const H = await require('./harness').create();
  const kapten = async (n) => { const u = await H.user(n); await u.call('api_createCharacter', ['Kapten ' + n, 'merchant']); return u; };
  const A = await kapten('hg_biasa'), U = await kapten('hg_uji'), G = await kapten('hg_gm');
  await H.sql(`select game.cfg_set('FiturPenguji', 'hg_uji')`);
  await H.sql(`select game.cfg_set('GmUsernames', 'hg_gm')`);
  const baca282 = (u) => u.call('api_klienSetelan', []);

  assert.deepStrictEqual(await baca282(A), { hemat: false });
  assert.deepStrictEqual(await baca282(U), { hemat: true });
  assert.deepStrictEqual(await baca282(G), { hemat: true, mode: 'uji' });
  await H.expectError(() => A.call('api_klienSetelan', ['atur', '1']), /Aksi tidak dikenal/);
  await H.expectError(() => U.call('api_klienSetelan', ['atur', '1']), /Aksi tidak dikenal/);
  await H.expectError(() => G.call('api_klienSetelan', ['atur', 'ya']), /Aksi tidak dikenal/);

  assert.deepStrictEqual(await G.call('api_klienSetelan', ['atur', '1']), { hemat: true, mode: '1' });
  assert.deepStrictEqual(await baca282(A), { hemat: true });
  await G.call('api_klienSetelan', ['atur', '0']);
  for (const u of [A, U]) assert.deepStrictEqual(await baca282(u), { hemat: false });

  const izin = (await H.sql(`select game.s5_rpc_izin('api_klienSetelan') a, game.s5_rpc_izin('api_s7') b, game.s5_rpc_izin('api_buy') c`))[0];
  assert.deepStrictEqual(izin, { a: true, b: true, c: false });
  console.log('OK 0282: hemat gambar');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
