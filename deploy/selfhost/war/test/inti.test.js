// Inti simulasi: deterministik, pagar masukan, laju tembak, damage, akhir laga. Tanpa jam dan tanpa acak selain bibit tetap.
'use strict';
const Core = require('../core/sim');
const { C } = Core;
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const dua = (seed, cfg) => Core.buat(seed, [
  { slot: 1, tim: 0, nama: 'A', cfg }, { slot: 2, tim: 1, nama: 'B', cfg }], 300);
const diam = (sh, x, y, h) => { sh.x = x; sh.y = y; sh.h = h; sh.v = 0; sh.sail = 0; };

// ---- determinisme: bibit sama -> hasil sama persis; bibit lain -> sebaran peluru beda ----
function jalan(seed) {
  const S = Core.buat(seed, [1, 2, 3, 4].map(i => ({ slot: i, tim: i % 2, nama: 'K' + i })), 300);
  for (let t = 0; t < 400; t++) {
    const inp = {};
    for (let i = 1; i <= 4; i++) inp[i] = { t: Math.sin((t + i * 7) / 15), s: 1, l: t % 13 === i, r: t % 17 === i };
    Core.step(S, inp, C.DT);
  }
  return JSON.stringify(Core.potret(S, 0)) + '|' + S.ships.map(s => s.dmg + ',' + s.hp).join(';');
}
assert(jalan(42) === jalan(42), 'bibit sama -> hasil identik');
assert(jalan(42) !== jalan(43), 'bibit beda -> hasil beda');

// ---- masukan dibersihkan ----
let b = Core.bersih({ t: 1e9, s: -5, q: 1e12, l: 'ya', x: 99999, y: 5, hp: 1e9 });
assert(b.t === 1 && b.s === 0 && b.l === true && b.r === false && !('x' in b) && !('hp' in b), 'masukan dibatasi: ' + JSON.stringify(b));
b = Core.bersih({ t: NaN, s: Infinity }); assert(b.t === 0 && b.s === 0, 'NaN/Infinity -> 0');
b = Core.bersih(null); assert(b.t === 0 && b.s === 0 && b.l === false, 'null aman');
const cf = Core.cfgBersih({ hp: 1e9, dmg: 1e9, vmax: 1e6, turn: -3, reload: 0, ammo: -5 });
assert(cf.hp <= 20000 && cf.dmg <= 2000 && cf.vmax <= 120 && cf.turn >= 0.2 && cf.reload >= 0.5 && cf.ammo >= 0, 'stat dipagari: ' + JSON.stringify(cf));

// ---- gerak: kecepatan dan laju belok dibatasi stat; arena membatasi posisi ----
{
  const S = dua(1), a = S.ships[0], cfg = a.cfg;
  diam(S.ships[1], 0, -800, 0);
  let vmaks = 0, dh = 0, hPrev = a.h;
  for (let t = 0; t < 1200; t++) {            // 60 dtk, layar penuh, belok penuh
    Core.step(S, { 1: { t: 1, s: 1 }, 2: { t: 0, s: 0 } }, C.DT);
    vmaks = Math.max(vmaks, a.v); dh = Math.max(dh, Math.abs(Core.wrap(a.h - hPrev))); hPrev = a.h;
    assert(Math.hypot(a.x, a.y) <= C.ARENA_R, 'tetap di dalam arena');
  }
  assert(vmaks <= cfg.vmax + 1e-9, 'kecepatan <= vmax: ' + vmaks);
  assert(dh <= cfg.turn * C.DT + 1e-9, 'laju belok per tick dibatasi: ' + dh);
}
{
  const S = dua(1), a = S.ships[0]; diam(S.ships[1], 0, 0, 0); S.ships[1].x = 850; S.ships[1].y = 0;
  a.h = 0; a.x = -100; a.y = 0;
  for (let t = 0; t < 2000; t++) Core.step(S, { 1: { t: 0, s: 1 } }, C.DT);   // lurus terus ke tepi
  assert(Math.hypot(a.x, a.y) <= C.ARENA_R - C.SHIP_R + 1e-6, 'dipaksa berhenti di tepi arena');
}

// ---- laju tembak: tahan tombol tembak 10 dtk -> salvo sesuai reload, bukan tiap tick ----
{
  const S = dua(5), a = S.ships[0]; diam(a, 0, 0, 0); diam(S.ships[1], 0, 800, 0);
  let salvo = 0;
  for (let t = 0; t < 200; t++) {            // 10 dtk
    Core.step(S, { 1: { t: 0, s: 0, l: true, r: false }, 2: { s: 0 } }, C.DT);
    salvo += S.ev.filter(e => e[0] === 'f' && e[1] === 1).length;
  }
  assert(salvo === 4, 'reload 2,6 dtk: salvo kiri dalam 10 dtk = 4, dapat ' + salvo);
  assert(a.ammo === a.cfg.ammo - 4, 'amunisi berkurang per salvo');
}
{
  const S = Core.buat(5, [{ slot: 1, tim: 0, cfg: { ammo: 2 } }, { slot: 2, tim: 1 }], 300);
  diam(S.ships[0], 0, 0, 0); diam(S.ships[1], 0, 800, 0);
  let salvo = 0;
  for (let t = 0; t < 400; t++) { Core.step(S, { 1: { s: 0, l: true, r: true } }, C.DT); salvo += S.ev.filter(e => e[0] === 'f').length; }
  assert(salvo === 2, 'amunisi habis: hanya 2 salvo, dapat ' + salvo);
}

// ---- damage dan tenggelam ----
{
  const S = dua(1, { hp: 3000, dmg: 88 }), a = S.ships[0], t2 = S.ships[1];
  diam(a, 0, 0, 0); diam(t2, 0, -150, 0);       // sisi kiri (h - 90 derajat) menghadap -y
  let tembakan = 0;
  for (let t = 0; t < 400 && !S.over; t++) {
    Core.step(S, { 1: { s: 0, l: true, r: false }, 2: { s: 0 } }, C.DT);
    tembakan += S.ev.filter(e => e[0] === 'h').length;
  }
  assert(tembakan > 0, 'ada peluru kena');
  assert(Math.abs(a.dmg - (3000 - t2.hp)) < 1e-9 && a.dmg === t2.kena, 'dmg penyerang = HP yang hilang: ' + a.dmg + ' vs ' + (3000 - t2.hp));
  assert(a.dmg % 88 === 0, 'tiap peluru 88 damage');
  assert(a.kena === 0, 'penyerang tak terkena');
}
{
  const S = dua(1, { hp: 3000, dmg: 88 }), a = S.ships[0], t2 = S.ships[1];
  diam(a, 0, 0, 0); diam(t2, 0, -150, 0); t2.hp = 100;     // dua kena
  for (let t = 0; t < 400 && !S.over; t++) Core.step(S, { 1: { s: 0, l: true }, 2: { s: 0 } }, C.DT);
  assert(S.over && S.over.tim === 0 && S.over.why === 'tenggelam', 'tim 0 menang: ' + JSON.stringify(S.over));
  assert(t2.hidup === false && t2.hp === 0 && t2.tenggelamTick > 0 && a.tenggelamkan === 1, 'lawan tenggelam, dihitung ke penyerang');
  assert(a.dmg === 100, 'dmg dipotong sisa HP (efektif), bukan nominal peluru: ' + a.dmg);
  const tick = S.tick; Core.step(S, {}, C.DT); assert(S.tick === tick, 'laga selesai: step tak maju');
}
{
  // peluru satu tim tidak melukai rekan
  const S = Core.buat(1, [{ slot: 1, tim: 0 }, { slot: 2, tim: 0 }, { slot: 3, tim: 1 }], 300);
  diam(S.ships[0], 0, 0, 0); diam(S.ships[1], 0, -150, 0); diam(S.ships[2], 800, 800, 0);
  for (let t = 0; t < 300; t++) Core.step(S, { 1: { s: 0, l: true }, 2: { s: 0 }, 3: { s: 0 } }, C.DT);
  assert(S.ships[1].hp === S.ships[1].cfg.hp && S.ships[0].dmg === 0, 'tembakan ke rekan tidak melukai');
}

// ---- akhir karena waktu: menang = sisa HP tim terbesar; seri = -1 ----
{
  const S = Core.buat(1, [{ slot: 1, tim: 0 }, { slot: 2, tim: 1 }], 1);   // durasi 1 dtk = 20 tick
  diam(S.ships[0], 0, 0, 0); diam(S.ships[1], 600, 600, 0); S.ships[1].hp = 2000;
  for (let t = 0; t < 40 && !S.over; t++) Core.step(S, { 1: { s: 0 }, 2: { s: 0 } }, C.DT);
  assert(S.over && S.over.why === 'waktu' && S.over.tim === 0 && S.tick === 20, 'waktu habis: tim dengan HP lebih besar menang: ' + JSON.stringify(S.over));
  const S2 = Core.buat(1, [{ slot: 1, tim: 0 }, { slot: 2, tim: 1 }], 1);
  diam(S2.ships[0], 0, 0, 0); diam(S2.ships[1], 600, 600, 0);
  for (let t = 0; t < 40 && !S2.over; t++) Core.step(S2, { 1: { s: 0 }, 2: { s: 0 } }, C.DT);
  assert(S2.over && S2.over.tim === -1, 'HP sama -> seri');
}

// ---- potret ringkas dan bisa di-JSON ----
{
  const S = dua(1); const p = Core.potret(S, 7);
  assert(p.t === 's' && p.k === 0 && p.a === 7 && p.sh.length === 2 && p.sh[0].length === 11, 'bentuk potret');
  assert(JSON.stringify(p).length < 400, 'potret kecil');
}
console.log('inti OK');
