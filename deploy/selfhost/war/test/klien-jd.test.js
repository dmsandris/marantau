// Klien Bab 4: prediksi memakai pilar rantai sebagai rintangan (kode yang sama dengan server), jenis kapal AI dari meta, bagian jd di pandangan.
// Jaringan tiruan tanpa jitter (jam virtual); kapten uji mengejar pilar 0 lalu menekannya terus.
'use strict';
const { Ruang } = require('../ruang');
const Core = require('../core/sim');
const Jd = require('../core/jd');
const KL = require('../core/klien');
const { C } = Core;
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };

const db = { async simpanHp() { return {}; }, async selesai() { return {}; } };
const peserta = [{ slot: 1, pid: 'p1', nama: 'Layar Satu', tim: 0, bot: false, peran: '', cfg: { hp: 9000, vmax: 55 } }];
for (let i = 2; i <= 6; i++) peserta.push({ slot: i, pid: null, nama: 'Bot ' + i, tim: 0, bot: true, peran: 'sela', cfg: {} });
const r = new Ruang({ id: 21, mode: 'jd', seed: 777, mulaiMs: 0, durasi: 900, jd: { hpAwal: 80000, hpMaks: 80000, cfg: {} }, peserta }, { db });
let kl = null, T = 0;
r.sambung(1, { send(s) { const m = JSON.parse(s); if (m.t === 'hi') kl = new KL.Klien({ you: m.you, ships: m.ships, cfg: m.cfg, jd: m.jd }); else if (kl) kl.terima(m, T); }, close() {} }, 0);

const [px, py] = Jd.posPilar(0), sentuh = Jd.PIL.R + C.SHIP_R;
let minJarak = 1e9, kontak = 0, pernah = false;
for (let n = 0; n < 20 * 25; n++) {                       // 25 dtk
  T = n * 50;
  r.tick(T);
  const v = kl.lihat(T);
  let inp = { t: 0, s: 1, l: false, r: false };
  if (v && v.me) {
    const diff = Core.wrap(Math.atan2(py - v.me.y, px - v.me.x) - v.me.h);
    inp = { t: Core.clamp(diff * 2, -1, 1), s: 1, l: false, r: false };
    if (r.S.jd.pilar[0].hidup && v.me.hidup) {
      const sh = Core.bySlot(r.S, 1), d = Math.hypot(sh.x - px, sh.y - py);   // posisi RESMI kapal terhadap pilar
      if (d < minJarak) minJarak = d;
      if (d < sentuh + 6) kontak += 1;
    }
  }
  const m = kl.masukan(inp);
  if (m) r.masuk(1, JSON.parse(JSON.stringify(m)), T);
  if (v) pernah = true;
}
assert(pernah && kl.rint && kl.rint.length === 8, 'klien memegang 8 rintangan pilar dari hi.jd: ' + (kl.rint && kl.rint.length));
assert(kontak > 20, 'kapal benar-benar menekan pilar (uji berarti): kontak=' + kontak + ' minJarak=' + minJarak);
assert(minJarak >= sentuh - 0.01, 'kapal tidak menembus pilar (server): ' + minJarak + ' >= ' + sentuh);
const rg = kl.ringkas();
assert(rg.snapshot > 200 && rg.p99 <= 3 && rg.lompat === 0, 'prediksi dengan pilar cocok server (tanpa lompatan, p99 kecil): ' + JSON.stringify(rg));

const v = kl.lihat(T);
const bos = v.ships.find((s) => s.slot === 900), hantu = v.ships.filter((s) => s.jenis === 'hantu');
assert(bos && bos.jenis === 'boss' && bos.tim === 1 && bos.r === Jd.BOS_R && bos.hpMaks === 80000, 'bos di pandangan: ' + JSON.stringify(bos));
assert(hantu.length === 6 && hantu.every((s) => s.tim === 1), 'enam hantu tribun di pandangan');
assert(v.jd && v.jd.ph.length === 8 && typeof v.jd.z === 'number' && v.me.slot === 1, 'pandangan memuat bagian jd');
assert(v.ships.filter((s) => s.tim === 0).length === 6 && v.ships.find((s) => s.slot === 2).peran === 'sela', 'kapten dan peran Sela');

// oper Sorotan: tombol 'o' ikut terkirim hanya bila ditekan (bentuk pesan laga lama tidak berubah)
const k2 = new KL.Klien({ you: 1, ships: [{ slot: 1, tim: 0 }], cfg: {} });
k2.own = { cfg: Core.cfgBersih({}), slot: 1, x: 0, y: 0, h: 0, v: 0, sail: 0, hp: 100, rl0: 0, rl1: 0, hidup: true, ammo: 5 };
let kirim = k2.masukan({ t: 0, s: 0 }).i[0];
assert(Object.keys(kirim).sort().join() === 'l,q,r,s,t', 'tanpa oper: bentuk masukan lama: ' + JSON.stringify(kirim));
const ia = k2.masukan({ t: 0, s: 0, o: true }).i; kirim = ia[ia.length - 1];
assert(kirim.o === 1, 'oper terkirim: ' + JSON.stringify(kirim));
console.log('klien-jd OK', JSON.stringify(rg));
