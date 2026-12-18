// Murka JD · kontrak waktu sinematik (18 Des 2026): pemanggil (JhonpeaceDandy.tayang, JdBab3) dan adegan (CinemaJd.html) memakai SATU jam.
//  - subtitel: tiap kalimat tampil >= 1,5 dtk dan >= 0,06 dtk per karakter; kalimat terakhir selesai sebelum overlay ditutup
//  - adegan menggambar sampai t = tot dan tidak pernah berhenti sendiri; layar tidak gelap penuh lebih dari 0,8 dtk sebelum overlay ditutup (tanpa "layar mati"
//    sementara teks masih tampil), pada layar HP tegak, HP mendatar, dan PC
//  - S1-S4 memanggil opts.tick (jam adegan) tiap frame, naik terus, dimulai dari t = 0
// Tanpa acak dan tanpa jam nyata: Math.random deret tetap, jam maya, frame 30 fps diputar sendiri.
const vm = require('vm');
const { dunia, skrip, assert } = require('./jd-dunia');

/* ---------- 1. ambil opsi yang BENAR-BENAR diberikan pemanggil ---------- */
function pemanggil() {
  const w = dunia({ judul: false, lat: 50 }); w.run('JhonpeaceDandy'); w.run('JdBab3');
  const hasil = {};
  w.sb.state.jd = { fase: 'gelanggang', now: w.T.now, cine: { muncul: 1, umpan: { at: 1, hadir: true, nama: ['Kapal A', 'Kapal B'] }, genderang: [] }, q: { peserta: true, step: 8 } };
  const ambil = (nama, fn, kind) => {
    const n0 = w.sb.MTCine.plays.length; fn();
    const p = w.sb.MTCine.plays[n0]; assert(p && p.kind === kind, nama + ': adegan ' + kind + ' diputar');
    hasil[nama] = { kind, opts: p.opts, ov: w.dom.cine.filter((e) => e.classList.contains('qt-cine') && !e.dihapus).pop() };
    p.opts.tick(1e6); w.T.advance(2000);                                // selesaikan agar adegan berikut bisa diputar
  };
  ambil('S1', () => w.sb.JD.putarMuncul(true), 'jd_muncul');
  ambil('S2', () => w.sb.JD.putarUsir(), 'jd_usir');
  ambil('S3', () => w.sb.JD.putarUmpan(true), 'jd_umpan');
  [75, 50, 25].forEach((b) => ambil('S4-' + b, () => w.sb.JDB3.putarGenderang(b, true), 'jd_genderang'));
  return { w, hasil };
}

/* ---------- 2. subtitel: lama tampil per kalimat ---------- */
{
  const polos = (h) => String(h).replace(/<[^>]*>/g, '').replace(/&[a-z]+;/g, ' ');
  for (const nama of ['S1', 'S2', 'S3', 'S4-75', 'S4-50', 'S4-25']) {
    const w = dunia({ judul: false, lat: 50 }); w.run('JhonpeaceDandy'); w.run('JdBab3');
    const mulai = () => {
      if (nama === 'S1') w.sb.JD.putarMuncul(true); else if (nama === 'S2') w.sb.JD.putarUsir(); else if (nama === 'S3') w.sb.JD.putarUmpan(true);
      else { w.sb.state.jd = { fase: 'gelanggang', now: w.T.now, cine: { genderang: [] }, q: {} }; w.sb.JDB3.putarGenderang(Number(nama.slice(3)), true); }
    };
    mulai();
    const p = w.sb.MTCine.plays[0], ov = w.dom.cine.filter((e) => !e.dihapus)[0];
    const tot = p.opts.tot; let kini = null, sejak = 0, selesai = null;
    const kalimat = [];
    for (let t = 0; t <= tot + 0.2; t += 0.02) {
      p.opts.tick(t);
      const tampil = ov.querySelector('.qt-cap').style.opacity !== '0' ? ov.querySelector('.qt-captext').innerHTML : '';
      if (tampil !== kini) { if (kini) kalimat.push({ teks: kini, lama: t - sejak }); kini = tampil; sejak = t; }
    }
    assert(kalimat.length >= 1, nama + ': ada subtitel');
    kalimat.forEach((k) => {
      const n = polos(k.teks).trim().length;
      assert(k.lama >= 1.5 - 0.03, nama + ': kalimat tampil >= 1,5 dtk; dapat ' + k.lama.toFixed(2) + ' (' + polos(k.teks).slice(0, 30) + ')');
      assert(k.lama >= n * 0.06 - 0.03, nama + ': kalimat tampil >= 0,06 dtk per karakter; ' + n + ' karakter, dapat ' + k.lama.toFixed(2));
    });
    assert(kini === '', nama + ': teks sudah hilang di akhir adegan (tidak menggantung di atas layar gelap)');
  }
}

/* ---------- 3. adegan sungguhan di vm: satu jam, tidak berhenti sendiri, tidak ada layar mati ---------- */
function duniaCinema() {
  let q = [], now = 1000, bibit = 7;
  const grad = { addColorStop() { } };
  const log = { hitam: [], t: 0, warn: [] };
  const mkctx = (W, H) => new Proxy({}, {
    get(t, k) {
      if (k === 'createRadialGradient' || k === 'createLinearGradient' || k === 'createConicGradient') return () => grad;
      if (k === 'createPattern') return () => ({});
      if (k === 'measureText') return (s) => ({ width: String(s).length * 6 });
      if (k === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(4, w * h * 4)) });
      if (k === 'fillRect') return (x, y, w, h) => {
        if (x <= 0 && y <= 0 && w >= W && h >= H) { const m = /^rgba\(0,0,0,([\d.]+)\)$/.exec(String(t.fillStyle)); if (m) log.hitam.push([log.t, +m[1]]); }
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
    log.hitam = []; log.warn = []; log.t = 0; q = [];
    const ticks = []; const o = Object.assign({}, opts, { tick: (t) => { ticks.push(t); log.t = t; } });
    const stop = sb.MTCine.play(kanvas(W, H), kind, o);
    for (let i = 0; i < 20000 && (!ticks.length || ticks[ticks.length - 1] < akhir); i++) {
      const cbs = q; q = []; now += 1000 / 30; cbs.forEach((cb) => cb(now));
    }
    stop();
    return { ticks, hitam: log.hitam.slice(), warn: log.warn.slice() };
  };
}

{
  const { hasil } = pemanggil();
  const main = duniaCinema();
  const ukuran = [[360, 740], [740, 360], [1280, 720]];
  const adegan = [
    ['S1', hasil.S1, false], ['S2', hasil.S2, true], ['S3', hasil.S3, true], ['S4-75', hasil['S4-75'], true], ['S4-50', hasil['S4-50'], true], ['S4-25', hasil['S4-25'], true],
  ];
  for (const [nama, h, gelapDiAkhir] of adegan) {
    const tot = h.opts.tot;
    for (const [W, H] of ukuran) {
      const r = main(h.kind, h.opts, W, H, tot + 3);
      const tag = nama + ' ' + W + 'x' + H + ': ';
      assert(r.warn.length === 0, tag + 'adegan tidak melempar galat (' + r.warn[0] + ')');
      assert(r.ticks.length > 30 * (tot + 2.5), tag + 'adegan terus menggambar sampai tot + 3 dtk (tidak berhenti sendiri); frame ' + r.ticks.length);
      assert(r.ticks[0] <= 0.05, tag + 'jam adegan dimulai dari 0; dapat ' + r.ticks[0]);
      for (let i = 1; i < r.ticks.length; i++) assert(r.ticks[i] >= r.ticks[i - 1], tag + 'jam adegan tidak mundur');
      if (gelapDiAkhir) {
        const g = r.hitam.find((x) => x[0] > tot / 2 && x[1] >= 0.99);                  // gelap PENUTUP (bukan fade-in pembuka)
        assert(g, tag + 'adegan berakhir gelap');
        assert(g[0] >= tot - 0.8 && g[0] <= tot + 0.05, tag + 'layar baru gelap penuh pada ' + g[0].toFixed(2) + ' dtk; overlay ditutup pada ' + tot.toFixed(2) + ' dtk (maks 0,8 dtk lebih awal, tidak lebih lambat)');
      }
    }
  }
}

console.log('0190-jd-sinematik-waktu OK');
