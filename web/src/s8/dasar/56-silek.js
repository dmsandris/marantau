/* =====================================================================
 * Silek Geladak - duel tangan kosong. Lawan memberi tanda dengan badannya, kau membalas dengan langkah yang benar:
 *   tangan naik -> Elak · kaki geser -> Lompat · badan merapat -> Dorong · dadanya terbuka -> Masuk.
 *   Gertakan: tandanya berubah di tengah jalan. mode berdua (Quest 50): kau membelakangi dirimu sendiri, ia menangani sisi lain. mode tony (Quest 55): lima ronde, pasti kalah,
 *   dan yang dinilai apa yang kau ubah: Tony menghafal balasan yang kau ulang.
 * ===================================================================== */
(function () {
  'use strict';
  var G = S8.G, J = G.jepit, lerp = G.lerp, TAU = G.TAU;
  var JURUS = ['tangan', 'kaki', 'rapat', 'buka'], BALAS = { tangan: 'elak', kaki: 'lompat', rapat: 'dorong', buka: 'masuk' }, TB = [['elak', 'Elak', 'tangan naik'], ['lompat', 'Lompat', 'kaki geser'], ['dorong', 'Dorong', 'badan rapat'], ['masuk', 'Masuk', 'dada terbuka']];

  // sendi: [lutut kiri, telapak kiri, lutut kanan, telapak kanan, siku kiri, tangan kiri, siku kanan, tangan kanan, condong, turun]
  var POSE = {
    siap: [-5, 1, 7, 0, 3, -6, 9, -4, 0.06, 2], tangan: [-7, 0, 8, 0, -4, -14, 6, -19, -0.14, 3], kaki: [-8, 0, 6, 0, -7, 0, 5, 3, -0.32, 8], rapat: [-9, 0, 9, 0, 7, 0, 11, 2, 0.42, 6], buka: [-4, 1, 5, 0, -11, -3, 12, -8, -0.1, 0],
    pukul: [-10, 0, 9, 0, -5, 3, 15, -3, 0.34, 4], sapu: [-9, 0, 17, 0, -8, -4, 2, 2, -0.42, 11], tabrak: [-12, 0, 8, 0, 9, -1, 13, 0, 0.62, 6], elak: [-7, 0, 8, 0, -7, -2, 2, -3, -0.5, 8], lompat: [-6, -7, 7, -8, -9, -9, 10, -9, 0.05, -12], dorong: [-11, 0, 8, 0, 11, -5, 16, -5, 0.3, 4], masuk: [-11, 0, 10, 0, -3, 2, 16, -1, 0.4, 7], jatuh: [6, 2, 13, 1, -8, 4, -11, 8, -1.25, 17], kena: [-4, 1, 9, 0, -8, -6, -4, 4, -0.42, 3], tangkis: [-7, 0, 8, 0, 6, -9, 9, -9, -0.06, 5]
  };
  function campur(a, b, k) { return a.map(function (v, i) { return lerp(v, b[i], k); }); }
  function orang(c, x, y, h, d, p, w, t) {
    // h = tinggi badan; semua ukuran dalam persen tinggi (34 satuan)
    var s = h / 46; c.save(); c.translate(x, y); c.scale(d * s, s); var pin = -21 + p[9], bahu = -19, na = p[8]; c.lineCap = c.lineJoin = 'round';
    c.fillStyle = 'rgba(0,10,20,.3)'; c.beginPath(); c.ellipse(1, 1.5, 15, 2.6, 0, 0, TAU); c.fill();
    function garis(P, lb, wr) { c.strokeStyle = wr; c.lineWidth = lb; c.beginPath(); c.moveTo(P[0], P[1]); c.quadraticCurveTo(P[2], P[3], P[4], P[5]); c.stroke(); }
    function kaki(lx, tx, ty, wr) { garis([0, pin, lx * 1.1 + 2, pin * 0.5, tx * 1.2, ty - 1.5], 5.4, wr); c.fillStyle = w.kulit; c.beginPath(); c.ellipse(tx * 1.2 + 1.6, ty - 0.6, 3.2, 1.6, 0, 0, TAU); c.fill(); }
    kaki(p[0], p[0] * 1.15, p[1], gelap(w.celana, 0.72)); var bx = Math.sin(na) * -bahu, by = pin + Math.cos(na) * bahu;
    function lengan(ex, hx, hy, wr, k) { garis([bx, by + 2, bx + ex, by + 7 + k, bx + hx * 1.15, by + 4 + hy], 4, wr); c.fillStyle = w.kulit; c.beginPath(); c.arc(bx + hx * 1.15, by + 4 + hy, 2.3, 0, TAU); c.fill(); } lengan(p[4], p[4] * 1.3, p[5] + 1, gelap(w.baju, 0.72), 0);
    c.strokeStyle = w.baju; c.lineWidth = 10; c.beginPath(); c.moveTo(0, pin - 2); c.lineTo(bx * 0.96, by + 3.5); c.stroke(); c.strokeStyle = gelap(w.baju, 1.25); c.lineWidth = 2; c.beginPath(); c.moveTo(3, pin - 3); c.lineTo(bx + 2.6, by + 3); c.stroke(); c.strokeStyle = w.ikat; c.lineWidth = 3; c.beginPath(); c.moveTo(-4.6, pin - 1.5); c.lineTo(4.8, pin - 1); c.stroke(); c.lineWidth = 1.7; c.beginPath(); c.moveTo(-4.6, pin - 1); c.quadraticCurveTo(-9, pin + 3 + Math.sin(t * 6), -8, pin + 7); c.stroke();
    kaki(p[2], p[2] * 1.15, p[3], w.celana); var kx = bx + Math.sin(na) * 7.5, ky = by - Math.cos(na) * 7.5; c.fillStyle = w.kulit; c.beginPath(); c.arc(kx, ky, 4.9, 0, TAU); c.fill(); c.fillStyle = w.rambut; c.beginPath(); c.arc(kx - 0.5, ky - 0.8, 5.1, Math.PI * 0.94, Math.PI * 1.98); c.quadraticCurveTo(kx - 1, ky - 1, kx - 5, ky + 1.4); c.fill();
    if (w.topi) { c.fillStyle = w.topi; c.beginPath(); c.ellipse(kx, ky - 3, 9, 2, na * 0.5, 0, TAU); c.fill(); c.beginPath(); c.arc(kx, ky - 3.4, 4.8, Math.PI, TAU); c.fill(); } else if (w.pita) { c.strokeStyle = w.pita; c.lineWidth = 1.8; c.beginPath(); c.moveTo(kx - 4.7, ky - 2); c.lineTo(kx + 4.6, ky - 2.6); c.stroke(); } c.fillStyle = '#1a100a'; c.beginPath(); c.arc(kx + 2.6, ky - 0.2, 0.7, 0, TAU); c.fill(); lengan(p[6], p[6] * 1.3, p[7] + 1, w.baju, 1.5); c.restore();
  }
  function gelap(h, k) { var n = parseInt(h.slice(1), 16); function q(v) { return Math.max(0, Math.min(255, Math.round(v * k))); } return 'rgb(' + q(n >> 16) + ',' + q(n >> 8 & 255) + ',' + q(n & 255) + ')'; }
  var ORANG = { aku: { baju: '#6a2a1c', celana: '#2b2f3a', ikat: '#e0a93a', kulit: '#b98a62', rambut: '#1a1210', pita: '#e0a93a' }, muda: { baju: '#d8cdb0', celana: '#4a5a6a', ikat: '#7a9ab0', kulit: '#c39a72', rambut: '#1a1210' }, penambat: { baju: '#8d999f', celana: '#3f484e', ikat: '#dfe6e8', kulit: '#b5937a', rambut: '#22262a', topi: '#2f373c' }, tony: { baju: '#3c464c', celana: '#20272b', ikat: '#6c787e', kulit: '#a5866c', rambut: '#8a9296', topi: '#1a2024' }, bayang: { baju: '#16222c', celana: '#0c141a', ikat: '#22303a', kulit: '#101a22', rambut: '#060a0e' } };

  G.daftar('silek', {
    judul: 'Silek Geladak', cara: 'Lihat badannya, bukan matanya.<br><b>Tangan naik</b>: Elak. <b>Kaki geser</b>: Lompat. <b>Badan rapat</b>: Dorong. <b>Dada terbuka</b>: Masuk. Kadang ia menggertak dulu.',
    baru: function (o, r) {
      var g = o.gagal || 0, m = o.mode || 'duel', S = { o: o, r: r, m: m, t: 0, aku: o.nyawa || 5, dia: o.lawan || 7, aku0: o.nyawa || 5, dia0: o.lawan || 7, fase: 'jeda', f: 0, lama: 1.1, j: null, ps: POSE.siap, pl: POSE.siap, pa: POSE.siap, tps: 'siap', tpl: 'siap', x: 0, ev: [], ke: 0, comb: 0, longgar: 1 + Math.min(3, g) * 0.14, pakai: {}, ronde: 1, ubah: 0, hist: [], sisi: 1 };
      if (m === 'tony') { S.aku = S.aku0 = 3; S.dia = S.dia0 = 99; S.hafal = {}; S.nilai = []; } return S;
    },
    pasang: function (S, R, I) { R.tombol(TB, function (k, b) { if (b) I.tkn = k; }); R.el.querySelector('.s8-tbl').style.display = 'grid'; R.el.querySelector('.s8-tbl').style.gridTemplateColumns = '1fr 1fr'; [].forEach.call(R.el.querySelectorAll('.s8-tbl button'), function (b) { b.style.maxWidth = 'none'; b.style.minHeight = '56px'; }); S.R = R; },
    langkah: function (S, dt, I) {
      S.t += dt; S.f += dt; var k = I.tkn || (I.k_kiri ? 'elak' : I.k_atas ? 'lompat' : I.k_kanan ? 'dorong' : I.k_bawah ? 'masuk' : null); I.tkn = null; S.x *= 1 - dt * 4; var M = this;
      if (S.fase === 'jeda') { if (S.f > S.lama) { S.ke++; var maju = S.m === 'tony' ? 0.5 + S.ronde * 0.08 : 1 - S.dia / S.dia0, i = Math.floor(S.r() * 4); if (JURUS[i] === S.j0) i = (i + 1 + Math.floor(S.r() * 2)) % 4; S.j = JURUS[i]; S.j0 = S.j; S.palsu = S.ke > 3 && S.r() < 0.18 + maju * 0.2 ? JURUS[(i + 2) % 4] : null; S.lama = lerp(1.15, 0.66, J(maju, 0, 1)) * S.longgar * (S.m === 'tony' ? 0.95 : 1); S.fase = S.palsu ? 'palsu' : 'tanda'; S.f = 0; S.tpl = S.palsu || S.j; if (S.m === 'berdua') S.sisi = S.ke % 3 === 0 ? -S.sisi : S.sisi; } if (k) { S.tps = { elak: 'elak', lompat: 'lompat', dorong: 'dorong', masuk: 'masuk' }[k]; S.pulih = 0.3; } }
      else if (S.fase === 'palsu') { if (k) this.nilai(S, k, true); else if (S.f > 0.42 * S.longgar) { S.fase = 'tanda'; S.f = 0; S.tpl = S.j; S.ev.push({ b: 'klik' }); } }
      else if (S.fase === 'tanda') { if (k) this.nilai(S, k); else if (S.f > S.lama) this.nilai(S, null); }
      else if (S.fase === 'hasil' && S.f > S.lama) { S.fase = 'jeda'; S.f = 0; S.lama = 0.35 + S.r() * 0.5; S.tps = S.tpl = 'siap'; if (S.m === 'tony' && S.aku <= 0) M.rondeUsai(S); }
      if (S.pulih) { S.pulih -= dt; if (S.pulih <= 0 && S.fase !== 'hasil') { S.tps = 'siap'; S.pulih = 0; } }
      var v = Math.min(1, dt * 15); S.ps = campur(S.ps, POSE[S.tps], v); S.pl = campur(S.pl, POSE[S.tpl], v); S.pa = campur(S.pa, POSE[S.tpa || 'siap'], v);
    },
    nilai: function (S, k, dini) {
      var benar = k && BALAS[S.j] === k && !dini, L = S.o.kata || {}; S.fase = 'hasil'; S.f = 0; S.lama = 0.62; S.tps = k || 'kena'; S.pakai[k] = (S.pakai[k] || 0) + 1;
      if (benar && S.m === 'tony') { S.hist.push(k); var u = S.hist.slice(-5).filter(function (x) { return x === k; }).length, cepat = S.fs; S.hafal[k] = (S.hafal[k] || 0) + 1; if (S.hafal[k] > 2) { benar = false; S.ev.push({ p: '"Yang itu sudah kuhafal."', ms: 1300 }); S.hafal[k] = 1; } }
      if (benar) { S.comb++; S.dia--; S.tpl = S.j === 'kaki' || S.j === 'rapat' ? 'jatuh' : 'kena'; S.x = S.m === 'tony' ? 0 : 3; S.ev.push({ b: S.comb % 3 ? 'baik' : 'hebat', g: 22, goyang: 2.5, p: S.m === 'tony' ? null : S.comb >= 3 && S.comb % 3 === 0 ? S.comb + ' langkah berturut-turut' : (L.kena || [])[S.dia] || null, ms: 1300 }); S.tpa = S.m === 'berdua' ? ['pukul', 'dorong', 'masuk'][S.ke % 3] : null; }
      else { S.comb = 0; S.aku--; S.tpl = { tangan: 'pukul', kaki: 'sapu', rapat: 'tabrak', buka: 'tangkis' }[S.j]; S.tps = S.j === 'buka' && !k ? 'siap' : S.j === 'kaki' ? 'jatuh' : 'kena'; S.x = -3; if (S.j === 'buka' && !k) { S.aku++; S.ev.push({ b: 'klik', p: 'Kesempatannya lewat.', ms: 900 }); } else S.ev.push({ b: 'buruk', g: 55, goyang: 5, p: dini ? 'Tergertak!' : { tangan: 'Seharusnya Elak', kaki: 'Seharusnya Lompat', rapat: 'Seharusnya Dorong', buka: 'Ia menangkis' }[S.j], ms: 1000 }); S.tpa = null; }
      if (S.m !== 'tony') { if (S.dia <= 0) { S.usai = 'menang'; S.tpl = 'jatuh'; } else if (S.aku <= 0) { S.usai = 'kalah'; S.tps = 'jatuh'; S.pesanUsai = L.kalah || 'Kau terjatuh.'; } }
    },
    // ronde Tony: yang dicatat berapa banyak cara yang dipakai
    rondeUsai: function (S) {
      var macam = {}, n = 0; S.hist.forEach(function (x) { if (!macam[x]) { macam[x] = 1; n++; } }); S.nilai.push(n); S.hist = []; S.hafal = {}; S.ubah += n >= 3 ? 1 : 0; var U = S.o.ronde || [];
      if (S.ronde >= 5) { S.usai = 'menang'; S.pesanUsai = U[4] || 'Lima ronde.'; S.hasil = { catat: { tony: S.ubah } }; return; } S.ev.push({ tanya: { judul: 'Ronde ' + S.ronde + ' selesai', isi: '<p>' + (U[S.ronde - 1] || '') + '</p>', pilihan: [['lagi', 'Bangun lagi', 1]] } }); S.ronde++; S.aku = S.aku0; S.longgar += 0.05;
    },
    hud: function (S) { return S.m === 'tony' ? [['Kau', S.aku / S.aku0], ['Ronde', S.ronde + ' dari 5']] : [['Kau', S.aku / S.aku0], [S.o.namaLawan || 'Lawan', S.dia / S.dia0, '#d8603a']]; },
    bot: function (S) { return { ketuk: [], geser: [], tkn: S.fase === 'tanda' && S.f > 0.3 ? BALAS[S.j] : null, x: 50, y: 50 }; },
    gambar: function (S, c, L) {
      var o = S.o, t = L.t, T = L.T, ly = T * 0.66, m = S.m, d = 1, i; latar(c, L, o.latar || 'geladak', t, S); c.save(); G.masuk(c, L); var xa = m === 'berdua' ? 50 - S.sisi * 2 : 33 + S.x, sw = Math.sin(t * 2.4) * 0.6;
      if (m === 'berdua') { d = S.sisi; orang(c, 50 - d * 10, ly, 50, -d, S.pa, ORANG.muda, t); orang(c, 50 - d * 33, ly, 50, d, S.tpa && S.fase === 'hasil' ? campur(POSE.siap, POSE.kena, 0.9) : POSE.siap.map(function (v, n) { return v + (n < 8 ? Math.sin(t * 3 + n) * 0.5 : 0); }), ORANG.penambat, t); orang(c, 50 + d * 6, ly, 52, d, S.ps, ORANG.aku, t); orang(c, 50 + d * 32 - (S.fase === 'hasil' ? 0 : d * sw), ly, 50, -d, S.pl, ORANG.penambat, t); }
      else { var lw = ORANG[o.rupa || 'muda']; orang(c, xa + sw, ly, 62, 1, S.ps, o.gelap ? Object.assign({}, ORANG.bayang, { baju: '#3a1c16' }) : ORANG.aku, t); orang(c, 68 + S.x - sw, ly, 62, -1, S.pl, lw, t); }
      // tanda di badan lawan: kilau kecil di bagian yang bergerak
      if (S.fase === 'tanda' || S.fase === 'palsu') { var j = S.tpl, lx = m === 'berdua' ? 50 + d * 32 : 68, k = S.fase === 'palsu' ? 1 : 1 - S.f / S.lama, yy = { tangan: -66, kaki: -6, rapat: -36, buka: -42 }[j] * 62 / 62, dx = -(m === 'berdua' ? d : 1) * { tangan: 8, kaki: 8, rapat: 14, buka: 1 }[j]; c.save(); c.globalCompositeOperation = 'lighter'; G.cahaya(c, lx + dx, ly + yy, 9, j === 'buka' ? '150,255,180' : '255,200,120', 0.7); c.restore(); c.strokeStyle = j === 'buka' ? 'rgba(170,255,190,.95)' : 'rgba(255,224,150,.95)'; c.lineWidth = 1.2; c.beginPath(); c.arc(lx + dx, ly + yy, 7.5, -Math.PI / 2, -Math.PI / 2 + TAU * J(k, 0, 1)); c.stroke(); } c.restore();
    }
  });
  function latar(c, L, j, t, S) {
    var T = L.T, i; if (j === 'jam') { var g = c.createLinearGradient(0, 0, 0, L.H); g.addColorStop(0, '#2c2216'); g.addColorStop(1, '#120c08'); c.fillStyle = g; c.fillRect(0, 0, L.W, L.H); c.save(); G.masuk(c, L); [[50, 40, 34, 20, 1], [8, 78, 20, 14, -1.5], [96, 84, 24, 16, -1.2], [14, 18, 14, 11, 1.8], [90, 24, 16, 12, -1.6]].forEach(function (r, n) { gigi(c, r[0], r[1], r[2], r[3], t * 0.16 * r[4], n ? '#5a4326' : '#7a5a30'); }); c.save(); c.globalCompositeOperation = 'lighter'; G.cahaya(c, 50, 40, 60, '255,200,120', 0.25); c.restore(); lantai(c, L, '#4a3420', '#2a1c10'); c.restore(); return; }
    var jam = j === 'kabut' ? 0.95 : j === 'gelap' ? 0.97 : 0.8; G.laut(c, L, { hy: T * 0.42, jam: jam, ombak: 0.3, angin: 0.2, awan: j === 'kabut' ? 0.2 : 0.5, benih: 8290 }); if (j === 'kabut') { c.fillStyle = 'rgba(150,164,168,.5)'; c.fillRect(0, 0, L.W, L.H); } c.save(); G.masuk(c, L); var ay = Math.sin(t * 0.9) * 0.8; c.translate(0, ay); c.strokeStyle = '#3a2414'; c.lineWidth = 5; c.beginPath(); c.moveTo(50, T * 0.6); c.lineTo(50, -5); c.stroke(); c.strokeStyle = 'rgba(30,18,10,.8)'; c.lineWidth = 0.7; for (i = -3; i < 4; i++) if (i) { c.beginPath(); c.moveTo(50 + i * 22, T * 0.58); c.lineTo(50 + i * 2, 6); c.stroke(); } c.fillStyle = j === 'kabut' ? '#8a969a' : '#b8a98a'; c.globalAlpha = 0.9; c.beginPath(); c.moveTo(14, 12); c.lineTo(86, 12); c.quadraticCurveTo(92, 26, 84, 38); c.quadraticCurveTo(50, 45, 16, 38); c.quadraticCurveTo(8, 26, 14, 12); c.fill(); c.globalAlpha = 1; c.fillStyle = '#3a2414'; c.fillRect(10, 10, 80, 2.4); for (i = -6; i < 7; i++) { c.fillStyle = '#5a3a20'; c.fillRect(50 + i * 13 - 1, T * 0.52, 2, 13); } c.fillStyle = '#7a5230'; c.fillRect(L.kiri, T * 0.515, L.kanan - L.kiri, 2.6); lantai(c, L, '#6a4628', '#3a2414'); c.save(); c.globalCompositeOperation = 'lighter'; G.cahaya(c, 50, T * 0.5, 46, '255,190,100', j === 'gelap' ? 0.16 : 0.3); c.restore(); c.restore(); if (S.o.gelap) { c.fillStyle = 'rgba(4,8,18,' + (0.36 * (S.aku > 0 ? 1 : 0.5)).toFixed(2) + ')'; c.fillRect(0, 0, L.W, L.H); }
  }
  function lantai(c, L, a, b) { var T = L.T, y = T * 0.6, g = c.createLinearGradient(0, y, 0, T), i; g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(L.kiri, y, L.kanan - L.kiri, T - y); c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 0.5; for (i = -14; i < 15; i++) { c.beginPath(); c.moveTo(50 + i * 7, y); c.lineTo(50 + i * 17, T); c.stroke(); } c.fillStyle = 'rgba(255,220,160,.14)'; c.fillRect(L.kiri, y, L.kanan - L.kiri, 0.7); }
  function gigi(c, x, y, r, n, a, w) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = w; c.beginPath(); for (var i = 0; i < n * 2; i++) { var q = i / (n * 2) * TAU, k = i % 2 ? r : r * 0.88, e = Math.PI / n / 2 * 0.7; c.lineTo(Math.cos(q - e) * k, Math.sin(q - e) * k); c.lineTo(Math.cos(q + e) * k, Math.sin(q + e) * k); } c.closePath(); c.moveTo(r * 0.68, 0); c.arc(0, 0, r * 0.68, 0, TAU, true); c.fill('evenodd'); c.strokeStyle = w; c.lineWidth = r * 0.1; for (i = 0; i < 4; i++) { c.rotate(Math.PI / 4); c.beginPath(); c.moveTo(-r * 0.72, 0); c.lineTo(r * 0.72, 0); c.stroke(); } c.fillStyle = '#c99a4a'; c.beginPath(); c.arc(0, 0, r * 0.15, 0, TAU); c.fill(); c.restore(); }
  S8.Silek = { orang: orang, POSE: POSE, ORANG: ORANG, campur: campur, latar: latar, gigi: gigi, TB: TB };
})();
