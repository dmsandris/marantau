// Penjaga database Server Gelanggang: panggilan menggantung ditolak sesudah batas waktu, kesehatan tercatat, tanpa menunggu jam sungguhan.
'use strict';
const Pantau = require('../dbpantau');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };

function jam() {
  const j = { t: 1000, antre: [], n: 0 };
  j.now = () => j.t;
  j.set = (f, ms) => { const id = ++j.n; j.antre.push({ id, f, pada: j.t + ms }); return id; };
  j.clear = (id) => { j.antre = j.antre.filter((x) => x.id !== id); };
  j.maju = (ms) => { j.t += ms; const siap = j.antre.filter((x) => x.pada <= j.t); j.antre = j.antre.filter((x) => x.pada > j.t); siap.forEach((x) => x.f()); };
  return j;
}
const tunggu = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };

(async () => {
  // 1. panggilan menggantung: ditolak tepat sesudah batas; panggilan berikutnya yang sehat memulihkan status
  {
    const j = jam(); let n = 0;
    const db = Pantau.bungkus({ heartbeat: () => (++n === 1 ? new Promise(() => { }) : Promise.resolve({ mulai: [], batal: [] })), tutup: async () => { } }, { batasMs: 6000, now: j.now, set: j.set, clear: j.clear });
    assert(db.kesehatan().ok === null, 'awal: belum diketahui');
    let galat = null; const p = db.heartbeat('s', []).catch((e) => { galat = e; });
    j.maju(5999); await tunggu(); assert(galat === null, 'belum lewat batas: masih menunggu');
    j.maju(1); await p; assert(galat && /tidak dijawab dalam 6000 ms/.test(galat.message), 'lewat batas: ditolak');
    let k = db.kesehatan(); assert(k.ok === false && k.gagalBeruntun === 1 && k.gagal === 1 && /heartbeat/.test(k.galat), 'tercatat gagal: ' + JSON.stringify(k));
    const r = await db.heartbeat('s', []); assert(Array.isArray(r.mulai), 'panggilan sehat berikutnya berjalan');
    k = db.kesehatan(); assert(k.ok === true && k.gagalBeruntun === 0 && k.sukses === 1 && k.galat === '' && k.terakhirOkDetik === 0, 'pulih: ' + JSON.stringify(k));
    assert(j.antre.length === 0, 'tidak ada timer tersisa');
  }
  // 2. jawaban yang datang terlambat sesudah batas tidak dihitung dua kali
  {
    const j = jam(); let lepas; const db = Pantau.bungkus({ ambil: () => new Promise((r) => { lepas = r; }) }, { batasMs: 100, now: j.now, set: j.set, clear: j.clear });
    const p = db.ambil(1).catch(() => 'tolak'); j.maju(100); assert((await p) === 'tolak', 'ditolak'); lepas({ id: 1 }); await tunggu();
    const k = db.kesehatan(); assert(k.gagal === 1 && k.sukses === 0 && k.ok === false, 'jawaban terlambat diabaikan: ' + JSON.stringify(k));
  }
  // 3. galat langsung (lemparan sinkron dan penolakan) dicatat dan diteruskan apa adanya
  {
    const j = jam();
    const db = Pantau.bungkus({ selesai: () => { throw new Error('putus'); }, simpanHp: () => Promise.reject(new Error('ditolak DB')) }, { now: j.now, set: j.set, clear: j.clear });
    let e1 = null, e2 = null; await db.selesai(1, {}).catch((e) => { e1 = e; }); await db.simpanHp(1, null, 0).catch((e) => { e2 = e; });
    assert(e1 && e1.message === 'putus' && e2 && e2.message === 'ditolak DB', 'galat diteruskan');
    const k = db.kesehatan(); assert(k.gagalBeruntun === 2 && k.galat === 'ditolak DB', 'galat terakhir tercatat: ' + JSON.stringify(k));
    assert(j.antre.length === 0, 'timer dibersihkan');
  }
  // 4. tutup dan pembantu uji tidak dibungkus (tidak dibatasi waktu, tidak mengubah status)
  {
    const j = jam(); const asli = { tutup: () => 'tutup', tambah: () => 'tambah', hasil: new Map() };
    const db = Pantau.bungkus(asli, { now: j.now, set: j.set, clear: j.clear });
    assert(db.tutup() === 'tutup' && db.tambah() === 'tambah' && db.hasil === asli.hasil && db.kesehatan().ok === null, 'tutup/tambah/hasil dibiarkan');
  }
  // 5. sehat: sembilan kegagalan beruntun masih sehat, kesepuluh tidak (healthz 503 -> Docker unhealthy -> Panel Ops); satu sukses memulihkan
  {
    const j = jam(); let baik = false;
    const db = Pantau.bungkus({ heartbeat: () => (baik ? Promise.resolve({}) : Promise.reject(new Error('putus'))) }, { now: j.now, set: j.set, clear: j.clear });
    assert(db.kesehatan().sehat === true, 'awal: sehat');
    for (let i = 1; i <= 10; i++) { await db.heartbeat('s', []).catch(() => { }); assert(db.kesehatan().sehat === (i < 10), 'gagal ke-' + i + ': sehat=' + db.kesehatan().sehat); }
    baik = true; await db.heartbeat('s', []); assert(db.kesehatan().sehat === true && db.kesehatan().gagalBeruntun === 0, 'pulih sesudah satu sukses');
  }
  console.log('dbpantau OK');
})().catch((e) => { console.error(e); process.exit(1); });
