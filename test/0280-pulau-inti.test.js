// Inti penghitung nilai BroomBack Island: 30 permainan dimainkan bot lalu dimainkan ulang; catatan palsu ditolak;
// salinan untuk HP sama persis dengan inti server; layanan menilai antrean. Semua bibit tetap.
const assert = require('assert'), fs = require('fs'), path = require('path'), cp = require('child_process');
const { main, I } = require('../tools/pulau-bot');
const akar = path.join(__dirname, '..');
(async () => {
  assert.strictEqual(I.KODE.length, 30);
  cp.execFileSync(process.execPath, [path.join(akar, 'tools/sync-pulau.js'), '--cek'], { stdio: 'pipe' });

  // hitungan inti tidak boleh memakai fungsi yang hasilnya bisa beda antar mesin HP dan server
  for (const f of ['dasar', 'satu', 'dua', 'tiga']) {
    const t = fs.readFileSync(path.join(akar, 'deploy/selfhost/pm/inti', f + '.js'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    const m = t.match(/Math\.(sin|cos|tan|atan2?|exp|log\w*|pow|hypot|random|asin|acos|cbrt|sinh|cosh|tanh)\b|Date\.now|new Date/); assert(!m, f + '.js memakai ' + (m && m[0]));
  }
  for (const kode of I.KODE) for (const bibit of [3, 1009, 1999999999]) {
    const a = main(kode, bibit), b = main(kode, bibit), log = JSON.parse(JSON.stringify(a.log)), nm = kode + '/' + bibit;
    assert.deepStrictEqual(a.log, b.log, nm + ': bibit sama = soal sama');
    const h = I.periksa(kode, bibit, log, a.lewat); assert(h.ok && Number.isSafeInteger(h.s) && Number.isSafeInteger(h.w) && h.s >= 0 && h.w >= 0, nm + ' ' + JSON.stringify(h));
    assert(I.G[kode].teks(h.s, h.w), nm + ': teks nilai');
    assert(JSON.stringify(a.log).length < 300000, nm + ': ukuran catatan');
    for (const palsu of [null, [], {}, { log: 5 }, { taps: 'x' }, { t: -1 }, { log: [[1e12, 'k', 1]] }, { s: 9e9, w: 1 }]) {
      const p = I.periksa(kode, bibit, palsu, a.lewat); assert(!p.ok || p.s === 0 || p.s <= h.s, nm + ': catatan kosong/rusak tidak bernilai ' + JSON.stringify(palsu) + JSON.stringify(p));
    }
  }
  // jawaban untuk soal lain tidak laku
  for (const kode of ['peti', 'kas', 'tali', 'jejak', 'jarum']) { let tolak = 0; for (let b = 1; b <= 5; b++) { const o = main(kode, b); if (!I.periksa(kode, b + 50, o.log, o.lewat).ok) tolak++; } assert(tolak >= 4, kode + ' jawaban soal lain laku ' + tolak); }
  // permainan bertahan: tidak bisa mengaku bermain lebih lama dari jam server
  for (const kode of ['pusaran', 'angin', 'ombak', 'selam']) { const o = main(kode, 21); const h = I.periksa(kode, 21, o.log, 3000); assert(!h.ok, kode + ' terlalu cepat harus ditolak'); }

  // Susur Ombak V2: 240 detik pertama persis sama dengan V1 (nilai lama tetap sebanding), sesudahnya masih ada laut; catatan dari HP lama berhenti di 240 detik
  const laut = [3, 1009, 1999999999].map(b => I.soal('ombak', b));
  assert.strictEqual(require('crypto').createHash('sha256').update(JSON.stringify(laut.map(P => P.course.filter(c => c.t < 237800)))).digest('hex').slice(0, 16), '40b4d1330e95654d', 'laut 240 detik pertama berubah');
  for (const [i, b] of [3, 1009, 1999999999].entries()) {
    const P = laut[i], taps = []; let lajur = 1, lalu = 0;
    for (const w of P.course) {   // selalu pindah tepat di tengah celah: semua rintangan bisa dilewati
      if ((w.m >> lajur) & 1) { const a = [0, 1, 2].filter(x => !((w.m >> x) & 1)).sort((x, y) => Math.abs(x - lajur) - Math.abs(y - lajur))[0], n = Math.abs(a - lajur); for (let q = 0; q < n; q++) taps.push({ t_ms: Math.round((lalu + w.t) / 2 - (n - 1) * 55 + q * 110), dir: a > lajur ? 1 : -1 }); lajur = a; }
      lalu = w.t + w.len;
    }
    const baru = I.periksa('ombak', b, { taps, v: 2 }, 900000), lama = I.periksa('ombak', b, { taps: taps.filter(t => t.t_ms <= 240000) }, 240000);
    assert(baru.ok && baru.s === 9000 && baru.w === 0, 'V2 ' + JSON.stringify(baru)); assert(lama.ok && lama.s === 2400, 'V1 ' + JSON.stringify(lama));
  }
  assert.strictEqual(I.G.ombak.V, 2); for (const k of I.KODE) assert((I.G[k].V || 1) <= I.V, k + ': versi aturan lebih baru daripada server');

  // layanan: ambil antrean, nilai, tulis; catatan rusak tidak menghentikan putaran
  const { buatServer } = require('../deploy/selfhost/pm/server'); const tulis = {}, o = main('kas', 5);
  const sv = buatServer({}, { log() { }, db: { async ambil(v) { assert.strictEqual(v, I.V); return { ramai: true, main: Object.keys(tulis).length ? [] : [{ id: 'x', kode: 'kas', bibit: 5, log: null, lewat: 1 }, { id: 'y', kode: 'kas', bibit: '5', log: o.log, lewat: o.lewat }, { id: 'z', kode: 'entah', bibit: 1, log: {}, lewat: 1 }] }; }, async nilai(id, h) { tulis[id] = h; }, async tutup() { } } });
  await sv.putaran(); assert(!tulis.x.ok && tulis.y.ok && !tulis.z.ok, JSON.stringify(tulis)); sv.tutup();
  console.log('OK inti BroomBack Island'); process.exit(0);
})().catch(e => { console.error('GAGAL:', e.stack || e); process.exit(1); });
