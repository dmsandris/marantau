/* Rombongan tiga: permainan gerak. Arus Pusaran, Adu Gasing, Jaring Angin, Selam Mutiara, Menyelinap, Buntuti di Keramaian.
 *   Langkah tetap 1/60 detik. HP mencatat masukan [[langkah, kode, nilai], ...]; server memutar ulang catatan yang sama.
 *   g.baru(P) -> C · g.masuk(C, kode, nilai) · g.langkah(C). C.usai = selesai. C.ev = kejadian langkah ini (bunyi dan percikan di klien).
 *   Nama kolom C sengaja sama dengan keadaan di permainan aslinya, supaya gambarnya bisa dipakai apa adanya.
 *   Gerak dan angkanya diambil dari permainan asli (BarsatiGames, Saga2Games, LimaTanganGames, S6Sembunyi, PasirKejar); yang baru hanya mode tanpa akhir. */
(function (I) {
  'use strict';
  var DT = 1 / 60; I.DT = DT;
  function halus(x) { x = I.jepit(x, 0, 1); return x * x * (3 - 2 * x); }
  I.putarUlang = function (kode, P, log, maks) {   // null = catatan tidak sah
    var g = I.G[kode], C, i = 0; if (!Array.isArray(log) || log.length > 40000) return null; C = g.baru(P);
    while (!C.usai && C.k < maks) {
      while (i < log.length && log[i][0] === C.k) { var q = log[i]; if (!g.sahkan(q[1], q[2])) return null; g.masuk(C, q[1], q[2]); i++; }
      if (i < log.length && !(log[i][0] > C.k)) return null; C.ev.length = 0; g.langkah(C); C.k++;
    }
    if (i < log.length) return null;
    return C;
  };
  function gerak(kode, g) {
    g.j = 'aksi'; var MAKS = g.maks || 60 * 900;
    g.nilai = function (P, l) { var C = I.putarUlang(kode, P, l.log, MAKS); if (!C) return { tolak: 'catatan tidak cocok' }; if (!C.usai) return { tolak: 'permainan belum selesai' }; var h = g.hasil(C); h.lama = Math.round(C.k * 1000 / 60); return h; };
    I.daftar(kode, g);
  }

  /* ================= Arus Pusaran ================= */
  var RO = 230, RI = 46, LP = 3, PM = LP * I.TAU, NT = 6000, dP = PM / NT, dr = (RO - RI) / PM, ST = 0;
  for (var q0 = 1; q0 <= NT; q0++) { var rm = RO - dr * (q0 - 0.5) * dP; ST += Math.sqrt(rm * rm + dr * dr) * dP; }
  I.pus = { S: ST, C: function (s) { var p = I.jepit(s / ST, 0, 1); return (8 + 9 * p) * (0.65 * I.sin(s / 55 + 1.3) + 0.35 * I.sin(s / 23 + 0.4)) * halus(s / 220); }, W: function (s) { return 22 - 7 * I.jepit(s / ST, 0, 1); } };
  function puing(C) {
    var r = C.r, a = [], s = 230, T = ['plank', 'barrel', 'crate', 'mast', 'hull'], rapat = Math.max(0.72, 1 - C.lap * 0.07);
    while (s < ST - 80) {
      var p = s / ST, w = I.pus.W(s), lc = I.pus.C(s);
      a.push({ s: s, off: lc + r.pilih([-0.3, 0, 0.3, -0.18, 0.18]) * w, r: r.f(2.6, 4.2) + p * 0.6, type: r.pilih(T), rot: r.f(0, 6.28), spin: r.f(-0.6, 0.6), wob: r.f(0, 6), hit: 0 });
      if (r() < 0.3) { var sd = r() < 0.5 ? -1 : 1; a.push({ s: s + r.f(-20, 20), off: I.jepit(lc + sd * (w / 2 + r.f(5, 10)), -26, 26), r: r.f(2.4, 3.6), type: r.pilih(T), rot: r.f(0, 6.28), spin: r.f(-0.6, 0.6), wob: r.f(0, 6), hit: 0 }); }
      s += (I.lerp(p < 0.2 ? 130 : 112, 84, p) + r.f(-12, 12)) * rapat;
    }
    return a;
  }
  function kena(C, apa) { if (C.inv > 0) return; C.lives--; C.hits++; C.inv = 2; C.ev.push(['kena', apa]); if (apa === 'arus') { C.d = I.pus.C(C.s); C.vd = 0; } if (C.lives <= 0) C.usai = true; }
  gerak('pusaran', {
    n: 'Arus Pusaran', teks: function (s) { return s + ' m'; },
    buat: function (r) { return { bibit: r.i(1, 2000000000) }; },
    baru: function (P) { var C = { k: 0, ev: [], usai: false, r: I.acak(P.bibit), lap: 0, s: 0, d: 0, vd: 0, lives: 3, hits: 0, inv: 1.2, out: 0, bolts: [], nextBolt: 6, time: 0, in: 0 }; C.deb = puing(C); return C; },
    sahkan: function (k, v) { return k === 'k' && (v === -1 || v === 0 || v === 1); },
    masuk: function (C, k, v) { C.in = v; },
    langkah: function (C) {
      var p = I.jepit(C.s / ST, 0, 1), v = (34 + 10 * p) * Math.min(2.6, 1 + 0.2 * C.lap), i, t; C.time += DT; t = C.time; C.s += v * DT; C.v = v;
      C.vd += (C.in * 50 * Math.min(1.7, 1 + 0.12 * C.lap) - C.vd) * Math.min(1, DT * 8);
      C.d += (C.vd - 14 * halus((p - 0.3) / 0.7) + I.sin(t * 0.9) * 3) * DT;
      if (C.d > 28) { C.d = 28; C.vd = Math.min(0, C.vd); } if (C.d < -28) { C.d = -28; C.vd = Math.max(0, C.vd); }
      if (Math.abs(C.d - I.pus.C(C.s)) > I.pus.W(C.s) / 2 + 1.5) C.out += DT; else C.out = Math.max(0, C.out - DT * 1.5);
      C.grace = (C.lap ? 1.1 : p < 0.33 ? 1.6 : 1.25); if (C.out > C.grace) { C.out = 0; kena(C, 'arus'); }
      for (i = 0; i < C.deb.length && !C.usai; i++) { var o = C.deb[i]; if (o.hit || o.s < C.s - 10 || o.s > C.s + 10) continue; if (Math.abs(o.s - C.s) < 3.6 + o.r * 0.6 && Math.abs(o.off + I.sin(t * 0.6 + o.wob) * 1.5 - C.d) < 1.6 + o.r * 0.6) { o.hit = 1; kena(C, 'puing'); } }
      if (p > 0.12 || C.lap) {
        C.nextBolt -= DT;
        if (C.nextBolt <= 0) {
          C.nextBolt = C.r.f(3.8, 6) * (1 - 0.4 * p) * Math.max(0.5, 1 - C.lap * 0.12); var st = C.s + v * 1.15;
          if (st > ST - 10 || C.deb.some(function (x) { return !x.hit && Math.abs(x.s - st) < 26; })) C.nextBolt = 0.35;
          else C.bolts.push({ s: st, d: I.jepit(I.pus.C(st) + C.r.f(-5, 5), -25, 25), r: 6 + 1.5 * p, warn: 1.15, age: 0, sAge: 0, struck: false, seed: C.r() * 1000 });
        }
      }
      for (i = C.bolts.length - 1; i >= 0; i--) { var B = C.bolts[i]; B.age += DT; if (!B.struck && B.age >= B.warn) { B.struck = true; C.ev.push(['sambar', B]); if (!C.usai && I.hyp(B.s - C.s, B.d - C.d) < B.r - 0.3) kena(C, 'petir'); } if (B.struck) { B.sAge += DT; if (B.sAge > 1.4) C.bolts.splice(i, 1); } }
      if (C.inv > 0) C.inv -= DT;
      if (C.s >= ST && !C.usai) { C.lap++; C.s = 0; C.d = 0; C.vd = 0; C.out = 0; C.inv = 1.2; C.bolts = []; C.nextBolt = 3; C.deb = puing(C); C.ev.push(['lap', C.lap]); }
    },
    hasil: function (C) { return { s: Math.floor((C.lap * ST + C.s) / 4), w: C.k }; }
  });

  /* ================= Adu Gasing ================= */
  var RT = 0.17, CAP = 22, TILT = 5, RING = 0.9, ZN = [0.68, 0.86];
  function rebah(C, T, sb) { if (!T.alive) return; T.alive = false; T.fallT = 0; T.restA = T.td; T.cause = sb || (T.w >= 1 ? 'w' : 's'); T.downAt = C.dt; C.ev.push(['rebah', T.me]); }
  function satu(C, T) {
    T.ang += (6 + 34 * T.s) * DT;
    if (!T.alive) { T.fallT += DT; T.vx *= 1 - 3 * DT; T.vy *= 1 - 3 * DT; T.x += T.vx * DT; T.y += T.vy * DT; return; }
    T.s -= (0.021 + 0.035 * T.w) * DT; T.w += Math.max(0, 0.01 + (0.62 - T.s) * 0.1) * DT + (T.me ? 0.0045 * C.round * DT : 0); T.td += (1.4 + 3.2 * T.w) * DT; T.flash = Math.max(0, T.flash - DT * 2); T.ram = Math.max(0, T.ram - DT);
    var ax = -T.x * 1.45 - T.y * 0.4 * T.s + C.r.f(-1, 1) * T.w * 1.4, ay = -T.y * 1.45 + T.x * 0.4 * T.s + C.r.f(-1, 1) * T.w * 1.4;
    T.vx += ax * DT; T.vy += ay * DT; T.vx *= 1 - 0.38 * DT; T.vy *= 1 - 0.38 * DT; T.x += T.vx * DT; T.y += T.vy * DT;
    var r = I.hyp(T.x, T.y), lim = 1 - RT * 0.9;
    if (r > lim) { var nx = T.x / r, ny = T.y / r, vr = T.vx * nx + T.vy * ny; T.x = nx * lim; T.y = ny * lim; if (vr > 0) { T.vx -= 1.7 * vr * nx; T.vy -= 1.7 * vr * ny; T.w += 0.04 * vr; C.ev.push(['tepi', vr]); } }
    if (T.w >= 1 || T.s <= 0.06) rebah(C, T);
  }
  function tabrak(C, A, B) {
    var dx = B.x - A.x, dy = B.y - A.y, d = I.hyp(dx, dy) || 0.0001; if (d >= RT * 2) return;
    var nx = dx / d, ny = dy / d, rel = (A.vx - B.vx) * nx + (A.vy - B.vy) * ny, ov = RT * 2 - d; A.x -= nx * ov / 2; A.y -= ny * ov / 2; B.x += nx * ov / 2; B.y += ny * ov / 2;
    var kick = 0.12 + 0.18 * (A.s + B.s) / 2, j = Math.max(rel, 0) * 0.92 + kick; A.vx -= j * nx; A.vy -= j * ny; B.vx += j * nx; B.vy += j * ny;
    var imp = Math.max(0.2, Math.max(rel, 0) + kick), wA = imp * 0.13 * (1 + I.jepit(B.s - A.s, -0.5, 0.5)) + 0.01, wB = imp * 0.13 * (1 + I.jepit(A.s - B.s, -0.5, 0.5)) + 0.01;
    if (A.ram > 0) { var bB = (0.06 + 0.2 * A.ramQ) * I.jepit(1 + (A.s - B.s) * 1.1, 0.5, 1.5); wB += bB; wA *= 0.25; B.s -= 0.02 * A.ramQ; A.ram = 0; C.ev.push(['hantam', true, bB]); }
    if (B.ram > 0) { var bA = (0.04 + 0.13 * B.ramQ) * I.jepit(1 + (B.s - A.s) * 1.1, 0.5, 1.5); wA += bA; wB *= 0.25; A.s -= 0.02 * B.ramQ; B.ram = 0; C.ev.push(['hantam', false, bA]); }
    if (A.alive) A.w += wA; if (B.alive) B.w += wB; A.s -= 0.012 * imp; B.s -= 0.012 * imp; C.sinceHit = 0; C.ev.push(['benturan', imp, nx, ny]);
  }
  function rondeGasing(C) {
    var s = I.jepit(0.54 + 0.06 * C.round + C.r.f(-0.02, 0.02), 0.3, 1.45); C.phase = 'wind'; C.power = 0; C.pdir = 1; C.holding = false; C.tops = []; C.str = s; C.oppPct = Math.round(Math.min(1, s) * 100);
    C.aiSentil = (s >= 0.87 ? 3 : s > 0.7 ? 2 : 1) + Math.floor(C.round / 6); C.aiReact = 0; C.aiHcd = C.r.f(2, 3); C.tiltOn = false; C.hcd = 0; C.ring = { on: false, t: 0, cool: 0, sweetCue: false }; C.perfect = false; C.pct = 0; C.inZ = false; C.tunda = 0; C.ev.push(['ronde']);
  }
  gerak('gasing', {
    n: 'Adu Gasing', teks: function (s) { return s + ' lawan'; }, maks: 60 * 1500,
    buat: function (r) { return { bibit: r.i(1, 2000000000) }; },
    baru: function (P) { var C = { k: 0, ev: [], usai: false, r: I.acak(P.bibit), round: 0, menang: 0, dt: 0, throwT: 0, aimT: 0, aimOff: 0, qW: 0, qA: 0, sentil: 3, sentilMax: 3, sinceHit: 0, meWin: false }; rondeGasing(C); return C; },
    sahkan: function (k, v) { return (k === 't' || k === 'l' || k === 's' || k === 'h') && v == null; },
    masuk: function (C, k) {   // t tekan · l lepas · s sentil · h hantam
      var P = C.tops[0], O = C.tops[1];
      if (k === 't') {
        if (C.phase === 'wind') C.holding = true;
        else if (C.phase === 'aim') {
          var off = C.aimOff, str = C.str; C.qA = I.jepit(1 - Math.abs(off) * 1.1, 0.15, 1); C.perfect = C.inZ && C.qA >= 0.88; C.pct = Math.round(100 * (0.5 * C.qW + 0.5 * C.qA)); if (C.perfect) C.pct = Math.max(90, C.pct);
          var oo = C.r.f(-1, 1) * Math.max(0.03, 1.05 - str) * 0.7; C.sentilMax = C.perfect ? 4 : 3; C.sentil = C.sentilMax;
          C.tops = [{ me: true, x: off * 0.72, y: 0.3, vx: -off * 0.25, vy: -0.6, s: 0.55 + 0.45 * C.qW + (C.perfect ? 0.08 : 0), w: 0.06 + (1 - C.qA) * 0.3, ang: 0, td: C.r.f(0, I.TAU), alive: true, fallT: 0, restA: 0, flash: 0, ram: 0, ramQ: 0, cause: '', downAt: 0 },
            { me: false, x: oo, y: -0.32, vx: -oo * 0.25, vy: 0.6, s: 0.55 + 0.45 * str, w: 0.06 + Math.max(0, 1 - str) * 0.3, ang: 1, td: C.r.f(0, I.TAU), alive: true, fallT: 0, restA: 0, flash: 0, ram: 0, ramQ: 0, cause: '', downAt: 0 }];
          C.phase = 'throw'; C.throwT = 0; C.ev.push(['lempar']);
        }
      } else if (k === 'l') {
        if (C.phase !== 'wind' || !C.holding) return; C.holding = false; if (C.power < 0.06) { C.power = 0; return; }
        var p = C.power; C.inZ = p >= ZN[0] && p <= ZN[1]; C.qW = C.inZ ? 1 : I.jepit(1 - Math.min(Math.abs(p - ZN[0]), Math.abs(p - ZN[1])) * 2.4, 0.3, 0.95); C.phase = 'pre-aim'; C.tunda = 0.35; C.ev.push(['lilit', C.inZ, p < ZN[0]]);
      } else if (C.phase === 'duel' && P && P.alive) {
        if (k === 's') {
          if (C.sentil <= 0) { C.ev.push(['sentil', 'habis']); return; } if (P.w < 0.3) { C.ev.push(['sentil', 'belum']); return; }
          var rk = C.ring.on ? C.ring.t / RING : 0, jt = C.ring.on && rk >= 0.64 && rk <= 0.96; C.sentil--; P.w = Math.max(0.04, P.w - (jt ? 0.44 : 0.26)); P.s = Math.min(1.1, P.s + (jt ? 0.04 : 0.012)); P.flash = 1;
          if (jt && C.round < 5) C.sentil = Math.min(C.sentilMax, C.sentil + 1);   // lawan keenam ke atas: sentil jitu tidak lagi mengembalikan sentil
          C.ev.push(['sentil', jt ? 'jitu' : rk > 0.96 ? 'telat' : 'biasa']); C.ring.on = false; C.ring.cool = 0.3; C.ring.sweetCue = false;
        } else if (O.alive && C.hcd <= 0) {
          var dx = O.x - P.x, dy = O.y - P.y, d = I.hyp(dx, dy) || 0.0001, nx = dx / d, ny = dy / d, cl = (P.vx - O.vx) * nx + (P.vy - O.vy) * ny, qd = I.jepit(1 - (d - RT * 2) / 0.42, 0, 1), qc = I.jepit(0.5 + cl * 0.6, 0, 1), ps = 0.6 + 0.35 * qd;
          P.vx += nx * ps; P.vy += ny * ps; P.s = Math.max(0.07, P.s - (0.015 + 0.02 * (1 - qd))); P.w += 0.006 + 0.02 * (1 - qd); P.ram = 0.5; P.ramQ = I.jepit(qd * 0.78 + qc * 0.22, 0, 1) * (qd > 0 ? 1 : 0.35); C.hcd = 1.2; C.ev.push(['serang']);
        }
      }
    },
    langkah: function (C) {
      if (C.phase === 'wind') { if (C.holding) { C.power += C.pdir * (0.95 + Math.min(8, C.round) * 0.09) * DT; if (C.power >= 1) { C.power = 1; C.pdir = -1; } else if (C.power <= 0) { C.power = 0; C.pdir = 1; } } return; }
      if (C.phase === 'pre-aim') { C.tunda -= DT; if (C.tunda <= 0) { C.phase = 'aim'; C.aimT = C.r.f(0, 3); C.aimOff = I.sin(C.aimT); C.ev.push(['bidik']); } return; }
      if (C.phase === 'aim') { C.aimT += DT * (2.6 + Math.min(8, C.round) * 0.3); C.aimOff = I.sin(C.aimT); return; }
      if (C.phase === 'throw') { C.throwT += DT; if (C.throwT >= 0.5) { C.phase = 'duel'; C.dt = 0; C.sinceHit = 0; C.hcd = 0.4; C.ev.push(['duel']); } return; }
      var P = C.tops[0], O = C.tops[1];
      if (C.phase === 'settle') { satu(C, P); satu(C, O); C.tunda -= DT; if (C.tunda <= 0) { if (C.meWin) { C.round++; rondeGasing(C); } else C.usai = true; } return; }
      C.dt += DT; C.sinceHit += DT; C.hcd = Math.max(0, C.hcd - DT);
      if (C.dt > CAP - TILT) { if (!C.tiltOn) { C.tiltOn = true; C.ev.push(['miring']); } var ta = C.dt * 0.9; [P, O].forEach(function (T) { if (!T.alive) return; T.w += 0.065 * DT; T.vx += I.cos(ta) * 0.4 * DT; T.vy += I.sin(ta) * 0.4 * DT; }); }
      satu(C, P); satu(C, O); if (P.alive && O.alive) tabrak(C, P, O);
      if (P.alive && O.alive && C.sinceHit > 2) { var ux = O.x - P.x, uy = O.y - P.y, u = I.hyp(ux, uy) || 1; P.vx += ux / u * 0.5 * DT; P.vy += uy / u * 0.5 * DT; O.vx -= ux / u * 0.5 * DT; O.vy -= uy / u * 0.5 * DT; }
      var R = C.ring;
      if (P.alive) { if (R.cool > 0) R.cool -= DT; if (!R.on && R.cool <= 0 && P.w >= 0.3 && C.sentil > 0) { R.on = true; R.t = 0; R.sweetCue = false; C.ev.push(['cincin']); } if (R.on) { R.t += DT; if (!R.sweetCue && R.t >= 0.64 * RING) { R.sweetCue = true; C.ev.push(['jitu']); } if (P.w < 0.25 || C.sentil <= 0) R.on = false; } } else R.on = false;
      if (O.alive && C.aiSentil > 0 && O.w > 0.5) { C.aiReact += DT; if (C.aiReact > 0.3 + Math.max(0, 1 - C.str) * 0.3) { C.aiReact = 0; C.aiSentil--; O.w = Math.max(0.05, O.w - 0.34); O.flash = 1; C.ev.push(['lawansentil']); } }
      C.aiHcd -= DT;
      if (O.alive && P.alive && C.aiHcd <= 0) {
        var ex = P.x - O.x, ey = P.y - O.y, e = I.hyp(ex, ey) || 0.0001;
        if (e < RT * 2 + 0.14) { C.aiHcd = C.r.f(1.8, 2.8); if (C.r() < 0.45 + 0.5 * C.str) { O.vx += ex / e * 0.85; O.vy += ey / e * 0.85; O.s -= 0.02; O.ram = 0.5; O.ramQ = I.jepit((0.35 + 0.5 * C.str) * C.r.f(0.7, 1), 0, 1.4); } } else C.aiHcd = 0.15;
      }
      if (C.dt >= CAP && P.alive && O.alive) rebah(C, P.s - P.w >= O.s - O.w ? O : P, 'w');
      if (!P.alive || !O.alive) { C.phase = 'settle'; C.tunda = 1.7; C.meWin = P.alive || (!O.alive && (P.downAt > O.downAt || (P.downAt === O.downAt && P.s >= O.s))); if (C.meWin) C.menang++; R.on = false; C.ev.push(['hasil', C.meWin]); }
    },
    hasil: function (C) { return { s: C.menang, w: C.k }; }
  });

  /* ================= Jaring Angin ================= */
  var DR = I.PI / 180;
  gerak('angin', {
    n: 'Jaring Angin', teks: function (s) { return I.detik(s * 100); },
    buat: function (r) { return { bibit: r.i(1, 2000000000) }; },
    baru: function (P) { var r = I.acak(P.bibit), C = { k: 0, ev: [], usai: false, r: r, p: 0.5, time: 0, warn: 0, nextBolt: 22, nextChange: r.f(2.4, 3.2), in: 0, align: 0, back: false, d: 0, TOL: 24 * DR }; C.wa = r.f(0, I.TAU); C.wt = C.wa; C.sa = C.wa + (r() < 0.5 ? 1 : -1) * r.f(0.6, 1); return C; },
    sahkan: function (k, v) { return k === 'k' ? v === -1 || v === 0 || v === 1 : k === 'g' && I.bulat(v, -3200, 3200); },
    masuk: function (C, k, v) { if (k === 'k') C.in = v; else C.sa += v / 1000; },   // g = geseran jari (milirad)
    langkah: function (C) {
      var r = C.r, d; C.time += DT; d = C.d = Math.min(1, C.time / 75); C.TOL = I.lerp(24, 13, d) * DR;
      C.nextChange -= DT; if (C.nextChange <= 0) { var sp = I.lerp(55, 125, d) * DR; C.wt = C.wa + (r() < 0.5 ? -1 : 1) * r.f(sp * 0.6, sp); C.nextChange = I.lerp(3.6, 1.15, d) * r.f(0.85, 1.2); C.ev.push(['ganti']); }
      var turn = I.lerp(60, 165, d) * DR * DT, q = I.selisih(C.wa, C.wt); C.wa += I.jepit(q, -turn, turn) + I.sin(C.time * 0.7) * I.lerp(0, 18, d) * DR * DT;
      C.nextBolt -= DT; if (C.nextBolt <= 0.75 && C.warn === 0) { C.warn = 0.001; C.ev.push(['tanda']); } if (C.warn > 0) C.warn += DT;
      if (C.nextBolt <= 0) { C.warn = 0; C.nextBolt = r.f(5.2, 7.6) * I.lerp(1, 0.6, d); C.wa += I.PI + r.f(-0.35, 0.35); C.wt = C.wa; C.nextChange = r.f(1.2, 2.2); C.ev.push(['kilat', r.f(0.2, 0.8), r.i(1, 1000000)]); }
      C.sa += C.in * 2.6 * DT;
      var e = Math.abs(I.selisih(C.sa, C.wa)), T = C.TOL, g; g = e < T ? I.lerp(0.075, 0.03, d) : e < T * 2 ? I.lerp(0.02, -0.05, (e - T) / T) : -0.06 - 0.07 * d;
      C.align = e < T ? 1 : e < T * 2 ? 0.5 : 0; C.back = g < 0; C.gain = g; C.p = I.jepit(C.p + g * DT, 0, 1); if (C.p <= 0) C.usai = true;
    },
    hasil: function (C) { return { s: Math.floor(C.k / 6), w: 0 }; }
  });

  /* ================= Selam Mutiara ================= */
  gerak('selam', {
    n: 'Selam Mutiara', teks: function (s, w) { return s ? s + ' mutiara · ' + I.detik(w) : 'napas habis'; }, maks: 60 * 240,
    buat: function (r) {
      var m = [], n = 0; while (m.length < 18 && n++ < 4000) { var x = r.i(60, 840), y = r.i(230, 535); if (I.hyp(x - 450, y - 528) > 70 && m.every(function (q) { return I.hyp(q[0] - x, q[1] - y) > 62; })) m.push([x, y]); }
      return { mutiara: m, celah: [[96, 400], [808, 320], [140, 500], [760, 470]].map(function (v) { return [v[0], v[1] + r.i(-30, 25)]; }), ubur: [[300, 300], [610, 260], [520, 420], [250, 470], [700, 400]].map(function (j) { return [j[0] + r.i(-40, 40), j[1] + r.i(-20, 20), r.i(30, 60), r.i(55, 100)]; }), arus: [r.i(60, 95) * (r() < 0.5 ? -1 : 1), r.i(80, 125) * (r() < 0.5 ? -1 : 1)], belut: [r.i(300, 360), r.i(385, 440)] };
    },
    baru: function (P) {
      return { k: 0, ev: [], usai: false, x: 450, y: 60, vx: 0, vy: 0, breath: 60, dive: false, steer: 0, ptrX: null, heart: false, beads: 0, t: 0, hitCd: 0, band: 0, bandOk: false, crossed: false, wasDeep: false, naik: false, dizzy: 0,
        vents: P.celah.map(function (v, i) { return { x: v[0], y: v[1], used: false, ph: i }; }), jelly: P.ubur.map(function (j, i) { return { x0: j[0], y0: j[1], x: j[0], y: j[1], ph: i * 1.7, amp: j[2], sp: j[3] / 100 }; }),
        eels: [{ x: 70, y: P.belut[0], dir: 1, ph: 0, out: 0 }, { x: 830, y: P.belut[1], dir: -1, ph: 1.3, out: 0 }], pearls: P.mutiara.map(function (p, i) { return { x: p[0], y: p[1], got: false, ph: i }; }), bands: [{ y: 300, h: 34, f: P.arus[0] }, { y: 410, h: 36, f: P.arus[1] }] };
    },
    sahkan: function (k, v) { return k === 'd' ? v === 0 || v === 1 : k === 'k' ? v === -1 || v === 0 || v === 1 : k === 'x' && (v === null || I.bulat(v, -200, 1100)); },
    masuk: function (D, k, v) { if (k === 'd') D.dive = !!v; else if (k === 'k') D.steer = v; else D.ptrX = v; },
    langkah: function (D) {
      var W = 900, SURF = 54, LINE = 230, FL = 556, i; D.t += DT; D.hitCd = Math.max(0, D.hitCd - DT); D.dizzy = Math.max(0, D.dizzy - DT);
      function sakit(n, apa) { if (D.hitCd > 0) return false; D.breath = Math.max(0, D.breath - n); D.hitCd = 1.1; D.ev.push(['sakit', apa, n]); return true; }
      D.vx += (D.ptrX != null ? I.jepit((D.ptrX - D.x) / 80, -1, 1) : D.steer) * 420 * DT; D.vx *= 0.9587782345443288;   // 0,08 pangkat 1/60
      var hv = D.wasDeep && !D.crossed && !D.bandOk && !D.dive && Math.abs(D.y - LINE) < 22 && D.vy > -55; if (D.dive) D.vy += 260 * DT; else D.vy -= (hv ? 25 : 120) * DT;
      D.vy = I.jepit(D.vy, -95, 150); D.vy *= hv ? 0.9432323505575747 : 0.9848445060025462;   // 0,03 dan 0,4 pangkat 1/60
      for (i = 0; i < 2; i++) { var b = D.bands[i]; if (Math.abs(D.y - b.y) < b.h) D.vx += b.f * DT * (D.y / 400); }
      D.x = I.jepit(D.x + D.vx * DT, 40, W - 40); D.y = I.jepit(D.y + D.vy * DT, SURF, FL - 10);
      if (D.y > SURF + 8) D.breath -= DT * (D.dive ? 1.5 : 1); if (D.breath <= 0) { D.usai = true; return; } if (D.y > LINE + 40) D.wasDeep = true;
      D.vents.forEach(function (v) { if (!v.used && I.hyp(v.x - D.x, v.y - 20 - D.y) < 42) { v.used = true; D.breath = Math.min(60, D.breath + 8); D.ev.push(['napas']); } });
      D.jelly.forEach(function (j) { j.y = j.y0 + I.sin(D.t * j.sp + j.ph) * j.amp; j.x = j.x0 + I.sin(D.t * 0.3 + j.ph) * 20; if (I.hyp(j.x - D.x, j.y - D.y) < 30) sakit(8, 'ubur'); });
      D.eels.forEach(function (e) { var c = (D.t + e.ph) % 2.6, o = c > 1.7 ? I.sin((c - 1.7) / 0.9 * I.PI) : 0; e.out = o; if (o > 0.3 && I.hyp(e.x + e.dir * o * 90 - D.x, e.y - D.y) < 26) sakit(10, 'belut'); });
      D.pearls.forEach(function (p) { if (!p.got && I.hyp(p.x - D.x, p.y - D.y) < 26) { p.got = true; D.beads++; D.ev.push(['mutiara']); } });
      if (!D.heart && I.hyp(450 - D.x, 514 - D.y) < 40) { if ((D.t + 1.2) % 4 < 1.7) { D.heart = true; D.beads += 3; D.ev.push(['kima']); } else if (sakit(15, 'kima')) D.vy = -120; }
      if (D.wasDeep && !D.crossed) {
        if (Math.abs(D.y - LINE) < 22) { D.band += DT; if (D.band >= 2 && !D.bandOk) { D.bandOk = true; D.ev.push(['jernih']); } }
        if (D.y < LINE - 22) { D.crossed = true; if (!D.bandOk) { var h = Math.ceil(D.beads / 2); D.beads -= h; D.dizzy = 2; D.ev.push(['pusing', h]); } }
      }
      if (D.y <= SURF + 2 && D.wasDeep) { D.naik = true; D.usai = true; }
    },
    hasil: function (D) { return { s: D.naik ? D.beads : 0, w: Math.round(D.k * 1000 / 60) }; }
  });

  /* ================= Menyelinap ================= */
  gerak('sembunyi', {
    n: 'Menyelinap', teks: function (s) { return Math.floor(s / 10) + ',' + (s % 10) + ' m'; },
    buat: function (r) { return { bibit: r.i(1, 2000000000) }; },
    baru: function (P) { return { k: 0, ev: [], usai: false, r: I.acak(P.bibit), lap: 0, tekan: false, d: 0, v: 0, t: 0, kejar: -0.16, nyawa: 3, fase: 'aman', sisa: 2.4, lihat: 0, kebal: 0, kaki: 0, sem: 1, masuk: 0 }; },
    sahkan: function (k, v) { return k === 'k' && (v === 0 || v === 1); },
    masuk: function (G, k, v) { G.tekan = !!v; },
    langkah: function (G) {
      var c = Math.min(1, (G.lap + G.d) / 4), bisa = G.tekan && G.kebal < 0.9; G.t += DT; G.kebal = Math.max(0, G.kebal - DT);
      G.v += ((bisa ? 1 : 0) - G.v) * Math.min(1, DT * (bisa ? 7 : 12)); G.kaki += DT * 11 * G.v; G.sem += ((G.v < 0.15 ? 1 : 0) - G.sem) * Math.min(1, DT * 11); G.d += DT * G.v / 22;
      G.kejar += DT / I.lerp(50, 33, c); G.sisa -= DT; var aba = I.lerp(0.8, 0.46, c), ter = G.fase === 'awas' ? 1 - Math.max(0, G.sisa) / aba : G.fase === 'lihat' ? 1 : 0; G.lihat += (ter - G.lihat) * Math.min(1, DT * 14);
      if (G.sisa <= 0) {
        if (G.fase === 'aman') { G.fase = 'awas'; G.sisa = aba; G.ev.push(['awas']); }
        else if (G.fase === 'awas') { G.fase = 'lihat'; G.sisa = 0.9 + G.r() * 0.9; G.masuk = G.t; G.ev.push(['lihat']); }
        else { G.fase = 'aman'; G.sisa = I.lerp(1.9, 0.95, c) + G.r() * I.lerp(1.5, 1.2, c); G.ev.push(['aman']); }
      }
      if (G.fase === 'lihat' && G.v > 0.25 && G.t - G.masuk > 0.22 && G.kebal <= 0) { G.nyawa--; G.kebal = 1.7; G.kejar = Math.min(G.d - 0.03, G.kejar + 0.05); G.sisa = Math.min(G.sisa, 0.5); G.ev.push(['ketahuan']); if (G.nyawa <= 0) { G.usai = true; return; } }
      if (G.kejar >= G.d - 0.005 && G.d + G.lap > 0.02) { G.ev.push(['susul']); G.usai = true; return; }
      if (G.d >= 1) { G.d -= 1; G.kejar -= 1; G.lap++; G.ev.push(['lap', G.lap]); }
    },
    hasil: function (G) { return { s: Math.floor((G.lap + G.d) * 1000), w: G.k }; }
  });

  /* ================= Buntuti di Keramaian ================= */
  gerak('buntuti', {
    n: 'Buntuti di Keramaian', teks: function (s) { return s + ' langkah'; },
    buat: function (r) { var a = [], x = 20; while (x < 6000) { a.push(x); x += r.i(14, 21); } return { bibit: r.i(1, 2000000000), lapak: a }; },
    baru: function (P) { return { k: 0, ev: [], usai: false, r: I.acak(P.bibit), lapak: P.lapak, hold: false, fz: 14, pl: 4, cur: 0, lost: 0, t: 0, st: 'jalan', stT: 2.2, spin: 0, fake: false, cd: 0, li: 0, lindung: false, sebab: '' }; },
    sahkan: function (k, v) { return k === 'k' && (v === 0 || v === 1); },
    masuk: function (C, k, v) { C.hold = !!v; },
    langkah: function (C) {
      var c = Math.min(1, C.fz / 420), e = I.jepit((C.fz - 420) / 700, 0, 1.6), r = C.r; C.t += DT; C.stT -= DT; C.cd = Math.max(0, C.cd - DT);
      function lagi() { return I.lerp(3, 1.25, c) + r() * I.lerp(2.2, 1.6, c) * Math.max(0.3, 1 - e * 0.6); }
      if (C.st === 'jalan') { C.fz += (I.lerp(2.6, 3.5, c) + e * 1.6) * DT; C.spin += DT * 6; if (C.stT <= 0) { C.st = 'tanda'; C.stT = I.lerp(0.65, 0.42, c); C.fake = r() < 0.15 + 0.2 * c; C.ev.push(['tanda']); } }
      else if (C.stT <= 0) { if (C.st === 'tanda' && !C.fake) { C.st = 'toleh'; C.stT = 1.1 + r() * 0.5; C.ev.push(['toleh']); } else { C.st = 'jalan'; C.stT = lagi(); } }
      if (C.hold) C.pl += I.lerp(3.9, 5, c) * DT; if (C.pl > C.fz - 3) C.pl = C.fz - 3;
      while (C.li < C.lapak.length && C.lapak[C.li] + 4 <= C.pl) C.li++; C.lindung = C.li < C.lapak.length && C.pl > C.lapak[C.li] - 4;
      var d = C.fz - C.pl; if (C.st === 'toleh' && C.cd <= 0 && ((C.hold && !C.lindung) || d < 6)) { C.cur++; C.cd = 0.9; C.ev.push(['curiga']); } if (d > 26) C.lost += DT / 1.6;
      if (C.cur >= 3) { C.sebab = 'lihat'; C.usai = true; } else if (C.lost >= 3) { C.sebab = 'hilang'; C.usai = true; }
    },
    hasil: function (C) { return { s: Math.floor(C.pl), w: C.k }; }
  });
})(typeof module === 'object' && module.exports ? require('./dasar') : PmInti);
