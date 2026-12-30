// Saga 7 Bab 7 di klien: naskah dan server sepakat, semua permainan punya mesinnya, letak ketiga pulau tidak terbaca di berkas, dan aturan kedua bos. Tanpa browser.
const fs = require('fs'), path = require('path'), vm = require('vm'), ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const baca = f => fs.readFileSync(path.join(__dirname, '../web/src', f + '.html'), 'utf8'), skrip = f => [...baca(f).matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n;');
const polos = h => h.replace(/<small class="s7-ar">[\s\S]*?<\/small>/g, '').replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, "'");
const ACH = [], main = [], kabar = [], simpan = {}, dom = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() { }, createElement: () => ({ innerHTML: '', style: {}, setAttribute() { }, appendChild() { }, classList: { add() { } }, get textContent() { return this.innerHTML.replace(/<[^>]+>/g, ''); } }) }; dom.head = dom.body = dom.createElement();
const ctx = { console, ACH, showToast() { }, document: dom, state: null, currentPanel: null, atob: s => Buffer.from(s, 'base64').toString('latin1'), localStorage: { getItem: k => simpan[k] || null, setItem: (k, v) => { simpan[k] = String(v); }, removeItem: k => { delete simpan[k]; } }, setInterval() { }, setTimeout() { }, addEventListener() { }, matchMedia: () => ({ matches: false }), S5Kartu: { aktif: () => null, buka() { }, tutup() { } }, MTFace: { npc: () => ({}), svg: () => '<svg></svg>' }, WW: { robotSvg: () => '<svg></svg>' }, MTSembunyi: { RUPA: {}, orang() { } }, MTTahan: { ADEGAN: {} },
  S5M: { alat: { sibuk: () => false, setSibuk() { }, modalTerbuka: () => false, bukaModal: () => ({}), host: () => ({}), close() { }, au() { }, cine() { }, game() { }, tokohMare: () => ({ nama: 'dwi', gelar: '', wajah: '' }) } }, wrap_() { }, openPanel() { }, S7Dunia: { babak: () => 1 } };
ctx.window = ctx; vm.createContext(ctx); for (const f of ['GudangGames', 'S7Cerita', 'S7Warga', 'S7Pintu', 'S7Bab4', 'S7Wahana', 'S7Bab5', 'S7Tempur', 'S7Bab6', 'S7Bos', 'S7Bab7']) vm.runInContext(skrip(f), ctx);
const langkah = f => JSON.parse(fs.readFileSync(path.join(__dirname, '../supabase/migrations', f), 'utf8').match(/function game\.s7_steps\(\)[\s\S]*?select '([\s\S]*?)'::jsonb/)[1]);
const C = ctx.S7Cerita, T = C.T, server = langkah('0272-s7-bab7.sql'), lama = langkah('0271-s7-bab6.sql'), baru = server.filter(d => d.n >= 63 && d.n <= 71), sine = baca('CinemaS7e');
const pasca = k => k.pPost ? Object.values(k.pPost) : [k.post], ingat = k => k.zIngat ? [].concat(k.zIngat.jujur, k.zIngat.lain) : [];

// ---- klien dan server sepakat ----
ok(JSON.stringify(server.slice(0, 62)) === JSON.stringify(lama), 'langkah 1-62 tidak berubah'); ok(baru.length === 9 && server.every((d, i) => d.n === i + 1), 'langkah 63-71 berurutan');
const mare = baca('S5Mare');
for (const d of baru) {
  const k = T[d.n]; ok(k && k.judul && k.siapa && k.tempat && k.babak.length, 'langkah ' + d.n + ' lengkap');
  if (d.cari) { ok(k.samar && k.jelas && k.panel === d.at && k.arah.length === 2, 'petunjuk langkah cari ' + d.n); ok(baca('S7Dunia').includes(`      ${d.at}: { n:`), 'tempat ' + d.at); } if (d.g) ok(k.g, 'langkah ' + d.n + ' punya permainan');
  if (k.g && k.g.kind) ok(mare.includes(k.g.kind + ': window.') && ctx.MTSembunyi.RUPA[k.g.opts.rupa], 'mesin permainan ' + k.g.kind + ' terdaftar'); if (k.g && k.g.wahana) ok(typeof ctx.S7Wahana.G[k.g.wahana] === 'function', 'permainan ' + k.g.wahana);
}
ok(server[64].pilih.join() === T[65].pilihan.map(p => p.k).join() && server[64].pilih.every(p => T[65].pPost[p]), 'dua cara menutup pertunjukan, dua sinematik'); ok(server[63].s !== server[64].s || T[65].lagi, 'berpindah pulau punya petunjuk');

// ---- naskah ----
const LEMBAH = ['ranti', 'mande', 'upik'], semua = [];
for (const d of baru) {
  const k = T[d.n];
  for (const b of [].concat(k.babak, k.a || [], k.z || [], ingat(k))) { ok(b[0] === null || C.tokoh(b[0]), 'tokoh ' + b[0]); ok(b[1].length <= 4, 'maksimal empat halaman'); for (const h of b[1]) { semua.push(h); ok(polos(h).length <= 220, `langkah ${d.n}: ${polos(h).length} karakter`); if (b[0]) ok(LEMBAH.includes(b[0]) !== h.includes('s7-ar'), `langkah ${d.n}: terjemahan hanya untuk ucapan berbahasa Inggris (${b[0]})`); } }
  for (const c of [k.pra, k.naik, k.sesudah].concat(pasca(k))) if (c) { ok(sine.includes(`daftar('${c.kind}'`), 'sinematik ' + c.kind); ok(baca('GmS7').includes(`['${c.kind}'`), 'bisa diputar GM: ' + c.kind); ok(c.slides.every(s => s.length <= 150), 'subtitel pendek'); }
}
const isi = semua.join(' ') + JSON.stringify(baru.map(d => [T[d.n].judul, T[d.n].siapa, T[d.n].next, T[d.n].samar, T[d.n].jelas, T[d.n].arah])) + JSON.stringify(C.BAB[7]); ok(!/malin|masa lalu|tidak bisa pulang|takkan kembali|—/i.test(isi), 'tidak ada rahasia cerita yang bocor'); ok(!/\bquest\b|\bstep\b|\bsaga 7\b|langkah \d/i.test(isi), 'tidak ada istilah teknis');
for (const f of ['S7Bab7', 'CinemaS7e', 'S7Bos', 'GmS7']) { if (f !== 'GmS7') ok(!/toogood|paradiso|marie regal/i.test(baca(f)), 'letak ketiga pulau tidak terbaca di berkas ' + f); ok(!/malin/i.test(baca(f)), 'satu nama tidak terbaca di berkas ' + f); }
const dua = sine.match(/NM = \[([^\]]+)\]/)[1].split(',').map(x => ctx.atob(x.trim().slice(1, -1))); ok(dua.join() === 'TooGood,Paradiso,Marie Regal', 'tapi terbaca di peta, urutannya sama dengan Atlantis, Zunglaland, Elephant Valley');

// ---- ucapan Mande mengikuti jawaban lama; tanpa catatan dianggap diam ----
const coba = data => { let kartu; ctx.state = { s5: { dunia: 'seberang', s7: { step: 64, data, hilang: true } } }; const s = skrip('S7Cerita').match(/function ingat\(q\) \{[^\n]*\}/)[0]; kartu = new Function('st', s + '; return ingat;')(() => ctx.state.s5.s7)(T[64].zIngat); return kartu[0][1][0]; };
ok(/gemetar/.test(coba({ pilih55: 'jujur' })) && /matang/.test(coba({ pilih55: 'diam' })) && /matang/.test(coba({})), 'Mande ingat jawabanmu');

// ---- gerbang utama: menang sekali, sesudah itu langsung ke sumbu; kalah dilaporkan ----
let akhir = null; ctx.S7Wahana.main = (n, o, cb) => { main.push(n); cb(akhir); }; const q = { A: { close() { }, setSibuk() { } }, call: a => kabar.push(a), jalankan: () => kabar.push('ulang'), jawab: (n, k) => kabar.push([n, k]), babak: (id, l, o) => { main.push('sumbu'); q.o = o; } };
akhir = { kalah: true }; T[71].g.khusus(71, q); ok(kabar.length === 1 && kabar[0].join() === 'gagal,71', 'kalah dilaporkan ke server'); akhir = { cancelled: true }; T[71].g.khusus(71, q); ok(kabar[1] === 'ulang' && !main.includes('sumbu'), 'mundur tidak dihitung'); akhir = { selesai: true }; T[71].g.khusus(71, q); T[71].g.khusus(71, q); ok(main.join() === 'regent,regent,regent,sumbu,sumbu', 'yang sudah menang tidak bertempur lagi');
ok(q.o.pilihan.length === server[70].pilih.length, 'dua kalimat untuk Ranti'); q.o.pilihan.forEach(p => p.fn()); ok(kabar.slice(2).map(x => x[1]).join() === server[70].pilih.join(), 'jawabannya dikenal server');

// ---- Tanda Jasa: tersembunyi sampai didapat ----
const jasa = n => { ctx.state = { s5: { s7: { step: n } } }; return ACH.filter(a => /^s7_/.test(a.id) && a.tampil()).map(a => a.n + a.g()[0]).join(); }; ok(jasa(63) === '' && jasa(64) === 'Kau Tidak Gagal1' && jasa(65) === 'Kau Tidak Gagal1,Kursi Nomor Satu1', 'dua Tanda Jasa muncul tepat waktu');
const wj = []; ctx.MTFace.svg = () => '<svg></svg>'; for (const n of [61, 62]) { ctx.state = { s5: { s7: { step: n } } }; wj.push(ctx.S7Warga.tokoh('jaeho', 1).wajah); } ok(wj[0] !== wj[1] && wj[1] === '<svg></svg>', 'Jae Ho kehilangan topinya sejak malam ia mendayung'); ok(C.tokoh(null) === null, 'kartu narasi tanpa tokoh tetap tampil'); ok(ctx.S7Warga.tokoh('gleam', 2).wajah !== ctx.S7Warga.tokoh('gleam:polos', 2).wajah, 'senyum Gleam luntur');

// ---- aturan kedua bos ----
const B = ctx.S7Bos; ok([0, 1, 2].every(b => B.selaluAman(b)), 'di tiap babak selalu ada tempat aman yang terjangkau'); ok([0, 1, 2].every(b => B.BABAK[b].birama.every(r => r.filter(x => !x.length).length >= 1 && r[r.length - 1].length === 0)), 'tiap birama ditutup jeda'); ok(B.BABAK[1].bpm > B.BABAK[0].bpm, 'babak kedua lebih cepat');
ok(B.nyawa(0) === 5 && B.nyawa(1) === 7 && B.nyawa(9) === 9 && B.retakMeleset(1) < B.retakMeleset(0) && B.retakMeleset(9) > 0, 'sesudah kalah lebih longgar, ada batasnya'); ok(100 / B.retakMeleset(0) >= 20, 'gerbangnya memaafkan sedikitnya dua puluh tembakan meleset'); ok(B.GELOMBANG.length === 3 && B.BUKU.filter(b => b[3]).length === 3 && B.BUKU.every(b => !!b[3] === (b[1] !== b[2])), 'tiga gelombang patroli; tiga baris yang tidak cocok');
const idx = baca('Index'), urut = n => idx.indexOf(`include('${n}')`); for (const [a, b] of [['S7Wahana', 'S7Bos'], ['S7Tempur', 'S7Bos'], ['S7Bos', 'CinemaS7e'], ['CinemaS7d', 'CinemaS7e'], ['CinemaS7c', 'CinemaS7e'], ['S7Bab6', 'S7Bab7'], ['CinemaS7e', 'S7Bab7'], ['S7Bab7', 'GmS7']]) ok(urut(a) > 0 && urut(a) < urut(b), a + ' dimuat sebelum ' + b);
console.log('s7-bab7-klien lulus');
