// Kartu otomatis K-11 "Serbu lumbung" (sesudah Malam Umpan): tidak boleh hilang bila saat S3 selesai pemain sedang berlayar,
// ada layar lain terbuka, atau masih di layar judul. Kartu ditahan lalu muncul begitu pemain bisa menerimanya, dan hanya sekali.
// DOM dan jam maya tiruan; tidak bergantung pada jam asli, acak, atau tes lain.
const fs = require('fs'), path = require('path'), vm = require('vm');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const html = fs.readFileSync(path.join(__dirname, '..', 'web', 'src', 'JdSerbu.html'), 'utf8');
const m = html.match(/<script>([\s\S]*)<\/script>/); assert(m, 'JdSerbu punya blok script');

function dunia() {
  const T = { now: 0, seq: 0, tim: [] };
  T.set = (ms, fn) => { const t = { id: ++T.seq, at: T.now + ms, fn }; T.tim.push(t); return t.id; };
  T.advance = (ms) => {
    const akhir = T.now + ms;
    for (;;) { T.tim.sort((a, b) => a.at - b.at || a.id - b.id); const t = T.tim[0]; if (!t || t.at > akhir) break; T.tim.shift(); T.now = Math.max(T.now, t.at); t.fn(); }
    T.now = akhir;
  };
  const kelas = (awal) => { const s = new Set(awal || []); return { s, add: (c) => s.add(c), remove: (c) => s.delete(c), contains: (c) => s.has(c) }; };
  const el = (awal) => ({ classList: kelas(awal), style: {}, children: [], insertBefore() { }, insertAdjacentHTML() { }, appendChild() { }, remove() { }, querySelector: () => null, firstChild: null, scrollTop: 0, innerHTML: '' });
  const judul = el(['hidden']), modal = el(), kotak = el(), isi = el();     // layar judul tertutup bila pemain sudah menekan PLAY
  const doc = {
    getElementById: (id) => (id === 'titleScreen' ? judul : id === 'modalOverlay' ? modal : id === 'modalBox' ? kotak : id === 'modalContent' ? isi : null),
    createElement: () => el(), querySelector: () => null, addEventListener() { },
  };
  const o = { dibuka: [], aktif: false, jdSibuk: false, seen: { umpan: true }, menunggu: [] };
  const sim = {};
  const sb = {
    console, Math, JSON, Object, Array, Number, String, Date, parseInt, parseFloat, isNaN, Set, Error, Promise,
    document: doc, localStorage: { getItem: (k) => (k in sim ? sim[k] : null), setItem: (k, v) => { sim[k] = String(v); } },
    setTimeout: (fn, ms) => T.set(ms || 0, fn), clearTimeout: (id) => { T.tim = T.tim.filter((t) => t.id !== id); },
    setInterval: () => 0, clearInterval: () => { }, requestAnimationFrame: () => 0,
    state: { username: 'abuy', voyage: {}, pasir: null, s5: null, jd: { fase: 'serbu', lumbung: { barat: 100, tengah: 100, timur: 100 }, putus: false, q: { peserta: true, step: 3 } } },
    showToast() { }, closeModal() { modal.classList.remove('open'); }, au_() { },
    setModal_() { }, panelHeader_: () => '', currentPanel: null, loadState() { },
    S5Kartu: { aktif: () => o.aktif, buka: (x) => { o.dibuka.push(x); o.aktif = true; } },
    MTFace: { npc: () => ({}), svg: () => '' },
    JD: { sibuk: () => o.jdSibuk, sudah: (k) => !!o.seen[k], setelahJudul: (fn) => { if (judul.classList.contains('hidden')) fn(); else o.menunggu.push(fn); } },
  };
  sb.window = sb;
  sb.applyFreshState_ = function () { };
  sb.wrap_ = (nama, sesudah) => { const asli = sb[nama]; if (typeof asli !== 'function') return; sb[nama] = function () { const r = asli.apply(this, arguments); sesudah.apply(this, arguments); return r; }; };
  vm.createContext(sb);
  vm.runInContext(m[1], sb);
  // PLAY ditekan: kelas hidden terpasang, penunggu dijalankan (seperti pengamat di JhonpeaceDandy.html: tanpa jeda)
  const lepasJudul = () => { judul.classList.add('hidden'); const d = o.menunggu; o.menunggu = []; T.set(0, () => d.forEach((f) => f())); };
  return { sb, T, o, judul, modal, sim, lepasJudul, segarkan: () => sb.applyFreshState_({}), tutupKartu: () => { const k = o.dibuka[o.dibuka.length - 1]; o.aktif = false; modal.classList.remove('open'); k.onTutup(); } };
}

assert(typeof dunia().sb.JDSerbu === 'object' && typeof dunia().sb.JDSerbu.k11Coba === 'function', 'JDSerbu diekspor bersama k11Coba');

// 1. Syarat tak berlaku: tidak ada kartu, jawaban 'tidak'
{
  const tak = {
    'bukan peserta': (w) => { w.sb.state.jd.q.peserta = false; },
    'step < 3': (w) => { w.sb.state.jd.q.step = 2; },
    'lumbung belum ada (sebelum Malam Umpan)': (w) => { delete w.sb.state.jd.lumbung; },
    'lumbung sudah putus': (w) => { w.sb.state.jd.putus = true; },
    'sudah dilihat': (w) => { w.sim['mt_seen_jd_serbuawal:abuy'] = '1'; },
    'Malam Umpan belum ditonton (S3 dulu)': (w) => { w.o.seen.umpan = false; },
    'bukan era kini': (w) => { w.sb.state.pasir = { era: 'lampau' }; },
  };
  for (const [n, ubah] of Object.entries(tak)) {
    const w = dunia(); ubah(w);
    assert(w.sb.JDSerbu.kartuSesudahUmpan() === 'tidak', n + ': jawaban tidak');
    w.sb.JDSerbu.k11Coba(30); w.T.advance(40000); w.segarkan();
    assert(w.o.dibuka.length === 0, n + ': tidak ada kartu');
  }
}

// 2. Keadaan normal: kartu tampil sekali dan hanya sekali
{
  const w = dunia();
  assert(w.sb.JDSerbu.kartuSesudahUmpan() === 'buka', 'normal: kartu tampil');
  assert(w.o.dibuka.length === 1 && w.o.dibuka[0].id === 'jd-serbu-awal', 'normal: id kartu');
  assert(w.sb.JDSerbu.kartuSesudahUmpan() === 'tahan' && w.o.dibuka.length === 1, 'kartu yang sedang terbuka tidak dibuka dua kali');
  w.segarkan(); w.T.advance(5000); assert(w.o.dibuka.length === 1, 'keadaan segar tidak menggandakan kartu');
  w.tutupKartu();
  w.segarkan(); w.sb.JDSerbu.k11Coba(30); w.T.advance(40000);
  assert(w.o.dibuka.length === 1, 'sesudah ditutup tidak muncul lagi');
  assert(w.sim['mt_seen_jd_serbuawal:abuy'] === '1', 'ditandai sudah dilihat saat ditutup');
}

// 3. Kapal sedang berlayar saat S3 selesai: kartu ditahan, tidak hilang; muncul saat merapat (keadaan segar dimuat)
{
  const w = dunia(); w.sb.state.voyage = { inTransit: true };
  w.sb.JDSerbu.k11Coba(30); w.T.advance(31000);
  assert(w.o.dibuka.length === 0, 'berlayar: belum ada kartu');
  w.sb.state.voyage = {}; w.segarkan();
  assert(w.o.dibuka.length === 1, 'merapat: kartu muncul begitu keadaan segar dimuat');
}

// 4. Layar judul masih terbuka: ditahan; muncul tak lama sesudah PLAY (percobaan ulang tiap 1 dtk)
{
  const w = dunia(); w.judul.classList.remove('hidden');   // judul tampil
  w.sb.JDSerbu.k11Coba(30); w.T.advance(5000);
  assert(w.o.dibuka.length === 0, 'judul tampil: belum ada kartu');
  w.judul.classList.add('hidden'); w.T.advance(1000);
  assert(w.o.dibuka.length === 1, 'judul ditutup: kartu muncul dalam 1 dtk');
}

// 4b. Keadaan segar pertama tiba selagi judul tampil (login sesudah Malam Umpan, S3 sudah ditonton): kartu muncul begitu PLAY ditekan, tanpa menunggu keadaan segar lain
{
  const w = dunia(); w.judul.classList.remove('hidden');
  w.segarkan(); w.T.advance(20000);
  assert(w.o.dibuka.length === 0, 'judul tampil (keadaan segar): belum ada kartu');
  assert(w.o.menunggu.length === 1, 'hanya satu penunggu judul walau keadaan segar berulang');
  w.segarkan(); w.segarkan(); assert(w.o.menunggu.length === 1, 'penunggu judul tidak menumpuk');
  w.lepasJudul(); w.T.advance(1);
  assert(w.o.dibuka.length === 1, 'PLAY ditekan: kartu muncul seketika');
}

// 5. Layar lain terbuka (modal biasa, sinematik JD, kartu lain, perjumpaan di laut): ditahan sampai bebas
{
  const penghalang = {
    'modal terbuka': [(w) => w.modal.classList.add('open'), (w) => w.modal.classList.remove('open')],
    'sinematik JD': [(w) => { w.o.jdSibuk = true; }, (w) => { w.o.jdSibuk = false; }],
    'kartu lain': [(w) => { w.o.aktif = true; }, (w) => { w.o.aktif = false; }],
    'perjumpaan di laut': [(w) => { w.sb.state.voyage = { encounterPending: true }; }, (w) => { w.sb.state.voyage = {}; }],
  };
  for (const [n, [tutup, buka]] of Object.entries(penghalang)) {
    const w = dunia(); tutup(w);
    w.sb.JDSerbu.k11Coba(30); w.T.advance(10000);
    assert(w.o.dibuka.length === 0, n + ': ditahan');
    buka(w); w.T.advance(1000);
    assert(w.o.dibuka.length === 1, n + ': muncul dalam 1 dtk sesudah bebas');
  }
}

// 6. Percobaan ulang berbatas (30 kali) supaya tidak berputar selamanya; sesudahnya hanya keadaan segar yang memicu
{
  const w = dunia(); w.modal.classList.add('open');
  w.sb.JDSerbu.k11Coba(30); w.T.advance(31000);
  assert(w.T.tim.length === 0, 'percobaan ulang berhenti sesudah 30 dtk (tidak ada timer tersisa)');
  w.modal.classList.remove('open'); w.T.advance(10000);
  assert(w.o.dibuka.length === 0, 'sesudah batas, tanpa keadaan segar tidak ada kartu');
  w.segarkan();
  assert(w.o.dibuka.length === 1, 'keadaan segar berikutnya memunculkan kartu');
}

// 7. Panggilan ulang k11Coba tidak menumpuk timer
{
  const w = dunia(); w.modal.classList.add('open');
  for (let i = 0; i < 5; i++) w.sb.JDSerbu.k11Coba(30);
  assert(w.T.tim.length === 1, 'k11Coba berulang menyisakan satu timer');
}
console.log('OK');
