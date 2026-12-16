// Boot dari snapshot lokal: daftar kota dari cache wajib disaring sebelum server menjawab.
// Menjalankan bootLoad() asli dari web/src/JavaScript.html dengan server yang tidak pernah menjawab.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'web', 'src', 'JavaScript.html'), 'utf8');

function ambilFungsi(nama) {
  const awal = src.indexOf('\n  function ' + nama + '(');
  assert.ok(awal >= 0, 'fungsi ' + nama + ' tidak ditemukan');
  const akhir = src.indexOf('\n  }\n', awal);
  assert.ok(akhir > awal, 'akhir fungsi ' + nama + ' tidak ditemukan');
  return src.slice(awal, akhir + 5);
}

const KOTA = [
  { CityId: 'umum_a', Hidden: false },
  { CityId: 'umum_b', Hidden: false },
  { CityId: 'rahasia_punya', Hidden: true },
  { CityId: 'rahasia_sandar', Hidden: true },
  { CityId: 'rahasia_belum', Hidden: true }
];

function boot(snap) {
  const diam = () => {};
  const ctx = {
    state: null, stateFresh: false, stateLoadedAt: 0, bootDone: false, bootTimeoutHandle: 0,
    BOOT_TIMEOUT_MS: 1, console,
    fetchGameState: diam,   // server tidak pernah menjawab
    loadSnap_: () => JSON.parse(JSON.stringify(snap)),
    getCachedCities_: () => ({ version: '1', cities: KOTA }),
    knownCitiesVersion_: () => '1',
    renderSidebar: diam, renderScene: diam, renderLog: diam, hideBootOverlay: diam, updSync_: diam,
    showBootOverlay: diam, showToast: diam, setTimeout: () => 0, clearTimeout: diam, Date
  };
  vm.createContext(ctx);
  vm.runInContext(ambilFungsi('visibleCities_') + ambilFungsi('bootLoad') + 'bootLoad();', ctx);
  return Array.from(ctx.state.cities, c => c.CityId);
}

const dasar = { player: {}, stats: {}, city: { CityId: 'umum_a' } };

assert.deepStrictEqual(boot(dasar), ['umum_a', 'umum_b'], 'tanpa unlock hanya kota umum');
assert.deepStrictEqual(
  boot(Object.assign({}, dasar, { unlocks: ['rahasia_punya'] })),
  ['umum_a', 'umum_b', 'rahasia_punya'], 'kota yang sudah terbuka tetap tampil');
assert.deepStrictEqual(
  boot(Object.assign({}, dasar, { city: { CityId: 'rahasia_sandar' } })),
  ['umum_a', 'umum_b', 'rahasia_sandar'], 'kota tempat kapal merapat tetap tampil');

console.log('0167 peta saat boot tersaring: 3 pemeriksaan lulus');
