// Event Natal dan gosip Tony: yang sudah lewat tidak tampil lagi. Menjalankan skrip asli EventKlaas.html di DOM tiruan.
// Dijaga: tombol "Tanya soal barang aneh" hilang bila 5/5 atau peti pulau itu sudah diambil; pulau tanpa peti tetap bertombol;
// penutup "cangkir kosong" sekali per kapten (penandanya ikut Buku Adegan) tanpa sapaan Cik Lili kembar;
// gosip "tamu termenung" hilang bagi yang sudah 5/5; "Laut tenang" tidak muncul selama Murka JD. Tanpa acak, jam, atau urutan.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const baca = (f) => fs.readFileSync(path.join(__dirname, '..', 'web', f), 'utf8');
const klaasSrc = baca('src/EventKlaas.html').match(/<script>([\s\S]*)<\/script>/)[1];

// ---- DOM tiruan seperlunya ----
function el(cls, teks) {
  const e = {
    className: cls || '', textContent: teks || '', style: {}, children: [], parentNode: null, innerHTML: '',
    appendChild(c) { c.parentNode = e; e.children.push(c); return c; },
    insertBefore(c, ref) { c.parentNode = e; const i = e.children.indexOf(ref); e.children.splice(i < 0 ? e.children.length : i, 0, c); return c; },
    remove() { const p = e.parentNode; if (p) p.children.splice(p.children.indexOf(e), 1); e.parentNode = null; },
    get firstChild() { return e.children[0] || null; },
    get nextSibling() { const p = e.parentNode; return p ? p.children[p.children.indexOf(e) + 1] || null : null; },
    querySelectorAll(sel) {
      if (sel === 'button') return [];
      const out = [], kelas = sel.slice(1);
      (function jalan(n) { n.children.forEach((c) => { if (c.className.split(' ').includes(kelas)) out.push(c); jalan(c); }); })(e);
      return out;
    },
    querySelector(sel) { if (sel === 'button') return e._btn || (e._btn = {}); return e.querySelectorAll(sel)[0] || null; }
  };
  return e;
}

function dunia(simpan) {
  const isi = el('modal-content'), kait = {}, kartu = [];
  const ctx = {
    console, currentPanel: 'tavern',
    localStorage: { getItem: (k) => (k in simpan ? simpan[k] : null), setItem: (k, v) => { simpan[k] = String(v); } },
    document: { getElementById: (id) => (id === 'modalContent' ? isi : null), createElement: () => el(), body: el() },
    S5Kartu: { buka: (o) => kartu.push(o), aktif: () => null, lupa: () => {} },
    MTFace: { svg: () => '', npc: () => ({}) },
    MTNet: { user: () => 'uji' },
    MTGosip: { lines: () => ['biasa1', 'biasa2', 'biasa3'] },
    MTUtil: { hashStr: () => 0 },
    npc_: () => ({ name: 'Cik Lili', title: 'Pemilik', ap: {} }),
    wrap_: (nama, fn) => { kait[nama] = fn; }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(klaasSrc, ctx);
  return {
    ctx, isi, kartu,
    // buka lapau seperti setModal_ asli: isi panel baru (judul + sapaan), lalu kait event berjalan
    lapau(kota, klaas, nama) {
      isi.children.length = 0; kartu.length = 0;
      isi.appendChild(el('ph'));
      const sapa = el('npc'); sapa.appendChild(el('npc-name', (nama || 'Cik Lili') + ' · Pemilik')); isi.appendChild(sapa);
      ctx.state = { klaas, city: { CityId: kota } };
      kait.setModal_();
      return { tombol: isi.querySelectorAll('.kl-tanya').length, sapa, wrap: isi.querySelectorAll('.kl-wrap').length };
    }
  };
}
const klaas = (o) => Object.assign({ fase: 'aktif', gosip: 3, boleh: true, temu: true, punya: [], serah: [], n: 0 }, o);
const lima = ['merah', 'biru', 'hitam', 'hijau', 'emas'];

// ---- tombol tanya ----
let d = dunia({});
assert.strictEqual(d.lapau('sunda_empire', klaas()).tombol, 1, 'belum punya peti: bertombol');
assert.strictEqual(d.lapau('toogood', klaas({ serah: ['merah'], n: 1 })).tombol, 1, 'pulau tanpa peti, belum 5/5: tetap bertombol');
assert.strictEqual(d.lapau('sunda_empire', klaas({ punya: ['merah'] })).tombol, 0, 'peti merah di palka: tombol Sunda hilang');
assert.strictEqual(d.lapau('skitraw', klaas({ serah: ['biru'], n: 1 })).tombol, 0, 'peti biru sudah diserahkan: tombol Skitraw hilang');
assert.strictEqual(d.lapau('sunda_empire', klaas({ serah: ['biru'], n: 1 })).tombol, 1, 'peti lain selesai: Sunda masih bertombol');
const tamat = d.lapau('toogood', klaas({ serah: lima, n: 5 }));
assert.strictEqual(tamat.tombol, 0, '5/5: tombol hilang di semua pulau');
assert.strictEqual(tamat.wrap, 0, '5/5: tidak ada wadah kosong di lapau');
assert.strictEqual(d.lapau('toogood', klaas({ fase: 'selesai' })).tombol, 0, 'event berakhir: tombol hilang');

// ---- penutup "cangkir kosong" sekali ----
const simpan = {};
d = dunia(simpan);
const s5 = klaas({ serah: lima, n: 5 });
let r = d.lapau('gading_island', s5);
assert.deepStrictEqual(d.kartu.map((k) => k.id), ['kl-kosong'], 'kunjungan pertama: kartu penutup');
assert.strictEqual(r.sapa.style.display, 'none', 'sapaan Cik Lili tidak menumpuk di bawah kartunya');
d.lapau('gading_island', s5);
assert.strictEqual(d.kartu.length, 1, 'belum ditekan Tutup: kartu masih boleh tampil');
r = d.lapau('gading_island', s5);
d.kartu[0].onTutup();
assert.strictEqual(r.sapa.style.display, '', 'sesudah Tutup sapaan biasa kembali');
assert.strictEqual(simpan['mt_seen_klaas_kosong:uji'], '1', 'penanda tersimpan');
r = d.lapau('gading_island', s5);
assert.strictEqual(d.kartu.length, 0, 'kunjungan berikutnya: tanpa kartu penutup');
assert.strictEqual(r.wrap, 0, 'tanpa wadah kosong');
assert.notStrictEqual(r.sapa.style.display, 'none', 'sapaan biasa tampil');
const SEEN_RE = new RegExp(baca('mt-supabase.js').match(/var SEEN_RE = \/(.*)\/;/)[1]);
assert.ok(SEEN_RE.test('mt_seen_klaas_kosong:uji'), 'penanda ikut dicadangkan ke server (HP dan PC sama)');

// ---- gosip Klaas ----
d = dunia({});
const gosip = (s) => { d.ctx.state = { klaas: s }; return Array.from(d.ctx.MTGosip.lines('toogood')); };
assert.ok(gosip(klaas())[0].includes('Rumah Mahjong'), 'belum 5/5: gosip tamu masih ada');
assert.deepStrictEqual(gosip(klaas({ serah: lima, n: 5 })), ['biasa1', 'biasa2', 'biasa3'], '5/5: gosip tamu hilang, gosip biasa utuh');
assert.ok(gosip(klaas({ gosip: 4, serah: lima, n: 5 }))[0].includes('lonceng'), 'gosip penutup (25 Des) tetap ada');

// ---- gosip Tony selama Murka JD ----
const tony = baca('src/TonyHunt.html');
const fungsi = (nama) => {
  const awal = tony.indexOf('\n  function ' + nama + '(');
  assert.ok(awal >= 0, 'fungsi ' + nama + ' ada');
  const garis = tony.slice(awal + 1, tony.indexOf('\n', awal + 1));
  return garis.trim().endsWith('}') ? garis : tony.slice(awal, tony.indexOf('\n  }\n', awal) + 5);
};
function kabar(jd, s) {
  const ctx = { state: { jd }, st: () => s, hartaText: () => '1 gold' };
  ctx.window = ctx;
  vm.createContext(ctx);
  return Array.from(vm.runInContext(fungsi('jdBerjalan') + '\n' + fungsi('kabarLines') + '\nkabarLines();', ctx));
}
const tenang = (l) => l.some((x) => x.startsWith('Laut tenang'));
assert.ok(tenang(kabar(null, { harta: 0 })), 'tanpa event: "Laut tenang" seperti biasa');
['gosipA', 'gosipB', 'cegat1', 'serbu', 'tenang', 'gelanggang'].forEach((fase) => {
  assert.ok(!tenang(kabar({ fase }, { harta: 0 })), fase + ': tanpa "Laut tenang"');
});
assert.ok(tenang(kabar({ fase: 'selesai' }, { harta: 0 })), 'event selesai: kembali biasa');
assert.ok(kabar({ fase: 'gosipB' }, { harta: 0, open: true }).some((x) => x.includes('Papan Armada')), 'ajakan Perburuan Tony tetap ada');

console.log('0184 kartu basi Klaas & gosip Tony: lulus');
