/* =====================================================================
 * BroomBack Island · inti 30 permainan (MURNI: tanpa layar, tanpa jam, tanpa acak bawaan).
 *   Satu sumber untuk HP dan server. HP memakai salinannya di web/src/PulauInti.html (tools/sync-pulau.js),
 *   server (layanan marantau-pm) memakai berkas ini langsung. JANGAN mengedit salinannya.
 *
 *   I.G[kode] = { n: nama, j: 'waktu' | 'aksi', buat(r) -> P, nilai(P, log) -> { lama, s?, w?, pen? } | { tolak: alasan }, teks(s, w) }
 *     j = 'waktu' : makin cepat makin baik. s kosong -> s = 1e7 - (waktu resmi + pen). s terisi -> waktu resmi hanya pemecah seri.
 *     j = 'aksi'  : s dari permainannya, w = pemecah seri (kecil lebih baik).
 *     V = versi aturan permainan itu (kosong = 1). Server hanya mengambil catatan yang versinya tidak lebih baru dari I.V, jadi naikkan keduanya bila aturan berubah.
 *     lama = lama main menurut catatan (ms). Dibandingkan dengan jam server di I.periksa.
 *   Dilarang: Math.sin/cos/atan2/pow/exp/hypot/random. Hasilnya bisa beda tipis antar mesin JavaScript. Pakai I.sin dan kawan-kawan.
 * ===================================================================== */
(function (akar, buat) {
  var I = buat(); if (typeof module === 'object' && module.exports) module.exports = I; else akar.PmInti = I;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var I = { V: 2, G: {}, KODE: [], TAU: 6.283185307179586, PI: 3.141592653589793 };

  I.acak = function (bibit) {   // mulberry32
    var s = bibit >>> 0;
    function r() { s = (s + 0x6D2B79F5) >>> 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    r.i = function (a, b) { return a + Math.floor(r() * (b - a + 1)); };   // bilangan bulat a..b
    r.f = function (a, b) { return a + r() * (b - a); };
    r.pilih = function (a) { return a[Math.floor(r() * a.length)]; };
    r.kocok = function (a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
    return r;
  };

  // trigonometri dari + - * / saja: hasilnya identik di semua mesin
  I.sin = function (x) {
    x = x - I.TAU * Math.floor((x + I.PI) / I.TAU);
    if (x > I.PI / 2) x = I.PI - x; else if (x < -I.PI / 2) x = -I.PI - x;
    var y = x * x; return x * (1 - y / 6 * (1 - y / 20 * (1 - y / 42 * (1 - y / 72 * (1 - y / 110 * (1 - y / 156))))));
  };
  I.cos = function (x) { return I.sin(x + I.PI / 2); };
  I.hyp = function (a, b) { return Math.sqrt(a * a + b * b); };
  I.selisih = function (a, b) { var d = b - a; return d - I.TAU * Math.floor((d + I.PI) / I.TAU); };   // beda sudut -PI..PI
  I.jepit = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  I.lerp = function (a, b, k) { return a + (b - a) * k; };

  I.bulat = function (v, a, b) { return typeof v === 'number' && Math.floor(v) === v && v >= a && v <= b; };
  I.jam = function (ms) { var d = Math.max(0, Math.round(ms / 100)); return Math.floor(d / 600) + ':' + ('0' + Math.floor(d / 10) % 60).slice(-2) + ',' + (d % 10); };
  I.detik = function (ms) { var d = Math.max(0, Math.floor(ms / 100)); return Math.floor(d / 10) + ',' + (d % 10) + ' dtk'; };

  I.daftar = function (kode, g) {
    g.kode = kode; if (!g.teks) g.teks = function (s, w) { return I.jam(w); };
    I.G[kode] = g; I.KODE.push(kode);
  };
  I.soal = function (kode, bibit) { var g = I.G[kode]; return g ? g.buat(I.acak(bibit)) : null; };

  /* Penilaian akhir. lewat = ms menurut jam server: 'waktu' sejak soal dibuka, 'aksi' sejak permainan benar-benar mulai.
   * Hasil: { ok: true, s, w } atau { ok: false, alasan } */
  I.LONGGAR = 4000; I.SELISIH = 15000;
  I.periksa = function (kode, bibit, log, lewat) {
    var g = I.G[kode], h; if (!g) return { ok: false, alasan: 'permainan tidak dikenal' };
    if (!log || typeof log !== 'object') return { ok: false, alasan: 'catatan kosong' };
    try { h = g.nilai(g.buat(I.acak(bibit)), log); } catch (e) { return { ok: false, alasan: 'catatan rusak' }; }
    if (!h || h.tolak) return { ok: false, alasan: (h && h.tolak) || 'catatan rusak' };
    if (!(h.lama >= 0)) return { ok: false, alasan: 'lama main tidak ada' };
    if (h.lama > lewat + 6000) return { ok: false, alasan: 'lebih lama daripada jam server' };
    if (h.robot) return { ok: false, alasan: 'ketukan terlalu sempurna' };
    if (g.j === 'waktu') {
      var resmi = h.jamServer ? Math.round(lewat) : Math.max(Math.round(h.lama), Math.round(lewat) - I.LONGGAR) + (h.pen || 0);
      return { ok: true, s: h.s == null ? 10000000 - resmi : h.s, w: resmi };
    }
    if (lewat > h.lama + I.SELISIH) return { ok: false, alasan: 'permainan terhenti atau diperlambat' };
    return { ok: true, s: Math.round(h.s), w: Math.round(h.w || 0) };
  };
  // simpangan baku (ms); dipakai menandai ketukan mesin
  I.sebar = function (a) { var n = a.length, m = 0, v = 0, i; if (!n) return 999; for (i = 0; i < n; i++) m += a[i]; m /= n; for (i = 0; i < n; i++) v += (a[i] - m) * (a[i] - m); return Math.sqrt(v / n); };
  I.tengah = function (a) { if (!a.length) return 0; var b = a.slice().sort(function (x, y) { return x - y; }); return b[b.length >> 1]; };
  // catatan [[t, ...], ...] dengan t bulat tidak mundur
  I.urut = function (l, maks, n) { if (!Array.isArray(l) || l.length > n) return false; for (var i = 0, t = 0; i < l.length; i++) { if (!Array.isArray(l[i]) || !I.bulat(l[i][0], t, maks)) return false; t = l[i][0]; } return true; };
  return I;
});
