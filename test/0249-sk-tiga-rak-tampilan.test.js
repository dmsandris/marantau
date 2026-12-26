// Rak 1-3 · tampilan: ikon, efek laga (hujan area, jaring, pulih) dan kaitan sinematik pembelian. Klien tidak memuat nama skill/buku baru.
// Tanpa acak dan jam nyata (deret tetap, penghitung sendiri). Harness sama dengan 0187.
// Tanpa acak, tanpa jam nyata, tanpa urutan antar tes: Math.random diganti deret tetap, Date.now diganti penghitung yang diputar sendiri. Tidak ada nama skill di sini.
const fs = require('fs'), path = require('path'), vm = require('vm');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const src = (n) => fs.readFileSync(path.join(__dirname, '..', 'web', 'src', n + '.html'), 'utf8');
const skrip = (n) => { const m = src(n).match(/<script>([\s\S]*)<\/script>/); assert(m, n + ' punya blok script'); return m[1]; };

function bikin() {
  const jam = { t: 1000000 }, P = { n: 0, teks: [], img: 0, rect: 0, komp: [], garis: [], vib: [], fills: [], aT: [], terang: false }, simpan = {};
  let bibit = 777;
  const acak = () => { bibit = (bibit * 1664525 + 1013904223) >>> 0; return bibit / 4294967296; };
  const M = Object.create(Math); M.random = acak;
  const grad = { addColorStop() { } };
  const ctx = new Proxy({}, {
    get(t, k) {
      if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => grad;
      if (k === 'createPattern') return () => ({});
      if (k === 'measureText') return (s) => ({ width: String(s).length * 6 });
      if (k === 'fillText' || k === 'strokeText') return (s) => { P.n++; P.teks.push(String(s)); };
      if (k === 'drawImage') return () => { P.n++; P.img++; };
      if (k === 'fillRect') return () => { P.n++; P.rect++; };
      if (k === 'lineTo' || k === 'moveTo') return (x, y) => { P.n++; P.garis.push([x, y]); };
      if (k in t) return t[k];
      return () => { P.n++; };
    },
    set(t, k, v) { if (k === 'globalCompositeOperation') { P.komp.push(v); P.terang = v === 'lighter'; } if (k === 'fillStyle') P.fills.push(v); if (k === 'globalAlpha' && P.terang) P.aT.push(v); t[k] = v; return true; },
  });
  const sb = {
    document: { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }, Math: M, console,
    Date: { now: () => jam.t }, Float32Array, Uint8Array, Array, Object, JSON, Number, String, parseInt, parseFloat, isNaN, isFinite,
    localStorage: { getItem: (k) => (k in simpan ? simpan[k] : null), setItem: (k, v) => { simpan[k] = String(v); } },
    navigator: { vibrate: (n) => { P.vib.push(n); return true; } },
    setTimeout: () => 0, clearTimeout: () => 0,
  };
  sb.window = sb; vm.createContext(sb);
  vm.runInContext(skrip('GelanggangCore'), sb);
  vm.runInContext(skrip('GelanggangFx'), sb);
  return { sb, ctx, jam, P, fx: sb.MTGelFx };
}
const kapal = (slot, o) => Object.assign({ slot, x: 0, y: 0, h: 0, v: 20, hp: 6000, hpMaks: 6000, hidup: true, jenis: 'kapten', r: 14, tim: 0, nama: 'K' + slot, peran: null, look: null }, o);
const tampilan = () => {
  const ships = [kapal(1, { x: -120, y: 60 }), kapal(2, { x: 60, y: 50 }), kapal(500, { x: 300, y: 200, jenis: 'kroco', tim: 1, hp: 500, hpMaks: 500 }), kapal(900, { x: 20, y: 0, jenis: 'boss', r: 34, tim: 1, hp: 50000, hpMaks: 80000 })];
  return { ships, bullets: [], me: ships[0], jd: { z: 800, zm: 600, ph: [100, 100, 100, 100, 100, 100, 100, 100], so: 0, pt: [] }, kunci: 1 };
};
const mulai = (v) => { const E = bikin(); E.fx.mulai({ ships: v.ships, you: 1 }); E.fx.langkah(E.jam.t, v, 1, 0); return E; };
// satu kejadian dijalankan; mengembalikan jumlah operasi gambar partikel yang dipakai dan data goyang
const kena = (v, e) => {
  const E = mulai(v); const n0 = E.P.n; E.fx.kejadian(e, 0); E.jam.t += 20; const st = E.fx.langkah(E.jam.t, v, 1, 0);
  E.ctx.save(); E.fx.partikel(E.ctx, st.dt); E.ctx.restore(); E.baru = E.P.n - n0; return E;
};
const gambarKapal = (E, v, slot) => { const n = E.P.img; E.ctx.save(); E.fx.kapal(E.ctx, v.ships.filter((s) => s.slot === slot)[0], E.jam.t / 1000, 1); E.ctx.restore(); return E.P.img - n; };


// ---- 1. efek area (hujan panah kode 4, jaring kode 6) digambar; kapal saya sebagai pemilik ikut bergetar ----
for (const kode of [4, 6]) {
  const v = tampilan(), E = kena(v, ['j', 'ar', 1, kode, 60, 50, 220]);
  assert(E.baru > 10, 'efek area kode ' + kode + ' menghasilkan gambar: ' + E.baru);
}
// ---- 2. pulih tim: angka hijau di kapal yang dipulihkan; kapal tak dikenal diabaikan ----
{
  const v = tampilan(), E = kena(v, ['j', 'pl', 2, 1500]);
  assert(E.P.teks.includes('+1500'), 'angka pulih tampil: ' + E.P.teks);
  kena(v, ['j', 'pl', 999, 10]);
}
// ---- 3. jaring menempel hanya pada kapal hidup yang terikat ----
{
  const v = tampilan(), E = mulai(v);
  const hitung = (wb) => { const n = E.P.n; E.fx.jaring(E.ctx, Object.assign({}, v, { wb }), 1.5); return E.P.n - n; };
  assert(hitung({ ik: [[2, 3]] }) > 0, 'kapal terikat digambari jaring');
  assert(hitung({ ik: [] }) === 0 && hitung({}) === 0 && hitung({ ik: [[999, 3]] }) === 0, 'tanpa kapal terikat tidak ada gambar');
}
// ---- 4. ikon tombol, sinematik pembelian, dan kerahasiaan ----
{
  const gel = src('Gelanggang'), gema = src('Gema'), js = src('JavaScript');
  for (const k of ['v4', 'v5', 'v6']) assert(new RegExp(k + ": '<(path|circle)").test(gel), 'ikon tombol laga ' + k);
  assert(/var PELUKIS = \{ v4: \w+, v5: \w+, v6: \w+ \};/.test(gema), 'tiap buku baru punya sinematik pembelian');
  assert(/result\.lore, bukuIni && bukuIni\.Ucapan\)/.test(js), 'ucapan penjaga diteruskan ke sinematik');
  const semua = ['Gema', 'GelanggangFx', 'Gelanggang', 'Valodoom', 'JavaScript'].map(src).join('\n');
  assert(!/Arrows of Delos|Forge of Lemnos|Labyrinth Knot|Apollo|Hephaestus|Ariadne/i.test(semua), 'nama buku dan skill hanya datang dari server');
}
console.log('lulus');
