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

  /* Jenis peluru (Panggung Terakhir G2, hanya laga Jhonpeace dengan JdGrandOn=1; di luar itu selalu Bola):
   *   0 Bola   : tiga bola lurus (sama dengan konstanta C di atas)
   *   1 Rantai : tiga bola terikat rantai, damage ke lambung kecil; perlambat kapal AI, isi bar layar Jhonpeace
   *   2 Anggur : tujuh butir sebaran lebar, jarak dekat; kacaukan awak kapal AI, isi bar awak Jhonpeace
   *   (pengali damage lambung tiap jenis ada di core/jd.js: rantaiDmg, anggurDmg). */
  var PEL = Object.freeze([
    Object.freeze({ n: 3, gap: 0.16, spread: 0.04, v: 260, life: 1.4 }),
    Object.freeze({ n: 3, gap: 0.10, spread: 0.03, v: 245, life: 1.4 }),
    Object.freeze({ n: 7, gap: 0.075, spread: 0.05, v: 250, life: 0.9 })
  ]);
  var EFEK = Object.freeze({ LAMBAT_K: 0.55, KACAU_K: 1.8 });   // kapal AI terkena Rantai: laju dan belok x0,55; terkena Anggur: isi ulang x1,8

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

  function pilihJenis(v) { v = +v; return v === 1 ? 1 : v === 2 ? 2 : 0; }
  function pilihSlot(v) { v = +v; return v === 1 || v === 2 || v === 3 || v === 4 || v === 5 || v === 6 ? v : 0; }

  // Masukan dibersihkan: apa pun yang dikirim klien, hasilnya selalu dalam batas.
  function bersih(i) {
    i = i || {};
    var t = +i.t, s = +i.s;
    return {
      q: (i.q | 0),
      t: isFinite(t) ? clamp(t, -1, 1) : 0,
      s: isFinite(s) ? clamp(s, 0, 1) : 0,
      l: !!i.l, r: !!i.r, o: !!i.o,      // o = oper Sorotan (hanya berarti di laga Jhonpeace)
      a: pilihJenis(i.a),                // a = jenis peluru 0 Bola, 1 Rantai, 2 Anggur (hanya berarti bila laga mengizinkan, lihat jd.js)
      k: pilihSlot(i.k)                  // k = slot skill yang ditekan (0 = tidak ada). Laga Jhonpeace: 1-3 skill kitab. Laga Bebas: 1 keahlian Peran, 4-6 skill kitab slot 1-3
    };
  }

  function cfgBersih(c) {
    c = c || {};
    function n(v, d, lo, hi) { v = +v; return isFinite(v) ? clamp(v, lo, hi) : d; }
    return {
      hp: n(c.hp, KFG.hp, 100, 20000), dmg: n(c.dmg, KFG.dmg, 1, 2000), vmax: n(c.vmax, KFG.vmax, 10, 120),
      turn: n(c.turn, KFG.turn, 0.2, 2), reload: n(c.reload, KFG.reload, 0.5, 20), ammo: n(c.ammo, KFG.ammo, 0, 9999) | 0,
      jk: n(c.jk, 1, 0.5, 2)          // pengali jangkauan peluru (Peran War of Captains); laga lain selalu 1
    };
  }

  // Bagian gerak + reload: SATU fungsi untuk server dan prediksi klien.
  function stepShip(sh, inp, dt, rint) {
    var cf = sh.cfg, mx = C.SAIL_RATE * dt, ds = inp.s - sh.sail;
    var lk = 1;                       // kapal AI yang terkena Rantai (sh.lambat > 0 dtk): lebih lambat; kapten tidak pernah terkena
    if (sh.lambat > 0) { lk = EFEK.LAMBAT_K; sh.lambat = sh.lambat > dt ? sh.lambat - dt : 0; }
    if (sh.kacau > 0) sh.kacau = sh.kacau > dt ? sh.kacau - dt : 0;
    if (sh.kencang > 0) { lk *= sh.kencangK || 1.6; sh.kencang = sh.kencang > dt ? sh.kencang - dt : 0; }   // Layar Angin (War of Captains)
    sh.sail += ds > mx ? mx : ds < -mx ? -mx : ds;
    var ik = sh.ikat > 0;             // terikat (Laga Bebas): tidak bisa berpindah, masih bisa memutar haluan dan menembak
    if (ik) { sh.ikat = sh.ikat > dt ? sh.ikat - dt : 0; sh.v = 0; }
    var ma = C.ACC * dt, dv = ik ? 0 : cf.vmax * lk * sh.sail - sh.v;
    sh.v += dv > ma ? ma : dv < -ma ? -ma : dv;
    sh.h = wrap(sh.h + inp.t * cf.turn * lk * (C.TURN_MIN + (1 - C.TURN_MIN) * (sh.v / cf.vmax)) * dt);
    sh.x += Math.cos(sh.h) * sh.v * dt;
    sh.y += Math.sin(sh.h) * sh.v * dt;
    var d = Math.sqrt(sh.x * sh.x + sh.y * sh.y), lim = C.ARENA_R - C.SHIP_R;
    if (d > lim) { var k = lim / d; sh.x *= k; sh.y *= k; sh.v *= 0.6; }
    if (rint) {                       // rintangan bulat [x, y, r] (pilar rantai Bab 4): kapal terdorong keluar
      for (var ri = 0; ri < rint.length; ri++) {
        var rx = sh.x - rint[ri][0], ry = sh.y - rint[ri][1], rm = rint[ri][2] + C.SHIP_R, rd2 = rx * rx + ry * ry;
        if (rd2 < rm * rm) { var rd = Math.sqrt(rd2) || 0.001; sh.x = rint[ri][0] + rx / rd * rm; sh.y = rint[ri][1] + ry / rd * rm; sh.v *= 0.7; }
      }
    }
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

  function tembak(S, sh, sisi, jn) {
    if (sh.ammo <= 0) return;
    sh.ammo -= 1;
    var rl = sh.kacau > 0 ? sh.cfg.reload * EFEK.KACAU_K : sh.cfg.reload;
    if (sisi === 0) sh.rl0 = rl; else sh.rl1 = rl;
    var base = sh.h + (sisi === 0 ? -Math.PI / 2 : Math.PI / 2);
    if (jn > 0) { tembakJenis(S, sh, sisi, base, jn); return; }
    for (var j = 0; j < C.VOLLEY; j++) {
      var a = base + (j - (C.VOLLEY - 1) / 2) * C.VOLLEY_GAP + (S.rng() - 0.5) * 2 * C.SPREAD;
      S.bullets.push({
        id: S.nextB++, x: sh.x + Math.cos(base) * 10, y: sh.y + Math.sin(base) * 10,
        vx: Math.cos(a) * C.BALL_V + Math.cos(sh.h) * sh.v, vy: Math.sin(a) * C.BALL_V + Math.sin(sh.h) * sh.v,
        life: C.BALL_LIFE * sh.cfg.jk, own: sh.slot, tim: sh.tim, dmg: sh.cfg.dmg
      });
    }
    S.ev.push(['f', sh.slot, sisi]);
  }
  // Rantai / Anggur: peluru membawa jn dan dmg0 (damage mentah kapal, dipakai bar layar/awak Jhonpeace); dmg = dmg0 x pengali lambung jenisnya
  function tembakJenis(S, sh, sisi, base, jn) {
    var P = PEL[jn], k = (S.pelK && S.pelK[jn]) || 1;
    for (var j = 0; j < P.n; j++) {
      var a = base + (j - (P.n - 1) / 2) * P.gap + (S.rng() - 0.5) * 2 * P.spread;
      S.bullets.push({
        id: S.nextB++, x: sh.x + Math.cos(base) * 10, y: sh.y + Math.sin(base) * 10,
        vx: Math.cos(a) * P.v + Math.cos(sh.h) * sh.v, vy: Math.sin(a) * P.v + Math.sin(sh.h) * sh.v,
        life: P.life, own: sh.slot, tim: sh.tim, dmg: sh.cfg.dmg * k, dmg0: sh.cfg.dmg, jn: jn
      });
    }
    S.ev.push(['f', sh.slot, sisi, jn]);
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
    var i, j, sh, H = S.hook;
    if (H && H.pra) H.pra(S, inputs, dt);          // laga bos (core/jd.js): AI, jam Sorotan/Tirai/tantrum, masukan kapal AI
    for (i = 0; i < S.ships.length; i++) {
      sh = S.ships[i];
      if (!sh.hidup) continue;
      var inp = bersih(inputs[sh.slot]);
      stepShip(sh, inp, dt, S.rint);
      var jn = H && H.jenis && (inp.l || inp.r) ? H.jenis(S, sh, inp) : 0;      // jenis peluru: hanya laga Jhonpeace dengan JdGrandOn=1
      if (inp.l && sh.rl0 <= 0) tembak(S, sh, 0, jn);
      if (inp.r && sh.rl1 <= 0) tembak(S, sh, 1, jn);
    }
    // tabrakan kapal: saling dorong (tanpa damage)
    for (i = 0; i < S.ships.length; i++) {
      var a = S.ships[i]; if (!a.hidup) continue;
      for (j = i + 1; j < S.ships.length; j++) {
        var b = S.ships[j]; if (!b.hidup) continue;
        var dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, m = (a.r || C.SHIP_R) + (b.r || C.SHIP_R);
        if (d2 < m * m && !(a.tetap && b.tetap)) {
          var d = Math.sqrt(d2) || 0.001, p = m - d, nx = dx / d, ny = dy / d, wa = a.tetap ? 0 : b.tetap ? 1 : 0.5;
          a.x -= nx * p * wa; a.y -= ny * p * wa; b.x += nx * p * (1 - wa); b.y += ny * p * (1 - wa);
        }
      }
    }
    // peluru
    var sisa = [];
    for (i = 0; i < S.bullets.length; i++) {
      var bl = S.bullets[i], ox = bl.x, oy = bl.y;
      bl.x += bl.vx * dt; bl.y += bl.vy * dt; bl.life -= dt;
      if (H && H.blok && H.blok(S, bl, ox, oy)) continue;          // peluru terserap pilar
      var kena = null, tmin = 1e9;
      for (j = 0; j < S.ships.length; j++) {
        sh = S.ships[j];
        if (!sh.hidup || sh.tim === bl.tim) continue;
        var dj = jarakSeg(sh.x, sh.y, ox, oy, bl.x, bl.y);
        if (dj <= (sh.r || C.SHIP_R) + C.BALL_R) {
          var dd = (sh.x - ox) * (sh.x - ox) + (sh.y - oy) * (sh.y - oy);
          if (dd < tmin) { tmin = dd; kena = sh; }
        }
      }
      if (kena) {
        var pem = bySlot(S, bl.own), mentah = H && H.kena ? H.kena(S, kena, bl, bl.dmg) : bl.dmg;
        var asli = kena.hp, nyata = Math.min(mentah, asli);
        kena.hp = asli - nyata; kena.kena += nyata;
        if (pem) pem.dmg += nyata;
        if (nyata > 0) S.ev.push(bl.jn ? ['h', kena.slot, bl.own, Math.round(nyata), bl.jn] : ['h', kena.slot, bl.own, Math.round(nyata)]);
        if (kena.hp <= 0) {
          kena.hidup = false; kena.v = 0; kena.tenggelamTick = S.tick + 1;
          if (pem) pem.tenggelamkan += 1;
          S.ev.push(['x', kena.slot, bl.own]);
          if (H && H.mati) H.mati(S, kena, pem);
        }
      } else if (bl.life > 0) sisa.push(bl);
    }
    S.bullets = sisa;
    S.tick += 1;
    if (H && H.pasca) H.pasca(S, dt);                // Tirai, peti, fase, pengisian amunisi
    if (H && H.akhir) { var oj = H.akhir(S); if (oj) S.over = oj; return S; }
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
      var bq = [q.id, r1(q.x), r1(q.y), r1(q.vx), r1(q.vy), r3(q.life), q.own];
      if (q.jn) { bq.push(q.besar ? 1 : 0, q.jn); } else if (q.besar) bq.push(1);       // indeks 7 = besar, indeks 8 = jenis (hanya bila bukan Bola)
      b.push(bq);
    }
    return { t: 's', k: S.tick, a: ack | 0, sh: sh, b: b, ev: S.ev };
  }

  return {
    C: C, PEL: PEL, EFEK: EFEK, KFG: KFG, mulberry32: mulberry32, clamp: clamp, wrap: wrap, ang: ang, bersih: bersih, cfgBersih: cfgBersih,
    stepShip: stepShip, tembak: tembak, buat: buat, step: step, potret: potret, bySlot: bySlot
  };
});
