/* Server Gelanggang · jaringan sisi klien (prediksi, rekonsiliasi, interpolasi). Murni: jam disuntikkan lewat argumen.
 * Dipakai peramban (window.WarKlien, lewat tools/sync-gelanggang.js) dan klien bot uji beban (tools/war-beban.js).
 *   - masukan(inp)  : dipanggil 20x/dtk; memajukan kapal sendiri lokal dengan inti yang sama dengan server, mengembalikan pesan kirim
 *                     (3 masukan terakhir bertumpuk, supaya kehilangan paket tidak membuat server kehabisan masukan).
 *   - terima(msg, nowMs): snapshot 10 Hz -> rekonsiliasi (reset ke posisi resmi + putar ulang masukan yang belum di-ack).
 *   - lihat(nowMs)  : pandangan untuk digambar; kapal lain diinterpolasi 100 ms ke belakang.
 */
(function (root, fac) {
  if (typeof module === 'object' && module.exports) module.exports = fac(require('./sim'));
  else root.WarKlien = fac(root.WarCore);
})(typeof self !== 'undefined' ? self : this, function (Core) {
  'use strict';
  var C = Core.C, TICK_MS = C.DT * 1000, INTERP_TICK = 2, LOMPAT = 60;

  function Klien(opt) {
    this.you = opt.you;
    this.meta = {};
    for (var i = 0; i < opt.ships.length; i++) this.meta[opt.ships[i].slot] = opt.ships[i];
    this.cfg = Core.cfgBersih(opt.cfg);
    this.own = null;
    this.seq = 0; this.ack = 0; this.pending = [];
    this.buf = [];
    this.offs = [];
    this.off = null;
    this.viewOff = { x: 0, y: 0 };
    this.lastLihat = null;
    this.evq = [];
    this.stat = { snap: 0, n: 0, lompat: 0, maks: 0, corr: [], terlambat: 0 };
  }

  function langkah(sh, inp) {
    Core.stepShip(sh, inp, C.DT);
    if (inp.l && sh.rl0 <= 0 && sh.ammo > 0) { sh.rl0 = sh.cfg.reload; sh.ammo -= 1; }
    if (inp.r && sh.rl1 <= 0 && sh.ammo > 0) { sh.rl1 = sh.cfg.reload; sh.ammo -= 1; }
  }

  Klien.prototype.masukan = function (inp) {
    if (!this.own) return null;
    var bi = Core.bersih(inp); bi.q = ++this.seq;
    if (this.own.hidup) langkah(this.own, bi);
    this.pending.push(bi);
    if (this.pending.length > 60) this.pending.shift();
    var n = this.pending.length, kirim = this.pending.slice(Math.max(0, n - 3)).map(function (p) {
      return { q: p.q, t: p.t, s: p.s, l: p.l ? 1 : 0, r: p.r ? 1 : 0 };
    });
    return { t: 'in', i: kirim };
  };

  Klien.prototype.terima = function (m, nowMs) {
    if (m.t !== 's') return;
    var peta = {}, i;
    for (i = 0; i < m.sh.length; i++) peta[m.sh[i][0]] = m.sh[i];
    this.buf.push({ k: m.k, sh: peta, b: m.b });
    if (m.ev && m.ev.length) { for (i = 0; i < m.ev.length; i++) this.evq.push(m.ev[i]); if (this.evq.length > 200) this.evq.splice(0, this.evq.length - 200); }
    if (this.buf.length > 20) this.buf.shift();
    this.offs.push(nowMs - m.k * TICK_MS);
    if (this.offs.length > 40) this.offs.shift();
    var mn = this.offs[0]; for (i = 1; i < this.offs.length; i++) if (this.offs[i] < mn) mn = this.offs[i];
    this.off = mn;
    var me = peta[this.you];
    if (!me) return;
    var lama = this.own, hid = !!me[9];
    var baru = {
      cfg: this.cfg, slot: this.you, x: me[1], y: me[2], h: me[3], v: me[4], sail: me[5], hp: me[6], rl0: me[7], rl1: me[8],
      hidup: hid, ammo: me[10]
    };
    this.ack = m.a;
    while (this.pending.length && this.pending[0].q <= this.ack) this.pending.shift();
    if (hid) for (i = 0; i < this.pending.length; i++) langkah(baru, this.pending[i]);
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
    var rt = (nowMs - this.off) / TICK_MS - INTERP_TICK, b = this.buf, a0 = null, a1 = null, i;
    for (i = 0; i < b.length; i++) { if (b[i].k <= rt) a0 = b[i]; if (b[i].k >= rt) { a1 = b[i]; break; } }
    var last = b[b.length - 1];
    if (!a0) a0 = b[0];
    if (!a1) a1 = last;
    var f = a1.k > a0.k ? Core.clamp((rt - a0.k) / (a1.k - a0.k), 0, 1) : 0, ships = [];
    var ekstra = a1 === a0 ? Core.clamp(rt - a0.k, 0, 4) * C.DT : 0;
    for (var slot in a1.sh) {
      var q = a1.sh[slot], p = a0.sh[slot] || q, m = this.meta[slot] || {};
      var s = {
        slot: +slot, tim: m.tim, nama: m.nama, bot: m.bot,
        x: p[1] + (q[1] - p[1]) * f, y: p[2] + (q[2] - p[2]) * f, h: Core.wrap(p[3] + Core.wrap(q[3] - p[3]) * f),
        v: q[4], sail: q[5], hp: q[6], rl0: q[7], rl1: q[8], hidup: !!q[9], ammo: q[10], hpMaks: m.hpMaks || q[6]
      };
      if (ekstra) { s.x += Math.cos(s.h) * s.v * ekstra; s.y += Math.sin(s.h) * s.v * ekstra; }
      ships.push(s);
    }
    var dtv = this.lastLihat === null ? 0 : (nowMs - this.lastLihat) / 1000;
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
      for (i = 0; i < ships.length; i++) if (ships[i].slot === this.you) { ships[i] = saya; break; }
    }
    var peluru = [], dt2 = Math.max(0, (rt + INTERP_TICK - last.k)) * C.DT;
    for (i = 0; i < last.b.length; i++) {
      var q2 = last.b[i], lf = q2[5] - dt2;
      if (lf > 0) peluru.push({ id: q2[0], x: q2[1] + q2[3] * dt2, y: q2[2] + q2[4] * dt2, own: q2[6] });
    }
    return { tick: rt, ships: ships, bullets: peluru, me: saya };
  };

  // kejadian baru sejak panggilan terakhir: ['f', slot, sisi] · ['h', korban, penembak, dmg] · ['x', korban, penembak]
  Klien.prototype.ambilKejadian = function () { var e = this.evq; this.evq = []; return e; };

  Klien.prototype.ringkas = function () {
    var c = this.stat.corr.slice().sort(function (a, b) { return a - b; }), n = c.length;
    function pc(p) { return n ? c[Math.min(n - 1, Math.floor(n * p))] : 0; }
    return { snapshot: this.stat.n, p50: pc(0.5), p99: pc(0.99), maks: this.stat.maks, lompat: this.stat.lompat };
  };

  return { Klien: Klien, langkah: langkah, TICK_MS: TICK_MS };
});
