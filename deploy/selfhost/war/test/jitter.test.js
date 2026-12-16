// Klien: buffer jitter adaptif untuk kapal lain. Simulasi jaringan deterministik (bibit tetap, jam palsu 60 fps, urutan TCP dijaga).
// Ukuran: berapa persen frame kapal lawan "ditebak" (ekstrapolasi, tak ada snapshot yang cukup baru), loncatan antar frame, dan tunda tampil.
'use strict';
const Core = require('../core/sim');
const KL = require('../core/klien');
const C = Core.C, TICK = C.DT * 1000;
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };

const PROFIL = {
  bagus: { base: 30, jit: 20, expo: 0, henti: 0, hentiMs: 0 },
  lumayan: { base: 50, jit: 0, expo: 30, henti: 0.03, hentiMs: 250 },
  buruk: { base: 80, jit: 150, expo: 0, henti: 0.05, hentiMs: 300 }
};
const DETIK = 90;

function lintasan() {
  const S = Core.buat(11, [{ slot: 1, tim: 0, nama: 'a', cfg: {} }, { slot: 2, tim: 1, nama: 'b', cfg: {} }], 600);
  const snaps = [], truth = [];
  for (let k = 0; k <= DETIK * 20; k++) {
    const t = k * C.DT, tur = Math.sin(t * 0.9) + Math.sin(t * 2.3) * 0.5;
    Core.step(S, { 1: { q: k, t: 0, s: 1, l: false, r: false }, 2: { q: k, t: Math.max(-1, Math.min(1, tur)), s: 1, l: false, r: false } }, C.DT);
    const sh = Core.bySlot(S, 2); truth.push({ x: sh.x, y: sh.y });
    snaps.push(Core.potret(S, 0));
  }
  return { snaps, truth };
}

function jalankan(nama, lin, tetap) {
  const P = PROFIL[nama], rnd = Core.mulberry32(99), kirim = [];
  let akhir = 0;
  for (const s of lin.snaps) {
    if (s.k % 2 !== 0 || s.k === 0) continue;                                   // 10 Hz
    let d = P.base + rnd() * P.jit - Math.log(1 - rnd()) * P.expo;
    if (rnd() < P.henti) d += P.hentiMs * (0.7 + rnd() * 0.6);
    const tiba = Math.max(akhir, s.k * TICK + d); akhir = tiba; kirim.push({ tiba, s });
  }
  const k = new KL.Klien({ you: 1, ships: [{ slot: 1, tim: 0, nama: 'a' }, { slot: 2, tim: 1, nama: 'b' }], cfg: {} });
  const o = { n: 0, ekstra: 0, loncat: [], tunda: [], rtMundur: 0, bufMaks: 0, bufMin: 99, lompatBuf: 0 };
  let idx = 0, lastPos = null, lastTruth = null, lastRt = -1, lastBuf = null;
  for (let w = 2000; w < DETIK * 1000 - 500; w += 1000 / 60) {
    while (idx < kirim.length && kirim[idx].tiba <= w) { k.terima(JSON.parse(JSON.stringify(kirim[idx].s)), kirim[idx].tiba); if (tetap) k.interpTarget = 2; idx++; }
    const v = k.lihat(w); if (!v) continue;
    const sh = v.ships.find((s) => s.slot === 2), lastK = idx ? kirim[idx - 1].s.k : 0;
    const i0 = Math.floor(v.tick), f = v.tick - i0, T0 = lin.truth[i0], T1 = lin.truth[i0 + 1] || T0;
    const tx = T0.x + (T1.x - T0.x) * f, ty = T0.y + (T1.y - T0.y) * f;
    o.n++; if (v.tick > lastK) o.ekstra++;
    o.tunda.push(w - v.tick * TICK);
    if (v.tick < lastRt) o.rtMundur++; lastRt = v.tick;
    if (lastPos) o.loncat.push(Math.abs(Math.hypot(sh.x - lastPos.x, sh.y - lastPos.y) - Math.hypot(tx - lastTruth.x, ty - lastTruth.y)));
    lastPos = sh; lastTruth = { x: tx, y: ty };
    if (lastBuf !== null) o.lompatBuf = Math.max(o.lompatBuf, Math.abs(k.interpAct - lastBuf));
    lastBuf = k.interpAct; o.bufMaks = Math.max(o.bufMaks, k.interpAct); o.bufMin = Math.min(o.bufMin, k.interpAct);
  }
  const pc = (a, p) => { const b = a.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(b.length * p))]; };
  return { ekstraPersen: o.ekstra / o.n * 100, loncatP99: pc(o.loncat, 0.99), loncatMaks: Math.max.apply(null, o.loncat), tunda: pc(o.tunda, 0.5), rtMundur: o.rtMundur, bufMaks: o.bufMaks, bufMin: o.bufMin, lompatBuf: o.lompatBuf, ringkas: k.ringkas() };
}

const lin = lintasan(), ukur = {};
for (const n of Object.keys(PROFIL)) ukur[n] = { baru: jalankan(n, lin, false), lama: jalankan(n, lin, true) };

// jaringan bagus: buffer tetap di lantai 2 tick (100 ms), tidak pernah menebak
assert(ukur.bagus.baru.ekstraPersen === 0 && ukur.bagus.baru.bufMaks <= 3.1, 'jaringan bagus: tanpa tebakan, buffer kecil ' + JSON.stringify(ukur.bagus.baru));
// jaringan tak rata: tebakan turun jauh dibanding buffer tetap 2 tick, dan loncatan antar frame mengecil
assert(ukur.lumayan.lama.ekstraPersen > 20 && ukur.lumayan.baru.ekstraPersen < 12, 'lumayan: tebakan ' + ukur.lumayan.lama.ekstraPersen.toFixed(1) + '% -> ' + ukur.lumayan.baru.ekstraPersen.toFixed(1) + '%');
assert(ukur.buruk.lama.ekstraPersen > 50 && ukur.buruk.baru.ekstraPersen < 16, 'buruk: tebakan ' + ukur.buruk.lama.ekstraPersen.toFixed(1) + '% -> ' + ukur.buruk.baru.ekstraPersen.toFixed(1) + '%');
for (const n of ['lumayan', 'buruk']) {
  assert(ukur[n].baru.loncatP99 < ukur[n].lama.loncatP99 * 0.5, n + ': loncatan p99 turun separuh+ ' + ukur[n].lama.loncatP99.toFixed(2) + ' -> ' + ukur[n].baru.loncatP99.toFixed(2));
  assert(ukur[n].baru.loncatMaks < 8, n + ': tidak ada loncatan besar ' + ukur[n].baru.loncatMaks.toFixed(1));
}
// harga: tunda tampil kapal lawan naik, tapi tetap di bawah setengah detik; buffer dibatasi atap 8 tick
assert(ukur.lumayan.baru.tunda < 300 && ukur.buruk.baru.tunda < 450, 'tunda tampil terkendali: ' + ukur.lumayan.baru.tunda.toFixed(0) + ' / ' + ukur.buruk.baru.tunda.toFixed(0) + ' ms');
for (const n of Object.keys(PROFIL)) {
  const b = ukur[n].baru;
  assert(b.bufMin >= 2 - 1e-9 && b.bufMaks <= 8 + 1e-9, n + ': buffer di antara 2 dan 8 tick');
  assert(b.rtMundur === 0, n + ': waktu tampil tidak pernah mundur');
  assert(b.lompatBuf <= 3 / 60 + 1e-9, n + ': buffer berubah pelan (maks 3 tick/dtk), bukan melompat: ' + b.lompatBuf);
  assert(typeof b.ringkas.ekstrapolasiPersen === 'number' && Math.abs(b.ringkas.ekstrapolasiPersen - b.ekstraPersen) < 1.5, n + ': ringkas() melaporkan persen tebakan');
}
console.log('jitter OK tebakan% bagus/lumayan/buruk ' + ['bagus', 'lumayan', 'buruk'].map((n) => ukur[n].baru.ekstraPersen.toFixed(1) + '(was ' + ukur[n].lama.ekstraPersen.toFixed(0) + ')').join(' / '));
