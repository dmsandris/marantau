// Panggung Terakhir G4 (armada Jhonpeace 20 kapal) · core/jd.js, core/klien.js, ruang.js.
// Yang dijaga:
//   0. Bawaan kenop (hasil kalibrasi tools/sim-jd.js, ARMADA=1) dan pembersihan nilai liar; pembagian slot (kroco 100-699, laksamana 700-709, hantu 800+).
//   1. Gerbang: armadaOn=0 (bawaan) atau grandOn=0: tanpa laksamana, tanpa pengawal awal, kenop armada diabaikan, keadaan akhir IDENTIK; tantrum tetap cara lama (kroco di cincin, batas krocoMaks).
//   2. Awal laga: 1 + 3 + 9 = 13 kapal AI (di luar tribun hantu), laksamana bernama dan berstat sesuai tabel, tak ada yang menempel kapten.
//   3. Naik bertahap: target pengawal naik 1 tiap armNaik dtk sampai armMaks (puncak 20 kapal), tak pernah melewati batas; jeda antar kapal masuk >= armIsi; jatah armCadangan habis = tak ada lagi yang masuk.
//   4. Gerbang masuk: tiga gerbang di tepi arena, mengikuti ukuran Tirai; tantrum menambah lewat gerbang dan tidak melewati armMaks.
//   5. Laksamana: berpatroli dekat kapal induk (leash), diam dan tidak menembak di masa pembukaan, menembak kapten yang dekat; Rantai memperlambat, Anggur mengacaukan.
//   6. Tenggelam: Peti Tribun jatuh, kredit ke kapten, kejadian 'lk', bangkai hilang sesudah 3 dtk; armada tidak menambah jalan menang dan tidak melewati batas damage laga.
//   7. Jaringan: meta hi memuat laksamana (jenis laks) dan pengawal; klien membuat meta untuk kapal AI yang muncul di tengah laga.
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
const TEBAL = { hp: 20000, dmg: 88, vmax: 55, turn: 0.9, reload: 2.6, ammo: 40 };
function laga(n, cfg, seed, kapal, hpAwal) {
  const kap = []; for (let i = 1; i <= n; i++) kap.push({ slot: i, nama: 'K' + i, bot: false, cfg: kapal || KAPAL });
  return Jd.buat(seed || 11, kap, 900, { hpAwal: hpAwal || 80000, hpMaks: 80000, cfg: Object.assign({ grandOn: 1, armadaOn: 1 }, cfg || {}) });
}
const diam = (n) => { const o = {}; for (let i = 1; i <= n; i++) o[i] = { t: 0, s: 0 }; return o; };
const maju = (S, n, inp) => { for (let i = 0; i < n && !S.over; i++) Core.step(S, inp || {}, C.DT); };
const taruh = (sh, x, y, h) => { sh.x = x; sh.y = y; sh.h = h || 0; sh.v = 0; sh.sail = 0; };
const musuh = (S) => S.ships.filter((s) => s.tim === 1 && s.hidup && !s.hantu);              // armada: Jhonpeace + laksamana + pengawal (tanpa tribun hantu)
const pengawal = (S) => S.ships.filter((s) => s.kroco && s.hidup);
const laks = (S) => S.ships.filter((s) => s.laks);
const boss = (S) => Core.bySlot(S, 900);
const peluruKapten = (S, tujuan, o) => S.bullets.push(Object.assign({ id: 900 + S.nextB++, x: tujuan.x - 30, y: tujuan.y, vx: 260, vy: 0, life: 1, own: 1, tim: 0, dmg: 50 }, o || {}));

// ---- 0. bawaan, pembersihan, pembagian slot ----
{
  const K = Jd.KAL;
  assert(K.armadaOn[0] === 0 && K.laksN[0] === 3 && K.laksHpKali[0] === 1 && K.laksDmgKali[0] === 1, 'bawaan: armada mati, tiga laksamana, pengali 1');
  assert(K.armAwal[0] === 9 && K.armMaks[0] === 16 && K.armNaik[0] === 25 && K.armIsi[0] === 3, 'bawaan: 9 pengawal awal, puncak 16, +1 tiap 25 dtk, jeda masuk 3 dtk');
  assert(K.armHp[0] === 500 && K.armDmg[0] === 15 && K.armCadangan[0] === 20, 'bawaan pengawal: nyawa 500, damage 15, jatah masuk 20');
  assert(1 + K.laksN[0] + K.armAwal[0] === 13 && 1 + K.laksN[0] + K.armMaks[0] === 20, 'awal 13 kapal (minimal 13) dan puncak 20 kapal (keputusan pemilik A)');
  const c = Jd.bersihCfg({ armadaOn: 7, laksN: 9, armAwal: -4, armMaks: 'x', armNaik: 0, armCadangan: 99999 });
  assert(c.armadaOn === 1 && c.laksN === 3 && c.armAwal === 0 && c.armMaks === 16 && c.armNaik === 5 && c.armCadangan === 500, 'kenop dijepit ke rentang, nilai sampah jatuh ke bawaan: ' + JSON.stringify(c));
  assert(Jd.jenis(100) === 'kroco' && Jd.jenis(699) === 'kroco' && Jd.jenis(700) === 'laks' && Jd.jenis(702) === 'laks' && Jd.jenis(799) === 'laks' && Jd.jenis(800) === 'hantu' && Jd.jenis(900) === 'boss' && Jd.jenis(3) === 'kapten', 'pembagian slot');
  assert(Jd.LAKS.length === 3 && Jd.LAKS.map((l) => l.nama).join() === 'Gagak Sorak,Madam Rante,Tuan Ruyung', 'tiga laksamana sesuai NASKAH');
  const L = Jd.LAKS;
  assert(L[0].hp < L[1].hp && L[1].hp < L[2].hp && L[0].vmax > L[1].vmax && L[1].vmax > L[2].vmax && L[0].reload < L[2].reload && L[2].dmg > L[0].dmg, 'watak: Gagak Sorak cepat dan ringan, Tuan Ruyung berat dan keras');
}

// ---- 1. gerbang: armadaOn=0 atau grandOn=0 = laga persis seperti sebelumnya ----
{
  const jalan = (cfg, n) => {
    const S = laga(3, cfg, 5, TEBAL, 40000);                                      // HP 50%: fase 2, jadi tantrum terjadi dan kroco muncul
    maju(S, n, diam(3));
    return JSON.stringify({ sh: Core.potret(S, 0), jd: Jd.potret(S), hp: S.jd.boss.hp, rng: S.rng(), n: S.ships.length, nama: S.ships.map((s) => s.nama).join() });
  };
  const dasar = jalan({ armadaOn: 0 }, T(40));
  assert(dasar === jalan({ armadaOn: 0, laksN: 1, armAwal: 20, armMaks: 24, armNaik: 5, armIsi: 1, armHp: 9000, armDmg: 400, armCadangan: 500 }, T(40)), 'armadaOn=0: kenop armada diabaikan, keadaan akhir identik');
  const tanpaGrand = jalan({ armadaOn: 1, grandOn: 0 }, T(40));
  assert(tanpaGrand === jalan({ armadaOn: 1, grandOn: 0, laksN: 1, armAwal: 20, armMaks: 24, armCadangan: 500 }, T(40)) && !/Gagak Sorak|Madam Rante|Tuan Ruyung/.test(tanpaGrand), 'grandOn=0 (armadaOn=1): armada tetap mati');
  const S = laga(3, { armadaOn: 0 }, 5, TEBAL);
  assert(!laks(S).length && !S.ships.some((s) => s.kroco) && S.jd.armada === false, 'armadaOn=0: tanpa laksamana dan tanpa pengawal awal');
  // tantrum cara lama: kroco di cincin 240-300 dari Jhonpeace, paling banyak krocoMaks, bernama Kroco, tanpa jatah armada
  const S2 = laga(3, { armadaOn: 0, bukaDetik: 0, krocoN: 4, krocoMaks: 3 }, 5, TEBAL, 40000);
  maju(S2, T(60), diam(3));
  const kr = S2.ships.filter((s) => s.kroco);
  assert(kr.length === 3 && kr.every((s) => s.nama === 'Kroco' && s.cfg.hp === 700 && s.slot >= 100 && s.slot < 700), 'tantrum lama: kroco muncul (tepat krocoMaks=3 walau krocoN=4) dengan stat lama: ' + kr.length);
  assert(S2.jd.armMasuk === 0, 'tantrum lama tidak memakai jatah armada');
}

// ---- 2. awal laga ----
{
  const S = laga(6, {}, 7, TEBAL);
  const m = musuh(S);
  assert(m.length === 13 && m.filter((s) => s.boss).length === 1 && m.filter((s) => s.laks).length === 3 && m.filter((s) => s.kroco).length === 9, 'awal laga 13 kapal: 1 + 3 + 9: ' + m.length);
  const L = laks(S);
  assert(L.map((s) => s.slot).join() === '700,701,702' && L.map((s) => s.nama).join() === 'Gagak Sorak,Madam Rante,Tuan Ruyung' && L.every((s) => s.tim === 1 && s.bot), 'laksamana: slot dan nama');
  assert(L[0].cfg.hp === 2500 && L[1].cfg.hp === 4200 && L[2].cfg.hp === 7000 && L[0].hp === 2500 && L[2].cfg.dmg === 100, 'stat laksamana dari tabel');
  assert(L.every((s) => Math.abs(Math.hypot(s.x, s.y) - 230) < 1e-6), 'laksamana mengapit kapal induk (radius 230)');
  const kap = S.ships.filter((s) => s.tim === 0);
  assert(musuh(S).every((a) => a.boss || kap.every((k) => Math.hypot(a.x - k.x, a.y - k.y) > 150)), 'tak ada kapal armada yang menempel kapten di awal');
  assert(pengawal(S).every((s) => s.cfg.hp === 500 && s.cfg.dmg === 15 && s.nama === 'Kroco') && new Set(S.ships.map((s) => s.slot)).size === S.ships.length, 'pengawal bernyawa 500, slot unik semua kapal');
  // kenop dipakai: laksN, laksHpKali, laksDmgKali, armAwal
  const S2 = laga(4, { laksN: 1, laksHpKali: 2, laksDmgKali: 0.5, armAwal: 4 }, 7, TEBAL);
  assert(laks(S2).length === 1 && laks(S2)[0].cfg.hp === 5000 && laks(S2)[0].cfg.dmg === 25 && musuh(S2).length === 1 + 1 + 4, 'laksN, pengali nyawa dan damage, armAwal berlaku');
  assert(laks(laga(4, { laksN: 0, armAwal: 0 }, 7, TEBAL)).length === 0 && musuh(laga(4, { laksN: 0, armAwal: 0 }, 7, TEBAL)).length === 1, 'laksN=0 dan armAwal=0: hanya Jhonpeace');
}

// ---- 3. naik bertahap, jeda masuk, jatah habis ----
{
  const S = laga(3, {}, 9, TEBAL), t0 = T(8);
  const cat = [];                                                                // jumlah pengawal tiap tick
  for (let i = 0; i < T(260); i++) { Core.step(S, diam(3), C.DT); cat.push(pengawal(S).length); }
  assert(cat[T(7)] === 9 && cat[t0 + T(24)] === 9, 'sebelum 25 dtk sesudah pembukaan: masih 9 pengawal');
  assert(cat[t0 + T(25) + T(3)] === 10 && cat[t0 + T(50) + T(3)] === 11, 'naik 1 tiap armNaik dtk (jeda masuk 3 dtk dari target)');
  assert(cat[t0 + T(175) + T(5)] === 16 && Math.max(...cat) === 16, 'puncak 16 pengawal, tidak pernah lebih: ' + Math.max(...cat));
  assert(musuh(S).length === 20, 'puncak armada 20 kapal (Jhonpeace + 3 laksamana + 16 pengawal): ' + musuh(S).length);
  assert(S.jd.armMasuk === 7 && cat[cat.length - 1] === 16, 'tujuh pengawal masuk lewat gerbang (9 -> 16) lalu berhenti walau waktu berlalu 80 dtk lagi');
  // jeda antar kapal masuk >= armIsi walau target naik cepat
  const S2 = laga(3, { armAwal: 0, armNaik: 5, armIsi: 3, bukaDetik: 0 }, 9, TEBAL), tick = [];
  let sebelum = 0; for (let i = 0; i < T(60); i++) { Core.step(S2, diam(3), C.DT); if (S2.jd.armMasuk > sebelum) { tick.push(S2.tick); sebelum = S2.jd.armMasuk; } }
  assert(tick.length >= 8 && tick.every((x, i) => i === 0 || x - tick[i - 1] >= T(3)), 'jeda antar kapal masuk >= 3 dtk: ' + tick.join());
  // jatah masuk: habis = tidak ada pengawal baru walau target belum terpenuhi
  const S3 = laga(3, { armAwal: 9, armCadangan: 5, armNaik: 5, armIsi: 1, bukaDetik: 0 }, 9, TEBAL);
  for (let i = 0; i < T(120); i++) { Core.step(S3, diam(3), C.DT); for (const s of pengawal(S3)) if (S3.tick % 40 === 0 && s.slot % 2 === 0) { s.hp = 0; s.hidup = false; s.matiAt = S3.tick; } }
  assert(S3.jd.armMasuk === 5, 'jatah armCadangan=5 habis: tepat 5 kapal masuk: ' + S3.jd.armMasuk);
  const sisa = pengawal(S3).length, S3n = S3.jd.armMasuk; maju(S3, T(30), diam(3));
  assert(S3.jd.armMasuk === S3n && pengawal(S3).length <= sisa, 'sesudah jatah habis tak ada lagi yang masuk');
  // tanpa kapten hidup: tak ada yang masuk (laga sudah selesai)
  const S4 = laga(2, { armAwal: 0, bukaDetik: 0, armNaik: 5 }, 9, TEBAL); S4.ships.filter((s) => s.tim === 0).forEach((s) => { s.hidup = false; s.hp = 0; });
  maju(S4, 3, diam(2)); assert(S4.jd.armMasuk === 0, 'tanpa kapten hidup tak ada pengawal masuk');
}

// ---- 4. gerbang: lokasi masuk, mengikuti Tirai, tantrum lewat gerbang ----
{
  const S = laga(3, { armAwal: 0, armNaik: 5, armIsi: 1, bukaDetik: 0, armCadangan: 30 }, 3, TEBAL);
  maju(S, T(7), diam(3));
  const g = pengawal(S); assert(g.length >= 1, 'pengawal masuk');
  for (const s of g) {
    const a = Math.atan2(s.y, s.x), dekat = [0, 1, 2].some((k) => Math.abs(Core.ang(a, Jd.GERBANG.AWAL + k / Jd.GERBANG.N * Math.PI * 2)) < 0.3);
    assert(dekat && Math.hypot(s.x, s.y) <= Jd.GERBANG.RAD + 1e-6 && Math.hypot(s.x, s.y) > 600, 'masuk di dekat salah satu gerbang, di tepi arena: ' + a + ' ' + Math.hypot(s.x, s.y));
  }
  // Tirai sudah menyusut (menit ke-13): pengawal baru muncul di dalam zona, bukan di radius gerbang biasa
  const S2 = laga(3, { armAwal: 0, armNaik: 5, armIsi: 1, bukaDetik: 0, armCadangan: 30 }, 3, TEBAL); S2.tick = T(800); const zr = Jd.zonaR(S2);
  S2.ships.filter((s) => s.tim === 0).forEach((s, i) => taruh(s, -300, i * 30, 0));
  maju(S2, 2, diam(3)); const g2 = pengawal(S2);
  assert(zr < 600 && g2.length >= 1 && g2.every((s) => Math.hypot(s.x, s.y) <= zr - 30 + 1e-6 + 5), 'gerbang mengikuti Tirai: zona ' + zr + ', radius ' + g2.map((s) => Math.round(Math.hypot(s.x, s.y))).join());
  // tantrum: tambahan lewat gerbang, tidak melewati armMaks, memakai jatah
  const S3 = laga(3, { armAwal: 6, armMaks: 8, armNaik: 300, krocoN: 4, bukaDetik: 0 }, 3, TEBAL, 40000);
  let tantrum = 0; for (let i = 0; i < T(30); i++) { Core.step(S3, diam(3), C.DT); if (S3.ev.some((e) => e[0] === 'j' && e[1] === 'ta')) tantrum++; }
  assert(tantrum === 1, 'tantrum berjalan tepat sekali'); const n3 = pengawal(S3).length;
  assert(n3 <= 8 && n3 >= 7, 'tantrum menambah pengawal sampai armMaks (8) dan tidak lebih: ' + n3);
  assert(pengawal(S3).every((s) => s.nama === 'Kroco' && s.cfg.hp === 500), 'pengawal tantrum bernyawa armHp');
}

// ---- 5. laksamana: patroli, pembukaan, menembak, efek Rantai dan Anggur ----
{
  const S = laga(3, {}, 4, TEBAL);                                               // pembukaan 8 dtk
  S.ships.filter((s) => s.tim === 0).forEach((s, i) => taruh(s, 200 + i * 30, 0, Math.PI));     // kapten dekat sekali dengan Gagak Sorak
  maju(S, T(7.9), diam(3));
  assert(!S.bullets.some((b) => b.tim === 1), 'masa pembukaan: tak ada tembakan AI (laksamana dan pengawal diam)');
  maju(S, T(30), diam(3));
  assert(S.bullets.some((b) => b.tim === 1 && b.own >= 700 && b.own < 800) || S.ships.filter((s) => s.tim === 0).some((s) => s.hp < s.cfg.hp), 'sesudah pembukaan laksamana menembak kapten yang dekat');
  // patroli: kapten jauh, laksamana tidak mengejar keluar dari leash
  const S2 = laga(2, { bukaDetik: 0, armAwal: 0 }, 4, TEBAL); S2.ships.filter((s) => s.tim === 0).forEach((s, i) => { taruh(s, -560 + i * 20, 330, 0); s.cfg.hp = 20000; });
  const maks = [0, 0, 0];
  for (let i = 0; i < T(90); i++) { Core.step(S2, diam(2), C.DT); laks(S2).forEach((l, k) => { maks[k] = Math.max(maks[k], Math.hypot(l.x - boss(S2).x, l.y - boss(S2).y)); }); }
  assert(laks(S2).every((l, k) => maks[k] <= Jd.LAKS[k].leash + 150), 'laksamana berpatroli dekat kapal induk: jarak terjauh ' + maks.map(Math.round).join() + ' vs leash ' + Jd.LAKS.map((l) => l.leash).join());
  // Rantai memperlambat, Anggur mengacaukan isi ulang, juga pada laksamana (hanya peluru kapten)
  const S3 = laga(2, { bukaDetik: 0, armAwal: 0 }, 4, TEBAL), L = laks(S3)[2]; S3.ships.filter((s) => s.tim === 0).forEach((s, i) => taruh(s, -600, 400 + i * 30, 0));
  peluruKapten(S3, L, { jn: 1, dmg0: 100, dmg: 35 }); maju(S3, 2, diam(2));
  assert(L.lambat > 2.5 && !(L.kacau > 0), 'Rantai memperlambat laksamana (krocoLambat 3 dtk): ' + L.lambat);
  peluruKapten(S3, L, { jn: 2, dmg0: 100, dmg: 30 }); maju(S3, 2, diam(2));
  assert(L.kacau > 2.5, 'Anggur mengacaukan isi ulang laksamana: ' + L.kacau);
  assert(Jd.KAL.krocoLambat[0] === 3 && Jd.KAL.krocoKacau[0] === 3, 'lama efek dari kenop kroco yang sama');
}

// ---- 6. tenggelam: Peti Tribun, kredit, bangkai hilang; batas damage laga tidak berubah ----
{
  const S = laga(3, { bukaDetik: 0, armAwal: 0 }, 6, TEBAL);
  S.ships.filter((s) => s.tim === 0).forEach((s, i) => taruh(s, -600, 400 + i * 30, 0));
  const L = laks(S)[0]; L.hp = 100;
  peluruKapten(S, L, { dmg: 9999 }); maju(S, 3, diam(3));
  assert(!L.hidup && S.jd.peti.length === 1 && S.jd.laksKill[1] === 1 && L.matiAt >= 0, 'laksamana tenggelam: Peti Tribun jatuh dan kapten tercatat');
  const ev = []; { const S2 = laga(3, { bukaDetik: 0, armAwal: 0 }, 6, TEBAL); S2.ships.filter((s) => s.tim === 0).forEach((s, i) => taruh(s, -600, 400 + i * 30, 0)); const L2 = laks(S2)[1]; L2.hp = 50; peluruKapten(S2, L2, { dmg: 9999 });
    for (let i = 0; i < 3; i++) { Core.step(S2, diam(3), C.DT); for (const e of S2.ev) ev.push(e); } }
  assert(ev.some((e) => e[0] === 'j' && e[1] === 'lk' && e[2] === 701) && ev.some((e) => e[0] === 'j' && e[1] === 'pt') && ev.some((e) => e[0] === 'x' && e[1] === 701), 'kejadian: x (tenggelam), pt (peti), lk (laksamana): ' + JSON.stringify(ev));
  maju(S, T(3) + 2, diam(3));
  assert(!laks(S).some((s) => s.slot === 700) && laks(S).length === 2, 'bangkai laksamana hilang sesudah 3 dtk, dua lainnya tetap');
  // armada tidak mengubah batas damage per laga dan HP bos: kapten manusia tetap tunduk pada lagaMaks
  const S3 = laga(2, { bukaDetik: 0, lagaMaks: 500 }, 6, TEBAL); const b = boss(S3);
  b.hp = 80000; S3.ships.filter((s) => s.tim === 0).forEach((s, i) => taruh(s, -600, 400 + i * 30, 0));
  for (let i = 0; i < 30; i++) S3.bullets.push({ id: 5000 + i, x: b.x - 30, y: b.y, vx: 260, vy: 0, life: 1, own: 1, tim: 0, dmg: 9999 });
  maju(S3, 5, diam(2));
  assert(80000 - b.hp <= 500 + 1e-6 && S3.over && S3.over.why === 'tirai', 'batas damage laga tetap berlaku dengan armada: ' + (80000 - b.hp));
  // tidak menambah jalur menang: tenggelamkan semua laksamana dan pengawal TIDAK menamatkan laga
  const S4 = laga(2, { bukaDetik: 0 }, 6, TEBAL); S4.ships.filter((s) => s.tim === 0).forEach((s, i) => taruh(s, -600, 400 + i * 30, 0));
  S4.ships.filter((s) => s.laks || s.kroco).forEach((s) => { s.hp = 0; s.hidup = false; s.matiAt = S4.tick; });
  maju(S4, 5, diam(2)); assert(!S4.over && boss(S4).hidup, 'armada habis tidak menamatkan laga: Jhonpeace tetap harus dikalahkan');
}

// ---- 7. jaringan: meta hi dan meta klien untuk kapal yang muncul di tengah laga ----
(async () => {
  const fakeWs = () => ({ sent: [], send(s) { this.sent.push(s); }, close() { }, pesan(t) { return this.sent.map((s) => JSON.parse(s)).filter((m) => m.t === t); } });
  const dbPalsu = () => ({ async simpanHp() { return {}; }, async selesai() { return { ok: true }; } });
  const mk = (cfg) => new Ruang({ id: 21, mode: 'jd', seed: 33, mulaiMs: 0, durasi: 900, jd: { hpAwal: 80000, hpMaks: 80000, cfg: cfg },
    peserta: [{ slot: 1, pid: 'p1', nama: 'Satu', tim: 0, bot: false, peran: '', cfg: { hp: 3500 } }, { slot: 2, pid: 'p2', nama: 'Dua', tim: 0, bot: false, peran: '', cfg: { hp: 3500 } }] }, { db: dbPalsu() });
  const r = mk({ grandOn: 1, armadaOn: 1 }), ws = fakeWs(); r.sambung(1, ws, 0);
  const hi = ws.pesan('hi')[0];
  const lk = hi.ships.filter((s) => s.jenis === 'laks'), kr = hi.ships.filter((s) => s.jenis === 'kroco');
  assert(lk.length === 3 && lk.every((s) => s.tim === 1 && s.hpMaks > 0) && lk.map((s) => s.nama).join() === 'Gagak Sorak,Madam Rante,Tuan Ruyung', 'hi: tiga laksamana berjenis laks dengan nama: ' + JSON.stringify(lk));
  assert(kr.length === 9 && hi.ships.filter((s) => s.tim === 1).length === 1 + 3 + 9 + 6, 'hi: 9 pengawal, 3 laksamana, Jhonpeace, 6 tribun hantu');
  assert(!/RAHASIA|"sk"|"v[123]"|sk_|bk_god/.test(JSON.stringify(hi)), 'hi tak memuat nama skill');
  const r0 = mk({ grandOn: 1 }), ws0 = fakeWs(); r0.sambung(1, ws0, 0);
  assert(!ws0.pesan('hi')[0].ships.some((s) => s.jenis === 'laks' || s.jenis === 'kroco'), 'armadaOn=0: hi tanpa laksamana dan pengawal');
  // klien membuat meta untuk slot yang belum dikenal
  const k = new KL.Klien({ you: 1, cfg: { hp: 3500 }, ships: [{ slot: 1, tim: 0, nama: 'Satu', hpMaks: 3500 }], jd: { hpMaks: 80000, pilar: [], zona: [], buka: 8 } });
  k.terima({ t: 's', k: 2, a: 0, sh: [[1, 0, 0, 0, 0, 0, 3500, 0, 0, 1, 40], [701, 10, 10, 0, 0, 0, 4200, 0, 0, 1, 0], [150, 20, 20, 0, 0, 0, 500, 0, 0, 1, 0]], b: [], ev: [] }, 0);
  assert(k.meta[701] && k.meta[701].jenis === 'laks' && k.meta[701].tim === 1 && k.meta[701].nama === 'Madam Rante' && k.meta[150].jenis === 'kroco' && k.meta[150].nama === 'Kroco', 'klien: meta kapal AI yang muncul di tengah laga');
  console.log('jd-armada: semua pemeriksaan lulus');
})();
