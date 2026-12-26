/* =====================================================================
 * Server Gelanggang · War of Captains, Laga Bebas 5 vs 5. Lapisan di atas core/sim.js: tanpa I/O, tanpa jam, tanpa acak selain S.rng.
 *   Dua tim (0 Fajar di barat, 1 Senja di timur), kapal masing-masing (Peran opsional, '' = tanpa keahlian Peran), 8 pilar rantai (peluru tertahan), Kabut Menyempit,
 *   menang bila semua kapal lawan tenggelam; waktu habis: kapal hidup, lalu sisa HP (%), lalu damage, lalu seri.
 *   Stat kapal (hp, dmg, laju, jangkauan) dan kenop (cfg.wb) dibekukan database saat laga dibuat; klien hanya mengirim "tekan keahlian".
 *   Skill kitab (cfg.sk, kunci netral v1..v6) dibawa dari slot kapten: v1 sambaran beruntun, v2 kubah, v3 sekali per laga,
 *   v4 hujan area, v5 pulihkan seluruh tim (sekali per laga), v6 ikat lawan di area.
 *   Kejadiannya sama dengan laga Jhonpeace (['j','sk'|'sh'|'sa']) ditambah ['j','ar',pemilik,kode,x,y,radius] (area) dan ['j','pl',slot,hp]
 *   (dipulihkan), terlihat semua kapten tanpa nama; daftar dan jeda hanya untuk pemilik.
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
    tabrak: [40, 0, 1000], putusDetik: [60, 5, 600],
    skOn: [1, 0, 1], skCdKali: [2, 0.5, 10], skBuka: [8, 0, 120],
    skV1Kali: [2.5, 0, 20], skV1Kena: [85, 0, 100], skV1N: [3, 1, 6], skV1Sela: [0.4, 0.1, 2], skV1Jarak: [420, 100, 900],
    skV2Detik: [4, 1, 15], skV3Kali: [10, 0, 40], skV3Jarak: [560, 100, 900],
    skV4Kali: [3, 0, 20], skV4Jarak: [500, 100, 900], skV4Radius: [220, 50, 600],
    skV5Pulih: [25, 0, 100], skV6Jarak: [500, 100, 900], skV6Radius: [220, 50, 600], skV6Detik: [4, 1, 10]
  };
  function bersihCfg(c) {
    var o = {};
    c = c || {};
    Object.keys(KAL).forEach(function (k) { var v = +c[k]; o[k] = isFinite(v) && c[k] !== null && c[k] !== '' && c[k] !== undefined ? Core.clamp(v, KAL[k][1], KAL[k][2]) : KAL[k][0]; });
    return o;
  }
  function T(detik) { return Math.round(detik / DT); }
  // '' = tanpa Peran (Laga Bebas sejak 0206: kapal asli kapten, tanpa keahlian Peran); nilai asing tetap jatuh ke penggempur
  function peranSah(p) { return p === '' ? '' : PERAN.indexOf(p) >= 0 ? p : 'penggempur'; }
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

  // Daftar skill kitab kapten, beku dari database: [{i: slot 1-3, v: 'v1'..'v6', cd: dtk, n: nama}]
  var VALID = { v1: 1, v2: 1, v3: 1, v4: 1, v5: 1, v6: 1 };
  function bersihSk(raw) {
    var o = [], pakaiV = {}, i;
    if (!Array.isArray(raw)) return o;
    for (i = 0; i < raw.length && o.length < 3; i++) {
      var r = raw[i]; if (!r || typeof r !== 'object') continue;
      var v = String(r.v || ''), idx = +r.i, cd = +r.cd;
      if (!VALID[v] || pakaiV[v] || !(idx >= 1 && idx <= 3)) continue;
      pakaiV[v] = 1;
      o.push({ i: idx | 0, v: v, cd: isFinite(cd) ? Core.clamp(cd, 0, 300) : 20, n: typeof r.n === 'string' ? r.n.slice(0, 40) : '', siap: 0, pakai: false });
    }
    return o;
  }

  /* peserta: [{slot, tim, nama, bot, peran, cfg}]; cfg.wb = kenop beku (boleh sebagian). */
  function buat(seed, peserta, durasi) {
    var S = Core.buat(seed, peserta, durasi || 900), cfg = bersihCfg(peserta.length && peserta[0].cfg && peserta[0].cfg.wb);
    for (var i = 0; i < S.ships.length; i++) {
      var sh = S.ships[i], p = null;
      for (var j = 0; j < peserta.length; j++) if (peserta[j].slot === sh.slot) p = peserta[j];
      sh.peran = peranSah(p && (p.peran || (p.cfg && p.cfg.peran)));
      sh.siap = 0; sh.besi = 0; sh.ganda = 0; sh.bantu = 0; sh.sembuh = 0; sh.keluar = false; sh.tabrakCd = 0; sh.kub = 0; sh.ikat = 0;
      var sk = cfg.skOn ? bersihSk(p && p.cfg && p.cfg.sk) : [];
      if (sk.length) { for (var n = 0; n < sk.length; n++) sk[n].siap = T(cfg.skBuka); sh.sk = sk; }
    }
    S.wb = { cfg: cfg, kena: {}, antre: [], skQ: [] };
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
    if (!sh.peran || t < sh.siap) return false;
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

  // ---------------------------------------------------------------- skill kitab
  function skKode(v) { return +v.slice(1); }
  function sekali(v) { return v === 'v3' || v === 'v5'; }           // hanya sekali per laga
  function jarakPakai(cfg, v) { return v === 'v1' ? cfg.skV1Jarak : v === 'v3' ? cfg.skV3Jarak : v === 'v4' ? cfg.skV4Jarak : v === 'v6' ? cfg.skV6Jarak : 0; }
  function kubah(S, sh) {                          // kubah aktif menahan: umumkan paling sering tiap 0,25 dtk
    if (S.tick >= sh.kub) return false;
    if (!(sh.agFx > S.tick)) { sh.agFx = S.tick + 5; S.ev.push(['j', 'sa', sh.slot]); }
    return true;
  }
  function sasaran(S, sh, jarak) {                // kapal lawan hidup terdekat (tepi ke tepi) dalam jarak
    var best = null, bd = 1e9, i, s, d;
    for (i = 0; i < S.ships.length; i++) {
      s = S.ships[i];
      if (!s.hidup || s.tim === sh.tim) continue;
      d = Math.sqrt((s.x - sh.x) * (s.x - sh.x) + (s.y - sh.y) * (s.y - sh.y)) - C.SHIP_R;
      if (d <= jarak && d < bd) { bd = d; best = s; }
    }
    return best;
  }
  function kitab(S, sh, slot) {                   // tekan skill kitab di slot 1-3; false = tidak terjadi apa-apa
    var cfg = S.wb.cfg, t = S.tick, s = null, i;
    if (!sh.sk) return false;
    for (i = 0; i < sh.sk.length; i++) if (sh.sk[i].i === slot) s = sh.sk[i];
    if (!s || t < s.siap || (sekali(s.v) && s.pakai)) return false;
    if (s.v === 'v1') {
      if (!sasaran(S, sh, cfg.skV1Jarak)) return false;
      for (i = 0; i < cfg.skV1N; i++) S.wb.skQ.push({ at: t + T(0.45) + i * T(cfg.skV1Sela), slot: sh.slot, v: 1 });
      S.ev.push(['j', 'sk', sh.slot, 1]);
    } else if (s.v === 'v2') {
      sh.kub = t + T(cfg.skV2Detik);
      S.ev.push(['j', 'sk', sh.slot, 2, cfg.skV2Detik]);
    } else if (s.v === 'v4' || s.v === 'v6') {
      if (!sasaran(S, sh, jarakPakai(cfg, s.v))) return false;
      S.wb.skQ.push({ at: t + T(0.8), slot: sh.slot, v: skKode(s.v) });
      S.ev.push(['j', 'sk', sh.slot, skKode(s.v)]);
    } else if (s.v === 'v5') {
      if (!pulihTim(S, sh)) return false;           // semua masih utuh: jatah tidak terbuang
      s.pakai = true;
    } else {
      if (!sasaran(S, sh, cfg.skV3Jarak)) return false;
      S.wb.skQ.push({ at: t + T(0.8), slot: sh.slot, v: 3 }); s.pakai = true;
      S.ev.push(['j', 'sk', sh.slot, 3]);
    }
    s.siap = t + T(s.cd * cfg.skCdKali);
    return true;
  }
  // v5: kapal sendiri dan seluruh kawan yang masih hidup, di mana pun. Yang sudah tenggelam tidak bangkit.
  function pulihTim(S, sh) {
    var naik = [], i, s, n;
    for (i = 0; i < S.ships.length; i++) {
      s = S.ships[i];
      if (!s.hidup || s.tim !== sh.tim) continue;
      n = Math.min(s.cfg.hp * S.wb.cfg.skV5Pulih / 100, s.cfg.hp - s.hp);
      if (n > 0) naik.push([s, n]);
    }
    if (!naik.length) return false;
    S.ev.push(['j', 'sk', sh.slot, 5]);
    for (i = 0; i < naik.length; i++) { naik[i][0].hp += naik[i][1]; sh.sembuh += naik[i][1]; S.ev.push(['j', 'pl', naik[i][0].slot, Math.round(naik[i][1])]); }
    return true;
  }
  // v4 dan v6: pusatnya kapal lawan terdekat SAAT efek jatuh; semua lawan di dalam radius terkena. Kubah menahan.
  function area(S, q, pem) {
    var cfg = S.wb.cfg, pusat = sasaran(S, pem, q.v === 4 ? cfg.skV4Jarak : cfg.skV6Jarak);
    if (!pusat) return;
    var x = pusat.x, y = pusat.y, R = q.v === 4 ? cfg.skV4Radius : cfg.skV6Radius, i, s;
    S.ev.push(['j', 'ar', pem.slot, q.v, Math.round(x), Math.round(y), R]);
    for (i = 0; i < S.ships.length; i++) {
      s = S.ships[i];
      if (!s.hidup || s.tim === pem.tim || Math.sqrt((s.x - x) * (s.x - x) + (s.y - y) * (s.y - y)) - C.SHIP_R > R) continue;
      if (q.v === 6) { if (!kubah(S, s)) { s.ikat = cfg.skV6Detik; s.v = 0; } continue; }
      lukai(S, s, pem, pem.cfg.dmg * cfg.skV4Kali, 13);
    }
  }
  function lukai(S, tgt, pem, dmg, jenis) {
    var nyata = Math.min(HOOK.kena(S, tgt, { own: pem.slot, tim: pem.tim }, dmg), tgt.hp);
    if (nyata <= 0) return;
    tgt.hp -= nyata; tgt.kena += nyata; pem.dmg += nyata;
    S.ev.push(['h', tgt.slot, pem.slot, Math.round(nyata), jenis]);
    if (tgt.hp <= 0) tenggelam(S, tgt, pem);
  }
  // Sasaran dipilih SAAT sambaran jatuh. Kubah menahan; Lambung Besi tetap mengurangi; damage dan penenggelaman tercatat ke pemilik skill.
  function sambar(S, q) {
    var cfg = S.wb.cfg, pem = Core.bySlot(S, q.slot);
    if (!pem || !pem.hidup) return;
    if (q.v === 4 || q.v === 6) { area(S, q, pem); return; }
    var tgt = sasaran(S, pem, q.v === 1 ? cfg.skV1Jarak : cfg.skV3Jarak), kode = q.v === 1 ? 1 : 3;
    if (!tgt) return;
    var kena = q.v === 3 || S.rng() * 100 < cfg.skV1Kena;
    S.ev.push(['j', 'sh', q.slot, kode, kena ? 1 : 0, tgt.slot]);
    if (!kena) return;
    lukai(S, tgt, pem, pem.cfg.dmg * (q.v === 1 ? cfg.skV1Kali : cfg.skV3Kali), q.v === 1 ? 11 : 13);
  }
  function botKitab(S, sh) {                      // bot (hanya laga uji GM): serangan bila ada sasaran, kubah/pulih bila terdesak
    if (!sh.sk) return;
    var cfg = S.wb.cfg;
    for (var i = 0; i < sh.sk.length; i++) {
      var s = sh.sk[i];
      if ((s.v === 'v2' || s.v === 'v5') && sh.hp > sh.cfg.hp * 0.7) continue;
      if (s.v === 'v3' && S.tick < T(cfg.skBuka + 20)) continue;
      if (kitab(S, sh, s.i)) return;
    }
  }

  function aiSkill(S, sh) {           // bot (hanya laga uji GM): pakai keahlian bila masuk akal
    if (!sh.peran || S.tick < sh.siap) return false;
    if (sh.peran === 'benteng') return sh.hp < sh.cfg.hp * 0.7;
    if (sh.peran === 'rawat') { for (var i = 0; i < S.ships.length; i++) { var s = S.ships[i]; if (s.hidup && s.tim === sh.tim && s.hp < s.cfg.hp * 0.6) return true; } return false; }
    return S.tick > T(15);
  }

  var HOOK = {
    pra: function (S, inputs) {
      var i, sisa = [];
      for (i = 0; i < S.wb.skQ.length; i++) { var q = S.wb.skQ[i]; if (S.tick < q.at) sisa.push(q); else sambar(S, q); }
      S.wb.skQ = sisa;
      for (i = 0; i < S.ships.length; i++) {
        var sh = S.ships[i];
        if (!sh.hidup) continue;
        if (sh.bot) { if (aiSkill(S, sh)) pakai(S, sh); botKitab(S, sh); continue; }
        var k = Core.bersih(inputs[sh.slot]).k;
        if (k === 1) pakai(S, sh); else if (k >= 4) kitab(S, sh, k - 3);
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
      if (S.tick < korban.kub) {                  // kubah skill: serangan tertahan seluruhnya
        if (dmg > 0) kubah(S, korban);
        return 0;
      }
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

  // Ikut snapshot: jari-jari kabut, per kapal yang punya efek aktif [slot, besi(tick), kencang(dtk), ganda(tick)], dan kubah aktif [slot, tick]
  function potret(S) {
    var ef = [], ag = [], ik = [];
    for (var i = 0; i < S.ships.length; i++) {
      var s = S.ships[i], b = Math.max(0, s.besi - S.tick), g = Math.max(0, s.ganda - S.tick), k = s.kencang > 0 ? Math.round(s.kencang * 100) / 100 : 0;
      if (s.hidup && (b || g || k)) ef.push([s.slot, b, k, g]);
      if (s.hidup && s.kub > S.tick) ag.push([s.slot, s.kub - S.tick]);
      if (s.hidup && s.ikat > 0) ik.push([s.slot, Math.round(s.ikat * 100) / 100]);
    }
    var o = { z: Math.round(kabutR(S.wb.cfg, S.durasi, S.tick)), ef: ef };
    if (ag.length) o.ag = ag;
    if (ik.length) o.ik = ik;
    return o;
  }
  // sisa jeda (dtk) HANYA untuk pemiliknya: [keahlian Peran, lalu tiap skill kitab]; -1 = sudah dipakai habis (v3, v5)
  function sisaSkill(S, sh) {
    var o = sh.peran ? [Math.max(0, Math.ceil((sh.siap - S.tick) * DT))] : [];   // tanpa Peran: jeda hanya untuk skill kitab, sejajar dengan tombolnya
    if (sh.sk) for (var i = 0; i < sh.sk.length; i++) { var s = sh.sk[i]; o.push(sekali(s.v) && s.pakai ? -1 : Math.max(0, Math.ceil((s.siap - S.tick) * DT))); }
    return o;
  }
  // dikirim ke pemilik saat tersambung: slot, kunci tampilan netral, nama, jarak pakai (0 = tanpa jarak)
  function skInfo(S, sh) {
    var o = [], cfg = S.wb.cfg;
    if (!sh || !sh.sk) return o;
    for (var i = 0; i < sh.sk.length; i++) { var s = sh.sk[i]; o.push({ i: s.i, v: s.v, n: s.n, j: jarakPakai(cfg, s.v) }); }
    return o;
  }

  return { PIL: PIL, PERAN: PERAN, KAL: KAL, bersihCfg: bersihCfg, peranSah: peranSah, posPilar: posPilar, kabutR: kabutR, buat: buat, potret: potret, sisaSkill: sisaSkill, skInfo: skInfo, gugur: gugur, hidupTim: hidupTim };
});
