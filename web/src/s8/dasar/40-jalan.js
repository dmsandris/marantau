/* =====================================================================
 * Jalannya quest: alur dikerjakan berurutan, lalu dilaporkan ke server (maju). Titik terakhir di dalam quest diingat di perangkat ini,
 * jadi menutup cerita di tengah permainan tidak mengulang percakapan yang sudah dibaca. S8.LANGKAH = pelaksana tiap jenis langkah alur.
 * ===================================================================== */
(function () {
  'use strict';
  var P = S8.P, A = S8.alat, esc = A.esc, C = null, LANGKAH = S8.LANGKAH = {}, TITIK = 'mt_s8_titik';
  function V() { return S8Inti.V; }
  function berikut() { var v = V(); return v ? v.step + 1 : 0; }

  /* ---------- buka dan lepas ---------- */
  S8.buka = function (akar) { P.pasang(akar); lanjut(); };
  S8.coba = function (akar, alur) { P.pasang(akar); S8.Q[0] = { judul: 'Adegan contoh', kota: 'sunda_empire', jam: 0.34, alur: alur }; var c = C = { n: 0, q: S8.Q[0], i: 0, pundi: null, pilih: null, kota: 'sunda_empire', jam: 0.34, gagal: 0, contoh: true }; P.kepala(0, null); P.keKota(c.kota, c.jam, function () { if (hidup(c)) langkah(c); }); };
  S8.lepas = function () { try { if (C && C.berhenti) C.berhenti(); } catch (e) { } try { if (S8.G) S8.G.berhenti(); if (S8.D) S8.D.berhenti(); } catch (e) { } C = null;   // permainan yang sedang berjalan ikut berhenti, pemandangan utama hidup lagi
    try { if (window.S5Kartu && S5Kartu.aktif() && /^s8-/.test(S5Kartu.aktif())) S5Kartu.tutup(null, true); } catch (e) { } P.lepas(); };
  function hidup(c) { return !!P.T && C === c; }

  /* ---------- titik di dalam quest ---------- */
  function titik(n) { try { var t = JSON.parse(A.baca(TITIK) || 'null'); return t && t.n === n ? t : null; } catch (e) { return null; } }
  function simpan(c) { if (!c.contoh) A.tulis(TITIK, JSON.stringify({ n: c.n, i: c.i, pundi: c.pundi, pilih: c.pilih, kota: c.kota, jam: c.jam })); }
  S8.lupaTitik = function () { A.tulis(TITIK, null); };

  function lanjut() {
    var v = V(); if (!v || !P.T) return; if (v.step >= v.ada) { usai(); return; } if (v.tutup || !v.d) { menunggu(v); return; }
    var n = v.d.n, pk = S8Inti.paketBab(v.d.bab);
    // paket berikutnya diambil diam-diam dua quest sebelum dibutuhkan
    var dekat = S8Inti.paketBab(Math.ceil(Math.min(v.ada, n + 2) / 10)); if (dekat !== pk && S8Inti.punya(dekat)) S8Inti.muat(dekat).catch(function () { });
    if (!S8.Q[n] && S8Inti.punya(pk)) { P.kotak('<p>Menyiapkan bab berikutnya&hellip;</p>'); S8Inti.muat(pk).then(function () { if (P.T) { if (S8.Q[n]) lanjut(); else kosong(n); } }, function () { if (P.T) P.kotak('<h3>Jaringannya terputus</h3><p>Ceritamu aman, belum ada yang hilang.</p>', [['Coba lagi', lanjut, 1]]); }); return; }
    if (!S8.Q[n]) { kosong(n); return; }
    P.kartuBab(v.d.bab, function () { mulai(n); });
  }
  S8.lanjut = lanjut;
  function mulai(n) {
    var q = S8.Q[n], t = titik(n), v = V(), c = C = { n: n, q: q, i: t ? Math.min(t.i, q.alur.length) : 0, pundi: t ? t.pundi : v.pundi, pilih: t ? t.pilih : null, kota: (t && t.kota) || q.kota, jam: t && t.jam != null ? t.jam : q.jam, gagal: 0, v: v };
    P.bersih(); P.kepala(n, c.pundi); if (c.kota) P.keKota(c.kota, c.jam, function () { if (hidup(c)) langkah(c); }); else langkah(c);
  }
  function langkah(c) {
    if (!hidup(c)) return; P.bersih(); P.kepala(c.n, c.pundi); if (c.i >= c.q.alur.length) { lapor(c); return; }
    var L = c.q.alur[c.i], f = LANGKAH[L[0]], sudah = false; if (!f) { console.warn('[S8] langkah tidak dikenal', L[0]); c.i++; langkah(c); return; }
    c.gagal = 0; c.berhenti = null;
    function beres() { if (sudah || !hidup(c)) return; sudah = true; c.berhenti = null; c.i++; simpan(c); langkah(c); }
    try { f(c, L, beres); } catch (e) { console.error('[S8]', c.n, L[0], e); P.kotak('<h3>Ada yang tersangkut</h3><p>Bagian ini gagal dibuka. Ceritamu aman.</p>', [['Coba lagi', function () { langkah(c); }, 1]]); }
  }

  /* ---------- laporan ke server ---------- */
  function lapor(c) {
    if (c.contoh) { P.kotak('<h3>Contoh selesai</h3><p>Panggung, kartu, pencarian, dan pelayarannya berjalan.</p>', [['Kembali ke pelabuhan', function () { S8Inti.tutup(); }, 1]]); return; }
    P.kotak('<p>&hellip;</p>'); S8Inti.call(['maju', c.n, c.pundi == null ? null : Math.round(c.pundi), c.pilih || null]).then(function (r) {
      if (!hidup(c)) return; if (r.tunggu) { P.nanti(function () { if (hidup(c)) lapor(c); }, Math.min(15, r.tunggu) * 1000); return; }
      S8.lupaTitik(); penutup(c, r);
    }, function (e) { if (hidup(c)) P.kotak('<h3>Belum tercatat</h3><p>' + esc(e.message) + '</p>', [['Coba lagi', function () { lapor(c); }, 1]]); });
  }
  function penutup(c, r) {
    var v = V(), akhirBab = c.n % 10 === 0; A.au('success');
    P.kotak('<h3>' + esc(c.q.judul) + '</h3>' + (c.q.next ? '<p><em>' + S8.kata(c.q.next) + '</em></p>' : '') + (r.gold > 0 ? '<div class="s8-hadiah">+' + Number(r.gold).toLocaleString('id-ID') + ' gold</div>' : ''),
      [['Istirahat dulu', function () { S8Inti.tutup(); }], [akhirBab && v && !v.tutup ? 'Bab berikutnya' : 'Lanjut', lanjut, 1]]);
  }
  function menunggu(v) { C = null; P.bersih(); P.kepala(Math.min(v.ada, v.step + 1), null); if (!P.T.kota) P.keKota('sunda_empire', 0.78); P.kotak('<h3>Bab ' + S8.ROMAWI[v.bab - 1] + ' belum terbuka</h3><p>Ceritamu tersimpan tepat di sini. Saat babnya dibuka, tombol Marantau di dermaga akan memberitahumu.</p>', [['Kembali ke pelabuhan', function () { S8Inti.tutup(); }, 1]]); }
  function usai() { C = null; P.keKota('sunda_empire', 0.26); P.kotak('<h3>Marantau</h3><p>Ceritanya sudah selesai. Lautnya belum.</p>', [['Kembali ke pelabuhan', function () { S8Inti.tutup(); }, 1]]); }
  // quest yang naskahnya belum terbit: pemain biasa tidak pernah sampai di sini (gerbangnya tertutup), GM bisa melewatinya untuk menguji jalurnya
  function kosong(n) {
    C = null; P.bersih(); P.kepala(n, null); if (!P.T.kota) P.keKota('sunda_empire', 0.34); var gm = S8Inti.gm();
    P.kotak('<h3>Quest ' + n + '</h3><p>Naskahnya belum dipasang.</p>', (gm && !(V().d.sandi) ? [['Lewati (GM)', function () { S8Inti.call(['maju', n, null, null]).then(lanjut, function (e) { P.kotak('<p>' + esc(e.message) + '</p>', [['Coba lagi', lanjut, 1]]); }); }]] : []).concat([['Kembali ke pelabuhan', function () { S8Inti.tutup(); }, 1]]));
  }

  /* ---------- pelaksana ---------- */
  function teks(t) { return S8.kata(typeof t === 'function' ? t(C || {}) : t); }
  function halaman(h) { return (h || []).map(function (t) { t = teks(t); return /^\s*</.test(t) ? t : '<p>' + t + '</p>'; }); }
  function kartu(o) { o.host = P.lembar(); o.tutup = false; S5Kartu.lupa(o.id); S5Kartu.buka(o); }
  LANGKAH.kata = function (c, L, ya) {
    var o = { id: 's8-' + c.n + '-' + c.i, tokoh: S8.tokoh(L[1]), halaman: halaman(L[2]) };
    if (L[3] && L[3].length) o.pilihan = L[3].map(function (t) { return { label: teks(t), fn: ya }; }); else o.aksi = { label: 'Lanjut', fn: ya };
    kartu(o);
  };
  LANGKAH.pilih = function (c, L, ya) {
    kartu({ id: 's8-' + c.n + '-' + c.i, tokoh: S8.tokoh(L[1]), halaman: halaman(L[2]), pilihan: Object.keys(L[3]).map(function (k) { return { label: S8.kata(L[3][k]), fn: function () { c.pilih = k; ya(); } }; }) });
  };
  LANGKAH.kota = function (c, L, ya) { var o = L[1]; c.kota = o.kota; if (o.jam != null) c.jam = o.jam; P.keKota(c.kota, c.jam, ya); };
  LANGKAH.layar = function (c, L, ya) {
    var o = L[1], k = A.kota(o.ke); P.kotak(P.peta(P.T.kota, o.ke) + '<p>' + (o.ajak ? S8.kata(o.ajak) : 'Tujuan berikutnya: <b>' + esc(k.Name) + '</b>.') + '</p>', [['Berangkat', function () { P.berlayar({ ke: o.ke, teks: o.teks, detik: o.detik, jam: o.jam }, function () { c.kota = o.ke; if (o.jam != null) c.jam = o.jam; ya(); }); }, 1]]);
  };
  LANGKAH.cine = function (c, L, ya) { var o = L[1]; S5M.alat.cine({ kind: o.kind, slides: (o.slides || []).map(teks), intro: o.intro, sekali: o.sekali }, ya); };
  LANGKAH.pundi = function (c, L, ya) { var x = typeof L[1] === 'function' ? L[1](c) : L[1]; c.pundi = Math.max(0, Math.round((c.pundi || 0) + x)); if (x) A.au('coin'); P.kepala(c.n, c.pundi); ya(); };
  LANGKAH.jalan = function (c, L, ya) { L[1](c, ya); };

  // mencari orang di antara bangunan: tidak ada tanda di bangunan yang benar. Sesudah tiga kali salah, petunjuknya diperjelas.
  var SALAH = ['Tidak ada yang dicari di sini.', 'Orang di sini menggeleng. Coba tempat lain.', 'Bukan di sini. Tapi lampunya masih menyala di beberapa pintu.', 'Kau mengetuk. Yang membuka pintu orang lain.'];
  LANGKAH.cari = function (c, L, ya) {
    var o = L[1], salah = 0, ada = P.bangunan().some(function (h) { return h.id === o.di; }); if (!ada) { ya(); return; }   // kota tanpa papan bangunan (atau kanvas tidak didukung): tidak pernah macet
    function isi(balas) { P.kotak('<p>' + S8.kata(o.samar) + '</p>' + (salah >= 3 && o.jelas ? '<p><b>' + S8.kata(o.jelas) + '</b></p>' : '') + '<div class="s8-balas" role="status">' + (balas || '') + '</div>'); }
    isi(''); P.plakat(function (id) {
      if (id === o.di) { A.au('success'); P.bersih(); ya(); return; } salah++; isi(S8.kata((o.salah && o.salah[id]) || SALAH[(salah - 1) % SALAH.length])); if (P.T.letak) P.T.letak();
    });
  };

  // bertanya ke orang-orang di kota, urutannya terserah pemain
  LANGKAH.keliling = function (c, L, ya) {
    var o = L[1], ada = P.bangunan().map(function (h) { return h.id; }), K = Object.keys(o.orang).filter(function (k) { return ada.indexOf(k) >= 0; }), sudah = {}, n = 0, perlu = Math.min(o.perlu || K.length, K.length); if (!K.length) { ya(); return; }
    function isi(balas) { P.kotak('<p>' + S8.kata(o.tanya) + '</p><p><b>' + n + ' dari ' + perlu + '</b></p><div class="s8-balas" role="status">' + (balas || '') + '</div>'); }
    function pasang() {
      isi(''); P.plakat(function (id) {
        if (!o.orang[id]) { isi(SALAH[n % SALAH.length]); return; } if (sudah[id]) { isi('Kau sudah bertanya di sini.'); return; }
        var q = o.orang[id]; sudah[id] = 1; n++; P.bersih(); kartu({ id: 's8-' + c.n + '-' + c.i + id, tokoh: S8.tokoh(q[0]), halaman: halaman([q[1]]), aksi: { label: n >= perlu ? 'Lanjut' : 'Yang lain', fn: function () { if (n >= perlu) ya(); else { P.bersih(); pasang(); P.tandai(Object.keys(sudah)); } } } });
      }); P.tandai(Object.keys(sudah));
    }
    pasang();
  };

  // teka-teki yang dinilai server. Salah dibalas kelakar, bukan hukuman.
  LANGKAH.jawab = function (c, L, ya) {
    var o = L[1], bag = o.bagian || 1, t = S8.tokoh(o.tokoh), salah = 0, sibuk = false; if (((V().d || {}).terjawab || []).indexOf(bag) >= 0) { ya(); return; }
    var k = P.kotak((t && t.wajah ? '<div class="s5k-hd"><div class="f">' + t.wajah + '</div><div class="nm">' + esc(t.nama) + (t.gelar ? '<small>' + esc(t.gelar) + '</small>' : '') + '</div></div>' : '') + '<p class="s8-tanya">' + S8.kata(o.tanya) + '</p>' +
      (o.barang ? '<div class="s8-barang">' + o.barang.map(function (b) { return '<button type="button" data-k="' + esc(b[0]) + '">' + esc(b[1]) + '</button>'; }).join('') + '</div>' : '<form class="s8-isian"><input type="text" maxlength="60" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Jawabanmu" placeholder="Jawabanmu"><button type="submit" class="btn btn-gold">Jawab</button></form>') + '<div class="s8-balas" role="status"></div>');
    var bal = k.querySelector('.s8-balas'), inp = k.querySelector('input');
    function kirim(teks, tombol) {
      if (sibuk || !String(teks).trim()) return; sibuk = true; bal.className = 's8-balas'; bal.textContent = '';
      S8Inti.call(['jawab', c.n, bag, teks]).then(function (r) {
        sibuk = false; if (!hidup(c)) return;
        if (r.benar) { A.au('success'); bal.className = 's8-balas baik'; bal.innerHTML = S8.kata(o.benar || 'Benar.'); [].forEach.call(k.querySelectorAll('button,input'), function (x) { x.disabled = true; }); P.nanti(ya, 1100); return; }
        salah++; if (tombol) tombol.disabled = true; A.au('page'); var s = o.salah || ['Bukan itu, Kapten.'];
        bal.innerHTML = S8.kata(r.hampir && o.hampir ? o.hampir : s[(salah - 1) % s.length]) + (salah >= 3 && o.bantu ? '<br><b>' + S8.kata(o.bantu) + '</b>' : ''); if (inp) { inp.select(); inp.focus(); }
      }, function (e) { sibuk = false; if (hidup(c)) bal.textContent = e.message; });
    }
    if (inp) { k.querySelector('form').onsubmit = function (e) { e.preventDefault(); kirim(inp.value); }; } else k.querySelector('.s8-barang').onclick = function (e) { var b = e.target.closest('button'); if (b && !b.disabled) kirim(b.getAttribute('data-k'), b); };
  };

  // permainan: mesin(opsi, cb). cb({ win, pundi?, catat? }) atau cb({ cancelled }). Gagal = ulang di tempat, tanpa jeda menit.
  LANGKAH.main = function (c, L, ya) {
    var f = S8.MESIN[L[1]], o = typeof L[2] === 'function' ? L[2](c) : Object.assign({}, L[2]); if (!f) throw new Error('mesin ' + L[1] + ' belum ada');
    o.gagal = c.gagal; o.pundi = c.pundi; o.n = c.n; o.catat = (V() || {}).catat || {}; o.host = P.T.akar;
    f(o, function (h) {
      if (!hidup(c)) return; h = h || {}; if (h.catat) { if (V()) V().catat = Object.assign({}, V().catat, h.catat); S8Inti.call(['catat', h.catat]).catch(function () { }); }   // langsung terbaca percakapan berikutnya, tanpa menunggu server
      if (h.win) { if (h.pundi != null) c.pundi = Math.max(0, Math.round(h.pundi)); if (h.pilih) c.pilih = h.pilih; ya(); return; }
      if (!h.cancelled) c.gagal++; P.bersih(); P.kepala(c.n, c.pundi); P.kotak('<p>' + S8.kata(h.cancelled ? (o.nanti || 'Permainannya menunggu di sini.') : (o.kalah || 'Belum berhasil. Sekali lagi, Kapten.')) + '</p>', [['Main lagi', function () { P.bersih(); LANGKAH.main(c, L, ya); }, 1]]);
    });
  };
})();
