/* =====================================================================
 * Mahjong Mutiara · Bandar (bot).
 *   Masukannya HANYA pandang(S, kursi): tangan sendiri + yang terbuka di meja. Bandar tidak bisa mengintip.
 *   gaya: 'cermat' (memburu pola 5 poin ke atas) atau 'sederhana' (hanya merapikan tangan).
 * ===================================================================== */
(function (root, fac) {
  if (typeof module === 'object' && module.exports) module.exports = fac(require('./aturan'));
  else root.MjBot = fac(root.MjAturan);
})(typeof self !== 'undefined' ? self : this, function (A) {
  'use strict';

  var J = A.JOKER, memo = new Map();

  // Untuk satu suit: t[kelompok*2 + adaPasang] = jumlah calon kelompok terbanyak (-1 = mustahil).
  function pecah(c) {
    var key = 0;
    for (var i = 0; i < 9; i++) key = key * 5 + c[i];
    var t = memo.get(key);
    if (t) return t;
    t = new Int8Array(10).fill(-1);
    t[0] = 0;
    var f = 0;
    while (f < 9 && !c[f]) f++;
    if (f < 9) {
      var pakai = function (idx, ds, dp, dq) {
        var k, ok = true;
        for (k = 0; k < idx.length; k++) c[idx[k]]--;
        for (k = 0; k < idx.length; k++) if (c[idx[k]] < 0) ok = false;
        if (ok) {
          var sub = pecah(c);
          for (var s = 0; s + ds <= 4; s++) for (var p = 0; p + dp <= 1; p++) {
            var v = sub[s * 2 + p];
            if (v < 0) continue;
            var at = (s + ds) * 2 + p + dp;
            if (v + dq > t[at]) t[at] = v + dq;
          }
        }
        for (k = 0; k < idx.length; k++) c[idx[k]]++;
      };
      pakai([f], 0, 0, 0);                              // ubin lepas
      pakai([f, f, f], 1, 0, 0);
      pakai([f, f], 0, 1, 0);
      pakai([f, f], 0, 0, 1);
      if (f < 7) pakai([f, f + 1, f + 2], 1, 0, 0);
      if (f < 8) pakai([f, f + 1], 0, 0, 1);
      if (f < 7) pakai([f, f + 2], 0, 0, 1);
    }
    memo.set(key, t);
    return t;
  }

  // Jarak ke menang (-1 = sudah menang). Joker dihitung mengurangi satu langkah.
  function jarak(c, joker, jumlahMeld) {
    var butuh = 4 - jumlahMeld, gabung = [0, 0, -1, -1, -1, -1, -1, -1, -1, -1];
    gabung[1] = -1;
    var tambah = function (t) {
      var baru = [-1, -1, -1, -1, -1, -1, -1, -1, -1, -1];
      for (var a = 0; a < 10; a++) {
        if (gabung[a] < 0) continue;
        for (var b = 0; b < 10; b++) {
          if (t[b] < 0 || (a & 1) + (b & 1) > 1) continue;
          var s = Math.min(4, (a >> 1) + (b >> 1)), at = s * 2 + (a & 1) + (b & 1), v = gabung[a] + t[b];
          if (v > baru[at]) baru[at] = v;
        }
      }
      gabung = baru;
    };
    for (var s = 0; s < 3; s++) tambah(pecah(c.slice(s * 9, s * 9 + 9)));
    var kel = 0, pas = 0;
    for (var h = 27; h < 34; h++) { if (c[h] >= 3) kel++; else if (c[h] === 2) pas++; }
    if (kel || pas) {
      var hon = new Int8Array(10).fill(-1);
      hon[Math.min(4, kel) * 2] = pas;
      if (pas) hon[Math.min(4, kel) * 2 + 1] = pas - 1;
      tambah(hon);
    }
    var min = 8;
    for (var a = 0; a < 10; a++) {
      if (gabung[a] < 0) continue;
      var st = Math.min(butuh, a >> 1), cal = Math.min(gabung[a], butuh - st);
      var d = 2 * butuh - 2 * st - cal - (a & 1);
      if (d < min) min = d;
    }
    if (!jumlahMeld) {
      var pasang = 0;
      for (var i = 0; i < 34; i++) pasang += c[i] >> 1;
      var tp = 6 - Math.min(7, pasang);
      if (pasang >= 4 && tp < min) min = tp;
    }
    return Math.max(-1, min - joker);
  }

  function rencana(v, gaya) {
    var h = A.hitung(v.tutup), meld = v.meld[v.kursi];
    var R = { c: h.c, joker: h.j, meld: meld, jenis: 'tutup', suit: -1 };
    if (gaya !== 'cermat') return R;
    var per = [0, 0, 0], honor = 0, pung = 0, pasang = 0, s;
    for (var t = 0; t < 34; t++) {
      if (t < 27) per[(t / 9) | 0] += h.c[t]; else honor += h.c[t];
      if (h.c[t] >= 3) pung++; else if (h.c[t] === 2) pasang++;
    }
    var suitMeld = new Set(), adaChow = false;
    meld.forEach(function (m) {
      if (m.u === undefined) return;
      if (m.u < 27) { suitMeld.add((m.u / 9) | 0); per[(m.u / 9) | 0] += 3; } else honor += 3;
      if (m.t === 'chow') adaChow = true; else pung++;
    });
    var best = 0;
    for (s = 1; s < 3; s++) if (per[s] > per[best]) best = s;
    var boleh = suitMeld.size === 0 || (suitMeld.size === 1 && suitMeld.has(best));
    if (boleh && per[best] + honor + h.j >= (meld.length ? 9 : 11)) { R.jenis = 'suit'; R.suit = best; }
    else if (!adaChow && pung * 2 + pasang + h.j >= 7) R.jenis = 'pung';
    return R;
  }

  function sisaUbin(v) {
    var sisa = new Array(34).fill(4), lihat = function (u) { if (u !== J && sisa[u] > 0) sisa[u]--; };
    v.tutup.forEach(lihat);
    v.buangan.forEach(function (b) { lihat(b.u); });
    v.meld.forEach(function (ms) {
      ms.forEach(function (m) {
        if (m.u === undefined) return;
        if (m.t === 'chow') { lihat(m.u); lihat(m.u + 1); lihat(m.u + 2); } else { lihat(m.u); lihat(m.u); lihat(m.u); }
      });
    });
    return sisa;
  }

  // Kecocokan sebuah ubin dengan rencana: makin besar makin ingin disimpan.
  function simpan(v, R, u) {
    var n = R.c[u], naga = u >= 31, angin = u === 27 + v.anginKursi || u === 27 + v.anginRonde;
    var x = 0;
    if (naga) x += n >= 2 ? 6 : 1;
    if (angin) x += n >= 2 ? 5 : 1;
    if (R.jenis === 'suit') x += u >= 27 ? (n >= 2 ? 8 : 3) : (((u / 9) | 0) === R.suit ? 9 : -6);
    else if (R.jenis === 'pung') x += n >= 3 ? 12 : n === 2 ? 8 : 0;
    else if (u < 27) { var a = (u % 9) + 1; x += a === 1 || a === 9 ? -1 : a === 2 || a === 8 ? 0 : 1; }
    return x;
  }

  function pilihBuang(v, R) {
    var calon = [], sudah = new Set(), nm = R.meld.length;
    v.tutup.forEach(function (u) {
      if (u === J || sudah.has(u)) return;
      sudah.add(u);
      R.c[u]--;
      var d = jarak(R.c, R.joker, nm);
      R.c[u]++;
      var rugi = simpan(v, R, u) * 0.5;
      calon.push({ u: u, d: d, awal: d * 30 + rugi });
    });
    if (!calon.length) return J;
    calon.sort(function (a, b) { return a.awal - b.awal; });
    var sisa = sisaUbin(v), terbaik = null;
    for (var i = 0; i < Math.min(5, calon.length); i++) {
      var x = calon[i], terima = 0;
      R.c[x.u]--;
      for (var t = 0; t < 34; t++) {
        if (!sisa[t]) continue;
        R.c[t]++;
        if (jarak(R.c, R.joker, nm) < x.d) terima += sisa[t] * (R.jenis === 'suit' && t < 27 && ((t / 9) | 0) !== R.suit ? 0 : 1);
        R.c[t]--;
      }
      R.c[x.u]++;
      var skor = x.awal - terima * 0.4;
      if (!terbaik || skor < terbaik.skor) terbaik = { u: x.u, skor: skor };
    }
    return terbaik.u;
  }

  function mauKlaim(v, R, p, gaya) {
    var u = v.sasaran.u, penting = u >= 31 || u === 27 + v.anginKursi || u === 27 + v.anginRonde;
    var terbuka = R.meld.some(function (m) { return !m.tutup; });
    var punyaNilai = R.meld.some(function (m) { return m.u !== undefined && m.u >= 27; });
    if (R.jenis === 'suit' && u < 27 && ((u / 9) | 0) !== R.suit) return false;
    var cocok = R.jenis === 'suit' || (R.jenis === 'pung' && p.a !== 'chow') || (penting && p.a !== 'chow');
    if (gaya !== 'cermat') cocok = penting && p.a !== 'chow';
    if (!cocok) return false;
    var sebelum = jarak(R.c, R.joker, R.meld.length);
    var c = R.c.slice(), j = R.joker;
    var ambil = function (x) { if (c[x] > 0) c[x]--; else j--; };
    if (p.a === 'chow') [p.u, p.u + 1, p.u + 2].forEach(function (x) { if (x !== u) ambil(x); });
    else for (var i = 0; i < (p.a === 'kong' ? 3 : 2); i++) ambil(u);
    if (j < 0) return false;
    var sesudah = jarak(c, j, R.meld.length + 1);
    return sesudah < sebelum || (penting && sesudah === sebelum && (terbuka || punyaNilai));
  }

  function pilih(v, gaya) {
    gaya = gaya || 'cermat';
    var ada = v.pilihan;
    if (!ada.length) return null;
    var hu = ada.find(function (p) { return p.a === 'hu'; });
    if (hu) return hu;
    var R = rencana(v, gaya);
    if (v.fase === 'klaim' || v.fase === 'rampas') {
      var urut = ['kong', 'pung', 'chow'];
      for (var i = 0; i < 3; i++) {
        var p = ada.find(function (x) { return x.a === urut[i] && mauKlaim(v, R, x, gaya); });
        if (p) return p;
      }
      return { a: 'lewat' };
    }
    var kong = ada.find(function (p) {
      if (p.a !== 'kong' || p.joker) return false;
      if (p.jenis === 'tambah') return true;
      var c = R.c.slice(), pakai = Math.min(4, c[p.u]);
      if (pakai < 3) return false;
      c[p.u] -= pakai;
      return jarak(c, R.joker - (4 - pakai), R.meld.length + 1) <= jarak(R.c, R.joker, R.meld.length);
    });
    if (kong) return kong;
    return { a: 'buang', u: pilihBuang(v, R) };
  }

  return Object.freeze({ pilih: pilih, jarak: jarak });
});
