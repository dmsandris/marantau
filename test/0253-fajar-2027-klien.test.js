// First Dawn of 2027 (klien): menjalankan skrip asli FajarPertama.html dan CinemaFajar.html dengan jam dan server tiruan.
// Tanpa acak, jam nyata, atau urutan.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const baca = f => fs.readFileSync(path.join(__dirname, '..', 'web', 'src', f), 'utf8');
const skrip = f => baca(f).match(/<script>([\s\S]*)<\/script>/)[1];
const KUNCI = 1000000000, MULAI = KUNCI + 60000, AKHIR = KUNCI + 86400000;

function dunia(o) {
  const w = { jam: o.jam, panggil: [], putar: [], sudah: !!o.sudah, gagal: false };
  const el = () => { const kelas = new Set(), anak = {}; const e = { style: {}, className: '', textContent: '', children: [], setAttribute() { }, remove() { w.ada = false; }, focus() { },
    classList: { add: k => kelas.add(k), remove: k => kelas.delete(k), contains: k => kelas.has(k), toggle: (k, v) => v ? kelas.add(k) : kelas.delete(k) },
    querySelector: s => anak[s] || (anak[s] = el()) }; return e; };
  const modal = el(); if (o.modal) modal.classList.add('open');
  const D = class extends Date { static now() { return w.jam; } };
  const ctx = {
    console, Math: Object.assign(Object.create(Math), { random: () => 0, min: Math.min, max: Math.max }), Date: D, innerWidth: 360, innerHeight: 640, ACH: [], bootDone: true, combatSceneOpen: false, currentPanel: o.panel || null,
    state: { player: { characterName: 'Kapten Uji' }, gameDay: 40, voyage: o.voyage || null }, meta: { u: { lama: 2 }, c: {}, v: [] },
    onTitle_: () => !!o.judul, closeModal: () => { modal.classList.remove('open'); }, metaGet_: () => ctx.meta, saveMetaLocal_() { }, syncMeta_() { w.sinkron = true; },
    setTimeout: (f, ms) => { if (!ms || ms < 1000) f(); return 0; }, setInterval: () => 0, clearInterval() { }, requestAnimationFrame: f => f(),
    MTCine: { play: (c, k, opts) => { w.putar.push({ k, opts }); return () => { }; } }, MTShip: { kdHooks: { muat: () => true } },
    document: { readyState: 'complete', hidden: false, body: { appendChild: e => { w.ov = e; w.ada = true; } }, addEventListener() { }, removeEventListener() { }, createElement: el, querySelector: () => null,
      getElementById: id => id === 'modalOverlay' ? modal : null, elementFromPoint: () => ({ closest: () => o.tertutup ? null : {} }) },
    google: { script: { get run() { let ok, no; const r = { withSuccessHandler: f => (ok = f, r), withFailureHandler: f => (no = f, r), api_fajar27: a => { w.panggil.push(a);
      if (w.gagal) return no(new Error('putus'));
      ok(a === 'status' ? (w.jam >= AKHIR ? { on: false } : { on: true, sudah: w.sudah, now: w.jam, kunci: KUNCI, mulai: MULAI, akhir: AKHIR }) : a === 'siap' ? { sudah: w.sudah, pawai: [{ nama: 'A', look: {} }, { nama: 'B', look: {} }] } : { ok: true }); } }; return r; } } }
  };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(skrip('FajarPertama.html'), ctx);
  w.maju = (dtk) => { for (let i = 0; i < dtk; i++) { w.jam += 1000; ctx.MTFajar._.detak(); } return w; };
  w.ctx = ctx; return w;
}

// menunggu 00.01, daftar pawai diambil lebih dulu, mulai tepat sesudah jamnya
let w = dunia({ jam: KUNCI - 20000 }).maju(70);
assert.ok(w.panggil.includes('siap') && !w.putar.length, 'pawai disiapkan sebelum 00.01, belum diputar');
w.maju(16);
assert.strictEqual(w.putar.length, 1, 'diputar sendiri sesudah 00.01'); assert.strictEqual(w.putar[0].k, 'fajar27');
assert.ok(w.panggil.includes('mulai'), 'medali dicatat server saat mulai');
// dilompat, kartu medali, simpan
const q = s => w.ov.querySelector(s), tick = t => w.putar[0].opts.tick(t);
tick(0.5); assert.ok(!q('.cb-skip').classList.contains('on'), 'Skip belum ada sebelum 1 detik');
tick(6); assert.ok(q('.cb-skip').classList.contains('on')); assert.strictEqual(q('.fj-doa').textContent, 'May your winds be kind and your seas be calm.');
q('.cb-skip').onclick(); assert.ok(q('.fj-tj').classList.contains('on') && w.putar[0].opts.lompat > 16, 'Skip menuju layar akhir dan kartu medali');
q('.fj-tj').querySelector('button').onclick();
assert.ok(!w.ada && w.panggil.includes('selesai') && w.ctx.meta.u.fajar2027 === 40 && w.ctx.meta.u.lama === 2, 'medali tersimpan, medali lama utuh');
w.maju(60); assert.strictEqual(w.putar.length, 1, 'tidak diulang');

// sudah ditonton di perangkat lain; login siang; lewat hari
assert.strictEqual(dunia({ jam: MULAI + 5000, sudah: true }).maju(60).putar.length, 0, 'sudah ditonton: tidak muncul');
assert.strictEqual(dunia({ jam: MULAI + 30000000 }).maju(10).putar.length, 1, 'login siang: langsung muncul');
assert.strictEqual(dunia({ jam: AKHIR + 5000 }).maju(60).putar.length, 0, 'tanggal 2: tidak muncul');
// tidak menyela
for (const [nama, o] of [['layar judul', { judul: true }], ['mini game menutup layar', { tertutup: true }], ['pertempuran menunggu', { voyage: { encounterPending: true } }],
  ['panel kasino', { modal: true, panel: 'kasino' }], ['kartu cerita di panel', { modal: true }]])
  assert.strictEqual(dunia(Object.assign({ jam: MULAI + 5000 }, o)).maju(60).putar.length, 0, 'menunggu: ' + nama);
w = dunia({ jam: MULAI + 5000, voyage: { inTransit: true, arriveAt: new Date(MULAI + 35000).toISOString() } }).maju(8);
assert.strictEqual(w.putar.length, 0, 'hampir merapat: menunggu'); w.ctx.state.voyage = null; w.maju(5); assert.strictEqual(w.putar.length, 1, 'sesudah merapat: muncul');
// server tak menjawab: ucapan tetap tampil (tanpa pawai)
w = dunia({ jam: MULAI + 5000 }); w.maju(1); w.gagal = true; w.maju(40);
assert.ok(w.putar.length === 1 && w.putar[0].opts.pawai.length === 0, 'pawai gagal dimuat: sinematik tetap muncul');

// standar teks: minimal 1,5 dtk dan 0,06 dtk per karakter; medali tersembunyi sampai didapat
const F = w.ctx.MTFajar._;
F.DOA.forEach((d, i) => { assert.ok(d[1] - d[0] >= Math.max(1.5, d[2].length * 0.06), 'cukup lama dibaca: ' + d[2]); if (i) assert.ok(d[0] >= F.DOA[i - 1][1], 'tidak bertumpuk'); });
assert.ok(F.MEDALI.tampil() === false && F.MEDALI.g({ u: {} })[0] === 0 && F.MEDALI.g({ u: { fajar2027: 5 } })[0] === 1);
const idx = baca('Index.html');
assert.ok(idx.indexOf("include('Cinema')") < idx.indexOf("include('CinemaFajar')") && idx.indexOf("include('CinemaFajar')") < idx.indexOf("include('FajarPertama')"), 'urutan muat');
new vm.Script(skrip('CinemaFajar.html'));
console.log('0253 fajar 2027 klien: lulus');
