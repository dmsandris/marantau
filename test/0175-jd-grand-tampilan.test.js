// Panggung Terakhir · G1 Tampilan (17 Des 2026) · GelanggangFx.html: gambar dan suara laga Jhonpeace.
// Tanpa acak, tanpa jam nyata, tanpa urutan antar tes: Math.random diganti deret tetap, Date.now diganti penghitung yang kita putar sendiri,
// dan setiap waktu frame dikirim lewat argumen. Kanvas diganti Proxy yang mencatat panggilan.
// Yang dijaga: (1) berkas ikut dimuat sebelum Gelanggang.html, (2) semua fungsi gambar jalan 120 frame tanpa galat pada tampilan sintetis
// (termasuk bila MTShip tak ada atau rusak), (3) judul fase tampil lalu hilang pada waktunya, (4) kualitas turun sendiri bila frame lambat dan
// tidak turun bila lancar, (5) bisu tersimpan, (6) kejadian server hanya dibaca, tidak mengubah data tampilan.
const fs = require('fs'), path = require('path'), vm = require('vm');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const src = (n) => fs.readFileSync(path.join(__dirname, '..', 'web', 'src', n + '.html'), 'utf8');
const skrip = (n) => { const m = src(n).match(/<script>([\s\S]*)<\/script>/); assert(m, n + ' punya blok script'); return m[1]; };

// ---- (1) urutan dimuat ----
const idx = src('Index');
const pos = (n) => idx.indexOf("include('" + n + "')");
assert(pos('GelanggangCore') >= 0 && pos('GelanggangFx') > pos('GelanggangCore') && pos('Gelanggang') > pos('GelanggangFx'),
  'Index.html memuat GelanggangCore, lalu GelanggangFx, lalu Gelanggang');
assert(/MTGelFx\.mulai\(m\)/.test(src('Gelanggang')) && /MTGelFx\.kejadian\(e, bufMs\)/.test(src('Gelanggang')), 'Gelanggang.html memakai MTGelFx');

// ---- lingkungan palsu ----
function bikin(opsi) {
  const o = opsi || {};
  const jam = { t: 1000000 }, panggil = { n: 0, teks: [], arc: 0, fill: 0 }, simpan = {};
  let bibit = 12345;
  const acak = () => { bibit = (bibit * 1664525 + 1013904223) >>> 0; return bibit / 4294967296; };
  const M = Object.create(Math); M.random = acak;
  const grad = { addColorStop() { } };
  const ctx = new Proxy({}, {
    get(t, k) {
      if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => grad;
      if (k === 'createPattern') return () => ({});
      if (k === 'measureText') return (s) => ({ width: String(s).length * 6 });
      if (k === 'fillText') return (s) => { panggil.n++; panggil.teks.push(String(s)); };
      if (k === 'arc') return () => { panggil.n++; panggil.arc++; };
      if (k === 'fill') return () => { panggil.n++; panggil.fill++; };
      if (k in t) return t[k];
      return () => { panggil.n++; };
    },
    set(t, k, v) { t[k] = v; return true; },
  });
  const kanvas = () => ({ width: 0, height: 0, getContext: () => ctx });
  const sb = {
    document: { createElement: kanvas }, Math: M, console,
    Date: { now: () => jam.t }, Float32Array, Uint8Array, Array, Object, JSON, Number, String, parseInt, parseFloat, isNaN, isFinite,
    localStorage: { getItem: (k) => (k in simpan ? simpan[k] : null), setItem: (k, v) => { simpan[k] = String(v); } },
    setTimeout: () => 0, clearTimeout: () => 0,
  };
  sb.window = sb; vm.createContext(sb);
  vm.runInContext(skrip('GelanggangCore'), sb);
  if (o.mtship) sb.MTShip = o.mtship;
  vm.runInContext(skrip('GelanggangFx'), sb);
  return { sb, ctx, jam, panggil, simpan, fx: sb.MTGelFx };
}

// ---- tampilan sintetis: bentuk sama dengan WarKlien.lihat() ----
const look = (h, t, s, f) => ({ look: { hull: h, trim: t, sail: s, flag: f }, up: { speed: 5, cargo: 5, condition: 5, cannons: 5 }, tier: 3, wl: [] });
const kapal = (slot, o) => Object.assign({ slot, x: 0, y: 0, h: 0, v: 20, hp: 6000, hpMaks: 6000, hidup: true, jenis: 'kapten', r: 14, tim: 0, nama: 'K' + slot, peran: null, look: look('#5a3a22', '#d4a84c', '#f3e9d2', '#9b2d20') }, o);
function tampilan() {
  const ships = [kapal(1, { x: -120, y: 60, h: 0.4 }), kapal(2, { x: 80, y: 200, h: 2.2, look: look('#223344', '#c0c0c0', '#e0e0e0', '#2d6a9b') }),
    kapal(3, { x: 150, y: -90, h: 4.0, hp: 1200 }), kapal(900, { x: 20, y: 0, h: 1, jenis: 'boss', r: 34, hp: 50000, hpMaks: 80000, look: null }),
    kapal(100, { x: 300, y: 100, jenis: 'kroco', r: 12, hp: 400, hpMaks: 800, look: null }), kapal(800, { x: -300, y: -100, jenis: 'hantu', hp: 10, hpMaks: 600, look: null }),
    kapal(4, { x: 400, y: 400, hidup: false, hp: 0 })];
  const bullets = [{ id: 1, x: -100, y: 70, own: 1, besar: false }, { id: 2, x: 50, y: 20, own: 900, besar: true }, { id: 3, x: 60, y: 30, own: 100, besar: false }];
  return { ships, bullets, me: ships[0], jd: { z: 800, zm: 600, ph: [100, 100, 0, 100, 100, 100, 50, 100], so: 1, pe: [] }, kunci: 1 };
}
const m0 = () => ({ ships: tampilan().ships, you: 1 });

// ---- (2) 120 frame tanpa galat; MTShip tak ada / rusak / ada ----
const mtsRusak = { fromVisual() { throw new Error('rusak'); } };
const mtsAda = { fromVisual: (l) => ({ hull: l.look.hull, trim: l.look.trim, sail: l.look.sail, flag: l.look.flag, ports: 6, masts: 2, sizeK: 1.3, wl: {} }) };
const varian = [['tanpa MTShip', null], ['MTShip rusak', mtsRusak], ['MTShip ada', mtsAda]];
for (const [nama, mts] of varian) {
  const E = bikin({ mtship: mts }), fx = E.fx, v = tampilan(), ctx = E.ctx;
  fx.mulai(m0());
  for (let f = 0; f < 120; f++) {
    E.jam.t += 16;
    const st = fx.langkah(E.jam.t, v, 1, f * 0.016);
    assert(st && st.dt > 0 && st.dt <= 0.1, nama + ' dt wajar: ' + (st && st.dt));
    if (f === 10) { fx.kejadian(['f', 1, 0], 0); fx.kejadian(['h', 900, 1, 120], 0); fx.kejadian(['x', 4, 1], 0); fx.kejadian(['j', 'fase', 2], 0); fx.kejadian(['j', 'pil', 2, 1], 0); }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    fx.laut(ctx, 360, 640, 0.6, 0, 0, f * 0.016); fx.tirai(ctx, v.jd, f * 0.016); fx.dinding(ctx, 360, 640, 0.6, 0, 0, f * 0.016);
    fx.pilar(ctx, v.jd, [100, 100, 100, 100, 100, 100, 100, 100], f * 0.016); fx.peti(ctx, { x: 10, y: 10, t: 1 }, f * 0.016);
    fx.sorotan(ctx, v.ships[3], v.ships[0], f * 0.016); fx.busur(ctx, v.me, [0, 0.5]);
    v.ships.forEach((s) => fx.kapal(ctx, s, f * 0.016, 1));
    fx.peluru(ctx, v.bullets, v.ships, f * 0.016); fx.partikel(ctx, st.dt); fx.cincinKu(ctx, v.me, f * 0.016);
    fx.lapisanLayar(ctx, 360, 640, E.jam.t); fx.minimap(ctx, 250, 54, 96, v, 1, 0.6, 0, 0, 360, 640); fx.vinyetMerah(ctx, 360, 640, 0.3);
    ctx.restore();
  }
  assert(E.panggil.n > 1000, nama + ': banyak perintah gambar dikeluarkan: ' + E.panggil.n);
  assert(E.panggil.arc > 50, nama + ': ada lingkaran (peluru, partikel, minimap): ' + E.panggil.arc);
}

// ---- (3) judul fase: ada di 0,5 dtk, hilang setelah 2,6 dtk ----
{
  const E = bikin(), fx = E.fx; fx.mulai(m0());
  const v = tampilan();
  fx.langkah(E.jam.t, v, 1, 0);
  fx.kejadian(['j', 'fase', 2], 0);
  E.jam.t += 10; fx.langkah(E.jam.t, v, 1, 0);                       // kejadian dijalankan: judul dipasang
  E.jam.t += 500; E.panggil.teks.length = 0; fx.lapisanLayar(E.ctx, 360, 640, E.jam.t);
  assert(E.panggil.teks.some((s) => /FASE 2/.test(s)), 'judul FASE 2 tampil pada 0,5 dtk: ' + JSON.stringify(E.panggil.teks));
  E.jam.t += 2500; E.panggil.teks.length = 0; fx.lapisanLayar(E.ctx, 360, 640, E.jam.t);
  assert(E.panggil.teks.length === 0, 'judul hilang setelah 2,6 dtk: ' + JSON.stringify(E.panggil.teks));
}

// ---- (4) kualitas turun sendiri bila lambat, tetap bila lancar ----
{
  const E = bikin(), fx = E.fx, v = tampilan(); fx.mulai(m0());
  for (let i = 0; i < 400; i++) { E.jam.t += 16; fx.langkah(E.jam.t, v, 1, 0); }
  assert(fx.kualitas().lvl === 2, 'frame 16 ms: kualitas tetap penuh, lvl=' + fx.kualitas().lvl);
  const E2 = bikin(), fx2 = E2.fx; fx2.mulai(m0());
  for (let i = 0; i < 600; i++) { E2.jam.t += 45; fx2.langkah(E2.jam.t, v, 1, 0); }
  assert(fx2.kualitas().lvl < 2, 'frame 45 ms lama: kualitas turun, lvl=' + fx2.kualitas().lvl);
  const turun = fx2.kualitas().lvl;
  fx2.mulai(m0());
  assert(fx2.kualitas().lvl === turun, 'mulai() laga baru tidak menaikkan lagi kualitas yang sudah diturunkan di sesi ini');
}

// ---- (5) bisu tersimpan ----
{
  const E = bikin(), fx = E.fx;
  assert(fx.bisu() === false, 'bawaan: suara menyala');
  assert(fx.setBisu(true) === true && fx.bisu() === true && E.simpan.mt_gel_bisu === '1', 'bisu tersimpan');
  assert(fx.setBisu(false) === false && E.simpan.mt_gel_bisu === '0', 'bisu dicabut tersimpan');
  fx.bangun();   // tanpa AudioContext: tidak boleh galat
}

// ---- (6) kejadian tidak mengubah data tampilan ----
{
  const E = bikin(), fx = E.fx, v = tampilan(); fx.mulai(m0());
  const sebelum = JSON.stringify(v);
  fx.langkah(E.jam.t, v, 1, 0);
  ['f', 'h', 'x'].forEach((k) => fx.kejadian([k, 1, 2, 30], 0));
  E.jam.t += 20; fx.langkah(E.jam.t, v, 1, 0);
  assert(JSON.stringify(v) === sebelum, 'MTGelFx hanya membaca tampilan, tidak mengubahnya');
}

console.log('0175 tampilan Grand Battle G1: semua pemeriksaan lulus');
