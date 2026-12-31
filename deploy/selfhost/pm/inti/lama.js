/* DIBUAT oleh tools/sync-pulau.js: inti nilai yang sudah ada di klien. JANGAN diedit di sini. */
/* Penilaian Susur Ombak — identik dengan game.mg_wave_judge (0112). Bilangan bulat, tick 20 ms.
 * Sim dipakai juga saat bermain: taps ditambahkan berurutan, maju(T) memproses tick sampai T. */
var S5OmbakNilai = (function () {
  function Sim(p) {
    this.p = p; this.c = p.course || []; this.taps = []; this.i = 0; this.k = 0; this.lane = 1; this.lastmv = -100000;
    this.daya = p.daya_maks; this.kebal = 0; this.r = 0; this.hitrow = -1; this.tabrak = 0; this.selesai = false; this.won = null;
  }
  Sim.prototype.ketuk = function (t, dir) { this.taps.push({ t_ms: t, dir: dir }); };
  // perkiraan apakah ketukan diterima (klien hanya mencatat ketukan yang diterima)
  Sim.prototype.terima = function (t, dir) {
    var last = this.lastmv, lane = this.lane;
    for (var j = this.i; j < this.taps.length; j++) { var x = this.taps[j], nl = lane + x.dir; if (x.t_ms - last >= 100 && nl >= 0 && nl <= 2) { lane = nl; last = x.t_ms; } }
    var n2 = lane + dir; return t - last >= 100 && n2 >= 0 && n2 <= 2;
  };
  // ms sampai ketukan ini bisa diterima (0 = sekarang, -1 = keluar lajur): klien mengantrekan ketukan yang terlalu cepat
  Sim.prototype.tunggu = function (t, dir) {
    var last = this.lastmv, lane = this.lane;
    for (var j = this.i; j < this.taps.length; j++) { var x = this.taps[j], nl = lane + x.dir; if (x.t_ms - last >= 100 && nl >= 0 && nl <= 2) { lane = nl; last = x.t_ms; } }
    var n2 = lane + dir; if (n2 < 0 || n2 > 2) return -1; return Math.max(0, 100 - (t - last));
  };
  Sim.prototype.lajurPada = function () {   // lajur setelah semua ketukan tercatat (untuk gambar)
    var last = this.lastmv, lane = this.lane;
    for (var j = this.i; j < this.taps.length; j++) { var x = this.taps[j], nl = lane + x.dir; if (x.t_ms - last >= 100 && nl >= 0 && nl <= 2) { lane = nl; last = x.t_ms; } }
    return lane;
  };
  Sim.prototype.maju = function (sampai) {
    var p = this.p, c = this.c, nTick = Math.floor(p.dur / 20);
    while (!this.selesai && this.k < nTick && this.k * 20 <= sampai) {
      var T = this.k * 20;
      while (this.i < this.taps.length && this.taps[this.i].t_ms <= T) {
        var x = this.taps[this.i], nl = this.lane + x.dir;
        if (x.t_ms - this.lastmv >= 100 && nl >= 0 && nl <= 2) { this.lane = nl; this.lastmv = x.t_ms; }
        this.i++;
      }
      this.daya = Math.min(p.daya_maks, this.daya + p.regen);
      while (this.r < c.length && c[this.r].t + c[this.r].len <= T) this.r++;
      if (T >= this.kebal && this.r < c.length) {
        var w = c[this.r];
        if (w.t <= T && T < w.t + w.len && (w.m & (1 << this.lane)) !== 0 && this.hitrow !== this.r) {
          this.daya -= p.hit; this.hitrow = this.r; this.kebal = T + p.iframes; this.tabrak++; this.baruTabrak = T;
        }
      }
      if (this.daya <= 0) { this.selesai = true; this.won = false; break; }
      this.k++;
    }
    if (!this.selesai && this.k >= nTick) { this.selesai = true; this.won = true; }
    return this;
  };
  function judge(p, taps) {
    var s = new Sim(p); taps.forEach(function (x) { s.ketuk(x.t_ms, x.dir); }); s.maju(Infinity);
    return { won: s.won, tabrak: s.tabrak, daya: Math.max(s.daya, 0) };
  }
  return { Sim: Sim, judge: judge };
})();
/* Penilaian Tombak Laut — aturan 6 & 7 (konsep 8.1). Semua bilangan bulat (ms dan grid 0..1000). Akan dipindah identik ke SQL (game.mg_spear_judge). */
var S5TombakNilai = (function () {
  var BASE = {
    kraken_muda:    { judul: 'Kraken muda', kind: 'kraken', pos: 'slots', slots: [[200, 620], [500, 620], [800, 620]], n: 8, spears: 8, hits: 4, ring: 1200, wg: 240, wp: 90, rh: 120, gap: 2700, start: 1500, max: 30000 },
    ujian_valkyrie: { judul: 'Ujian Valkyrie', kind: 'valkyrie', pos: 'free', xr: [150, 850], yr: [300, 750], move: [380, 620], n: 7, spears: 7, hits: 5, ring: 900, wg: 150, wp: 55, rh: 80, gap: 2600, start: 1500, max: 25000 },
    monster_biasa:  { judul: 'Ular laut dewasa', kind: 'ular', pos: 'slots', slots: [[200, 620], [500, 620], [800, 620]], n: 8, spears: 8, hits: 5, ring: 1100, wg: 200, wp: 80, rh: 110, gap: 2700, start: 1500, max: 30000 }
  };
  function bantuan(p, level) {   // tingkat 1: x1,15 ; tingkat 2: x1,30 dan hits-1 (min 3); pembulatan bilangan bulat
    var q = {}; for (var k in p) q[k] = p[k]; q.level = level || 0;
    if (level >= 1) { q.wg = Math.floor(p.wg * 115 / 100); q.rh = Math.floor(p.rh * 115 / 100); }
    if (level >= 2) { q.wg = Math.floor(p.wg * 130 / 100); q.rh = Math.floor(p.rh * 130 / 100); q.hits = Math.max(3, p.hits - 1); }
    return q;
  }
  function wgMaks(p) { return Math.floor(p.wg * 130 / 100); }
  function bangun(p, rnd) {   // jadwal dibuat server; di prototipe dibuat di sini
    var s = [];
    for (var i = 0; i < p.n; i++) {
      var x, y;
      if (p.pos === 'slots') { var sl = p.slots[Math.floor(rnd() * p.slots.length)]; x = sl[0]; y = sl[1]; }
      else { x = p.xr[0] + Math.floor(rnd() * (p.xr[1] - p.xr[0] + 1)); y = p.yr[0] + Math.floor(rnd() * (p.yr[1] - p.yr[0] + 1)); }
      var q = { t: p.start + i * p.gap, x: x, y: y };
      if (p.move) {   // lintasan 3 titik: muncul (A) -> inti (B=x,y) -> keluar (C); interpolasi linear bilangan bulat
        var ang = Math.floor(rnd() * 360) * Math.PI / 180, d1 = p.move[0] + Math.floor(rnd() * (p.move[1] - p.move[0])), d2 = Math.floor(d1 * 0.6);
        var ax = x - Math.round(Math.cos(ang) * d1), ay = y - Math.round(Math.sin(ang) * d1 * 0.6), cx2 = x + Math.round(Math.cos(ang + 0.5) * d2), cy2 = y + Math.round(Math.sin(ang + 0.5) * d2 * 0.6);
        function jepit(v, a, b) { return Math.max(a, Math.min(b, v)); }
        q.path = [[q.t - p.ring, jepit(ax, p.xr[0], p.xr[1]), jepit(ay, p.yr[0], p.yr[1])], [q.t, x, y], [q.t + 800, jepit(cx2, p.xr[0], p.xr[1]), jepit(cy2, p.yr[0], p.yr[1])]];
      }
      s.push(q);
    }
    return s;
  }
  function periksaJadwal(p, s) {   // batasan wajib: gap >= 2*w_good_maks + 400 ; margin koordinat >= r_hit (pada bantuan tertinggi)
    var rhMaks = Math.floor(p.rh * 130 / 100);
    if (p.gap < 2 * wgMaks(p) + 400) return 'gap terlalu kecil';
    for (var i = 0; i < s.length; i++) { var q = s[i]; if (q.path) for (var w = 0; w < 3; w++) { var pw = q.path[w]; if (pw[1] - rhMaks < 0 || pw[1] + rhMaks > 1000 || pw[2] - rhMaks < 0 || pw[2] + rhMaks > 1000) return 'margin lintasan'; } if (q.x - rhMaks < 0 || q.x + rhMaks > 1000 || q.y - rhMaks < 0 || q.y + rhMaks > 1000) return 'margin'; if (i && s[i].t - s[i - 1].t < 2 * wgMaks(p) + 400) return 'tumpang tindih'; }
    return null;
  }
  function pos(q, t) {   // posisi target pada waktu t (bilangan bulat); tanpa lintasan = diam
    if (!q.path) return [q.x, q.y];
    var P = q.path; if (t <= P[0][0]) return [P[0][1], P[0][2]]; if (t >= P[2][0]) return [P[2][1], P[2][2]];
    var a = t < P[1][0] ? P[0] : P[1], b = t < P[1][0] ? P[1] : P[2], den = b[0] - a[0], num = t - a[0];
    return [a[1] + Math.floor((b[1] - a[1]) * num / den), a[2] + Math.floor((b[2] - a[2]) * num / den)];
  }
  function cocok(p, s, used, t, x, y) {   // aturan 6: pilih target belum kena yang memenuhi waktu & jarak; selisih terkecil; seri -> indeks terkecil
    var best = -1, bd = 1e9;
    for (var i = 0; i < s.length; i++) {
      if (used[i]) continue; var dt = Math.abs(t - s[i].t); if (dt > p.wg) continue;
      var pp = pos(s[i], t), dx = x - pp[0], dy = y - pp[1]; if (dx * dx + dy * dy > p.rh * p.rh) continue;
      if (dt < bd) { bd = dt; best = i; }
    }
    if (best < 0) return { r: 'meleset', i: -1, dt: 0 };
    return { r: bd <= p.wp ? 'pas' : 'kena', i: best, dt: t - s[best].t };
  }
  function judge(p, s, taps) {
    var used = {}, kena = 0, pas = 0, last = -1e9, res = [];
    if (taps.length > p.spears) return { ok: false, alasan: 'terlalu banyak ketukan' };
    for (var k = 0; k < taps.length; k++) {
      var q = taps[k];
      if (q.t_ms < 0 || q.t_ms > p.max || q.t_ms < last) return { ok: false, alasan: 'waktu tidak sah' };
      if (k && q.t_ms - last < 400) return { ok: false, alasan: 'selisih < 400 ms' };
      if (q.x !== Math.floor(q.x) || q.y !== Math.floor(q.y) || q.x < 0 || q.x > 1000 || q.y < 0 || q.y > 1000) return { ok: false, alasan: 'koordinat tidak sah' };
      last = q.t_ms;
      if (kena >= p.hits) break;
      var m = cocok(p, s, used, q.t_ms, q.x, q.y); res.push(m);
      if (m.r !== 'meleset') { used[m.i] = 1; kena++; if (m.r === 'pas') pas++; }
    }
    return { ok: true, won: kena >= p.hits, kena: kena, pas: pas, res: res };
  }
  return { pos: pos, BASE: BASE, bantuan: bantuan, bangun: bangun, periksaJadwal: periksaJadwal, cocok: cocok, judge: judge, wgMaks: wgMaks };
})();
var TEMPA_INTI = {
    MAKS: 12000,
    baru: function () { return { t: 0, ph: 1, h: 1800, n: 0, tep: 0, dek: 0, burns: 0, cold: 0, bakar: false, sw: 0, kt: -999, ct: 0, q: null, usai: false }; },
    langkah: function (s, bell) {
      if (s.usai) return;
      s.t++;
      if (s.ph <= 2) {
        s.h = Math.min(10600, Math.max(0, s.h + (bell ? 50 : -6)));
        if (s.h > 10000 && !s.bakar) { s.bakar = true; s.burns++; }
        if (s.h < 9700) s.bakar = false;
        if (s.ph === 2) s.sw++;
      } else { s.ct++; if (s.ct > 63) { s.h -= 20; if (s.h < 2000) { s.q = 0; s.usai = true; } } }
      if (s.t >= this.MAKS && !s.usai) { s.q = s.q || 0; s.usai = true; }
    },
    // null = ketukan tidak berlaku (terlalu rapat atau besi belum siap)
    ketuk: function (s) {
      if (s.usai) return null;
      if (s.ph === 1) { if (s.h < 7200 || s.h > 10000) return null; s.ph = 2; s.sw = 0; return 'mulai'; }
      if (s.t - s.kt < 30) return null;
      s.kt = s.t;
      if (s.ph === 3) { s.q = s.h >= 6000 && s.h <= 7800 ? 20 : s.h >= 5200 && s.h <= 8600 ? 10 : 0; s.usai = true; return 'celup'; }
      var pos = Math.round(Math.abs(Math.sin(2 * Math.PI * (s.sw % 145) / 145)) * 10000), w = 1400 + Math.floor(2600 * Math.min(5500, Math.max(0, s.h - 3000)) / 5500), r = 'meleset';
      if (s.h < 3000) { s.cold++; r = 'dingin'; } else if (pos * 10 <= w * 4) { s.tep++; r = 'tepat'; } else if (pos <= w) { s.dek++; r = 'dekat'; }
      s.n++; s.h = Math.max(0, s.h - 1100);
      if (s.n >= 8) { s.ph = 3; s.h = Math.max(s.h, 10000); s.ct = 0; }
      return r;
    },
    skor: function (s) { return Math.min(100, Math.max(0, s.tep * 8 + s.dek * 5 + (s.q || 0) - s.burns * 10 - s.cold * 5 + (s.burns || s.cold ? 0 : 16))); }
  };
var MTTrekSim = (function () {
  var HZ = 120, LEN = 402000 * 120;
  var TOP = [16000, 27000, 38000, 49000, 61000];
  var ACC = [15500, 11000, 8200, 6400, 5000];
  var TQ = [520, 544, 584, 634, 690, 752, 820, 892, 968, 992, 944];
  var ZHI = 930, BAND = 28, ZMUL = [160, 115, 85, 70];
  var SH = { sempurna: 5, tepat: 8, awal: 22, telat: 19 };
  // kapal: zone/top/acc/heat dalam permil
  var SHIPS = {
    tanpa:   { name: 'Kapal Sendiri', zone: 55,  top: 900,  acc: 900,  heat: 750 },
    jolt:    { name: 'Mesin Jolt',    zone: 95,  top: 1000, acc: 1000, heat: 1000 },
    penuh:   { name: 'Jolt Penuh',    zone: 125, top: 1060, acc: 1050, heat: 1300 },
    warlord: { name: 'Warlord',       zone: 125, top: 1060, acc: 1050, heat: 1300 },
    yusaint: { name: 'YusaintJolt',   zone: 150, top: 1130, acc: 1100, heat: 1600 }
  };
  // lawan: react/rsd dalam ms; aim/sd dalam permil rpm
  var RIVALS = {
    pariopelan:      { name: 'Pariopelan', ship: 'jolt',    react: 280, rsd: 90, aim: -20, sd: 34, boost: 0 },
    kapalmber:       { name: 'KapalMber',  ship: 'jolt',    react: 260, rsd: 50, aim: -22, sd: 22, boost: 1 },
    cangcimen_final: { name: 'cangcimen',  ship: 'warlord', react: 250, rsd: 55, aim: -21, sd: 21, boost: 1 },
    cangcimen:       { name: 'cangcimen',  ship: 'warlord', react: 240, rsd: 50, aim: -18, sd: 18, boost: 1 },
    yaptob:          { name: 'Yaptob',     ship: 'yusaint', react: 250, rsd: 40, aim: -30, sd: 16, boost: 1 },
    patroli_lemah:   { name: 'Patroli Jaring', ship: 'jolt', react: 340, rsd: 90, aim: -34, sd: 48, boost: 0 },
    patroli:         { name: 'Patroli Jaring', ship: 'jolt', react: 290, rsd: 70, aim: -28, sd: 40, boost: 1 },
    patroli_kuat:    { name: 'Patroli Jaring', ship: 'penuh', react: 290, rsd: 70, aim: -28, sd: 40, boost: 1 }
  };

  function q(a, b) { return Math.trunc(a / b); }
  function rngInit(seed) { return (Math.abs(seed | 0) % 2147483646) + 1; }
  function rngNext(s) { return (s * 48271) % 2147483647; }
  function greenMs(seed) { return 2400 + rngNext(rngInit(seed + 101)) % 900; }
  function tq(r) { if (r <= 0) return TQ[0]; if (r >= 1000) return TQ[10]; var i = q(r, 100); return TQ[i] + q((TQ[i + 1] - TQ[i]) * (r - i * 100), 100); }

  function create(ship) {
    var sh = typeof ship === 'string' ? SHIPS[ship] : ship;
    var tops = [], accs = [];
    for (var g = 0; g < 5; g++) { tops.push(q(TOP[g] * sh.top, 1000)); accs.push(q(ACC[g] * sh.acc, 1000)); }
    return {
      ship: sh, tops: tops, accs: accs,
      heatHi: q(1250000000, 120 * sh.heat), heatLo: q(550000000, 120 * sh.heat), heatBoost: q(380000000, sh.heat),
      x: 0, v: 0, gear: 1, rpm: 0, heat: 0, launched: false, launchAt: 0, reaction: null, jump: false,
      lastDown: null, holdFrom: null, boostLeft: 0, boostUsed: false, shiftLeft: 0, coughLeft: 0,
      fin: null, shifts: [], events: []
    };
  }
  function zone(s) { var g = s.gear < 5 ? s.gear : 4; return [ZHI - q(s.ship.zone * ZMUL[g - 1], 100), ZHI]; }

  function input(s, kind, tms) {
    if (s.fin != null) return;
    if (kind !== 'd') { s.holdFrom = null; return; }
    if (s.lastDown != null && tms - s.lastDown < 80) return;
    s.lastDown = tms;
    if (!s.launched) {
      if (tms < 0) { if (!s.jump) { s.jump = true; s.events.push({ k: 'jump', t: tms }); } return; }
      if (tms < 80 && !s.jump) { s.jump = true; s.events.push({ k: 'jump', t: tms }); }   // lebih cepat dari refleks manusia
      s.launched = true; s.launchAt = s.jump ? Math.max(tms, 500) : tms; s.reaction = tms;
      s.events.push({ k: 'launch', t: tms });
      return;
    }
    if (tms - s.launchAt < 250) return;
    if (s.gear < 5) {
      if (s.shiftLeft > 0) return;
      var z = zone(s), ql;
      if (s.rpm < z[0]) ql = 'awal'; else if (s.rpm < z[1] - BAND) ql = 'tepat'; else if (s.rpm <= z[1] + 12) ql = 'sempurna'; else ql = 'telat';
      s.shifts.push({ gear: s.gear, rpm: s.rpm, q: ql, t: tms });
      s.gear += 1; s.shiftLeft = SH[ql];
      if (ql === 'sempurna') s.v += 900; else if (ql === 'tepat') s.v += 400;
      if (s.gear === 5 && !s.boostUsed) s.holdFrom = tms;
      s.events.push({ k: 'shift', q: ql, t: tms, gear: s.gear });
    } else if (!s.boostUsed) s.holdFrom = tms;
  }

  function step(s, k) {
    if (s.fin != null) return;
    var tms = q(k * 25, 3);
    if (!s.launched) { if (k * 25 >= 4800) { input(s, 'd', 1600); input(s, 'u', 1600); } if (!s.launched) return; }
    if (k * 25 < s.launchAt * 3) return;
    var g = s.gear - 1, top = s.tops[g];
    if (s.boostLeft > 0) top = q(top * 109, 100);
    if (s.holdFrom != null && !s.boostUsed && k * 25 - s.holdFrom * 3 >= 1350) {
      s.boostUsed = true; s.boostLeft = 204; s.heat += s.heatBoost; s.holdFrom = null; s.events.push({ k: 'boost', t: tms });
    }
    var thr = 1000;
    if (s.shiftLeft > 0) { thr = 0; s.shiftLeft -= 1; }
    if (s.coughLeft > 0) { if (thr > 300) thr = 300; s.coughLeft -= 1; }
    var r = q(s.v * 1000, top);
    if (g === 0) { var fl = 320 + q(Math.min(1000, tms * 2), 10); if (r < fl) r = fl; }
    var a = 0;
    if (r < 1000) a = q(q(s.accs[g] * tq(r), 1000) * thr, 1000);
    if (s.boostLeft > 0) { a = q(a * 155, 100); s.boostLeft -= 1; }
    var net = a - q(s.v * s.v * 6, 10000000);
    var v = s.v + (net >= 0 ? q(net, 120) : -q(-net, 120));
    if (v < 0) v = 0;
    if (v > top) v = top - (r >= 1000 ? q(top * 40, 1000) : 0);
    s.v = v;
    var r2 = q(v * 1000, top); if (r2 < r) r2 = r; if (r2 > 1000) r2 = 1000;
    s.rpm = r2;
    if (r2 > 960) s.heat += (r2 >= 999 ? s.heatHi : s.heatLo); else { s.heat -= 1833; if (s.heat < 0) s.heat = 0; }
    if (s.heat >= 1000000) { s.heat = 550000; s.coughLeft = 90; s.events.push({ k: 'cough', t: tms }); }
    var nx = s.x + v;
    if (nx >= LEN && s.x < LEN) { s.fin = q((k - 1) * 1000000 + q((LEN - s.x) * 1000000, v), 120); s.events.push({ k: 'finish', t: q(s.fin, 1000) }); }
    s.x = nx;
  }

  // Lawan (deterministik dari seed)
  function aiCreate(p, seed) {
    var st = rngNext(rngInit(seed));
    return { p: p, s: st, react: Math.max(120, p.react + st % (2 * p.rsd + 1) - p.rsd), target: null };
  }
  function aiTick(ai, b, k) {
    if (b.fin != null) return;
    var tms = q(k * 25, 3);
    if (!b.launched) { if (tms >= ai.react) { input(b, 'd', tms); input(b, 'u', tms); } return; }
    if (b.gear < 5) {
      if (ai.target == null) { ai.s = rngNext(ai.s); ai.target = ZHI + ai.p.aim + ai.s % (2 * ai.p.sd + 1) - ai.p.sd; }
      if (b.shiftLeft <= 0 && tms - b.launchAt >= 250 && b.rpm >= ai.target) {
        input(b, 'd', tms); ai.target = null;
        if (!(ai.p.boost && b.gear === 5)) input(b, 'u', tms);
      }
    }
  }
  function runAi(rival, seed) {
    var p = typeof rival === 'string' ? RIVALS[rival] : rival, b = create(p.ship), ai = aiCreate(p, seed);
    for (var k = 1; k <= 3600 && b.fin == null; k++) { aiTick(ai, b, k); step(b, k); }
    return b;
  }
  // Jalankan ulang dari log ketukan [[tms, 1|0], ...] (1 = tekan, 0 = lepas) — yang dilakukan server
  function replay(ship, log) {
    var s = create(ship), i = 0;
    log = (log || []).slice().sort(function (a, b) { return a[0] - b[0]; });
    while (i < log.length && log[i][0] < 0) { input(s, log[i][1] ? 'd' : 'u', log[i][0]); i++; }
    for (var k = 1; k <= 3600 && s.fin == null; k++) {
      while (i < log.length && log[i][0] * 3 <= k * 25) { input(s, log[i][1] ? 'd' : 'u', log[i][0]); i++; }
      step(s, k);
    }
    return s;
  }

  return { HZ: HZ, LEN: LEN, ZHI: ZHI, BAND: BAND, SHIPS: SHIPS, RIVALS: RIVALS, greenMs: greenMs,
    create: create, zone: zone, input: input, step: step, aiCreate: aiCreate, aiTick: aiTick, runAi: runAi, replay: replay, q: q };
})();
require('./dasar').lama = { OMBAK: S5OmbakNilai, TOMBAK: S5TombakNilai, TEMPA: TEMPA_INTI, TREK: MTTrekSim };
