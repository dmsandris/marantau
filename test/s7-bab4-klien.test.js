// Saga 7 Bab 4 di klien: naskah dan server sepakat, tempat dan pemicunya benar, penunjuk salah alamat, dan aturan pintu air. Tanpa browser.
const fs = require('fs'), path = require('path'), vm = require('vm'), ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const baca = f => fs.readFileSync(path.join(__dirname, '../web/src', f + '.html'), 'utf8'), skrip = f => [...baca(f).matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n;');
const polos = h => h.replace(/<small class="s7-ar">[\s\S]*?<\/small>/g, '').replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, "'");
const simpan = {}, dom = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() { }, createElement: () => ({ innerHTML: '', get textContent() { return this.innerHTML.replace(/<[^>]+>/g, ''); } }) }, kartu = [];
const ctx = { console, document: dom, state: null, currentPanel: null, localStorage: { getItem: k => simpan[k] || null, setItem: (k, v) => { simpan[k] = String(v); }, removeItem: k => { delete simpan[k]; } }, setInterval() { }, setTimeout() { }, matchMedia: () => ({ matches: false }), S5Kartu: { aktif: () => null, buka: o => kartu.push(o), tutup() { } }, MTFace: { npc: () => ({}), svg: () => '<svg></svg>' }, WW: { robotSvg: () => '<svg></svg>' },
  S5M: { alat: { sibuk: () => false, setSibuk() { }, modalTerbuka: () => false, bukaModal: () => ({}), host: () => ({}), close() { }, au() { }, cine() { }, tokohMare: () => ({ nama: 'dwi', gelar: '', wajah: '' }) } }, wrap_() { }, panel: [], openPanel(p) { ctx.panel.push(p); }, S7Dunia: { babak: () => 1 } };
ctx.window = ctx; vm.createContext(ctx); for (const f of ['S7Cerita', 'S7Warga', 'S7Pintu', 'S7Bab4']) vm.runInContext(skrip(f), ctx);
const C = ctx.S7Cerita, T = C.T, server = JSON.parse(fs.readFileSync(path.join(__dirname, '../supabase/migrations/0269-s7-bab4.sql'), 'utf8').match(/function game\.s7_steps\(\)[\s\S]*?select '([\s\S]*?)'::jsonb/)[1]), baru = server.filter(d => d.n >= 26 && d.n <= 38);

// ---- klien dan server sepakat ----
const lama = JSON.parse(fs.readFileSync(path.join(__dirname, '../supabase/migrations/0267-s7-tahap-a.sql'), 'utf8').match(/function game\.s7_steps\(\)[\s\S]*?select '([\s\S]*?)'::jsonb/)[1]); ok(JSON.stringify(server.slice(0, 25)) === JSON.stringify(lama), 'langkah 1-25 tidak berubah');
ok(baru.length === 13 && server.every((d, i) => d.n === i + 1), 'langkah 26-38 berurutan');
for (const d of baru) {
  const k = T[d.n]; ok(k && k.judul && k.siapa && k.tempat && k.babak.length, 'langkah ' + d.n + ' lengkap'); ok(d.n === 26 || k.tema === 'atlantis', 'tema kartu langkah ' + d.n);
  if (d.cari) { ok(k.samar && k.jelas && k.panel === d.at && k.arah.length === 2, 'petunjuk langkah cari ' + d.n); ok(baca('S7Dunia').includes(`      ${d.at}: { n:`), 'tempat ' + d.at); } else ok(k.next || T[d.n + 1].samar, 'petunjuk sesudah langkah ' + d.n);
  if (d.pilih) ok(k.pilihan.map(p => p.k).join() === d.pilih.join() && d.pilih.every(p => k.aPilih[p]), 'dua jawaban, dua balasan'); if (d.mg) ok(k.g.mg === 'dengar' && d.mg[0] === 'listen' && k.g.preset === d.mg[1] && new RegExp('var PRESET = \\{[^}]*' + d.mg[1] + ': akarSelatan').test(baca('S5Dengar')) && baca('S5Dengar').includes(d.mg[1] + ': { kata:'), 'Dengar Tanah bisa dimainkan');
}
const sine = baca('CinemaS7b'), semuaKartu = [];
for (const d of baru) {
  const k = T[d.n]; for (const b of [].concat(k.babak, k.a || [], ...Object.values(k.aPilih || {}))) { ok(b[0] === null || C.tokoh(b[0]), 'tokoh ' + b[0]); ok(b[1].length <= 4, 'maksimal empat halaman'); for (const h of b[1]) { semuaKartu.push(h); ok(polos(h).length <= 220, `langkah ${d.n}: ${polos(h).length} karakter`); if (/"/.test(polos(h)) && !['mudi', 'sari'].includes(b[0])) ok(h.includes('s7-ar'), 'ucapan berbahasa asing punya terjemahan: ' + polos(h)); } }
  for (const c of [k.pra, k.naik, k.post]) if (c) { ok(sine.includes(`daftar('${c.kind}'`), 'sinematik ' + c.kind); ok(baca('GmS7').includes(`['${c.kind}'`), 'bisa diputar GM: ' + c.kind); ok(c.slides.every(s => s.length <= 110), 'subtitel pendek'); }
}
const isi = semuaKartu.join(' ') + JSON.stringify(baru.map(d => [T[d.n].judul, T[d.n].siapa, T[d.n].next, T[d.n].samar, T[d.n].jelas, T[d.n].catatan, T[d.n].arah])) + JSON.stringify(C.BAB[4]);
ok(!/malin|toogood|zunglaland|elephant|masa lalu|tidak bisa pulang|takkan kembali|—/i.test(isi), 'tidak ada rahasia cerita yang bocor'); ok(!/\bquest\b|\bstep\b|\bsaga 7\b|langkah \d/i.test(isi), 'tidak ada istilah teknis'); ok(!/malin/i.test(baca('S7Bab4') + sine + baca('S7Pintu')), 'rahasia terbesar aman di berkasnya');

// ---- pemicu ----
const di = (n, kota, o) => { o = o || {}; ctx.state = { s5: { dunia: o.mare ? 'mare' : 'seberang', s7: { p: 3, step: n - 1, d: server[n - 1], data: {}, jeda: 0, hilang: !o.mare } }, city: { CityId: kota, Name: kota }, username: 'uji', voyage: { inTransit: !!o.jalan } }; return C.aktif(); };
ok(di(30, 's5_h1') === 30 && di(30, 's5_h2') === 0 && di(30, 's5_h1', { jalan: true }) === 0 && di(30, 's5_h1', { mare: true }) === 0, 'hanya di pulaunya'); ok(di(26, 'rantai_lama', { mare: true }) === 26 && di(26, 'joungjava', { mare: true }) === 0, 'berangkat hanya dari Rantai Lama');
di(26, 'rantai_lama', { mare: true }); ctx.openPanel('setsail'); ok(kartu.length === 1 && !ctx.panel.length, 'Set Sail membuka kisah, bukan peta'); const pil = kartu[0].pilihan; ok(pil && pil.length === 2, 'dua pilihan'); pil[1].fn(); ok(ctx.panel.join() === 'setsail', 'pemain selalu bisa memakai peta biasa'); ctx.openPanel('market'); ok(ctx.panel.join() === 'setsail,market', 'bangunan lain seperti biasa'); ctx.openPanel('setsail'); ok(kartu.length === 2 && kartu[1].halaman.length === 1, 'kedua kalinya cukup halaman terakhir');
di(30, 's5_h1'); ok(C.arah() === T[30].arah[0] && C.arah() === T[30].arah[0] && C.arah() === T[30].arah[1] && C.sudah('jelas30'), 'dua kali samar, lalu jelas'); ok(C.sapaan('bank') === false, 'tempat lain: penghuni biasa'); ok(C.sapaan('pub') === true && kartu[kartu.length - 1].tokoh.nama === 'Mrs. Wick' && kartu[kartu.length - 1].tema === 'atlantis', 'tempat yang benar membuka kisah'); ok(C.sapaan('pub') === false && C.arah() === null, 'sesudah itu tempatnya berfungsi seperti biasa');

// ---- pintu air ----
const P = ctx.S7Pintu; ok(P.cocok('isi', 0.97) && !P.cocok('isi', 0.7) && !P.cocok('isi', 1.1) && P.cocok('buang', 0.04) && !P.cocok('buang', 0.4) && !P.cocok('masuk', 1), 'gerbang hanya terbuka bila airnya rata'); ok([0, 2, 3, 6, 40].map(P.muat).join() === '1,1,2,3,3', 'rentetan menambah kapal');
const S = P.MODE.senja; ok(S.detik === 60 && S.macet === 40 && S.ucap.map(u => u[0]).join() === '15,40,52', 'jalannya giliran senja');
const idx = baca('Index'), urut = n => idx.indexOf(`include('${n}')`); for (const [a, b] of [['CinemaS7a', 'CinemaS7b'], ['S7Pulau', 'CinemaS7b'], ['S6Tahan', 'CinemaS7b'], ['S7Dunia', 'S7Bab4'], ['S7Pintu', 'S7Bab4'], ['S7Bab4', 'GmS7']]) ok(urut(a) > 0 && urut(a) < urut(b), a + ' dimuat sebelum ' + b);
console.log('s7-bab4-klien lulus');
