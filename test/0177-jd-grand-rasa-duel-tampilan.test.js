// Panggung Terakhir · G2 Rasa duel (17 Des 2026) · tampilan: peluru Rantai/Anggur, busur per jenis, judul "LAYAR PATAH" / "AWAK KACAU",
// dan sambungan klien (Gelanggang.html: tombol pilih peluru, kunci 1-3, pengiriman a, bilah layar/awak, tombol GM).
// Tanpa acak, tanpa jam nyata, tanpa urutan antar tes: Math.random diganti deret tetap, Date.now diganti penghitung yang diputar sendiri.
const fs = require('fs'), path = require('path'), vm = require('vm');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const src = (n) => fs.readFileSync(path.join(__dirname, '..', 'web', 'src', n + '.html'), 'utf8');
const skrip = (n) => { const m = src(n).match(/<script>([\s\S]*)<\/script>/); assert(m, n + ' punya blok script'); return m[1]; };

function bikin() {
  const jam = { t: 1000000 }, P = { n: 0, teks: [], arc: 0, arcs: [], dash: 0 }, simpan = {};
  let bibit = 777;
  const acak = () => { bibit = (bibit * 1664525 + 1013904223) >>> 0; return bibit / 4294967296; };
  const M = Object.create(Math); M.random = acak;
  const grad = { addColorStop() { } };
  const ctx = new Proxy({}, {
    get(t, k) {
      if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => grad;
      if (k === 'createPattern') return () => ({});
      if (k === 'measureText') return (s) => ({ width: String(s).length * 6 });
      if (k === 'fillText') return (s) => { P.n++; P.teks.push(String(s)); };
      if (k === 'arc') return (...a) => { P.n++; P.arc++; P.arcs.push(a); };
      if (k === 'setLineDash') return (a) => { P.n++; if (a && a.length) P.dash++; };
      if (k in t) return t[k];
      return () => { P.n++; };
    },
    set(t, k, v) { t[k] = v; return true; },
  });
  const sb = {
    document: { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }, Math: M, console,
    Date: { now: () => jam.t }, Float32Array, Uint8Array, Array, Object, JSON, Number, String, parseInt, parseFloat, isNaN, isFinite,
    localStorage: { getItem: (k) => (k in simpan ? simpan[k] : null), setItem: (k, v) => { simpan[k] = String(v); } },
    setTimeout: () => 0, clearTimeout: () => 0,
  };
  sb.window = sb; vm.createContext(sb);
  vm.runInContext(skrip('GelanggangCore'), sb);
  vm.runInContext(skrip('GelanggangFx'), sb);
  return { sb, ctx, jam, P, fx: sb.MTGelFx, C: sb.WarCore.C, PEL: sb.WarCore.PEL };
}
const kapal = (slot, o) => Object.assign({ slot, x: 0, y: 0, h: 0, v: 20, hp: 6000, hpMaks: 6000, hidup: true, jenis: 'kapten', r: 14, tim: 0, nama: 'K' + slot, peran: null, look: null }, o);
const tampilan = (peluru) => {
  const ships = [kapal(1, { x: -120, y: 60, h: 0.4, rl0: 0, rl1: 0.5 }), kapal(900, { x: 20, y: 0, h: 1, jenis: 'boss', r: 34, hp: 50000, hpMaks: 80000 })];
  return { ships, bullets: peluru || [], me: ships[0], jd: { z: 800, zm: 600, ph: [100, 100, 100, 100, 100, 100, 100, 100], so: 0, pt: [] }, kunci: 1 };
};
const m0 = () => ({ ships: tampilan().ships, you: 1 });
const gambarBanyak = (E, v, n) => { for (let f = 0; f < n; f++) { E.jam.t += 16; const st = E.fx.langkah(E.jam.t, v, 1, f * 0.016); E.ctx.save(); E.fx.peluru(E.ctx, v.bullets, v.ships, f * 0.016); E.fx.partikel(E.ctx, st.dt); E.ctx.restore(); } };

// ---- (1) peluru berjenis: digambar, dan lebih kaya dari Bola; peluru bergerak 60 frame tanpa galat ----
{
  const arcPer = (jn) => {
    const E = bikin(); E.fx.mulai(m0());
    const v = tampilan([{ id: 5, x: 0, y: 100, own: 1, besar: false, jn }]);
    gambarBanyak(E, v, 1); const a1 = E.P.arc; E.P.arc = 0; E.P.dash = 0;
    gambarBanyak(E, v, 1);
    return { arc: E.P.arc, dash: E.P.dash, a1 };
  };
  const bola = arcPer(0), rantai = arcPer(1), anggur = arcPer(2);
  assert(rantai.arc > bola.arc, 'Rantai (dua bola + rantai) lebih banyak lingkaran dari Bola: ' + rantai.arc + ' vs ' + bola.arc);
  assert(anggur.arc > bola.arc, 'Anggur (butir berhalo) digambar sendiri: ' + anggur.arc + ' vs ' + bola.arc);
  assert(rantai.dash >= 1, 'Rantai menggambar garis putus-putus penghubung: ' + rantai.dash);
  assert(bola.dash === 0, 'Bola biasa tidak memakai garis putus-putus: ' + bola.dash);
  const E = bikin(); E.fx.mulai(m0());
  const v = tampilan([]);
  for (let f = 0; f < 60; f++) {
    v.bullets = [1, 2, 0].map((jn, i) => ({ id: 10 + i, x: -100 + f * 4 + i * 6, y: 40 + i * 10, own: 1, besar: false, jn }))
      .concat([{ id: 20, x: 30 + f, y: 30, own: 100, besar: false, jn: 0 }, { id: 21, x: 30, y: 30 + f, own: 900, besar: true }]);
    gambarBanyak(E, v, 1);
  }
  assert(E.P.n > 300, 'peluru campuran digambar 60 frame tanpa galat: ' + E.P.n);
}

// ---- (2) busur salvo mengikuti jenis: sudut setengah dan jangkauan dari tabel PEL ----
{
  const E = bikin(), v = tampilan(); E.fx.mulai(m0());
  const setengah = (jenis) => {
    E.P.arcs.length = 0; E.ctx.save();
    if (jenis === undefined) E.fx.busur(E.ctx, v.me, 1.3); else E.fx.busur(E.ctx, v.me, 1.3, jenis);
    E.ctx.restore();
    const a = E.P.arcs.filter((x) => x.length === 5 && x[0] === v.me.x && x[1] === v.me.y);
    assert(a.length >= 2, 'busur menggambar dua sisi: ' + a.length);
    return { half: (a[0][4] - a[0][3]) / 2, jang: a[0][2] };
  };
  const C = E.C, P = E.PEL;
  const bola = setengah(), bola0 = setengah(0);
  assert(Math.abs(bola.half - (C.VOLLEY_GAP * (C.VOLLEY - 1) / 2 + C.SPREAD + 0.02)) < 1e-9 && Math.abs(bola.jang - C.BALL_V * C.BALL_LIFE) < 1e-9, 'busur Bola bawaan tak berubah dari G1');
  assert(Math.abs(bola0.half - bola.half) < 1e-12 && Math.abs(bola0.jang - bola.jang) < 1e-12, 'jenis 0 sama dengan tanpa argumen');
  for (const jn of [1, 2]) {
    const r = setengah(jn), p = P[jn];
    assert(Math.abs(r.half - (p.gap * (p.n - 1) / 2 + p.spread + 0.02)) < 1e-9, 'sudut busur jenis ' + jn + ' dari PEL: ' + r.half);
    assert(Math.abs(r.jang - p.v * p.life) < 1e-9, 'jangkauan busur jenis ' + jn + ' dari PEL: ' + r.jang);
  }
  assert(setengah(2).jang < setengah(1).jang && setengah(2).half > setengah(1).half, 'Anggur: jarak pendek tapi lebar; Rantai: jauh dan sempit');
}

// ---- (3) kejadian: f dan h berjenis tak galat; lp / ak memasang judul lalu hilang; tanpa Jhonpeace di tampilan juga aman ----
{
  const E = bikin(), v = tampilan(); E.fx.mulai(m0());
  E.fx.langkah(E.jam.t, v, 1, 0);
  const sebelum = JSON.stringify(v);
  [['f', 900, 0, 0], ['f', 1, 0, 1], ['f', 1, 1, 2], ['f', 1, 1], ['h', 900, 1, 40, 1], ['h', 900, 1, 20, 2], ['h', 900, 1, 120]].forEach((e) => E.fx.kejadian(e, 0));
  E.jam.t += 20; E.fx.langkah(E.jam.t, v, 1, 0);
  assert(JSON.stringify(v) === sebelum, 'kejadian berjenis tidak mengubah data tampilan');
  assert(E.P.n > 0, 'kejadian berjenis menghasilkan efek');

  for (const [kata, e, pola] of [['lp', ['j', 'lp', 8], /LAYAR PATAH/], ['ak', ['j', 'ak', 8], /AWAK KACAU/]]) {
    const F = bikin(); F.fx.mulai(m0()); F.fx.langkah(F.jam.t, v, 1, 0);
    F.fx.kejadian(e, 0); F.jam.t += 10; F.fx.langkah(F.jam.t, v, 1, 0);
    F.jam.t += 500; F.P.teks.length = 0; F.fx.lapisanLayar(F.ctx, 360, 640, F.jam.t);
    assert(F.P.teks.some((s) => pola.test(s)), kata + ': judul tampil pada 0,5 dtk: ' + JSON.stringify(F.P.teks));
    assert(F.P.teks.some((s) => /8 dtk/.test(s)), kata + ': judul memuat lama efek: ' + JSON.stringify(F.P.teks));
    F.jam.t += 2500; F.P.teks.length = 0; F.fx.lapisanLayar(F.ctx, 360, 640, F.jam.t);
    assert(F.P.teks.length === 0, kata + ': judul hilang setelah 2,6 dtk');
    const G = bikin(); const tanpaBos = tampilan(); tanpaBos.ships = tanpaBos.ships.filter((s) => s.jenis !== 'boss'); G.fx.mulai(m0());
    G.fx.langkah(G.jam.t, tanpaBos, 1, 0); G.fx.kejadian(e, 0); G.jam.t += 10; G.fx.langkah(G.jam.t, tanpaBos, 1, 0);
  }
  const H = bikin(); H.fx.mulai(m0());
  assert(H.fx.namaJenis(0) === 'Bola' && H.fx.namaJenis(1) === 'Rantai' && H.fx.namaJenis(2) === 'Anggur' && H.fx.namaJenis(7) === 'Bola', 'nama jenis peluru; di luar jangkauan jatuh ke Bola');
  assert(/^#[0-9a-f]{6}$/i.test(H.fx.warnaJenis(1)) && H.fx.warnaJenis(1) !== H.fx.warnaJenis(2) && H.fx.warnaJenis(1) !== H.fx.warnaJenis(0), 'tiap jenis punya warna sendiri');
}

// ---- (4) sambungan klien di Gelanggang.html ----
{
  const g = src('Gelanggang'), kontrol = skrip('Gelanggang');
  assert(/id="gelPel"/.test(g) && ['0', '1', '2'].every((j) => new RegExp('class="gel-p[^"]*" data-j="' + j + '"').test(g)), 'tiga tombol pilih peluru ada');
  assert(/#gelPel \{[^}]*display: none/.test(g), 'tombol pilih peluru tersembunyi bawaan (hanya muncul di laga grand)');
  assert(/grand = !!\(m\.jd && m\.jd\.grand\)/.test(kontrol) && /gelPel'\)\.style\.display = grand \? 'flex' : 'none'/.test(kontrol), 'tombol hanya tampil bila server menyatakan grand');
  assert(/a: grand \? pelJenis : 0/.test(kontrol), 'jenis peluru dikirim sebagai a, dan 0 di luar laga grand');
  assert(/Digit1: 0, Digit2: 1, Digit3: 2/.test(kontrol) && /if \(!buka_ \|\| !ws \|\| !grand/.test(kontrol), 'tombol keyboard 1-3 memilih peluru hanya saat grand');
  assert(/case 'lp':/.test(kontrol) && /case 'ak':/.test(kontrol), 'teks info layar patah dan awak kacau');
  assert(/FX\.busur\(ctx, v\.me, kl\.cfg\.reload, grand \? pelJenis : 0\)/.test(kontrol), 'busur memakai jenis terpilih');
  assert(/if \(J\.pb\) barBagian\(J\.pb/.test(kontrol), 'bilah layar/awak digambar dari jd.pb');
  assert(/rpc\('api_gmWar', \['jdgrand', s\.jdGrand \? 0 : 1\]\)/.test(kontrol), 'tombol GM JdGrandOn');
  // pilihPeluru: nilai di luar 0-2 jatuh ke 0 (diuji dengan mengeluarkan fungsinya)
  const m = kontrol.match(/function pilihPeluru\(j\) \{[\s\S]*?\n  \}/); assert(m, 'fungsi pilihPeluru ditemukan');
  const kelas = {}, tombol = [0, 1, 2].map((j) => ({ getAttribute: () => String(j), classList: { toggle: (c, on) => { kelas[j] = on; } } }));
  const sb = { pelJenis: 9, document: { querySelectorAll: () => tombol }, Array }; vm.createContext(sb);
  vm.runInContext(m[0] + '\n;globalThis.uji = function (j) { pilihPeluru(j); return pelJenis; };', sb);
  assert(sb.uji(2) === 2 && kelas[2] === true && kelas[0] === false, 'memilih Anggur menandai tombol 3');
  assert(sb.uji(1) === 1 && kelas[1] === true && kelas[2] === false, 'memilih Rantai menandai tombol 2');
  assert(sb.uji(7) === 0 && sb.uji(-1) === 0 && sb.uji(undefined) === 0 && kelas[0] === true, 'nilai di luar 0-2 jatuh ke Bola');
}

console.log('0177 tampilan G2 Rasa duel: semua pemeriksaan lulus');
