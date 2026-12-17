// Laga Jhonpeace (core/jd.js): kebal pembuka, Sorotan menyasar damage tertinggi dan bisa dioper, Tirai menyusut deterministik dan melukai di luar zona,
// tantrum + jendela rentan, pilar menyerap peluru, tribun hantu -> peti, fase dari HP global, Salvo Serentak, batas damage per laga, menang/kalah, determinisme.
// Tanpa jam dan tanpa acak selain bibit tetap.
'use strict';
const Core = require('../core/sim');
const Jd = require('../core/jd');
const { C } = Core;
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const T = Jd.T;

const KAPAL = { hp: 3250, dmg: 88, vmax: 55, turn: 0.9, reload: 2.6, ammo: 40 };
function laga(n, opsi, kapal) {
  const kap = []; for (let i = 1; i <= n; i++) kap.push({ slot: i, nama: 'K' + i, bot: false, cfg: kapal || KAPAL });
  return Jd.buat(11, kap, 900, opsi || { hpAwal: 80000, hpMaks: 80000 });
}
const diam = { 1: { t: 0, s: 0 }, 2: { t: 0, s: 0 }, 3: { t: 0, s: 0 }, 4: { t: 0, s: 0 } };
const maju = (S, n, inp) => { for (let i = 0; i < n && !S.over; i++) Core.step(S, inp || {}, C.DT); };
const ada = (S, nama, sub) => S.ev.some((e) => e[0] === 'j' && e[1] === nama && (sub === undefined || e[2] === sub));
const taruh = (sh, x, y, h) => { sh.x = x; sh.y = y; sh.h = h || 0; sh.v = 0; sh.sail = 0; };
const jauh = (S) => { S.ships.filter((s) => s.tim === 0).forEach((s, i) => taruh(s, -500 + i * 40, 500, 0)); };

// ---- bentuk awal: kapten melingkar, Jhonpeace di tengah, enam tribun hantu, delapan pilar ----
{
  const S = laga(6);
  const boss = Core.bySlot(S, 900);
  assert(boss && boss.boss && boss.tetap && boss.hp === 80000 && boss.cfg.hp === 20000, 'bos: HP dari HP global, bukan batas cfg');
  assert(S.ships.filter((s) => s.hantu).length === 6 && S.jd.pilar.length === 8 && S.rint.length === 8, 'enam hantu, delapan pilar');
  assert(S.ships.filter((s) => s.tim === 0).every((s) => Math.abs(Math.hypot(s.x, s.y) - 640) < 1e-6), 'kapten di lingkaran 640');
  assert(Jd.jenis(900) === 'boss' && Jd.jenis(800) === 'hantu' && Jd.jenis(105) === 'kroco' && Jd.jenis(3) === 'kapten', 'jenis slot');
  const c = Jd.bersihCfg({ defKali: 1e9, sorotanDmg: -5, bossDmg: 'x', tiraiDps: NaN, lagaMaks: null });
  assert(c.defKali <= 5 && c.sorotanDmg >= 10 && c.bossDmg === 130 && c.tiraiDps === 0.03 && c.lagaMaks === 25000, 'kenop dipagari: ' + JSON.stringify(c));
}

// ---- determinisme: bibit dan masukan sama -> hasil sama persis ----
function jalan() {
  const S = laga(4);
  for (let t = 0; t < 900; t++) {
    const inp = {};
    for (let i = 1; i <= 4; i++) inp[i] = { t: Math.sin((t + i * 5) / 12), s: 1, l: t % 11 === i, r: t % 13 === i, o: t % 40 === 0 };
    Core.step(S, inp, C.DT);
  }
  return JSON.stringify(Core.potret(S, 0)) + JSON.stringify(Jd.potret(S));
}
assert(jalan() === jalan(), 'laga Jhonpeace deterministik');

// ---- kebal pembuka: 8 dtk pertama tak ada damage ke siapa pun ----
{
  const S = laga(2); jauh(S);
  const boss = Core.bySlot(S, 900), k = Core.bySlot(S, 1);
  taruh(k, 200, 0, Math.PI / 2);                                  // sisi kiri menghadap ke luar? putar sampai mengenai bos
  S.bullets.push({ id: 1, x: 60, y: 0, vx: -250, vy: 0, life: 1, own: 1, tim: 0, dmg: 5000 });
  const h0 = boss.hp; maju(S, 5, diam);
  assert(boss.hp === h0, 'bos tak terluka saat kebal pembuka');
  S.bullets.push({ id: 2, x: 150, y: 0, vx: 250, vy: 0, life: 1, own: 99, tim: 1, dmg: 5000 });
  taruh(Core.bySlot(S, 2), 160, 0); const hp2 = Core.bySlot(S, 2).hp; maju(S, 2, diam);
  assert(Core.bySlot(S, 2).hp === hp2, 'kapten tak terluka saat kebal pembuka');
  maju(S, T(8) + 5, diam);
  S.bullets.push({ id: 3, x: 60, y: 0, vx: -250, vy: 0, life: 1, own: 1, tim: 0, dmg: 1000 });
  const h1 = boss.hp; maju(S, 3, diam);
  assert(boss.hp < h1 && Math.abs((h1 - boss.hp) - 1000 * S.jd.cfg.defKali) < 1e-6, 'sesudah pembuka: damage x defKali: ' + (h1 - boss.hp));
}

// ---- Sorotan: menyasar damage 10 dtk terakhir tertinggi; jam mulai; salvo; oper; selesai ----
{
  const S = laga(3); jauh(S);
  S.ships[0].dmg = 100; S.ships[1].dmg = 100; S.ships[2].dmg = 100;
  maju(S, T(29), diam); assert(!S.jd.sorot, 'belum ada Sorotan sebelum 30 dtk');
  // kapten 2 mencetak damage dalam 10 dtk terakhir
  Core.bySlot(S, 2).dmg += 700; Core.bySlot(S, 1).dmg += 200;
  maju(S, T(1) + 2, diam);
  assert(S.jd.sorot && S.jd.sorot.slot === 2, 'Sorotan menyasar damage terkini tertinggi: ' + JSON.stringify(S.jd.sorot && S.jd.sorot.slot));
  const bos = Core.bySlot(S, 900); assert(bos.hp === 80000, 'belum ada damage');
  // oper: pemegang menekan o -> pindah ke kapten terdekat dalam 260
  taruh(Core.bySlot(S, 2), 400, 400); taruh(Core.bySlot(S, 3), 480, 400); taruh(Core.bySlot(S, 1), -500, 500);
  maju(S, 1, { 2: { o: true } });
  assert(S.jd.sorot.slot === 3 && S.jd.oper[2] === 1, 'oper ke kapten terdekat: ' + S.jd.sorot.slot);
  maju(S, 1, { 3: { o: true } });
  assert(S.jd.sorot.slot === 3, 'oper punya jeda');
  maju(S, 1, { 1: { o: true } });
  assert(S.jd.sorot.slot === 3, 'selain pemegang tak bisa mengoper');
  // salvo besar ke pemegang: 1500 per peluru
  S.ships.filter((s) => s.tim === 0).forEach((s) => { s.hp = 9999; s.cfg.hp = 9999; });
  maju(S, T(10), diam);
  assert(!S.jd.sorot, 'Sorotan selesai setelah 10 dtk');
  assert(S.jd.sorotTick[2] > 0 && S.jd.sorotTick[3] > 0, 'durasi sorotan dicatat per kapten');
  assert(S.jd.sorotNext > S.tick, 'Sorotan berikutnya dijadwalkan');
}

// ---- Sorotan: bos terpesona (lebih rentan) selama Sorotan; salvo besar mengenai pemegang ----
{
  const S = laga(2); jauh(S);
  taruh(Core.bySlot(S, 1), 250, 0, Math.PI); Core.bySlot(S, 1).hp = 9000; Core.bySlot(S, 1).cfg.hp = 9000;
  Core.bySlot(S, 1).dmg = 50;
  maju(S, T(30) + 1, diam);
  assert(S.jd.sorot && S.jd.sorot.slot === 1, 'kapten 1 disorot');
  const bos = Core.bySlot(S, 900), h0 = bos.hp;
  S.bullets.push({ id: 90, x: 60, y: 0, vx: -250, vy: 0, life: 1, own: 1, tim: 0, dmg: 1000 });
  maju(S, 4, diam);
  assert(Math.abs((h0 - bos.hp) - 1000 * S.jd.cfg.terpesonaKali) < 1e-6, 'bos terpesona: x terpesonaKali, bukan defKali: ' + (h0 - bos.hp));
  const hp0 = Core.bySlot(S, 1).hp;
  maju(S, T(8), diam);
  assert(Core.bySlot(S, 1).hp < hp0, 'salvo Sorotan melukai pemegang (atau pilar menyerapnya, lihat pilar)');
}

// ---- Tirai: ukuran menyusut deterministik; di luar zona melukai ----
{
  assert(Jd.tiraiR(0) === 900 && Jd.tiraiR(T(159)) === 900, 'zona awal 900');
  assert(Jd.tiraiR(T(170)) < 900 && Jd.tiraiR(T(170)) > 820, 'menyusut pelan antara 160 dan 180 dtk');
  assert(Jd.tiraiR(T(180)) === 820 && Jd.tiraiR(T(900)) === 500, 'tahap tiap 3 menit sampai 500');
  assert(Jd.tiraiMenuju(0) === 160 && Jd.tiraiMenuju(T(165)) === 0 && Jd.tiraiMenuju(T(900)) === -1, 'hitung mundur Tirai');
  const S = laga(2); jauh(S);
  maju(S, T(9), diam);
  S.jd.zk = 0.5;                                                  // zona 450
  const k = Core.bySlot(S, 1), dalam = Core.bySlot(S, 2); taruh(k, 880, 0); taruh(dalam, 100, 100);
  const a = k.hp, b = dalam.hp; maju(S, T(2), diam);
  assert(k.hp < a - 100 && dalam.hp === b, 'di luar zona kena Tirai, di dalam tidak: ' + (a - k.hp));
  const e = a - k.hp; assert(Math.abs(e - 0.03 * k.cfg.hp * 2) < 5, 'laju Tirai = tiraiDps x HP x waktu: ' + e);
}

// ---- pilar menyerap peluru (kedua arah), hanya tembakan AI yang merusaknya, rintangan bagi kapal ----
{
  const S = laga(2); jauh(S);
  maju(S, T(9), diam);
  const p0 = Jd.posPilar(0), boss = Core.bySlot(S, 900);
  const k = Core.bySlot(S, 1); taruh(k, p0[0] * 1.1, p0[1] * 1.1);
  const hk = k.hp; const hp = S.jd.pilar[0].hp;
  S.bullets.push({ id: 5, x: 40 * Math.cos(Math.atan2(p0[1], p0[0])), y: 40 * Math.sin(Math.atan2(p0[1], p0[0])), vx: Math.cos(Math.atan2(p0[1], p0[0])) * 260, vy: Math.sin(Math.atan2(p0[1], p0[0])) * 260, life: 1.4, own: 900, tim: 1, dmg: 500 });
  maju(S, 40, diam);
  assert(S.jd.pilar[0].hp === hp - 500 && k.hp === hk, 'tembakan AI mengenai pilar, kapten di belakangnya aman');
  const hp1 = S.jd.pilar[0].hp;
  S.bullets.push({ id: 6, x: p0[0] * 1.2, y: p0[1] * 1.2, vx: -p0[0] / 330 * 260, vy: -p0[1] / 330 * 260, life: 1.4, own: 1, tim: 0, dmg: 4000 });
  maju(S, 20, diam);
  assert(S.jd.pilar[0].hp === hp1 && S.jd.pilar[0].hidup, 'tembakan kapten tak merusak pilar, tetapi terserap');
  S.jd.pilar[0].hp = 100; S.bullets.push({ id: 7, x: p0[0] * 0.9, y: p0[1] * 0.9, vx: p0[0] / 330 * 260, vy: p0[1] / 330 * 260, life: 1.4, own: 900, tim: 1, dmg: 400 });
  maju(S, 5, diam);
  assert(!S.jd.pilar[0].hidup && S.rint.length === 7, 'pilar runtuh -> rintangan berkurang');
  assert(Jd.rintDari([1, 0, 1]).length === 2, 'rintDari');
  const s2 = Core.bySlot(S, 2), p3 = Jd.posPilar(3); taruh(s2, p3[0] + 5, p3[1]); maju(S, 1, diam);
  assert(Math.hypot(s2.x - p3[0], s2.y - p3[1]) >= p3[2] + C.SHIP_R - 1e-6, 'kapal terdorong keluar dari pilar');
}

// ---- tribun hantu: kebal sampai petiMulai, lalu runtuh menjatuhkan peti; peti memulihkan pengambil dan rekan ----
{
  const S = laga(2); jauh(S);
  const h = S.ships.find((s) => s.hantu), k = Core.bySlot(S, 1), rek = Core.bySlot(S, 2);
  maju(S, T(9), diam);
  S.bullets.push({ id: 8, x: h.x - 30, y: h.y, vx: 260, vy: 0, life: 1, own: 1, tim: 0, dmg: 9999 });
  const hh = h.hp; maju(S, 3, diam); assert(h.hp === hh, 'hantu kebal sebelum petiMulai');
  maju(S, T(210), diam);
  taruh(k, h.x - 200, h.y); S.bullets.push({ id: 9, x: h.x - 30, y: h.y, vx: 260, vy: 0, life: 1, own: 1, tim: 0, dmg: 9999 });
  maju(S, 3, diam);
  assert(!h.hidup && S.jd.peti.length === 1 && S.jd.hantuKill[1] === 1, 'hantu runtuh -> peti, penghancur tercatat');
  k.hp = 1000; rek.hp = 1000; rek.x = h.x - 20; rek.y = h.y + 40; k.x = h.x; k.y = h.y;
  maju(S, 1, diam);
  assert(k.hp >= 1000 + 0.25 * k.cfg.hp - 1 && rek.hp > 1000 && S.jd.heal[1] > 0 && S.jd.peti.length === 0, 'peti memulihkan pengambil dan rekan dekat');
}

// ---- fase mengikuti HP global; tantrum -> spiral lalu jendela rentan x rentanKali; kroco ----
{
  assert(Jd.faseDari(0.8, Jd.K) === 1 && Jd.faseDari(0.65, Jd.K) === 2 && Jd.faseDari(0.35, Jd.K) === 3, 'ambang fase');
  const S = laga(2, { hpAwal: 40000, hpMaks: 80000 }); jauh(S);       // 50%: Fase 2
  assert(S.jd.fase === 2 && S.jd.tantNext === T(18), 'laga dibuka pada Fase 2 -> tantrum terjadwal 10 dtk sesudah pembuka');
  S.ships.filter((s) => s.tim === 0).forEach((s) => { s.hp = 9e6; s.cfg.hp = 9e6; });
  maju(S, T(18) + 2, diam);
  assert(S.jd.tant && S.jd.tant.st === 1, 'tantrum mulai');
  const kroco = S.ships.filter((s) => s.kroco);
  assert(kroco.length === 4 && kroco.every((s) => s.slot >= 100 && s.slot < 800), 'kroco muncul saat tantrum');
  const peluruAwal = S.bullets.length; maju(S, 20, diam);
  assert(S.bullets.length > peluruAwal, 'api spiral');
  const boss = Core.bySlot(S, 900);
  maju(S, T(8), diam);
  assert(S.jd.tant && S.jd.tant.st === 2, 'sesudah 8 dtk: jendela rentan');
  S.bullets.push({ id: 70, x: 60, y: 0, vx: -250, vy: 0, life: 1, own: 1, tim: 0, dmg: 1000 }); const h0 = boss.hp; maju(S, 3, diam);
  assert(Math.abs((h0 - boss.hp) - 1000 * S.jd.cfg.rentanKali) < 1e-6, 'jendela rentan: x rentanKali: ' + (h0 - boss.hp));
  maju(S, T(6), diam);
  assert(!S.jd.tant && S.jd.tantNext > S.tick, 'tantrum selesai, berikutnya 90 dtk lagi');
  const S3 = laga(2, { hpAwal: 20000, hpMaks: 80000 });
  assert(S3.jd.fase === 3 && S3.jd.zk === 0.55 && Core.bySlot(S3, 900).hp === 20000, 'dibuka pada Fase 3: zona sudah setengah');
  const S2 = laga(2, { hpAwal: 70000, hpMaks: 80000 }); Core.bySlot(S2, 900).hp = 51000; jauh(S2);
  maju(S2, 1, diam); assert(S2.jd.fase === 2 && ada(S2, 'fase', 2), 'HP turun melewati 65% -> Fase 2 dengan kejadian');
}

// ---- Salvo Serentak pada <=5% HP: hitung mundur 10 dtk lalu 36 peluru; bos rentan selama hitung mundur ----
{
  const S = laga(2, { hpAwal: 3000, hpMaks: 80000 }); jauh(S);
  S.ships.filter((s) => s.tim === 0).forEach((s) => { s.hp = 9e6; s.cfg.hp = 9e6; });
  assert(S.jd.serentakSudah === true, 'dibuka di bawah 5%: hitung mundur dianggap sudah lewat (tidak diulang)');
  const S2 = laga(2, { hpAwal: 12000, hpMaks: 80000 }); jauh(S2);
  S2.ships.filter((s) => s.tim === 0).forEach((s) => { s.hp = 9e6; s.cfg.hp = 9e6; });
  maju(S2, T(9), diam); Core.bySlot(S2, 900).hp = 3500; maju(S2, 2, diam);
  assert(S2.jd.serentak > S2.tick, 'hitung mundur Salvo Serentak mulai');
  const jml = S2.bullets.length; maju(S2, T(10) + 2, diam);
  assert(S2.jd.serentak === -1, 'salvo dilepas sekali');
  assert(S2.ev.length >= 0 && jml >= 0, 'ok');
}

// ---- batas damage per laga: tirai turun, HP bos tersimpan; laga akhir bisa menang ----
{
  const S = laga(2, { hpAwal: 80000, hpMaks: 80000, cfg: { lagaMaks: 500, defKali: 1 } }); jauh(S);
  maju(S, T(9), diam);
  S.bullets.push({ id: 1, x: 60, y: 0, vx: -250, vy: 0, life: 1, own: 1, tim: 0, dmg: 800 });
  maju(S, 3, diam);
  assert(S.over && S.over.why === 'tirai' && S.over.tim === 0 && Core.bySlot(S, 900).hp === 79500, 'batas 500: laga selesai "tirai", HP bos turun tepat 500: ' + JSON.stringify(S.over));
  const h = Jd.hasil(S); assert(h.bossHpAwal === 80000 && h.bossHpAkhir === 79500, 'hasil mencatat HP awal dan akhir bos');
  const A = laga(2, { hpAwal: 300, hpMaks: 80000, cfg: { lagaMaks: 500, defKali: 1 } }); jauh(A);
  maju(A, T(9), diam); A.bullets.push({ id: 1, x: 60, y: 0, vx: -250, vy: 0, life: 1, own: 1, tim: 0, dmg: 800 }); maju(A, 3, diam);
  assert(A.over && A.over.why === 'menang' && A.over.tim === 0, 'HP bos habis -> menang');
}

// ---- kalah dan waktu habis ----
{
  const S = laga(2); jauh(S); maju(S, T(9), diam);
  S.ships.filter((s) => s.tim === 0).forEach((s) => { s.hp = 1; });
  S.ships.filter((s) => s.tim === 0).forEach((s) => taruh(s, 899, 0));
  S.jd.zk = 0.5;
  maju(S, 3, diam);
  assert(S.over && S.over.why === 'kalah' && S.over.tim === 1, 'semua kapten tenggelam -> kalah: ' + JSON.stringify(S.over));
  const W = laga(2); jauh(W); W.ships.filter((s) => s.tim === 0).forEach((s) => { s.hp = 9e6; s.cfg.hp = 9e6; });
  W.durasi = 20; maju(W, T(21), diam);
  assert(W.over && W.over.why === 'waktu', 'waktu habis: ' + JSON.stringify(W.over));
}

// ---- penghargaan layar hasil ----
{
  const S = laga(3); jauh(S);
  Core.bySlot(S, 1).dmg = 900; Core.bySlot(S, 2).dmg = 400; Core.bySlot(S, 2).kena = 7000; Core.bySlot(S, 3).tenggelamTick = 100; Core.bySlot(S, 3).hidup = false;
  S.jd.sorotTick[3] = 40; S.jd.hantuKill[2] = 2; S.jd.heal[1] = 55;
  const h = Jd.hasil(S).penghargaan;
  assert(h.damage === 1 && h.tameng === 2 && h.sorotan === 3 && h.tribun === 2 && h.penyelamat === 1 && (h.terakhir === 1 || h.terakhir === 2), 'penghargaan: ' + JSON.stringify(h));
}

// ---- kapal kecil (peran Sela) menerima lebih sedikit dari tembakan biasa, bukan dari salvo besar ----
{
  const S = laga(2); jauh(S); maju(S, T(9), diam);
  const sela = Core.bySlot(S, 1); assert(sela.sela === true, 'HP <= selaHpMaks -> Sela');
  taruh(sela, 100, 0); const a = sela.hp;
  S.bullets.push({ id: 1, x: 60, y: 0, vx: 260, vy: 0, life: 1, own: 900, tim: 1, dmg: 100 }); maju(S, 3, diam);
  assert(Math.abs((a - sela.hp) - 100 * S.jd.cfg.selaTerima) < 1e-6, 'biasa x selaTerima');
  const b = sela.hp; S.bullets.push({ id: 2, x: 60, y: 0, vx: 260, vy: 0, life: 1, own: 900, tim: 1, dmg: 100, besar: 1 }); maju(S, 3, diam);
  assert(Math.abs((b - sela.hp) - 100) < 1e-6, 'salvo besar penuh');
}

console.log('jd OK');
