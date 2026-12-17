// Panggung Terakhir G2 (rasa duel) · jenis peluru Bola/Rantai/Anggur dan bar layar/awak Jhonpeace (core/sim.js, core/jd.js, core/klien.js, ruang.js).
// Yang dijaga:
//   1. Gerbang grandOn=0 (bawaan): jenis peluru diabaikan, laga PERSIS sama dengan sebelum G2 (keadaan akhir identik), potret tanpa bar.
//   2. grandOn=1: Rantai = 3 butir, Anggur = 7 butir sebaran lebar jarak dekat, damage lambung = damage mentah x pengali jenisnya.
//   3. Rantai memperlambat kapal AI, Anggur memperpanjang isi ulangnya; kapten tidak pernah terkena.
//   4. Bar layar dan awak Jhonpeace terisi damage mentah, penuh = efek N dtk, lalu diam sampai jeda lewat; HP bersama dan batas damage laga tak berubah.
//   5. Masukan jenis dibersihkan; klien mengirim dan membaca jenis; infoJd memberi tahu klien apakah G2 menyala.
// Tanpa jam dan tanpa acak selain bibit tetap.
'use strict';
const Core = require('../core/sim');
const Jd = require('../core/jd');
const KL = require('../core/klien');
const { Ruang } = require('../ruang');
const { C } = Core;
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const T = Jd.T;

const KAPAL = { hp: 3250, dmg: 88, vmax: 55, turn: 0.9, reload: 2.6, ammo: 40 };
function laga(n, cfg, seed) {
  const kap = []; for (let i = 1; i <= n; i++) kap.push({ slot: i, nama: 'K' + i, bot: false, cfg: KAPAL });
  return Jd.buat(seed || 11, kap, 900, { hpAwal: 80000, hpMaks: 80000, cfg: Object.assign({ bukaDetik: 0 }, cfg || {}) });
}
const maju = (S, n, inp) => { for (let i = 0; i < n && !S.over; i++) Core.step(S, inp || {}, C.DT); };
const taruh = (sh, x, y, h) => { sh.x = x; sh.y = y; sh.h = h || 0; sh.v = 0; sh.sail = 0; };
const jauhkan = (S) => S.ships.filter((s) => s.tim === 0).forEach((s, i) => taruh(s, -500 + i * 40, 500, 0));
const boss = (S) => Core.bySlot(S, 900);
const kroco = (S, slot, x, y) => {
  const sh = { slot, tim: 1, nama: 'Kroco', bot: true, cfg: Core.cfgBersih({ hp: 700, dmg: 45, vmax: 50, turn: 1.2, reload: 2.5, ammo: 999 }), x, y, h: 0, v: 0, sail: 0, hp: 700, rl0: 0, rl1: 0, ammo: 999,
    hidup: true, dmg: 0, kena: 0, tenggelamkan: 0, tenggelamTick: -1, ack: 0, kroco: true, matiAt: -1 };
  S.ships.push(sh); return sh;
};
// peluru kapten (tim 0) yang tepat mengenai sasaran pada tick berikutnya
let idB = 90000;
const sisip = (S, sasaran, jn, dmg0) => {
  const k = (S.pelK && S.pelK[jn]) || 1;
  S.bullets.push({ id: idB++, x: sasaran.x - 8, y: sasaran.y, vx: 250, vy: 0, life: 1, own: 1, tim: 0, dmg: dmg0 * k, dmg0: dmg0, jn: jn });
};
const nilaiDmg = (S) => Math.round((S.jd.hpAwal - boss(S).hp) * 1000) / 1000;

// ---- 1. gerbang mati: jenis peluru diabaikan, hasil identik ----
{
  const jalan = (a) => {
    const S = laga(3, {}, 5); jauhkan(S);
    const k = Core.bySlot(S, 1); taruh(k, -150, 0, Math.PI / 2);
    for (let i = 0; i < 400; i++) Core.step(S, { 1: { t: 0, s: 0, l: true, r: true, a: a } }, C.DT);
    return JSON.stringify({ sh: Core.potret(S, 0), jd: Jd.potret(S), hp: boss(S).hp, rng: S.rng() });
  };
  const nol = jalan(0);
  assert(nol === jalan(1) && nol === jalan(2) && nol === jalan(9), 'grandOn=0: jenis peluru diabaikan, keadaan akhir identik');
  const S = laga(2, {}); jauhkan(S); taruh(Core.bySlot(S, 1), -150, 0, Math.PI / 2);
  Core.step(S, { 1: { t: 0, s: 0, l: true, a: 2 } }, C.DT);
  const e = S.ev.find((x) => x[0] === 'f' && x[1] === 1);
  assert(e && e.length === 3 && S.bullets.length === 3 && S.bullets.every((b) => !b.jn), 'grandOn=0: tiga Bola biasa, kejadian tembak 3 elemen');
  assert(Jd.potret(S).pb === undefined && !('pb' in JSON.parse(JSON.stringify(Jd.potret(S)))), 'grandOn=0: potret tanpa pb');
  assert(Core.potret(S, 0).b.every((b) => b.length === 7), 'grandOn=0: peluru 7 elemen seperti sebelum G2');
}

// ---- 2. bentuk salvo ----
{
  const S = laga(2, { grandOn: 1 }); jauhkan(S); taruh(Core.bySlot(S, 1), -150, 0, Math.PI / 2);
  Core.step(S, { 1: { t: 0, s: 0, l: true, a: 1 } }, C.DT);
  assert(S.bullets.length === 3 && S.bullets.every((b) => b.jn === 1 && Math.abs(b.life - (Core.PEL[1].life - C.DT)) < 1e-9 && b.dmg0 === 88), 'Rantai: 3 butir bertanda jenis 1');
  assert(Math.abs(S.bullets[0].dmg - 88 * 0.35) < 1e-9, 'Rantai: damage lambung 0,35 x damage mentah');
  const e = S.ev.find((x) => x[0] === 'f' && x[1] === 1);
  assert(e && e[3] === 1, 'kejadian tembak membawa jenis');
  const bp = Core.potret(S, 0).b[0];
  assert(bp.length === 9 && bp[7] === 0 && bp[8] === 1, 'potret peluru: indeks 7 = besar, 8 = jenis');
  const S2 = laga(2, { grandOn: 1 }); jauhkan(S2); taruh(Core.bySlot(S2, 1), -150, 0, Math.PI / 2);
  Core.step(S2, { 1: { t: 0, s: 0, r: false, l: true, a: 2 } }, C.DT);
  assert(S2.bullets.length === 7 && S2.bullets.every((b) => b.jn === 2 && Math.abs(b.life - (0.9 - C.DT)) < 1e-9), 'Anggur: 7 butir, umur 0,9 dtk');
  const jang = Core.PEL[2].v * Core.PEL[2].life, jangB = C.BALL_V * C.BALL_LIFE;
  assert(jang < jangB * 0.7 && jang > 200, 'Anggur: jarak dekat (' + jang + ' vs Bola ' + jangB + ')');
  assert(Math.abs(S2.bullets[0].dmg - 88 * 0.3) < 1e-9, 'Anggur: damage lambung 0,3 x damage mentah per butir');
  // gerbang menyala tetapi jenis tidak diminta: tetap Bola
  const S3 = laga(2, { grandOn: 1 }); jauhkan(S3); taruh(Core.bySlot(S3, 1), -150, 0, Math.PI / 2);
  Core.step(S3, { 1: { t: 0, s: 0, l: true } }, C.DT);
  assert(S3.bullets.length === 3 && S3.bullets.every((b) => !b.jn), 'tanpa jenis diminta: Bola');
  // tembakan Jhonpeace dan kroco tidak pernah berjenis
  const S4 = laga(1, { grandOn: 1 }); taruh(Core.bySlot(S4, 1), -200, 0, Math.PI / 2);
  let adaAI = 0, berjenis = 0;
  for (let i = 0; i < 600; i++) { Core.step(S4, {}, C.DT); for (const b of S4.bullets) if (b.tim === 1) { adaAI++; if (b.jn) berjenis++; } }
  assert(adaAI > 0 && berjenis === 0, 'peluru AI (' + adaAI + ' tercatat) tak pernah berjenis');
}

// ---- 3. perlambat dan kacau (kapal AI) ----
{
  const jalan = (lambat, n) => {
    const sh = { cfg: Core.cfgBersih({ vmax: 50, turn: 1 }), x: 0, y: 0, h: 0, v: 0, sail: 1, hp: 1, rl0: 0, rl1: 0, lambat: lambat };
    for (let i = 0; i < n; i++) Core.stepShip(sh, { t: 0, s: 1 }, C.DT);
    return sh;
  };
  const biasa = jalan(0, 100), lambat = jalan(30, 100);
  assert(Math.abs(biasa.v - 50) < 1e-6 && Math.abs(lambat.v - 50 * Core.EFEK.LAMBAT_K) < 1e-6, 'lambat: laju maksimum x ' + Core.EFEK.LAMBAT_K + ' (' + lambat.v + ')');
  const pulih = jalan(2, 100);
  assert(pulih.lambat === 0 && Math.abs(pulih.v - 50) < 1e-6, 'lambat habis setelah durasinya, laju pulih');
  // kacau juga berkurang tiap langkah dan berakhir tepat pada waktunya (bukan menempel selamanya)
  const kc = (detik, n) => { const sh = { cfg: Core.cfgBersih({ vmax: 50, turn: 1 }), x: 0, y: 0, h: 0, v: 0, sail: 1, hp: 1, rl0: 0, rl1: 0, kacau: detik }; for (let i = 0; i < n; i++) Core.stepShip(sh, { t: 0, s: 1 }, C.DT); return sh; };
  const separuh = kc(2, 20), habis = kc(2, 100);
  assert(Math.abs(separuh.kacau - (2 - 20 * C.DT)) < 1e-9 && separuh.kacau > 0, 'kacau berkurang tiap langkah: ' + separuh.kacau);
  assert(habis.kacau === 0, 'kacau berakhir sesudah durasinya: ' + habis.kacau);
  // kapal yang tak punya lambat (kapten, prediksi klien) tidak terpengaruh
  const k = { cfg: Core.cfgBersih({ vmax: 50, turn: 1 }), x: 0, y: 0, h: 0, v: 0, sail: 1, hp: 1, rl0: 0, rl1: 0 };
  for (let i = 0; i < 100; i++) Core.stepShip(k, { t: 0, s: 1 }, C.DT);
  assert(Math.abs(k.v - 50) < 1e-6 && k.lambat === undefined, 'kapal tanpa lambat: tidak berubah dan tidak diberi bidang baru');

  const S = laga(2, { grandOn: 1 }); jauhkan(S);
  const kr = kroco(S, 100, 200, 200);
  sisip(S, kr, 1, 88); Core.step(S, {}, C.DT);
  assert(Math.abs(kr.lambat - 3) < 1e-9 && !(kr.kacau > 0), 'Rantai mengenai kroco: lambat 3 dtk');
  const kr2 = kroco(S, 101, -200, 200);
  sisip(S, kr2, 2, 88); Core.step(S, {}, C.DT);
  assert(Math.abs(kr2.kacau - 3) < 1e-9 && !(kr2.lambat > 0), 'Anggur mengenai kroco: kacau 3 dtk');
  const hpSebelum = kr2.hp; sisip(S, kr2, 2, 88); Core.step(S, {}, C.DT);
  assert(Math.abs((hpSebelum - kr2.hp) - 88 * 0.3 * 1.8) < 1e-6, 'Anggur ke kroco: damage x ' + 1.8 + ' (anggurKroco)');
  // kacau memperpanjang isi ulang tembakan berikutnya
  const K = Core.bySlot(S, 1); taruh(K, -150, 0, Math.PI / 2); K.kacau = 5; K.rl0 = 0;
  Core.step(S, { 1: { t: 0, s: 0, l: true } }, C.DT);
  assert(Math.abs(K.rl0 - KAPAL.reload * Core.EFEK.KACAU_K) < 1e-9, 'kacau: isi ulang x ' + Core.EFEK.KACAU_K + ' (' + K.rl0 + ')');
  // peluru kapten tidak menularkan efek ke kapten lain (tim sama tidak kena) dan peluru AI tidak mengisi bar
  const S2 = laga(2, { grandOn: 1 }); jauhkan(S2);
  const k2 = Core.bySlot(S2, 2); taruh(k2, 100, 100, 0);
  S2.bullets.push({ id: idB++, x: 92, y: 100, vx: 250, vy: 0, life: 1, own: 900, tim: 1, dmg: 130, jn: 1, dmg0: 130 });
  Core.step(S2, {}, C.DT);
  assert(!(k2.lambat > 0) && S2.jd.ly === 0, 'peluru AI (tim 1) tidak memperlambat kapten dan tidak mengisi bar');
}

// ---- 4. bar layar dan awak Jhonpeace ----
{
  const S = laga(2, { grandOn: 1, layarMaks: 1000, layarDetik: 8, layarJeda: 45, awakMaks: 700, awakDetik: 8, awakJeda: 45, awakIsi: 0.5 });
  jauhkan(S); const b = boss(S), J = S.jd;
  let lp = 0, pertama = -1;
  for (let i = 1; i <= 11; i++) { sisip(S, b, 1, 88); Core.step(S, {}, C.DT); if (S.ev.some((e) => e[0] === 'j' && e[1] === 'lp')) { lp++; pertama = i; } }
  assert(lp === 0 && J.ly === 11 * 88 && !(b.lambat > 0), 'sebelum penuh: bar terisi (' + J.ly + '), belum ada efek');
  assert(Jd.potret(S).pb[0] === Math.round(11 * 88 / 1000 * 100), 'potret: persen bar layar');
  sisip(S, b, 1, 88); Core.step(S, {}, C.DT);
  const ev = S.ev.find((e) => e[0] === 'j' && e[1] === 'lp');
  assert(ev && ev[2] === 8, 'penuh: kejadian layar patah 8 dtk');
  assert(Math.abs(b.lambat - 8) < 1e-9 && J.ly === 0 && Jd.potret(S).pb[2] === 8, 'penuh: Jhonpeace melambat 8 dtk, bar kembali nol');
  assert(Jd.potret(S).pb[4] > 40 && Jd.potret(S).pb[4] <= 53, 'jeda sampai boleh terisi lagi dilaporkan');
  const hpDulu = nilaiDmg(S);
  for (let i = 0; i < 20; i++) { sisip(S, b, 1, 88); Core.step(S, {}, C.DT); }
  assert(J.ly === 0, 'selama efek dan jeda, bar tidak terisi');
  assert(nilaiDmg(S) > hpDulu, 'Rantai tetap mengurangi HP Jhonpeace (kecil)');
  maju(S, T(8) + 5, {});
  assert(b.lambat === 0, 'efek berakhir setelah 8 dtk');
  maju(S, T(53), {});
  sisip(S, b, 1, 88); Core.step(S, {}, C.DT);
  assert(J.ly === 88, 'sesudah jeda bar terisi lagi');
  // awak
  let ak = 0; for (let i = 1; i <= 15; i++) { sisip(S, b, 2, 88); Core.step(S, {}, C.DT); if (S.ev.some((e) => e[0] === 'j' && e[1] === 'ak')) ak++; }
  assert(ak === 0 && J.aw === 15 * 44, 'awak terisi damage mentah x awakIsi (' + J.aw + ')');
  sisip(S, b, 2, 88); Core.step(S, {}, C.DT);
  const ea = S.ev.find((e) => e[0] === 'j' && e[1] === 'ak');
  assert(ea && ea[2] === 8 && Math.abs(b.kacau - 8) < 1e-9 && J.aw === 0, 'awak penuh: kacau 8 dtk');
  // isi ulang Jhonpeace x1,8 saat kacau: kapten di depan, Jhonpeace menembak
  const S5 = laga(1, { grandOn: 1, bossReload: 2 }); const b5 = boss(S5), K5 = Core.bySlot(S5, 1);
  taruh(K5, -200, 0, Math.PI / 2); b5.kacau = 30; let nilaiRl = 0;
  for (let i = 0; i < 400 && !nilaiRl; i++) { Core.step(S5, {}, C.DT); if (S5.ev.some((e) => e[0] === 'f' && e[1] === 900 && e[2] < 2)) nilaiRl = Math.max(b5.rl0, b5.rl1); }
  assert(nilaiRl > 3 && Math.abs(nilaiRl - 3.6) < 0.2, 'Jhonpeace kacau: isi ulang ±3,6 dtk (bukan 2) -> ' + nilaiRl);
}

// ---- 4b. batas damage laga dan HP bersama tidak tergeser oleh bar ----
{
  const S = laga(2, { grandOn: 1, lagaMaks: 500, layarMaks: 200 }); jauhkan(S);
  const b = boss(S);
  for (let i = 0; i < 300 && !S.over; i++) { sisip(S, b, i % 2 ? 1 : 2, 88); Core.step(S, {}, C.DT); }
  assert(nilaiDmg(S) <= 500 + 1e-6 && S.over && S.over.why === 'tirai', 'damage laga tetap dibatasi lagaMaks (' + nilaiDmg(S) + ')');
  assert(b.hp === S.jd.hpAwal - nilaiDmg(S) && b.hp > 0 && b.hidup, 'HP bersama hanya turun lewat damage terbatas; bar tidak membunuh Jhonpeace');
}

// ---- 5. masukan, klien, ruang ----
{
  assert(Core.bersih({ a: 9 }).a === 0 && Core.bersih({ a: -1 }).a === 0 && Core.bersih({ a: NaN }).a === 0 && Core.bersih({ a: 1.5 }).a === 0 && Core.bersih({}).a === 0 && Core.bersih(null).a === 0, 'a di luar 0,1,2 dibersihkan ke Bola');
  assert(Core.bersih({ a: 1 }).a === 1 && Core.bersih({ a: '2' }).a === 2, 'a sah dipertahankan');
  const db = { async simpanHp() { return {}; }, async selesai() { return {}; } };
  const buatRuang = (grand) => {
    const peserta = [{ slot: 1, pid: 'p1', nama: 'Satu', tim: 0, bot: false, peran: '', cfg: { hp: 9000, vmax: 55, dmg: 88, ammo: 40 } }];
    return new Ruang({ id: 31, mode: 'jd', seed: 99, mulaiMs: 0, durasi: 900, jd: { hpAwal: 80000, hpMaks: 80000, cfg: grand ? { grandOn: 1 } : {} }, peserta }, { db });
  };
  for (const grand of [0, 1]) {
    const r = buatRuang(grand); let kl = null, hi = null, t = 0;
    r.sambung(1, { send(s) { const m = JSON.parse(s); if (m.t === 'hi') { hi = m; kl = new KL.Klien({ you: m.you, ships: m.ships, cfg: m.cfg, jd: m.jd }); } else if (kl) kl.terima(m, t); }, close() {} }, 0);
    assert(hi.jd.grand === grand, 'infoJd.grand = ' + grand);
    for (let n = 0; n < 2; n++) { t = n * 50; r.tick(t); }                    // snapshot pertama supaya klien punya kapal sendiri
    const kirim = kl.masukan({ t: 0, s: 1, l: true, a: 2 });
    assert(kirim.i[0].a === 2, 'klien mengirim jenis peluru');
    assert(kl.masukan({ t: 0, s: 1, l: false, a: 0 }).i[1].a === undefined, 'Bola tidak mengirim a');
    r.masuk(1, kirim, 0);
    let ada = false;
    for (let n = 2; n < 14; n++) { t = n * 50; r.tick(t); const v = kl.lihat(t); if (v && v.bullets.some((p) => p.jn === 2)) ada = true; if (n === 3) r.masuk(1, { t: 'in', i: [{ q: 3, t: 0, s: 1 }] }, t); }
    assert(ada === !!grand, 'klien membaca jenis peluru dari snapshot hanya bila G2 menyala (grand=' + grand + ')');
    if (grand) { const J = JSON.parse(JSON.stringify(kl.jdSnap)); assert(Array.isArray(J.pb) && J.pb.length === 6, 'snapshot membawa bar bagian (pb)'); }
    else assert(!('pb' in kl.jdSnap), 'grandOn=0: snapshot tanpa pb');
  }
}

// ---- 6. determinisme dengan bot memakai jenis peluru ----
{
  const jalan = () => {
    const kap = []; for (let i = 1; i <= 8; i++) kap.push({ slot: i, nama: 'B' + i, bot: true, cfg: KAPAL });
    const S = Jd.buat(7, kap, 900, { hpAwal: 80000, hpMaks: 80000, cfg: { grandOn: 1 } });
    let jenis = 0;
    for (let n = 0; n < 20 * 120 && !S.over; n++) {
      const inp = {}; for (const sh of S.ships) if (sh.tim === 0 && sh.hidup) inp[sh.slot] = Jd.aiKapten(sh, S);
      Core.step(S, inp, C.DT);
      for (const q of S.bullets) if (q.jn) jenis++;
    }
    return JSON.stringify({ p: Core.potret(S, 0), j: Jd.potret(S), hp: boss(S).hp, jenis: jenis });
  };
  const a = jalan(), b = jalan();
  assert(a === b, 'bibit sama + masukan sama -> hasil identik (grandOn=1, bot memakai jenis)');
  assert(JSON.parse(a).jenis > 100, 'bot memakai Rantai/Anggur selama 120 dtk (' + JSON.parse(a).jenis + ' peluru berjenis tercatat)');
}

console.log('jd-grand OK');
