// Ruang (satu laga): mulai tepat waktu, satu masukan per tick, tahan banjir/speedhack, putus-sambung, akhir laga ke DB. Jam disuntikkan.
'use strict';
const { Ruang } = require('../ruang');
const Core = require('../core/sim');
const { C } = Core;
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };

const fakeWs = () => ({ sent: [], closed: null, send(s) { this.sent.push(s); }, close(k, a) { this.closed = [k, a]; },
  pesan(t) { return this.sent.map(s => JSON.parse(s)).filter(m => m.t === t); } });
const dbPalsu = () => ({ hasilDb: [], simpan: [], async simpanHp(id, hp, tick) { this.simpan.push([id, hp, tick]); return {}; },
  async selesai(id, h) { this.hasilDb.push([id, h]); return { ok: true }; } });
const laga = (o) => Object.assign({
  id: 7, mode: 'bebas', seed: 99, mulaiMs: 1000, durasi: 300,
  peserta: [{ slot: 1, pid: 'p1', nama: 'A', tim: 0, bot: false, cfg: {} }, { slot: 2, pid: 'p2', nama: 'B', tim: 1, bot: false, cfg: {} }]
}, o || {});
const tunggu = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };

(async () => {
  // ---- belum mulai: tidak ada simulasi; sesudah mulai: tick berjalan ----
  {
    const db = dbPalsu(), r = new Ruang(laga(), { db }), ws = fakeWs();
    assert(r.slotDariPid('p2') === 2 && r.slotDariPid('x') === null, 'slotDariPid');
    r.sambung(1, ws, 500);
    const hi = ws.pesan('hi')[0];
    assert(hi.you === 1 && hi.laga === 7 && hi.mulaiMs === 1000 && hi.ships.length === 2 && hi.cfg.hp === 3000 && hi.ships[0].hpMaks === 3000, 'pesan hi: ' + JSON.stringify(hi));
    for (let i = 0; i < 10; i++) r.tick(900);
    assert(r.S.tick === 0 && !r.mulai, 'sebelum mulaiMs: tidak ada tick');
    r.tick(1000); assert(r.S.tick === 1, 'tepat mulaiMs: mulai');
  }

  // ---- satu masukan per tick; duplikat dan lompatan ditolak; antrean dibatasi ----
  {
    const r = new Ruang(laga(), { db: dbPalsu() }), ws = fakeWs(); r.sambung(1, ws, 0);
    r.masuk(1, { t: 'in', i: [{ q: 1, s: 1 }, { q: 2, s: 1 }, { q: 3, s: 1 }] }, 0);
    r.masuk(1, { t: 'in', i: [{ q: 2, s: 0 }, { q: 3, s: 0 }] }, 0);          // kiriman bertumpuk: sudah masuk, diabaikan
    assert(r.kl.get(1).antre.length === 3 && r.kl.get(1).lastQ === 3, 'duplikat diabaikan');
    r.masuk(1, { t: 'in', i: [{ q: 9999, s: 0 }] }, 0);
    assert(r.kl.get(1).lastQ === 3, 'lompatan nomor urut ditolak');
    r.tick(5000); assert(r.kl.get(1).ack === 1 && r.kl.get(1).antre.length === 2, 'tick pertama memakai tepat satu masukan');
    r.tick(5000); r.tick(5000); assert(r.kl.get(1).ack === 3, 'urut');
    for (let q = 4; q <= 20; q++) r.masuk(1, { t: 'in', i: [{ q }] }, 0);
    assert(r.kl.get(1).antre.length === 4, 'antrean dibatasi 4 (terlama dibuang)');
  }

  // ---- speedhack: banjir masukan tidak mempercepat kapal ----
  {
    const jujur = new Ruang(laga({ mulaiMs: 0 }), { db: dbPalsu() }), curang = new Ruang(laga({ mulaiMs: 0 }), { db: dbPalsu() });
    jujur.sambung(1, fakeWs(), 0); curang.sambung(1, fakeWs(), 0);
    let q = 0, qc = 0;
    for (let t = 0; t < 100; t++) {                            // 5 dtk
      jujur.masuk(1, { t: 'in', i: [{ q: ++q, s: 1 }] }, t * 50);
      for (let k = 0; k < 2; k++) curang.masuk(1, { t: 'in', i: [{ q: ++qc, s: 1 }, { q: ++qc, s: 1 }, { q: ++qc, s: 1 }] }, t * 50);   // 6x lebih banyak
      jujur.tick(t * 50); curang.tick(t * 50);
    }
    const a = Core.bySlot(jujur.S, 1), c = Core.bySlot(curang.S, 1);
    assert(a.x === c.x && a.y === c.y && a.v === c.v, 'kapal curang tidak lebih cepat: ' + [a.x, a.y, c.x, c.y]);
  }

  // ---- banjir pesan: diputus ----
  {
    const r = new Ruang(laga(), { db: dbPalsu() }); r.sambung(1, fakeWs(), 0);
    let putus = false;
    for (let i = 0; i < 200 && !putus; i++) if (!r.masuk(1, { t: 'in', i: [] }, 5000)) putus = true;
    assert(putus, '>80 pesan/dtk memutus klien');
    assert(r.masuk(1, { t: 'in', i: [] }, 6000) === true, 'jendela detik berikutnya mulai segar');
  }

  // ---- masukan kosong: ulang tanpa menembak; putus: kapal diam tetapi tetap ada; sambung ulang ----
  {
    const r = new Ruang(laga({ mulaiMs: 0 }), { db: dbPalsu() }), ws = fakeWs(); r.sambung(1, ws, 0);
    r.masuk(1, { t: 'in', i: [{ q: 1, t: 1, s: 1, l: 1 }] }, 0);
    r.tick(0);
    assert(r.S.ev.some(e => e[0] === 'f'), 'masukan pertama menembak');
    const a = Core.bySlot(r.S, 1);
    for (let t = 1; t < 60; t++) { r.tick(t * 50); assert(!r.S.ev.some(e => e[0] === 'f' && e[1] === 1), 'masukan diulang tidak menembak lagi'); }
    assert(r.kl.get(1).ack === 1, 'ack tetap pada masukan terakhir yang benar-benar diterima');
    r.putus(1, ws);
    const v0 = a.v; for (let t = 60; t < 200; t++) r.tick(t * 50);
    assert(Math.abs(a.sail - 0.5) < 1e-6 && Math.abs(a.v - 0.5 * a.cfg.vmax) < 0.5 && a.hidup, 'terputus: layar setengah, kemudi lurus, tetap di arena (v0=' + v0 + ')');
    const ws2 = fakeWs(); r.sambung(1, ws2, 9999);
    assert(ws2.pesan('hi').length === 1 && r.jumlahKlien() === 1, 'sambung ulang mendapat hi baru');
    const ws3 = fakeWs(); r.sambung(1, ws3, 10000);
    assert(ws2.closed && ws2.closed[0] === 4001 && r.kl.get(1).ws === ws3, 'sambungan lama ditutup saat sambung dari tempat lain');
    r.putus(1, ws2); assert(r.kl.get(1).ws === ws3, 'putus soket lama tidak melepas soket baru');
  }

  // ---- ping/pong, snapshot 10 Hz dengan ack per kapten ----
  {
    const r = new Ruang(laga({ mulaiMs: 0 }), { db: dbPalsu() }), w1 = fakeWs(), w2 = fakeWs(); r.sambung(1, w1, 0); r.sambung(2, w2, 0);
    r.masuk(1, { t: 'ping', c: 123 }, 77);
    assert(w1.pesan('pong')[0].c === 123 && w1.pesan('pong')[0].s === 77, 'pong');
    r.masuk(1, { t: 'in', i: [{ q: 1 }, { q: 2 }] }, 0);
    for (let t = 0; t < 4; t++) r.tick(t * 50);
    const s1 = w1.pesan('s'), s2 = w2.pesan('s');
    assert(s1.length === 2 && s2.length === 2 && s1[1].k === 4 && s1[1].a === 2 && s2[1].a === 0, 'snapshot tiap 2 tick, ack per penerima: ' + JSON.stringify(s1.map(x => [x.k, x.a])));
    assert(s1[1].sh.length === 2, 'berisi semua kapal');
  }

  // ---- bot server mengemudi dan menembak sendiri (beban nyata; mutu bidikan bukan tujuan) ----
  {
    const db = dbPalsu(), r = new Ruang(laga({ mulaiMs: 0, durasi: 30, peserta: [
      { slot: 1, pid: null, nama: 'Bot 1', tim: 0, bot: true, cfg: {} }, { slot: 2, pid: null, nama: 'Bot 2', tim: 1, bot: true, cfg: {} }] }), { db });
    let t = 0, salvo = 0, selesai = false, jarakMin = 1e9;
    while (!selesai && t < 2000) {
      selesai = r.tick(t * 50); t++;
      salvo += r.S.ev.filter(e => e[0] === 'f').length;
      const [a, b] = r.S.ships; jarakMin = Math.min(jarakMin, Math.hypot(a.x - b.x, a.y - b.y));
    }
    assert(selesai && t === 600 && r.S.over.why === 'waktu', 'laga bot berakhir tepat saat waktu habis (30 dtk = 600 tick): ' + t);
    assert(salvo > 0 && jarakMin < 400, 'bot saling mendekat dan menembak: salvo ' + salvo + ', jarak min ' + jarakMin);
  }

  // ---- akhir laga: tenggelam -> hasil ditulis ke DB sekali, dengan statistik yang cocok ----
  {
    const db = dbPalsu(), r = new Ruang(laga({ mulaiMs: 0 }), { db }), w1 = fakeWs(); r.sambung(1, w1, 0); r.sambung(2, fakeWs(), 0);
    const [a, b2] = r.S.ships;
    a.x = 0; a.y = 0; a.h = 0; a.v = 0; a.sail = 0; b2.x = 0; b2.y = -150; b2.h = 0; b2.v = 0; b2.sail = 0; b2.hp = 100;
    let q = 0, t = 0, selesai = false;
    while (!selesai && t < 400) { r.masuk(1, { t: 'in', i: [{ q: ++q, s: 0, l: 1 }] }, t * 50); r.masuk(2, { t: 'in', i: [{ q, s: 0 }] }, t * 50); selesai = r.tick(t * 50); t++; }
    assert(selesai && r.S.over.why === 'tenggelam' && r.S.over.tim === 0, 'tim 0 menang dengan menenggelamkan lawan');
    await tunggu();
    assert(db.hasilDb.length === 1 && db.hasilDb[0][0] === 7, 'db.selesai dipanggil sekali');
    const h = db.hasilDb[0][1];
    assert(h.peserta.length === 2 && h.timMenang === 0 && h.sebab === 'tenggelam' && h.tick === r.S.tick, 'hasil: ' + JSON.stringify(h));
    const p1 = h.peserta.find(p => p.slot === 1), p2 = h.peserta.find(p => p.slot === 2);
    assert(p1.dmg === 100 && p1.tenggelamkan === 1 && p1.selamat === true && p1.tenggelamMs === null, 'penyerang: ' + JSON.stringify(p1));
    assert(p2.ditahan === 100 && p2.selamat === false && p2.tenggelamMs > 0 && p2.dmg === 0, 'korban: ' + JSON.stringify(p2));
    assert(w1.pesan('akhir').length === 1 && w1.pesan('akhir')[0].hasil.timMenang === 0, 'klien menerima akhir');
    assert(r.tick(99999) === false, 'setelah selesai tak ada tick lagi');
  }

  // ---- penyimpanan berkala dan pembatalan ----
  {
    const db = dbPalsu(), r = new Ruang(laga({ mulaiMs: 0 }), { db }), ws = fakeWs(); r.sambung(1, ws, 0);
    for (let t = 0; t < 205; t++) r.tick(t * 50);
    assert(db.simpan.length === 2 && db.simpan[0][2] === 100 && db.simpan[1][2] === 200, 'simpan_hp tiap 100 tick (5 dtk): ' + JSON.stringify(db.simpan));
    r.hentikan('batal'); assert(ws.pesan('batal').length === 1 && r.selesai && r.batal, 'pembatalan memberi tahu klien');
    assert(r.tick(99999) === false && db.hasilDb.length === 0, 'laga batal tidak menulis hasil');
  }
  console.log('ruang OK');
})();
