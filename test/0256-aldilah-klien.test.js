// Pria di Pojok (klien): standar teks kartu, sinematik terdaftar, urutan muat, dan rahasia harga berikutnya.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const baca = f => fs.readFileSync(path.join(__dirname, '..', 'web', 'src', f), 'utf8');
const skrip = f => baca(f).match(/<script>([\s\S]*)<\/script>/)[1];
const gudang = {};
const ctx = {
  console, state: null, currentPanel: null, performance: { now: () => 0 }, S5Kartu: { buka() { }, lupa() { }, aktif: () => null, menitLabel: m => m + ' menit' },
  MTFace: { npc: () => ({}), svg: () => '<svg/>' }, wrap_() { }, setTimeout: () => 0, addEventListener() { }, removeEventListener() { }, rumors_: () => ['gosip lama'],
  localStorage: { getItem: k => gudang[k] || null, setItem: (k, v) => { gudang[k] = v; }, removeItem: k => { delete gudang[k]; } },
  document: { readyState: 'loading', addEventListener() { }, getElementById: () => null, querySelector: () => null }
};
ctx.window = ctx; vm.createContext(ctx); vm.runInContext(skrip('Aldilah.html'), ctx);
const A = ctx.ALD._, polos = t => t.replace(/<[^>]+>/g, '').replace('{n}', '2.000.000');

assert.strictEqual(A.KATA.length, 4); assert.strictEqual(A.SUDAH.length, 3);
A.KATA.forEach((h, i) => { assert(h.length <= 4, 'maksimal 4 halaman: ' + i); h.forEach(t => assert(polos(t).length <= 220, 'maksimal 220 karakter: ' + t)); });
A.SUDAH.forEach(t => assert(polos(t).length <= 220));
// angka hanya datang dari server: pemain tidak pernah tahu berapa permintaan berikutnya
assert(!/500\.?000|800\.?000|2\.000\.000|2000000/.test(skrip('Aldilah.html')), 'nominal tidak ditulis di klien');
assert.strictEqual(A.KATA.filter(h => h.some(t => t.includes('{n}'))).length, 3, 'tiga permintaan memakai nominal dari server');
Object.values(A.ADEGAN).forEach(([kind, teks]) => { assert(baca('CinemaAldilah.html').includes(`MTCine.register('${kind}'`), kind + ' terdaftar'); teks.forEach(t => assert(polos(t).length <= 220)); });

// gosip: hanya sebelum ditemui, tidak di Sowtour, tidak setiap hari
const gosip = (step, kota, hari) => { ctx.state = { aldilah: { step }, city: { CityId: kota }, gameDay: hari }; return ctx.rumors_(4).includes(ctx.ALD.gosip); };
const hitung = (step, kota) => Array.from({ length: 60 }, (_, h) => gosip(step, kota, h)).filter(Boolean).length;
assert(hitung(0, 'joungjava') > 5 && hitung(0, 'joungjava') < 45, 'kadang-kadang terdengar');
assert.strictEqual(hitung(0, 'sowtour'), 0); assert.strictEqual(hitung(1, 'joungjava'), 0);
ctx.state = { city: { CityId: 'joungjava' }, gameDay: 1 }; assert.deepStrictEqual([...ctx.rumors_(4)], ['gosip lama'], 'yang tidak berhak tidak mendengar apa pun');

const idx = baca('Index.html'), di = n => idx.indexOf(`include('${n}')`);
['CinemaS5k', 'S5Kartu', 'PasirQ12', 'GosipLapau', 'Peregrin', 'S5Mare', 'CinemaAldilah'].forEach(n => assert(di(n) > 0 && di(n) < di('Aldilah'), n + ' dimuat lebih dulu'));
new vm.Script(skrip('CinemaAldilah.html'));
console.log('0256 aldilah klien: lulus');
