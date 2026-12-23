/* =====================================================================
 * Mahjong Mutiara · aturan MURNI: ubin, bentuk menang, Joker, 35 kombinasi.
 *   Tanpa I/O, tanpa jam, tanpa acak sendiri. Dipakai server (Node, module.exports) dan boleh dipakai peramban.
 *   Rancangan: project docs claude/ATURAN-Mahjong-Mutiara.md (nomor kombinasi di sini = nomor di dokumen).
 *
 *   Kode ubin: 0-8 Titik 1-9, 9-17 Bambu 1-9, 18-26 Aksara 1-9, 27-30 Angin Timur/Selatan/Barat/Utara,
 *   31-33 Naga Merah/Hijau/Putih, 34 Joker (Kompas).
 * ===================================================================== */
(function (root, fac) {
  if (typeof module === 'object' && module.exports) module.exports = fac();
  else root.MjAturan = fac();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var JOKER = 34, JENIS = 34, MIN_POIN = 5, MAKS_POIN = 40;
  var TIMUR = 27, NAGA = 31;
  var YATIM = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];

  var suit = function (t) { return t < 27 ? (t / 9) | 0 : 3; };     // 3 = angin/naga
  var angka = function (t) { return t < 27 ? (t % 9) + 1 : 0; };
  var honor = function (t) { return t >= 27; };
  var ujung = function (t) { return t < 27 && (t % 9 === 0 || t % 9 === 8); };
  var ujungAtauHonor = function (t) { return honor(t) || ujung(t); };

  var NAMA = {
    1: 'Menunggu satu ubin', 2: 'Chow kembar', 3: 'Satu suit tidak dipakai', 4: 'Pung Naga', 5: 'Pung Angin kursi',
    6: 'Pung Angin ronde', 7: 'Kong tersembunyi', 8: 'Tangan tertutup', 9: 'Semua Chow', 10: 'Tanpa 1, 9, angin, naga',
    11: 'Tanpa Joker', 12: 'Ubin terakhir tembok', 13: 'Buangan terakhir', 14: 'Bunga Kong', 15: 'Rampas Kong',
    16: 'Chow sama di 3 suit', 17: 'Semua kelompok berujung', 18: 'Semua Pung', 19: 'Setengah satu suit', 20: 'Urutan 1-9',
    21: 'Tiga Pung tersembunyi', 22: 'Tujuh Pasang', 23: 'Satu suit penuh', 24: 'Tiga Naga Kecil',
    25: 'Semua 1/9 dan angin/naga', 26: 'Tiga Kong', 27: 'Empat Angin Kecil', 28: 'Tiga Naga Besar', 29: 'Empat Angin Besar',
    30: 'Semua angin/naga', 31: 'Semua 1 dan 9', 32: 'Tiga Belas Yatim', 33: 'Sembilan Gerbang',
    34: 'Empat Pung tersembunyi', 35: 'Empat Kong'
  };
  var POIN_KECIL = { 1: 1, 2: 1, 3: 1, 4: 2, 5: 2, 6: 2, 7: 2, 8: 2, 9: 3, 10: 3, 11: 3, 12: 4, 13: 4, 14: 5, 15: 5, 16: 6, 17: 6, 18: 8, 19: 8, 20: 10, 21: 10, 22: 12 };
  var POIN_BESAR = { 23: [24, 16], 24: [24, 16], 25: [24, 16], 26: [30, 20] };
  for (var n = 27; n <= 35; n++) POIN_BESAR[n] = [40, 30];

  // Pola yang PASTI sudah terkandung dalam pola besar tidak dihitung lagi.
  var MENELAN = {
    19: [3], 22: [1, 8], 23: [3], 24: [4], 25: [17, 18], 27: [], 28: [4], 29: [5, 6, 18], 30: [3, 17, 18, 25],
    31: [3, 17, 18, 25], 32: [1, 8, 17], 33: [3, 8, 23], 34: [8, 18, 21], 35: [18, 26]
  };

  function hitung(ubin) {
    var c = new Array(JENIS).fill(0), j = 0;
    for (var i = 0; i < ubin.length; i++) { if (ubin[i] === JOKER) j++; else c[ubin[i]]++; }
    return { c: c, j: j };
  }

  /* Semua cara membagi ubin tertutup menjadi `butuh` kelompok + 1 pasang. Tiap kelompok minimal 1 ubin asli.
   * Hasil: [{ g: [{t:'chow'|'pung', u: ubin awal, asli: {ubin: jumlah}}], p: {u, asli} }] */
  function bagi(c, j, butuh, satuSaja) {
    var hasil = [], grup = [], pasang = null, lihat = new Set();
    function catat() {
      var kunci = grup.map(function (g) { return g.t[0] + g.u + ':' + g.r.join('.'); }).sort().join('|') + '/' + pasang.u + ':' + pasang.r.join('.');
      if (lihat.has(kunci)) return;
      lihat.add(kunci);
      hasil.push({ g: grup.slice(), p: pasang });
    }
    function jalan(dari, j) {
      if (satuSaja && hasil.length) return;
      while (dari < JENIS && !c[dari]) dari++;
      if (dari === JENIS) { if (grup.length === butuh && pasang && j === 0) catat(); return; }
      var t = dari, k, i, s;
      if (!pasang) {
        for (k = Math.min(2, c[t]); k >= 1; k--) {
          if (2 - k > j) continue;
          c[t] -= k; pasang = { u: t, r: k === 2 ? [t, t] : [t] };
          jalan(t, j - (2 - k));
          pasang = null; c[t] += k;
        }
      }
      if (grup.length >= butuh) return;
      for (k = Math.min(3, c[t]); k >= 1; k--) {
        if (3 - k > j) continue;
        var r = []; for (i = 0; i < k; i++) r.push(t);
        c[t] -= k; grup.push({ t: 'pung', u: t, r: r });
        jalan(t, j - (3 - k));
        grup.pop(); c[t] += k;
      }
      if (t >= 27) return;
      var dasar = t - (t % 9);
      for (s = Math.max(dasar, t - 2); s <= Math.min(dasar + 6, t); s++) {
        // ubin di bawah t sudah habis dari hitungan, jadi posisinya diisi Joker
        var pilih = [[t]];
        for (i = t + 1; i <= s + 2; i++) {
          if (c[i]) pilih = pilih.concat(pilih.map(function (p) { return p.concat(i); }));
        }
        for (var q = 0; q < pilih.length; q++) {
          var asli = pilih[q], kurang = 3 - asli.length;
          if (kurang > j) continue;
          for (i = 0; i < asli.length; i++) c[asli[i]]--;
          grup.push({ t: 'chow', u: s, r: asli });
          jalan(t, j - kurang);
          grup.pop();
          for (i = 0; i < asli.length; i++) c[asli[i]]++;
        }
      }
    }
    jalan(0, j);
    return hasil;
  }

  function tujuhPasang(c, j) {
    var ganjil = 0, belah = 0, total = j;
    for (var t = 0; t < JENIS; t++) { ganjil += c[t] & 1; belah += c[t] >> 1; total += c[t]; }
    return total === 14 && j >= ganjil && (j - ganjil) % 2 === 0 && (j - ganjil) / 2 <= belah;
  }
  function yatim(c, j) {
    var pasang = 0, total = j;
    for (var t = 0; t < JENIS; t++) {
      if (!c[t]) continue;
      if (!ujungAtauHonor(t) || c[t] > 2) return false;
      if (c[t] === 2) pasang++;
      total += c[t];
    }
    return total === 14 && pasang <= 1;
  }
  function sembilanGerbang(c, j) {
    for (var s = 0; s < 3; s++) {
      var lebih = 0, asli = 0;
      for (var i = 0; i < 9; i++) {
        var butuh = i === 0 || i === 8 ? 3 : 1, ada = c[s * 9 + i];
        asli += ada; lebih += Math.max(0, ada - butuh);
      }
      if (asli + j === 14 && lebih <= 1) return true;
    }
    return false;
  }

  function bentukMenang(ubin, jumlahMeld) {
    if (ubin.length !== 14 - 3 * jumlahMeld) return false;
    var h = hitung(ubin);
    if (!jumlahMeld && (tujuhPasang(h.c, h.j) || yatim(h.c, h.j))) return true;
    return bagi(h.c, h.j, 4 - jumlahMeld, true).length > 0;
  }

  // Ubin asli yang melengkapi tangan (13 ubin). Dipakai untuk "menunggu satu ubin" dan tanda Tenpai.
  function tunggu(tutup, jumlahMeld, cukupDua) {
    var h = [];
    for (var t = 0; t < JENIS; t++) {
      if (bentukMenang(tutup.concat(t), jumlahMeld)) { h.push(t); if (cukupDua && h.length > 1) break; }
    }
    return h;
  }

  function kumpul(daftar, murni, ctx) {
    var ada = new Set(daftar.map(function (d) { return d[0]; }));
    var buang = new Set();
    ada.forEach(function (no) { (MENELAN[no] || []).forEach(function (x) { buang.add(x); }); });
    for (var no = 23; no <= 35; no++) if (ada.has(no)) buang.add(11);
    var pola = [], total = 0;
    daftar.forEach(function (d) {
      var no = d[0], kali = d[1];
      if (buang.has(no)) return;
      var poin = POIN_BESAR[no] ? POIN_BESAR[no][murni ? 0 : 1] : POIN_KECIL[no] * kali;
      pola.push({ no: no, nama: NAMA[no], poin: poin }); total += poin;
    });
    pola.sort(function (a, b) { return b.poin - a.poin || a.no - b.no; });
    return { poin: Math.min(MAKS_POIN, total), poinPenuh: total, pola: pola, murni: murni };
  }

  // Pola yang hanya bergantung pada keadaan menang (bukan pada susunan).
  function polaKeadaan(ctx, murni) {
    var d = [];
    if (murni) d.push([11, 1]);
    if (ctx.zimo && ctx.terakhir) d.push([12, 1]);
    if (!ctx.zimo && !ctx.rampas && ctx.terakhir) d.push([13, 1]);
    if (ctx.zimo && ctx.bungaKong) d.push([14, 1]);
    if (ctx.rampas) d.push([15, 1]);
    return d;
  }

  function nilaiSusunan(grup, pasang, semuaUbin, ctx, tertutupPenuh, murni, tungguSatu) {
    var d = polaKeadaan(ctx, murni);
    var chow = grup.filter(function (g) { return g.t === 'chow'; });
    var pung = grup.filter(function (g) { return g.t !== 'chow'; });
    var kong = grup.filter(function (g) { return g.t === 'kong'; });
    var tersembunyi = pung.filter(function (g) { return g.tutup; }).length;
    var isi = [];
    grup.forEach(function (g) { if (g.t === 'chow') isi.push(g.u, g.u + 1, g.u + 2); else isi.push(g.u); });
    isi.push(pasang.u);
    var suitAda = new Set(isi.filter(function (t) { return t < 27; }).map(suit));
    var adaHonor = isi.some(honor);
    var pungDari = function (t) { return pung.some(function (g) { return g.u === t; }); };
    var naga = [31, 32, 33].filter(pungDari).length, angin = [27, 28, 29, 30].filter(pungDari).length;

    if (tungguSatu) d.push([1, 1]);
    var kunciChow = chow.map(function (g) { return g.u; });
    if (new Set(kunciChow).size < kunciChow.length) d.push([2, 1]);
    if (suitAda.size < 3) d.push([3, 1]);
    if (naga) d.push([4, naga]);
    if (pungDari(TIMUR + ctx.anginKursi)) d.push([5, 1]);
    if (pungDari(TIMUR + ctx.anginRonde)) d.push([6, 1]);
    var kongTutup = kong.filter(function (g) { return g.tutup; }).length;
    if (kongTutup) d.push([7, kongTutup]);
    if (tertutupPenuh) d.push([8, 1]);
    if (chow.length === 4) d.push([9, 1]);
    if (!isi.some(ujungAtauHonor)) d.push([10, 1]);
    for (var a = 0; a < 7; a++) {
      if ([0, 9, 18].every(function (s) { return kunciChow.indexOf(s + a) >= 0; })) { d.push([16, 1]); break; }
    }
    var berujung = function (g) { return g.t === 'chow' ? (angka(g.u) === 1 || angka(g.u) === 7) : ujungAtauHonor(g.u); };
    if (grup.every(berujung) && ujungAtauHonor(pasang.u)) d.push([17, 1]);
    if (pung.length === 4) d.push([18, 1]);
    if (suitAda.size === 1 && adaHonor) d.push([19, 1]);
    if ([0, 9, 18].some(function (s) { return [0, 3, 6].every(function (x) { return kunciChow.indexOf(s + x) >= 0; }); })) d.push([20, 1]);
    if (tersembunyi === 3) d.push([21, 1]);
    if (suitAda.size === 1 && !adaHonor) d.push([23, 1]);
    if (naga === 2 && pasang.u >= NAGA) d.push([24, 1]);
    if (pung.length === 4 && isi.every(ujungAtauHonor) && adaHonor && suitAda.size > 0) d.push([25, 1]);
    if (kong.length === 3) d.push([26, 1]);
    if (angin === 3 && pasang.u >= 27 && pasang.u <= 30) d.push([27, 1]);
    if (naga === 3) d.push([28, 1]);
    if (angin === 4) d.push([29, 1]);
    if (suitAda.size === 0) d.push([30, 1]);
    if (isi.every(ujung) && chow.length === 0) d.push([31, 1]);
    if (ctx.meld.length === 0) { var h = hitung(semuaUbin); if (sembilanGerbang(h.c, h.j)) d.push([33, 1]); }
    if (tersembunyi === 4) d.push([34, 1]);
    if (kong.length === 4) d.push([35, 1]);
    return kumpul(d, murni, ctx);
  }

  /* Nilai kemenangan terbaik, atau null bila bentuknya bukan menang.
   * ctx = { tutup: [ubin tertutup TANPA ubin kemenangan], menang: ubin, meld: [{t:'chow'|'pung'|'kong', u, joker, tutup}],
   *         zimo, anginKursi 0-3, anginRonde 0-3, terakhir, bungaKong, rampas } */
  function nilai(ctx) {
    var semua = ctx.tutup.concat(ctx.menang), m = ctx.meld;
    if (semua.length !== 14 - 3 * m.length) return null;
    var h = hitung(semua);
    var murni = h.j === 0 && m.every(function (g) { return !g.joker; });
    var tertutupPenuh = m.every(function (g) { return g.tutup; });
    var tungguSatu = null;
    var satu = function () { if (tungguSatu === null) tungguSatu = tunggu(ctx.tutup, m.length, true).length === 1; return tungguSatu; };
    var terbaik = null;
    var ambil = function (r) { if (!terbaik || r.poinPenuh > terbaik.poinPenuh) terbaik = r; };

    bagi(h.c, h.j, 4 - m.length, false).forEach(function (s) {
      var tutupGrup = s.g.map(function (g) { return { t: g.t, u: g.u, r: g.r, tutup: true }; });
      // Menang dari buangan: kelompok yang dilengkapi ubin itu dihitung terbuka. Pilih penempatan terbaik.
      var calon = [-1];
      if (!ctx.zimo) {
        calon = [];
        if (s.p.r.indexOf(ctx.menang) >= 0) calon.push(-1);
        tutupGrup.forEach(function (g, i) { if (g.r.indexOf(ctx.menang) >= 0) calon.push(i); });
      }
      calon.forEach(function (i) {
        var grup = tutupGrup.map(function (g, x) { return x === i ? { t: g.t, u: g.u, tutup: false } : g; }).concat(m);
        ambil(nilaiSusunan(grup, s.p, semua, ctx, tertutupPenuh, murni, satu()));
      });
    });

    if (!m.length && tujuhPasang(h.c, h.j)) {
      var d = polaKeadaan(ctx, murni), isi = [];
      for (var t = 0; t < JENIS; t++) if (h.c[t]) isi.push(t);
      var suitAda = new Set(isi.filter(function (t) { return t < 27; }).map(suit)), adaHonor = isi.some(honor);
      d.push([22, 1]);
      if (suitAda.size < 3) d.push([3, 1]);
      if (!isi.some(ujungAtauHonor)) d.push([10, 1]);
      if (suitAda.size === 1 && adaHonor) d.push([19, 1]);
      if (suitAda.size === 1 && !adaHonor) d.push([23, 1]);
      if (suitAda.size === 0) d.push([30, 1]);
      if (isi.every(ujung)) d.push([31, 1]);
      ambil(kumpul(d, murni, ctx));
    }
    if (!m.length && yatim(h.c, h.j)) ambil(kumpul(polaKeadaan(ctx, murni).concat([[32, 1]]), murni, ctx));
    return terbaik;
  }

  function dek() {
    var d = [];
    for (var t = 0; t < JENIS; t++) d.push(t, t, t, t);
    d.push(JOKER, JOKER, JOKER, JOKER);
    return d;
  }
  // acakInt(n) -> bilangan bulat [0, n). Server WAJIB memakai crypto.randomInt.
  function kocok(acakInt) {
    var d = dek();
    for (var i = d.length - 1; i > 0; i--) { var k = acakInt(i + 1), x = d[i]; d[i] = d[k]; d[k] = x; }
    return d;
  }

  return Object.freeze({
    JOKER: JOKER, JENIS: JENIS, MIN_POIN: MIN_POIN, MAKS_POIN: MAKS_POIN, NAMA: NAMA, YATIM: YATIM,
    suit: suit, angka: angka, honor: honor, ujung: ujung, ujungAtauHonor: ujungAtauHonor,
    hitung: hitung, bagi: bagi, bentukMenang: bentukMenang, tunggu: tunggu, nilai: nilai, dek: dek, kocok: kocok
  });
});
