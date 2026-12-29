// Saga 7 Bab 6 di klien: naskah dan server sepakat, semua permainan punya mesinnya, rahasia tidak terbaca di berkas, dan aturan pertempuran. Tanpa browser.
const fs = require('fs'), path = require('path'), vm = require('vm'), ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const baca = f => fs.readFileSync(path.join(__dirname, '../web/src', f + '.html'), 'utf8'), skrip = f => [...baca(f).matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n;');
const polos = h => h.replace(/<small class="s7-ar">[\s\S]*?<\/small>/g, '').replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, "'");
const simpan = {}, dom = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() { }, createElement: () => ({ innerHTML: '', style: {}, setAttribute() { }, appendChild() { }, classList: { add() { } }, get textContent() { return this.innerHTML.replace(/<[^>]+>/g, ''); } }) }; dom.head = dom.body = dom.createElement();
const ctx = { console, document: dom, state: null, currentPanel: null, atob: s => Buffer.from(s, 'base64').toString('latin1'), localStorage: { getItem: k => simpan[k] || null, setItem: (k, v) => { simpan[k] = String(v); }, removeItem: k => { delete simpan[k]; } }, setInterval() { }, setTimeout() { }, addEventListener() { }, matchMedia: () => ({ matches: false }), S5Kartu: { aktif: () => null, buka() { }, tutup() { } }, MTFace: { npc: () => ({}), svg: () => '<svg></svg>' }, WW: { robotSvg: () => '<svg></svg>' }, MTSembunyi: { RUPA: {}, orang() { } }, MTTahan: { ADEGAN: {} },
  S5M: { alat: { sibuk: () => false, setSibuk() { }, modalTerbuka: () => false, bukaModal: () => ({}), host: () => ({}), close() { }, au() { }, cine() { }, game() { }, tokohMare: () => ({ nama: 'dwi', gelar: '', wajah: '' }) } }, wrap_() { }, openPanel() { }, S7Dunia: { babak: () => 1 } };
ctx.window = ctx; vm.createContext(ctx); for (const f of ['GudangGames', 'S7Cerita', 'S7Warga', 'S7Pintu', 'S7Bab4', 'S7Wahana', 'S7Bab5', 'S7Tempur', 'S7Bab6']) vm.runInContext(skrip(f), ctx);
const langkah = f => JSON.parse(fs.readFileSync(path.join(__dirname, '../supabase/migrations', f), 'utf8').match(/function game\.s7_steps\(\)[\s\S]*?select '([\s\S]*?)'::jsonb/)[1]);
const C = ctx.S7Cerita, T = C.T, server = langkah('0271-s7-bab6.sql'), lama = langkah('0270-s7-bab5.sql'), baru = server.filter(d => d.n >= 51 && d.n <= 62);

// ---- klien dan server sepakat ----
ok(JSON.stringify(server.slice(0, 50)) === JSON.stringify(lama), 'langkah 1-50 tidak berubah'); ok(baru.length === 12 && server.every((d, i) => d.n === i + 1), 'langkah 51-62 berurutan');
const mare = baca('S5Mare'), punyaMesin = k => mare.includes(k + ': window.') || baca('Mahkota').includes('LOKAL.' + k + ' = function');
for (const d of baru) {
  const k = T[d.n]; ok(k && k.judul && k.siapa && k.tempat && k.babak.length, 'langkah ' + d.n + ' lengkap');
  if (d.cari) { ok(k.samar && k.jelas && k.panel === d.at && k.arah.length === 2, 'petunjuk langkah cari ' + d.n); ok(baca('S7Dunia').includes(`      ${d.at}: { n:`), 'tempat ' + d.at); } if (d.g) ok(k.g, 'langkah ' + d.n + ' punya permainan');
  if (d.pilih) ok(k.pilihan.map(p => p.k).join() === d.pilih.join() && d.pilih.every(p => k.aPilih[p]), 'dua jawaban, dua balasan'); if (d.mg) ok(k.g.mg === 'dengar' && k.g.preset === d.mg[1] && new RegExp('var PRESET = \\{[^}]*' + d.mg[1] + ': akarSelatan').test(baca('S5Dengar')) && baca('S5Dengar').includes(d.mg[1] + ': { kata:'), 'Dengar Tanah bisa dimainkan');
  if (k.g && k.g.kind) ok(punyaMesin(k.g.kind), 'mesin permainan ' + k.g.kind + ' terdaftar'); if (k.g && k.g.wahana) ok(typeof ctx.S7Wahana.G[k.g.wahana] === 'function', 'permainan ' + k.g.wahana);
}
ok(ctx.MTGames5.solve(C.LUMPUR), 'rak sesudah banjir bisa diselesaikan'); const gd = T[62].g.opts(); ok(![gd.kicker, gd.title].some(x => /&\w+;/.test(x)) && gd.kata.langkah, 'genderang lembah memakai kata-katanya sendiri');
const karcis = T[57].g.opts.sobek.map(s => +s.match(/([\d.]+) karcis/)[1].replace('.', '')); ok(karcis.every((n, i) => !i || n < karcis[i - 1]), 'urutan karcis selalu menurun, jadi jawabannya satu');

// ---- naskah ----
const sine = baca('CinemaS7d'), semua = [], gelar = [];
for (const d of baru) {
  const k = T[d.n];
  for (const b of [].concat(k.babak, k.a || [], k.z || [], ...Object.values(k.aPilih || {}))) { ok(b[0] === null || C.tokoh(b[0]), 'tokoh ' + b[0]); ok(b[1].length <= 4, 'maksimal empat halaman'); if (b[4]) gelar.push(b[4]); for (const h of b[1]) { if (d.n < 61) semua.push(h); ok(polos(h).length <= 220, `langkah ${d.n}: ${polos(h).length} karakter`); if (b[0] === 'thorne') ok(h.includes('s7-ar'), 'ucapan orang atas punya terjemahan'); else ok(!h.includes('s7-ar'), 'orang lembah tidak perlu diterjemahkan'); } }
  for (const c of [k.pra, k.naik, k.post, k.sesudah]) if (c) { ok(sine.includes(`daftar('${c.kind}'`), 'sinematik ' + c.kind); ok(baca('GmS7').includes(`['${c.kind}'`), 'bisa diputar GM: ' + c.kind); ok(c.slides.every(s => s.length <= 130), 'subtitel pendek'); }
}
ok(T[61].post.slides[0].length > 10 && T[61].post.slides.length === 2, 'satu nama, satu penyangkalan'); for (const f of ['S7Bab6', 'CinemaS7d', 'S7Tempur', 'S7Bab5', 'S7Bab4', 'GmS7']) ok(!/malin/i.test(baca(f)), 'nama itu tidak terbaca di berkas ' + f);
const isi = semua.join(' ') + gelar.join(' ') + JSON.stringify(baru.map(d => [T[d.n].judul, T[d.n].siapa, T[d.n].next, T[d.n].samar, T[d.n].jelas, T[d.n].arah])) + JSON.stringify(C.BAB[6]); ok(!/malin|masa lalu|tidak bisa pulang|takkan kembali|—/i.test(isi), 'tidak ada rahasia cerita yang bocor'); ok(!/\bquest\b|\bstep\b|\bsaga 7\b|langkah \d/i.test(isi), 'tidak ada istilah teknis');
ok(T[51].langit === 'malam' && T[52].langitPra === 'malam' && !/elephant valley/i.test(JSON.stringify([T[51].babak, T[51].a, T[51].next, T[51].sub, T[51].tempat])), 'nama pulau belum disebut sebelum tiba');

// ---- aturan pertempuran ----
const B = ctx.S7Tempur; ok([0, 1, 2].every(n => B.jedaSerang(n, 0) >= 1.25) && B.jedaSerang(2, 0) < B.jedaSerang(0, 0) && B.jedaSerang(0, 2) > B.jedaSerang(0, 0), 'makin sedikit balonnya makin rapat serangannya; sesudah kalah lebih longgar'); ok(B.nyawa(0) === 5 && B.nyawa(1) === 7 && B.nyawa(9) === 9, 'sesudah kalah nyawanya bertambah, ada batasnya');
ok(/r && r\.kalah\) call\(\['gagal', n\]/.test(baca('S7Cerita')), 'kalah dilaporkan ke server');
const idx = baca('Index'), urut = n => idx.indexOf(`include('${n}')`); for (const [a, b] of [['S7Wahana', 'S7Tempur'], ['S7Tempur', 'CinemaS7d'], ['CinemaS7b', 'CinemaS7d'], ['S7Bab5', 'S7Bab6'], ['CinemaS7d', 'S7Bab6'], ['S7Bab6', 'GmS7']]) ok(urut(a) > 0 && urut(a) < urut(b), a + ' dimuat sebelum ' + b);
console.log('s7-bab6-klien lulus');
