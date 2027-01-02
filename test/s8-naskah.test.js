// Saga 8: naskah, permainan, dan sinematik semua paket bab yang sudah terbit. Tanpa browser, tanpa jam, tanpa acak (benihnya tetap).
const fs = require('fs'), path = require('path'), vm = require('vm'), ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const SRC = path.join(__dirname, '../web/src'), D = path.join(SRC, 's8'), SANDI = { 4: 1, 12: 1, 19: 1, 26: 1, 30: 1, 43: 4, 52: 1, 57: 1, 66: 1, 72: 1, 96: 1, 107: 1, 117: 1 };
const cine = new Set(), diam = () => { }, ctx = { console: { log: diam, warn: diam, error: diam }, Math, setTimeout: diam, clearTimeout: diam, Image: function () { }, document: { getElementById: () => ({}), createElement: () => ({ style: {} }), head: { appendChild: diam } },
  S5CK: { C: {}, KAPAL: {} }, MTCine: { register: k => { ok(!cine.has(k), 'sinematik dobel ' + k); cine.add(k); } }, S8Inti: { esc: String, V: { jejak: { mulai: '2026-09-17', dari: 'sunda_empire', ke: 'bjorneo', n: 1234, sering: 'sunda_empire', seringN: 20, menang: 7 }, catat: {} }, siap: diam },
  localStorage: { getItem: () => null, setItem: diam }, state: { username: 'uji', player: { characterName: 'Uji' } }, cityById_: id => ({ CityId: id, Name: id, Type: 'TradeHub' }), playerAppearance_: () => ({ fem: 0 }), MTFace: { npc: () => ({}), svg: () => '<svg></svg>', sanitize: x => x }, cocoEpan_: () => ({ name: 'coco epan', ap: {} }) };
ctx.window = ctx; vm.createContext(ctx);
const muat = n => fs.readdirSync(path.join(D, n)).sort().forEach(f => vm.runInContext(fs.readFileSync(path.join(D, n, f), 'utf8'), ctx, { filename: n + '/' + f })); muat('dasar');
const S8 = ctx.S8, G = S8.G, R = S8.ATURAN, bab = fs.readdirSync(D).filter(n => /^bab-\d$/.test(n)).sort(); ok(bab.length && bab[0] === 'bab-1', 'paket bab ada');
const S7 = fs.readFileSync(path.join(SRC, 'S7Cerita.html'), 'utf8'), kenal = id => id in S8.TOKOH || new RegExp('\\n\\s+' + id + ': function').test(S7), KOTA = ['sunda_empire', 'joungjava', 'skitraw', 'toogood', 'ikn', 'paradiso', 'marie_regal', 'bjorneo', 'gading_island', 'otoland', 'empeer_depeer', 'freeyork', 'karang_garam', 'rantai_lama', 'zentul', 'laut'];
const polos = t => S8.kata(t).replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, '.'), c0 = { pundi: 9000, pilih: null };
S8.alat.ap = () => ({});

// ---- aturan permainan dengan data quest yang sebenarnya ----
function lelang(o) { // ada jalan menang dengan anggaran itu
  return (function lot(i, p, d, n) { if (n >= 3) return true; if (i >= o.lot.length) return false; return (function aku(h, b, g, punya) { if (lot(i + 1, p, d - (punya ? h : 0), n)) return true; for (const k of [1, 4]) { if (k === 4 && g) continue; const x = h + k * 50; if (x > p) continue; const s = { dompet: d, lk: 50, lot: { h: x, batas: b - (k === 4 ? 120 : 0) } }, t = R.lelang.lawan(s); if (t == null ? lot(i + 1, p - x, d, n + 1) : aku(t, s.lot.batas, g || k === 4, true)) return true; } return false; })(100, o.lot[i].batas, false, false); })(0, o.anggaran, o.dompet, 0); }
const PERIKSA = {
  pasar: (o, n) => { const u = o.hari.reduce((a, h) => { const isi = Object.values(h.minta).reduce((x, y) => x + y, 0); ok(isi <= o.palka, n + ' permintaan muat di gerobak'); const w = R.pasar(o.barang, h.minta, h.minta); ok(w > h.bagus, n + ' hari terbaik terasa bagus'); return a + w; }, 0); ok(u >= o.target * 1.2, n + ' target pasar terjangkau: ' + u); },
  bagi: (o, n) => { const p = o.orang.map(q => q.perlu), h = R.bagi(o.orang, p); ok(h.bayar <= o.uang && !h.kecewa.length, n + ' uangnya cukup'); ok(R.bagi(o.orang, p.map(() => 2)).bayar > o.uang, n + ' tidak bisa melunasi semua'); },
  olah: (o, n) => ok(R.olah(0.9) === 0 && R.olah(0.5) === 1 && R.olah(0.1) === 2, n),
  barter: (o, n) => { const j = R.barter(o); ok(j && j.length >= 6, n + ' rantai tukar'); o.orang.forEach(q => ok(o.barang[q.mau] && o.barang[q.beri], n + ' barang ' + q.nama)); },
  rute: (o, n) => { const m = R.rute(o).untung; ok(m > 0 && o.kota.length === o.letak.length && o.jalan.every((J, i) => J.every(j => o.jalan[j].includes(i))), n + ' jalan dua arah'); },
  harga: (o, n) => { ok(R.harga(o, o.modal, 1).pulang === 0 && R.harga(o, o.modal + 5, 2).pulang === 0, n + ' semua kebagian'); ok(R.harga(o, o.modal, o.stok).pulang > 0 && R.harga(o, o.modal * 4, 1).pulang > 0, n + ' dua-duanya harus diatur'); },
  patungan: (o, n) => { const b = o.musim.reduce((u, m) => Math.max(...m.usaha.map(v => R.patungan(u, 1, v))), o.modal); ok(b >= o.target * 1.05, n + ' target patungan: ' + b); ok(o.musim.every(m => m.usaha.filter(v => v.hasil > 0).length === 1), n + ' satu usaha baik tiap musim'); },
  tebak: (o, n) => o.soal.forEach((s, i) => { ok(kenal(s.tokoh) && s.pilih.length >= 3 && new Set(s.pilih).size === s.pilih.length && (s.benar || 0) < s.pilih.length, n + ' tebakan ' + i); ok(polos(s.tanya).length <= 260 && (!s.bagus || polos(s.bagus).length <= 240), n + ' panjang tebakan ' + i); }),
  amati: (o, n) => ok(o.baris.filter(b => b.janggal).length === 3 && o.baris.every(b => b.isi.length === 2), n + ' tiga yang janggal'),
  pesan: (o, n) => o.babak.forEach(b => ok(b.siapa > 0 && b.siapa < o.robot.length && b.asli !== b.ubah, n + ' pesan')),
  pasang: (o, n) => ok(new Set(o.orang.map(q => q.mau)).size === o.orang.length && o.orang.every(q => o.kartu[q.mau] && kenal(q.tokoh)), n + ' satu kartu satu orang'),
  antre: (o, n) => { ok(R.antre(o.loket).length === o.loket.length, n + ' semua cap bisa didapat'); ok(o.loket.filter(q => !q.syarat.length).length === 1, n + ' hanya satu yang bisa memulai'); },
  jujur: (o, n) => ok(R.jujur(o.orang).length === 1, n + ' tepat satu ketua'),
  tawar: (o, n) => { for (const t of [o.batas, o.batas * 1.05, o.target]) { const s = { harga: o.buka, batas: o.batas, sabar: 5, n: 0 }; let beres = false; for (let i = 0; i < 5 && !beres && s.sabar > 0; i++) { if (i === 2) { ok(R.tawar.pergi(s).mempan, n + ' pura-pura pergi mempan sesudah ia ragu'); continue; } beres = R.tawar.nilai(s, t).setuju; } ok(beres, n + ' bisa sepakat di ' + t); } const s = { harga: o.buka, batas: o.batas, sabar: 5, n: 0 }; ok(!R.tawar.pergi(s).mempan, n + ' pergi terlalu cepat tidak mempan'); ok(o.target < o.buka / 2, n); },
  gaji: (o, n) => { const v = o.maks / 600 * 50, N = o.hal.map(h => h.nilai).sort((a, b) => b - a); ok(v + N[0] >= 72 && v + N[1] + N[2] < 72, n + ' uang saja tidak cukup'); },
  lelang: (o, n) => ok(lelang(o) && o.lot.length === 5, n + ' lelang bisa dimenangkan'), lama: (o, n) => ok(o.kode && o.usai && o.kurang && kenal(o.npc), n + ' permainan lama')
};
// permainan kanvas dimainkan program sampai selesai
function bot(M, o, n, g, T) { const op = Object.assign({}, o, { n, gagal: g }), S = M.baru(op, G.acak(n * 7919 + g * 104729 + 17), T); S.T = T; S.ev = S.ev || []; let t = 0; while (!S.usai && t < 260) { M.langkah(S, 0.02, Object.assign({ x: 50, y: 120, tekan: false, ketuk: [], geser: [], aksi: 0 }, M.bot(S))); S.ev.length = 0; t += 0.02; } return S.usai === 'menang'; }

let quest = 0, adegan = 0; const pernah = new Set();
bab.forEach((nama, k) => {
  const lama = new Set(cine); muat(nama); const baru = [...cine].filter(x => !lama.has(x)), dipakai = new Set();
  for (let n = k * 30 + 1; n <= k * 30 + 30; n++) {
    const q = S8.Q[n], L = 'Quest ' + n; ok(q && q.judul && q.alur.length && q.next, L + ' lengkap'); ok(KOTA.includes(q.kota) || S8.LATAR && q.kota in S8.LATAR || /^bandar_sampai$/.test(q.kota), L + ' kota ' + q.kota); quest++; let jawab = [], main = 0, kata = 0;
    q.alur.forEach((l, i) => {
      const P = L + ' langkah ' + (i + 1); ok(typeof l[0] === 'string' && ['kata', 'pilih', 'cari', 'jawab', 'layar', 'kota', 'cine', 'main', 'pundi', 'jalan', 'keliling'].includes(l[0]), P + ' jenis ' + l[0]);
      const halaman = (h, t) => { ok(t == null || kenal(t), P + ' tokoh ' + t); ok(h.length >= 1 && h.length <= 4, P + ' paling banyak 4 halaman'); h.forEach(x => { const s = polos(typeof x === 'function' ? x(c0) : x); ok(s.length > 1 && s.length <= 250, P + ' panjang halaman ' + s.length + ': ' + s); ok(!/undefined|NaN|\{|null/.test(s), P + ' isian: ' + s); ok((s.match(/"/g) || []).length % 2 === 0, P + ' tanda kutip: ' + s); }); };
      if (l[0] === 'kata') { kata++; halaman(l[2], l[1]); (l[3] || []).forEach(j => ok(polos(j).length <= 64, P + ' jawaban terlalu panjang')); }
      if (l[0] === 'keliling') { ok(Object.keys(l[1].orang).length >= (l[1].perlu || 1), P); Object.values(l[1].orang).forEach(o => halaman([o[1]], o[0])); }
      if (l[0] === 'cari') ok(l[1].di && l[1].samar && l[1].jelas, P + ' petunjuk cari'); if (l[0] === 'pundi') ok(typeof l[1] === 'number' || typeof l[1] === 'function', P);
      if (l[0] === 'jawab') { jawab.push(l[1].bagian || 1); ok(kenal(l[1].tokoh) && l[1].tanya && l[1].bantu && l[1].salah.length, P + ' teka-teki'); ok(polos(l[1].tanya).length <= 260, P + ' panjang teka-teki'); }
      if (l[0] === 'cine') { const o = l[1]; adegan++; ok(baru.includes(o.kind) && !dipakai.has(o.kind), P + ' sinematik ' + o.kind); dipakai.add(o.kind); ok(o.intro >= 2500 && o.slides.length >= 1 && o.slides.every(s => polos(s).length <= 220), P + ' keterangan sinematik'); }
      if (l[0] === 'main') {
        main++; const o = typeof l[2] === 'function' ? l[2](c0) : l[2], M = R[l[1]]; ok(S8.MESIN[l[1]], P + ' permainan ' + l[1]); pernah.add(l[1]); if (PERIKSA[l[1]]) PERIKSA[l[1]](o, P);
        if (M && M.baru) { const T = [160, 205]; ok(M.judul && (o.cara || M.cara), P + ' cara main'); T.forEach(t => { const m = [0, 1, 2, 3, 4].map(g => bot(M, o, n, g, t)); ok(m[0] || l[1] === 'jaring', P + ' bisa dimenangkan di percobaan pertama (' + l[1] + ', ' + t + ')'); ok(m.filter(Boolean).length >= 2 && (m[3] || m[4]), P + ' makin longgar, tetap bisa dimenangkan: ' + m); }); }
        else ok(PERIKSA[l[1]] || M, P + ' tidak punya pemeriksa: ' + l[1]);
      }
    });
    ok(jawab.length === (SANDI[n] || 0) && jawab.every((b, i) => b === i + 1), L + ' bagian sandi: ' + jawab); ok(main + jawab.length || q.alur.some(l => l[0] === 'jalan' || l[0] === 'keliling'), L + ' dimainkan, bukan hanya dibaca'); ok(kata <= 4, L + ' terlalu banyak kartu bicara');
  }
  ok(baru.length === dipakai.size, nama + ' sinematik yang tidak dipakai: ' + baru.filter(x => !dipakai.has(x)));
});
console.log('s8-naskah: lulus ·', quest, 'quest ·', adegan, 'sinematik ·', pernah.size, 'permainan');
