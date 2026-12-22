// War of Captains (Laga Bebas 5 vs 5): keahlian Peran, pilar, Kabut Menyempit, syarat menang, keluar/terputus. Murni, bibit tetap.
'use strict';
const Core = require('../core/sim');
const Wb = require('../core/wb');
const { Klien } = require('../core/klien');
const { Ruang } = require('../ruang');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const DT = Core.C.DT, D = (dtk) => Math.round(dtk / DT);

const cfg = (o) => Object.assign({ hp: 3000, dmg: 100, vmax: 55, turn: 0.9, reload: 2.6, ammo: 600, wb: {} }, o || {});
const kapten = (slot, tim, peran, o) => ({ slot, tim, nama: 'K' + slot, bot: false, peran, cfg: cfg(o) });
const buat = (ps, durasi) => Wb.buat(5, ps, durasi || 900);
const diam = { t: 0, s: 0, l: false, r: false };
const taruh = (S, slot, x, y, h) => { const s = Core.bySlot(S, slot); s.x = x; s.y = y; s.h = h || 0; s.v = 0; return s; };
const jalan = (S, n, inp) => { const ev = []; for (let i = 0; i < n; i++) { Core.step(S, inp || {}, DT); ev.push(...S.ev); } return ev; };

// ---- Peran dan keahlian ----
{
  const S = buat([kapten(1, 0, 'penggempur'), kapten(2, 0, 'pemburu'), kapten(3, 0, 'benteng'), kapten(4, 0, 'rawat'), kapten(5, 0, 'ngawur'), kapten(6, 1, 'benteng')]);
  assert(S.ships.map((s) => s.peran).join() === 'penggempur,pemburu,benteng,rawat,penggempur,benteng', 'peran tak dikenal jadi penggempur');
  assert(S.rint.length === 8, '8 pilar');

  // Tambal Armada: kawan dalam radius + diri sendiri, tidak melewati HP penuh, tidak menyentuh lawan atau kawan yang jauh
  const r = taruh(S, 4, 0, 0); taruh(S, 1, 100, 0); taruh(S, 2, 0, 700); taruh(S, 3, -100, 0); taruh(S, 6, 0, 100);
  r.hp = 2000; Core.bySlot(S, 1).hp = 1000; Core.bySlot(S, 2).hp = 1000; Core.bySlot(S, 3).hp = 2900; Core.bySlot(S, 6).hp = 1000;
  let ev = jalan(S, 1, { 4: Object.assign({ k: 1 }, diam) });
  assert(r.hp === 2600 && Core.bySlot(S, 1).hp === 1600, 'sembuh +600');
  assert(Core.bySlot(S, 3).hp === 3000 && Core.bySlot(S, 2).hp === 1000 && Core.bySlot(S, 6).hp === 1000, 'batas penuh, jauh, dan lawan tidak ikut');
  assert(r.sembuh === 600 + 600 + 100, 'penyembuhan tercatat: ' + r.sembuh);
  assert(ev.some((e) => e[0] === 'j' && e[1] === 'pk' && e[2] === 4), 'kejadian keahlian');
  assert(Wb.sisaSkill(S, r)[0] === 35, 'jeda 35 dtk: ' + Wb.sisaSkill(S, r));
  jalan(S, 1, { 4: Object.assign({ k: 1 }, diam) });
  assert(r.sembuh === 1300, 'selama jeda, tidak bisa dipakai lagi');

  // Lambung Besi: damage diterima 50% selama 5 dtk
  const b = taruh(S, 6, 0, 100); b.hp = 3000;
  jalan(S, 1, { 6: Object.assign({ k: 1 }, diam) });
  S.bullets.push({ x: b.x, y: b.y - 5, vx: 0, vy: 100, life: 1, own: 1, tim: 0, dmg: 100 });
  jalan(S, 1);
  assert(b.hp === 2950, 'Lambung Besi: ' + b.hp);
  jalan(S, D(5));
  taruh(S, 6, 0, 100); S.bullets.push({ x: b.x, y: b.y - 5, vx: 0, vy: 100, life: 1, own: 1, tim: 0, dmg: 100 });
  jalan(S, 1);
  assert(b.hp === 2850, 'efek habis: ' + b.hp);
}
{
  // Salvo Ganda: satu tembakan sesudah keahlian diikuti salvo kedua, tanpa biaya peluru tambahan
  const S = buat([kapten(1, 0, 'penggempur'), kapten(2, 1, 'benteng')]);
  const a = taruh(S, 1, 0, 0); taruh(S, 2, 0, 600);
  let ev = jalan(S, D(1), { 1: { t: 0, s: 0, k: 1, l: true } });
  assert(ev.filter((e) => e[0] === 'f' && e[1] === 1).length === 2 && a.ammo === 599, 'dua salvo, satu peluru: ' + a.ammo);
  ev = jalan(S, D(3), { 1: { t: 0, s: 0, l: true } });
  assert(ev.filter((e) => e[0] === 'f' && e[1] === 1).length === 1, 'tembakan berikutnya biasa');
}
{
  // Layar Angin: lebih cepat selama 4 dtk; prediksi klien mengikuti
  const S = buat([kapten(1, 0, 'pemburu', { vmax: 60 }), kapten(2, 1, 'benteng')]);
  const a = taruh(S, 1, -700, 0, 0), penuh = { t: 0, s: 1 };
  jalan(S, D(3), { 1: penuh });
  const biasa = a.v;
  jalan(S, D(2), { 1: Object.assign({ k: 1 }, penuh) });
  assert(a.v > biasa * 1.3 && Wb.potret(S).ef.some((e) => e[0] === 1 && e[2] > 1.9), 'laju naik: ' + [biasa, a.v]);
  const kl = new Klien({ you: 1, ships: [{ slot: 1, tim: 0 }, { slot: 2, tim: 1 }], cfg: a.cfg, wb: { pilar: S.rint } });
  const p = Core.potret(S, 0);
  kl.terima({ t: 's', k: S.tick, a: 0, sh: p.sh, b: p.b, ev: [], wb: Wb.potret(S) }, 0);
  assert(kl.own.kencang > 1.9 && kl.wbSnap.z === 900, 'klien memakai Layar Angin untuk prediksi: ' + kl.own.kencang);
  jalan(S, D(3), { 1: penuh });
  assert(!a.kencang && !Wb.potret(S).ef.length, 'efek habis');
  // jangkauan Pemburu: peluru hidup 1,3x
  const J = buat([kapten(1, 0, 'pemburu', { jk: 1.3 }), kapten(2, 1, 'benteng', { jk: 9 })]);
  assert(Core.bySlot(J, 1).cfg.jk === 1.3 && Core.bySlot(J, 2).cfg.jk === 2, 'pengali jangkauan dibatasi');
}

// ---- pilar menahan peluru ----
{
  const S = buat([kapten(1, 0, 'penggempur'), kapten(2, 1, 'benteng')]);
  const [px, py] = Wb.posPilar(0), ux = px / 330, uy = py / 330;
  const sasaran = taruh(S, 2, px + ux * 60, py + uy * 60); taruh(S, 1, 0, 0);
  S.bullets.push({ x: px - ux * 40, y: py - uy * 40, vx: ux * 260, vy: uy * 260, life: 1.4, own: 1, tim: 0, dmg: 100 });
  jalan(S, D(0.6));
  assert(sasaran.hp === 3000 && S.bullets.length === 0, 'peluru tertahan pilar');
}

// ---- Kabut Menyempit ----
{
  const c = Wb.bersihCfg({});
  assert(Wb.kabutR(c, 900, D(599)) === 900 && Wb.kabutR(c, 900, D(720)) === 550 && Wb.kabutR(c, 900, D(840)) === 200 && Wb.kabutR(c, 900, D(899)) === 200, 'jari-jari kabut');
  const S = buat([kapten(1, 0, 'penggempur'), kapten(2, 1, 'benteng')], 900);
  taruh(S, 1, 0, 0); const luar = taruh(S, 2, 0, 700);
  S.tick = D(850); jalan(S, D(10));
  assert(Math.abs(luar.hp - (3000 - 900)) < 10 && Core.bySlot(S, 1).hp === 3000, 'HP terkuras 3%/dtk di luar kabut: ' + luar.hp);
}

// ---- menang, seri, bantuan ----
{
  const S = buat([kapten(1, 0, 'penggempur'), kapten(2, 0, 'pemburu'), kapten(3, 1, 'benteng')]);
  taruh(S, 1, -200, 0); taruh(S, 2, -200, 200); const k = taruh(S, 3, 0, 0); k.hp = 150;
  S.bullets.push({ x: 0, y: -5, vx: 0, vy: 100, life: 1, own: 2, tim: 0, dmg: 100 });
  jalan(S, 1);
  S.bullets.push({ x: 0, y: -5, vx: 0, vy: 100, life: 1, own: 1, tim: 0, dmg: 100 });
  jalan(S, 1);
  assert(!k.hidup && Core.bySlot(S, 1).tenggelamkan === 1 && Core.bySlot(S, 2).bantu === 1 && Core.bySlot(S, 1).bantu === 0, 'penenggelam dan bantuan');
  assert(S.over && S.over.tim === 0 && S.over.why === 'tenggelam', 'semua lawan tenggelam');

  const akhir = (atur) => { const X = buat([kapten(1, 0, 'penggempur'), kapten(2, 0, 'pemburu'), kapten(3, 1, 'benteng'), kapten(4, 1, 'rawat')], 60); atur(X, (n) => Core.bySlot(X, n)); X.tick = D(60) - 1; jalan(X, 1); return X.over; };
  assert(akhir((X, s) => { s(4).hidup = false; s(3).hp = 3000; s(1).hp = 10; s(2).hp = 10; }).tim === 0, 'waktu habis: kapal hidup dulu');
  assert(akhir((X, s) => { s(3).hp = 1000; }).tim === 0, 'lalu sisa HP');
  assert(akhir((X, s) => { s(3).dmg = 50; }).tim === 1, 'lalu damage');
  const seri = akhir(() => {});
  assert(seri.tim === -1 && seri.why === 'waktu', 'sama semua: seri');
}

// ---- ruang: hi, snapshot, keluar, terputus, hasil ----
{
  const fakeWs = () => ({ sent: [], send(s) { this.sent.push(s); }, close() {}, pesan(t) { return this.sent.map((s) => JSON.parse(s)).filter((m) => m.t === t); } });
  const db = { hasil: [], async simpanHp() {}, async selesai(id, h) { this.hasil.push(h); return { ok: true }; } };
  const r = new Ruang({ id: 9, mode: 'bebas', seed: 3, mulaiMs: 0, durasi: 900, peserta: [1, 2, 3, 4].map((n) => ({ slot: n, pid: 'p' + n, nama: 'K' + n, tim: n <= 2 ? 0 : 1, bot: false, peran: n === 4 ? 'rawat' : 'benteng', cfg: cfg() })) }, { db });
  const w = [null, fakeWs(), fakeWs(), fakeWs(), fakeWs()];
  for (let n = 1; n <= 4; n++) r.sambung(n, w[n], 0);
  const hi = w[1].pesan('hi')[0];
  assert(r.wb && hi.wb.pilar.length === 8 && hi.wb.cd.rawat === 35 && hi.ships[3].peran === 'rawat', 'hi memuat Peran dan pilar');
  let t = 0;
  const maju = (dtk) => { for (let i = 0; i < D(dtk); i++) { t += 50; r.tick(t); } };
  maju(1);
  const s = w[1].pesan('s').pop();
  assert(s.wb.z === 900 && s.sk[0] === 0, 'snapshot memuat kabut dan jeda sendiri');
  r.masuk(3, { t: 'keluar' }, t);
  maju(0.2);
  assert(!Core.bySlot(r.S, 3).hidup && w[1].pesan('s').some((m) => m.ev.some((e) => e[0] === 'x' && e[1] === 3)), 'keluar sengaja: tenggelam dan tersiar');
  r.putus(2, w[2]);
  maju(40);
  assert(Core.bySlot(r.S, 2).hidup, 'terputus < 60 dtk: masih berlayar');
  r.sambung(2, w[2], t); maju(1); r.putus(2, w[2]); maju(59);
  assert(Core.bySlot(r.S, 2).hidup, 'kembali: hitungan diulang');
  maju(2);
  assert(!Core.bySlot(r.S, 2).hidup, 'terputus > 60 dtk: tenggelam');
  r.masuk(1, { t: 'keluar' }, t); maju(0.2);
  assert(r.selesai && r.hasil.timMenang === 1, 'tim habis: lawan menang');
  const h = (n) => r.hasil.peserta.find((p) => p.slot === n);
  assert(h(3).keluar && h(1).keluar && !h(2).keluar && h(4).peran === 'rawat' && h(4).bantu === 0 && r.hasil.wb.hidup.join() === '0,1', 'hasil: ' + JSON.stringify(r.hasil));
}

// ---- laga biasa (tanpa cfg.wb) tidak berubah ----
{
  const r = new Ruang({ id: 1, mode: 'bebas', seed: 1, mulaiMs: 0, durasi: 300, peserta: [{ slot: 1, pid: 'a', nama: 'A', tim: 0, bot: false, cfg: {} }, { slot: 2, pid: 'b', nama: 'B', tim: 1, bot: false, cfg: {} }] }, { db: {} });
  assert(!r.wb && r.infoWb() === null && !r.S.hook && !r.S.rint, 'tanpa Peran: tanpa pilar dan hook');
}

console.log('wb OK');
