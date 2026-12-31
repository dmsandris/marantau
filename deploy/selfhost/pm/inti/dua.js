/* Rombongan dua: Susun Peti, Cocokkan Manifest, Timbang Koin, Hitung Kas, Urut Cap, Sumur Ingatan,
 * Balas Pantun, Mata Syahbandar, Sandi Mercusuar, Mata Pesta, Kunci Dua Jarum, Sandi Pelikan, Olah Jejak, Tari Genderang.
 * Aturan gudang = game.dn_check_* (0065), kas = game.jt_check_* (0067), cap = game.sp_check_cap (0071). */
(function (I) {
  'use strict';
  var SALAH = 10000;   // denda tiap salah tunjuk (ms)
  function sah(t) { return I.bulat(t, 1000, 3600000); }

  /* ---------- Susun Peti ---------- */
  I.petiPutar = function (sel, r) {
    var a = sel.map(function (c) { return [c[0], c[1]]; }), k, mx = 99, my = 99;
    for (k = 0; k < ((r % 4) + 4) % 4; k++) a = a.map(function (c) { return [c[1], -c[0]]; });
    a.forEach(function (c) { mx = Math.min(mx, c[0]); my = Math.min(my, c[1]); });
    return a.map(function (c) { return [c[0] - mx, c[1] - my]; });
  };
  I.petiCek = function (L, pl) {   // null = sah
    var w = L.w, h = L.h, g = {}, tag = {}, i, x, y, e = null;
    if (!pl || typeof pl !== 'object') return 'susunan tidak terbaca';
    L.items.forEach(function (it) {
      if (e) return; tag[it.id] = it.tags; var p = pl[it.id], dekat = false; if (!p || !I.bulat(p.x, 0, w) || !I.bulat(p.y, 0, h) || !I.bulat(p.r || 0, -99, 99)) { e = 'masih ada peti di lantai'; return; }
      I.petiPutar(it.shape, p.r || 0).forEach(function (c) { var X = p.x + c[0], Y = p.y + c[1]; if (X >= w || Y >= h || g[Y * w + X]) e = 'peti bertumpuk'; g[Y * w + X] = it.id; if (X === w - 1) dekat = true; });
      if (L.rules.indexOf('besok') >= 0 && it.tags.indexOf('besok') >= 0 && !dekat) e = 'jauh dari pintu';
    });
    if (e) return e;
    function T(id, t) { return L.rules.indexOf(t) >= 0 && tag[id].indexOf(t) >= 0; }
    for (i = 0; i < w * h; i++) {
      var id = g[i]; if (!id) continue; x = i % w; y = Math.floor(i / w); var b = y ? g[i - w] : null, a = y < h - 1 ? g[i + w] : null;
      if (T(id, 'berat') && y > 0) return 'berat di atas'; if (y > 0 && !b) return 'melayang';
      if (T(id, 'basah') && b && b !== id && tag[b].indexOf('kain') >= 0) return 'basah di atas kain'; if (T(id, 'rapuh') && a && a !== id) return 'rapuh tertindih';
    }
    return null;
  };
  I.daftar('peti', {
    n: 'Susun Peti', j: 'waktu',
    buat: function (r) {   // disusun dulu di rak penuh, baru dibongkar: selalu ada jawabannya
      var W = 6, H = 4, B = [[[0, 0], [1, 0], [2, 0]], [[0, 0], [1, 0]], [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [1, 1]], [[0, 0]]];
      for (var coba = 0; ; coba++) {
        var g = [], it = [], x, y, i, ok; for (i = 0; i < W * H; i++) g.push(-1);
        for (y = 0; y < 3; y++) for (x = 0; x < W; x++) {
          if (g[y * W + x] >= 0) continue;
          var muat = B.filter(function (s) { return s.every(function (c) { var X = x + c[0], Y = y + c[1]; return X < W && Y < H && g[Y * W + X] < 0 && (c[1] === 0 || s.length === 4 || Y - 1 === y); }); });
          var s = r.pilih(muat.length > 1 && r() < 0.8 ? muat.filter(function (q) { return q.length > 1; }).concat([]) .concat(muat.length === 1 ? muat : []) : muat) || muat[muat.length - 1];
          s.forEach(function (c) { g[(y + c[1]) * W + x + c[0]] = it.length; }); it.push({ s: s, x: x, y: y });
        }
        if (it.length < 8 || it.length > 11) continue;
        for (x = 0; x < W && it.length < 13; x++) if (g[3 * W + x] < 0 && g[2 * W + x] >= 0 && r() < 0.55) { g[3 * W + x] = it.length; it.push({ s: [[0, 0]], x: x, y: 3 }); }
        var atas = function (n) { var a = []; for (var q = 0; q < W * (H - 1); q++) if (g[q] === n && g[q + W] !== n && g[q + W] >= 0) a.push(g[q + W]); return a; }, bawah = function (n) { var a = []; for (var q = W; q < W * H; q++) if (g[q] === n && g[q - W] !== n) a.push(g[q - W]); return a; };
        it.forEach(function (p, n) {
          p.t = []; var rata = p.s.every(function (c) { return c[1] === 0; });
          if (p.y === 0 && rata && r() < 0.75) p.t = ['berat']; else if (!atas(n).length && r() < 0.7) p.t = ['rapuh'];
        });
        it.forEach(function (p, n) { if (!p.t.length && r() < 0.6 && !bawah(n).some(function (b) { return it[b].t[0] === 'kain'; })) p.t = [r() < 0.5 ? 'kain' : 'basah']; if (p.t[0] === 'kain' && atas(n).some(function (a) { return it[a].t[0] === 'basah'; })) p.t = []; });
        var K = { berat: ['perkakas', 'tehbesar', 'garam'], rapuh: ['walet', 'porselen'], kain: ['batik', 'tikar', 'sutra'], basah: ['tuak', 'kecap', 'ikanasin'], _: ['lada', 'rotan'] };
        var L = { mode: 'susun', w: W, h: H, theme: r.pilih(['sunda', 'bjorneo', 'gading']), rules: ['berat', 'basah', 'rapuh'], par: it.length + 3, items: it.map(function (p, n) { return { id: 'p' + n, k: r.pilih(K[p.t[0] || '_']), shape: p.s, tags: p.t }; }) }, J = {};
        it.forEach(function (p, n) { J['p' + n] = { x: p.x, y: p.y, r: 0 }; });
        ok = ['berat', 'rapuh', 'basah', 'kain'].every(function (t) { return it.some(function (p) { return p.t[0] === t; }); });
        if ((ok || coba > 60) && !I.petiCek(L, J)) { L.items = r.kocok(L.items); L.jawab = J; return L; }
      }
    },
    nilai: function (P, l) { if (!sah(l.t)) return { tolak: 'catatan rusak' }; var e = I.petiCek(P, l.layout); return e ? { tolak: e } : { lama: l.t }; }
  });

  /* ---------- Cocokkan Manifest ---------- */
  var BARANG = ['Kain songket', 'Rendang kering', 'Kayu manis', 'Ikan asin', 'Lampu minyak', 'Arak', 'Garam', 'Gendang', 'Kertas minyak', 'Bendera festival', 'Kopi giling', 'Tali rami', 'Gula aren', 'Cengkeh', 'Pala', 'Paku kapal', 'Teh hitam', 'Tikar pandan', 'Lilin lebah', 'Kemenyan'];
  I.daftar('manifest', {
    n: 'Cocokkan Manifest', j: 'waktu',
    buat: function (r) {
      var C = ['syahbandar', 'balai', 'restorasi'], rows = r.kocok(BARANG).slice(0, 12).map(function (b, i) { return { id: 'r' + i, label: b, qty: r.i(3, 14), cap: r.pilih(C), berat: r.i(1, 4) + ' pikul' }; }), beda = r.kocok([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]).slice(0, 4);
      var cr = rows.map(function (q, i) {
        var c = { id: 'c' + i, row: q.id, label: q.label, qty: q.qty, cap: q.cap, berat: q.berat }, n = beda.indexOf(i);
        if (n === 0 || n === 1) c.qty = q.qty + (r() < 0.5 && q.qty > 4 ? -1 : 1); else if (n === 2) c.cap = r.pilih(C.filter(function (x) { return x !== q.cap; })); else if (n === 3) c.berat = r.pilih([1, 2, 3, 4].filter(function (x) { return x + ' pikul' !== q.berat; })) + ' pikul';
        return c;
      });
      return { mode: 'manifest', theme: 'skitraw', rows: rows, crates: r.kocok(cr), beda: beda.map(function (i) { return 'c' + i; }) };
    },
    nilai: function (P, l) {
      if (!sah(l.t) || !Array.isArray(l.pilih) || l.pilih.length > 300) return { tolak: 'catatan rusak' }; var ada = {}, salah = 0, n = 0;
      for (var i = 0; i < l.pilih.length; i++) { var id = l.pilih[i]; if (typeof id !== 'string') return { tolak: 'catatan rusak' }; if (P.beda.indexOf(id) >= 0) { if (!ada[id]) { ada[id] = 1; n++; } } else { salah++; if (salah % 3 === 0 && n < 4) { ada = {}; n = 0; } } }
      return n === 4 ? { lama: l.t, pen: salah * SALAH } : { tolak: 'belum semua peti ditemukan' };
    }
  });

  /* ---------- Timbang Koin ---------- */
  I.daftar('koin', {
    n: 'Timbang Koin', j: 'waktu',
    buat: function (r) { return { mode: 'timbang', theme: 'rantai', n: 12, max: 3 }; },   // koin beratnya dipegang database (pm_koin), catatannya disusun di sana
    nilai: function (P, l) {
      if (!/^c([1-9]|1[0-2])$/.test(l.odd) || !Array.isArray(l.w) || l.w.length > P.max || !Array.isArray(l.pick) || l.pick.length !== 1 || l.pick[0] !== l.odd) return { tolak: 'bukan koin itu' };
      function hasil(h, w) { var a = w.l.indexOf(h) >= 0 ? 1 : 0, b = w.r.indexOf(h) >= 0 ? 1 : 0; return a - b; }
      var i, k, sisa = 0; for (i = 0; i < l.w.length; i++) { var w = l.w[i], sm = {}; if (!w || !Array.isArray(w.l) || !Array.isArray(w.r) || !w.l.length || w.l.length !== w.r.length) return { tolak: 'piring tidak sama banyak' }; if (!w.l.concat(w.r).every(function (c) { if (sm[c]) return false; sm[c] = 1; return /^c([1-9]|1[0-2])$/.test(c); })) return { tolak: 'koin ganda' }; }
      for (k = 1; k <= P.n; k++) if (l.w.every(function (w) { return hasil('c' + k, w) === hasil(l.odd, w); })) sisa++;
      return sisa === 1 ? { lama: 0, jamServer: true } : { tolak: 'tebakan beruntung' };
    }
  });

  /* ---------- Hitung Kas ---------- */
  I.daftar('kas', {
    n: 'Hitung Kas', j: 'waktu',
    buat: function (r) {
      var J = [{ id: 'kepeng', val: 1 }, { id: 'rantai', val: 5 }, { id: 'gulden', val: 10 }, { id: 'kuantum', val: 20 }], minta = ['Upah awak kapal', 'Santunan janda nelayan', 'Iuran dermaga', 'Bayar tukang layar', 'Kas lapau', 'Uang sandar'];
      minta = r.kocok(minta);
      var R = [1, 2, 2].map(function (nt, i) {
        var stok = {}, retak = {}, baki = [], b, k; J.forEach(function (q) { stok[q.id] = 0; });
        for (b = 0; b < nt; b++) { var jml = 0; J.forEach(function (q) { k = q.val === 1 ? r.i(1, 4) : r.i(q.val === 5 ? 1 : 0, 2); stok[q.id] += k; jml += k * q.val; }); baki.push(jml); }
        J.forEach(function (q) { if (stok[q.id] > 0 || r() < 0.5) stok[q.id] += r.i(0, 1); }); retak[r.pilih(['rantai', 'gulden', 'kepeng'])] = 1 + (i > 1 ? 1 : 0);
        return { ask: minta[i], trays: baki, stock: stok, cracked: retak, min: null };
      });
      return { mode: 'kas', theme: 'koperasi', kinds: J, rounds: R };
    },
    nilai: function (P, l) {
      if (!sah(l.t) || !Array.isArray(l.rounds) || l.rounds.length !== P.rounds.length) return { tolak: 'belum lengkap' }; var V = {}; P.kinds.forEach(function (k) { V[k.id] = k.val; });
      for (var i = 0; i < P.rounds.length; i++) {
        var R = P.rounds[i], a = l.rounds[i], pakai = {}; if (!Array.isArray(a) || a.length !== R.trays.length) return { tolak: 'baki belum lengkap' };
        for (var j = 0; j < a.length; j++) { var s = 0, k; for (k in a[j]) { if (!V[k] || !I.bulat(a[j][k], 0, 99)) return { tolak: 'koin tidak dikenal' }; s += V[k] * a[j][k]; pakai[k] = (pakai[k] || 0) + a[j][k]; } if (s !== R.trays[j]) return { tolak: 'jumlahnya belum pas' }; }
        for (var q in pakai) if (pakai[q] > (R.stock[q] || 0)) return { tolak: 'koin tidak sebanyak itu' };
      }
      return { lama: l.t };
    }
  });

  /* ---------- Urut Cap ---------- */
  var CAP = [['OTOLAND', 'bulat', '#2a5a6a'], ['GADING', 'lampion', '#a02a1a'], ['IKN', 'garuda', '#5a4a1a'], ['FREEYORK', 'rantai', '#2a2a2a'], ['SOWTOUR', 'segi8', '#4a3a6a'], ['KARANG GARAM', 'jangkar', '#1a4a5a'], ['SKITRAW', 'kotak', '#6a2a1a'], ['BJORNEO', 'bulat', '#2a5a2a'], ['PARADISO', 'segi8', '#8a5a1a']];
  I.daftar('cap', {
    n: 'Urut Cap', j: 'waktu',
    buat: function (r) {
      for (;;) {
        var c = r.kocok(CAP), s = [], i, k, ok = true;
        for (i = 0; i < 8 && ok; i++) {
          var rr = r.i(29, 33), x, y, n = 0; ok = false;
          while (n++ < 60 && !ok) {   // selalu menimpa cap sebelumnya, tetapi tidak menutup cap lama sampai tak terbaca
            if (!i) { x = r.i(60, 340); y = r.i(50, 185); } else { x = s[i - 1].x + r.i(-46, 46); y = s[i - 1].y + r.i(-40, 40); }
            ok = x > 38 && x < 362 && y > 36 && y < 200; for (k = 0; k < i && ok; k++) { var d = I.hyp(x - s[k].x, y - s[k].y); if (d < 34 || (k === i - 1 && d > 47)) ok = false; }
          }
          if (ok) s.push({ id: 'c' + i, label: c[i][0], shape: c[i][1], col: c[i][2], x: x, y: y, r: rr, z: i, ink: (45 + i * 7) / 100, day: null });
        }
        if (s.length === 8) return { mode: 'cap', w: 400, h: 250, stamps: r.kocok(s) };
      }
    },
    nilai: function (P, l) {
      if (!sah(l.t) || !Array.isArray(l.ketuk) || l.ketuk.length > 400) return { tolak: 'catatan rusak' }; var n = 0, salah = 0;
      for (var i = 0; i < l.ketuk.length; i++) { if (l.ketuk[i] === 'ulang') { n = 0; continue; } if (l.ketuk[i] === 'c' + n) n++; else { salah++; if (salah % 3 === 0 && n < 8) n = 0; } }
      return n === 8 ? { lama: l.t, pen: salah * SALAH } : { tolak: 'urutannya belum selesai' };
    }
  });

  /* ---------- Sumur Ingatan: kata dan tebakan dipegang database (pm_sumur), catatannya disusun di sana ---------- */
  I.daftar('sumur', {
    n: 'Sumur Ingatan', j: 'waktu', teks: function (s, w) { return (10 - s) + ' tebakan · ' + I.jam(w); },
    buat: function () { return {}; },
    nilai: function (P, l) { var a = l.tebakan; if (!Array.isArray(a) || !a.length || a.length > 6 || typeof l.kata !== 'string' || a[a.length - 1] !== l.kata) return { tolak: 'katanya belum ketemu' }; return { s: 10 - a.length, lama: 0, jamServer: true }; }
  });

  /* ---------- Balas Pantun: isi pantun ada di klien (bank PANTUN), server hanya memegang urutan dan letak jawabannya ---------- */
  I.PANTUN_N = 14;
  I.daftar('pantun', {
    n: 'Balas Pantun', j: 'waktu', teks: function (s, w) { return s + ' benar · ' + I.jam(w); },
    buat: function (r) { var u = [], i; for (i = 0; i < I.PANTUN_N; i++) u.push(i); return { ronde: r.kocok(u).slice(0, 10).map(function (n) { return { n: n, letak: r.kocok(['ok', 'bad', 'miss']), a: r.i(0, 999) }; }) }; },
    nilai: function (P, l) {
      if (!sah(l.t) || !Array.isArray(l.pilih) || l.pilih.length !== 10) return { tolak: 'catatan rusak' }; var s = 0;
      for (var i = 0; i < 10; i++) { if (!I.bulat(l.pilih[i], 0, 2)) return { tolak: 'catatan rusak' }; if (P.ronde[i].letak[l.pilih[i]] === 'ok') s++; }
      return { s: s, lama: l.t };
    }
  });

  /* ---------- Mata Syahbandar ---------- */
  I.daftar('syahbandar', {
    n: 'Mata Syahbandar', j: 'waktu',
    buat: function (r) {
      var b = r.kocok(['lambung', 'tiang', 'gagak', 'bendera']);
      return { ronde: [0, 1, 2].map(function (i) { var n = i ? 6 : 5; return { n: n, spy: r.i(0, n - 1), beda: b[i], bibit: r.i(1, 2000000000) }; }) };
    },
    nilai: function (P, l) {
      if (!sah(l.t) || !Array.isArray(l.tuduh) || l.tuduh.length > 200) return { tolak: 'catatan rusak' }; var k = 0, salah = 0;
      for (var i = 0; i < l.tuduh.length; i++) { if (k > 2 || !I.bulat(l.tuduh[i], 0, P.ronde[k].n - 1)) return { tolak: 'catatan rusak' }; if (l.tuduh[i] === P.ronde[k].spy) k++; else salah++; }
      return k === 3 ? { lama: l.t, pen: salah * SALAH } : { tolak: 'penyamarnya belum tertangkap semua' };
    }
  });

  /* ---------- Sandi Mercusuar ---------- */
  I.daftar('mercusuar', {
    n: 'Sandi Mercusuar', j: 'aksi', teks: function (s) { return s + ' kilatan'; },
    buat: function (r) { var a = [], v, i; for (i = 0; i < 40; i++) { do { v = r.i(0, 3); } while (i > 1 && v === a[i - 1] && v === a[i - 2]); a.push(v); } return { seq: a }; },
    nilai: function (P, l) {
      var n = I.deretNilai(P.seq, 3, l.ulang); if (n < 0 || !I.bulat(l.t, 0, 3000000)) return { tolak: 'catatan rusak' };
      var d = 0; for (var i = 0; i < l.ulang.length; i++) d += (3 + i) * 460; if (l.t < d) return { tolak: 'lebih cepat daripada kilatannya' };
      return { s: n ? n + 2 : 0, w: l.t, lama: l.t };
    }
  });

  /* ---------- Mata Pesta ---------- */
  I.daftar('pesta', {
    n: 'Mata Pesta', j: 'waktu',
    buat: function (r) {
      var CAT = { perunggu: '#a8743a', merah: '#7a1a2a', biru: '#2a3a7a', hijau: '#2a5a3a' }, GAUN = ['#3a2a5a', '#5a2430', '#234a52', '#3f4a24', '#5a4420', '#2e2e44', '#4a2a4a'];
      return { ronde: r.kocok(['logam', 'cat', 'emasbiru', 'logammerah', 'tegak']).map(function (c) {
        var g = r.kocok(GAUN), t = g.map(function (w, i) { return { id: i, gown: w, mask: 'porc', glove: null, target: i === 0 }; }), lain = r.kocok([1, 2, 3, 4, 5, 6]);
        function noda(i, k) { t[i].glove = { col: CAT[k], side: r() < 0.5 ? 1 : -1 }; }
        if (c === 'logam') { t[0].mask = 'metal'; t[lain[0]].mask = 'gold'; t[lain[1]].mask = 'gold'; noda(lain[2], 'merah'); }
        if (c === 'cat') { noda(0, 'perunggu'); noda(lain[0], 'merah'); noda(lain[1], 'biru'); noda(lain[2], 'merah'); noda(lain[3], 'hijau'); }
        if (c === 'emasbiru') { t[0].mask = 'gold'; noda(0, 'biru'); t[lain[0]].mask = 'gold'; noda(lain[0], 'merah'); t[lain[1]].mask = 'gold'; noda(lain[2], 'biru'); noda(lain[3], 'biru'); t[lain[4]].mask = 'metal'; }
        if (c === 'logammerah') { t[0].mask = 'metal'; noda(0, 'merah'); t[lain[0]].mask = 'metal'; t[lain[1]].mask = 'metal'; noda(lain[1], 'biru'); noda(lain[2], 'merah'); t[lain[3]].mask = 'gold'; noda(lain[3], 'merah'); }
        return { c: c, tamu: r.kocok(t) };
      }) };
    },
    nilai: function (P, l) {
      if (!sah(l.t) || !Array.isArray(l.pilih) || l.pilih.length > 200) return { tolak: 'catatan rusak' }; var k = 0, salah = 0;
      for (var i = 0; i < l.pilih.length; i++) { if (k > 4 || !I.bulat(l.pilih[i], 0, 6)) return { tolak: 'catatan rusak' }; if (l.pilih[i] === 0) k++; else salah++; }
      return k === 5 ? { lama: l.t, pen: salah * SALAH } : { tolak: 'tamunya belum ketemu semua' };
    }
  });

  /* ---------- Kunci Dua Jarum ---------- */
  I.jarumPutar = function (a, tahap, i, d) { function m(n) { return ((n % 12) + 12) % 12; } a[i] = m(a[i] + d); if (tahap) { if (i === 1) a[0] = m(a[0] - d); else a[1] = m(a[1] - d); } };
  I.jarumPas = function (a, tahap) { return a[0] === 3 && a[1] === 3 && (!tahap || a[2] === 9); };
  I.daftar('jarum', {
    n: 'Kunci Dua Jarum', j: 'waktu', teks: function (s, w) { return (1000 - s) + ' putaran · ' + I.jam(w); },
    buat: function (r) { return { tahap: [[4, 0], [6, 1], [9, 1]].map(function (q, t) { var a, k; do { a = [3, 3, 9]; for (k = 0; k < q[0]; k++) I.jarumPutar(a, q[1], r.i(0, q[1] ? 2 : 1), r() < 0.5 ? 1 : -1); } while (I.jarumPas(a, q[1])); if (!t) a[2] = 0; return a; }) }; },
    nilai: function (P, l) {
      if (!sah(l.t) || !Array.isArray(l.putar) || l.putar.length > 900) return { tolak: 'catatan rusak' }; var k = 0, a = P.tahap[0].slice();
      for (var i = 0; i < l.putar.length; i++) { var q = l.putar[i]; if (k > 2 || !Array.isArray(q) || !I.bulat(q[0], 0, k ? 2 : 1) || (q[1] !== 1 && q[1] !== -1)) return { tolak: 'catatan rusak' }; I.jarumPutar(a, k ? 1 : 0, q[0], q[1]); if (I.jarumPas(a, k ? 1 : 0)) { k++; if (k < 3) a = P.tahap[k].slice(); } }
      return k === 3 ? { s: 1000 - l.putar.length, lama: l.t } : { tolak: 'jarumnya belum sejajar' };
    }
  });

  /* ---------- Sandi Pelikan ---------- */
  var KALIMAT = ['LAYAR SUDAH TERKEMBANG', 'BAWA GARAM KE UTARA', 'JANGAN PERCAYA PETA TUA', 'KAPAL HITAM LEWAT TENGAH MALAM', 'LAPAU TUTUP LEBIH AWAL', 'IKAN BESAR DI TELUK', 'SIMPAN KUNCI DI BAWAH TONG', 'HUJAN TURUN DI SKITRAW', 'TITIP SALAM UNTUK NENEK', 'BADAI DATANG DARI SELATAN', 'KOPI PAHIT LEBIH JUJUR', 'JEMPUT AKU DI DERMAGA', 'LAMPU MERAH TANDA BAHAYA', 'BURUNG BESI TIDAK TIDUR', 'HARGA PALA NAIK LAGI', 'TIGA PETI TANPA NAMA', 'GUDANG PENUH TIKUS', 'ANGIN BARAT MEMBAWA KABAR', 'KEMUDI PATAH DI KARANG', 'DUA KAPTEN SATU PETA', 'PULANG SEBELUM FAJAR', 'CINCIN JATUH KE SUMUR', 'BENDERA PUTIH DI MENARA', 'MUTIARA PALSU DIJUAL MAHAL', 'KAPTEN TIDUR DI GELADAK', 'JANGKAR TERSANGKUT KARANG', 'SURAT INI HARUS DIBAKAR', 'PELAUT TUA TAHU JALANNYA', 'BADUT ITU MENANG TERUS', 'JANGAN LUPA BAYAR UTANG'];
  I.daftar('sandi', {
    n: 'Sandi Pelikan', j: 'waktu',
    buat: function (r) { return { baris: r.kocok(KALIMAT).slice(0, 3), tahu: 'A' }; },
    nilai: function (P, l) {
      if (!sah(l.t) || !Array.isArray(l.tebak) || l.tebak.length > 600) return { tolak: 'catatan rusak' }; var tahu = {}, salah = 0; P.tahu.split('').forEach(function (c) { tahu[c] = 1; });
      for (var i = 0; i < l.tebak.length; i++) { var q = l.tebak[i]; if (typeof q !== 'string' || !/^[A-Z]{2}$/.test(q)) return { tolak: 'catatan rusak' }; if (q[0] === q[1]) tahu[q[0]] = 1; else salah++; }
      return P.baris.join('').replace(/ /g, '').split('').every(function (c) { return tahu[c]; }) ? { lama: l.t, pen: salah * 3000 } : { tolak: 'masih ada aksara yang gelap' };
    }
  });

  /* ---------- Olah Jejak ---------- */
  I.daftar('jejak', {
    n: 'Olah Jejak', j: 'waktu',
    buat: function (r) {
      var t = [], n = 0; while (t.length < 14 && n++ < 9000) { var x = r.i(60, 940), y = r.i(60, 545); if (t.every(function (q) { return I.hyp(q[0] - x, q[1] - y) > 105; })) t.push([x, y]); }
      return { ruang: r.pilih(['brankas', 'bengkel']), jejak: t.slice(0, 7).map(function (q, i) { return { x: q[0], y: q[1], r: 26, k: i, p: r.i(0, 359) }; }), kecoh: t.slice(7).map(function (q) { return { x: q[0], y: q[1], r: 24, k: r.i(0, 3), p: r.i(0, 359) }; }) };
    },
    nilai: function (P, l) {
      if (!sah(l.t) || !Array.isArray(l.ketuk) || l.ketuk.length > 1500) return { tolak: 'catatan rusak' }; var ada = {}, n = 0;
      for (var i = 0; i < l.ketuk.length; i++) { var q = l.ketuk[i]; if (!Array.isArray(q) || !I.bulat(q[0], 0, 1000) || !I.bulat(q[1], 0, 600)) return { tolak: 'catatan rusak' }; for (var k = 0; k < P.jejak.length; k++) { var c = P.jejak[k]; if (!ada[k] && I.hyp(c.x - q[0], c.y - q[1]) < c.r + 11) { ada[k] = 1; n++; break; } } }
      return n === P.jejak.length ? { lama: l.t } : { tolak: 'jejaknya belum lengkap' };
    }
  });

  /* ---------- Tari Genderang ---------- */
  I.daftar('genderang', {
    n: 'Tari Genderang', j: 'aksi', teks: function (s) { return Math.floor(s / 10) + ',' + (s % 10) + '%'; },
    buat: function (r) {
      var BPM = [96, 116, 138], N = [22, 30, 38], POLA = [[2, 2, 2, 2, 1, 1, 2], [2, 1, 1, 2, 1, 1], [1, 1, 2, 1, 1, 1, 1]];
      return { bpm: BPM, ritme: BPM.map(function (b, k) {
        var a = [], st = 0, akhir = -1, ul = 0, d, g = r.i(0, 6); for (var i = 0; i < N[k]; i++) { do { d = r.i(0, 2); } while (d === akhir && ul >= 1); ul = d === akhir ? ul + 1 : 0; akhir = d; a.push({ t: Math.round(st * 30000 / b), d: d }); st += POLA[k][(i + g) % POLA[k].length]; }
        return a;
      }) };
    },
    nilai: function (P, l) {
      if (!Array.isArray(l.ritme) || l.ritme.length !== 3) return { tolak: 'catatan rusak' }; var p = 0, n = 0, lama = 0, beda = [];
      for (var k = 0; k < 3; k++) {
        var a = l.ritme[k], N = P.ritme[k]; if (!Array.isArray(a) || a.length > N.length * 3) return { tolak: 'catatan rusak' }; var tl = -5000;
        for (var i = 0; i < a.length; i++) { if (!Array.isArray(a[i]) || !I.bulat(a[i][0], tl, 60000) || !I.bulat(a[i][1], 0, 2)) return { tolak: 'catatan rusak' }; tl = a[i][0]; }
        var cocok = function (g) { var pk = {}, d = []; N.forEach(function (q) { var b = -1, bd = 161; a.forEach(function (x, j) { if (pk[j] || x[1] !== q.d) return; var v = Math.abs(x[0] - g - q.t); if (v < bd) { bd = v; b = j; } }); if (b >= 0) { pk[b] = 1; d.push(a[b][0] - g - q.t); } }); return d; };
        var D = cocok(I.jepit(I.tengah(cocok(0)), -100, 100)); D.forEach(function (v) { p += 100 - Math.floor(Math.abs(v) * 100 / 160); }); p -= Math.max(0, a.length - D.length) * 25;
        n += N.length; lama += N[N.length - 1].t + 3500; beda = beda.concat(D);
      }
      return { s: Math.max(0, Math.floor(p * 10 / n)), w: Math.round(I.sebar(beda) * 10), lama: lama, robot: beda.length > 45 && I.sebar(beda) < 4 };
    }
  });
})(typeof module === 'object' && module.exports ? require('./dasar') : PmInti);
