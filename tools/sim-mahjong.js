// Simulasi Mahjong Mutiara: sebaran poin, peluang seri, dan arus gold kapten lawan Bandar.
// Memakai mesin yang SAMA dengan server (deploy/selfhost/mj/core), jadi angkanya berlaku untuk aturan asli.
//   node tools/sim-mahjong.js                    -> 400 meja (8 tangan) per skenario
//   node tools/sim-mahjong.js 2000               -> jumlah meja per skenario
//   node tools/sim-mahjong.js 2000 20261223      -> dengan bibit lain
'use strict';
const path = require('path'), os = require('os');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const core = path.join(__dirname, '..', 'deploy', 'selfhost', 'mj', 'core');
const A = require(path.join(core, 'aturan')), T = require(path.join(core, 'tangan')), B = require(path.join(core, 'bot'));

// RNG yang bisa diulang (mulberry32). HANYA untuk simulasi; server memakai crypto.randomInt.
function rng(seed) {
  return (n) => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return Math.floor(((t ^ t >>> 14) >>> 0) / 4294967296 * n); };
}

const SETOR = 10000, NILAI = SETOR / 1000;

// Satu tangan sampai selesai. gaya[k] = gaya bot kursi k. Dipakai juga oleh tes.
function mainkan(S, gaya, lihat) {
  for (let n = 0; S.fase !== 'selesai'; n++) {
    if (n > 2000) throw new Error('tangan tidak selesai');
    const k = S.fase === 'giliran' ? S.giliran : S.tunggu.find((x) => !S.jawab[x]);
    const v = T.pandang(S, k);
    if (lihat) lihat(S, k, v);
    T.aksi(S, k, B.pilih(v, gaya[k]));
  }
  return S;
}

function meja(acak, gaya) {
  let tumpuk = [SETOR, SETOR, SETOR, SETOR];
  const hasil = [];
  for (let h = 1; h <= 8; h++) {
    const S = T.mulai({ dek: A.kocok(acak), dealer: (h - 1) % 4, tangan: h, nilai: NILAI, tumpuk, bandar: [false, true, true, true] });
    let kurang = false, langkah = 0;
    mainkan(S, gaya, (X, k, v) => {
      if (X.fase !== 'giliran') return;
      langkah++;
      if (v.ambil !== null && !v.pilihan.some((p) => p.a === 'hu') && A.bentukMenang(v.tutup, X.meld[k].length)) kurang = true;
    });
    tumpuk = S.tumpuk;
    hasil.push({ h: S.hasil, rake: S.rake, kong: S.catatan.filter((c) => c.sebab === 'kong').length, kurang, langkah });
  }
  return { tumpuk, hasil };
}

function jalankan(gaya, jumlah, seed) {
  const R = { meja: 0, tangan: 0, seri: 0, zimo: 0, menang: [0, 0, 0, 0], poin: [], pola: {}, net: [], rake: 0, kosong: 0, kongBayar: 0, kurang: 0, langkah: 0 };
  const acak = rng(seed);
  for (let i = 0; i < jumlah; i++) {
    const m = meja(acak, gaya);
    R.meja++; R.net.push(m.tumpuk[0] - SETOR);
    if (m.tumpuk[0] < 50 * NILAI) R.kosong++;
    for (const x of m.hasil) {
      R.tangan++; R.rake += x.rake; R.kurang += x.kurang ? 1 : 0; R.langkah += x.langkah; R.kongBayar += x.kong;
      if (x.h.jenis === 'seri') { R.seri++; continue; }
      R.menang[x.h.pemenang]++; R.poin.push(x.h.poin); if (x.h.zimo) R.zimo++;
      for (const p of x.h.pola) R.pola[p.no] = (R.pola[p.no] || 0) + 1;
    }
  }
  return R;
}

function gabung(a, b) {
  if (!a) return b;
  for (const k of ['meja', 'tangan', 'seri', 'zimo', 'rake', 'kosong', 'kongBayar', 'kurang', 'langkah']) a[k] += b[k];
  a.menang = a.menang.map((v, i) => v + b.menang[i]);
  a.poin = a.poin.concat(b.poin); a.net = a.net.concat(b.net);
  for (const k in b.pola) a.pola[k] = (a.pola[k] || 0) + b.pola[k];
  return a;
}

const pct = (x, y) => (100 * x / y).toFixed(1) + '%';
const q = (arr, p) => arr[Math.min(arr.length - 1, Math.floor(p * arr.length))];

function cetak(nama, R) {
  R.poin.sort((a, b) => a - b); R.net.sort((a, b) => a - b);
  const n = R.poin.length, rata = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  console.log(`\n== ${nama} (${R.meja} meja, ${R.tangan} tangan) ==`);
  console.log(`seri ${pct(R.seri, R.tangan)} | menang: kapten ${pct(R.menang[0], R.tangan)}, tiga Bandar ${pct(R.menang[1] + R.menang[2] + R.menang[3], R.tangan)} | Zi-Mo ${pct(R.zimo, n)} dari kemenangan`);
  console.log(`poin: rata ${rata(R.poin).toFixed(1)}, tengah ${q(R.poin, 0.5)}, 90% di bawah ${q(R.poin, 0.9)}, 99% ${q(R.poin, 0.99)} | kena batas 40: ${pct(R.poin.filter((p) => p >= 40).length, n)}`);
  const ting = (lo, hi) => pct(R.poin.filter((p) => p >= lo && p <= hi).length, n);
  console.log(`tingkat efek: Riak 5-9 ${ting(5, 9)}, Gelombang 10-19 ${ting(10, 19)}, Badai 20-39 ${ting(20, 39)}, Dewa Laut 40 ${ting(40, 40)} | usulan: 5-7 ${ting(5, 7)}, 8-11 ${ting(8, 11)}, 12-19 ${ting(12, 19)}, 20+ ${ting(20, 40)}`);
  console.log(`kapten per meja (setoran ${SETOR}): rata ${Math.round(rata(R.net))}, tengah ${q(R.net, 0.5)}, 10% terburuk ${q(R.net, 0.1)}, 10% terbaik ${q(R.net, 0.9)} | hampir habis ${pct(R.kosong, R.meja)}`);
  console.log(`rake rata ${Math.round(R.rake / R.meja)} gold/meja | bayaran Kong ${(R.kongBayar / R.meja).toFixed(1)} kali/meja`);
  console.log(`giliran rata ${(R.langkah / R.tangan).toFixed(0)}/tangan | pernah jadi tapi poin < 5: ${pct(R.kurang, R.tangan)} tangan`);
  const top = Object.entries(R.pola).sort((a, b) => b[1] - a[1]);
  console.log('pola: ' + top.map(([no, v]) => `${A.NAMA[no]} ${pct(v, n)}`).join(', '));
}

const SKENARIO = [
  ['Kapten cermat vs Bandar cermat', ['cermat', 'cermat', 'cermat', 'cermat']],
  ['Kapten pemula vs Bandar cermat', ['sederhana', 'cermat', 'cermat', 'cermat']],
  ['Kapten cermat vs Bandar sederhana', ['cermat', 'sederhana', 'sederhana', 'sederhana']]
];

if (!isMainThread) parentPort.postMessage(jalankan(workerData.gaya, workerData.jumlah, workerData.seed));
else if (require.main === module) {
  const jumlah = Number(process.argv[2]) || 400, seed = Number(process.argv[3]) || 20261223, inti = os.cpus().length;
  (async () => {
    for (const [nama, gaya] of SKENARIO) {
      const bagian = await Promise.all(Array.from({ length: inti }, (_, i) => new Promise((ok, gagal) => {
        const w = new Worker(__filename, { workerData: { gaya, jumlah: Math.floor(jumlah / inti) + (i < jumlah % inti ? 1 : 0), seed: seed + i * 7919 } });
        w.once('message', ok); w.once('error', gagal);
      })));
      cetak(nama, bagian.reduce(gabung, null));
    }
  })();
} else module.exports = { rng, mainkan, meja };
