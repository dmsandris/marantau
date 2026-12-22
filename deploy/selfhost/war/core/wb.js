/* =====================================================================
 * Server Gelanggang · War of Captains, Laga Bebas 5 vs 5. Lapisan di atas core/sim.js: tanpa I/O, tanpa jam, tanpa acak selain S.rng.
 *   Dua tim (0 Fajar di barat, 1 Senja di timur), 4 Peran dengan satu keahlian, 8 pilar rantai (peluru tertahan), Kabut Menyempit,
 *   menang bila semua kapal lawan tenggelam; waktu habis: kapal hidup, lalu sisa HP (%), lalu damage, lalu seri.
 *   Stat kapal (hp, dmg, laju, jangkauan) dan kenop (cfg.wb) dibekukan database saat laga dibuat; klien hanya mengirim "tekan keahlian".
 *   Dipakai server dan klien (gambar + prediksi), lewat tools/sync-gelanggang.js.
 * ===================================================================== */
(function (root, fac) {
  if (typeof module === 'object' && module.exports) module.exports = fac(require('./sim'));
  else root.WarWb = fac(root.WarCore);
})(typeof self !== 'undefined' ? self : this, function (Core) {
  'use strict';
  var C = Core.C, DT = C.DT, TAU = Math.PI * 2;
  var PIL = Object.freeze({ N: 8, RAD: 330, R: 20 });
  var PERAN = Object.freeze(['penggempur', 'pemburu', 'benteng', 'rawat']);

  // [bawaan, min, maks]
  var KAL = {
    cdPenggempur: [25, 1, 300], cdPemburu: [20, 1, 300], cdBenteng: [30, 1, 300], cdRawat: [35, 1, 300],
    gandaDetik: [6, 1, 30], lajuKali: [1.6, 1, 3], lajuDetik: [4, 1, 20], besiKali: [0.5, 0, 1], besiDetik: [5, 1, 30],
    sembuh: [600, 0, 10000], radiusSembuh: [500, 50, 2000], kabutDps: [0.03, 0, 0.5], kabutSisa: [200, 80, 900],
    tabrak: [40, 0, 1000], putusDetik: [60, 5, 600]
  };
  function bersihCfg(c) {
    var o = {};
    c = c || {};
    Object.keys(KAL).forEach(function (k) { var v = +c[k]; o[k] = isFinite(v) && c[k] !== null && c[k] !== '' && c[k] !== undefined ? Core.clamp(v, KAL[k][1], KAL[k][2]) : KAL[k][0]; });
    return o;
  }
  function T(detik) { return Math.round(detik / DT); }
  function peranSah(p) { return PERAN.indexOf(p) >= 0 ? p : 'penggempur'; }
  function cdPeran(cfg, peran) { return peran === 'pemburu' ? cfg.cdPemburu : peran === 'benteng' ? cfg.cdBenteng : peran === 'rawat' ? cfg.cdRawat : cfg.cdPenggempur; }

  function posPilar(i) { var a = (i + 0.5) / PIL.N * TAU; return [Math.cos(a) * PIL.RAD, Math.sin(a) * PIL.RAD, PIL.R]; }
  function rint() { var r = []; for (var i = 0; i < PIL.N; i++) r.push(posPilar(i)); return r; }

  // Kabut mulai di 2/3 durasi (menit 10 dari 15) dan berhenti menyempit di 14/15 durasi (menit 14).
  function kabutR(cfg, durasi, tick) {
    var t = tick * DT, a = durasi * 2 / 3, b = durasi * 14 / 15;
    if (t <= a) return C.ARENA_R;
    if (t >= b) return cfg.kabutSisa;
    return C.ARENA_R + (cfg.kabutSisa - C.ARENA_R) * (t - a) / (b - a);
  }

  /* peserta: [{slot, tim, nama, bot, peran, cfg}]; cfg.wb = kenop beku (boleh sebagian). */
  function buat(seed, peserta, durasi) {
    var S = Core.buat(seed, peserta, durasi || 900), cfg = bersihCfg(peserta.length && peserta[0].cfg && peserta[0].cfg.wb);
    for (var i = 0; i < S.ships.length; i++) {
      var sh = S.ships[i], p = null;
      for (var j = 0; j < peserta.length; j++) if (peserta[j].slot === sh.slot) p = peserta[j];
      sh.peran = peranSah(p && (p.peran || (p.cfg && p.cfg.peran)));
      sh.siap = 0; sh.besi = 0; sh.ganda = 0; sh.bantu = 0; sh.sembuh = 0; sh.keluar = false; sh.tabrakCd = 0;
    }
    S.wb = { cfg: cfg, kena: {}, antre: [] };
    S.hook = HOOK; S.rint = rint();
    return S;
  }

  function hidupTim(S, tim) { var n = 0; for (var i = 0; i < S.ships.length; i++) if (S.ships[i].tim === tim && S.ships[i].hidup) n++; return n; }

  // bantuan: ikut memberi damage <= 8 dtk sebelum lawan tenggelam (penenggelam tidak dihitung)
  function catatMati(S, korban, pem) {
    var k = S.wb.kena[korban.slot] || {}, i, s;
    for (i = 0; i < S.ships.length; i++) {
      s = S.ships[i];
      if (s === pem || s.tim === korban.tim || k[s.slot] === undefined) continue;
      if (S.tick - k[s.slot] <= T(8)) s.bantu += 1;
    }
  }
  function tenggelam(S, sh, pem) {
    sh.hp = 0; sh.hidup = false; sh.v = 0; sh.tenggelamTick = S.tick + 1;
    if (pem) pem.tenggelamkan += 1;
    catatMati(S, sh, pem || null);
    S.ev.push(['x', sh.slot, pem ? pem.slot : 0]);
  }
  // kapal gugur di luar peluru: keluar sengaja, atau sambungan putus melewati batas
  function gugur(S, sh, sengaja) {
    if (!sh || !sh.hidup || S.over) return false;
    if (sengaja) sh.keluar = true;
    tenggelam(S, sh, null);
    return true;
  }

  function pakai(S, sh) {
    var cfg = S.wb.cfg, t = S.tick, i, s;
    if (t < sh.siap) return false;
    if (sh.peran === 'penggempur') sh.ganda = t + T(cfg.gandaDetik);
    else if (sh.peran === 'pemburu') { sh.kencang = cfg.lajuDetik; sh.kencangK = cfg.lajuKali; }
    else if (sh.peran === 'benteng') sh.besi = t + T(cfg.besiDetik);
    else {
      for (i = 0; i < S.ships.length; i++) {
        s = S.ships[i];
        if (!s.hidup || s.tim !== sh.tim) continue;
        if (Math.sqrt((s.x - sh.x) * (s.x - sh.x) + (s.y - sh.y) * (s.y - sh.y)) > cfg.radiusSembuh) continue;
        var naik = Math.min(cfg.sembuh, s.cfg.hp - s.hp);
        if (naik > 0) { s.hp += naik; sh.sembuh += naik; }
      }
    }
    sh.siap = t + T(cdPeran(cfg, sh.peran));
    S.ev.push(['j', 'pk', sh.slot, sh.peran]);
    return true;
  }

  function aiSkill(S, sh) {           // bot (hanya laga uji GM): pakai keahlian bila masuk akal
    if (S.tick < sh.siap) return false;
    if (sh.peran === 'benteng') return sh.hp < sh.cfg.hp * 0.7;
    if (sh.peran === 'rawat') { for (var i = 0; i < S.ships.length; i++) { var s = S.ships[i]; if (s.hidup && s.tim === sh.tim && s.hp < s.cfg.hp * 0.6) return true; } return false; }
    return S.tick > T(15);
  }

  var HOOK = {
    pra: function (S, inputs) {
      for (var i = 0; i < S.ships.length; i++) {
        var sh = S.ships[i];
        if (!sh.hidup) continue;
        if (sh.bot ? aiSkill(S, sh) : Core.bersih(inputs[sh.slot]).k === 1) pakai(S, sh);
      }
    },
    blok: function (S, bl, ox, oy) {          // true = peluru tertahan pilar
      for (var i = 0; i < PIL.N; i++) {
        var p = posPilar(i), dx = bl.x - ox, dy = bl.y - oy, l2 = dx * dx + dy * dy, t = l2 > 0 ? ((p[0] - ox) * dx + (p[1] - oy) * dy) / l2 : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        var cx = ox + dx * t - p[0], cy = oy + dy * t - p[1];
        if (cx * cx + cy * cy <= (p[2] + C.BALL_R) * (p[2] + C.BALL_R)) return true;
      }
      return false;
    },
    kena: function (S, korban, bl, dmg) {
      var k = S.wb.kena[korban.slot] || (S.wb.kena[korban.slot] = {});
      k[bl.own] = S.tick;
      return S.tick < korban.besi ? dmg * S.wb.cfg.besiKali : dmg;
    },
    mati: function (S, korban, pem) { catatMati(S, korban, pem); },
    pasca: function (S, dt) {
      var cfg = S.wb.cfg, t = S.tick, i, sh;
      // Salvo Ganda: tembakan pertama sesudah keahlian diikuti satu salvo lagi di sisi yang sama, tanpa biaya peluru dan isi ulang
      var sisa = [];
      for (i = 0; i < S.wb.antre.length; i++) {
        var q = S.wb.antre[i];
        if (t < q.at) { sisa.push(q); continue; }
        sh = Core.bySlot(S, q.slot);
        if (sh && sh.hidup) { var a = sh.ammo, r0 = sh.rl0, r1 = sh.rl1; sh.ammo = Math.max(1, a); Core.tembak(S, sh, q.sisi, 0); sh.ammo = a; sh.rl0 = r0; sh.rl1 = r1; }
      }
      S.wb.antre = sisa;
      for (i = 0; i < S.ev.length; i++) {
        var e = S.ev[i];
        if (e[0] !== 'f') continue;
        sh = Core.bySlot(S, e[1]);
        if (sh && t <= sh.ganda && !e.lanjut) { sh.ganda = 0; S.wb.antre.push({ at: t + T(0.35), slot: sh.slot, sisi: e[2] }); }
      }
      var z = kabutR(cfg, S.durasi, t);
      for (i = 0; i < S.ships.length; i++) {
        sh = S.ships[i];
        if (!sh.hidup) continue;
        // menabrak pilar: sedikit damage, paling cepat sekali per detik
        if (cfg.tabrak > 0 && t >= sh.tabrakCd && sh.v > 12) {
          for (var p = 0; p < PIL.N; p++) {
            var pl = posPilar(p), rx = sh.x - pl[0], ry = sh.y - pl[1], rm = pl[2] + C.SHIP_R + 0.5;
            if (rx * rx + ry * ry <= rm * rm) {
              sh.tabrakCd = t + T(1); sh.hp -= Math.min(sh.hp, cfg.tabrak); sh.kena += cfg.tabrak;
              S.ev.push(['h', sh.slot, 0, cfg.tabrak]);
              if (sh.hp <= 0) tenggelam(S, sh, null);
              break;
            }
          }
        }
        if (sh.hidup && Math.sqrt(sh.x * sh.x + sh.y * sh.y) > z) {
          sh.hp -= sh.cfg.hp * cfg.kabutDps * dt;
          if (sh.hp <= 0) tenggelam(S, sh, null);
        }
      }
    },
    akhir: function (S) {
      var n0 = hidupTim(S, 0), n1 = hidupTim(S, 1);
      if (n0 === 0 && n1 === 0) return { tim: -1, why: 'tenggelam' };
      if (n0 === 0) return { tim: 1, why: 'tenggelam' };
      if (n1 === 0) return { tim: 0, why: 'tenggelam' };
      if (S.tick * DT < S.durasi) return null;
      var hp = [0, 0], maks = [0, 0], dmg = [0, 0];
      for (var i = 0; i < S.ships.length; i++) { var s = S.ships[i]; hp[s.tim] += s.hidup ? s.hp : 0; maks[s.tim] += s.cfg.hp; dmg[s.tim] += s.dmg; }
      var banding = [[n0, n1], [hp[0] / (maks[0] || 1), hp[1] / (maks[1] || 1)], [dmg[0], dmg[1]]];
      for (var k = 0; k < banding.length; k++) if (Math.abs(banding[k][0] - banding[k][1]) > 1e-9) return { tim: banding[k][0] > banding[k][1] ? 0 : 1, why: 'waktu' };
      return { tim: -1, why: 'waktu' };
    }
  };

  // Ikut snapshot: jari-jari kabut, dan per kapal yang punya efek aktif [slot, besi(tick), kencang(dtk), ganda(tick)]
  function potret(S) {
    var ef = [];
    for (var i = 0; i < S.ships.length; i++) {
      var s = S.ships[i], b = Math.max(0, s.besi - S.tick), g = Math.max(0, s.ganda - S.tick), k = s.kencang > 0 ? Math.round(s.kencang * 100) / 100 : 0;
      if (s.hidup && (b || g || k)) ef.push([s.slot, b, k, g]);
    }
    return { z: Math.round(kabutR(S.wb.cfg, S.durasi, S.tick)), ef: ef };
  }
  function sisaSkill(S, sh) { return [Math.max(0, Math.ceil((sh.siap - S.tick) * DT))]; }

  return { PIL: PIL, PERAN: PERAN, KAL: KAL, bersihCfg: bersihCfg, peranSah: peranSah, posPilar: posPilar, kabutR: kabutR, buat: buat, potret: potret, sisaSkill: sisaSkill, gugur: gugur, hidupTim: hidupTim };
});
