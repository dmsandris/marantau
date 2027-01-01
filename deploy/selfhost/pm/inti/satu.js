/* Rombongan satu: Susur Ombak, Tombak Laut, Lempar Tombak, Dapur Ramai, Timbang Batu, Jalin Tali, Bisik Tupai, Dengar Tanah, Tempa Pengait, Trektrek-an.
 * S5OmbakNilai, S5TombakNilai, TEMPA_INTI, dan MTTrekSim dipinjam dari klien (lama.js di server, variabel global di HP). */
(function (I) {
  'use strict';
  function lama(n) { return I.lama ? I.lama[n] : n === 'TEMPA' ? MTGames4.TEMPA_INTI : n === 'OMBAK' ? S5OmbakNilai : n === 'TOMBAK' ? S5TombakNilai : MTTrekSim; }

  var OMBAK_V1 = 237800;   // rintangan terakhir laut V1 selalu sebelum ini
  I.daftar('ombak', {
    n: 'Susur Ombak', j: 'aksi', V: 2, teks: function (s) { return I.detik(s * 100); },
    // seperti mg_wave_course (0112), tetapi jarak antarrintangan menyempit; selalu ada lajur aman yang terjangkau.
    // V2 (1 Jan 2027): batas 240 detik dicapai beberapa kapten, jadi lautnya diperpanjang sampai 900 detik. 240 detik pertama SAMA dengan V1 supaya nilai lama tetap sebanding;
    // sesudahnya makin rapat (K) sampai detik ke-540.
    buat: function (r) {
      var dur = 900000, t = 2500, sedia = 2500, aman = 1, c = [], k, K, j, len, cd, s, non, m;
      while (t + 700 < dur - 1500) {
        k = Math.min(1, t / 100000); K = I.jepit((t - OMBAK_V1) / 300000, 0, 1); j = r.pilih(['k', 'k', 'y', 'y', 'o']); len = Math.round((j === 'k' ? 500 : j === 'y' ? 350 : 700) * I.lerp(1, 0.6, K)); cd = [];
        for (s = 0; s < 3; s++) if (Math.abs(s - aman) * I.lerp(250, 85, K) + I.lerp(350, 105, K) <= sedia) cd.push(s);
        if (r() < 0.35 + 0.4 * k && cd.length > 1) cd = cd.filter(function (x) { return x !== aman; });   // makin sering memaksa pindah
        aman = r.pilih(cd); non = [0, 1, 2].filter(function (x) { return x !== aman; });
        m = j === 'o' || r() < 0.35 + 0.6 * k ? (1 << non[0]) | (1 << non[1]) : 1 << r.pilih(non);
        c.push({ t: t, len: len, m: m, j: j }); t += len;
        sedia = Math.round(I.lerp(I.lerp(1350, 610, k), 200, K)) + r.i(0, Math.round(I.lerp(I.lerp(450, 60, k), 20, K))); t += sedia;
      }
      return { v: 2, lihat: 240000, preset: 'pulau', kulit: 'laut', kejar: '', dur: dur, tick: 20, lead: 1500, gap_ms: 100, iframes: 800, daya_maks: 10000, hit: 3400, regen: 1, course: c, max_ms: dur + 5000 };
    },
    nilai: function (P, l) {
      if (!Array.isArray(l.taps) || l.taps.length > 9000) return { tolak: 'catatan rusak' };
      if (l.v !== 2) P = Object.assign({}, P, { dur: 240000, course: P.course.filter(function (c) { return c.t < OMBAK_V1; }) });   // HP yang belum memuat ulang masih memakai laut 240 detik
      var S = new (lama('OMBAK').Sim)(P), a = 0;
      for (var i = 0; i < l.taps.length; i++) { var x = l.taps[i]; if (!I.bulat(x.t_ms, a, P.dur) || (x.dir !== 1 && x.dir !== -1)) return { tolak: 'catatan rusak' }; a = x.t_ms; S.ketuk(x.t_ms, x.dir); }
      S.maju(Infinity); var h = S.k * 20; if (a > h + 400) return { tolak: 'catatan sesudah karam' };
      return { s: Math.floor(h / 100), w: l.v === 2 ? S.tabrak : 0, lama: h };
    }
  });

  I.daftar('tombak', {
    n: 'Tombak Laut', j: 'aksi', teks: function (s) { return s + ' poin'; },
    buat: function (r) {
      var S = [], t = 1500, sl = [[200, 620], [500, 620], [800, 620], [350, 480], [650, 480]], a = -1, b;
      for (var i = 0; i < 20; i++) { do { b = r.i(0, 4); } while (b === a); a = b; S.push({ t: t, x: sl[b][0], y: sl[b][1] }); t += Math.round(I.lerp(2100, 980, i / 19)) + r.i(0, 160); }
      return { preset: 'pulau', kind: 'kraken', pos: 'slots', n: 20, spears: 20, hits: 99, ring: 1050, wg: 200, wp: 70, rh: 115, gap: 980, schedule: S, max: t + 600, max_ms: t + 600 };
    },
    nilai: function (P, l) {
      if (!Array.isArray(l.taps)) return { tolak: 'catatan rusak' };
      var h = lama('TOMBAK').judge(P, P.schedule, l.taps); if (!h.ok) return { tolak: h.alasan };
      var d = h.res.filter(function (q) { return q.r !== 'meleset'; }).map(function (q) { return q.dt; });
      return { s: h.pas * 3 + (h.kena - h.pas), w: d.reduce(function (a, x) { return a + Math.abs(x); }, 0), lama: l.taps.length < 20 ? P.schedule[19].t : l.taps[19].t_ms, robot: d.length >= 12 && I.sebar(d) < 5 };
    }
  });

  I.lemparX = function (q, t) { var f = (q.x + Math.floor(q.v * t / 1000)) % 1520; return 120 + (f < 760 ? f : 1520 - f); };
  I.lemparNilai = function (dx, dy, r) { var d = dx * dx + dy * dy, i; for (i = 1; i <= 4; i++) if (d * 16 <= r * r * i * i) return [100, 80, 60, 40][i - 1]; return 0; };
  I.daftar('lempar', {
    n: 'Lempar Tombak', j: 'aksi', teks: function (s) { return s + ' poin'; },
    buat: function (r) {
      var a = []; for (var i = 0; i < 10; i++) a.push({ x: r.i(0, 1519), y: r.i(240, 560), v: 150 + i * 28 + r.i(0, 40), a: r.i(1, 5) * (r() < 0.5 ? -1 : 1) });
      return { sasaran: a, perlu: 0, semua: true, r: 78, dorong: 34, terbang: 700, giliran_ms: 7000, max_ms: 100000, min_total_ms: 0 };
    },
    nilai: function (P, l) {
      if (!Array.isArray(l.lempar) || l.lempar.length !== 10) return { tolak: 'catatan rusak' };
      var s = 0, t = 0;
      for (var i = 0; i < 10; i++) {
        var q = l.lempar[i], p = P.sasaran[i]; if (q === null) { t += P.giliran_ms + 600; continue; }
        if (!Array.isArray(q) || !I.bulat(q[0], 0, P.giliran_ms) || !I.bulat(q[1], 0, 1000) || !I.bulat(q[2], 0, 1000)) return { tolak: 'catatan rusak' };
        t += q[0] + P.terbang + 750; s += I.lemparNilai(q[1] + p.a * P.dorong - I.lemparX(p, q[0] + P.terbang), q[2] - p.y, P.r);
      }
      return { s: s, w: t, lama: t };
    }
  });

  I.daftar('dapur', {
    n: 'Dapur Ramai', j: 'aksi', teks: function (s) { return s + ' pesanan'; },
    buat: function (r) {
      var a = [], t = 1000, l1 = -1, l2 = -1, h;
      while (t < 85000) { do { h = r.i(0, 2); } while (h === l1 && h === l2); l2 = l1; l1 = h; a.push({ t: t, h: h }); t += Math.round(I.lerp(2500, 1700, Math.min(1, t / 60000))); }
      return { tamu: a, masak: [1700, 2500, 3300], gosong: 4200, sabar: 6700, perlu: 999, semua: true, kursi: 4, max_ms: 90000, min_total_ms: 0 };
    },
    nilai: function (P, l) {
      if (!I.urut(l.aksi, P.max_ms, 900)) return { tolak: 'catatan rusak' };
      var m = [-1, -1, -1], sj = {}, n = 0, akhir = 0;
      for (var i = 0; i < l.aksi.length; i++) {
        var t = l.aksi[i][0], a = l.aksi[i][1], k = l.aksi[i][2];
        if (a === 'k' && I.bulat(k, 0, 2)) { if (m[k] < 0) m[k] = t; else if (t > m[k] + P.masak[k] + P.gosong) m[k] = -1; }
        else if (a === 'p' && I.bulat(k, 0, P.tamu.length - 1)) {
          var c = P.tamu[k], h = c.h;
          if (!sj[k] && t >= c.t && t <= c.t + P.sabar && m[h] >= 0 && t >= m[h] + P.masak[h] && t <= m[h] + P.masak[h] + P.gosong) { sj[k] = 1; n++; m[h] = -1; akhir = t; }
        } else return { tolak: 'catatan rusak' };
      }
      return { s: n, w: akhir, lama: P.max_ms };
    }
  });

  I.batuNilai = function (P, l) {
    var n = P.batu.length, s = P.batu.map(function () { return 0; }), d = 0;
    if (!Array.isArray(l) || l.length > P.langkah) return false;
    for (var k = 0; k < l.length; k++) {
      var q = l[k]; if (!Array.isArray(q) || !I.bulat(q[0], 0, n - 1) || (q[1] !== 1 && q[1] !== -1) || s[q[0]] === q[1]) return false;
      s[q[0]] = q[1]; d = 0; for (var i = 0; i < n; i++) d += s[i] * P.batu[i];
      if (Math.abs(d) > P.batas) return false;
    }
    return d === 0 && s.indexOf(0) < 0;
  };
  I.daftar('batu', {
    n: 'Timbang Batu', j: 'waktu',
    buat: function (r) {
      return { soal: [6, 7, 8].map(function (n) {
        var a, d, w, i; do { a = []; d = 0; for (i = 1; i < n; i++) { w = r.i(1, 8); a.push(w); d = Math.abs(d - w); } } while (d < 1 || d > 8);
        a.push(d); return { batu: r.kocok(a), batas: 8, langkah: n + 6, max_ms: 180000, min_total_ms: 0 };
      }) };
    },
    nilai: function (P, l) {
      if (!Array.isArray(l.soal) || l.soal.length !== 3 || !I.bulat(l.t, 1500, 1800000)) return { tolak: 'catatan rusak' };
      for (var i = 0; i < 3; i++) if (!I.batuNilai(P.soal[i], l.soal[i])) return { tolak: 'timbangan belum lurus' };
      return { lama: l.t };
    }
  });

  I.daftar('tali', {
    n: 'Jalin Tali', j: 'waktu',
    buat: function (r) {   // satu jalan yang melewati semua petak, diacak (backbite), lalu dipotong menjadi enam tali
      var n = 7, N = 49, p = [], i, k, c, x, y, tg, q, j;
      for (i = 0; i < N; i++) { y = Math.floor(i / n); x = i % n; p.push(y * n + (y % 2 ? n - 1 - x : x)); }
      for (k = 0; k < 900; k++) {
        if (r() < 0.5) p.reverse(); c = p[0]; x = c % n; y = Math.floor(c / n); tg = [];
        if (x > 0) tg.push(c - 1); if (x < n - 1) tg.push(c + 1); if (y > 0) tg.push(c - n); if (y < n - 1) tg.push(c + n);
        tg = tg.filter(function (v) { return v !== p[1]; }); q = r.pilih(tg); j = p.indexOf(q);
        p = p.slice(0, j).reverse().concat(p.slice(j));
      }
      var ptg = [5, 6, 7, 8, 9], L; do { L = []; for (i = 0; i < 5; i++) L.push(r.pilih(ptg)); L.push(N - L.reduce(function (a, b) { return a + b; }, 0)); } while (L[5] < 5 || L[5] > 13);
      var u = [], a = 0; r.kocok(L).forEach(function (v) { u.push([p[a], p[a + v - 1]]); a += v; });
      return { n: n, ujung: r.kocok(u), max_ms: 900000, min_total_ms: 0 };
    },
    nilai: function (P, l) {
      var n = P.n, pk = {}, isi = 0; if (!Array.isArray(l.jalur) || l.jalur.length !== P.ujung.length || !I.bulat(l.t, 1500, 1800000)) return { tolak: 'catatan rusak' };
      for (var i = 0; i < l.jalur.length; i++) {
        var j = l.jalur[i], u = P.ujung[i], e; if (!Array.isArray(j) || j.length < 2 || j.length > 49) return { tolak: 'tali belum tersambung' };
        e = j[j.length - 1]; if (!((j[0] === u[0] && e === u[1]) || (j[0] === u[1] && e === u[0]))) return { tolak: 'tali belum tersambung' };
        for (var k = 0; k < j.length; k++) {
          var c = j[k]; if (!I.bulat(c, 0, 48) || pk[c]) return { tolak: 'tali bersilang' }; pk[c] = 1; isi++;
          if (k && Math.abs(c % n - j[k - 1] % n) + Math.abs(Math.floor(c / n) - Math.floor(j[k - 1] / n)) !== 1) return { tolak: 'tali melompat' };
        }
      }
      return isi === 49 ? { lama: l.t } : { tolak: 'masih ada lubang kosong' };
    }
  });

  function deret(r, n, jml) { var a = [], v; for (var i = 0; i < n; i++) { do { v = r.i(0, jml - 1); } while (i > 1 && v === a[i - 1] && v === a[i - 2]); a.push(v); } return a; }
  I.deretNilai = function (seq, awal, l) {   // l = [[...ronde 1], ...]; ronde terakhir boleh salah
    if (!Array.isArray(l) || l.length > 60) return -1;
    for (var i = 0; i < l.length; i++) {
      var n = awal + i, a = l[i]; if (!Array.isArray(a) || a.length > n || n > seq.length) return -1;
      for (var k = 0; k < a.length; k++) if (a[k] !== seq[k]) return i === l.length - 1 && k === a.length - 1 ? i : -1;
      if (a.length < n) return i === l.length - 1 ? i : -1;
    }
    return l.length;
  };
  I.daftar('tupai', {
    n: 'Bisik Tupai', j: 'aksi', teks: function (s) { return s + ' rune'; },
    buat: function (r) { var q = [], i; for (i = 3; i <= 40; i++) q.push(i); return { seq: deret(r, 40, 6), ronde: q, nada: 520, semua: true, max_ms: 1800000, min_total_ms: 0 }; },
    nilai: function (P, l) {
      var n = I.deretNilai(P.seq, 3, l.ulang); if (n < 0 || !I.bulat(l.t, 0, 3000000)) return { tolak: 'catatan rusak' };
      var dengar = 0; for (var i = 0; i < l.ulang.length; i++) dengar += (3 + i) * P.nada; if (l.t < dengar) return { tolak: 'lebih cepat daripada bisikannya' };
      return { s: n ? n + 2 : 0, w: l.t, lama: l.t };
    }
  });

  I.detakTerdengar = function (k) { return k < 10 || k % 6 === 4; };   // sesudah sepuluh detak, bunyinya tinggal sesekali
  I.ketepatan = function (tik, taps, tol) {   // tik & taps = ms; hasil { poin 0..100 per tik, d[] }; geseran tetap sampai 150 ms (jeda suara HP) dimaafkan
    var pak = {}, d = [], i, k;
    function cari(g) { pak = {}; d = []; for (i = 0; i < tik.length; i++) { var b = -1, bd = tol + 1; for (k = 0; k < taps.length; k++) { if (pak[k]) continue; var v = Math.abs(taps[k] - g - tik[i]); if (v < bd) { bd = v; b = k; } } if (b >= 0) { pak[b] = 1; d.push(taps[b] - g - tik[i]); } } }
    cari(0); var g = I.jepit(I.tengah(d), -150, 150); cari(g);
    var p = 0; d.forEach(function (v) { p += Math.max(0, 100 - Math.floor(Math.abs(v) * 100 / tol)); });
    return { poin: Math.max(0, p - Math.max(0, taps.length - d.length) * 20), d: d };
  };
  I.daftar('dengar', {
    n: 'Dengar Tanah', j: 'aksi', teks: function (s) { return Math.floor(s / 30) + ',' + Math.floor((s % 30) / 3) + '%'; },
    buat: function (r) { return { preset: 'pulau', langsung: true, interval_ms: r.i(78, 96) * 10, beats: 30, tol_ms: 200, max_ms: 90000 }; },
    nilai: function (P, l) {
      if (!Array.isArray(l.taps) || l.taps.length > 60 || !I.bulat(l.t0_ms, 0, 60000)) return { tolak: 'catatan rusak' };
      var a = 0, tp = [], tik = [], i; for (i = 0; i < l.taps.length; i++) { if (!I.bulat(l.taps[i].t_ms, a, 200000)) return { tolak: 'catatan rusak' }; a = l.taps[i].t_ms; tp.push(a); }
      for (i = 0; i < P.beats; i++) tik.push(l.t0_ms + i * P.interval_ms);
      var h = I.ketepatan(tik, tp, P.tol_ms); return { s: h.poin, w: Math.round(I.sebar(h.d) * 10), lama: l.t0_ms + P.beats * P.interval_ms, robot: h.d.length >= 20 && I.sebar(h.d) < 4 };
    }
  });

  I.daftar('tempa', {
    n: 'Tempa Pengait', j: 'aksi', teks: function (s, w) { return 'mutu ' + s + ' · ' + I.detik(w * 10); },
    buat: function () { return {}; },
    nilai: function (P, l) {   // aturan 0230: catatan [[tik, 1|0|2], ...], 1 tik = 10 ms
      var T = lama('TEMPA'), a = l.log, s = T.baru(), bell = false, i = 0; if (!I.urut(a, 12000, 1500) || !a.length || a[0][0] !== 0 || a[0][1] !== 1) return { tolak: 'catatan rusak' };
      for (; i < a.length; i++) {
        while (s.t < a[i][0] && !s.usai) T.langkah(s, bell);
        if (s.usai) return { tolak: 'catatan sesudah tempaan selesai' };
        if (a[i][1] === 1) bell = true; else if (a[i][1] === 0) bell = false; else if (a[i][1] === 2) T.ketuk(s); else return { tolak: 'catatan rusak' };
      }
      while (!s.usai) T.langkah(s, bell);
      return { s: T.skor(s), w: s.t, lama: s.t * 10 };
    }
  });

  I.daftar('trek', {
    n: 'Trektrek-an', j: 'aksi', teks: function (s, w) { return Math.floor(w / 1000) + ',' + ('00' + (w % 1000)).slice(-3) + ' dtk'; },
    buat: function (r) { return { seed: r.i(1, 2000000000), kapal: 'penuh' }; },   // kapal pinjaman yang sama untuk semua
    nilai: function (P, l) {
      var a = l.log; if (!Array.isArray(a) || !a.length || a.length > 400) return { tolak: 'catatan rusak' };
      for (var i = 0, t = -9000; i < a.length; i++) { if (!Array.isArray(a[i]) || !I.bulat(a[i][0], t, 40000) || (a[i][1] !== 0 && a[i][1] !== 1)) return { tolak: 'catatan rusak' }; t = a[i][0]; }
      var h = lama('TREK').replay(P.kapal, a); if (h.fin == null) return { tolak: 'tidak sampai garis akhir' };
      var ms = Math.floor(h.fin / 1000); return { s: 1000000 - ms, w: ms, lama: ms };
    }
  });
})(typeof module === 'object' && module.exports ? require('./dasar') : PmInti);
