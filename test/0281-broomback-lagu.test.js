// BroomBack Island · lagu tema: hanya berbunyi di pulau, mengikuti setelan suara, diam di permainan yang memakai telinga, berhenti saat berlayar.
// Tanpa jaringan, jam asli, atau acak: mesin suara, layar, dan waktu di-stub; detak dipanggil langsung.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const akar = path.join(__dirname, '..'), baca = (f) => fs.readFileSync(path.join(akar, f), 'utf8');
const kode = baca('web/src/PulauMusik.html').match(/<script>([\s\S]*?)<\/script>/)[1];

function dunia() {
  const d = { jam: 1000, prefs: { on: true, master: 0.8, music: 0.5, gamelan: true }, main: null, layar: '', mood: 'port', redam: false, minta: 0, lagu: null, siap: null, mesin: 'running', buka: 0 };
  const w = {
    Date: { now: () => d.jam }, setInterval: () => 1, PulauMain: { kini: () => d.main }, MT_BUILD: 'uji',
    state: { pulau: { akhir: 9e6 }, city: { CityId: 'pm_pulau' }, voyage: null },
    document: { hidden: false, getElementById: () => null, querySelector: (s) => (d.layar && s.split(',').includes(d.layar) ? {} : null) },
    MTAudio: {
      prefs: () => d.prefs, state: () => d.mesin, unlock: () => { d.buka++; return true; }, _mood: () => d.mood, teredam: () => d.redam, duckMusic: (b) => { d.redam = b; },
      lagu(url, siap) {
        d.minta++; d.siap = siap; const L = d.lagu = { url, ada: false, latarKini: null, putaran: null, usai: false };
        return { siap: () => L.ada, latar: (k) => { L.latarKini = k; }, putar: (t, u) => { L.putaran = u; d.redam = true; return true; }, henti: () => { L.usai = true; d.redam = false; }, posisi: () => 0 };
      }
    }
  };
  w.window = w; vm.createContext(w); vm.runInContext(kode, w); d.w = w; d.detak = () => w.MTPulauMusik.detak();
  d.muat = () => { d.detak(); d.lagu.ada = true; d.siap(true); };
  return d;
}

{ // di kota lain dan sesudah pulau padam: berkas tidak diunduh
  const d = dunia(); d.w.state.city.CityId = 'toogood'; d.detak(); assert.strictEqual(d.minta, 0);
  d.w.state.city.CityId = 'pm_pulau'; d.jam = 9e6; d.detak(); assert.strictEqual(d.minta, 0);
}
{ // tiba: diunduh sekali, berputar 48 birama, gamelan diredam; berlayar: berhenti dan gamelan kembali
  const d = dunia(); d.detak(); d.detak(); assert.strictEqual(d.minta, 1); d.muat();
  assert.ok(d.lagu.putaran && Math.abs(d.lagu.putaran[1] - d.lagu.putaran[0] - 48 * 240 / 140) < 1e-9);
  assert.strictEqual(d.lagu.latarKini, 1); assert.strictEqual(d.redam, true);
  d.redam = false; d.detak(); assert.strictEqual(d.redam, true, 'permainan lain melepas gamelan: diredam lagi');
  d.w.state.voyage = { inTransit: true }; d.detak(); assert.strictEqual(d.lagu.usai, true); assert.strictEqual(d.redam, false);
}
{ // kuat-lemahnya menurut keadaan
  const d = dunia(); d.muat(); const k = (ubah) => { ubah(); d.detak(); return d.lagu.latarKini; };
  assert.strictEqual(k(() => { d.main = 'peti'; }), 0.7);
  for (const g of ['dengar', 'genderang', 'tupai', 'mercusuar', 'trek']) assert.strictEqual(k(() => { d.main = g; }), 0, g);
  assert.strictEqual(k(() => { d.main = null; }), 1);
  for (const s of ['.fj-cine', '.rk-ov']) assert.strictEqual(k(() => { d.layar = s; }), 0, s);
  assert.strictEqual(k(() => { d.layar = ''; d.mood = 'combat'; }), 0);
  assert.strictEqual(k(() => { d.mood = 'port'; d.prefs.music = 0; }), 0);
  assert.strictEqual(k(() => { d.prefs.music = 0.5; d.prefs.gamelan = false; }), 1, 'sakelar gamelan mati: lagu pulau tetap berbunyi');
}
{ // pemain mematikan suara: tidak mengunduh. Gagal unduh: coba lagi sesudah 30 detik
  const d = dunia(); d.prefs.on = false; d.detak(); assert.strictEqual(d.minta, 0);
  d.prefs.on = true; d.detak(); d.siap(false); d.detak(); assert.strictEqual(d.minta, 1); d.jam += 30001; d.detak(); assert.strictEqual(d.minta, 2);
}
{ // HP memutus suara (telepon, layar terkunci): dibangunkan lagi, dan Panel GM menyebut sebabnya
  const d = dunia(), K = () => d.w.MTPulauMusik.kabar(); d.mesin = 'interrupted'; d.detak(); assert.strictEqual(d.buka, 1); assert.strictEqual(d.minta, 0); assert.ok(/ketuk layar/.test(K()));
  d.mesin = 'running'; d.muat(); assert.strictEqual(K(), 'berputar');
  d.prefs.music = 0; assert.ok(/di nol/.test(K())); d.prefs.on = false; assert.ok(/dimatikan/.test(K()));
}
{ // berkasnya ada, modulnya terpasang, dan nama permainannya memang ada di pulau
  const b = fs.readFileSync(path.join(akar, 'web', dunia().w.MTPulauMusik.LAGU)); assert.ok(b.length > 100000 && b.length < 2000000);
  const ix = baca('web/src/Index.html'); assert.ok(ix.indexOf("include('PulauMusik')") > ix.indexOf("include('PulauMain')"));
  const inti = baca('web/src/PulauInti.html'); for (const g of ['dengar', 'genderang', 'tupai', 'mercusuar', 'trek']) assert.ok(inti.includes("'" + g + "'"), g);
}
console.log('0281 lagu BroomBack: lulus');
