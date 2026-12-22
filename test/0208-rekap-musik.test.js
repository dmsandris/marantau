// Rekap Pelayaran · musik: file instrumental ikut terbit, mulai di dalam ketukan pemain (sebelum server menjawab), meredam musik game,
// berhenti bila gagal dimuat, mengikuti setelan suara pemain. Tanpa jaringan, jam asli, atau acak: Audio dan server di-stub.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const akar = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(akar, 'web', 'src', 'Rekap.html'), 'utf8');
const skrip = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);

function dunia(opsi) {
  opsi = opsi || {};
  const log = { audio: [], redam: [], kartu: [], toast: [], minta: [] };
  function Audio(src) {
    const a = { src, paused: true, muted: false, loop: false, volume: 1, main: 0,
      play() { a.main++; a.paused = false; return { catch() { } }; }, pause() { a.paused = true; } };
    log.audio.push(a); return a;
  }
  const kotak = { pendengar: [] };
  const el = () => ({ classList: { add() { }, remove() { }, contains: () => false, toggle() { } }, insertBefore() { }, appendChild() { }, querySelector: () => null, style: {}, scrollTop: 0,
    addEventListener(n, f) { if (n === 'click') kotak.pendengar.push(f); } });
  const w = {
    console, Date, Audio, setTimeout: () => 0, clearTimeout() { }, setInterval: () => 1, clearInterval() { },
    localStorage: { getItem: (k) => (opsi.simpan && k in opsi.simpan ? opsi.simpan[k] : null), setItem() { } },
    MTAudio: opsi.tanpaMtAudio ? undefined : { prefs: () => Object.assign({ on: true, master: 0.8, music: 0.5 }, opsi.prefs), duckMusic: (b) => log.redam.push(b) },
    MT_BUILD: 'uji', state: { voyage: {}, shipVisual: { name: 'Camar' } }, currentPanel: null,
    setModal_() { }, panelHeader_: () => '', closeModal() { }, showToast: (m) => log.toast.push(m), au_() { }, wrap_() { },
    MTFace: { npc: () => ({}), svg: () => '' }, S5Kartu: { aktif: () => null, buka(o) { log.kartu.push(o); } },
    document: { getElementById: (id) => (id === 'bgmAudio' ? null : el()), querySelector: () => null, addEventListener() { }, removeEventListener() { }, createElement: el, body: el() },
    google: { script: { run: { withSuccessHandler(ok) { return { withFailureHandler(gagal) { return { api_rekap(k) { log.minta.push({ k, ok, gagal }); } }; } }; } } } }
  };
  w.window = w;
  vm.createContext(w);
  vm.runInContext(skrip[0], w); vm.runInContext(skrip[1], w);
  return { w, log, kotak, R: w.MTRekap, Isi: w.MTRekapIsi };
}

// file lagu ada, kecil, berformat MP3, dan ikut disalin saat build
{
  const d = dunia();
  const f = path.join(akar, 'web', d.Isi.MUSIK), b = fs.readFileSync(f);
  assert.ok(b.length > 100000 && b.length < 2000000, 'ukuran lagu wajar: ' + b.length);
  assert.ok(b.slice(0, 3).toString() === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0), 'berkas MP3');
  assert.ok(!path.basename(f).includes('_'), 'nama file tanpa garis bawah');
  assert.ok(/cpSync\(path\.join\(ROOT, 'web', 'musik'\)/.test(fs.readFileSync(path.join(akar, 'tools', 'build.js'), 'utf8')), 'build menyalin web/musik');
}
// tombol Tonton Rekap (Tanda Jasa): lagu mulai saat itu juga, sebelum server menjawab; musik game diredam
{
  const d = dunia();
  d.R.buka(true);
  assert.strictEqual(d.log.audio.length, 1); const a = d.log.audio[0];
  assert.ok(a.src.startsWith(d.Isi.MUSIK), a.src);
  assert.ok(!a.paused && a.loop && !a.muted, 'diputar, berulang, bersuara');
  assert.strictEqual(a.volume, 0.8, 'mengikuti volume utama');
  assert.deepStrictEqual(d.log.redam, [true], 'musik game diredam');
  d.R.buka(true); assert.strictEqual(d.log.audio.length, 1, 'ketukan ganda tidak menumpuk dua lagu');
  // gagal memuat: lagu berhenti dan musik game kembali
  d.log.minta[0].gagal({ message: 'putus' });
  assert.ok(a.paused, 'berhenti saat gagal'); assert.deepStrictEqual(d.log.redam, [true, false]);
  assert.deepStrictEqual(d.log.toast, ['putus']);
}
// data kosong dari server: tidak ada lagu yang tertinggal
{
  const d = dunia(); d.R.buka(false);
  d.w.MTRekapIsi.susun = () => [];
  d.log.minta[0].ok({ data: {} });
  assert.ok(d.log.audio[0].paused, 'tanpa halaman: lagu berhenti');
}
// setelan suara: game dibisukan atau musik 0 -> mulai dalam keadaan bisu; pilihan tombol di rekap menang
for (const [nama, opsi, bisu] of [
  ['suara game mati', { prefs: { on: false } }, true],
  ['musik game 0', { prefs: { music: 0 } }, true],
  ['pernah membisukan rekap', { simpan: { mt_rekap_bisu: '1' } }, true],
  ['pernah menyalakan di rekap', { prefs: { on: false }, simpan: { mt_rekap_bisu: '0' } }, false],
  ['tanpa MTAudio, suara lama mati', { tanpaMtAudio: true, simpan: { mt_soundOn: 'false' } }, true]]) {
  const d = dunia(opsi); d.R.buka(true);
  assert.strictEqual(d.log.audio[0].muted, bisu, nama);
}
// kartu undangan menutup dulu sebelum menjalankan aksi: lagu dimulai di dalam ketukan "Tonton Rekap", bukan tombol lain
{
  const d = dunia(); d.R._uji.setST({ buka: true, auto: true, tahun: 2026 }); d.R._uji.undang();
  assert.strictEqual(d.kotak.pendengar.length, 1, 'pendengar di kartu undangan');
  const ketuk = (teks) => d.kotak.pendengar[0]({ target: { closest: () => ({ textContent: teks }) } });
  ketuk('Lanjut'); ketuk('Tutup'); assert.strictEqual(d.log.audio.length, 0, 'tombol lain tidak memulai lagu');
  ketuk(d.log.kartu[0].aksi.label); assert.ok(d.log.audio.length === 1 && !d.log.audio[0].paused, 'Tonton Rekap memulai lagu');
}
console.log('0208 rekap musik: lulus');
