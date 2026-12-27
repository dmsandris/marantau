// Pelabuhan Panggung Agung digambar sebagai kapal-colosseum (tampilan saja, tanpa migrasi).
// Yang dijaga: adegan terdaftar untuk jd_colosseum; hanya satu pintu (tanpa bangunan kota); retak dan jebol mengikuti
// persen dinding; semua keadaan bisa digambar tanpa galat; Set Sail tetap; hanya tombol kota lain yang disembunyikan.
const fs = require('fs'), path = require('path'), vm = require('vm');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const SRC = path.join(__dirname, '..', 'web', 'src');
const berkas = fs.readFileSync(path.join(SRC, 'PanggungAgungKota.html'), 'utf8');
const index = fs.readFileSync(path.join(SRC, 'Index.html'), 'utf8');

assert(index.indexOf("include('PanggungAgungKota')") > index.indexOf("include('Valodoom')"), 'modul disertakan sesudah Valodoom');
assert(/body\.pa-on #travelRow \.cta-mini \{ display: none !important; \}/.test(berkas), 'hanya tombol mini yang disembunyikan (Set Sail tetap)');

// kanvas tiruan: semua perintah gambar diterima, angka yang tidak sah (NaN) ditolak
let rusak = null;
const grad = { addColorStop() {} };
const ctx = new Proxy({}, {
  get(t, k) {
    if (k in t) return t[k];
    if (k === 'createLinearGradient' || k === 'createRadialGradient') return (...a) => { if (a.some(v => !Number.isFinite(v))) rusak = k; return grad; };
    if (k === 'measureText') return (s) => ({ width: s.length * 7 });
    return (...a) => { if (a.some(v => typeof v === 'number' && !Number.isFinite(v))) rusak = String(k); };
  },
  set(t, k, v) { t[k] = v; return true; }
});

const daftar = {}, dibuka = [], kelas = new Set();
const sandbox = {
  console, Math,
  setInterval: () => 0,
  showToast: () => {},
  document: { body: { classList: { contains: (k) => kelas.has(k), toggle: (k, on) => (on ? kelas.add(k) : kelas.delete(k)) } } },
  state: { city: { CityId: 'jd_colosseum' }, voyage: null, jd: { col: 100 } },
  MTUtil: { rng: (s) => () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; } },
  MTCities: { register: (id, fn, mood) => { daftar[id] = { fn, mood }; } },
  openPanel: (p) => dibuka.push(p)
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(berkas.match(/<script>([\s\S]*)<\/script>/)[1], sandbox);

const P = sandbox.MTPanggung, kota = daftar.jd_colosseum;
assert(kota && kota.mood === 'gloom' && kota.fn.geo, 'adegan jd_colosseum terdaftar, langit muram');

// persen dinding -> retak & jebol
assert(P.jumlahRetak(100) === 0 && P.jumlahJebol(100) === 0, 'utuh: tanpa retak');
assert(P.jumlahRetak(99) >= 1, 'satu persen terkikis sudah terlihat');
let lalu = 0;
for (let p = 100; p >= 0; p--) { const n = P.jumlahRetak(p) + P.jumlahJebol(p); assert(n >= lalu, 'kerusakan tidak pernah berkurang saat dinding turun'); lalu = n; }
assert(P.jumlahJebol(75) === 1 && P.jumlahJebol(50) === 2 && P.jumlahJebol(25) === 3 && P.jumlahJebol(0) === 4, 'jebol di 75/50/25/0');

const k = () => JSON.parse(JSON.stringify(P.keadaan()));
assert(k().pct === 100 && !k().runtuh && !k().bebas, 'utuh');
sandbox.state.jd = { col: 40 }; assert(k().pct === 40 && !k().runtuh, '40%');
sandbox.state.jd = { col: 0, colBeku: true }; assert(k().runtuh && !k().bebas, 'runtuh, belum bebas');
sandbox.state.jd = { col: 0, gerbang: { selesai: true } }; assert(k().bebas, 'gerbang terbuka = bebas');
sandbox.state.jd = { fase: 'selesai' }; assert(k().bebas && k().pct === 0, 'fase selesai = bebas');
sandbox.state.jd = null; assert(k().pct === 100 && !k().runtuh, 'tanpa data JD: utuh');

// gambar di layar HP dan PC, semua keadaan
for (const [W, H] of [[360, 620], [1200, 800]]) {
  const B = { ctx, W, H, S: 18, shoreY: H * 0.665, top: 120, qTop: H * 0.665 - 12, wins: [], torches: [], flags: [], hotspots: [], dyn: [] };
  kota.fn(B);
  assert(B.hotspots.length === 1 && B.hotspots[0].id === 'panggung' && B.hotspots[0].label === 'Panggung Agung', 'hanya satu pintu');
  assert(B.noLamps && B.noPosters && B.noFishing && B.walk.n === 0, 'tanpa perabot kota');
  for (const jd of [null, { col: 100 }, { col: 45 }, { col: 0, colBeku: true }, { fase: 'selesai' }]) {
    sandbox.state.jd = jd;
    B.dyn[0].fn({}, ctx, { lights: 1 }, 3.05, 1000, {}, () => {});
    B.back[0]({}, ctx, { lights: 1 }, 9.05);
  }
  assert(!rusak, 'tidak ada angka rusak saat menggambar ' + W + 'x' + H + ': ' + rusak);
}

// kelas penyembunyi tombol hanya selagi sandar di sini
P.periksa(); assert(kelas.has('pa-on'), 'sandar di Panggung Agung');
sandbox.state.voyage = { inTransit: true }; P.periksa(); assert(!kelas.has('pa-on'), 'berlayar');
sandbox.state.voyage = null; sandbox.MTValodoom = { aktif: () => true }; P.periksa(); assert(!kelas.has('pa-on'), 'Valodoom aktif: adegan Valodoom yang berlaku');
sandbox.MTValodoom = null; sandbox.state.city = { CityId: 'bjorneo' }; P.periksa(); assert(!kelas.has('pa-on'), 'kota lain');

// papan gerbang tanpa data JD tidak membuka panel kosong
sandbox.state.jd = null; sandbox.openPanel('panggung'); assert(dibuka.length === 0, 'tanpa data JD');
sandbox.state.jd = { col: 50 }; sandbox.openPanel('panggung'); sandbox.openPanel('setsail'); assert(dibuka.join() === 'panggung,setsail', 'diteruskan ke panel');

console.log('OK 0254 panggung colosseum tampilan');
process.exit(0);
