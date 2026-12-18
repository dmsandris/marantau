// Murka JD · S6 + cut-in "ARMADA JHONPEACE" (JdAkhir.html + CinemaJd.html), disetujui pemilik 18 Des 2026 (lingkup C, sekali per perangkat).
// Kontrak yang dijaga:
//  - cut-in 3,5 dtk disambung di ujung S6, SATU lapisan dan satu tombol Lewati; subtitel S6 hilang saat cut-in mulai (tanpa dialog di cut-in)
//  - hanya bila laga membawa laksamana, belum pernah tayang di perangkat ini, dan sisa hitung mundur cukup (S6 tetap >= 4 dtk); selain itu S6 persis seperti sebelumnya
//  - sekali per perangkat: ditandai saat cut-in benar-benar mulai (Lewati sebelum itu tidak menghabiskannya); tidak diulang otomatis
//  - adegan sungguhan di vm (HP tegak, HP mendatar, PC): tanpa galat, tanpa layar hitam, tanpa kilat putih bila cut-in menyusul, tiga pelat masuk berselang 0,5 dtk, judul tampil 1,5 dtk
// Tanpa acak dan tanpa jam nyata: Math.random deret tetap, jam maya, frame 30 fps diputar sendiri.
const vm = require('vm');
const { dunia, skrip, assert } = require('./jd-dunia');

const SHIPS = [{ jenis: 'laks', slot: 700 }, { jenis: 'laks', slot: 701 }, { jenis: 'laks', slot: 702 }, { jenis: 'boss', slot: 600 }, { slot: 0, nama: 'Kapal A' }, { slot: 1, nama: 'Kapal B' }];
const PESAN = (laga, ships) => ({ laga, jd: { grand: true }, ships: ships || SHIPS });
function sesi() {
  const w = dunia({ judul: false, lat: 50 }); w.run('JhonpeaceDandy'); w.run('JdBab3'); w.run('JdArmada'); w.run('JdAkhir');
  w.sb.state.jd = { fase: 'gelanggang', now: w.T.now, cine: {}, q: {} };
  w.sb.JdArmada.mulai(PESAN(1));
  const kunci = 'mt_seen_jd_armada:abuy';
  return {
    w, kunci, sudah: () => w.simpan.getItem ? w.simpan.getItem(kunci) === '1' : (w.simpan[kunci] === '1'),
    putar(laga, sisa, ships) {
      const n0 = w.sb.MTCine.plays.length; const r = w.sb.JDAkhir.pembuka(PESAN(laga, ships), sisa);
      const p = w.sb.MTCine.plays[n0]; const ov = p ? w.dom.cine.filter((e) => e.classList.contains('qt-cine') && !e.dihapus).pop() : null;
      return { r, p, ov };
    },
    selesaikan(p, ov) { p.opts.tick(1e6); w.T.advance(3000); },
  };
}

/* ---------- 1. keputusan: kapan cut-in disambung ---------- */
{
  const s = sesi(); const bacaSimpan = () => s.w.simpan.getItem ? s.w.simpan.getItem(s.kunci) : s.w.simpan[s.kunci];
  assert(bacaSimpan() !== '1', 'awal: cut-in belum pernah tayang');
  // laga biasa, hitung mundur penuh 20 dtk: S6 maksimal 12,5 dtk + cut-in 3,5 dtk = 16 dtk
  let a = s.putar(1001, 20); assert(a.r === true && a.p && a.p.kind === 'jd_pembuka', 'S6 diputar');
  assert(a.p.opts.dur === 12.5, 'S6 tetap maksimal 12,5 dtk; dapat ' + a.p.opts.dur);
  assert(a.p.opts.armada && a.p.opts.armada.dur === 3.5 && a.p.opts.armada.judul === 'ARMADA JHONPEACE' && a.p.opts.armada.pelat.length === 3, 'cut-in 3,5 dtk dengan tiga pelat dan judul');
  assert(a.p.opts.armada.pelat.map((x) => x.nama).join() === 'GAGAK SORAK,MADAM RANTE,TUAN RUYUNG', 'pelat urut Gagak Sorak, Madam Rante, Tuan Ruyung');
  s.selesaikan(a.p, a.ov);
  // sudah ditandai (cut-in benar-benar mulai pada jam adegan 12,5)
  assert(bacaSimpan() === '1', 'cut-in sudah tayang: ditandai sekali per perangkat');
  // laga berikutnya: S6 saja, persis seperti sebelumnya
  a = s.putar(1002, 20); assert(a.r === true && a.p.opts.dur === 12.5 && !a.p.opts.armada, 'laga berikutnya: hanya S6 (tanpa cut-in)');
  s.selesaikan(a.p, a.ov);
}
{
  // batas sisa hitung mundur: S6 sesudah dikurangi 3,5 dtk harus >= 4 dtk (sisa - 0,3 dikurangi 3,5)
  const kasus = [[20, 12.5, true], [16.3, 12.5, true], [16, 12.2, true], [12, 8.2, true], [8, 4.2, true], [7.9, 4.1, true], [7.8, 4.0, true], [7.7, 7.4, false], [7, 6.7, false], [4.4, 4.1, false], [4.2, null, false], [3, null, false]];
  kasus.forEach(([sisa, durS6, arm]) => {
    const s = sesi(); const a = s.putar(2000 + sisa * 10, sisa);
    if (durS6 === null) { assert(a.r === false && !a.p, 'sisa ' + sisa + ': tersambung terlambat, tidak ada S6 sama sekali'); return; }
    assert(a.r === true && a.p, 'sisa ' + sisa + ': S6 diputar');
    assert(!!a.p.opts.armada === arm, 'sisa ' + sisa + ': cut-in ' + (arm ? 'ikut' : 'dilewati'));
    assert(Math.abs(a.p.opts.dur - durS6) < 1e-9 && a.p.opts.dur >= 4, 'sisa ' + sisa + ': S6 ' + durS6 + ' dtk (>= 4 dtk); dapat ' + a.p.opts.dur);
    const tot = a.p.opts.dur + (arm ? 3.5 : 0);
    assert(tot <= sisa - 0.3 + 1e-9, 'sisa ' + sisa + ': seluruh sinematik (' + tot + ' dtk) selesai sebelum hitung mundur habis (' + (sisa - 0.3) + ')');
  });
  // tanpa laksamana: tidak ada cut-in
  const s = sesi(); const a = s.putar(3001, 20, [{ jenis: 'boss', slot: 600 }, { slot: 0, nama: 'Kapal A' }]);
  assert(a.r === true && !a.p.opts.armada, 'laga tanpa laksamana: hanya S6');
  // JdArmada tidak termuat: S6 tetap berjalan seperti sebelumnya
  const t = sesi(); t.w.sb.JdArmada = undefined; const b = t.putar(3002, 20);
  assert(b.r === true && !b.p.opts.armada && b.p.opts.dur === 12.5, 'tanpa modul armada: S6 berjalan seperti sebelumnya');
}

/* ---------- 2. sekali per perangkat: Lewati sebelum cut-in tidak menghabiskannya ---------- */
{
  const s = sesi(); const baca = () => s.w.simpan.getItem ? s.w.simpan.getItem(s.kunci) : s.w.simpan[s.kunci];
  let a = s.putar(4001, 20);
  a.p.opts.tick(1.0); s.w.T.advance(1100);
  const skip = a.ov.querySelector('.cb-skip'); assert(skip.classList.contains('on'), 'Lewati muncul sesudah 1 dtk');
  a.p.opts.tick(3.0); skip.onclick(); s.w.T.advance(3000);
  assert(baca() !== '1', 'Lewati di tengah S6 (sebelum cut-in): cut-in belum ditandai tayang');
  a = s.putar(4002, 20); assert(a.p.opts.armada, 'laga berikutnya: cut-in masih tayang (belum pernah dilihat)');
  a.p.opts.tick(11.9); assert(baca() !== '1', 'sampai tepat sebelum cut-in: belum ditandai');
  a.p.opts.tick(12.5); assert(baca() === '1', 'cut-in dimulai (jam adegan 12,5): ditandai');
  s.w.T.advance(1100); a.ov.querySelector('.cb-skip').onclick(); s.w.T.advance(3000);
  a = s.putar(4003, 20); assert(!a.p.opts.armada, 'Lewati di tengah cut-in: tetap sekali per perangkat, laga berikutnya tanpa cut-in');
  // pemain lain di perangkat yang sama (nama akun berbeda) punya penandanya sendiri
  const t = sesi(); t.w.sb.state.username = 'pelaut2'; const b = t.putar(4101, 20);
  assert(b.p.opts.armada, 'penanda per akun: akun lain tetap melihat cut-in');
}

/* ---------- 3. satu lapisan: waktu, subtitel, overlay ---------- */
{
  const s = sesi(); const a = s.putar(5001, 20); const p = a.p, ov = a.ov;
  const kapAda = () => ov.querySelector('.qt-cap').style.opacity !== '0';
  const polos = (h) => String(h).replace(/<[^>]*>/g, '').replace(/&[a-z]+;/g, ' ');
  let terakhirSebelumCutin = '', adaDiCutin = false;
  for (let t = 0; t <= 16.6; t += 0.02) {
    p.opts.tick(t); s.w.T.advance(20);
    const teks = kapAda() ? polos(ov.querySelector('.qt-captext').innerHTML).trim() : '';
    if (t < 12.5) { if (teks) terakhirSebelumCutin = teks; } else if (t > 12.52 && teks) adaDiCutin = true;
    if (t > 1 && t < 16.0) assert(!ov.classList.contains('out'), 'overlay belum ditutup di ' + t.toFixed(2) + ' dtk (S6 + cut-in satu lapisan)');
  }
  assert(/silakan lihat aku/.test(terakhirSebelumCutin), 'subtitel terakhir S6 tetap "Sekarang, silakan lihat aku."; dapat "' + terakhirSebelumCutin + '"');
  assert(!adaDiCutin, 'tanpa subtitel (tanpa dialog) selama cut-in');
  s.w.T.advance(1000);
  assert(ov.classList.contains('out'), 'overlay ditutup sesudah cut-in selesai (16,0 dtk)');
  // tidak ditutup lebih awal oleh waktu: sinematik sekali tayang tidak dilewati otomatis
  const u = sesi(); const b = u.putar(5002, 20);
  b.p.opts.tick(15.9); u.w.T.advance(5000); assert(!b.ov.classList.contains('out'), 'tidak dilewati otomatis oleh jam dinding');
}

/* ---------- 4. adegan sungguhan di vm ---------- */
function duniaCinema() {
  let q = [], now = 1000, bibit = 7;
  const grad = { addColorStop() { } };
  const log = { hitam: [], putih: [], teks: [], t: 0, warn: [] };
  const mkctx = (W, H) => new Proxy({}, {
    get(t, k) {
      if (k === 'createRadialGradient' || k === 'createLinearGradient' || k === 'createConicGradient') return () => grad;
      if (k === 'createPattern') return () => ({});
      if (k === 'measureText') return (s) => ({ width: String(s).length * 6 });
      if (k === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(4, w * h * 4)) });
      if (k === 'fillText') return (s) => { log.teks.push([log.t, String(s)]); };
      if (k === 'fillRect') return (x, y, w, h) => {
        if (x <= 0 && y <= 0 && w >= W && h >= H) {
          const m = /^rgba\(0,0,0,([\d.]+)\)$/.exec(String(t.fillStyle)); if (m) log.hitam.push([log.t, +m[1]]);
          const pt = /^rgba\(255,255,255,([\d.]+)\)$/.exec(String(t.fillStyle)); if (pt) log.putih.push([log.t, +pt[1]]);
        }
      };
      if (k in t) return t[k];
      return () => { };
    },
    set(t, k, v) { t[k] = v; return true; },
  });
  const kanvas = (W, H) => { const c = { width: W, height: H, isConnected: true, getBoundingClientRect: () => ({ width: W, height: H }), clientWidth: W, clientHeight: H }; const cx = mkctx(W, H); c.getContext = () => cx; return c; };
  const sb = {
    console: { log() { }, warn: (...a) => log.warn.push(a.join(' ').slice(0, 160)), error() { } }, Math: Object.assign(Object.create(Math), { random: () => { bibit = (bibit * 1664525 + 1013904223) >>> 0; return bibit / 4294967296; } }),
    JSON, Object, Array, Number, String, Date: { now: () => now }, parseInt, parseFloat, isNaN, isFinite, Float32Array, Uint8Array, Uint8ClampedArray, Int32Array, Float64Array, Set, Map, Error,
    document: { createElement: () => kanvas(64, 64), getElementById: () => null, addEventListener() { }, body: {} },
    performance: { now: () => now }, devicePixelRatio: 1, matchMedia: () => ({ matches: false }),
    requestAnimationFrame: (f) => { q.push(f); return q.length; }, cancelAnimationFrame() { }, addEventListener() { }, removeEventListener() { }, setTimeout: () => 0, clearTimeout() { },
    localStorage: { getItem: () => null, setItem() { } }, navigator: {},
  };
  sb.window = sb; vm.createContext(sb);
  ['SceneEngine', 'Cinema', 'CinemaJd'].forEach((n) => vm.runInContext(skrip(n), sb, { filename: n }));
  assert(sb.MTCine && typeof sb.MTCine.play === 'function', 'MTCine tersedia');
  // putar `adegan` dengan opts, frame 30 fps, sampai jam adegan >= akhir
  return function (kind, opts, W, H, akhir) {
    log.hitam = []; log.putih = []; log.teks = []; log.warn = []; log.t = 0; q = [];
    const ticks = []; const o = Object.assign({}, opts, { tick: (t) => { ticks.push(t); log.t = t; } });
    const stop = sb.MTCine.play(kanvas(W, H), kind, o);
    for (let i = 0; i < 20000 && (!ticks.length || ticks[ticks.length - 1] < akhir); i++) {
      const cbs = q; q = []; now += 1000 / 30; cbs.forEach((cb) => cb(now));
    }
    stop();
    return { ticks, hitam: log.hitam.slice(), putih: log.putih.slice(), teks: log.teks.slice(), warn: log.warn.slice() };
  };
}
{
  const main = duniaCinema();
  const PELAT = [{ nama: 'GAGAK SORAK', gelar: 'Squadron Commander JD', kapal: 'Gagak Kelabu', aksen: '#cf4b33' }, { nama: 'MADAM RANTE', gelar: 'Rear-Admiral JD', kapal: 'Rantai Kelabu', aksen: '#d8d6cc' }, { nama: 'TUAN RUYUNG', gelar: 'Vice-Admiral JD', kapal: 'Taring Utara', aksen: '#d3a342' }];
  const opts = (arm, dur) => ({ dur: dur, nama: ['Kapal A', 'Kapal B'], beat: [1.4, 3.2], tBuka: dur - 2.2, look: null, armada: arm ? { dur: 3.5, pelat: PELAT, judul: 'ARMADA JHONPEACE' } : undefined });
  for (const [W, H] of [[360, 740], [740, 360], [1280, 720]]) {
    const tag = W + 'x' + H + ': ';
    const T6 = 12.5, TOT = 16.0;
    const r = main('jd_pembuka', opts(true, T6), W, H, TOT + 2);
    assert(r.warn.length === 0, tag + 'tanpa galat (' + r.warn[0] + ')');
    assert(r.ticks.length > 30 * (TOT + 1.5), tag + 'terus menggambar sampai tot + 2 dtk');
    assert(!r.hitam.some((x) => x[0] > 1 && x[1] > 0.02), tag + 'tidak ada layar hitam sesudah fade-in (crossfade tanpa layar kosong)');
    assert(r.putih.length === 0, tag + 'tanpa kilat putih bila cut-in menyusul S6');
    const pertama = (s) => { const x = r.teks.find((e) => e[1] === s); return x ? x[0] : null; };
    const ts = PELAT.map((p) => pertama(p.nama));
    ts.forEach((t, i) => assert(t !== null, tag + 'pelat ' + PELAT[i].nama + ' tergambar'));
    ts.forEach((t, i) => { const rel = t - T6; assert(rel >= 1.3 + i * 0.5 - 0.1 && rel <= 1.3 + i * 0.5 + 0.35, tag + 'pelat ke-' + (i + 1) + ' mulai terlihat sekitar ' + (1.3 + i * 0.5).toFixed(1) + ' dtk sesudah cut-in dimulai; dapat ' + rel.toFixed(2)); });
    for (let i = 1; i < 3; i++) assert(Math.abs((ts[i] - ts[i - 1]) - 0.5) <= 0.1, tag + 'pelat masuk berselang 0,5 dtk; dapat ' + (ts[i] - ts[i - 1]).toFixed(2));
    PELAT.forEach((p) => { assert(r.teks.some((e) => e[1] === p.gelar) && r.teks.some((e) => e[1] === 'Kapal ' + p.kapal), tag + 'gelar dan kapal ' + p.nama + ' tergambar'); });
    const judul = r.teks.filter((e) => e[1] === 'ARMADA JHONPEACE');
    assert(judul.length > 0, tag + 'judul tergambar');
    const j0 = judul[0][0] - T6, j1 = judul[judul.length - 1][0] - T6;
    assert(j0 >= 1.5 && j0 <= 1.85, tag + 'judul mulai terlihat sekitar 1,6 dtk; dapat ' + j0.toFixed(2));
    assert(j1 >= 3.0 && j1 - j0 >= 1.3, tag + 'judul tampil >= 1,3 dtk (1,6-3,1); dapat ' + (j1 - j0).toFixed(2));
    assert(!r.teks.some((e) => e[0] < T6 + 1.2 && PELAT.some((p) => p.nama === e[1])), tag + 'pelat tidak muncul sebelum 1,3 dtk');
    assert(r.teks.filter((e) => PELAT.some((p) => p.nama === e[1]) && e[0] < T6).length === 0, tag + 'tidak ada pelat selama S6');
    // S6 saja: kilat putih di akhir seperti sebelumnya, tanpa pelat dan judul
    const k = main('jd_pembuka', opts(false, T6), W, H, T6 + 2);
    assert(k.warn.length === 0, tag + 'S6 saja: tanpa galat');
    assert(k.putih.some((x) => x[0] > T6 - 0.5 && x[1] > 0.5), tag + 'S6 saja: kilat putih di ujung seperti sebelumnya');
    assert(!k.teks.some((e) => e[1] === 'ARMADA JHONPEACE' || PELAT.some((p) => p.nama === e[1])), tag + 'S6 saja: tanpa pelat dan judul');
    // laga pendek: S6 4,1 dtk + cut-in
    const c = main('jd_pembuka', opts(true, 4.1), W, H, 4.1 + 3.5 + 1);
    assert(c.warn.length === 0 && c.putih.length === 0, tag + 'S6 pendek + cut-in: tanpa galat dan tanpa kilat');
    assert(PELAT.every((p) => c.teks.some((e) => e[1] === p.nama && e[0] >= 4.1 + 1.2)), tag + 'S6 pendek + cut-in: pelat tetap di dalam cut-in');
  }
}

console.log('0195-jd-armada-cutin OK');
