// Mencari Dua Belas Bulan (klien): menjalankan skrip asli Bulan.html pada DOM kecil, jam, dan server tiruan. Teka-teki di sini PALSU.
// Bukti utama: begitu event berakhir, tidak ada satu pun tombol, kartu, gosip, atau penanda yang tersisa.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const baca = f => fs.readFileSync(path.join(__dirname, '..', 'web', 'src', f), 'utf8');
const skrip = f => baca(f).match(/<script>([\s\S]*)<\/script>/)[1];
const MULAI = 1000000000, MENIT = 60000, SELESAI = MULAI + 600 * MENIT;

/* ---------- DOM kecil: cukup untuk innerHTML sederhana dan pemilih kelas, id, tag, atribut, keturunan ---------- */
const VOID = /^(input|br|path|circle)$/;
class El {
  constructor(tag) { this.tag = tag; this.attr = {}; this.anak = []; this.parentNode = null; this.dengar = {}; this.offsetHeight = 100; const v = {}; this.style = { setProperty: (k, x) => { v[k] = x; }, removeProperty: k => { delete v[k]; }, v }; }
  get children() { return this.anak.filter(x => x instanceof El); } get firstChild() { return this.anak[0] || null; } get nextSibling() { const p = this.parentNode; return p ? p.anak[p.anak.indexOf(this) + 1] || null : null; }
  get className() { return this.attr.class || ''; } set className(v) { this.attr.class = v; } get id() { return this.attr.id || ''; }
  get classList() { const e = this, s = () => new Set(e.className.split(/\s+/).filter(Boolean)), t = x => { e.className = [...x].join(' '); }; return { contains: k => s().has(k), add: k => { const x = s(); x.add(k); t(x); }, remove: k => { const x = s(); x.delete(k); t(x); }, toggle: (k, v) => { const x = s(); if (v) x.add(k); else x.delete(k); t(x); } }; }
  getAttribute(k) { return k in this.attr ? this.attr[k] : null; } setAttribute(k, v) { this.attr[k] = String(v); }
  remove() { if (this.parentNode) { this.parentNode.anak = this.parentNode.anak.filter(x => x !== this); this.parentNode = null; } }
  insertBefore(e, r) { e.remove(); const i = r ? this.anak.indexOf(r) : this.anak.length; this.anak.splice(i < 0 ? this.anak.length : i, 0, e); e.parentNode = this; return e; } appendChild(e) { return this.insertBefore(e, null); }
  addEventListener(k, f) { this.dengar[k] = f; } klik() { if (!this.disabled) (this.onclick || this.dengar.click)({ preventDefault() { } }); }
  get textContent() { return this.anak.map(x => x instanceof El ? x.textContent : x).join(''); } set textContent(v) { this.anak = [String(v)]; }
  set innerHTML(h) { this.anak = []; let di = this; for (const m of h.matchAll(/<\/(\w+)>|<(\w+)((?:\s+[\w-]+(?:="[^"]*")?)*)\s*\/?>|([^<]+)/g)) {
    if (m[1]) { if (!VOID.test(m[1])) di = di.parentNode; } else if (m[2]) { const e = new El(m[2]); for (const a of m[3].matchAll(/([\w-]+)(?:="([^"]*)")?/g)) e.attr[a[1]] = a[2] || ''; di.appendChild(e); if (!VOID.test(m[2])) di = e; } else di.anak.push(m[4].replace(/&ldquo;|&rdquo;/g, '"')); } }
  contains(e) { return e === this || this.semua().includes(e); }
  semua() { return this.children.flatMap(x => [x, ...x.semua()]); }
  cocok(s) { const m = s.match(/^(\w+)?((?:[.#][\w-]+)*)(?:\[([\w-]+)\])?$/); return (!m[1] || m[1] === this.tag) && (m[2].match(/[.#][\w-]+/g) || []).every(x => x[0] === '#' ? this.id === x.slice(1) : this.classList.contains(x.slice(1))) && (!m[3] || m[3] in this.attr); }
  querySelectorAll(q) { return this.semua().filter(e => q.split(',').some(s => { const r = s.trim().split(/\s+/).reverse(); if (!e.cocok(r[0])) return false; let p = e.parentNode; for (const k of r.slice(1)) { while (p && !p.cocok(k)) p = p.parentNode; if (!p) return false; p = p.parentNode; } return true; })); }
  querySelector(q) { return this.querySelectorAll(q)[0] || null; }
}

function dunia(kota, hp) {
  const w = { jam: MULAI, toast: [], panggil: [], jawab: {}, putar: [], muat: 0, gudang: { lain: '1' } }, body = new El('body'), buat = (id, di, cls) => { const e = new El('div'); e.attr.id = id; if (cls) e.className = cls; di.appendChild(e); return e; };
  const main = buat('mainArea', body), row = buat('travelRow', main), ov = buat('modalOverlay', body), box = buat('modalBox', ov), isi = buat('modalContent', box); row.appendChild(new El('button')); const dok = hp ? buat('mpDock', main) : null; if (dok) dok.appendChild(new El('button'));
  let kartu = null, waktu = [];
  const ctx = { console: { warn: (...a) => { throw new Error(a.map(x => x && x.stack || x).join(' ')); } }, Math, Date: class extends Date { static now() { return w.jam; } }, innerWidth: 360, innerHeight: 740, currentPanel: null, combatSceneOpen: false,
    state: { username: 'uji', city: { CityId: kota }, voyage: null, bulan: null }, onTitle_: () => false, au_() { }, loadState: () => { w.muat++; }, showToast: t => w.toast.push(t), rumors_: () => ['gosip biasa'],
    panelHeader_: (i, j) => '<div class="ph">' + j + '</div>', setModal_: h => { isi.innerHTML = h; }, closeModal: () => { ov.classList.remove('open'); isi.innerHTML = ''; ctx.currentPanel = null; }, renderScene() { }, applyFreshState_() { },
    openPanel: p => { ctx.currentPanel = p; isi.innerHTML = '<div class="ph">' + p + '</div>'; ov.classList.add('open'); }, MTFace: { svg: () => '<svg></svg>' },
    S5Kartu: { buka: o => { kartu = o; const e = new El('div'); e.className = 's5k'; e.innerHTML = '<div>' + o.halaman.join('') + '</div>' + (o.aksi ? '<button>' + o.aksi.label + '</button>' : '<button>Tutup</button>'); o.host.appendChild(e); }, aktif: () => kartu && isi.querySelector('.s5k') ? kartu.id : null, tutup: () => { kartu = null; const e = isi.querySelector('.s5k'); if (e) e.remove(); }, lupa() { } },
    MTCine: { play: (c, k, o) => { w.putar.push([k, o.no]); return () => { }; } }, setTimeout: (f, ms) => { const o = { f, t: w.jam + (ms || 0) }; waktu.push(o); return o; }, clearTimeout: o => { waktu = waktu.filter(x => x !== o); }, setInterval: f => { w.tik = f; }, requestAnimationFrame: f => f(),
    localStorage: { getItem: k => k in w.gudang ? w.gudang[k] : null, setItem: (k, v) => { w.gudang[k] = v; }, removeItem: k => { delete w.gudang[k]; }, key: i => Object.keys(w.gudang)[i] || null, get length() { return Object.keys(w.gudang).length; } },
    matchMedia: () => ({ matches: !hp }), document: { body, hidden: false, documentElement: {}, createElement: t => new El(t), getElementById: id => body.querySelector('#' + id), querySelector: q => body.querySelector(q), querySelectorAll: q => body.querySelectorAll(q), addEventListener: (k, f) => { if (k === 'pointerdown') w.ketuk = f; }, removeEventListener() { }, elementFromPoint: () => ({ closest: () => ({}) }) } };
  ctx.wrap_ = (n, f) => { const a = ctx[n]; ctx[n] = function () { const r = a.apply(this, arguments); f(); return r; }; };
  ctx.google = { script: { get run() { let ok; const r = { withSuccessHandler: f => (ok = f, r), withFailureHandler: () => r, api_bulan: (...a) => { w.panggil.push(a); const f = ok, balas = () => f(w.jawab[a[0]] ? w.jawab[a[0]]() : { bulan: ctx.state.bulan }); if (a[0] === 'status') ctx.setTimeout(balas, 0); else balas(); } }; return r; } } };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(skrip('Bulan.html'), ctx);
  w.maju = d => { for (let i = 0; i < d; i++) { w.jam += 1000; const s = waktu.filter(x => x.t <= w.jam); waktu = waktu.filter(x => x.t > w.jam); s.forEach(x => x.f()); w.tik(); } return w; };
  w.kartu = () => ctx.S5Kartu.aktif(); w.k = () => kartu; w.bilah = () => row.querySelector('.bl-bar'); w.terbuka = () => ov.classList.contains('open');
  return Object.assign(w, { ctx, body, row, isi });
}
const lihat = o => Object.assign({ kenal: true, now: MULAI, selesai: SELESAI, uji: false, keping: 1000, punya: 0, bulan: [{ no: 1, nama: 'Januari', st: 'buka', teks: 'Teka-teki palsu satu.', petunjuk: [], next: MULAI + 10 * MENIT, jawab: false }],
  lanjut: { no: 2, nama: 'Februari', buka: MULAI + 240 * MENIT }, hari: [{ no: 1, nama: 'Januari', buka: MULAI, st: 'buka' }, { no: 2, nama: 'Februari', buka: MULAI + 240 * MENIT, st: 'nanti' }], papan: [{ r: 1, n: 'Kapten Uji', b: 2, k: 2000, aku: true }], berikut: MULAI + 10 * MENIT }, o);
const sisa = w => ({ el: w.body.querySelectorAll('.bl-mini, .bl-bar, .bl-wrap, .bl-cine, .bl-go, .bl-aksi').length, kelas: w.body.className + w.row.className, kartu: w.kartu(), gosip: w.ctx.rumors_(4).length, simpan: Object.keys(w.gudang).filter(k => /^mt_bl_/.test(k)).length, bulan: w.ctx.state.bulan });
const BERSIH = { el: 0, kelas: '', kartu: null, gosip: 1, simpan: 0, bulan: null };

// 1. sebelum check in: hanya gosip yang menyebut Bjorneo, tanpa bilah
let w = dunia('sowtour'); w.ctx.state.bulan = { kenal: false, now: MULAI, selesai: SELESAI, uji: false }; w.maju(3);
assert.strictEqual(w.ctx.rumors_(4).length, 2); assert.ok(/Bjorneo/.test(w.ctx.rumors_(4)[0]) && !/Ulin/.test(w.ctx.rumors_(4)[0]), 'gosip memberi tujuan, bukan nama'); assert.ok(!w.bilah() && !w.kartu());

// 2. check in otomatis di Bjorneo, lalu kartu dengan hitung mundur dan papan
w = dunia('bjorneo'); w.ctx.state.bulan = { kenal: false, now: MULAI, selesai: SELESAI, uji: false }; w.maju(2);
assert.strictEqual(w.kartu(), 'bl-temui'); assert.strictEqual(w.k().halaman.length, 3); w.k().halaman.forEach(h => assert.ok(h.replace(/<[^>]+>/g, '').length <= 220));
w.jawab.temui = () => ({ hasil: 'kenal', bulan: lihat({ now: w.jam }) }); const aksi = w.k().aksi; w.ctx.S5Kartu.tutup(); aksi.fn();
assert.strictEqual(w.kartu(), 'bl-ulin'); assert.ok(/3:59:5\d/.test(w.isi.textContent), 'hitung mundur ' + w.isi.textContent); assert.ok(/Kapten Uji/.test(w.isi.textContent) && /2\.000 keping/.test(w.isi.textContent));
const t1 = w.isi.querySelector('.bl-besar').textContent; w.maju(5); assert.notStrictEqual(w.isi.querySelector('.bl-besar').textContent, t1, 'hitung mundur berjalan di kartu');
assert.strictEqual(w.ctx.rumors_(4).length, 1, 'sesudah check in gosipnya hilang');

// 3. kartu Nenek Ulin sedang terbuka tepat saat event berakhir: semua hilang tanpa menunggu server
w.jam = SELESAI - 2000; w.tik(); assert.ok(w.bilah() && w.kartu() && w.terbuka()); w.maju(3); const n = w.panggil.length;
assert.deepStrictEqual(sisa(w), BERSIH); assert.ok(!w.terbuka(), 'kartunya ikut tertutup'); assert.strictEqual(w.muat, 1, 'keping disegarkan sekali'); w.maju(30); assert.strictEqual(w.panggil.length, n, 'tidak ada panggilan sesudah berakhir'); assert.strictEqual(w.muat, 1); assert.strictEqual(w.gudang.lain, '1', 'penanda fitur lain tidak tersentuh');
w.ctx.BULAN.bicara(); w.ctx.BULAN.almanak(); w.ctx.openPanel('tasks'); assert.deepStrictEqual(sisa(w), BERSIH, 'tidak bisa dibuka lagi');

// 4. surat teka-teki otomatis sekali; petunjuk baru sekali; bilah mengikuti
w = dunia('sowtour'); w.ctx.state.bulan = lihat(); w.maju(1); assert.strictEqual(w.kartu(), 'bl-surat'); assert.ok(/palsu satu/.test(w.k().halaman[0])); w.ctx.S5Kartu.tutup(); w.ctx.closeModal(); w.maju(5); assert.strictEqual(w.kartu(), null, 'surat yang sudah dibaca tidak muncul lagi');
assert.ok(/Petunjuk ke-1 dalam 9:5\d/.test(w.bilah().textContent), w.bilah().textContent); assert.ok(w.row.firstChild === w.bilah(), 'bilah di atas Set Sail');
w.jawab.status = () => ({ bulan: lihat({ now: w.jam, bulan: [{ no: 1, nama: 'Januari', st: 'buka', teks: 'Teka-teki palsu satu.', petunjuk: ['Petunjuk palsu.'], next: null, jawab: false }], berikut: MULAI + 240 * MENIT }) });
w.maju(10 * 60); assert.strictEqual(w.kartu(), 'bl-surat', 'petunjuk datang sendiri pada waktunya'); assert.deepStrictEqual(w.k().halaman.length, 1); assert.ok(/Petunjuk palsu/.test(w.k().halaman[0]));

// 5. panel Misi: kotaknya hilang saat berakhir, panelnya sendiri tetap terbuka
w.ctx.S5Kartu.tutup(); w.ctx.closeModal(); w.ctx.openPanel('tasks'); assert.ok(w.isi.querySelector('.bl-wrap')); w.jam = SELESAI; w.maju(1); assert.deepStrictEqual(sisa(w), BERSIH); assert.ok(w.terbuka() && w.ctx.currentPanel === 'tasks');

// 6. tatap langit: salah = tombol terkunci dengan hitung mundur; benar = sinematik sekali, lalu tidak diulang
w = dunia('sowtour'); w.gudang['mt_bl_baca:uji'] = '1.0'; w.ctx.state.bulan = lihat(); w.maju(1);
w.jawab.tatap = () => ({ hasil: 'kosong', bulan: lihat({ now: w.jam, kunci: w.jam + 15 * MENIT }) }); w.bilah().querySelector('.bl-go').klik();
assert.ok(w.bilah().querySelector('.bl-go').disabled && /^15:00$/.test(w.bilah().querySelector('.bl-go').textContent), w.bilah().textContent);
const ditemu = () => lihat({ now: w.jam, punya: 1, bulan: [{ no: 1, nama: 'Januari', st: 'temu', teks: 'x', petunjuk: [], jawab: false }] }); w.jawab.tatap = () => ({ hasil: 'temu', temu: [1], bulan: ditemu() }); w.jawab.status = () => ({ bulan: ditemu() });
w.ctx.state.bulan = lihat({ now: w.jam }); w.maju(1); w.bilah().querySelector('.bl-go').klik(); assert.deepStrictEqual(w.putar, [['bl_turun', 1]]); w.maju(20); assert.strictEqual(w.putar.length, 1); assert.ok(!w.bilah().querySelector('.bl-go'), 'tombol hilang bila tidak ada yang bisa ditatap'); assert.ok(w.toast.some(t => /1\.000 keping/.test(t)));

// 7. ditemukan bersama kapten lain selagi game terbuka: sinematiknya menyusul; event berakhir di tengah sinematik = ikut dibuang
w = dunia('sowtour'); w.gudang['mt_bl_baca:uji'] = '1.0'; w.ctx.state.bulan = lihat(); w.maju(1); assert.deepStrictEqual(w.putar, []); w.ctx.state.bulan = lihat({ now: w.jam, punya: 1, bulan: [{ no: 3, nama: 'Maret', st: 'temu', teks: 'x', petunjuk: [], jawab: false }] }); w.maju(1); assert.deepStrictEqual(w.putar, [['bl_turun', 3]]); assert.ok(w.body.querySelector('.bl-cine')); w.jam = SELESAI; w.maju(1); assert.deepStrictEqual(sisa(w), BERSIH); w.maju(10); assert.deepStrictEqual(w.toast, [], 'tidak ada kabar hadiah basi');

// 7b. masuk lagi (browser ditutup, PC lalu HP, atau mode uji GM) dengan bulan yang sudah dimiliki: sinematik tidak pernah diputar ulang
for (const uji of [false, true]) for (const hp of [false, true]) {
  const punya = no => ({ no, nama: 'Bulan' + no, st: 'temu', teks: 'x', petunjuk: [], jawab: false, akhir: no === 12 ? ['Akhir palsu.'] : undefined }), sudah = d => lihat({ now: d.jam, uji, punya: 2, bulan: [punya(1), punya(12)] });
  const d = dunia('bjorneo', hp); d.ctx.state.bulan = sudah(d); d.jawab.status = () => ({ bulan: sudah(d) }); d.maju(30); d.ctx.applyFreshState_(); d.maju(30); assert.deepStrictEqual(d.putar, [], 'login ulang tidak memutar sinematik'); assert.strictEqual(d.kartu(), null);
}
// GM menghapus hasil uji lalu menemukannya lagi: boleh diputar lagi, sekali
w = dunia('sowtour'); w.ctx.state.bulan = lihat({ uji: true, punya: 1, bulan: [{ no: 1, nama: 'Januari', st: 'temu', teks: 'x', petunjuk: [] }] }); w.maju(2); w.ctx.state.bulan = { kenal: false, now: w.jam, selesai: SELESAI, uji: true }; w.maju(2); w.ctx.state.bulan = lihat({ now: w.jam, uji: true }); w.maju(2);
w.jawab.tatap = () => ({ hasil: 'temu', temu: [1], bulan: lihat({ now: w.jam, uji: true, punya: 1, bulan: [{ no: 1, nama: 'Januari', st: 'temu', teks: 'x', petunjuk: [] }] }) }); w.bilah().querySelector('.bl-go').klik(); w.maju(20); assert.deepStrictEqual(w.putar, [['bl_turun', 1]]);

// 8. di laut: bilah di atas kartu pelayaran, tidak ada kartu yang menyela; dicegat = bilah menyingkir
w = dunia('sowtour'); w.ctx.state.voyage = { inTransit: true }; w.ctx.state.bulan = lihat(); w.maju(3); assert.ok(w.bilah() && !w.kartu()); assert.strictEqual(w.toast.filter(t => /Surat Nenek Ulin/.test(t)).length, 1); w.ctx.state.voyage.encounterPending = true; w.maju(1); assert.ok(!w.bilah());

// 9. server mematikan event lebih awal (key hilang dari state)
w = dunia('bjorneo'); w.gudang['mt_bl_baca:uji'] = '1.0'; w.ctx.state.bulan = lihat(); w.maju(2); w.ctx.BULAN.bicara(); assert.ok(w.kartu()); w.ctx.state.bulan = null; w.maju(1); assert.deepStrictEqual(sisa(w), BERSIH);

// 10. HP: satu ikon di samping obrolan, bukan bilah; terbuka saat diketuk, mengecil sendiri, dan ikut hilang saat event berakhir
w = dunia('sowtour', true); w.gudang['mt_bl_baca:uji'] = '1.0'; w.gudang['mt_bl_ikon:uji'] = '1'; w.ctx.state.bulan = lihat({ now: w.jam }); w.maju(1);
const ikon = () => w.body.querySelector('#mpDock .bl-mini'), terbukaMini = () => ikon().classList.contains('buka'), tekan = () => ikon().querySelector('.mp-btn').klik();
assert.ok(ikon() && !w.bilah() && !terbukaMini(), 'HP: hanya ikon, baris Set Sail tidak tersentuh'); assert.ok(/Petunjuk 1 · 10:00/.test(ikon().textContent), ikon().textContent); assert.ok(ikon().classList.contains('ada') && !ikon().classList.contains('baru'));
tekan(); assert.ok(terbukaMini()); w.maju(5); assert.ok(terbukaMini()); w.maju(2); assert.ok(!terbukaMini(), 'mengecil sendiri');
tekan(); w.ketuk({ target: ikon().querySelector('.bl-go') }); assert.ok(terbukaMini()); w.ketuk({ target: w.row }); assert.ok(!terbukaMini(), 'mengetuk permainan langsung mengecilkan'); tekan(); tekan(); assert.ok(!terbukaMini(), 'ketuk lagi = tutup');
w.jawab.tatap = () => ({ hasil: 'sumpah', bulan: lihat({ now: w.jam, sumpah: { no: 1, n: 1, habis: w.jam + 20000, kata: '{n} kapal palsu' } }) }); w.jawab.status = () => ({ bulan: w.ctx.state.bulan }); tekan(); ikon().querySelector('.bl-go').klik(); w.maju(15); assert.ok(terbukaMini() && /1 kapal palsu/.test(ikon().textContent), 'hitungan sumpah tetap terlihat'); w.maju(12); assert.ok(!terbukaMini());
tekan(); w.jam = SELESAI; w.maju(1); assert.deepStrictEqual(sisa(w), BERSIH); w.maju(10); assert.deepStrictEqual(sisa(w), BERSIH);
w = dunia('sowtour', true); w.gudang['mt_bl_baca:uji'] = '1.0'; w.ctx.state.bulan = lihat({ now: w.jam }); w.maju(1); assert.ok(terbukaMini(), 'pertama kali: terbuka sebentar supaya pemain tahu tempatnya'); w.maju(9); assert.ok(!terbukaMini()); w.maju(20); assert.ok(!terbukaMini(), 'hanya sekali');

// 11. urutan muat, kait, dan rahasia
const idx = baca('Index.html'), di = n => idx.indexOf(`include('${n}')`); ['S5Kartu', 'GosipLapau', 'EventKlaas', 'FajarPertama', 'CinemaBulan'].forEach(f => assert.ok(di(f) > 0 && di(f) < di('Bulan'), f + ' dimuat lebih dulu')); assert.ok(di('GmBulan') > 0);
assert.strictEqual(baca('Fishing.html').split('BULAN.pancing(r)').length, 3); assert.ok(baca('CinemaBulan.html').includes("MTCine.register('bl_turun'")); new vm.Script(skrip('CinemaBulan.html')); new vm.Script(skrip('GmBulan.html'));
console.log('0279 dua belas bulan klien: lulus');
