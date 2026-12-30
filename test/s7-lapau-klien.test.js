// Lapau, langkah 1 Saga 7: dua pelaut menyapa di setiap kunjungan sampai mereka dijawab. Kartu yang panelnya sudah ditutup lewat X tidak boleh menahan mereka. Tanpa browser, waktu digerakkan tangan.
const fs = require('fs'), path = require('path'), vm = require('vm'), ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const skrip = f => [...fs.readFileSync(path.join(__dirname, '../web/src', f + '.html'), 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n;');

// ---- kartu basi: dinilai dari panelnya, bukan dari ada tidaknya di halaman ----
let terbuka = true, diHalaman = true, diPanel = true; const el = {}, ov = { contains: () => diPanel, classList: { contains: () => terbuka } };
const src = skrip('S5Kartu'), basi = cur => new Function('cur', 'document', src.match(/  function basi\(\) \{[\s\S]*?\n  \}\n/)[0] + '; return basi();')(cur, { body: { contains: () => diHalaman }, getElementById: () => ov });
ok(basi(null) === false && basi({ el }) === false, 'kartu di panel yang terbuka masih berlaku'); terbuka = false; ok(basi({ el }) === true, 'panelnya ditutup lewat X: kartunya selesai'); diPanel = false; ok(basi({ el }) === false, 'kartu di luar panel tidak ikut terpengaruh'); diHalaman = false; ok(basi({ el }) === true, 'panelnya diganti');
ok(/aktif: function \(\) \{ return cur && !basi\(\)/.test(src) && /if \(basi\(\)\) \{ clearTimers\(\)/.test(src), 'aktif() dan buka() memakai aturan yang sama');

// ---- lapau ----
const antre = [], simpan = {}, bungkus = {}, tampil = []; let jam = 0, detak = null, kartu = null, modal = false, sibuk = false; const gosip = { classList: { add: k => { gosip.k = k; } } };
const panel = { querySelector: q => q === '#rumorList .rumor' ? gosip : null }, dom = { getElementById: i => i === 'modalContent' ? panel : null, querySelector: () => null, addEventListener() { }, createElement: () => ({ innerHTML: '', get textContent() { return this.innerHTML.replace(/<[^>]+>/g, ''); } }) };
const maju = ms => { const sampai = jam + ms; for (;;) { antre.sort((a, b) => a.t - b.t); if (!antre.length || antre[0].t > sampai) break; const x = antre.shift(); jam = x.t; x.f(); } jam = sampai; detak(); };
const ctx = { console, document: dom, currentPanel: null, localStorage: { getItem: k => simpan[k] || null, setItem: (k, v) => { simpan[k] = String(v); }, removeItem: k => { delete simpan[k]; } }, setInterval: f => { detak = f; }, setTimeout: (f, ms) => { antre.push({ f, t: jam + (ms || 0) }); }, S5Kartu: { aktif: () => kartu, buka: o => { kartu = o.id; tampil.push(o); }, tutup() { kartu = null; } }, MTFace: { npc: () => ({}), svg: () => '<svg></svg>' }, WW: { robotSvg: () => '<svg></svg>' },
  S5M: { alat: { sibuk: () => sibuk, modalTerbuka: () => modal, bukaModal: () => ({}), host: () => ({}), close() { }, cine: (o, cb) => cb && cb(), tokohMare: () => ({ nama: 'dwi', gelar: '', wajah: '' }) } }, wrap_: (n, f) => { bungkus[n] = f; }, rumors_: () => [], openPanel(p) { modal = true; ctx.currentPanel = p; bungkus.setModal_(); }, renderBattleSummary_() { },
  state: { city: { CityId: 'bjorneo', Name: 'Bjorneo' }, voyage: {}, s5: { dunia: 'mare', s7: { p: 3, step: 0, data: {}, jeda: 0, d: { n: 1, at: 'tavern' } } } } };
ctx.window = ctx; vm.createContext(ctx); vm.runInContext(skrip('S7Cerita'), ctx);
const masuk = p => { ctx.openPanel(p); }, keluar = () => { modal = false; ctx.currentPanel = null; kartu = null; };

masuk('tavern'); ok(gosip.k === 's7-gosip' && !tampil.length, 'gosipnya terbaca dulu'); maju(1000); ok(tampil.length === 1 && tampil[0].id === 's7-1-0', 'dua pelaut menyapa dalam satu detik, di kota mana pun');
bungkus.setModal_(); maju(3000); ok(tampil.length === 1, 'tidak menyapa dua kali dalam satu kunjungan'); keluar(); maju(1000);
masuk('tavern'); maju(300); keluar(); maju(3000); ok(tampil.length === 1, 'keluar sebelum disapa: tidak ada kartu yang menyusul'); masuk('tavern'); maju(1000); ok(tampil.length === 2, 'kunjungan berikutnya mereka tetap menyapa');
masuk('market'); masuk('tavern'); kartu = null; maju(1000); ok(tampil.length === 3, 'pindah panel tanpa menutup juga dihitung kunjungan baru'); keluar(); maju(1000);
masuk('tavern'); kartu = 'kartu-lain'; maju(4000); ok(tampil.length === 3, 'menunggu kartu lain selesai'); kartu = null; maju(600); ok(tampil.length === 4, 'lalu menyapa'); keluar(); maju(1000);
sibuk = true; masuk('tavern'); maju(3000); ok(tampil.length === 4, 'tidak di tengah permainan'); sibuk = false; maju(600); ok(tampil.length === 5, 'sesudahnya menyapa'); keluar(); maju(1000);
ctx.state.s5.s7.d = { n: 2, laut: true }; ctx.state.s5.s7.step = 1; masuk('tavern'); maju(2000); ok(tampil.length === 5, 'sesudah dijawab mereka tidak menyapa lagi');
ctx.state.s5.s7.d = { n: 1, at: 'tavern' }; ctx.state.s5.s7.step = 0; masuk('tavern'); maju(1000); keluar(); masuk('tavern'); maju(1000); ok(tampil.length === 7, 'tutup lalu langsung buka lagi tetap disapa'); keluar(); masuk('tavern'); maju(200); keluar(); maju(200); masuk('tavern'); maju(2500); ok(tampil.length === 8, 'keluar masuk cepat: tetap satu sapaan');
console.log('s7-lapau-klien lulus');
