/* =====================================================================
 * S8.C - perkakas sinematik Saga 8 (MTCine). Kalimatnya di naskah, di sini hanya gambar.
 *   S8.C.daftar(kind, buat): buat(st) -> fungsi(ctx, W, H, t, dt, tegak, m). st = { lit, clouds, glit, gs, motes, seed, r }. tegak = layar HP, m = sisi terpendek.
 * ===================================================================== */
S8.C = (function () {
  'use strict';
  var K = window.S5CK || {}, C = K.C || {}, sm = K.sm || function (a, b, t) { t = Math.max(0, Math.min(1, (t - a) / (b - a))); return t * t * (3 - 2 * t); }, TAU = Math.PI * 2, LUKIS = {};
  function daftar(k, buat) {
    LUKIS[k] = buat; if (!window.MTCine || !MTCine.register || !window.S5CK) return;
    MTCine.register(k, function () { var n = 0; for (var i = 0; i < k.length; i++) n = n * 31 + k.charCodeAt(i) | 0; var st = K.baru(8000 + Math.abs(n) % 900), g = buat(st), gagal = 0; return { intro: 8, draw: function (ctx, W, H, t, dt) { ctx.save(); try { g(ctx, W, H, t, dt, H > W, Math.min(W, H)); } catch (e) { if (!gagal++) console.warn('[S8] cine', k, e); } ctx.restore(); ctx.globalAlpha = 1; K.blackIn(ctx, W, H, t, 0.5); } }; });
  }
  /** Langit dan laut Mare. o: { hy, frac, awan, rough, bintang, mood } */
  function mare(ctx, W, H, t, dt, st, o) {
    var hy = o.hy || H * 0.55, p = MTSky.palette(o.frac == null ? 0.25 : o.frac, o.cuaca || null, o.mood || null); st.lit.set(o.tint || p.tint || [220, 210, 190]);
    MTSky.paintSky(ctx, W, hy, p, t, null); if (p.night > 0.4) K.bintang(ctx, W, hy, 120, st.seed + 9, p.night * (o.bintang == null ? 1 : o.bintang), t);
    if (o.awan !== 0) { ctx.save(); MTSky.paintClouds(ctx, W, hy, p, st.clouds, dt || 16, o.angin == null ? 0.3 : o.angin); ctx.restore(); }
    MTSky.paintSea(ctx, W, H, hy, p, t, { glitter: st.glit, rough: o.rough == null ? 0.3 : o.rough, drift: o.drift == null ? 4 : o.drift }); return p;
  }
  function kabut(ctx, W, H, t, n, a, w) { for (var i = 0; i < n; i++) { var r = H * (0.16 + (i % 4) * 0.06), x = ((i * 0.37 * W + t * (6 + i % 5 * 4)) % (W + r * 2)) - r, y = H * (0.2 + (i * 0.29) % 0.75), g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(' + (w || '214,222,226') + ',' + a + ')'); g.addColorStop(1, 'rgba(' + (w || '214,222,226') + ',0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); } }
  function gull() { try { return MTShip.fromVisual({ look: { hull: '#8a5a34', trim: '#d8b070', sail: '#f5ecd6', flag: '#3f6f86' }, tier: 1 }); } catch (e) { return {}; } }
  function kelabu(k) { try { return MTShip.fromVisual({ look: { hull: '#5a6268', trim: '#aab4ba', sail: '#c9d0d4', flag: '#e8ecee', emblemColor: '#5a6268' }, tier: k || 3 }); } catch (e) { return {}; } }
  function aku() { return K.KAPAL.me(); }
  /** SVG wajah jadi gambar kanvas, tepinya memudar ke gelap. null sampai selesai dimuat. */
  function wajah(svg, tajam) {
    var im = new Image(), h = { g: null }; if (!/xmlns=/.test(svg)) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'); svg = svg.replace('<svg', '<svg width="512" height="512"');
    im.onload = function () { try { var k = document.createElement('canvas'); k.width = k.height = 512; var c = k.getContext('2d'); c.drawImage(im, 0, 0, 512, 512); if (!tajam) { c.globalCompositeOperation = 'destination-in'; var g = c.createRadialGradient(256, 250, 128, 256, 262, 226); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 512, 512); } h.g = k; } catch (e) { } };
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); return h;
  }
  function beku(W, H, f) { var k = document.createElement('canvas'); k.width = Math.ceil(W); k.height = Math.ceil(H); f(k.getContext('2d')); return k; }
  function teks(ctx, s, x, y, u, w, rot, huruf) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.font = huruf || '700 ' + u + 'px Georgia,serif'; ctx.textAlign = 'center'; ctx.fillStyle = w; ctx.fillText(s, 0, 0); ctx.restore(); }
  function kini() { return window.S5CS ? S5CS.i : -1; }
  /** Tangan terbuka dilihat dari atas. tebal: kapalan dan garis kerja. */
  function tangan(ctx, x, y, s, arah, rot, kulit, tebal, t) {
    var g, i, L = S8.L.gelap; ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s * arah, s); ctx.lineCap = ctx.lineJoin = 'round';
    // lengan baju dan pergelangan
    g = ctx.createLinearGradient(-14, 0, 14, 0); g.addColorStop(0, L(kulit, 0.55)); g.addColorStop(0.45, kulit); g.addColorStop(1, L(kulit, 0.6)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-11, 20); ctx.quadraticCurveTo(-11, 44, -13, 90); ctx.lineTo(14, 90); ctx.quadraticCurveTo(12, 44, 12, 20); ctx.fill(); ctx.fillStyle = tebal ? '#5a2318' : '#cfc4a6'; ctx.beginPath(); ctx.moveTo(-16, 52); ctx.quadraticCurveTo(0, 58, 17, 52); ctx.lineTo(21, 96); ctx.lineTo(-20, 96); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 1; for (i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-17, 60 + i * 10); ctx.quadraticCurveTo(0, 66 + i * 10, 18, 60 + i * 10); ctx.stroke(); }
    // jari: [pangkal x, pangkal y, ujung x, ujung y, tebal]
    var J = [[-13, -12, -19, -38, 7.6], [-4.5, -17, -6.5, -49, 8.2], [4.5, -17, 6, -50, 8.4], [12.5, -13, 17, -43, 8]], k = tebal ? 1.14 : 0.94; function jari(a, lb) { var q = Math.sin(t * 0.8 + a[0]) * 0.5; var gx = Math.abs(a[2] - a[0]) > 12 ? (a[0] + a[2]) / 2 : a[0]; g = ctx.createLinearGradient(gx - lb / 2, 0, gx + lb / 2, 0); g.addColorStop(0, L(kulit, 0.66)); g.addColorStop(0.4, L(kulit, 1.06)); g.addColorStop(1, L(kulit, 0.7)); ctx.strokeStyle = L(kulit, 0.42); ctx.lineWidth = lb + 1.3; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo((a[0] + a[2]) / 2 + q, (a[1] + a[3]) / 2, a[2] + q, a[3]); ctx.stroke(); ctx.strokeStyle = g; ctx.lineWidth = lb; ctx.stroke(); ctx.strokeStyle = 'rgba(70,30,14,.4)'; ctx.lineWidth = 0.7; [0.36, 0.66].forEach(function (f) { var fx = a[0] + (a[2] - a[0]) * f, fy = a[1] + (a[3] - a[1]) * f; ctx.beginPath(); ctx.moveTo(fx - lb * 0.4, fy); ctx.quadraticCurveTo(fx, fy + 1.3, fx + lb * 0.4, fy - 0.3); ctx.stroke(); if (tebal) { ctx.beginPath(); ctx.moveTo(fx - lb * 0.34, fy + 1.8); ctx.lineTo(fx + lb * 0.34, fy + 1.5); ctx.stroke(); } }); }
    jari([14, 10, 31, -12, 8.6], 9.4 * k); J.forEach(function (a) { jari(a, a[4] * k); });
    g = ctx.createRadialGradient(-3, -2, 2, 0, 4, 25); g.addColorStop(0, L(kulit, 1.1)); g.addColorStop(0.65, kulit); g.addColorStop(1, L(kulit, 0.62)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-17 * k, -13); ctx.quadraticCurveTo(0, -23, 17 * k, -13); ctx.quadraticCurveTo(22, 2, 15, 16); ctx.quadraticCurveTo(12, 27, 12, 30); ctx.lineTo(-11, 30); ctx.quadraticCurveTo(-12, 20, -17, 10); ctx.quadraticCurveTo(-20, -2, -17 * k, -13); ctx.fill();
    ctx.fillStyle = L(kulit, 1.08); ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.ellipse(10, 9, 7, 12, -0.5, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = 'rgba(84,34,16,' + (tebal ? 0.62 : 0.34) + ')'; ctx.lineWidth = tebal ? 1.15 : 0.7; ctx.beginPath(); ctx.moveTo(-15, -4); ctx.quadraticCurveTo(-2, -2, 9, -11); ctx.moveTo(-16, 2); ctx.quadraticCurveTo(0, 2, 14, -5); ctx.moveTo(13, -6); ctx.quadraticCurveTo(0, 2, 3, 24); ctx.stroke();
    if (tebal) { [[-13, -11, 4.2], [-4.3, -15, 4.6], [4.6, -15, 4.6], [12.4, -11.5, 4.2], [15, 7, 4]].forEach(function (q) { g = ctx.createRadialGradient(q[0] - 1, q[1] - 1, 0.3, q[0], q[1], q[2]); g.addColorStop(0, 'rgba(246,216,164,.95)'); g.addColorStop(0.65, 'rgba(196,142,86,.8)'); g.addColorStop(1, 'rgba(110,60,30,.1)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(q[0], q[1], q[2], q[2] * 0.74, 0, 0, TAU); ctx.fill(); }); ctx.strokeStyle = 'rgba(255,214,180,.5)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-9, 8); ctx.lineTo(-2, 16); ctx.moveTo(1, -7); ctx.lineTo(6, 1); ctx.stroke(); } ctx.restore();
  }
  return { K: K, C: C, sm: sm, TAU: TAU, daftar: daftar, LUKIS: LUKIS, mare: mare, kabut: kabut, gull: gull, kelabu: kelabu, aku: aku, wajah: wajah, beku: beku, teks: teks, kini: kini, tangan: tangan };
})();
