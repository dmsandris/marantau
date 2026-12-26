// Kartu penutup quest lama: tampil pada satu kunjungan, sesudah itu tidak lagi. Menjalankan skrip asli PenutupSekali.html.
// Tanpa acak, jam, atau urutan.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const baca = (f) => fs.readFileSync(path.join(__dirname, '..', 'web', f), 'utf8');
const skrip = baca('src/PenutupSekali.html').match(/<script>([\s\S]*)<\/script>/)[1];

function dunia(simpan, user) {
  let kait, amati, buka = true;
  const ctx = {
    currentPanel: 'library', state: { city: { CityId: 'ikn' } },
    localStorage: { getItem: (k) => (k in simpan ? simpan[k] : null), setItem: (k, v) => { simpan[k] = String(v); } },
    document: { getElementById: () => ({ classList: { contains: () => buka } }) },
    MutationObserver: function (fn) { amati = fn; this.observe = () => {}; },
    MTNet: { user: () => user },
    wrap_: (n, fn) => { kait = fn; }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(skrip, ctx);
  return {
    P: ctx.MTPenutup,
    ke(panel, kota) { ctx.currentPanel = panel; ctx.state.city.CityId = kota; buka = true; kait(); },
    tutup() { buka = false; amati(); buka = true; }
  };
}

const simpan = {};
let d = dunia(simpan, 'uji');
d.ke('library', 'ikn');
assert.strictEqual(d.P.boleh('surat_ikn'), true, 'kunjungan pertama tampil');
d.ke('library', 'ikn');
assert.strictEqual(d.P.boleh('surat_ikn'), true, 'panel digambar ulang saat masih terbuka: tetap tampil');
d.tutup(); d.ke('library', 'ikn');
assert.strictEqual(d.P.boleh('surat_ikn'), false, 'sesudah ditutup: tidak tampil lagi');
d.ke('library', 'toogood');
assert.strictEqual(d.P.boleh('surat_toogood'), true, 'pulau lain masih dapat sekali');
d.ke('bank', 'toogood'); d.ke('library', 'toogood');
assert.strictEqual(d.P.boleh('surat_toogood'), false, 'pindah panel lalu kembali: tidak tampil lagi');
d = dunia(simpan, 'uji'); d.ke('library', 'ikn');
assert.strictEqual(d.P.boleh('surat_ikn'), false, 'muat ulang game: tetap tidak tampil');
d = dunia(simpan, 'lain'); d.ke('library', 'ikn');
assert.strictEqual(d.P.boleh('surat_ikn'), true, 'kapten lain punya penanda sendiri');
d = dunia(simpan, ''); d.ke('library', 'ikn');
assert.strictEqual(d.P.boleh('surat_ikn'), true, 'nama belum ada: tampil, tanpa menandai');

const re = new RegExp(baca('mt-supabase.js').match(/var SEEN_RE = \/(.*)\/;/)[1]);
assert.ok(Object.keys(simpan).every((k) => re.test(k)), 'semua penanda ikut dicadangkan ke server');
const idx = baca('src/Index.html');
['Duneks', 'Rekening', 'SuratPulang'].forEach((m) => {
  assert.ok(idx.indexOf("include('PenutupSekali')") < idx.indexOf("include('" + m + "')"), 'dimuat sebelum ' + m);
  assert.ok(baca('src/' + m + '.html').includes('MTPenutup.boleh('), m + ' memakai penutup sekali');
});
console.log('0240 penutup sekali: lulus');
