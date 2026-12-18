// Panggung Terakhir G3 (skill kitab di laga Jhonpeace) · core/jd.js, core/sim.js, core/klien.js, ruang.js.
// Yang dijaga:
//   1. Gerbang: skillOn=0 (bawaan) atau grandOn=0: skill dan tombolnya diabaikan, laga PERSIS sama (keadaan akhir identik), potret tanpa ag.
//   2. Daftar skill dari database dibersihkan (id asing, ganda, slot di luar 1-3, jeda liar).
//   3. v1 (petir beruntun): perlu Jhonpeace dalam jarak dan di luar masa pembukaan, jeda dihitung dari stat, damage lewat jalur peluru (rentan, batas lagaMaks), kredit ke kapten.
//   4. v2 (kubah): menahan semua peluru ke kapal sendiri selama beberapa dtk, tidak menahan zona Tirai, tidak melindungi kapal lain.
//   5. v3 (sekali per laga): pasti kena, damage kali lipat, Jhonpeace melambat; pemakaian kedua ditolak.
//   6. Kerahasiaan: daftar skill hanya sampai ke pemiliknya (hi dan snapshot kapten lain tak memuat apa pun: id, nama, sisa jeda), efek terlihat semua tanpa nama.
//   7. Klien mengirim k dan membaca sisa jeda; bot bersenjata skill deterministik dan tetap di bawah batas damage laga.
// Tanpa jam dan tanpa acak selain bibit tetap (kena/tidak v1 diatur lewat v1Kena 0 atau 100).
'use strict';
const Core = require('../core/sim');
const Jd = require('../core/jd');
const KL = require('../core/klien');
const { Ruang } = require('../ruang');
const { C } = Core;
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const T = Jd.T;

const KAPAL = { hp: 3250, dmg: 88, vmax: 55, turn: 0.9, reload: 2.6, ammo: 40 };
const SK = [{ i: 1, v: 'v1', cd: 10, n: 'RAHASIA-SATU' }, { i: 2, v: 'v2', cd: 20, n: 'RAHASIA-DUA' }, { i: 3, v: 'v3', cd: 0, n: 'RAHASIA-TIGA' }];
function laga(n, cfg, seed, skUntuk) {
  const kap = []; for (let i = 1; i <= n; i++) kap.push({ slot: i, nama: 'K' + i, bot: false, cfg: Object.assign({}, KAPAL, i === 1 || skUntuk === 'semua' ? { sk: SK } : {}) });
  return Jd.buat(seed || 11, kap, 900, { hpAwal: 80000, hpMaks: 80000, cfg: Object.assign({ bukaDetik: 0, grandOn: 1, skillOn: 1, v1Kali: 0.6, v3Kali: 5 }, cfg || {}) });     // pengali dipatok di tes agar tak ikut berubah saat GM/kalibrasi menggeser bawaan
}
const maju = (S, n, inp) => { for (let i = 0; i < n && !S.over; i++) Core.step(S, inp || {}, C.DT); };
const taruh = (sh, x, y, h) => { sh.x = x; sh.y = y; sh.h = h || 0; sh.v = 0; sh.sail = 0; };
const jauhkan = (S) => S.ships.filter((s) => s.tim === 0).forEach((s, i) => taruh(s, -500 + i * 40, 500, 0));
const boss = (S) => Core.bySlot(S, 900);
const dekat = (S, slot, d) => taruh(Core.bySlot(S, slot || 1), d || 250, 0, 0);
const tekan = (S, k, slot) => { const inp = {}; inp[slot || 1] = { t: 0, s: 0, k: k }; Core.step(S, inp, C.DT); };
const semuaEv = (S, n, inp) => { const ev = []; for (let i = 0; i < n && !S.over; i++) { Core.step(S, inp || {}, C.DT); for (const e of S.ev) ev.push(e); } return ev; };
const dmgBoss = (S) => Math.round((S.jd.hpAwal - boss(S).hp) * 1e6) / 1e6;
const hampir = (a, b, m) => assert(Math.abs(a - b) < 1e-6, m + ' (' + a + ' vs ' + b + ')');

// ---- 0. bawaan kenop (hasil kalibrasi tools/sim-jd.js; GM bisa menggesernya tanpa deploy) ----
{
  const K = Jd.KAL;
  assert(K.skillOn[0] === 0 && K.skillCdKali[0] === 1, 'bawaan: skill mati');
  assert(K.v1Kali[0] === 0.1 && K.v1Kena[0] === 85 && K.v1N[0] === 3 && K.v1Jarak[0] === 480 && K.v1Sela[0] === 0.4, 'bawaan petir beruntun');
  assert(K.v2Detik[0] === 6 && K.v3Kali[0] === 3 && K.v3Jarak[0] === 650 && K.v3Lambat[0] === 12, 'bawaan kubah dan sekali-pakai');
  assert(K.skTerdekat[0] === 1 && K.v1Kapal[0] === 1 && K.v3Kapal[0] === 6, 'bawaan G6: skill ke kapal terdekat, v1 x1 dan v3 x6 untuk kapal selain Jhonpeace');
  const c = Jd.bersihCfg({ skillOn: 9, v1N: 99, v1Kali: -1, v3Jarak: 'x' });
  assert(c.skillOn === 1 && c.v1N === 6 && c.v1Kali === 0 && c.v3Jarak === 650, 'kenop dijepit ke rentang dan nilai sampah jatuh ke bawaan: ' + JSON.stringify([c.skillOn, c.v1N, c.v1Kali, c.v3Jarak]));
}

// ---- 1. gerbang ----
{
  const jalan = (cfg, k) => {
    const S = laga(3, cfg, 5); jauhkan(S); dekat(S, 1, 250);
    for (let i = 0; i < 300; i++) Core.step(S, { 1: { t: 0, s: 0, l: i % 40 === 0, r: i % 50 === 0, k: k } }, C.DT);
    return JSON.stringify({ sh: Core.potret(S, 0), jd: Jd.potret(S), hp: boss(S).hp, rng: S.rng() });
  };
  const mati = jalan({ skillOn: 0 }, 0);
  assert(mati === jalan({ skillOn: 0 }, 1) && mati === jalan({ skillOn: 0 }, 2) && mati === jalan({ skillOn: 0 }, 3), 'skillOn=0: tombol skill diabaikan, keadaan akhir identik');
  const tanpaGrand = jalan({ skillOn: 1, grandOn: 0 }, 0);
  assert(tanpaGrand === jalan({ skillOn: 1, grandOn: 0 }, 1) && tanpaGrand === jalan({ skillOn: 1, grandOn: 0 }, 2), 'grandOn=0 (skillOn=1): skill tetap mati');
  const S = laga(2, { skillOn: 0 }); assert(!S.ships[0].sk, 'skillOn=0: kapal tak diberi daftar skill');
  jauhkan(S); dekat(S, 1); const ev = semuaEv(S, 40, { 1: { t: 0, s: 0, k: 1 } });
  assert(!ev.some((e) => e[0] === 'j' && (e[1] === 'sk' || e[1] === 'sh' || e[1] === 'sa')) && !('ag' in JSON.parse(JSON.stringify(Jd.potret(S)))), 'skillOn=0: tak ada kejadian skill dan potret tanpa ag');
  const S2 = laga(2, {}); assert(S2.ships[0].sk && S2.ships[0].sk.length === 3 && !S2.ships[1].sk, 'skillOn=1 grandOn=1: hanya kapten ber-skill yang diberi daftar');
  assert(!('ag' in JSON.parse(JSON.stringify(Jd.potret(S2)))), 'tanpa kubah aktif: potret tanpa ag');
  assert(Core.bersih({ k: 2 }).k === 2 && Core.bersih({ k: 9 }).k === 0 && Core.bersih({ k: -1 }).k === 0 && Core.bersih({ k: 'x' }).k === 0 && Core.bersih({}).k === 0, 'bersih: k hanya 0-3');
}

// ---- 2. pembersihan daftar skill ----
{
  const b = Jd.bersihSk;
  assert(Array.isArray(b(null)) && b(null).length === 0 && b('x').length === 0 && b({}).length === 0, 'bukan larik: kosong');
  let o = b([{ i: 1, v: 'v1', cd: 12 }, { i: 2, v: 'v1', cd: 5 }, { i: 4, v: 'v2', cd: 5 }, { i: 0, v: 'v2', cd: 5 }, { i: 2, v: 'tak-ada', cd: 5 }, null, 7, { i: 3, v: 'v3', cd: 5 }]);
  assert(o.length === 2 && o[0].v === 'v1' && o[1].v === 'v3', 'id asing, ganda, slot di luar 1-3, dan sampah dibuang: ' + JSON.stringify(o));
  o = b([{ i: 1, v: 'v1', cd: -5 }, { i: 2, v: 'v2', cd: 99999 }, { i: 3, v: 'v3', cd: 'abc', n: 'x'.repeat(100) }]);
  assert(o[0].cd === 0 && o[1].cd === 300 && o[2].cd === 20 && o[2].n.length === 40, 'jeda dijepit 0-300, nama dipotong 40: ' + JSON.stringify(o.map((x) => [x.cd, x.n.length])));
  assert(b([{ i: 1, v: 'v1' }, { i: 2, v: 'v2' }, { i: 3, v: 'v3' }, { i: 3, v: 'v1' }]).length === 3, 'maksimal tiga');
}

// ---- 3. v1: petir beruntun ----
{
  const S = laga(2, { v1Kena: 100 }); jauhkan(S); dekat(S, 1, 250);
  const ev = semuaEv(S, 1, { 1: { t: 0, s: 0, k: 1 } });
  assert(ev.some((e) => e[0] === 'j' && e[1] === 'sk' && e[2] === 1 && e[3] === 1), 'tekan: kejadian pemanggilan v1 (kode 1, pemilik 1)');
  const ev2 = semuaEv(S, 60);
  const sh = ev2.filter((e) => e[0] === 'j' && e[1] === 'sh'), hh = ev2.filter((e) => e[0] === 'h' && e[1] === 900 && e[4] === 11);
  assert(sh.length === 3 && sh.every((e) => e[2] === 1 && e[3] === 1 && e[4] === 1), 'tiga sambaran kena');
  assert(hh.length === 3 && hh.every((e) => e[2] === 1), 'tiga kejadian kena bertanda 11');
  hampir(dmgBoss(S), 3 * 88 * 0.6 * 0.06, 'damage = 3 x damage kapal x v1Kali x defKali');
  hampir(Core.bySlot(S, 1).dmg, dmgBoss(S), 'kredit damage ke kapten pemilik');
  // jeda: tekan lagi sebelum cd (10 dtk) habis -> ditolak; sesudahnya -> jalan
  const a = dmgBoss(S); semuaEv(S, 100, { 1: { t: 0, s: 0, k: 1 } });                  // 5 dtk
  hampir(dmgBoss(S), a, 'dalam jeda: tak ada sambaran baru');
  assert(Jd.skSisa(S, Core.bySlot(S, 1))[0] > 0 && Jd.skSisa(S, Core.bySlot(S, 1))[0] <= 10, 'skSisa menghitung mundur');
  semuaEv(S, T(6) + 80, { 1: { t: 0, s: 0, k: 1 } });
  assert(dmgBoss(S) > a + 1, 'setelah jeda habis: sambaran jalan lagi');
  // di luar jarak: tak jalan dan jeda tak terpakai
  const S2 = laga(2, { v1Kena: 100 }); jauhkan(S2); dekat(S2, 1, 600);
  const ev3 = semuaEv(S2, 60, { 1: { t: 0, s: 0, k: 1 } });
  assert(!ev3.some((e) => e[0] === 'j' && e[1] === 'sk') && dmgBoss(S2) === 0 && Jd.skSisa(S2, Core.bySlot(S2, 1))[0] === 0, 'terlalu jauh: tak ada efek, jeda tak terpakai');
  // masa pembukaan: Jhonpeace belum bisa dilukai
  const S3 = laga(2, { v1Kena: 100, bukaDetik: 8 }); jauhkan(S3); dekat(S3, 1, 250);
  const ev4 = semuaEv(S3, 40, { 1: { t: 0, s: 0, k: 1 } });
  assert(!ev4.some((e) => e[0] === 'j' && e[1] === 'sk') && Jd.skSisa(S3, Core.bySlot(S3, 1))[0] === 0, 'masa pembukaan: tak bisa dipakai, jeda tak terpakai');
  // v1Kena 0: semua meleset
  const S4 = laga(2, { v1Kena: 0 }); jauhkan(S4); dekat(S4, 1, 250);
  const ev5 = semuaEv(S4, 80, { 1: { t: 0, s: 0, k: 1 } }).filter((e) => e[0] === 'j' && e[1] === 'sh');
  assert(ev5.length >= 3 && ev5.every((e) => e[4] === 0) && dmgBoss(S4) === 0, 'v1Kena=0: tiga sambaran meleset, tanpa damage');
  // jendela rentan: lewat pengali yang sama dengan peluru
  const S5 = laga(2, { v1Kena: 100 }); jauhkan(S5); dekat(S5, 1, 250); S5.jd.tant = { st: 2, fin: 1e9 };
  semuaEv(S5, 60, { 1: { t: 0, s: 0, k: 1 } });
  hampir(dmgBoss(S5), 3 * 88 * 0.6 * 0.7, 'rentan: pengali rentanKali berlaku pada skill');
  // batas damage laga: skill tak pernah melewati lagaMaks
  const S6 = laga(2, { v1Kena: 100, lagaMaks: 100, v1Kali: 10 }); jauhkan(S6); dekat(S6, 1, 250); S6.jd.tant = { st: 2, fin: 1e9 };
  for (let i = 0; i < 400 && !S6.over; i++) Core.step(S6, { 1: { t: 0, s: 0, k: 1 } }, C.DT);
  assert(dmgBoss(S6) <= 100 + 1e-6 && dmgBoss(S6) > 99.9 && S6.over && S6.over.why === 'tirai', 'batas lagaMaks dijaga skill: damage ' + dmgBoss(S6) + ', laga berakhir "tirai"');
  // kapten tenggelam sebelum sambaran: sambaran batal
  const S7 = laga(2, { v1Kena: 100 }); jauhkan(S7); dekat(S7, 1, 250);
  Core.step(S7, { 1: { t: 0, s: 0, k: 1 } }, C.DT);
  const k7 = Core.bySlot(S7, 1); k7.hp = 0; k7.hidup = false;
  semuaEv(S7, 60);
  assert(dmgBoss(S7) === 0, 'pemilik tenggelam: sambaran yang tertunda batal');
  // skTerdekat=0 (mode G3 yang dipertahankan sebagai cadangan): tak melukai kapal AI lain
  const S8 = laga(2, { v1Kena: 100, skTerdekat: 0 }); jauhkan(S8); dekat(S8, 1, 250);
  S8.ships.push({ slot: 100, tim: 1, nama: 'Kroco', bot: true, cfg: Core.cfgBersih({ hp: 700, dmg: 45 }), x: 300, y: 40, h: 0, v: 0, sail: 0, hp: 700, rl0: 0, rl1: 0, ammo: 0, hidup: true, dmg: 0, kena: 0, tenggelamkan: 0, tenggelamTick: -1, ack: 0, kroco: true, matiAt: -1 });
  semuaEv(S8, 60, { 1: { t: 0, s: 0, k: 1 } });
  assert(Core.bySlot(S8, 100).hp === 700 && Core.bySlot(S8, 2).hp === 3250, 'skTerdekat=0: skill hanya mengenai Jhonpeace');
  // slot yang tak dimiliki
  const S9 = laga(2, { v1Kena: 100 }); jauhkan(S9); dekat(S9, 1, 250);
  tekan(S9, 2, 2); maju(S9, 5, { 2: { t: 0, s: 0, k: 1 } });
  assert(!S9.ev.some((e) => e[1] === 'sk') && !Core.bySlot(S9, 2).kub, 'kapten tanpa skill: tombol tak berarti apa pun');
}

// ---- 4. v2: kubah ----
{
  // kerugian kontrol: satu peluru 500 ke kapal tanpa kubah (kapten baru punya perisai selaTerima, jadi angkanya bukan 500)
  const kontrol = (slot) => {
    const S0 = laga(2, {}); jauhkan(S0); dekat(S0, 1, 250);
    const t = Core.bySlot(S0, slot), h0 = t.hp;
    S0.bullets.push({ id: 600001, x: t.x - 8, y: t.y, vx: 250, vy: 0, life: 1, own: 900, tim: 1, dmg: 500, besar: 0 }); maju(S0, 3);
    return h0 - t.hp;
  };
  const RUGI = kontrol(2); assert(RUGI > 0 && RUGI <= 500, 'kontrol: peluru 500 melukai kapal tanpa kubah (' + RUGI + ')');
  const S = laga(2, { v2Detik: 6 }); jauhkan(S); dekat(S, 1, 250);
  const ev = semuaEv(S, 1, { 1: { t: 0, s: 0, k: 2 } });
  assert(ev.some((e) => e[0] === 'j' && e[1] === 'sk' && e[2] === 1 && e[3] === 2 && e[4] === 6), 'tekan: kejadian pemanggilan v2 membawa lama kubah');
  const ag = Jd.potret(S).ag; assert(ag && ag.length === 1 && ag[0][0] === 1 && ag[0][1] > 100, 'potret.ag memuat kubah aktif: ' + JSON.stringify(ag));
  const k = Core.bySlot(S, 1), hp0 = k.hp;
  const tembakKe = (sasaran, dmg, besar) => S.bullets.push({ id: 700000 + S.nextB++, x: sasaran.x - 8, y: sasaran.y, vx: 250, vy: 0, life: 1, own: 900, tim: 1, dmg: dmg, besar: besar ? 1 : 0 });
  tembakKe(k, 500); tembakKe(k, 1500, true);
  const e2 = semuaEv(S, 3);
  assert(k.hp === hp0 && e2.filter((e) => e[0] === 'j' && e[1] === 'sa' && e[2] === 1).length === 1 && !e2.some((e) => e[0] === 'h' && e[1] === 1), 'peluru biasa dan peluru besar (Sorotan) tertahan; satu kilatan kubah');
  // kapal lain tak terlindungi
  const k2 = Core.bySlot(S, 2), hp2 = k2.hp; tembakKe(k2, 500); semuaEv(S, 3);
  hampir(k2.hp, hp2 - RUGI, 'kapal lain tidak terlindungi (kerugian sama dengan kontrol)');
  // zona Tirai tetap berlaku
  const S3 = laga(2, { v2Detik: 6 }); jauhkan(S3); S3.tick = T(400); const a = Core.bySlot(S3, 1); taruh(a, 800, 0, 0);       // zona Tirai sudah menyempit ke 740
  assert(Jd.zonaR(S3) < 800, 'zona Tirai sempit di tick uji');
  tekan(S3, 2); const hpA = a.hp; maju(S3, 40);
  assert(Jd.potret(S3).ag && a.hp < hpA, 'di luar Tirai kubah tidak menolong: hp ' + a.hp + ' < ' + hpA);
  // habis tepat pada waktunya; jeda 20 dtk
  const S4 = laga(2, { v2Detik: 6 }); jauhkan(S4); dekat(S4, 1, 250);
  tekan(S4, 2, 1); maju(S4, T(6) + 2);
  assert(!('ag' in JSON.parse(JSON.stringify(Jd.potret(S4)))) && !(Core.bySlot(S4, 1).kub > S4.tick), 'kubah habis sesudah 6 dtk');
  const k4 = Core.bySlot(S4, 1), hp4 = k4.hp; S4.bullets.push({ id: 800001, x: k4.x - 8, y: k4.y, vx: 250, vy: 0, life: 1, own: 900, tim: 1, dmg: 300, besar: 0 }); maju(S4, 3);
  assert(k4.hp < hp4, 'sesudah kubah habis damage masuk lagi');
  tekan(S4, 2, 1); assert(!(Core.bySlot(S4, 1).kub > S4.tick), 'masih dalam jeda 20 dtk: kubah kedua ditolak');
  // kubah juga bekerja di masa pembukaan tanpa merusak apa pun, dan tidak memakai v1/v3
  const S5 = laga(2, { bukaDetik: 8 }); jauhkan(S5); dekat(S5, 1, 250); tekan(S5, 2); assert(Jd.potret(S5).ag, 'kubah boleh dipakai di masa pembukaan');
}

// ---- 5. v3: sekali per laga ----
{
  const S = laga(2, {}); jauhkan(S); dekat(S, 1, 600);
  const ev = semuaEv(S, 40, { 1: { t: 0, s: 0, k: 3 } });
  assert(ev.some((e) => e[0] === 'j' && e[1] === 'sk' && e[3] === 3) && ev.some((e) => e[0] === 'j' && e[1] === 'sh' && e[3] === 3 && e[4] === 1), 'v3 jalan pada jarak 600 (jangkauan 650) dan pasti kena');
  hampir(dmgBoss(S), 88 * 5 * 0.06, 'damage = damage kapal x v3Kali x defKali');
  assert(ev.some((e) => e[0] === 'h' && e[4] === 13), 'kejadian kena bertanda 13');
  assert(boss(S).lambat > 0 && Math.abs(boss(S).lambat - (12 - (40 - 12) * C.DT)) < 3, 'Jhonpeace melambat ± 12 dtk: ' + boss(S).lambat);
  assert(Jd.skSisa(S, Core.bySlot(S, 1))[2] === -1, 'skSisa: -1 untuk skill sekali pakai yang sudah habis');
  const a = dmgBoss(S); semuaEv(S, 1200, { 1: { t: 0, s: 0, k: 3 } });
  hampir(dmgBoss(S), a, 'pemakaian kedua (jauh sesudahnya) ditolak');
  const S2 = laga(2, {}); jauhkan(S2); dekat(S2, 1, 700);
  semuaEv(S2, 30, { 1: { t: 0, s: 0, k: 3 } }); assert(dmgBoss(S2) === 0 && Jd.skSisa(S2, Core.bySlot(S2, 1))[2] === 0, 'di luar jangkauan 650: tak jalan dan kesempatan tak terpakai');
  const S3 = laga(2, { bukaDetik: 8 }); jauhkan(S3); dekat(S3, 1, 300);
  semuaEv(S3, 30, { 1: { t: 0, s: 0, k: 3 } }); assert(dmgBoss(S3) === 0 && Jd.skSisa(S3, Core.bySlot(S3, 1))[2] === 0, 'masa pembukaan: kesempatan tak terpakai');
}

// ---- 6. kerahasiaan lewat Ruang: hi dan snapshot ----
{
  const dbPalsu = { async simpanHp() { return {}; }, async selesai() { return {}; } };
  const fakeWs = () => ({ sent: [], send(s) { this.sent.push(s); }, close() { }, pesan(t) { return this.sent.map((s) => JSON.parse(s)).filter((m) => m.t === t); } });
  const peserta = [{ slot: 1, pid: 'p1', nama: 'Pemilik', tim: 0, bot: false, peran: '', cfg: Object.assign({}, KAPAL, { sk: SK }) },
    { slot: 2, pid: 'p2', nama: 'Biasa', tim: 0, bot: false, peran: '', cfg: Object.assign({}, KAPAL) }];
  const r = new Ruang({ id: 21, mode: 'jd', seed: 7, mulaiMs: 0, durasi: 900, jd: { hpAwal: 80000, hpMaks: 80000, cfg: { bukaDetik: 0, grandOn: 1, skillOn: 1, v2Detik: 6 } }, peserta }, { db: dbPalsu });
  const w1 = fakeWs(), w2 = fakeWs();
  r.sambung(1, w1, 0); r.sambung(2, w2, 0);
  const hi1 = w1.pesan('hi')[0], hi2 = w2.pesan('hi')[0];
  assert(Array.isArray(hi1.sk) && hi1.sk.length === 3 && hi1.sk[0].v === 'v1' && hi1.sk[0].n === 'RAHASIA-SATU' && hi1.sk[0].j === 480 && hi1.sk[1].j === 0 && hi1.sk[2].j === 650, 'hi pemilik memuat daftar skill: ' + JSON.stringify(hi1.sk));
  assert(!('sk' in hi2), 'hi kapten lain: tanpa kunci sk');
  assert(!/RAHASIA|v1|v2|v3|"sk"/.test(w2.sent[0]), 'hi kapten lain tak memuat apa pun tentang skill');
  assert(!/RAHASIA|"sk"/.test(JSON.stringify(hi1.ships)) && !/RAHASIA/.test(JSON.stringify(hi1.jd)), 'meta bersama (ships, jd) tak memuat skill');
  // pemilik menekan v2 lewat jalur jaringan; q harus naik
  const dorong = (q, k) => r.masuk(1, { t: 'in', i: [{ q: q, t: 0, s: 0, l: false, r: false, k: k }] }, q * 50);
  for (let n = 1; n <= 4; n++) { dorong(n, n === 3 ? 2 : 0); r.tick(n * 50); }
  for (let n = 5; n <= 12; n++) { dorong(n, 0); r.tick(n * 50); }
  const s1 = w1.pesan('s'), s2 = w2.pesan('s');
  assert(s1.length > 3 && s1.every((m) => Array.isArray(m.sk) && m.sk.length === 3), 'snapshot pemilik memuat sisa jeda');
  assert(s2.length > 3 && s2.every((m) => !('sk' in m)), 'snapshot kapten lain tak pernah memuat sk');
  assert(!/RAHASIA|"sk":|"v[123]"|sk_|bk_god/.test(w2.sent.join('')), 'seluruh lalu lintas kapten lain bebas dari id, nama, dan jeda skill (kejadian efek bersama berisi angka saja)');
  const evSemua = (ws) => [].concat(...ws.pesan('s').map((m) => m.ev));
  assert(evSemua(w1).some((e) => e[0] === 'j' && e[1] === 'sk' && e[3] === 2) && evSemua(w2).some((e) => e[0] === 'j' && e[1] === 'sk' && e[3] === 2), 'efek kubah terlihat kedua kapten (kejadian bersama)');
  assert(s2.some((m) => m.jd && m.jd.ag && m.jd.ag[0] && m.jd.ag[0][0] === 1), 'kubah muncul di snapshot kapten lain (terlihat semua)');
  const sisaTerakhir = s1[s1.length - 1].sk; assert(sisaTerakhir[1] > 0 && sisaTerakhir[0] === 0, 'sisa jeda v2 menghitung mundur, v1 siap: ' + JSON.stringify(sisaTerakhir));
  // hasil laga tak menyebut skill
  assert(!/RAHASIA|"sk":|"v[123]"|sk_|bk_god/.test(JSON.stringify(Jd.hasil(r.S))), 'hasil laga tak menyebut skill');
  // laga bebas: hi tanpa sk
  const r2 = new Ruang({ id: 22, mode: 'bebas', seed: 1, mulaiMs: 0, durasi: 300, peserta: [{ slot: 1, pid: 'a', nama: 'A', tim: 0, bot: false, cfg: Object.assign({}, KAPAL, { sk: SK }) }, { slot: 2, pid: 'b', nama: 'B', tim: 1, bot: false, cfg: KAPAL }] }, { db: dbPalsu });
  const w3 = fakeWs(); r2.sambung(1, w3, 0); r2.tick(0);
  assert(!('sk' in w3.pesan('hi')[0]) && w3.pesan('s').every((m) => !('sk' in m)), 'laga non-Jhonpeace: tak ada skill');
}

// ---- 7. klien ----
{
  const S = laga(2, {}); const hi = { you: 1, ships: [{ slot: 1, tim: 0, nama: 'K1', hpMaks: 3250 }, { slot: 2, tim: 0, nama: 'K2', hpMaks: 3250 }], cfg: Core.cfgBersih(KAPAL), jd: { hpMaks: 80000 } };
  const kl = new KL.Klien(hi);
  assert(kl.skSisa === null, 'klien: belum ada sisa jeda');
  kl.terima({ t: 's', k: 1, a: 0, sh: [[1, 0, 0, 0, 0, 0.5, 3250, 0, 0, 1, 40], [2, 50, 0, 0, 0, 0.5, 3250, 0, 0, 1, 40]], b: [], ev: [], sk: [0, 12, -1] }, 1000);
  assert(JSON.stringify(kl.skSisa) === '[0,12,-1]', 'klien menyimpan sisa jeda');
  kl.terima({ t: 's', k: 2, a: 0, sh: [[1, 0, 0, 0, 0, 0.5, 3250, 0, 0, 1, 40], [2, 50, 0, 0, 0, 0.5, 3250, 0, 0, 1, 40]], b: [], ev: [] }, 1100);
  assert(JSON.stringify(kl.skSisa) === '[0,12,-1]', 'klien tak menimpa sisa jeda bila snapshot tanpa sk');
  kl.terima({ t: 's', k: 3, a: 0, sh: [[1, 0, 0, 0, 0, 0.5, 3250, 0, 0, 1, 40], [2, 50, 0, 0, 0, 0.5, 3250, 0, 0, 1, 40]], b: [], ev: [] }, 1200);
  const m = kl.masukan({ t: 0, s: 1, l: false, r: false, k: 2 });
  assert(m && m.i && m.i[m.i.length - 1].k === 2, 'klien mengirim k bila ditekan');
  let m0 = null; for (let n = 0; n < 4; n++) m0 = kl.masukan({ t: 0, s: 1, l: false, r: false });      // paket memuat 3 masukan terakhir, jadi tunggu sampai k lama bergeser keluar
  assert(m0 && m0.i.length === 3 && m0.i.every((x) => !('k' in x)), 'tanpa tekanan: kunci k tak dikirim');
}

// ---- 8. bot bersenjata skill: deterministik, memakai skill, tetap di bawah batas damage laga ----
{
  const jalan = () => {
    const kap = []; for (let i = 1; i <= 8; i++) kap.push({ slot: i, nama: 'Bot' + i, bot: true, cfg: Object.assign({}, KAPAL, { sk: SK }) });
    const S = Jd.buat(77, kap, 900, { hpAwal: 80000, hpMaks: 80000, cfg: { grandOn: 1, skillOn: 1 } });
    const hitung = { sk: 0, sh: 0, sa: 0, v3: 0 };
    for (let i = 0; i < 20 * 400 && !S.over; i++) {
      const inp = {}; for (const sh of S.ships) if (sh.tim === 0 && sh.hidup) inp[sh.slot] = Jd.aiKapten(sh, S);
      Core.step(S, inp, C.DT);
      for (const e of S.ev) if (e[0] === 'j') { if (e[1] === 'sk') { hitung.sk++; if (e[3] === 3) hitung.v3++; } else if (e[1] === 'sh') hitung.sh++; else if (e[1] === 'sa') hitung.sa++; }
    }
    return { json: JSON.stringify({ sh: Core.potret(S, 0), jd: Jd.potret(S), hp: S.jd.boss.hp }), hitung, dmg: S.jd.hpAwal - S.jd.boss.hp, S };
  };
  const a = jalan(), b = jalan();
  assert(a.json === b.json, 'bot bersenjata skill: dua jalan identik');
  assert(a.hitung.sk > 5 && a.hitung.sh > 5, 'bot memakai skill: ' + JSON.stringify(a.hitung));
  assert(a.hitung.v3 <= 8, 'v3 paling banyak sekali per kapten: ' + a.hitung.v3);
  assert(a.dmg <= 25000 + 1e-6, 'damage laga tetap di bawah batas: ' + Math.round(a.dmg));
}

// ---- 9. G6: skill menyerang kapal musuh TERDEKAT (bukan hanya Jhonpeace); skTerdekat=0 mengembalikan G3 ----
{
  const AI = (slot, x, y, hp, jenis) => ({ slot, tim: 1, nama: 'AI' + slot, bot: true, cfg: Core.cfgBersih({ hp, dmg: 45 }), x, y, h: 0, v: 0, sail: 0, hp, rl0: 0, rl1: 0, ammo: 0, hidup: true, dmg: 0, kena: 0, tenggelamkan: 0, tenggelamTick: -1, ack: 0, matiAt: -1, kroco: jenis !== 'laks', laks: jenis === 'laks', r: jenis === 'laks' ? 18 : undefined });
  const siap = (cfg, n) => { const S = laga(n || 2, Object.assign({ v1Kena: 100 }, cfg || {})); jauhkan(S); dekat(S, 1, 250); return S; };
  const hpPem = (S, slot) => Core.bySlot(S, slot).hp;
  const shEv = (ev) => ev.filter((e) => e[0] === 'j' && e[1] === 'sh');

  // a. kroco lebih dekat daripada Jhonpeace: semua sambaran v1 ke kroco; Jhonpeace utuh; kredit ke pemilik; kejadian memuat slot sasaran
  {
    const S = siap(); S.ships.push(AI(100, 330, 0, 700));
    const ev = semuaEv(S, 80, { 1: { t: 0, s: 0, k: 1 } });
    assert(Core.bySlot(S, 100).hp === 700 - 3 * 88, 'v1 ke kroco terdekat: 3 sambaran x damage kapal (x1): hp ' + Core.bySlot(S, 100).hp);
    assert(dmgBoss(S) === 0, 'Jhonpeace tidak disentuh saat ada kapal yang lebih dekat');
    assert(Core.bySlot(S, 1).dmg === 264 && shEv(ev).length === 3 && shEv(ev).every((e) => e.length === 6 && e[2] === 1 && e[3] === 1 && e[4] === 1 && e[5] === 100), 'kredit damage ke pemilik; kejadian "sh" memuat kena dan slot sasaran: ' + JSON.stringify(shEv(ev)));
    assert(ev.filter((e) => e[0] === 'h' && e[1] === 100 && e[2] === 1 && e[4] === 11).length === 3, 'kejadian "h" ke kroco membawa kode skill 11');
  }
  // a2. pengali kenop: v1Kapal untuk tiap sambaran, v3Kapal untuk tombak; dibatasi kenop (0..20 dan 0..50) lewat bersihCfg
  {
    const S = siap({ v1Kapal: 2 }); S.ships.push(AI(100, 330, 0, 700));
    semuaEv(S, 80, { 1: { t: 0, s: 0, k: 1 } });
    assert(Core.bySlot(S, 100).hp === 700 - 3 * 176, 'v1Kapal=2: tiap sambaran 2 x damage kapal: ' + Core.bySlot(S, 100).hp);
    const T = siap({ v3Kapal: 3 }); T.ships.push(AI(100, 330, 0, 700));
    semuaEv(T, 60, { 1: { t: 0, s: 0, k: 3 } });
    assert(Core.bySlot(T, 100).hp === 700 - 3 * 88, 'v3Kapal=3: tombak 3 x damage kapal: ' + Core.bySlot(T, 100).hp);
    const N = siap({ v1Kapal: 0 }); N.ships.push(AI(100, 330, 0, 700));
    semuaEv(N, 80, { 1: { t: 0, s: 0, k: 1 } });
    assert(Core.bySlot(N, 100).hp === 700, 'v1Kapal=0: sambaran ke kapal lain tak melukai (Jhonpeace tetap menurut v1Kali)');
    const B = siap({ v1Kapal: 0 }); semuaEv(B, 80, { 1: { t: 0, s: 0, k: 1 } });
    assert(dmgBoss(B) > 0, 'v1Kapal tidak memengaruhi damage ke Jhonpeace');
    const K = Jd.bersihCfg({ v1Kapal: 99, v3Kapal: -4, skTerdekat: 7 });
    assert(K.v1Kapal === 20 && K.v3Kapal === 0 && K.skTerdekat === 1, 'kenop G6 dibatasi: ' + JSON.stringify([K.v1Kapal, K.v3Kapal, K.skTerdekat]));
  }
  // b. sasaran tenggelam di tengah rangkaian: sambaran berikutnya pindah ke kapal terdekat berikutnya (Jhonpeace)
  {
    const S = siap(); S.ships.push(AI(100, 330, 0, 100)); const k = Core.bySlot(S, 100);      // kapal tenggelam dilepas dari daftar beberapa detik kemudian: pegang acuannya
    const ev = semuaEv(S, 80, { 1: { t: 0, s: 0, k: 1 } });
    assert(!k.hidup && Core.bySlot(S, 1).tenggelamkan === 1 && ev.some((e) => e[0] === 'x' && e[1] === 100 && e[2] === 1), 'kroco tenggelam oleh skill dan dikreditkan');
    const sasar = shEv(ev).map((e) => e[5]);
    assert(JSON.stringify(sasar) === '[100,100,900]', 'sambaran ketiga pindah ke Jhonpeace: ' + JSON.stringify(sasar));
    assert(dmgBoss(S) > 0, 'sambaran terakhir melukai Jhonpeace lewat jalur pengali pertahanan');
  }
  // b2. sasaran satu-satunya tenggelam di sambaran pertama dan tak ada kapal lain dalam jangkauan: sisa sambaran meleset (kejadian "sh" kena=0), Jhonpeace utuh
  {
    const S = siap(); taruh(Core.bySlot(S, 1), 700, 0, 0); S.ships.push(AI(100, 1000, 0, 80)); const k = Core.bySlot(S, 100);
    const ev = semuaEv(S, 80, { 1: { t: 0, s: 0, k: 1 } });
    assert(!k.hidup && dmgBoss(S) === 0, 'kroco tenggelam di sambaran pertama; Jhonpeace di luar jangkauan tak disentuh');
    assert(JSON.stringify(shEv(ev).map((e) => [e[4], e[5]])) === '[[1,100],[0,900],[0,900]]', 'sambaran sisa meleset ke arah Jhonpeace tanpa melukai siapa pun: ' + JSON.stringify(shEv(ev)));
  }
  // c. tak ada kapal dalam jangkauan: skill gagal, tanpa jeda dan tanpa efek
  {
    const S = siap(); taruh(Core.bySlot(S, 1), 700, 0, 0); S.ships.push(AI(100, -900, 0, 700));
    const ev = semuaEv(S, 40, { 1: { t: 0, s: 0, k: 1 } });
    assert(!ev.some((e) => e[0] === 'j' && (e[1] === 'sk' || e[1] === 'sh')) && Core.bySlot(S, 1).sk[0].siap === 0, 'jauh dari semua kapal: tak ada kejadian dan jeda tidak terpakai');
  }
  // d. jarak dihitung tepi ke tepi di mode terdekat, titik tengah di mode G3
  {
    const SA = siap(); taruh(Core.bySlot(SA, 1), 500, 0, 0);      // tepi Jhonpeace 466 <= 480, titik tengah 500 > 480
    const evA = semuaEv(SA, 80, { 1: { t: 0, s: 0, k: 1 } });
    assert(evA.some((e) => e[0] === 'j' && e[1] === 'sk') && dmgBoss(SA) > 0, 'mode terdekat: tepi Jhonpeace dalam jangkauan, skill jalan');
    const SB = siap({ skTerdekat: 0 }); taruh(Core.bySlot(SB, 1), 500, 0, 0);
    const evB = semuaEv(SB, 80, { 1: { t: 0, s: 0, k: 1 } });
    assert(!evB.some((e) => e[0] === 'j' && e[1] === 'sk') && dmgBoss(SB) === 0, 'mode G3: titik tengah 500 > 480, skill ditolak seperti dulu');
  }
  // e. v3 (sekali per laga) ke kapal lain: damage kapal x v3Kapal, tanpa melambatkan Jhonpeace; pemakaian kedua tetap ditolak
  {
    const S = siap(); S.ships.push(AI(100, 330, 0, 700));
    semuaEv(S, 60, { 1: { t: 0, s: 0, k: 3 } });
    assert(Core.bySlot(S, 100).hp === 700 - 88 * 6, 'v3 ke kroco: damage kapal x 6: ' + Core.bySlot(S, 100).hp);
    assert(!boss(S).lambat && !Core.bySlot(S, 100).lambat && dmgBoss(S) === 0, 'sasaran bukan Jhonpeace: tak ada yang melambat, Jhonpeace tidak terluka');
    const sebelum = Core.bySlot(S, 100).hp; semuaEv(S, 60, { 1: { t: 0, s: 0, k: 3 } });
    assert(Core.bySlot(S, 100).hp === sebelum, 'v3 kedua ditolak');
  }
  // f. memilih yang paling dekat, bukan yang pertama dalam daftar; rekan satu tim tidak pernah jadi sasaran
  {
    const S = siap({}, 3); S.ships.push(AI(100, 400, 0, 700)); S.ships.push(AI(101, 300, 30, 700)); taruh(Core.bySlot(S, 2), 262, 6, 0);
    semuaEv(S, 80, { 1: { t: 0, s: 0, k: 1 } });
    assert(Core.bySlot(S, 101).hp === 700 - 264 && Core.bySlot(S, 100).hp === 700 && hpPem(S, 2) === 3250 && dmgBoss(S) === 0, 'hanya kapal musuh terdekat yang kena; rekan di sebelahnya aman');
  }
  // g. tribun hantu bukan sasaran skill
  {
    const S = siap(); const hn = S.ships.filter((x) => x.hantu)[0]; taruh(Core.bySlot(S, 1), hn.x + 30, hn.y, 0);
    const ev = semuaEv(S, 40, { 1: { t: 0, s: 0, k: 1 } });
    assert(hn.hp === 2500 && !ev.some((e) => e[0] === 'j' && e[1] === 'sk'), 'hantu tribun tak dibidik skill; tak ada kapal lain dalam jangkauan: skill gagal tanpa jeda');
  }
  // h. laksamana tenggelam oleh skill: Peti Tribun jatuh, tercatat sebagai tenggelamnya laksamana
  {
    const S = siap(); S.ships.push(AI(700, 330, 0, 500, 'laks')); const lk = Core.bySlot(S, 700);
    const ev = semuaEv(S, 60, { 1: { t: 0, s: 0, k: 3 } });
    assert(!lk.hidup && S.jd.laksKill[1] === 1 && ev.some((e) => e[0] === 'j' && e[1] === 'lk' && e[2] === 700) && ev.some((e) => e[0] === 'j' && e[1] === 'pt'), 'laksamana tenggelam oleh skill: kredit, Peti Tribun, kejadian "lk"');
  }
  // i. Jhonpeace dalam batas lagaMaks tetap dijaga walau skill dipakai terus (kapal lain tak menyedot batas itu)
  {
    const S = siap({ lagaMaks: 100, skillCdKali: 0.1 }); S.ships.push(AI(100, 330, 0, 99999));
    for (let i = 0; i < 400 && !S.over; i++) Core.step(S, { 1: { t: 0, s: 0, k: 1 } }, C.DT);
    assert(dmgBoss(S) === 0 && !S.over, 'sasaran kapal lain: batas damage Jhonpeace tidak terpakai');
  }
}

console.log('jd-skill OK');
