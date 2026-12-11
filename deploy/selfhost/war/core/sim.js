/* =====================================================================
 * Server Gelanggang · inti simulasi MURNI (Fase B' prototipe)
 *   Tanpa I/O, tanpa jam: step(S, inputs, dt) hanya bergantung pada S dan rng bibit (mulberry32).
 *   Dipakai server (Node, module.exports) dan klien untuk prediksi (window.WarCore, lewat tools/sync-gelanggang.js).
 *   Rancangan: claude/KONSEP-Murka-Jhonpeace-Dandy-Lanjutan.md §11.2; War of Captains §10.
 *
 *   Satuan dunia: 1 unit ~ 1 sisi kapal; tick 20 Hz (DT = 0,05 dtk).
 *   Masukan klien HANYA kendali (kemudi, layar, tembak kiri/kanan), tidak pernah posisi, damage, atau stat.
 *   Pagar bawaan: laju belok dan kecepatan dibatasi stat kapal beku, laju tembak = reload, layar berubah bertahap,
 *   dan server mengonsumsi tepat satu masukan per tick (lihat ruang.js), jadi tak ada "lompat jarak" ataupun speedhack.
 * ===================================================================== */
(function (root, fac) {
  if (typeof module === 'object' && module.exports) module.exports = fac();
  else root.WarCore = fac();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var C = Object.freeze({
    DT: 0.05,            // dtk per tick (20 Hz)
    KIRIM_TIAP: 2,       // snapshot tiap 2 tick (10 Hz)
    ARENA_R: 900,        // jari-jari arena
    SHIP_R: 14,          // jari-jari tabrak kapal
    BALL_R: 3,
    BALL_V: 260,         // laju peluru (unit/dtk)
    BALL_LIFE: 1.4,      // umur peluru (dtk) => jangkauan ±364
    VOLLEY: 3,           // peluru per salvo
    VOLLEY_GAP: 0.16,    // sudut antar peluru (rad)
    SPREAD: 0.04,        // sebaran acak (rad)
    SAIL_RATE: 0.5,      // perubahan layar per dtk (0..1)
    ACC: 22,             // percepatan (unit/dtk^2)
    TURN_MIN: 0.35,      // belok minimal saat diam (bagian dari laju belok penuh)
    SPAWN_R: 620
  });

  var KFG = Object.freeze({  // stat kapal bawaan prototipe; Fase F menggantinya dengan game.jd_cfg_kapal (kapal asli)
    hp: 3000, dmg: 88, vmax: 55, turn: 0.9, reload: 2.6, ammo: 200
  });

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function wrap(a) { var p = Math.PI * 2; a = a % p; if (a > Math.PI) a -= p; else if (a < -Math.PI) a += p; return a; }
  function ang(a, b) { return wrap(a - b); }

  // Masukan dibersihkan: apa pun yang dikirim klien, hasilnya selalu dalam batas.
  function bersih(i) {
    i = i || {};
    var t = +i.t, s = +i.s;
    return {
      q: (i.q | 0),
      t: isFinite(t) ? clamp(t, -1, 1) : 0,
      s: isFinite(s) ? clamp(s, 0, 1) : 0,
      l: !!i.l, r: !!i.r
    };
  }

  function cfgBersih(c) {
    c = c || {};
    function n(v, d, lo, hi) { v = +v; return isFinite(v) ? clamp(v, lo, hi) : d; }
    return {
      hp: n(c.hp, KFG.hp, 100, 20000), dmg: n(c.dmg, KFG.dmg, 1, 2000), vmax: n(c.vmax, KFG.vmax, 10, 120),
      turn: n(c.turn, KFG.turn, 0.2, 2), reload: n(c.reload, KFG.reload, 0.5, 20), ammo: n(c.ammo, KFG.ammo, 0, 9999) | 0
    };
  }

  // Bagian gerak + reload: SATU fungsi untuk server dan prediksi klien.
  function stepShip(sh, inp, dt) {
    var cf = sh.cfg, mx = C.SAIL_RATE * dt, ds = inp.s - sh.sail;
    sh.sail += ds > mx ? mx : ds < -mx ? -mx : ds;
    var ma = C.ACC * dt, dv = cf.vmax * sh.sail - sh.v;
    sh.v += dv > ma ? ma : dv < -ma ? -ma : dv;
    sh.h = wrap(sh.h + inp.t * cf.turn * (C.TURN_MIN + (1 - C.TURN_MIN) * (sh.v / cf.vmax)) * dt);
    sh.x += Math.cos(sh.h) * sh.v * dt;
    sh.y += Math.sin(sh.h) * sh.v * dt;
    var d = Math.sqrt(sh.x * sh.x + sh.y * sh.y), lim = C.ARENA_R - C.SHIP_R;
    if (d > lim) { var k = lim / d; sh.x *= k; sh.y *= k; sh.v *= 0.6; }
    sh.rl0 = sh.rl0 > dt ? sh.rl0 - dt : 0;
    sh.rl1 = sh.rl1 > dt ? sh.rl1 - dt : 0;
  }

  /* peserta: [{slot, tim, nama, bot, cfg}], dikembalikan S dengan kapal diletakkan di tepi arena, menghadap tengah.
   *   tim 0 di kiri, tim 1 di kanan; 3+ tim tersebar melingkar. */
  function buat(seed, peserta, durasi) {
    var tims = [], ships = [];
    peserta.forEach(function (p) { if (tims.indexOf(p.tim) < 0) tims.push(p.tim); });
    tims.sort(function (a, b) { return a - b; });
    var perTim = {};
    peserta.forEach(function (p) { perTim[p.tim] = (perTim[p.tim] || 0) + 1; });
    var urut = {};
    peserta.forEach(function (p) {
      var ti = tims.indexOf(p.tim), n = perTim[p.tim], k = urut[p.tim] = (urut[p.tim] || 0) + 1;
      var dasar = tims.length === 2 ? (ti === 0 ? Math.PI : 0) : (ti / tims.length) * Math.PI * 2;
      var buka = n > 1 ? (k - 1 - (n - 1) / 2) * Math.min(0.42, 1.6 / n) : 0;
      var a = wrap(dasar + buka), cf = cfgBersih(p.cfg);
      ships.push({
        slot: p.slot, tim: p.tim, nama: p.nama || '', bot: !!p.bot, cfg: cf,
        x: Math.cos(a) * C.SPAWN_R, y: Math.sin(a) * C.SPAWN_R, h: wrap(a + Math.PI), v: 0, sail: 0.5,
        hp: cf.hp, rl0: 0, rl1: 0, ammo: cf.ammo, hidup: true,
        dmg: 0, kena: 0, tenggelamkan: 0, tenggelamTick: -1, ack: 0
      });
    });
    return {
      tick: 0, seed: seed | 0, rng: mulberry32(seed | 0), ships: ships, bullets: [], nextB: 1,
      durasi: durasi || 300, over: null, ev: []
    };
  }

  function bySlot(S, slot) {
    for (var i = 0; i < S.ships.length; i++) if (S.ships[i].slot === slot) return S.ships[i];
    return null;
  }

  function tembak(S, sh, sisi) {
    if (sh.ammo <= 0) return;
    sh.ammo -= 1;
    if (sisi === 0) sh.rl0 = sh.cfg.reload; else sh.rl1 = sh.cfg.reload;
    var base = sh.h + (sisi === 0 ? -Math.PI / 2 : Math.PI / 2);
    for (var j = 0; j < C.VOLLEY; j++) {
      var a = base + (j - (C.VOLLEY - 1) / 2) * C.VOLLEY_GAP + (S.rng() - 0.5) * 2 * C.SPREAD;
      S.bullets.push({
        id: S.nextB++, x: sh.x + Math.cos(base) * 10, y: sh.y + Math.sin(base) * 10,
        vx: Math.cos(a) * C.BALL_V + Math.cos(sh.h) * sh.v, vy: Math.sin(a) * C.BALL_V + Math.sin(sh.h) * sh.v,
        life: C.BALL_LIFE, own: sh.slot, tim: sh.tim, dmg: sh.cfg.dmg
      });
    }
    S.ev.push(['f', sh.slot, sisi]);
  }

  // jarak titik (px,py) ke segmen (ax,ay)-(bx,by)
  function jarakSeg(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = l2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    var cx = ax + dx * t - px, cy = ay + dy * t - py;
    return Math.sqrt(cx * cx + cy * cy);
  }

  /* Satu tick. inputs: {slot: masukan}. Mengembalikan S (diubah di tempat). */
  function step(S, inputs, dt) {
    dt = dt || C.DT;
    if (S.over) return S;
    S.ev = [];
    var i, j, sh;
    for (i = 0; i < S.ships.length; i++) {
      sh = S.ships[i];
      if (!sh.hidup) continue;
      var inp = bersih(inputs[sh.slot]);
      stepShip(sh, inp, dt);
      if (inp.l && sh.rl0 <= 0) tembak(S, sh, 0);
      if (inp.r && sh.rl1 <= 0) tembak(S, sh, 1);
    }
    // tabrakan kapal: saling dorong (tanpa damage)
    for (i = 0; i < S.ships.length; i++) {
      var a = S.ships[i]; if (!a.hidup) continue;
      for (j = i + 1; j < S.ships.length; j++) {
        var b = S.ships[j]; if (!b.hidup) continue;
        var dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, m = C.SHIP_R * 2;
        if (d2 < m * m) {
          var d = Math.sqrt(d2) || 0.001, p = (m - d) / 2, nx = dx / d, ny = dy / d;
          a.x -= nx * p; a.y -= ny * p; b.x += nx * p; b.y += ny * p;
        }
      }
    }
    // peluru
    var sisa = [];
    for (i = 0; i < S.bullets.length; i++) {
      var bl = S.bullets[i], ox = bl.x, oy = bl.y;
      bl.x += bl.vx * dt; bl.y += bl.vy * dt; bl.life -= dt;
      var kena = null, tmin = 1e9;
      for (j = 0; j < S.ships.length; j++) {
        sh = S.ships[j];
        if (!sh.hidup || sh.tim === bl.tim) continue;
        var dj = jarakSeg(sh.x, sh.y, ox, oy, bl.x, bl.y);
        if (dj <= C.SHIP_R + C.BALL_R) {
          var dd = (sh.x - ox) * (sh.x - ox) + (sh.y - oy) * (sh.y - oy);
          if (dd < tmin) { tmin = dd; kena = sh; }
        }
      }
      if (kena) {
        var asli = kena.hp, nyata = Math.min(bl.dmg, asli), pem = bySlot(S, bl.own);
        kena.hp = asli - nyata; kena.kena += nyata;
        if (pem) pem.dmg += nyata;
        S.ev.push(['h', kena.slot, bl.own, Math.round(nyata)]);
        if (kena.hp <= 0) {
          kena.hidup = false; kena.v = 0; kena.tenggelamTick = S.tick + 1;
          if (pem) pem.tenggelamkan += 1;
          S.ev.push(['x', kena.slot, bl.own]);
        }
      } else if (bl.life > 0) sisa.push(bl);
    }
    S.bullets = sisa;
    S.tick += 1;
    // akhir laga: tinggal satu tim, atau waktu habis (menang = sisa HP tim terbesar; seri = -1)
    var hidupTim = {}, nTim = 0, hpTim = {};
    for (i = 0; i < S.ships.length; i++) {
      sh = S.ships[i];
      hpTim[sh.tim] = (hpTim[sh.tim] || 0) + (sh.hidup ? sh.hp : 0);
      if (sh.hidup && !hidupTim[sh.tim]) { hidupTim[sh.tim] = 1; nTim++; }
    }
    if (nTim <= 1) {
      var mn = -1; for (var k in hidupTim) mn = +k;
      S.over = { tim: mn, why: 'tenggelam' };
    } else if (S.tick * dt >= S.durasi) {
      var best = -1, bv = -1, seri = false;
      for (var t in hpTim) { if (hpTim[t] > bv) { bv = hpTim[t]; best = +t; seri = false; } else if (hpTim[t] === bv) seri = true; }
      S.over = { tim: seri ? -1 : best, why: 'waktu' };
    }
    return S;
  }

  /* Potret untuk satu penerima: kapal [slot,x,y,h,v,sail,hp,rl0,rl1,hidup,ammo], peluru [id,x,y,vx,vy,life,own], ack. */
  function r1(x) { return Math.round(x * 10) / 10; }
  function r3(x) { return Math.round(x * 1000) / 1000; }
  function potret(S, ack) {
    var sh = [], b = [], i;
    for (i = 0; i < S.ships.length; i++) {
      var s = S.ships[i];
      sh.push([s.slot, r1(s.x), r1(s.y), r3(s.h), r1(s.v), r3(s.sail), Math.round(s.hp), r1(s.rl0), r1(s.rl1), s.hidup ? 1 : 0, s.ammo]);
    }
    for (i = 0; i < S.bullets.length; i++) {
      var q = S.bullets[i];
      b.push([q.id, r1(q.x), r1(q.y), r1(q.vx), r1(q.vy), r3(q.life), q.own]);
    }
    return { t: 's', k: S.tick, a: ack | 0, sh: sh, b: b, ev: S.ev };
  }

  return {
    C: C, KFG: KFG, mulberry32: mulberry32, clamp: clamp, wrap: wrap, ang: ang, bersih: bersih, cfgBersih: cfgBersih,
    stepShip: stepShip, buat: buat, step: step, potret: potret, bySlot: bySlot
  };
});
