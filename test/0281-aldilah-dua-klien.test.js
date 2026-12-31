// Pria di Pojok bagian kedua (klien): standar teks kartu, sinematik terdaftar, urutan muat, dan waktu kembali yang tidak boleh disebut.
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
ctx.window = ctx; vm.createContext(ctx); vm.runInContext(skrip('Aldilah.html'), ctx); vm.runInContext(skrip('Aldilah2.html'), ctx);
const A = ctx.ALD2._, polos = t => t.replace(/<[^>]+>/g, '').replace('{n}', '1.500.000').replace('{p}', 'Lambung Berlapis Garam Sudyrman');

const hal = (h, n) => { assert(h.length <= 4, 'maksimal 4 halaman: ' + n); h.forEach(t => assert(polos(t).length <= 220, 'maksimal 220 karakter: ' + t)); };
assert.strictEqual(A.KATA.length, 3); A.KATA.forEach(hal); A.KOSONG.forEach(hal);
[A.SUDAH, A.NANTI, A.LIRIK, [A.KEMBALIKAN]].forEach(k => k.forEach(t => assert(polos(t).length <= 220, t)));
Object.values(A.TEMPAT).forEach(q => [q.ada, q.habis].forEach(t => assert(polos(t).length <= 220)));
assert.strictEqual(A.KOSONG.length, 6, 'satu cerita untuk hari 0 sampai 5');
assert(!/1\.?500\.?000|500\.000|menitLabel|kembali_/.test(skrip('Aldilah2.html')), 'nominal dan sisa waktu tidak ada di klien');
Object.values(A.ADEGAN).forEach(([kind, teks]) => { assert(baca('CinemaAldilah2.html').includes(`MTCine.register('${kind}'`), kind + ' terdaftar'); teks.forEach(t => assert(polos(t).length <= 220)); });

// gosip mengikuti langkah: belum ditemui, menghilang, kembali, siap
const G = ctx.ALD2.gosip, dengar = (s, kota, hari) => { ctx.state = { aldilah2: s, city: { CityId: kota }, gameDay: hari }; return ctx.rumors_(4)[0]; };
const semua = (s, kota) => Array.from({ length: 60 }, (_, h) => dengar(s, kota, h));
const temui = semua({ step: 0, siap: true }, 'joungjava').filter(x => x === G.temui).length; assert(temui > 5 && temui < 45, 'kadang-kadang');
const hilang = semua({ step: 1, siap: false, absen: 1 }, 'joungjava'); assert(hilang.some(x => G.hilang.includes(x)) && !hilang.includes(G.kembali) && !hilang.includes(G.temui));
assert(semua({ step: 1, siap: true }, 'joungjava').every(x => x === G.kembali), 'kabar kembalinya selalu terdengar');
assert(semua({ step: 2, siap: true }, 'joungjava').every(x => x === G.siap));
[{ step: 0, siap: true }, { step: 1, siap: true }].forEach(s => assert(semua(s, 'gading_island').every(x => x === 'gosip lama'), 'tidak di Gading sendiri'));
assert(semua(undefined, 'joungjava').every(x => x === 'gosip lama'), 'yang tidak berhak tidak mendengar apa pun');

const idx = baca('Index.html'), di = n => idx.indexOf(`include('${n}')`);
['CinemaAldilah', 'Aldilah', 'CinemaAldilah2'].forEach(n => assert(di(n) > 0 && di(n) < di('Aldilah2'), n + ' dimuat lebih dulu'));
new vm.Script(skrip('CinemaAldilah2.html'));
console.log('0281 aldilah dua klien: lulus');
