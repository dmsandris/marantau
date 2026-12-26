/* Server Gelanggang · jaringan sisi klien (prediksi, rekonsiliasi, interpolasi). Murni: jam disuntikkan lewat argumen.
 * Dipakai peramban (window.WarKlien, lewat tools/sync-gelanggang.js) dan klien bot uji beban (tools/war-beban.js).
 *   - masukan(inp)  : dipanggil 20x/dtk; memajukan kapal sendiri lokal dengan inti yang sama dengan server, mengembalikan pesan kirim
 *                     (3 masukan terakhir bertumpuk, supaya kehilangan paket tidak membuat server kehabisan masukan).
 *   - terima(msg, nowMs): snapshot 10 Hz -> rekonsiliasi (reset ke posisi resmi + putar ulang masukan yang belum di-ack).
 *   - lihat(nowMs)  : pandangan untuk digambar; kapal lain diinterpolasi di belakang waktu server. Jaraknya (buffer jitter) menyesuaikan
 *                     jaringan: minimal 2 tick (100 ms), naik bila snapshot datang tak rata supaya kapal lawan jarang "ditebak" lalu meloncat.
 *   Bab 4 (laga Jhonpeace): snapshot membawa m.jd (zona, Sorotan, pilar, peti); pilar yang masih berdiri menjadi rintangan prediksi
 *   (WarJd.rintDari, kode yang sama dengan server); kapal AI (bos, kroco, hantu) mendapat jenis dan radius dari meta atau WarJd.jenis.
 */
(function (root, fac) {
  if (typeof module === 'object' && module.exports) module.exports = fac(require('./sim'), require('./jd'));
  else root.WarKlien = fac(root.WarCore, root.WarJd);
})(typeof self !== 'undefined' ? self : this, function (Core, Jd) {
  'use strict';
  var C = Core.C, TICK_MS = C.DT * 1000, LOMPAT = 60;
  // buffer jitter kapal lain (dalam tick): lantai 2 (100 ms), atap 8 (400 ms); naik cepat, turun pelan supaya gerak tidak terasa mulur
  var INTERP_MIN_WB = 1.5;   // 75 ms
  var INTERP_MIN = 2, INTERP_MAKS = 8, INTERP_CADANGAN = 0.5, INTERP_NAIK = 3, INTERP_TURUN = 0.6, JENDELA_MS = 6000;

  function Klien(opt) {
    this.you = opt.you;
    this.meta = {};
    for (var i = 0; i < opt.ships.length; i++) this.meta[opt.ships[i].slot] = opt.ships[i];
    this.jdInfo = opt.jd || null;                                   // {hpMaks, hpAwal, zona[], pilar[[x,y,r]], buka, lagaMaks} (hanya laga Bab 4)
    this.rint = this.jdInfo ? this.jdInfo.pilar : null;
    this.jdSnap = null; this.skSisa = null; this.wbSnap = null;
    if (opt.wb && opt.wb.pilar) this.rint = opt.wb.pilar;
    this.cfg = Core.cfgBersih(opt.cfg);
    this.own = null;
    this.seq = 0; this.ack = 0; this.pending = [];
    this.buf = [];
    this.offs = [];
    this.off = null;
    this.lastK = null; this.gaps = []; this.gap = 2;     // jarak antar snapshot (tick)
    this.interpMin = opt.wb ? INTERP_MIN_WB : INTERP_MIN;          // Laga Bebas menerima snapshot 20 Hz: buffer boleh lebih pendek
    this.interpTarget = this.interpMin; this.interpAct = null;
    this.viewOff = { x: 0, y: 0 };
    this.lastLihat = null;
    this.evq = [];
    this.stat = { snap: 0, n: 0, lompat: 0, maks: 0, corr: [], terlambat: 0, frame: 0, ekstra: 0 };
  }

  function langkah(sh, inp, rint) {
    Core.stepShip(sh, inp, C.DT, rint);
    if (inp.l && sh.rl0 <= 0 && sh.ammo > 0) { sh.rl0 = sh.cfg.reload; sh.ammo -= 1; }
    if (inp.r && sh.rl1 <= 0 && sh.ammo > 0) { sh.rl1 = sh.cfg.reload; sh.ammo -= 1; }
  }

  Klien.prototype.masukan = function (inp) {
    if (!this.own) return null;
    var bi = Core.bersih(inp); bi.q = ++this.seq;
    if (this.own.hidup) langkah(this.own, bi, this.rint);
    this.pending.push(bi);
    if (this.pending.length > 60) this.pending.shift();
    var n = this.pending.length, kirim = this.pending.slice(Math.max(0, n - 3)).map(function (p) {
      var it = { q: p.q, t: p.t, s: p.s, l: p.l ? 1 : 0, r: p.r ? 1 : 0 };
      if (p.o) it.o = 1;                                            // oper Sorotan (Bab 4)
      if (p.a) it.a = p.a;                                          // jenis peluru 1 Rantai / 2 Anggur (Bab 4 dengan JdGrandOn)
      if (p.k) it.k = p.k;                                          // slot skill yang ditekan (1-3), hanya pemilik; server yang memutuskan sah atau tidak
      return it;
    });
    return { t: 'in', i: kirim };
  };

  Klien.prototype.terima = function (m, nowMs) {
    if (m.t !== 's') return;
    if (m.sk) this.skSisa = m.sk;                                   // sisa jeda skill sendiri (dtk), hanya ada bila punya skill
    var peta = {}, i;
    for (i = 0; i < m.sh.length; i++) {
      peta[m.sh[i][0]] = m.sh[i];
      if (!this.meta[m.sh[i][0]] && Jd) {                           // kapal AI yang muncul di tengah laga (kroco): meta dari jenis
        var jn = Jd.jenis(m.sh[i][0]);
        this.meta[m.sh[i][0]] = { slot: m.sh[i][0], tim: jn === 'kapten' ? 0 : 1, nama: jn === 'kroco' ? 'Kroco' : jn === 'laks' ? ((Jd.LAKS && Jd.LAKS[m.sh[i][0] - Jd.SLOT.LAKS] || {}).nama || 'Laksamana') : jn, bot: true, hpMaks: m.sh[i][6], jenis: jn };
      }
    }
    if (m.wb) this.wbSnap = m.wb;
    if (m.jd) { this.jdSnap = m.jd; if (Jd && m.jd.ph) this.rint = Jd.rintDari(m.jd.ph); }
    this.buf.push({ k: m.k, sh: peta, b: m.b, jd: m.jd || null });
    if (m.ev && m.ev.length) { for (i = 0; i < m.ev.length; i++) this.evq.push(m.ev[i]); if (this.evq.length > 200) this.evq.splice(0, this.evq.length - 200); }
    if (this.buf.length > 20) this.buf.shift();
    this.offs.push({ t: nowMs, o: nowMs - m.k * TICK_MS });
    while (this.offs.length > 1 && (nowMs - this.offs[0].t > JENDELA_MS || this.offs.length > 160)) this.offs.shift();
    var mn = this.offs[0].o; for (i = 1; i < this.offs.length; i++) if (this.offs[i].o < mn) mn = this.offs[i].o;
    this.off = mn;
    // buffer jitter: satu jarak snapshot + keterlambatan p80 di atas pengiriman tercepat + cadangan setengah tick
    if (this.lastK !== null && m.k > this.lastK) { this.gaps.push(m.k - this.lastK); if (this.gaps.length > 8) this.gaps.shift(); }
    this.lastK = m.k;
    var g = this.gaps.length ? this.gaps[0] : 2; for (i = 1; i < this.gaps.length; i++) if (this.gaps[i] < g) g = this.gaps[i];
    this.gap = g;
    var lambat = this.offs.map(function (x) { return x.o - mn; }).sort(function (a, b) { return a - b; });
    var p80 = lambat[Math.floor((lambat.length - 1) * 0.8)];
    this.interpTarget = Core.clamp(g + INTERP_CADANGAN + p80 / TICK_MS, this.interpMin, INTERP_MAKS);
    var me = peta[this.you];
    if (!me) return;
    var lama = this.own, hid = !!me[9];
    var baru = {
      cfg: this.cfg, slot: this.you, x: me[1], y: me[2], h: me[3], v: me[4], sail: me[5], hp: me[6], rl0: me[7], rl1: me[8],
      hidup: hid, ammo: me[10]
    };
    if (m.wb) for (i = 0; i < m.wb.ef.length; i++) if (m.wb.ef[i][0] === this.you && m.wb.ef[i][2] > 0) { baru.kencang = m.wb.ef[i][2]; baru.kencangK = (lama && lama.kencangK) || 1.6; }
    if (m.wb && m.wb.ik) for (i = 0; i < m.wb.ik.length; i++) if (m.wb.ik[i][0] === this.you) baru.ikat = m.wb.ik[i][1];   // terikat: prediksi ikut diam
    this.ack = m.a;
    while (this.pending.length && this.pending[0].q <= this.ack) this.pending.shift();
    if (hid) for (i = 0; i < this.pending.length; i++) langkah(baru, this.pending[i], this.rint);
    if (lama) {
      var ex = lama.x - baru.x, ey = lama.y - baru.y, err = Math.sqrt(ex * ex + ey * ey);
      this.stat.n += 1; this.stat.corr.push(err); if (this.stat.corr.length > 6000) this.stat.corr.shift();
      if (err > this.stat.maks) this.stat.maks = err;
      if (err > LOMPAT) { this.stat.lompat += 1; this.viewOff.x = 0; this.viewOff.y = 0; }
      else { this.viewOff.x += ex; this.viewOff.y += ey; }
    }
    this.own = baru;
  };

  // Pandangan untuk digambar pada waktu lokal nowMs.
  Klien.prototype.lihat = function (nowMs) {
    if (this.off === null || !this.buf.length) return null;
    var dtv = this.lastLihat === null ? 0 : (nowMs - this.lastLihat) / 1000;
    if (this.interpAct === null) this.interpAct = this.interpTarget;
    else { var dl = this.interpTarget - this.interpAct, lim = (dl > 0 ? INTERP_NAIK : INTERP_TURUN) * dtv; this.interpAct += Core.clamp(dl, -lim, lim); }
    var interp = this.interpAct;
    var rt = (nowMs - this.off) / TICK_MS - interp, b = this.buf, a0 = null, a1 = null, i;
    for (i = 0; i < b.length; i++) { if (b[i].k <= rt) a0 = b[i]; if (b[i].k >= rt) { a1 = b[i]; break; } }
    var last = b[b.length - 1];
    if (!a0) a0 = b[0];
    if (!a1) a1 = last;
    var f = a1.k > a0.k ? Core.clamp((rt - a0.k) / (a1.k - a0.k), 0, 1) : 0, ships = [];
    var ekstra = a1 === a0 ? Core.clamp(rt - a0.k, 0, 4) * C.DT : 0;
    this.stat.frame += 1; if (rt > last.k) this.stat.ekstra += 1;
    for (var slot in a1.sh) {
      var q = a1.sh[slot], p = a0.sh[slot] || q, m = this.meta[slot] || {};
      var s = {
        slot: +slot, tim: m.tim, nama: m.nama, bot: m.bot,
        x: p[1] + (q[1] - p[1]) * f, y: p[2] + (q[2] - p[2]) * f, h: Core.wrap(p[3] + Core.wrap(q[3] - p[3]) * f),
        v: q[4], sail: q[5], hp: q[6], rl0: q[7], rl1: q[8], hidup: !!q[9], ammo: q[10], hpMaks: m.hpMaks || q[6]
      };
      if (m.jenis) { s.jenis = m.jenis; s.r = m.r || null; }
      if (m.peran) s.peran = m.peran;
      if (m.look) s.look = m.look;
      if (ekstra) { s.x += Math.cos(s.h) * s.v * ekstra; s.y += Math.sin(s.h) * s.v * ekstra; }
      ships.push(s);
    }
    this.lastLihat = nowMs;
    var pk = Math.pow(0.0005, dtv);   // viewOff meluruh ~ 130 ms
    this.viewOff.x *= pk; this.viewOff.y *= pk;
    var saya = null;
    if (this.own) {
      saya = {
        slot: this.you, tim: (this.meta[this.you] || {}).tim, nama: (this.meta[this.you] || {}).nama, hpMaks: this.cfg.hp,
        x: this.own.x + this.viewOff.x, y: this.own.y + this.viewOff.y, h: this.own.h, v: this.own.v, sail: this.own.sail,
        hp: this.own.hp, rl0: this.own.rl0, rl1: this.own.rl1, hidup: this.own.hidup, ammo: this.own.ammo
      };
      var ms = this.meta[this.you] || {};
      if (ms.peran) saya.peran = ms.peran;
      if (ms.look) saya.look = ms.look;
      for (i = 0; i < ships.length; i++) if (ships[i].slot === this.you) { ships[i] = saya; break; }
    }
    var peluru = [], dt2 = Math.max(0, (rt + interp - last.k)) * C.DT;
    for (i = 0; i < last.b.length; i++) {
      var q2 = last.b[i], lf = q2[5] - dt2;
      if (lf > 0) peluru.push({ id: q2[0], x: q2[1] + q2[3] * dt2, y: q2[2] + q2[4] * dt2, own: q2[6], besar: q2[7] === 1, jn: q2[8] | 0 });
    }
    return { tick: rt, ships: ships, bullets: peluru, me: saya, jd: last.jd || this.jdSnap, wb: this.wbSnap };
  };

  // kejadian baru sejak panggilan terakhir: ['f', slot, sisi] · ['h', korban, penembak, dmg] · ['x', korban, penembak]
  Klien.prototype.ambilKejadian = function () { var e = this.evq; this.evq = []; return e; };

  Klien.prototype.ringkas = function () {
    var c = this.stat.corr.slice().sort(function (a, b) { return a - b; }), n = c.length;
    function pc(p) { return n ? c[Math.min(n - 1, Math.floor(n * p))] : 0; }
    return {
      snapshot: this.stat.n, p50: pc(0.5), p99: pc(0.99), maks: this.stat.maks, lompat: this.stat.lompat,
      ekstrapolasiPersen: this.stat.frame ? Math.round(this.stat.ekstra / this.stat.frame * 1000) / 10 : 0, bufferTick: this.interpAct
    };
  };

  return { Klien: Klien, langkah: langkah, TICK_MS: TICK_MS };
});
