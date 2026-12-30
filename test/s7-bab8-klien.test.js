// Saga 7 Bab 8 di klien: naskah dan server sepakat, percakapan mengikuti jawaban lama, tidak ada permainan yang bisa buntu, langkah 80 berbagian, dan nama-nama yang disimpan tidak terbaca di berkas. Tanpa browser.
const fs = require('fs'), path = require('path'), vm = require('vm'), ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const baca = f => fs.readFileSync(path.join(__dirname, '../web/src', f + '.html'), 'utf8'), skrip = f => [...baca(f).matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n;');
const polos = h => h.replace(/<small class="s7-ar">[\s\S]*?<\/small>/g, '').replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, "'");
const ACH = [], simpan = {}, dom = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() { }, createElement: () => ({ innerHTML: '', style: {}, setAttribute() { }, appendChild() { }, classList: { add() { } }, get textContent() { return this.innerHTML.replace(/<[^>]+>/g, ''); } }) }; dom.head = dom.body = dom.createElement();
const A = { sibuk: () => false, setSibuk() { }, modalTerbuka: () => false, bukaModal: () => ({}), host: () => ({}), close() { }, au() { }, cine() { }, game() { }, tokohMare: () => ({ nama: 'dwi', gelar: '', wajah: '' }) };
const ctx = { console, ACH, showToast() { }, document: dom, state: null, currentPanel: null, atob: s => Buffer.from(s, 'base64').toString('latin1'), localStorage: { getItem: k => simpan[k] || null, setItem: (k, v) => { simpan[k] = String(v); }, removeItem: k => { delete simpan[k]; } }, setInterval() { }, setTimeout() { }, addEventListener() { }, matchMedia: () => ({ matches: false }), S5Kartu: { aktif: () => null, buka() { }, tutup() { } }, MTFace: { npc: () => ({}), svg: () => '<svg></svg>' }, WW: { robotSvg: () => '<svg></svg>' }, MTSembunyi: { RUPA: {}, orang() { } }, MTTahan: { ADEGAN: {} },
  S5M: { alat: A }, wrap_() { }, openPanel() { }, S7Dunia: { babak: () => 1, nama: () => 'Sansan' } };
ctx.window = ctx; vm.createContext(ctx); for (const f of ['GudangGames', 'S7Cerita', 'S7Warga', 'S7Pintu', 'S7Bab4', 'S7Wahana', 'S7Bab5', 'S7Tempur', 'S7Bab6', 'S7Bos', 'S7Bab7', 'S7Akhir', 'S7Bab8']) vm.runInContext(skrip(f), ctx);
const langkah = f => JSON.parse(fs.readFileSync(path.join(__dirname, '../supabase/migrations', f), 'utf8').match(/function game\.s7_steps\(\)[\s\S]*?select '([\s\S]*?)'::jsonb/)[1]);
const C = ctx.S7Cerita, T = C.T, W = ctx.S7Warga, X = ctx.S7Akhir, P = ctx.S7Pintu, server = langkah('0273-s7-bab8.sql'), lama = langkah('0272-s7-bab7.sql'), sine = baca('CinemaS7f'), gm = baca('GmS7');

// ---- klien dan server sepakat ----
ok(server.length === 80 && server.every((d, i) => d.n === i + 1) && JSON.stringify(server.slice(0, 70)) === JSON.stringify(lama.slice(0, 70)), 'langkah 1-70 tidak berubah, 80 langkah berurutan');
const BG = ctx.S7Bab8.BAGIAN, bagian = server[79].bagian, naskah = server.slice(71, 79).map(d => [d.n, T[d.n], d]).concat(bagian.map(b => [80, BG[b.k], b]));
ok(bagian.map(b => b.k).join() === Object.keys(BG).join(), 'tiga bagian langkah 80 punya naskah'); ok(naskah.every(q => q[1] && q[1].judul && q[1].siapa && q[1].tempat && q[1].babak.length), 'semua langkah lengkap');
for (const [n, k, d] of naskah) { ok(!!d.pilih === !!k.pilihan && (!d.pilih || d.pilih.join() === k.pilihan.map(p => p.k).join()), 'pilihan langkah ' + n + ' dikenal server'); if (k.g && k.g.wahana) ok(typeof ctx.S7Wahana.G[k.g.wahana] === 'function', 'permainan ' + k.g.wahana); if (k.g && k.g.pintu) ok(P.MODE[k.g.pintu.mode], 'mode pintu air'); if (k.g && k.g.tahan) ok(ctx.MTTahan.ADEGAN[k.g.tahan.adegan], 'adegan tahan'); for (const p of k.pilihan || []) if (p.dulu) ok(typeof ctx.S7Wahana.G[p.dulu] === 'function', 'permainan sebelum jawaban'); }

// ---- naskah ----
const INGGRIS = ['teplon', 'jaeho', 'gleam', 'crumb', 'vane'], rata = L => [].concat(...(L || []).map(b => Array.isArray(b) ? [b] : [].concat(...Object.keys(b).filter(k => k !== 'langkah').map(k => b[k])))), semua = [];
for (const [n, k] of naskah) {
  for (const b of rata(k.babak).concat(rata(k.a), ...Object.values(k.aPilih || {}).map(rata))) { ok(b[0] === null || C.tokoh(b[0]), 'tokoh ' + b[0]); ok(b[1].length <= 4, 'maksimal empat halaman'); for (const h of b[1]) { semua.push(h); ok(polos(h).length <= 220, `langkah ${n}: ${polos(h).length} karakter`); if (b[0]) ok(INGGRIS.includes(b[0]) === h.includes('s7-ar'), `langkah ${n}: terjemahan hanya untuk ucapan berbahasa Inggris (${b[0]})`); } }
  for (const c of [].concat(k.pra, k.naik, k.post, k.sesudah, Object.values(k.pPost || {}))) if (c) { ok(sine.includes(`'${c.kind}'`), 'sinematik ' + c.kind); ok(gm.includes(`['${c.kind}'`), 'bisa diputar GM: ' + c.kind); ok(c.slides.every(s => s.length <= 150), 'subtitel pendek'); }
}
const isi = semua.join(' ') + JSON.stringify(naskah.map(q => [q[1].judul, q[1].next, q[1].lagi])) + JSON.stringify(C.BAB[8]) + JSON.stringify(X.ANTAR) + JSON.stringify(X.ISIK); ok(!/—/.test(isi), 'tanpa tanda pisah panjang'); ok(!/\bquest\b|\bstep\b|\bsaga 7\b|langkah \d/i.test(isi), 'tidak ada istilah teknis'); ok(!/toogood|paradiso|marie regal/i.test(isi), 'nama pulau tidak disebut di kartu');
for (const f of ['S7Bab8', 'S7Akhir', 'CinemaS7f', 'GmS7', 'S7Pintu', 'S7Bab4']) { ok(!/malin/i.test(baca(f)), 'satu nama tidak terbaca di berkas ' + f); if (f !== 'GmS7' && f !== 'S7Bab4') ok(!/toogood|paradiso|marie regal/i.test(baca(f)), 'nama pulau tidak terbaca di berkas ' + f); }
ok(C.tokoh('dia').nama === ctx.atob('TWFsaW4='), 'mulai langkah 72 ia memakai namanya sendiri'); ok(C.tokoh(null) === null, 'kartu narasi tanpa tokoh tetap tampil'); ok(semua.filter(h => /jadilah batu/i.test(h)).length === 1, 'kalimat itu diucapkan satu kali');

// ---- percakapan mengikuti jawaban lama; tanpa catatan ada bawaannya ----
const urai = (L, data) => new Function('st', skrip('S7Cerita').match(/function urai\(L\) \{[^\n]*\}/)[0] + skrip('S7Cerita').match(/function ingat\(q\) \{[^\n]*\}/)[0] + '; return urai;')(() => ({ data }))(L).map(b => b[1].join('')).join('|');
ok(/mengaku/.test(urai(T[76].a, { pilih55: 'jujur' })) && /belum bilang/.test(urai(T[76].a, { pilih55: 'diam' })) && /belum bilang/.test(urai(T[76].a, {})), 'Mande ingat jawabanmu'); ok(/sempat memilih pulang/.test(urai(T[77].babak, { pilih73: 'pulang' })) && /tidak bertanya/.test(urai(T[77].babak, { pilih73: 'pasang' })) && /tidak bertanya/.test(urai(T[77].babak, {})), 'ia ingat pilihanmu');

// ---- langkah 80: tiap bagian dikirim dengan namanya, dan penutupnya memakai naskah bagian yang baru selesai ----
const sedang = b => { ctx.state = { s5: { dunia: 'mare', s7: { step: b ? 79 : 80, data: {}, d: b ? Object.assign({ n: 80 }, b) : null } } }; };
for (const b of bagian) { sedang(b); ok(T[80] === BG[b.k], 'naskah mengikuti bagian ' + b.k); } sedang(null); ok(T[80] === BG.bank, 'sesudah tamat tetap ada naskahnya');
ok(/\['bagian', n, d\.k\]/.test(skrip('S7Cerita')) && !/'bagian'/.test(skrip('S7Bab8')), 'aksi bagian dikirim oleh mesin cerita'); ok(BG.bank.akhiri && BG.bank.sesudah.slides.length === 4, 'epilog empat gambar lalu layar penutup'); ok(BG.ros.lagi && BG.bank.lagi && BG.dorus.next === BG.ros.lagi && BG.ros.aPilih.betul && BG.ros.aPilih.dengar && BG.ros.next === BG.bank.lagi, 'petunjuk bagian berikutnya tetap terbaca di Jejak');

// ---- tujuh kapal: 62 penghuni tepat satu kali, dan antrean keluarga tidak pernah buntu ----
const naik = [].concat(...X.KAPAL), warga = Object.keys(W.ISI); ok(X.KAPAL.length === 7 && naik.length === 62 && new Set(naik).size === 62 && warga.every(w => naik.includes(w)) && naik.every(w => warga.includes(w)), 'semua penghuni naik tepat satu kali'); ok(X.KAPAL.every(k => k.length <= 10) && X.KAPAL.map(k => k[0]).sort().join() === X.ANTAR.map(a => a.o).sort().join(), 'tiap kapal dipimpin orang yang kelak memilih pulaunya');
ok(X.KELUARGA.reduce((a, b) => a + b, 0) === 7 * X.KURSI && X.KELUARGA.every((n, i, L) => !i || n <= L[i - 1]) && X.selaluMuat(), 'apa pun susunannya, semua keluarga dapat kursi'); for (const n of new Set(X.KELUARGA)) ok(X.ISIK[n].length === X.KELUARGA.filter(k => k === n).length, 'tiap keluarga punya sebutannya sendiri');
ok(new Set(X.ANTAR.map(a => a.pulau)).size === 7 && X.CIRI.length === 7 && X.ANTAR.every(a => a.mau && a.benar && a.salah), 'tujuh pemimpin, tujuh pulau');

// ---- panel GM: tiap tombol permainan Bab 8 sungguh membuka sesuatu ----
const buka = []; ctx.S7Wahana.main = n => { buka.push(n); }; ctx.MTTahan.main = o => { buka.push(o.adegan); }; const pm = P.main, kr = X.kredit; P.main = o => { buka.push(o.mode); }; X.kredit = () => { buka.push('kredit'); }; sedang(null); const tombol = [...gm.matchAll(/\[(7[2-9]|80), '/g)].map(m => +m[1]); tombol.forEach(n => C.main(n)); ok(tombol.length === 7 && buka.join() === 'haluan,s7nama,terakhir,naik,roda,kanvas,kredit', 'tombol GM: ' + buka); P.main = pm; X.kredit = kr;

// ---- pintu air malam terakhir ----
const M = P.MODE.terakhir, target = [0, 1, 2].map(g => P.sasaran(M, g, 0)); ok(target.join() === [...target].sort((a, b) => a - b).join() && target[0] > 0, 'tiga gelombang makin ramai'); ok([0, 1, 2].every(g => P.sasaran(M, g, 9) >= 3 && P.sasaran(M, g, 9) <= target[g]), 'sesudah gagal makin longgar, ada batasnya');

// ---- Tanda Jasa: tersembunyi sampai didapat; pajangan sesudah tamat ----
const jasa = n => { ctx.state = { s5: { s7: { step: n, data: {} } } }; return ACH.filter(a => /^s7_(batu|perantau)$/.test(a.id) && a.tampil()).map(a => a.n + a.g()[0]).join(); }; ok(jasa(76) === '' && jasa(77) === 'Jadilah Batu1' && jasa(79) === 'Jadilah Batu1' && jasa(80) === 'Jadilah Batu1,Perantau Pertama1', 'dua Tanda Jasa muncul tepat waktu'); ok(X.tamat() && !(ctx.state.s5.s7.step = 79, X.tamat()), 'Paku Upik hanya sesudah tamat');
const idx = baca('Index'), urut = n => idx.indexOf(`include('${n}')`); for (const [a, b] of [['S7Wahana', 'S7Akhir'], ['S7Warga', 'S7Akhir'], ['CinemaS7e', 'CinemaS7f'], ['CinemaS7f', 'S7Bab8'], ['S7Akhir', 'S7Bab8'], ['S7Bab7', 'S7Bab8'], ['S7Bab8', 'GmS7']]) ok(urut(a) > 0 && urut(a) < urut(b), a + ' dimuat sebelum ' + b);
console.log('s7-bab8-klien lulus');
