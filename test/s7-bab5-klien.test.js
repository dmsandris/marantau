// Saga 7 Bab 5 di klien: naskah dan server sepakat, semua permainan punya mesinnya, dan aturan wahana. Tanpa browser.
const fs = require('fs'), path = require('path'), vm = require('vm'), ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const baca = f => fs.readFileSync(path.join(__dirname, '../web/src', f + '.html'), 'utf8'), skrip = f => [...baca(f).matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n;');
const polos = h => h.replace(/<small class="s7-ar">[\s\S]*?<\/small>/g, '').replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, "'");
const simpan = {}, dom = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() { }, createElement: () => ({ innerHTML: '', get textContent() { return this.innerHTML.replace(/<[^>]+>/g, ''); } }) }, kartu = [], main = [];
const ctx = { console, document: dom, state: null, currentPanel: null, localStorage: { getItem: k => simpan[k] || null, setItem: (k, v) => { simpan[k] = String(v); }, removeItem: k => { delete simpan[k]; } }, setInterval() { }, setTimeout() { }, matchMedia: () => ({ matches: false }), S5Kartu: { aktif: () => null, buka: o => kartu.push(o), tutup() { } }, MTFace: { npc: () => ({}), svg: () => '<svg></svg>' }, WW: { robotSvg: () => '<svg></svg>' }, MTSembunyi: { RUPA: {}, orang() { } }, MTTahan: { ADEGAN: {} },
  S5M: { alat: { sibuk: () => false, setSibuk() { }, modalTerbuka: () => false, bukaModal: () => ({}), host: () => ({}), close() { }, au() { }, cine() { }, game: g => main.push(g), tokohMare: () => ({ nama: 'dwi', gelar: '', wajah: '' }) } }, wrap_() { }, openPanel() { }, S7Dunia: { babak: () => 1 } };
ctx.window = ctx; vm.createContext(ctx); for (const f of ['S7Cerita', 'S7Warga', 'S7Pintu', 'S7Bab4', 'S7Wahana', 'S7Bab5']) vm.runInContext(skrip(f), ctx);
const langkah = f => JSON.parse(fs.readFileSync(path.join(__dirname, '../supabase/migrations', f), 'utf8').match(/function game\.s7_steps\(\)[\s\S]*?select '([\s\S]*?)'::jsonb/)[1]);
const C = ctx.S7Cerita, T = C.T, server = langkah('0270-s7-bab5.sql'), lama = langkah('0269-s7-bab4.sql'), baru = server.filter(d => d.n >= 39 && d.n <= 50);

// ---- klien dan server sepakat ----
ok(JSON.stringify(server.slice(0, 38)) === JSON.stringify(lama), 'langkah 1-38 tidak berubah'); ok(baru.length === 12 && server.every((d, i) => d.n === i + 1), 'langkah 39-50 berurutan');
const mare = baca('S5Mare'), punyaMesin = k => mare.includes(k + ': window.');
for (const d of baru) {
  const k = T[d.n]; ok(k && k.judul && k.siapa && k.tempat && k.babak.length, 'langkah ' + d.n + ' lengkap');
  if (d.cari) { ok(k.samar && k.jelas && k.panel === d.at && k.arah.length === 2, 'petunjuk langkah cari ' + d.n); ok(baca('S7Dunia').includes(`      ${d.at}: { n:`), 'tempat ' + d.at); } else ok(k.next || k.lanjut || !T[d.n + 1] || T[d.n + 1].samar || T[d.n].b, 'petunjuk sesudah langkah ' + d.n);
  if (d.robot) ok(Object.keys(k.wahana).join() === d.robot.join(), 'wahana di klien sama dengan di server'); if (d.g) ok(k.g, 'langkah ' + d.n + ' berhadiah, jadi ada permainannya');
  if (k.g && k.g.kind) ok(punyaMesin(k.g.kind), 'mesin permainan ' + k.g.kind + ' terdaftar'); if (k.g && k.g.wahana) ok(baca('S7Wahana').includes('G.' + k.g.wahana + ' = function'), 'wahana ' + k.g.wahana); if (k.g && k.g.opts && k.g.opts.rupa) ok(ctx.MTSembunyi.RUPA[k.g.opts.rupa], 'rupa ' + k.g.opts.rupa); if (k.g && k.g.tahan) ok(ctx.MTTahan.ADEGAN[k.g.tahan.adegan], 'adegan ' + k.g.tahan.adegan);
}
for (const w of ['lempar', 'komidi']) ok(baca('S7Wahana').includes('G.' + w + ' = function'), 'wahana ' + w); T[43].wahana.mata.main(() => { }); ok(main.length === 1 && punyaMesin(main[0].kind) && main[0].opts.rounds.length === 3, 'Mata Pesta punya mesin dan tiga ronde');
const gd = T[45].g.opts(); ok(![gd.kicker, gd.title].some(x => /&\w+;/.test(x)), 'judul genderang tanpa kode mentah');

// ---- naskah ----
const sine = baca('CinemaS7c'), semua = [], Z = [];
for (const d of baru) {
  const k = T[d.n], w = k.wahana ? Object.values(k.wahana).map(x => x.kartu) : [];
  for (const b of [].concat(k.babak, k.a || [], k.z || [], w)) { ok(b[0] === null || C.tokoh(b[0]), 'tokoh ' + b[0]); ok(b[1].length <= 4, 'maksimal empat halaman'); for (const h of b[1]) { semua.push(h); ok(polos(h).length <= 220, `langkah ${d.n}: ${polos(h).length} karakter`); if (b[0] && b[0] !== 'upik' && /"/.test(polos(h))) ok(h.includes('s7-ar'), 'ucapan berbahasa asing punya terjemahan: ' + polos(h)); } if (b[4]) Z.push(b[4]); }
  for (const c of [k.pra, k.naik, k.post, k.sesudah]) if (c) { ok(sine.includes(`daftar('${c.kind}'`), 'sinematik ' + c.kind); ok(baca('GmS7').includes(`['${c.kind}'`), 'bisa diputar GM: ' + c.kind); ok(c.slides.every(s => s.length <= 110), 'subtitel pendek'); }
}
ok(T[50].babak[0][4] === 'Lorong Belakang', 'nama tempat asal Upik belum disebut');
const isi = semua.join(' ') + JSON.stringify(baru.map(d => [T[d.n].judul, T[d.n].siapa, T[d.n].next, T[d.n].samar, T[d.n].jelas, T[d.n].arah])) + JSON.stringify(C.BAB[5]) + Z.join(' ');
ok(!/malin|toogood|elephant|maharani|tidak bisa pulang|takkan kembali|—/i.test(isi), 'tidak ada rahasia cerita yang bocor'); ok(!/\bquest\b|\bstep\b|\bsaga 7\b|langkah \d/i.test(isi), 'tidak ada istilah teknis'); ok(!/malin/i.test(baca('S7Bab5') + sine + baca('S7Wahana')), 'rahasia terbesar aman di berkasnya');
for (const n of [39, 40]) ok(T[n].langit === 'malam' && !/zunglaland/i.test(JSON.stringify([T[n].babak, T[n].a, T[n].next, T[n].sub, T[n].tempat])), 'nama pulau belum disebut sebelum tiba'); ok(T[41].langitPra === 'malam', 'tirai malam sampai kembang api');

// ---- aturan wahana ----
const W = ctx.S7Wahana; for (let t = 0; t < 90; t += 0.25) ok(W.pita(t) > 0.2 && W.pita(t) < 0.75, 'lapisan angin selalu terjangkau'); ok(W.diPita(W.pita(3), 3) && !W.diPita(W.pita(3) + 0.2, 3), 'di dalam dan di luar lapisan angin');
ok(/S\.t > 40 \? 1 \/ 50/.test(baca('S7Wahana')), 'yang kesulitan tetap sampai'); ok(W.KETUK > 0.4 && W.KETUK < 1.2, 'irama kayuh wajar untuk jari');

// ---- pagar pulau tidak menegur kartu cerita yang disegarkan ----
ok(/\/\^s5s\/\.test\(p\)\) return;/.test(baca('S7Dunia')), 'penyegaran saat kartu terbuka tidak memunculkan pesan'); ok(/&& jauh\)/.test(baca('Perantau')), 'pembuka Mare tidak diputar di dunia lain');
const idx = baca('Index'), urut = n => idx.indexOf(`include('${n}')`); for (const [a, b] of [['CinemaS7b', 'CinemaS7c'], ['S6Tahan', 'S7Wahana'], ['S6Sembunyi', 'S7Wahana'], ['S7Wahana', 'S7Bab5'], ['S7Bab4', 'S7Bab5'], ['S7Bab5', 'GmS7']]) ok(urut(a) > 0 && urut(a) < urut(b), a + ' dimuat sebelum ' + b);
console.log('s7-bab5-klien lulus');
