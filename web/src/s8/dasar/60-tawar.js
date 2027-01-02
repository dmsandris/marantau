/* =====================================================================
 * Tawar-Menawar. Wajah penjual adalah petunjuknya: alisnya turun = tersinggung, sebelah alisnya naik = ragu, sudut bibirnya naik = kau sudah dekat.
 *   tawar  (18): beli di bawah o.target. Jurus tertua: pura-pura pergi, hanya mempan kalau ia sudah ragu.
 *   gaji   (53): uang bukan yang dicarinya. Tanyakan dulu.
 *   lelang (49): lima lembar "hari esok". Lawan punya dompet; ia boleh kau pancing sampai habis.
 * ===================================================================== */
(function () {
  'use strict';
  var D = S8.D, rp = D.rp, M = {};
  // aturan murni. s = { harga, batas, sabar, n, pergi, tanya }, t = tawaran. Mengembalikan { raut, setuju, s }
  function nilai(s, t) {
    var k = t / s.batas, r; s.n++; if (t >= s.harga || (k >= 1 && t >= s.harga * 0.93) || (k >= 1 && s.sabar <= 2)) return { raut: 'girang', setuju: true };
    if (k < 0.62) { s.sabar -= 2; r = 'kesal'; } else if (k < 0.86) { s.sabar -= 1; r = 'ragu'; s.goyah = (s.goyah || 0) + 1; s.harga -= (s.harga - s.batas) * 0.22; } else { s.sabar -= 1; r = 'senang'; s.goyah = (s.goyah || 0) + 2; s.harga -= (s.harga - s.batas) * 0.4; }
    s.harga = Math.round(s.harga / 10) * 10; return { raut: r, setuju: false };
  }
  function pergi(s) { if (s.pergi) { s.sabar = 0; return { raut: 'kesal', habis: true }; } s.pergi = 1; if ((s.goyah || 0) >= 2) { s.harga = Math.round((s.batas + (s.harga - s.batas) * 0.12) / 10) * 10; return { raut: 'kaget', mempan: true }; } s.sabar -= 2; return { raut: 'biasa', mempan: false }; }
  S8.ATURAN = S8.ATURAN || {}; S8.ATURAN.tawar = { nilai: nilai, pergi: pergi };

  M.tawar = function (o, cb) {
    var K = D.buka(o, cb), g = o.gagal || 0, s = { harga: o.buka, batas: Math.round(o.batas * (1 - Math.min(0.12, g * 0.04)) / 10) * 10, sabar: 5 + Math.min(2, g), n: 0 }, kt = o.kata || {}, t = Math.round(o.buka * 0.5 / 10) * 10, raut = 'biasa', ucap = kt.buka || '"Berapa?"', maks = s.sabar;
    K.cara(o.judul || 'Tawar-Menawar', o.cara || 'Sebut hargamu, lalu <b>lihat wajahnya</b>. Terlalu rendah ia tersinggung. Kalau sebelah alisnya naik, ia mulai ragu, dan saat itulah jurus paling tua di pasar bekerja: pura-pura pergi.', layar);
    function layar() {
      var h = '<div class="s8-kr">' + D.orang(o.tokoh, ucap, false, raut) + '</div><div class="s8-kr"><div class="s8-bt"><span>' + o.barang + '</span><span class="s8-bsr">' + rp(s.harga) + '</span></div><div class="s8-bt"><small>Sabarnya</small><span class="s8-titik">' + Array(maks + 1).join(0).split('').map(function (_, i) { return '<i' + (i < s.sabar ? '' : ' class="h"') + '></i>'; }).join('') + '</span></div><div class="s8-bt" style="margin-top:10px"><span>Tawaranmu</span><b class="s8-bsr" data-t>' + rp(t) + '</b></div><input class="s8-geser" type="range" aria-label="Tawaranmu" min="' + Math.round(o.buka * 0.15 / 10) * 10 + '" max="' + Math.min(o.buka, o.pundi == null ? o.buka : o.pundi) + '" step="10" value="' + t + '"><small>Pundimu ' + rp(o.pundi || 0) + '. Usahakan tidak lebih dari ' + rp(o.target) + '.</small></div>' +
        '<div class="s8-br"><button type="button" class="s8-tm emas" data-a="tawar">Tawar</button><button type="button" class="s8-tm" data-a="tanya"' + (s.tanya ? ' disabled' : '') + '>Tanya ceritanya</button><button type="button" class="s8-tm" data-a="pergi">Pura-pura pergi</button></div>';
      K.html(h); var i = K.q('input'); i.oninput = function () { t = +i.value; K.q('[data-t]').textContent = rp(t); }; K.qq('[data-a]').forEach(function (b) { b.onclick = function () { S8.alat.au('click'); aksi(b.getAttribute('data-a')); }; });
    }
    function pilih(a) { return a && a.length ? a[(s.n + g) % a.length] : ''; }
    function aksi(a) {
      if (a === 'tanya') { s.tanya = 1; s.sabar = Math.min(maks, s.sabar + 1); s.goyah = (s.goyah || 0) + 1; raut = 'senang'; ucap = kt.cerita || ''; layar(); return; }
      if (a === 'pergi') { var p = pergi(s); raut = p.raut; ucap = p.habis ? kt.habis : p.mempan ? kt.panggil : kt.biarkan; if (s.sabar <= 0) { kalah(); return; } layar(); return; }
      var r = nilai(s, t); raut = r.raut; if (r.setuju) { if (t > o.target) { K.hasil(false, 'Kemahalan', kt.mahal || 'Barangnya dapat, tapi pundimu menganga. Pedagang itu sendiri kasihan dan membatalkannya.'); return; } K.hasil(true, 'Sepakat: ' + rp(t), kt.sepakat || '', { pundi: (o.pundi || 0) - t, catat: o.catatan ? function () { var c = {}; c[o.catatan] = t; return c; }() : null }); return; }
      ucap = pilih(kt[r.raut]); if (s.sabar <= 0) { kalah(); return; } layar();
    }
    function kalah() { K.hasil(false, 'Kiosnya ditutup', kt.habis || '"Sudah, sudah. Aku mau makan."'); }
  };

  /* ---------- gaji (53) ---------- */
  M.gaji = function (o, cb) {
    var K = D.buka(o, cb), g = o.gagal || 0, s = { sabar: 5 + Math.min(2, g), tanya: 0 }, upah = 120, pil = {}, raut = 'biasa', ucap = o.kata.buka, maks = s.sabar;
    K.cara('Gaji Pertama', 'Ia perompak. Gaji pertamanya jangan sampai terasa seperti rampasan. Susun tawaran, baca wajahnya, dan <b>jangan kira semua orang cuma mau uang</b>.', layar);
    function layar() {
      K.html('<div class="s8-kr">' + D.orang(o.tokoh, ucap, false, raut) + '</div><div class="s8-kr"><div class="s8-bt"><span>Upah sebulan</span><b class="s8-bsr" data-t>' + rp(upah) + '</b></div><input class="s8-geser" type="range" aria-label="Upah" min="60" max="600" step="20" value="' + upah + '"><small>Anggaran Bu Rumi paling banyak ' + rp(o.maks) + '.</small></div><div class="s8-gr">' + o.hal.filter(function (h) { return !h.kunci || s.tanya >= h.kunci; }).map(function (h) { return '<button type="button" class="s8-tm' + (pil[h.k] ? ' pilih' : '') + '" data-h="' + h.k + '">' + h.label + '<small>' + h.ket + '</small></button>'; }).join('') + '</div><div class="s8-br"><button type="button" class="s8-tm" data-a="tanya"' + (s.tanya >= 2 ? ' disabled' : '') + '>' + (s.tanya ? 'Tanya sekali lagi' : 'Tanya maunya apa') + '</button><button type="button" class="s8-tm emas" data-a="ajukan">Ajukan</button></div>');
      var i = K.q('input'); i.oninput = function () { upah = +i.value; K.q('[data-t]').textContent = rp(upah); }; K.qq('[data-h]').forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-h'); if (pil[k]) delete pil[k]; else { var n = Object.keys(pil); if (n.length >= 2) delete pil[n[0]]; pil[k] = 1; } layar(); }; }); K.q('[data-a=tanya]').onclick = function () { s.tanya++; raut = s.tanya > 1 ? 'sedih' : 'ragu'; ucap = o.kata.tanya[s.tanya - 1]; layar(); }; K.q('[data-a=ajukan]').onclick = ajukan;
    }
    function ajukan() {
      if (upah > o.maks) { raut = 'kaget'; ucap = o.kata.mahal; layar(); return; } var v = upah / 600 * 50; o.hal.forEach(function (h) { if (pil[h.k]) v += h.nilai; }); if (v >= 72) { K.hasil(true, 'Ibu Fatrabbit diterima bekerja', o.kata.sepakat, { catat: { upah: upah } }); return; }
      s.sabar--; raut = v > 45 ? 'ragu' : 'kesal'; ucap = v > 45 ? o.kata.ragu : o.kata.kesal[s.sabar % o.kata.kesal.length]; if (s.sabar <= 0) { K.hasil(false, 'Ia pergi', o.kata.habis); return; } layar();
    }
  };

  /* ---------- lelang (49) ---------- */
  // lawan: naik terus sampai batasnya di lot itu, atau dompetnya habis. Gertak (+2 langkah sekaligus) memotong keberaniannya.
  function lawan(s) { var L = s.lot, naik = L.h + s.lk; if (naik > s.dompet || naik > L.batas) return null; return naik; }
  S8.ATURAN.lelang = { lawan: lawan };
  M.lelang = function (o, cb) {
    var K = D.buka(o, cb), g = o.gagal || 0, s = { i: -1, dompet: o.dompet - g * 60, pundi: Math.min(o.anggaran || 9e9, o.pundi || 0), dapat: 0, lk: 50 }, raut = 'biasa', ucap = ''; s.awal = s.pundi;
    K.cara('Lelang Hari Esok', 'Lima lembar tanda tangan warga dilelang. Tebus <b>paling sedikit tiga</b>. Lawanmu punya dompet juga: lembar yang tidak kau kejar boleh kau pancing mahal-mahal. Baca wajahnya sebelum menggertak.', lot);
    function lot() { s.i++; if (s.i >= o.lot.length || s.dapat >= 3) { akhir(); return; } var q = o.lot[s.i]; s.lot = { nama: q.nama, ket: q.ket, h: 100, batas: q.batas, giliran: 'aku', punya: null, gertak: 0 }; raut = 'biasa'; ucap = q.buka; layar(); }
    function layar() {
      var L = s.lot, d = (L.batas - L.h) / L.batas; K.html('<div class="s8-kr">' + D.orang(o.tokoh, ucap, false, raut) + '<small>Dompetnya ' + rp(s.dompet) + '</small></div><div class="s8-kr"><div class="s8-bt"><small>Lembar ' + (s.i + 1) + ' dari 5</small><small>Tertebus ' + s.dapat + ' dari 3</small></div><h3>' + L.nama + '</h3><p>' + L.ket + '</p><div class="s8-bt"><span>' + (L.punya === 'aku' ? 'Tawaranmu' : L.punya ? 'Tawaran lawan' : 'Harga buka') + '</span><b class="s8-bsr">' + rp(L.h) + '</b></div><small>Anggaranmu ' + rp(s.pundi) + '</small></div><div class="s8-br"><button type="button" class="s8-tm emas" data-a="1"' + (L.h + 50 > s.pundi ? ' disabled' : '') + '>Naik 50</button><button type="button" class="s8-tm" data-a="4"' + (L.h + 200 > s.pundi || L.gertak ? ' disabled' : '') + '>Gertak 200<small>sekali per lembar</small></button><button type="button" class="s8-tm" data-a="0">Lepaskan</button></div>'); K.qq('[data-a]').forEach(function (b) { b.onclick = function () { S8.alat.au('click'); aku(+b.getAttribute('data-a')); }; }); if (d) { }
    }
    function aku(n) { var L = s.lot; if (!n) { s.dompet -= L.punya ? L.h : 0; K.hasil2(false); return; } L.h += n * 50; L.punya = 'aku'; if (n > 1) { L.gertak = 1; L.batas -= 120; } var t = lawan(s); if (t == null) { s.pundi -= L.h; s.dapat++; K.hasil2(true); return; } L.h = t; L.punya = 'dia'; var sisa = Math.min(L.batas, s.dompet) - L.h; raut = sisa < 60 ? 'kesal' : sisa < 130 ? 'ragu' : 'senang'; ucap = o.kata[raut][(s.i + L.h / 50) % o.kata[raut].length]; layar(); }
    K.hasil2 = function (m) { var q = o.lot[s.i]; S8.alat.au(m ? 'coin' : 'page'); K.html('<div class="s8-kr"><h3>' + (m ? 'Tertebus: ' : 'Dibeli lawan: ') + q.nama + '</h3><p>' + (m ? q.dapat : q.lepas) + '</p><div class="s8-aksi"><button type="button" class="btn btn-gold">' + (s.i < 4 && s.dapat < 3 ? 'Lembar berikutnya' : 'Ketuk palu') + '</button></div></div>'); K.q('.btn-gold').onclick = lot; };
    function akhir() { var m = s.dapat >= 3; K.hasil(m, m ? 'Tiga hari esok pulang ke pemiliknya' : 'Belum cukup', m ? o.kata.menang : o.kata.kalah, m ? { pundi: (o.pundi || 0) - (s.awal - s.pundi), catat: { esok: s.dapat } } : {}); }
  };
  S8.tambah({ mesin: M });
})();
