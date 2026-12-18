/* =====================================================================
 * Server Gelanggang · laga Jhonpeace (Bab 4, Fase F1). Lapisan di atas core/sim.js: tanpa I/O, tanpa jam, tanpa acak selain S.rng (bibit).
 *   Rombongan kapten (tim 0) melawan AI (tim 1): Jhonpeace (slot 900), kroco (100+), tribun hantu (800+), pilar rantai (peluru terserap).
 *   Mekanik (KONSEP-Murka-Jhonpeace-Dandy-Lanjutan.md §11): Sorotan + oper, Tirai Menutup (zona aman menyusut), tantrum "Lihat Aku!"
 *   (api spiral, kroco, lalu jendela rentan), Fase 1-3 mengikuti HP global, Salvo Serentak, Peti Tribun, peran Sela (kapal kecil).
 *   G4 (armadaOn): armada Jhonpeace 20 kapal = Jhonpeace + 3 laksamana (700+) + pengawal (kroco) sampai 16: mulai 13 kapal, pengawal masuk bertahap lewat gerbang.
 *   Dipakai server (Node) dan klien (gambar + prediksi pilar, lewat tools/sync-gelanggang.js). Semua kenop ada di K dan bisa ditimpa
 *   dari config GM lewat laga.jd.cfg (tanpa deploy). Kapal sendiri tetap ditentukan stat beku kapal asli (cfg peserta).
 * ===================================================================== */
(function (root, fac) {
  if (typeof module === 'object' && module.exports) module.exports = fac(require('./sim'), require('./bot'));
  else root.WarJd = fac(root.WarCore, root.WarBot);
})(typeof self !== 'undefined' ? self : this, function (Core, Bot) {
  'use strict';
  var C = Core.C, DT = C.DT, PI2 = Math.PI / 2, TAU = Math.PI * 2;
  var SLOT = Object.freeze({ BOS: 900, KROCO: 100, LAKS: 700, HANTU: 800 });
  var PIL = Object.freeze({ N: 8, RAD: 330, R: 20 });
  var HANTU = Object.freeze({ N: 6, RAD: 780, HP: 2500 });
  var ZONA = Object.freeze([900, 820, 740, 660, 580, 500]), TAHAP = 180, TUTUP = 20, ZK_FASE3 = 0.55;
  var BOS_R = 34, LINGKAR = 640;
  // Tiga laksamana JD (NASKAH §2). Watak: Gagak Sorak muda, cepat, berisik (tembak sering, damage kecil); Madam Rante dingin dan menjaga jarak; Tuan Ruyung tua, berat, damage besar.
  // leash = jarak terjauh dari Jhonpeace tempat mereka berpatroli (mengapit kapal induk); angka dikalibrasi dengan tools/sim-jd.js (ARMADA=1).
  var LAKS = Object.freeze([
    { nama: 'Gagak Sorak', hp: 2500, dmg: 50, vmax: 62, turn: 1.1, reload: 2.0, leash: 430, sudut: 0.6 },
    { nama: 'Madam Rante', hp: 4200, dmg: 65, vmax: 48, turn: 0.9, reload: 2.6, leash: 380, sudut: 0.6 + TAU / 3 },
    { nama: 'Tuan Ruyung', hp: 7000, dmg: 100, vmax: 38, turn: 0.6, reload: 3.2, leash: 330, sudut: 0.6 + 2 * TAU / 3 }
  ]);
  var GERBANG = Object.freeze({ N: 3, RAD: 700, AWAL: 0.2 });          // tiga gerbang pengawal di tepi arena (radius dikecilkan mengikuti Tirai)

  // [bawaan, min, maks]
  var KAL = {
    defKali: [0.06, 0, 5], terpesonaKali: [0.35, 0, 5], rentanKali: [0.7, 0, 10], lagaMaks: [25000, 100, 10000000],
    bossDmg: [130, 10, 1000], bossReload: [2, 0.5, 20], bossTurn: [1.6, 0.2, 2],
    sorotanDmg: [1500, 10, 5000], sorotanMulai: [30, 5, 600], sorotanJeda: [75, 15, 600], sorotanDetik: [10, 4, 30],
    tiraiDps: [0.03, 0, 0.5], faseA: [0.65, 0.05, 0.99], faseB: [0.35, 0.02, 0.98],
    tantrumJeda: [90, 20, 600], tantrumSpiral: [8, 2, 30], tantrumRentan: [6, 1, 30],
    serentak: [0.05, 0, 0.5], serentakDetik: [10, 3, 30], serentakDmg: [900, 10, 5000],
    selaHpMaks: [5000, 0, 20000], selaTerima: [0.7, 0.1, 1], petiMulai: [210, 0, 900], pilarHp: [6000, 100, 100000],
    bukaDetik: [8, 0, 60], ammoIsi: [0.35, 0, 5], krocoHp: [700, 50, 20000], krocoDmg: [45, 1, 500], krocoN: [4, 0, 12], krocoMaks: [8, 0, 24],
    // Panggung Terakhir G2 (rasa duel). grandOn=0: kapten selalu menembak Bola dan bar layar/awak tidak ada (laga persis seperti F1).
    grandOn: [0, 0, 1],
    rantaiDmg: [0.35, 0, 2], anggurDmg: [0.3, 0, 2],                          // pengali damage lambung per peluru (Bola = 1); per salvo: Rantai 3 butir, Anggur 7 butir
    anggurKroco: [1.8, 1, 10], krocoLambat: [3, 0, 30], krocoKacau: [3, 0, 30],  // Anggur lebih ampuh ke kroco; Rantai memperlambat, Anggur mengacaukan isi ulang kroco (dtk)
    layarMaks: [6000, 100, 10000000], layarDetik: [8, 1, 60], layarJeda: [45, 5, 600],   // bar layar Jhonpeace (diisi damage mentah Rantai); penuh = melambat layarDetik dtk
    awakMaks: [4000, 100, 10000000], awakDetik: [8, 1, 60], awakJeda: [45, 5, 600], awakIsi: [0.5, 0, 5],  // bar awak (damage mentah Anggur x awakIsi); penuh = isi ulang x1,8 awakDetik dtk
    // Panggung Terakhir G3 (skill kitab di laga). skillOn=0 (atau grandOn=0): tidak ada skill sama sekali dan laga persis seperti sebelumnya.
    // Skill mengenai kapal musuh TERDEKAT dalam jangkauan (Jhonpeace, laksamana, atau pengawal; G6, usul pemilik 18 Des). Ke Jhonpeace lewat jalur damage yang sama dengan peluru
    // (pengali Sorotan/rentan, batas lagaMaks tetap berlaku). skTerdekat=0: kembali ke G3 (hanya Jhonpeace).
    skillOn: [0, 0, 1], skillCdKali: [1, 0.1, 5], skTerdekat: [1, 0, 1], v1Kapal: [1, 0, 20], v3Kapal: [6, 0, 50],   // v1Kapal/v3Kapal: pengali damage kapal untuk sasaran BUKAN Jhonpeace (laksamana, pengawal), tanpa pengali pertahanan Jhonpeace
    v1Kali: [0.1, 0, 10], v1Kena: [85, 0, 100], v1N: [3, 1, 6], v1Jarak: [480, 100, 900], v1Sela: [0.4, 0.1, 3],        // v1: petir beruntun v1N kali, tiap kali v1Kena% kena, damage = damage kapal x v1Kali
    v2Detik: [6, 1, 30],                                                                                                // v2: kubah menahan semua peluru ke kapal sendiri v2Detik dtk (zona Tirai tetap berlaku)
    v3Kali: [3, 0, 50], v3Jarak: [650, 100, 1000], v3Lambat: [12, 0, 60],                                               // v3: sekali per laga, pasti kena, damage kapal x v3Kali, Jhonpeace melambat v3Lambat dtk
    // Panggung Terakhir G4 (skala). armadaOn=0 (atau grandOn=0): tidak ada laksamana, pengawal tetap seperti F1 (muncul hanya saat tantrum), laga persis seperti sebelumnya.
    // Armada 20 kapal = Jhonpeace + laksN laksamana + sampai armMaks pengawal; awal laga = 1 + laksN + armAwal (bawaan 13), lalu +1 pengawal tiap armNaik dtk sampai armMaks.
    armadaOn: [0, 0, 1], laksN: [3, 0, 3], laksHpKali: [1, 0.1, 10], laksDmgKali: [1, 0.1, 10],
    armAwal: [9, 0, 24], armMaks: [16, 0, 24], armNaik: [25, 5, 300], armIsi: [3, 0.5, 30],                            // pengawal: jumlah awal, batas serentak, tambah target tiap armNaik dtk, jeda antar kapal masuk gerbang (dtk)
    armHp: [500, 50, 20000], armDmg: [15, 1, 500], armCadangan: [20, 0, 500]                                            // pengawal armada: nyawa, damage, dan jatah masuk lewat gerbang selama satu laga (habis = tak ada lagi yang masuk)
  };
  var K = {};
  Object.keys(KAL).forEach(function (k) { K[k] = KAL[k][0]; });

  function bersihCfg(c) {
    var o = {};
    c = c || {};
    Object.keys(KAL).forEach(function (k) { var v = +c[k]; o[k] = isFinite(v) && c[k] !== null && c[k] !== '' ? Core.clamp(v, KAL[k][1], KAL[k][2]) : KAL[k][0]; });
    return o;
  }

  function T(detik) { return Math.round(detik / DT); }
  function jenis(slot) { return slot === SLOT.BOS ? 'boss' : slot >= SLOT.HANTU && slot < SLOT.BOS ? 'hantu' : slot >= SLOT.LAKS && slot < SLOT.HANTU ? 'laks' : slot >= SLOT.KROCO && slot < SLOT.LAKS ? 'kroco' : 'kapten'; }

  function tiraiR(tick) {
    var k = Math.floor(tick * DT / TAHAP);
    if (k >= ZONA.length - 1) return ZONA[ZONA.length - 1];
    var u = tick * DT - k * TAHAP, tutup = TAHAP - TUTUP;
    return u < tutup ? ZONA[k] : ZONA[k] + (ZONA[k + 1] - ZONA[k]) * (u - tutup) / TUTUP;
  }
  // detik sampai penyusutan berikutnya mulai (0 = sedang menyusut; -1 = sudah di ukuran akhir)
  function tiraiMenuju(tick) {
    var k = Math.floor(tick * DT / TAHAP);
    if (k >= ZONA.length - 1) return -1;
    var u = tick * DT - k * TAHAP, tutup = TAHAP - TUTUP;
    return u < tutup ? Math.ceil(tutup - u) : 0;
  }
  function zonaR(S) { return tiraiR(S.tick) * S.jd.zk; }

  function posPilar(i) { var a = (i + 0.5) / PIL.N * TAU; return [Math.cos(a) * PIL.RAD, Math.sin(a) * PIL.RAD, PIL.R]; }
  function rintDari(hidup) {                 // hidup: larik angka/boolean per pilar (bukan nol = berdiri)
    var r = [];
    for (var i = 0; i < PIL.N; i++) if (hidup[i]) r.push(posPilar(i));
    return r;
  }

  function kapalAI(slot, nama, cfgAI, x, y, h, ekstra) {
    var cf = Core.cfgBersih(cfgAI);
    var sh = {
      slot: slot, tim: 1, nama: nama, bot: true, cfg: cf, x: x, y: y, h: h, v: 0, sail: 0, hp: cf.hp, rl0: 0, rl1: 0, ammo: cf.ammo,
      hidup: true, dmg: 0, kena: 0, tenggelamkan: 0, tenggelamTick: -1, ack: 0
    };
    for (var k in ekstra) sh[k] = ekstra[k];
    return sh;
  }

  /* kapten: [{slot, nama, bot, cfg, peran}] (semua tim 0). opsi: {hpAwal, hpMaks, cfg}. */
  function buat(seed, kapten, durasi, opsi) {
    opsi = opsi || {};
    var cfg = bersihCfg(opsi.cfg), hpMaks = Math.max(1, +opsi.hpMaks || 80000), hpAwal = Core.clamp(+opsi.hpAwal || hpMaks, 1, hpMaks);
    var S = Core.buat(seed, kapten.map(function (p) { return { slot: p.slot, tim: 0, nama: p.nama, bot: p.bot, cfg: p.cfg }; }), durasi || 900);
    var n = S.ships.length, i;
    for (i = 0; i < n; i++) {
      var sh = S.ships[i], a = i / n * TAU, p = kapten[i];
      sh.x = Math.cos(a) * LINGKAR; sh.y = Math.sin(a) * LINGKAR; sh.h = Core.wrap(a + Math.PI); sh.sail = 0.5;
      sh.sela = (p && p.peran === 'sela') || sh.cfg.hp <= cfg.selaHpMaks;
      sh.ammoF = 0;
    }
    var boss = kapalAI(SLOT.BOS, 'Jhonpeace', { hp: 20000, dmg: cfg.bossDmg, vmax: 10, turn: cfg.bossTurn, reload: cfg.bossReload, ammo: 9999 },
      0, 0, Math.PI, { boss: true, tetap: true, r: BOS_R });
    boss.hp = hpAwal;
    S.ships.push(boss);
    for (i = 0; i < HANTU.N; i++) {
      var ah = (i + 0.5) / HANTU.N * TAU + 0.3;
      S.ships.push(kapalAI(SLOT.HANTU + i, 'Tamu Tribun', { hp: HANTU.HP, dmg: 1, vmax: 10, turn: 0.2, reload: 20, ammo: 0 },
        Math.cos(ah) * HANTU.RAD, Math.sin(ah) * HANTU.RAD, Core.wrap(ah + Math.PI), { hantu: true, tetap: true }));
    }
    var pilar = [];
    for (i = 0; i < PIL.N; i++) { var pp = posPilar(i); pilar.push({ x: pp[0], y: pp[1], hp: cfg.pilarHp, hidup: true }); }
    var fase = faseDari(hpAwal / hpMaks, cfg);
    var J = S.jd = {
      cfg: cfg, hpMaks: hpMaks, hpAwal: hpAwal, boss: boss, fase: fase, zk: fase === 3 ? ZK_FASE3 : 1,
      sorot: null, sorotNext: Math.max(T(cfg.sorotanMulai), T(cfg.bukaDetik)), tant: null, tantNext: fase >= 2 ? T(cfg.bukaDetik + 10) : -1,
      serentak: 0, serentakSudah: fase === 3 && hpAwal / hpMaks <= cfg.serentak, pilar: pilar, peti: [], his: {}, sorotTick: {}, oper: {}, heal: {},
      hantuKill: {}, krocoNo: 0, spir: 0, opCd: 0, sorotN: 0
    };
    J.armada = !!(cfg.armadaOn && cfg.grandOn);          // G4: armada 20 kapal (laksamana + pengawal bertahap)
    J.laksKill = {}; J.gerbangNo = 0; J.armMasuk = 0; J.armNext = Math.max(T(cfg.bukaDetik), 1);
    J.ly = 0; J.aw = 0; J.lyCd = 0; J.awCd = 0;          // bar layar dan awak Jhonpeace (G2), dan tick sampai boleh terisi lagi
    J.skQ = [];                                          // sambaran skill yang sudah dijadwalkan (G3)
    if (cfg.skillOn && cfg.grandOn) {
      for (i = 0; i < n; i++) { var sk = bersihSk(kapten[i] && kapten[i].cfg && kapten[i].cfg.sk); if (sk.length) S.ships[i].sk = sk; }
    }
    if (J.armada) buatArmada(S);
    S.pelK = [1, cfg.rantaiDmg, cfg.anggurDmg];
    S.hook = HOOK; S.rint = rintDari(pilar.map(function (q) { return q.hidup; }));
    return S;
  }

  // ---------------------------------------------------------------- armada Jhonpeace (G4)
  function statPengawal(cfg) { return { hp: cfg.armHp, dmg: cfg.armDmg, vmax: 50, turn: 1.2, reload: 2.5, ammo: 999 }; }
  function slotPengawal(J) { return SLOT.KROCO + (J.krocoNo++ % (SLOT.LAKS - SLOT.KROCO)); }
  function hitungPengawal(S) { var n = 0; for (var i = 0; i < S.ships.length; i++) if (S.ships[i].kroco && S.ships[i].hidup) n++; return n; }
  // awal laga: laksamana mengapit kapal induk, sebagian pengawal berjaga melingkar di antara kapal induk dan kapten
  function buatArmada(S) {
    var J = S.jd, cfg = J.cfg, i, a;
    for (i = 0; i < cfg.laksN; i++) {
      var L = LAKS[i]; a = L.sudut;
      S.ships.push(kapalAI(SLOT.LAKS + i, L.nama, { hp: Math.round(L.hp * cfg.laksHpKali), dmg: L.dmg * cfg.laksDmgKali, vmax: L.vmax, turn: L.turn, reload: L.reload, ammo: 999 },
        Math.cos(a) * 230, Math.sin(a) * 230, Core.wrap(a + PI2), { laks: true, matiAt: -1, leash: L.leash }));
    }
    for (i = 0; i < cfg.armAwal; i++) {
      a = GERBANG.AWAL + i / Math.max(1, cfg.armAwal) * TAU; var rr = 430 + (i % 3) * 35;
      S.ships.push(kapalAI(slotPengawal(J), 'Kroco', statPengawal(cfg), Math.cos(a) * rr, Math.sin(a) * rr, Core.wrap(a + PI2), { kroco: true, matiAt: -1 }));
    }
  }
  // pengawal masuk lewat salah satu dari tiga gerbang di tepi arena (radius mengikuti Tirai supaya tidak muncul di luar zona)
  function masukPengawal(S) {
    var J = S.jd; J.armMasuk += 1;
    var g = J.gerbangNo++ % GERBANG.N, a = GERBANG.AWAL + g / GERBANG.N * TAU + (S.rng() - 0.5) * 0.25, rad = Math.min(GERBANG.RAD, zonaR(S) - 30);
    S.ships.push(kapalAI(slotPengawal(J), 'Kroco', statPengawal(J.cfg), Math.cos(a) * rad, Math.sin(a) * rad, Core.wrap(a + Math.PI), { kroco: true, matiAt: -1 }));
  }
  function targetPengawal(J, t) { return Math.min(J.cfg.armMaks, J.cfg.armAwal + Math.floor(Math.max(0, t - T(J.cfg.bukaDetik)) / T(J.cfg.armNaik))); }
  // laksamana: AI bot biasa, tetapi berpatroli dekat kapal induk (leash) dan baru menembak setelah masa pembukaan
  function inputLaks(sh, S) {
    var boss = S.jd.boss, inp = Bot.putuskan(sh, S.ships), dx = boss.x - sh.x, dy = boss.y - sh.y, d = Math.sqrt(dx * dx + dy * dy);
    if (boss.hidup && d > sh.leash) { inp.t = Core.clamp(Core.ang(Math.atan2(dy, dx), sh.h) * 2.5, -1, 1); inp.s = 1; }
    return inp;
  }

  function faseDari(frak, cfg) { return frak <= cfg.faseB ? 3 : frak <= cfg.faseA ? 2 : 1; }

  function kaptenHidup(S) { var r = []; for (var i = 0; i < S.ships.length; i++) { var s = S.ships[i]; if (s.tim === 0 && s.hidup) r.push(s); } return r; }
  function terdekat(dari, daftar, maks) {
    var best = null, bd = maks ? maks * maks : 1e18;
    for (var i = 0; i < daftar.length; i++) {
      var s = daftar[i]; if (s === dari || !s.hidup) continue;
      var d2 = (s.x - dari.x) * (s.x - dari.x) + (s.y - dari.y) * (s.y - dari.y);
      if (d2 < bd) { bd = d2; best = s; }
    }
    return best;
  }

  // damage dalam 10 detik terakhir (dari riwayat per detik)
  function terkini(S, sh) { var h = S.jd.his[sh.slot]; if (!h || !h.length) return sh.dmg; return sh.dmg - h[Math.max(0, h.length - 11)]; }
  function pilihSorot(S) {
    var hd = kaptenHidup(S), best = null, bv = -1, i;
    for (i = 0; i < hd.length; i++) {
      var v = terkini(S, hd[i]) * 1e6 + hd[i].dmg;       // seri 10 dtk dipecah oleh damage total, lalu slot terkecil
      if (v > bv) { bv = v; best = hd[i]; }
    }
    return best;
  }

  function peluruBesar(S, boss, tgt, dmg, kec) {
    var dx = tgt.x - boss.x, dy = tgt.y - boss.y, d = Math.sqrt(dx * dx + dy * dy), tf = d / kec;
    var px = tgt.x + Math.cos(tgt.h) * tgt.v * tf, py = tgt.y + Math.sin(tgt.h) * tgt.v * tf, a = Math.atan2(py - boss.y, px - boss.x);
    S.bullets.push({ id: S.nextB++, x: boss.x + Math.cos(a) * (BOS_R + 4), y: boss.y + Math.sin(a) * (BOS_R + 4), vx: Math.cos(a) * kec, vy: Math.sin(a) * kec,
      life: 2.6, own: boss.slot, tim: 1, dmg: dmg, besar: 1 });
    S.ev.push(['f', boss.slot, 2]);
  }
  function peluruRadial(S, boss, n, dmg, kec, awal, life) {
    for (var i = 0; i < n; i++) {
      var a = awal + i / n * TAU;
      S.bullets.push({ id: S.nextB++, x: boss.x + Math.cos(a) * (BOS_R + 4), y: boss.y + Math.sin(a) * (BOS_R + 4), vx: Math.cos(a) * kec, vy: Math.sin(a) * kec,
        life: life, own: boss.slot, tim: 1, dmg: dmg, besar: dmg >= 500 ? 1 : 0 });
    }
    S.ev.push(['f', boss.slot, 3]);
  }

  function rusak(S, sh, dmg, pem) {            // damage langsung (tirai): tanpa peluru
    sh.hp -= dmg;
    if (sh.hp <= 0) { sh.hp = 0; sh.hidup = false; sh.v = 0; sh.tenggelamTick = S.tick + 1; S.ev.push(['x', sh.slot, 0]); HOOK.mati(S, sh, pem || null); }
  }

  // Efek Rantai/Anggur dari kapten ke kapal AI (G2). Hanya peluru kapten (tim 0) dan hanya bila grandOn.
  //   kroco: Rantai memperlambat, Anggur mengacaukan isi ulang. Jhonpeace: bar layar (Rantai) dan bar awak (Anggur) terisi damage mentah kapten;
  //   penuh -> efek beberapa detik, bar kembali nol dan baru terisi lagi setelah jeda. Bar TIDAK mengubah HP bersama maupun batas damage laga.
  function isiBagian(S, kena, bl, jn) {
    var J = S.jd, cfg = J.cfg, t = S.tick, b = bl.dmg0 || 0;
    if (kena.kroco || kena.laks) {
      if (jn === 1 && cfg.krocoLambat > 0) kena.lambat = Math.max(kena.lambat || 0, cfg.krocoLambat);
      else if (jn === 2 && cfg.krocoKacau > 0) kena.kacau = Math.max(kena.kacau || 0, cfg.krocoKacau);
    } else if (kena.boss) {
      if (jn === 1 && t >= J.lyCd) {
        J.ly += b;
        if (J.ly >= cfg.layarMaks) { J.ly = 0; J.lyCd = t + T(cfg.layarDetik + cfg.layarJeda); kena.lambat = cfg.layarDetik; S.ev.push(['j', 'lp', cfg.layarDetik]); }
      } else if (jn === 2 && t >= J.awCd) {
        J.aw += b * cfg.awakIsi;
        if (J.aw >= cfg.awakMaks) { J.aw = 0; J.awCd = t + T(cfg.awakDetik + cfg.awakJeda); kena.kacau = cfg.awakDetik; S.ev.push(['j', 'ak', cfg.awakDetik]); }
      }
    }
  }

  // ---------------------------------------------------------------- skill kitab di laga (G3)
  // Daftar skill kapten datang dari database saat laga dibuat (beku): [{i: slot 1-3, v: 'v1'|'v2'|'v3', cd: dtk, n: nama}]. Hanya kapten manusia.
  // Server yang menentukan semuanya (jarak, jeda, kena atau tidak, damage); klien hanya mengirim "tekan slot k" dan memutar efek.
  var VALID = { v1: 1, v2: 1, v3: 1 };
  function bersihSk(raw) {
    var o = [], pakai = {}, i;
    if (!Array.isArray(raw)) return o;
    for (i = 0; i < raw.length && o.length < 3; i++) {
      var r = raw[i]; if (!r || typeof r !== 'object') continue;
      var v = String(r.v || ''), idx = +r.i, cd = +r.cd;
      if (!VALID[v] || pakai[v] || !(idx >= 1 && idx <= 3)) continue;
      pakai[v] = 1;
      o.push({ i: idx | 0, v: v, cd: isFinite(cd) ? Core.clamp(cd, 0, 300) : 20, n: typeof r.n === 'string' ? r.n.slice(0, 40) : '', siap: 0, pakai: false });
    }
    return o;
  }
  function jarakKe(a, b) { var dx = a.x - b.x, dy = a.y - b.y; return Math.sqrt(dx * dx + dy * dy); }
  function skKode(v) { return v === 'v1' ? 1 : v === 'v2' ? 2 : 3; }

  // Kapal musuh terdekat dari kapten (tepi ke tepi) dalam jarak. Tribun hantu tidak dihitung. skTerdekat=0: hanya Jhonpeace dan jarak titik tengah, persis G3.
  function sasaran(S, sh, jarak) {
    var J = S.jd, boss = J.boss, best = null, bd = 1e9, i, s, d;
    if (!J.cfg.skTerdekat) return boss.hidup && jarakKe(sh, boss) <= jarak ? boss : null;
    for (i = 0; i < S.ships.length; i++) {
      s = S.ships[i];
      if (!s.hidup || s.tim === sh.tim || s.hantu) continue;
      d = jarakKe(sh, s) - (s.r || C.SHIP_R);
      if (d <= jarak && d < bd) { bd = d; best = s; }
    }
    return best;
  }

  // Damage skill: SAMA dengan peluru (HOOK.kena: ke Jhonpeace pengali Sorotan/rentan, batas lagaMaks, masa pembukaan), lalu sama dengan jalur kena di sim.step.
  function hantam(S, pem, tgt, dmg, kode) {
    if (!tgt || !tgt.hidup) return 0;
    var mentah = HOOK.kena(S, tgt, { tim: pem.tim, jn: 0, dmg: dmg, besar: 0 }, dmg), asli = tgt.hp, nyata = Math.min(mentah, asli);
    tgt.hp = asli - nyata; tgt.kena += nyata; pem.dmg += nyata;
    if (nyata > 0) S.ev.push(['h', tgt.slot, pem.slot, Math.round(nyata), kode]);
    if (tgt.hp <= 0) {
      tgt.hidup = false; tgt.v = 0; tgt.tenggelamTick = S.tick + 1; pem.tenggelamkan += 1;
      S.ev.push(['x', tgt.slot, pem.slot]); HOOK.mati(S, tgt, pem);
    }
    return nyata;
  }

  function skTekan(S, sh, k) {
    var J = S.jd, cfg = J.cfg, t = S.tick, s = null, i;
    for (i = 0; i < sh.sk.length; i++) if (sh.sk[i].i === k) s = sh.sk[i];
    if (!s || t < s.siap || (s.v === 'v3' && s.pakai)) return;
    var buka = t < T(cfg.bukaDetik);
    if (s.v === 'v1') {
      if (buka || !sasaran(S, sh, cfg.v1Jarak)) return;
      for (i = 0; i < cfg.v1N; i++) J.skQ.push({ at: t + T(0.4) + i * T(cfg.v1Sela), slot: sh.slot, v: 1 });
      S.ev.push(['j', 'sk', sh.slot, 1]);
    } else if (s.v === 'v2') {
      sh.kub = t + T(cfg.v2Detik);
      S.ev.push(['j', 'sk', sh.slot, 2, cfg.v2Detik]);
    } else {
      if (buka || !sasaran(S, sh, cfg.v3Jarak)) return;
      J.skQ.push({ at: t + T(0.6), slot: sh.slot, v: 3 }); s.pakai = true;
      S.ev.push(['j', 'sk', sh.slot, 3]);
    }
    s.siap = t + T(s.cd * cfg.skillCdKali);
  }

  // Sambaran dijadwalkan saat tombol ditekan, tetapi sasarannya dipilih SAAT sambaran jatuh: kapal terdekat dalam jangkauan dari posisi kapten pada saat itu
  // (sasaran yang sudah tenggelam diganti yang berikutnya; tak ada sasaran = sambaran menyambar air). Kejadian: ['j','sh', pemilik, kode, kena, sasaranSlot].
  function skSerang(S, q) {
    var J = S.jd, cfg = J.cfg, pem = Core.bySlot(S, q.slot), boss = J.boss;
    if (!pem || !pem.hidup) return;
    var tgt = cfg.skTerdekat ? sasaran(S, pem, q.v === 1 ? cfg.v1Jarak : cfg.v3Jarak) : (boss.hidup ? boss : null);     // skTerdekat=0 (G3): jarak dicek saat tekan saja
    if (!tgt) { if (cfg.skTerdekat) S.ev.push(['j', 'sh', q.slot, q.v, 0, boss.slot]); return; }
    var kali = tgt.boss ? (q.v === 1 ? cfg.v1Kali : cfg.v3Kali) : (q.v === 1 ? cfg.v1Kapal : cfg.v3Kapal);
    if (q.v === 1) {
      var kena = S.rng() * 100 < cfg.v1Kena;
      S.ev.push(['j', 'sh', q.slot, 1, kena ? 1 : 0, tgt.slot]);
      if (kena) hantam(S, pem, tgt, pem.cfg.dmg * kali, 11);
    } else {
      S.ev.push(['j', 'sh', q.slot, 3, 1, tgt.slot]);
      hantam(S, pem, tgt, pem.cfg.dmg * kali, 13);
      if (tgt.boss && tgt.hidup && cfg.v3Lambat > 0) tgt.lambat = Math.max(tgt.lambat || 0, cfg.v3Lambat);
    }
  }

  function skStep(S, inputs) {
    var J = S.jd, t = S.tick, i, sisa = [];
    for (i = 0; i < J.skQ.length; i++) { var q = J.skQ[i]; if (t < q.at) sisa.push(q); else skSerang(S, q); }
    J.skQ = sisa;
    for (i = 0; i < S.ships.length; i++) {
      var sh = S.ships[i];
      if (!sh.sk || !sh.hidup) continue;
      var k = Core.bersih(inputs[sh.slot]).k;
      if (k) skTekan(S, sh, k);
    }
  }

  // sisa jeda tiap skill (dtk, pembulatan ke atas): 0 siap, -1 sudah dipakai habis (v3). Hanya dikirim ke pemilik.
  function skSisa(S, sh) {
    var o = [];
    if (!sh || !sh.sk) return o;
    for (var i = 0; i < sh.sk.length; i++) { var s = sh.sk[i]; o.push(s.v === 'v3' && s.pakai ? -1 : Math.max(0, Math.ceil((s.siap - S.tick) * DT))); }
    return o;
  }
  // yang dikirim ke pemilik saat tersambung: slot, kunci tampilan netral, nama, jarak pakai (0 = tanpa jarak)
  function skInfo(S, sh) {
    var o = [], cfg = S.jd.cfg;
    if (!sh || !sh.sk) return o;
    for (var i = 0; i < sh.sk.length; i++) { var s = sh.sk[i]; o.push({ i: s.i, v: s.v, n: s.n, j: s.v === 'v1' ? cfg.v1Jarak : s.v === 'v3' ? cfg.v3Jarak : 0 }); }
    return o;
  }
  function skBot(me, S) {          // kapten bot yang diberi skill (kalibrasi): pakai bila siap dan masuk akal
    var J = S.jd, cfg = J.cfg, boss = J.boss, buka = S.tick < T(cfg.bukaDetik);
    for (var i = 0; i < me.sk.length; i++) {
      var s = me.sk[i];
      if (S.tick < s.siap || (s.v === 'v3' && s.pakai)) continue;
      if (s.v === 'v1' && !buka && sasaran(S, me, cfg.v1Jarak)) return s.i;
      if (s.v === 'v3' && !buka && sasaran(S, me, cfg.v3Jarak) && (J.tant && J.tant.st === 2 || J.sorot || J.fase === 3)) return s.i;
      if (s.v === 'v2' && (J.sorot && J.sorot.slot === me.slot || me.hp < me.cfg.hp * 0.5)) return s.i;
    }
    return 0;
  }

  // ---------------------------------------------------------------- kait sim.step
  var HOOK = {
    jenis: function (S, sh, inp) { return S.jd.cfg.grandOn && sh.tim === 0 ? (inp.a | 0) : 0; },
    pra: function (S, inputs, dt) {
      var J = S.jd, cfg = J.cfg, boss = J.boss, t = S.tick, i, hd = kaptenHidup(S);
      if (t % 20 === 0) { for (i = 0; i < S.ships.length; i++) { var sr = S.ships[i]; if (sr.tim === 0) { (J.his[sr.slot] = J.his[sr.slot] || []).push(sr.dmg); if (J.his[sr.slot].length > 12) J.his[sr.slot].shift(); } } }
      if (cfg.skillOn) skStep(S, inputs);
      if (!boss.hidup) return;
      var frak = boss.hp / J.hpMaks, f = faseDari(frak, cfg);
      if (f > J.fase) {
        J.fase = f; S.ev.push(['j', 'fase', f]);
        if (f === 2 && J.tantNext < 0) J.tantNext = t + T(10);
        if (f === 3) boss.cfg.reload = Math.max(0.5, cfg.bossReload * 0.8);
      }
      if (J.fase === 3 && J.zk > ZK_FASE3) J.zk = Math.max(ZK_FASE3, J.zk - (1 - ZK_FASE3) / T(10));
      var buka = t < T(cfg.bukaDetik);
      var sorot = J.sorot, tgt = null;

      // Salvo Serentak
      if (!J.serentakSudah && J.fase === 3 && frak <= cfg.serentak && !buka) { J.serentakSudah = true; J.serentak = t + T(cfg.serentakDetik); S.ev.push(['j', 'sr', cfg.serentakDetik]); }
      if (J.serentak > 0 && t >= J.serentak) { J.serentak = -1; peluruRadial(S, boss, 36, cfg.serentakDmg, 230, S.rng() * TAU, 2.6); S.ev.push(['j', 'srt']); }

      // Sorotan: mulai, oper, salvo, selesai
      if (!sorot && !J.tant && !buka && J.serentak <= 0 && t >= J.sorotNext && hd.length) {
        var pil = pilihSorot(S);
        if (pil) {
          sorot = J.sorot = { slot: pil.slot, mulai: t, fin: t + T(cfg.sorotanDetik), salvo: [T(2), T(cfg.sorotanDetik / 2), T(cfg.sorotanDetik - 2)].map(function (x) { return t + x; }) };
          J.sorotN += 1; S.ev.push(['j', 'so', pil.slot, cfg.sorotanDetik]);
        }
      }
      if (sorot) {
        var pegang = Core.bySlot(S, sorot.slot);
        if (!pegang || !pegang.hidup) { J.sorot = sorot = null; J.sorotNext = t + T(cfg.sorotanJeda / 2); }
        else {
          J.sorotTick[pegang.slot] = (J.sorotTick[pegang.slot] || 0) + 1;
          if (J.opCd > 0) J.opCd -= 1;
          var inp = inputs[pegang.slot];
          if (inp && inp.o && J.opCd <= 0) {
            var pen = terdekat(pegang, hd, 260);
            if (pen) { J.oper[pegang.slot] = (J.oper[pegang.slot] || 0) + 1; sorot.slot = pen.slot; J.opCd = T(2); S.ev.push(['j', 'op', pegang.slot, pen.slot]); pegang = pen; }
          }
          tgt = pegang;
          while (sorot.salvo.length && t >= sorot.salvo[0]) { sorot.salvo.shift(); peluruBesar(S, boss, tgt, cfg.sorotanDmg, 210); }
          if (t >= sorot.fin) { J.sorot = null; J.sorotNext = t + T(cfg.sorotanJeda); S.ev.push(['j', 'soe']); }
        }
      }

      // tantrum "Lihat Aku!"
      if (!J.tant && J.fase >= 2 && !sorot && !buka && t >= J.tantNext && J.tantNext >= 0 && hd.length) {
        J.tant = { st: 1, fin: t + T(cfg.tantrumSpiral) }; S.ev.push(['j', 'ta', cfg.tantrumSpiral]);
        var hidupKroco = hitungPengawal(S), maksKr = J.armada ? cfg.armMaks : cfg.krocoMaks;
        for (i = 0; i < cfg.krocoN && hidupKroco < maksKr; i++, hidupKroco++) {
          if (J.armada) { masukPengawal(S); continue; }                          // G4: tambahan tantrum juga lewat gerbang, dan tidak melewati batas armada
          var ak = S.rng() * TAU, rk = 240 + S.rng() * 60, sl = SLOT.KROCO + (J.krocoNo++ % (SLOT.HANTU - SLOT.KROCO));
          S.ships.push(kapalAI(sl, 'Kroco', { hp: cfg.krocoHp, dmg: cfg.krocoDmg, vmax: 50, turn: 1.2, reload: 2.5, ammo: 999 },
            Math.cos(ak) * rk, Math.sin(ak) * rk, Core.wrap(ak), { kroco: true, matiAt: -1 }));
        }
      }
      if (J.tant) {
        if (J.tant.st === 1) {
          if (t % 2 === 0) { J.spir += 0.55; peluruRadial(S, boss, 2, cfg.bossDmg * 0.5, 200, J.spir, 2.2); }
          if (t >= J.tant.fin) { J.tant = { st: 2, fin: t + T(cfg.tantrumRentan) }; S.ev.push(['j', 'tr', cfg.tantrumRentan]); }
        } else if (t >= J.tant.fin) { J.tant = null; J.tantNext = t + T(cfg.tantrumJeda); S.ev.push(['j', 'tre']); }
      }

      // G4: pengawal baru masuk bertahap lewat gerbang bila jumlahnya di bawah target (naik tiap armNaik dtk sampai armMaks)
      if (J.armada && !buka && hd.length && t >= J.armNext && J.armMasuk < cfg.armCadangan && hitungPengawal(S) < targetPengawal(J, t)) { masukPengawal(S); J.armNext = t + T(cfg.armIsi); }

      // masukan AI: Jhonpeace (lambung menghadap sasaran), kroco (AI bot)
      var bi = { t: 0, s: 0, l: false, r: false };
      if (!buka && !J.tant && hd.length) {
        var sas = tgt || terdekat(boss, hd, 0);
        if (sas) {
          var dx = sas.x - boss.x, dy = sas.y - boss.y, d = Math.sqrt(dx * dx + dy * dy), b = Math.atan2(dy, dx);
          var sisi = Math.abs(Core.ang(b, boss.h - PI2)) < Math.abs(Core.ang(b, boss.h + PI2)) ? 0 : 1;
          bi.t = Core.clamp(Core.ang(b + (sisi === 0 ? PI2 : -PI2), boss.h) * 2.5, -1, 1);
          var aim = Core.ang(b, boss.h + (sisi === 0 ? -PI2 : PI2)), ok = Math.abs(aim) < 0.35 && d < 340 && !tgt;   // saat Sorotan bos terpesona: tidak menembak biasa
          bi.l = ok && sisi === 0 && boss.rl0 <= 0; bi.r = ok && sisi === 1 && boss.rl1 <= 0;
        }
      }
      inputs[boss.slot] = bi;
      for (i = 0; i < S.ships.length; i++) {
        var sk = S.ships[i];
        if (sk.kroco && sk.hidup) inputs[sk.slot] = buka ? { t: 0, s: 0.3, l: false, r: false } : Bot.putuskan(sk, S.ships);
        else if (sk.laks && sk.hidup) inputs[sk.slot] = buka ? { t: 0, s: 0.3, l: false, r: false } : inputLaks(sk, S);
      }
    },

    blok: function (S, bl, ox, oy) {            // true = peluru terserap pilar
      var P = S.jd.pilar;
      for (var i = 0; i < P.length; i++) {
        var q = P[i]; if (!q.hidup) continue;
        var cx = bl.x - ox, cy = bl.y - oy, l2 = cx * cx + cy * cy, tt = l2 > 0 ? ((q.x - ox) * cx + (q.y - oy) * cy) / l2 : 0;
        tt = tt < 0 ? 0 : tt > 1 ? 1 : tt;
        var ex = ox + cx * tt - q.x, ey = oy + cy * tt - q.y;
        if (Math.sqrt(ex * ex + ey * ey) <= PIL.R + C.BALL_R) {
          if (bl.tim === 1) {                      // hanya tembakan AI yang merusak pilar
            q.hp -= bl.dmg;
            if (q.hp <= 0) { q.hidup = false; S.rint = rintDari(P.map(function (z) { return z.hidup; })); S.ev.push(['j', 'pil', i]); }
          }
          return true;
        }
      }
      return false;
    },

    kena: function (S, kena, bl, d) {
      var J = S.jd, cfg = J.cfg;
      if (S.tick < T(cfg.bukaDetik)) return 0;
      var jn = bl.jn | 0;
      if (jn && cfg.grandOn && bl.tim === 0) isiBagian(S, kena, bl, jn);
      if (jn === 2 && kena.kroco) d *= cfg.anggurKroco;
      if (kena.boss) {
        var m = J.tant && J.tant.st === 2 ? cfg.rentanKali : J.sorot || J.serentak > S.tick ? cfg.terpesonaKali : cfg.defKali;
        return Math.max(0, Math.min(d * m, cfg.lagaMaks - (J.hpAwal - kena.hp)));       // batas damage satu laga: tirai turun, malam selesai
      }
      if (kena.kub > S.tick) {                                  // kubah skill v2: semua peluru ke kapal ini tertahan (zona Tirai tidak lewat sini)
        if (d > 0 && !(kena.agFx > S.tick)) { kena.agFx = S.tick + 5; S.ev.push(['j', 'sa', kena.slot]); }
        return 0;
      }
      if (kena.hantu && S.tick < T(cfg.petiMulai)) return 0;
      if (kena.tim === 0 && !bl.besar && kena.sela) return d * cfg.selaTerima;
      return d;
    },

    mati: function (S, kena, pem) {
      var J = S.jd;
      if (kena.hantu) {
        J.peti.push({ x: kena.x, y: kena.y, fin: S.tick + T(60) });
        if (pem && pem.tim === 0) J.hantuKill[pem.slot] = (J.hantuKill[pem.slot] || 0) + 1;
        S.ev.push(['j', 'pt', Math.round(kena.x), Math.round(kena.y)]);
      }
      if (kena.kroco) kena.matiAt = S.tick;
      if (kena.laks) {                                                       // laksamana tenggelam: Peti Tribun jatuh di tempatnya (usul pemilik, G4)
        kena.matiAt = S.tick; J.peti.push({ x: kena.x, y: kena.y, fin: S.tick + T(60) });
        if (pem && pem.tim === 0) J.laksKill[pem.slot] = (J.laksKill[pem.slot] || 0) + 1;
        S.ev.push(['j', 'pt', Math.round(kena.x), Math.round(kena.y)]); S.ev.push(['j', 'lk', kena.slot]);
      }
      if (J.sorot && J.sorot.slot === kena.slot) { J.sorot = null; J.sorotNext = S.tick + T(J.cfg.sorotanJeda / 2); }
    },

    pasca: function (S, dt) {
      var J = S.jd, cfg = J.cfg, i, sh, hd = kaptenHidup(S), R = zonaR(S);
      for (i = 0; i < hd.length; i++) {
        sh = hd[i];
        if (S.tick > T(cfg.bukaDetik) && Math.sqrt(sh.x * sh.x + sh.y * sh.y) > R) rusak(S, sh, cfg.tiraiDps * sh.cfg.hp * dt, null);
        if (sh.hidup) {
          sh.ammoF += cfg.ammoIsi * dt;
          if (sh.ammoF >= 1) { var nn = Math.floor(sh.ammoF); sh.ammo = Math.min(sh.cfg.ammo, sh.ammo + nn); sh.ammoF -= nn; }
        }
      }
      var sisa = [];
      for (i = 0; i < J.peti.length; i++) {
        var p = J.peti[i], ambil = null;
        if (S.tick >= p.fin) continue;
        for (var k = 0; k < hd.length; k++) {
          if (!hd[k].hidup) continue;
          var dx = hd[k].x - p.x, dy = hd[k].y - p.y;
          if (dx * dx + dy * dy < 36 * 36) { ambil = hd[k]; break; }
        }
        if (!ambil) { sisa.push(p); continue; }
        ambil.hp = Math.min(ambil.cfg.hp, ambil.hp + ambil.cfg.hp * 0.25); ambil.ammo = Math.min(ambil.cfg.ammo, ambil.ammo + 20);
        var rek = terdekat(ambil, hd, 160);
        if (rek && rek.hp < rek.cfg.hp) { var tambah = Math.min(rek.cfg.hp - rek.hp, rek.cfg.hp * 0.25); rek.hp += tambah; J.heal[ambil.slot] = (J.heal[ambil.slot] || 0) + tambah; }
        S.ev.push(['j', 'pa', ambil.slot]);
      }
      J.peti = sisa;
      for (i = S.ships.length - 1; i >= 0; i--) if ((S.ships[i].kroco || S.ships[i].laks) && S.ships[i].matiAt >= 0 && S.tick - S.ships[i].matiAt > T(S.ships[i].laks ? 3 : 2)) S.ships.splice(i, 1);
    },

    akhir: function (S) {
      var J = S.jd;
      if (!J.boss.hidup) return { tim: 0, why: 'menang' };
      if (J.hpAwal - J.boss.hp >= J.cfg.lagaMaks - 0.01) return { tim: 0, why: 'tirai' };       // Jhonpeace menurunkan tirai; HP-nya tetap tersimpan
      if (!kaptenHidup(S).length) return { tim: 1, why: 'kalah' };
      if (S.tick * DT >= S.durasi) return { tim: 1, why: 'waktu' };
      return null;
    }
  };

  // Kapten bot (uji GM, kalibrasi): AI bot biasa + menghindari tirai + oper Sorotan setelah 3 dtk.
  function bidikan(S) {
    var J = S.jd, daftar = [];
    for (var i = 0; i < S.ships.length; i++) { var s = S.ships[i]; if (s.hantu && S.tick < T(J.cfg.petiMulai)) continue; daftar.push(s); }
    return daftar;
  }
  // Kapten bot memakai jenis peluru (hanya bila grandOn): Anggur ke kroco terdekat dalam jangkauannya; selain itu ke Jhonpeace, sepertiga bot Rantai, sepertiga Anggur bila dekat, sisanya Bola.
  function pilihJenisBot(me, S) {
    var kr = null, bd = 230 * 230, i, s;
    for (i = 0; i < S.ships.length; i++) { s = S.ships[i]; if (!s.kroco || !s.hidup) continue; var d2 = (s.x - me.x) * (s.x - me.x) + (s.y - me.y) * (s.y - me.y); if (d2 < bd) { bd = d2; kr = s; } }
    if (kr) return 2;
    var bs = S.jd.boss, k = me.slot % 3, db = Math.sqrt((bs.x - me.x) * (bs.x - me.x) + (bs.y - me.y) * (bs.y - me.y));
    return k === 1 ? 1 : k === 2 && db < 215 ? 2 : 0;
  }
  function aiKapten(me, S) {
    var J = S.jd, inp = Bot.putuskan(me, bidikan(S)), R = zonaR(S), d = Math.sqrt(me.x * me.x + me.y * me.y);
    if (d > R - 50) { inp.t = Core.clamp(Core.ang(Math.atan2(-me.y, -me.x), me.h) * 2.5, -1, 1); inp.s = 1; }
    if (J.sorot && J.sorot.slot === me.slot && S.tick - J.sorot.mulai > T(3)) inp.o = true;
    if (J.cfg.grandOn) inp.a = pilihJenisBot(me, S);
    if (me.sk) inp.k = skBot(me, S);
    return inp;
  }

  function potret(S) {
    var J = S.jd, pe = [], i, ag = null;
    for (i = 0; i < J.peti.length; i++) pe.push([Math.round(J.peti[i].x), Math.round(J.peti[i].y), Math.max(0, J.peti[i].fin - S.tick)]);
    if (J.cfg.skillOn) for (i = 0; i < S.ships.length; i++) { var sa = S.ships[i]; if (sa.kub > S.tick && sa.hidup) (ag = ag || []).push([sa.slot, sa.kub - S.tick]); }   // kubah aktif: terlihat semua
    return {
      f: J.fase, z: Math.round(zonaR(S) * 10) / 10, zm: tiraiMenuju(S.tick), so: J.sorot ? J.sorot.slot : 0, sd: J.sorot ? Math.max(0, J.sorot.fin - S.tick) : 0,
      ta: J.tant ? J.tant.st : 0, tt: J.tant ? Math.max(0, J.tant.fin - S.tick) : 0, se: J.serentak > S.tick ? J.serentak - S.tick : 0,
      ph: J.pilar.map(function (q) { return q.hidup ? Math.max(1, Math.round(q.hp / 100)) : 0; }), pt: pe,
      pb: J.cfg.grandOn ? [Math.min(100, Math.round(J.ly / J.cfg.layarMaks * 100)), Math.min(100, Math.round(J.aw / J.cfg.awakMaks * 100)),
        Math.ceil(J.boss.lambat || 0), Math.ceil(J.boss.kacau || 0), Math.max(0, Math.ceil((J.lyCd - S.tick) * DT)), Math.max(0, Math.ceil((J.awCd - S.tick) * DT))] : undefined,
      ag: ag || undefined
    };
  }

  function pemenang(S, nilai, tinggi) {
    var best = null, bv = tinggi ? 0 : -1;
    for (var i = 0; i < S.ships.length; i++) { var s = S.ships[i]; if (s.tim !== 0) continue; var v = nilai(s); if (v > bv) { bv = v; best = s.slot; } }
    return best;
  }
  // penghargaan layar hasil (tanpa hadiah)
  function hasil(S) {
    var J = S.jd;
    var terakhir = null, tt = -1;
    for (var i = 0; i < S.ships.length; i++) {
      var s = S.ships[i]; if (s.tim !== 0) continue;
      var v = s.hidup ? 1e9 : s.tenggelamTick; if (v > tt) { tt = v; terakhir = s.slot; }
    }
    var sorotDtk = {}; Object.keys(J.sorotTick).forEach(function (k) { sorotDtk[k] = Math.round(J.sorotTick[k] * DT * 10) / 10; });
    return {
      bossHpAwal: Math.round(J.hpAwal), bossHpAkhir: Math.max(0, Math.round(J.boss.hp)), hpMaks: J.hpMaks, fase: J.fase, sorotanN: J.sorotN,
      penghargaan: {
        terakhir: terakhir,
        sorotan: pemenang(S, function (s) { return J.sorotTick[s.slot] || 0; }, true),
        damage: pemenang(S, function (s) { return s.dmg; }, true),
        tameng: pemenang(S, function (s) { return s.kena; }, true),
        penyelamat: pemenang(S, function (s) { return J.heal[s.slot] || 0; }, true),
        tribun: pemenang(S, function (s) { return J.hantuKill[s.slot] || 0; }, true)
      },
      sorotDetik: sorotDtk
    };
  }

  return {
    K: K, KAL: KAL, SLOT: SLOT, PIL: PIL, HANTU: HANTU, LAKS: LAKS, GERBANG: GERBANG, ZONA: ZONA, BOS_R: BOS_R, bersihCfg: bersihCfg, T: T, jenis: jenis, tiraiR: tiraiR, tiraiMenuju: tiraiMenuju, zonaR: zonaR,
    posPilar: posPilar, rintDari: rintDari, buat: buat, aiKapten: aiKapten, bidikan: bidikan, potret: potret, hasil: hasil, faseDari: faseDari,
    bersihSk: bersihSk, skSisa: skSisa, skInfo: skInfo
  };
});
