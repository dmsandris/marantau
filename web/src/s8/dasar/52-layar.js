/* =====================================================================
 * S8Layar - satu lautan dilihat dari belakang kemudi, aturannya berganti tiap quest (o.mode):
 *   angin   : ikuti pita angin; layar mengembang selama kapalmu di dalamnya. kejar: sama, ada lawan yang harus disusul. pilihan: di tengah jalan ada yang harus diputuskan.
 *   angkat  : tarik layar, lalu lihat ia jatuh · kayuh: dua dayung, satu irama · senyap: jangan beriak · gandeng: jaga tegang talinya · jaga: berlayar di samping seseorang
 * ===================================================================== */
(function () {
  'use strict';
  var G = S8.G, J = G.jepit, lerp = G.lerp, TAU = G.TAU, HY = 46;
  // z = 0 di kapalmu, 1 di cakrawala. x = -1..1 selebar jalur
  function tempat(x, z, T) { var p = 1 / (1 + z * 7), d = T - 30; return { x: 50 + x * 44 * p * (1 + 0.12 * (1 - p)), y: HY + (d - HY) * (p - 0.125) / 0.875, p: p }; }

  /* ---------- perahu kecil dari belakang ---------- */
  function perahu(c, x, y, s, o) {
    c.save(); c.translate(x, y + Math.sin(o.t * 2.1) * 0.5); c.rotate((o.miring || 0) * 0.16 + Math.sin(o.t * 1.3) * 0.015); c.scale(s, s); var is = o.isi == null ? 0.5 : o.isi, m = o.miring || 0;
    c.save(); c.lineCap = 'round'; for (var b = 0; b < 2; b++) for (var n = 0; n < 4; n++) { var sg = b ? 1 : -1, q = ((o.t * 0.9 + n / 4) % 1), lj = o.laju || 0; c.strokeStyle = 'rgba(240,250,255,' + ((1 - q) * (0.1 + 0.5 * lj)).toFixed(2) + ')'; c.lineWidth = 2.2 * (1 - q * 0.5); c.beginPath(); c.moveTo(sg * (6 + q * 9), 3 + q * 16); c.quadraticCurveTo(sg * (9 + q * 12), 5 + q * 17, sg * (12 + q * 17), 5 + q * 21); c.stroke(); } c.restore();
    // layar: mengembang ke depan (menjauh), jadi dari belakang terlihat cekung
    c.strokeStyle = '#4a2e18'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -44); c.stroke(); if (o.gulung) { c.fillStyle = o.layar || '#f5ecd6'; c.strokeStyle = '#5a3a20'; c.lineWidth = 0.5; c.beginPath(); c.moveTo(-11, -38.5); c.quadraticCurveTo(0, -35, 11, -38.5); c.lineTo(11, -41.5); c.lineTo(-11, -41.5); c.closePath(); c.fill(); c.stroke(); c.lineWidth = 1.3; c.beginPath(); c.moveTo(-13, -41.5); c.lineTo(13, -41.5); c.stroke(); } else {
    var lb = lerp(6, 17, is), kd = lerp(4, -1.5, is), w = o.layar || '#f5ecd6'; c.save(); c.translate(0, 0); c.transform(1, 0, m * 0.25, 1, m * 8, 0);
    var g = c.createLinearGradient(-lb, 0, lb, 0); g.addColorStop(0, gelap(w, 0.72)); g.addColorStop(0.45, w); g.addColorStop(1, gelap(w, 0.8)); c.fillStyle = g; c.beginPath(); c.moveTo(-lb * 0.82, -41); c.quadraticCurveTo(0, -41 + kd * 0.5, lb * 0.82, -41); c.quadraticCurveTo(lb * 1.25, -24, lb, -9); c.quadraticCurveTo(0, -9 + kd * 2.4, -lb, -9); c.quadraticCurveTo(-lb * 1.25, -24, -lb * 0.82, -41); c.fill();
    c.strokeStyle = gelap(w, 0.6); c.lineWidth = 0.5; c.beginPath(); for (var i = 1; i < 4; i++) { var q = -41 + i * 8; c.moveTo(-lb * (0.9 + 0.08 * i), q); c.quadraticCurveTo(0, q + kd, lb * (0.9 + 0.08 * i), q); } c.stroke(); c.strokeStyle = '#5a3a20'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-lb * 0.9, -41); c.lineTo(lb * 0.9, -41); c.stroke(); c.restore(); }
    var h = o.lambung || '#7a4c2a'; c.fillStyle = gelap(h, 0.55); c.beginPath(); c.moveTo(-9, -4); c.quadraticCurveTo(-8, 5, 0, 6.5); c.quadraticCurveTo(8, 5, 9, -4); c.closePath(); c.fill(); c.fillStyle = h; c.beginPath(); c.moveTo(-9, -4); c.quadraticCurveTo(-8, 2.5, 0, 3.5); c.quadraticCurveTo(8, 2.5, 9, -4); c.closePath(); c.fill(); c.fillStyle = gelap(h, 1.35); c.fillRect(-9.4, -5, 18.8, 1.5);
    if (o.cadik) { c.strokeStyle = '#8a6a40'; c.lineWidth = 1; c.beginPath(); c.moveTo(-18, 2); c.quadraticCurveTo(0, -7, 18, 2); c.stroke(); c.fillStyle = '#b08a54'; c.fillRect(-20, 1.5, 4, 2.2); c.fillRect(16, 1.5, 4, 2.2); }
    // kemudi dan orangnya
    (o.orang || [0]).forEach(function (q, n) { c.fillStyle = '#1a1614'; c.beginPath(); c.arc(q + m * 2, -11.5, 2, 0, TAU); c.fill(); c.fillStyle = n ? '#5a7a8a' : '#6a2a1c'; c.beginPath(); c.moveTo(q - 2.8 + m * 2, -4.5); c.quadraticCurveTo(q + m * 2, -11.5, q + 2.8 + m * 2, -4.5); c.fill(); }); c.restore();
  }
  function gelap(h, k) { var n = parseInt(h.slice(1), 16); function q(v) { return Math.max(0, Math.min(255, Math.round(v * k))); } return 'rgb(' + q(n >> 16) + ',' + q(n >> 8 & 255) + ',' + q(n & 255) + ')'; }

  /* ================= pita angin ================= */
  // letak pita di jarak s (makin jauh makin berkelok)
  function pita(S, s) { var k = Math.min(1, s / 30 + 0.35) * S.liuk; return J(k * (0.52 * Math.sin(s * 0.105 + S.f1) + 0.3 * Math.sin(s * 0.23 + S.f2) + 0.14 * Math.sin(s * 0.41 + S.f3)), -0.86, 0.86); }
  var ANGIN = {
    judul: 'Tangkap Angin', cara: 'Geser jarimu ke kiri dan kanan. Jaga perahu tetap di dalam <b>pita angin</b> supaya layarnya penuh. Hindari kapal yang diam.',
    baru: function (o, r, T) {
      var g = o.gagal || 0, k = o.sulit == null ? 1 : o.sulit, S = { o: o, r: r, x: 0, vx: 0, isi: 0.55, angin: 1, s: 0, v: 0, jarak: o.jarak || 300, f1: r() * 6, f2: r() * 6, f3: r() * 6, liuk: (0.72 + 0.2 * k) * (g > 1 ? 0.85 : 1), lebar: (0.24 - 0.035 * k) * (1 + Math.min(3, g) * 0.14), rintang: [], emas: [], tabrak: 0, kejut: 0, beruntun: 0, ev: [], t: 0, ms: 0 }, i, s;
      for (s = 45, i = 0; s < S.jarak - 20; s += 30 - 6 * k + r() * 14, i++) { var p = pita(S, s), sisi = r() < 0.5 ? -1 : 1, x = r() < 0.55 ? p + sisi * (S.lebar * 0.75) : p + sisi * (S.lebar + 0.3); S.rintang.push({ s: s, x: J(x, -1, 1), j: i % 3, d: r() < 0.5 ? 1 : -1 }); }
      for (s = 28; s < S.jarak - 10; s += 26 + r() * 16) S.emas.push({ s: s, x: pita(S, s) + (r() - 0.5) * S.lebar * 1.1 });
      if (o.lawan) S.lw = { s: o.lawan === 'kejar' ? 30 : 6, x: 0, isi: 0.8 }; S.awalLw = S.lw ? S.lw.s : 0; return S;
    },
    langkah: function (S, dt, I) {
      S.t += dt; if (S.mulaiT == null) S.mulaiT = 0; S.mulaiT += dt;
      var arah = (I.kanan ? 1 : 0) - (I.kiri ? 1 : 0), tx = arah ? J(S.x + arah * 0.9, -1, 1) : I.tekan || I.ikut ? J((I.x - 50) / 40, -1, 1) : S.tuju == null ? S.x : S.tuju; if (I.tekan || I.ikut) S.tuju = tx; if (arah) S.tuju = S.x;
      S.vx += (J((tx - S.x) * 7, -2.1, 2.1) - S.vx) * Math.min(1, dt * 9); S.x = J(S.x + S.vx * dt, -1, 1);
      var p = pita(S, S.s), d = Math.abs(S.x - p), dalam = d < S.lebar, mulus = dalam ? 1 - d / S.lebar * 0.5 : 0; if (S.kejut > 0) S.kejut -= dt;
      S.isi = J(S.isi + (dalam ? 0.75 * mulus : -0.62) * dt, 0, 1); S.angin = J(S.angin + (dalam ? 0.05 : -(0.16 - Math.min(3, S.o.gagal || 0) * 0.02)) * dt * (S.mulaiT < 2.5 ? 0 : 1), 0, 1);
      if (dalam !== S.dl) { S.dl = dalam; if (dalam) S.ev.push({ b: 'angin' }); }
      S.v += ((S.kejut > 0 ? 2 : 4.5 + 8.5 * S.isi) - S.v) * Math.min(1, dt * 2.5); S.s += S.v * dt;
      S.rintang.forEach(function (q) { if (!q.ok && q.s - S.s < 0.9 && q.s - S.s > -1.2) { if (Math.abs(q.x - S.x) < 0.17) { q.ok = 1; S.tabrak++; S.kejut = 0.9; S.angin = J(S.angin - 0.17, 0, 1); S.isi *= 0.35; S.beruntun = 0; S.ev.push({ b: 'kena', g: 60, goyang: 7, p: S.o.tabrak || 'Awas, kapal diam!', ms: 900 }); } else if (q.s < S.s) q.ok = 1; } });
      S.emas.forEach(function (q) { if (!q.ok && Math.abs(q.s - S.s) < 1.3) { if (Math.abs(q.x - S.x) < 0.15) { q.ok = 1; S.angin = J(S.angin + 0.08, 0, 1); S.isi = J(S.isi + 0.2, 0, 1); S.beruntun++; S.ev.push({ b: S.beruntun % 4 ? 'baik' : 'hebat', g: 12, p: S.beruntun > 3 && !(S.beruntun % 4) ? S.beruntun + ' embusan berturut-turut!' : null, ms: 900 }); } } else if (!q.ok && q.s < S.s - 1.3) { q.ok = 1; S.beruntun = 0; } });
      if (S.lw) { var L = S.lw, px = pita(S, L.s); L.x += (px + 0.2 * Math.sin(S.t * 0.7) - L.x) * Math.min(1, dt * 2.5); if (S.o.lawan === 'depan') L.s = S.s + (S.o.tema === 'karang' ? 9 + 2 * Math.sin(S.t * 0.6) : 21 + 7 * Math.sin(S.t * 0.35)); else L.s += (S.o.lawan === 'kejar' ? 10.4 + 1.3 * Math.sin(S.t * 0.4) : 9.6 + 1.2 * Math.sin(S.t * 0.5)) * dt; var j = L.s - S.s;
        if (S.o.lawan === 'kejar') { if (j < 9 && !S.dekat) { S.dekat = 1; S.ev.push({ p: S.o.dekat || 'Sedikit lagi!' }); } if (j < 1.6) { S.usai = 'menang'; S.ev.push({ b: 'hebat', g: [30, 40, 60], goyang: 6 }); } else if (S.s > S.jarak - 2) { if (j > 2) { S.usai = 'kalah'; S.pesanUsai = S.o.lolos || 'Ia lolos di tikungan terakhir.'; } } } }
      var ke = S.o.kejadian; if (ke && !S.ditanya && S.s > S.jarak * ke.di) { S.ditanya = 1; S.ev.push({ tanya: ke }); }
      if (!S.usai) { if (S.angin <= 0) { S.usai = 'kalah'; S.pesanUsai = S.o.habis || 'Anginnya lepas.'; } else if (S.s >= S.jarak && S.o.lawan !== 'kejar') S.usai = 'menang'; }
      S.hasil = { pilih: S.pil || undefined };
    },
    jawab: function (S, k) { S.pil = k; var q = S.o.kejadian; if (q.sesudah) S.ev.push({ p: q.sesudah[k] || '', ms: 2600 }); if (q.selesai && q.selesai[k]) S.usai = 'menang'; },
    hud: function (S) { var h = [[S.o.tema === 'karang' ? 'Lunas' : 'Angin', S.angin, S.angin < 0.3 ? '#d8603a' : null], [S.o.lawan === 'kejar' ? 'Jarak' : 'Jalan', S.o.lawan === 'kejar' ? J(1 - (S.lw.s - S.s) / (S.awalLw + 6), 0, 1) : S.s / S.jarak, '#8fc7d8']]; return h; },
    gambar: function (S, c, L) {
      G.laut(c, L, { hy: HY, jam: S.o.jam == null ? 0.3 : S.o.jam, ombak: 0.28, angin: 0.2, mood: S.o.mood, arus: 0 }); c.save(); G.masuk(c, L); var T = L.T, i, z, t = L.t;
      // pita angin: lajur bercahaya yang mengalir menuju layar
      var N = 46, P = []; for (i = 0; i <= N; i++) { z = Math.pow(i / N, 1.7); var s = S.s + z * 46; P.push([tempat(pita(S, s) - S.lebar, z, T), tempat(pita(S, s) + S.lebar, z, T), s, z]); }
      c.save(); c.globalCompositeOperation = 'lighter';
      for (i = 0; i < N; i++) { var a = P[i], b = P[i + 1], al = (S.dl ? 0.3 : 0.2) * (1 - a[3] * 0.7); c.fillStyle = 'rgba(' + (S.o.tema === 'karang' ? '214,255,236,' : '190,236,255,') + al.toFixed(3) + ')'; c.beginPath(); c.moveTo(a[0].x, a[0].y); c.lineTo(a[1].x, a[1].y); c.lineTo(b[1].x, b[1].y - 0.05); c.lineTo(b[0].x, b[0].y - 0.05); c.fill(); }
      for (i = 0; i < 26; i++) { var ph = (i * 0.618 + t * 0.34 + S.s * 0.012) % 1; z = Math.pow(1 - ph, 1.7); var ss = S.s + z * 46, of = ((i * 0.37) % 1 - 0.5) * 1.7 * S.lebar, q0 = tempat(pita(S, ss) + of, z, T), q1 = tempat(pita(S, ss + 1.6 + z * 5) + of, Math.min(1, z + 0.02 + z * 0.1), T); c.strokeStyle = 'rgba(255,255,255,' + (0.75 * (1 - z)).toFixed(2) + ')'; c.lineWidth = 1.3 * q0.p; c.lineCap = 'round'; c.beginPath(); c.moveTo(q0.x, q0.y); c.lineTo(q1.x, q1.y); c.stroke(); }
      c.restore();
      var D = []; S.rintang.forEach(function (q) { var d = q.s - S.s; if (d > -2 && d < 46) D.push([d, 'r', q]); }); S.emas.forEach(function (q) { var d = q.s - S.s; if (!q.ok && d > -1 && d < 46) D.push([d, 'e', q]); }); if (S.lw && S.lw.s - S.s < 46) D.push([S.lw.s - S.s, 'l', S.lw]); D.sort(function (p, q) { return q[0] - p[0]; });
      D.forEach(function (d) { var q = d[2], k = tempat(q.x, Math.max(0, d[0]) / 46, T), al = J((46 - d[0]) / 8, 0, 1); c.save(); c.globalAlpha = al; if (d[1] === 'r') { if (S.o.tema === 'karang') karang(c, k.x, k.y, k.p, q.j, t); else G.lukisKapal(c, 'diam', k.x, k.y, 0.2 * k.p, q.d, t, { furl: 0.9, moving: 0 }); }
        else if (d[1] === 'e') { c.globalCompositeOperation = 'lighter'; G.cahaya(c, k.x, k.y - 5 * k.p, 9 * k.p, '255,226,140', 0.8); c.strokeStyle = 'rgba(255,240,190,.95)'; c.lineWidth = 1.1 * k.p; for (var n = 0; n < 2; n++) { c.beginPath(); c.arc(k.x, k.y - 5 * k.p, (2.4 + n * 2) * k.p, t * 5 + n * 2, t * 5 + n * 2 + 3.6); c.stroke(); } }
        else if (S.o.tema === 'karang') renang(c, k.x, k.y, k.p * 1.5, t); else perahu(c, k.x, k.y, 0.62 * k.p, { t: t, isi: 0.95, miring: J((pita(S, q.s + 2) - q.x) * 2, -1, 1), laju: 1, layar: '#f5ecd6', lambung: '#8a5a34' }); c.restore(); });
      var me = tempat(S.x, 0, T); if (S.dl) { c.save(); c.globalCompositeOperation = 'lighter'; G.cahaya(c, me.x, me.y - 16, 24, '180,230,255', 0.22 + 0.1 * Math.sin(t * 6)); c.restore(); }
      perahu(c, me.x, me.y, 0.68, { t: t, isi: S.isi, miring: J(S.vx * 0.6, -1, 1), laju: S.v / 13, cadik: S.o.perahu !== 'gull', orang: S.o.orang, layar: S.o.perahu === 'gull' ? '#f5ecd6' : '#e6c98e', lambung: S.o.perahu === 'gull' ? '#8a5a34' : '#7a4c2a' }); c.restore();
    },
    bot: function (S) { var s = S.s + 2.2, x = pita(S, s); S.rintang.forEach(function (q) { var d = q.s - S.s; if (!q.ok && d > -1 && d < 7 && Math.abs(q.x - x) < 0.22) x = q.x + (x >= q.x ? 0.24 : -0.24); }); return { x: 50 + J(x, -1, 1) * 40, y: 120, tekan: true, ketuk: [], geser: [] }; }
  };
  function karang(c, x, y, p, j, t) { c.save(); c.translate(x, y); c.scale(p * 1.2, p * 1.2); c.fillStyle = 'rgba(230,250,250,.55)'; c.beginPath(); c.ellipse(0, 1, 12 + Math.sin(t * 2 + j), 2.6, 0, 0, TAU); c.fill(); var g = c.createLinearGradient(-8, -14, 8, 2); g.addColorStop(0, '#9a8a7a'); g.addColorStop(1, '#3e3a3c'); c.fillStyle = g; c.beginPath(); c.moveTo(-9, 1); c.lineTo(-7, -7 - j * 2); c.lineTo(-3, -5); c.lineTo(0, -14 - j * 2); c.lineTo(4, -7); c.lineTo(7, -9 + j); c.lineTo(9.5, 1); c.closePath(); c.fill(); c.fillStyle = 'rgba(190,90,90,.6)'; c.beginPath(); c.arc(-5, -1.4, 1.6, 0, TAU); c.arc(5.4, -2.6, 1.3, 0, TAU); c.fill(); c.restore(); }
  function renang(c, x, y, s, t) { c.save(); c.translate(x, y); c.scale(s, s); var k = Math.sin(t * 9); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-3 - k, 4); c.lineTo(-5 - k * 2, 9); c.moveTo(3 - k, 4); c.lineTo(5 - k * 2, 9); c.stroke(); c.strokeStyle = '#a5754c'; c.lineWidth = 1.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-1.6, 1); c.lineTo(-5.4, -2 - k * 2); c.moveTo(1.6, 1); c.lineTo(5.4, -2 + k * 2); c.stroke(); c.fillStyle = '#e07a5a'; c.beginPath(); c.ellipse(0, 1.6, 2.2, 3, 0, 0, TAU); c.fill(); c.fillStyle = '#1a1210'; c.beginPath(); c.arc(0, -2.6, 2.3, 0, TAU); c.fill(); c.restore(); }
  G.daftar('angin', ANGIN);

  /* ================= angkat layar (Quest 1): layarnya selalu jatuh. Yang dimainkan adalah harapannya ================= */
  G.daftar('angkat', {
    judul: 'Angkat Layar', cara: 'Tahan layar dengan jarimu untuk <b>menarik tali</b>, seperti setiap pagi.',
    baru: function () { return { naik: 0, ke: 0, jatuh: 0, diam: 0, ev: [], t: 0, kabar: ['Naik&hellip;', 'Sekali lagi.', 'Anginnya ke mana?'] }; },
    langkah: function (S, dt, I) {
      S.t += dt; if (S.jatuh > 0) { S.jatuh -= dt; S.naik = J(S.naik - dt * (0.5 + (1.5 - S.jatuh) * 1.6), 0, 1); if (S.jatuh <= 0) { S.ke++; if (S.ke >= 3) { S.usai = 'menang'; S.pesanUsai = 'Layarnya jatuh lemas.'; } else S.ev.push({ p: S.kabar[S.ke] }); } return; }
      var tarik = I.tekan || I.spasi || I.atas; S.naik = J(S.naik + (tarik ? 0.42 : -0.25) * dt, 0, 1); S.bt = (S.bt || 0) + (tarik ? dt : 0); if (S.bt > 0.35) { S.bt = 0; S.ev.push({ b: 'klik', g: 8 }); }
      if (S.naik >= 1) { S.diam += dt; if (S.diam > 0.7) { S.diam = 0; S.jatuh = 1.5; S.ev.push({ b: 'buruk', p: S.ke < 2 ? 'Kainnya menggantung, lalu turun.' : null }); } }
    },
    hud: function (S) { return [['Tali', S.naik]]; }, bot: function () { return { x: 50, y: 90, tekan: true, ketuk: [], geser: [] }; },
    gambar: function (S, c, L) {
      G.laut(c, L, { hy: 74, jam: 0.235, ombak: 0.02, angin: 0, awan: 0.6, benih: 8201 }); c.save(); G.masuk(c, L); var i, T = L.T; for (i = 0; i < 9; i++) { var z = ((i * 37) % 10) / 10, x = (i * 53 + 11) % 100; G.lukisKapal(c, 'diam', x, 76 + z * 15, 0.05 + z * 0.07, i % 2 ? 1 : -1, 0, { furl: 0.85, moving: 0 }); }
      var s = 0.5; G.lukisKapal(c, 'aku', 48, Math.min(T - 34, 128), s, 1, L.t * 0.2, { furl: 1 - 0.98 * G.halus(S.naik), moving: 0 }); c.restore();
    }
  });

  /* ================= kayuh: dua dayung, satu irama ================= */
  G.daftar('kayuh', {
    judul: 'Ada Lengan', cara: 'Dayung <b>kiri</b> dan <b>kanan</b> bergantian. Ketuk saat riaknya masuk ke lingkaran. Yang terlalu buru-buru hanya berputar di tempat.',
    baru: function (o) { var g = o.gagal || 0, N = [], t = 2, i, sela = 0.74 + Math.min(0.2, g * 0.06); for (i = 0; i < 30; i++) { N.push({ t: t, k: i % 2, h: 0 }); t += i > 18 ? sela * 0.84 : i > 9 ? sela * 0.92 : sela; if (i === 13) t += 0.9; } return { o: o, N: N, t: 0, v: 0, s: 0, kena: 0, luput: 0, arah: 0, butuh: Math.max(13, 20 - g * 2), toleran: 0.19 + Math.min(0.08, g * 0.03), ev: [], ay: [0, 0], itik: -1 }; },
    pasang: function (S, R, I) { R.tombol([['kiri', 'Kiri'], ['kanan', 'Kanan']], function (k, b) { if (b) I['k_' + k] = 1; }); },
    langkah: function (S, dt, I) {
      S.t += dt; S.ay = S.ay.map(function (v) { return Math.max(0, v - dt * 3.2); }); var k = I.k_kiri ? 0 : I.k_kanan ? 1 : -1; if (k < 0 && I.ketuk.length) k = I.ketuk[0].x < 50 ? 0 : 1;
      if (k >= 0) { var n = S.N.filter(function (q) { return !q.h && q.k === k && Math.abs(q.t - S.t) < S.toleran * 1.6; })[0]; S.ay[k] = 1; if (n && Math.abs(n.t - S.t) < S.toleran) { n.h = 1; S.kena++; S.v = Math.min(1, S.v + 0.2); S.arah *= 0.6; S.ev.push({ b: 'baik', g: 14 }); } else { S.arah += k ? -0.22 : 0.22; S.v *= 0.75; S.ev.push({ b: 'buruk' }); } }
      S.N.forEach(function (q) { if (!q.h && q.t < S.t - S.toleran) { q.h = 2; S.luput++; S.v *= 0.7; S.arah += q.k ? 0.1 : -0.1; } }); S.v = Math.max(0, S.v - dt * 0.1); S.s += S.v * dt * 10; S.arah = J(S.arah, -1, 1);
      if (S.t > S.N[13].t + 0.3 && S.itik < 0) { S.itik = 0; S.ev.push({ p: 'Seekor itik menyalip dari kanan.', ms: 2200 }); } if (S.itik >= 0) S.itik += dt * 0.22;
      if (S.t > S.N[S.N.length - 1].t + 0.9) { S.usai = S.kena >= S.butuh ? 'menang' : 'kalah'; S.pesanUsai = S.usai === 'menang' ? (S.o.menang || 'Merapat juga.') : 'Perahunya berputar. Itiknya menunggu.'; }
    },
    hud: function (S) { return [['Serempak', S.kena / S.butuh], ['Laju', S.v, '#8fc7d8']]; },
    bot: function (S) { var n = S.N.filter(function (q) { return !q.h; })[0], I = { x: 50, y: 100, ketuk: [], geser: [] }; if (n && S.t >= n.t - 0.03) I[n.k ? 'k_kanan' : 'k_kiri'] = 1; return I; },
    gambar: function (S, c, L) {
      G.laut(c, L, { hy: HY, jam: 0.33, ombak: 0.05, angin: 0, benih: 8230 }); c.save(); G.masuk(c, L); var T = L.T, t = L.t, y0 = T - 46;
      if (S.itik >= 0 && S.itik < 1.1) { var q = tempat(0.55 - S.itik * 0.2, S.itik * 0.8, T); c.save(); c.translate(q.x, q.y); c.scale(q.p * 1.3, q.p * 1.3); c.fillStyle = '#f2e8d4'; c.beginPath(); c.ellipse(0, 0, 6, 3.4, 0, 0, TAU); c.fill(); c.beginPath(); c.arc(0, -5 + Math.sin(t * 6) * 0.3, 2.4, 0, TAU); c.fill(); c.fillStyle = '#e09030'; c.fillRect(-1, -4.6, 2, 1.4); c.restore(); }
      for (var i = 0; i < 2; i++) { var x = i ? 78 : 22; c.strokeStyle = 'rgba(255,241,207,.9)'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(x, y0, 13, 6.5, 0, 0, TAU); c.stroke(); if (S.ay[i] > 0) { c.fillStyle = 'rgba(255,233,173,' + (S.ay[i] * 0.5).toFixed(2) + ')'; c.fill(); } }
      S.N.forEach(function (n) { var d = n.t - S.t; if (n.h === 1 || d > 2.2 || d < -0.3) return; var k = J(1 - d / 2.2, 0, 1.1), x = n.k ? 78 : 22, xx = lerp(50, x, k), yy = lerp(HY + 6, y0, k * k), r = lerp(2, 13, k); c.strokeStyle = n.h ? 'rgba(220,110,80,.6)' : 'rgba(190,236,255,' + (0.35 + 0.6 * k).toFixed(2) + ')'; c.lineWidth = 0.6 + 1.2 * k; c.beginPath(); c.ellipse(xx, yy, r, r / 2, 0, 0, TAU); c.stroke(); });
      c.save(); c.translate(50, T - 30); c.rotate(S.arah * 0.5); perahu(c, 0, 0, 0.62, { t: t, gulung: 1, miring: S.arah * 0.5, laju: S.v, cadik: 1, layar: '#e6c98e' }); c.strokeStyle = '#a8824a'; c.lineWidth = 1.3; c.lineCap = 'round'; for (i = 0; i < 2; i++) { var sg = i ? 1 : -1, a = S.ay[i]; c.beginPath(); c.moveTo(sg * 4, -4); c.lineTo(sg * (17 - a * 3), 5 + a * 4); c.stroke(); c.fillStyle = '#c9a060'; c.beginPath(); c.ellipse(sg * (18 - a * 3), 6 + a * 4, 3, 1.6, sg * 0.5, 0, TAU); c.fill(); } c.restore(); c.restore();
    }
  });
  S8.L = { tempat: tempat, perahu: perahu, gelap: gelap, HY: HY };
})();
