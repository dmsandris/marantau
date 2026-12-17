// Ruang untuk laga Bab 4 (mode 'jd'): pesan hi memuat Jhonpeace dan geometri, snapshot memuat bagian jd, HP bos disimpan berkala,
// hasil hanya memuat kapten (bukan bos/kroco/hantu) beserta penghargaan. Jam disuntikkan; tanpa acak di luar bibit laga.
'use strict';
const { Ruang } = require('../ruang');
const Jd = require('../core/jd');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const fakeWs = () => ({ sent: [], send(s) { this.sent.push(s); }, close() {}, pesan(t) { return this.sent.map((s) => JSON.parse(s)).filter((m) => m.t === t); } });
const dbPalsu = () => ({ hasilDb: [], simpan: [], async simpanHp(id, hp, tick) { this.simpan.push([id, hp, tick]); return {}; },
  async selesai(id, h) { this.hasilDb.push([id, h]); return { ok: true }; } });
const laga = (o) => Object.assign({
  id: 11, mode: 'jd', seed: 4242, mulaiMs: 0, durasi: 900, jd: { hpAwal: 5000, hpMaks: 80000, cfg: {} },
  peserta: [{ slot: 1, pid: 'p1', nama: 'Layar Satu', tim: 0, bot: false, peran: '', cfg: { hp: 3500, look: { w: 1 }, kapal: 'Layar Satu' } },
    { slot: 2, pid: 'p2', nama: 'Layar Dua', tim: 0, bot: false, peran: 'sela', cfg: { hp: 3200 } },
    { slot: 3, pid: null, nama: 'Bot 3', tim: 0, bot: true, peran: 'sela', cfg: {} }]
}, o || {});

(async () => {
  const db = dbPalsu(), r = new Ruang(laga(), { db }), ws = fakeWs(), ws2 = fakeWs();
  assert(r.jd === true, 'ruang mengenali mode jd');
  r.sambung(1, ws, 0); r.sambung(2, ws2, 0);
  const hi = ws.pesan('hi')[0];
  assert(hi.jd && hi.jd.hpMaks === 80000 && hi.jd.hpAwal === 5000 && hi.jd.pilar.length === 8 && hi.jd.zona.length === 6 && hi.jd.buka === 8, 'hi.jd: ' + JSON.stringify(hi.jd));
  const bos = hi.ships.find((s) => s.slot === 900);
  assert(bos && bos.tim === 1 && bos.jenis === 'boss' && bos.hpMaks === 80000 && bos.r === Jd.BOS_R, 'meta bos: ' + JSON.stringify(bos));
  assert(hi.ships.filter((s) => s.jenis === 'hantu').length === 6, 'enam hantu tribun di meta');
  const k1 = hi.ships.find((s) => s.slot === 1), k2 = hi.ships.find((s) => s.slot === 2);
  assert(k1.tim === 0 && k1.look && k1.look.w === 1 && k1.hpMaks === 3500 && k2.peran === 'sela', 'meta kapten: rupa dan peran dikirim');
  assert(k1.kapal === 'Layar Satu' && k2.kapal === undefined, 'meta kapten: nama kapal dikirim bila ada (sapaan S6)');
  assert(hi.ships.filter((s) => s.tim === 0).length === 3, 'semua kapten tim 0 (bot ikut tim 0)');

  for (let i = 0; i < 100; i++) r.tick(i * 50);                        // 5 dtk: pembukaan 8 dtk, bos tak terluka
  const sn = ws.pesan('s'), akhir = sn[sn.length - 1];
  assert(sn.length >= 45 && akhir.jd && akhir.jd.ph.length === 8 && akhir.jd.f === 3 && akhir.jd.so === 0 && akhir.jd.z === 495, 'snapshot memuat jd (HP awal 6% -> Fase 3, zona 0,55): ' + JSON.stringify(akhir.jd));
  assert(akhir.sh.some((x) => x[0] === 900) && akhir.sh.length >= 3 + 1 + 6, 'snapshot memuat bos dan hantu');
  assert(db.simpan.length >= 1 && db.simpan[0][0] === 11 && db.simpan[0][1] === 5000, 'HP bos disimpan ke DB tiap 100 tick: ' + JSON.stringify(db.simpan));
  assert(Math.max.apply(null, db.simpan.map((x) => x[1])) <= 5000, 'HP yang disimpan tak melebihi HP awal');

  // bos tumbang -> laga selesai dengan hasil memuat kapten saja
  r.S.jd.boss.hp = 0; r.S.jd.boss.hidup = false;                    // meniru bos tenggelam
  for (let i = 100; i < 104; i++) r.tick(i * 50);
  assert(r.selesai === true, 'laga selesai saat bos tumbang');
  await Promise.resolve(); await Promise.resolve();
  assert(db.hasilDb.length === 1, 'hasil dikirim ke DB sekali');
  const h = db.hasilDb[0][1];
  assert(h.sebab === 'menang' && h.timMenang === 0 && h.jd && h.jd.bossHpAkhir === 0 && h.jd.bossHpAwal === 5000 && h.jd.hpMaks === 80000, 'hasil jd: ' + JSON.stringify(h.jd));
  assert(h.peserta.length === 3 && h.peserta.every((p) => p.slot >= 1 && p.slot <= 3), 'peserta hasil hanya kapten: ' + JSON.stringify(h.peserta.map((p) => p.slot)));
  assert(h.jd.penghargaan && h.jd.penghargaan.tribun !== undefined, 'penghargaan ada');
  assert(!/hadiah|gold|keping/i.test(JSON.stringify(h)), 'hasil tanpa teks hadiah');
  assert(ws.pesan('akhir').length === 1, 'klien menerima pesan akhir');

  // laga bebas tidak terpengaruh: tanpa bagian jd
  const r2 = new Ruang({ id: 12, mode: 'bebas', seed: 1, mulaiMs: 0, durasi: 300, peserta: [{ slot: 1, pid: 'a', nama: 'A', tim: 0, bot: false, cfg: {} }, { slot: 2, pid: 'b', nama: 'B', tim: 1, bot: false, cfg: {} }] }, { db: dbPalsu() });
  const w3 = fakeWs(); r2.sambung(1, w3, 0); for (let i = 0; i < 4; i++) r2.tick(i * 50);
  assert(w3.pesan('hi')[0].jd === null && w3.pesan('s').every((m) => m.jd === undefined), 'laga bebas: tanpa data jd');
  console.log('ruang-jd OK');
})();
