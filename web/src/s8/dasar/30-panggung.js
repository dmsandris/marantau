/* =====================================================================
 * S8.P - panggung: pemandangan kota atau laut dari mesin yang sama dengan permainan utama, kepala layar, lembar kartu, kartu bab, dan pelayaran cerita.
 *   Panggung tidak mengubah kapal, lokasi, muatan, atau gold kapten. Yang digambar hanya tiruannya.
 * ===================================================================== */
S8.P = (function () {
  'use strict';
  var A = S8.alat, esc = A.esc, T = null;
  function pasang(akar) {
    akar.innerHTML = '<div class="s8-pgg"><canvas aria-hidden="true"></canvas></div><div class="s8-plakat"></div><div class="s8-atas"></div><div class="s8-lembar"></div>';
    T = { akar: akar, pgg: akar.querySelector('.s8-pgg'), sc: null, kota: '', jam: null, jeda: [], ukur: null, letak: null };
    try { if (window.MTScene) { T.sc = MTScene.create(akar.querySelector('canvas')); T.sc.onLayout = function () { if (T && T.letak) T.letak(); }; } } catch (e) { console.warn('[S8] pemandangan', e); }
    T.ukur = function () { try { if (T && T.sc && T.sc.W) { T.sc.layout(); if (T.letak) T.letak(); } } catch (e) { } }; window.addEventListener('resize', T.ukur);
  }
  function lepas() {
    if (!T) return; var t = T; T = null; if (t.lk) cancelAnimationFrame(t.lk.raf); t.jeda.forEach(clearTimeout); window.removeEventListener('resize', t.ukur);
    setTimeout(function () { try { if (t.sc) t.sc.stop(); } catch (e) { } }, 460);
  }
  // penunda yang ikut mati bersama panggungnya
  function nanti(fn, ms) { if (!T) return 0; var ini = T, t = setTimeout(function () { if (T === ini) fn(); }, ms); T.jeda.push(t); return t; }
  function kapal() { var v = null; try { v = shipVisual_(); } catch (e) { } return v; }

  // tempat yang hanya ada di cerita: S8.LATAR[id] = buat() -> fungsi(ctx, W, H, t). Digambar 24 kali per detik di atas pemandangan biasa.
  S8.LATAR = S8.LATAR || {};
  function lukisan(id) {
    if (!T) return; if (T.lk) { cancelAnimationFrame(T.lk.raf); T.lk.cv.remove(); T.lk = null; } var b = S8.LATAR[id]; if (!b) return;
    var cv = document.createElement('canvas'), ini = T, L = T.lk = { cv: cv, raf: 0 }, g = b(), c = cv.getContext('2d'), lalu = 0; cv.setAttribute('aria-hidden', 'true'); T.pgg.appendChild(cv);
    (function bingkai(ts) { if (T !== ini || T.lk !== L) return; L.raf = requestAnimationFrame(bingkai); if (document.hidden || window.MT_SCENE_HOLD || (ts || 0) - lalu < 40) return; lalu = ts || 0; var dp = Math.min(window.devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight; if (!W) return; if (cv.width !== Math.round(W * dp)) { cv.width = Math.round(W * dp); cv.height = Math.round(H * dp); } c.setTransform(dp, 0, 0, dp, 0, 0); c.save(); try { g(c, W, H, lalu / 1000); } catch (e) { } c.restore(); })();
  }
  function keKota(id, jam, cb) {
    if (!T) return; cb = cb || function () { }; if (jam == null) jam = 0.34; if (T.kota === id && T.jam === jam) { cb(); return; }
    var c = A.kota(id), awal = !T.kota; T.kota = id; T.jam = jam;
    function ubah() { try { lukisan(id); if (T.sc && !S8.LATAR[id]) { T.sc.configure(id === 'laut' ? { mode: 'sea', originId: 'sunda_empire', destId: 'joungjava', destType: 'TradeHub', progress: 0.5, encounter: false, fixedFrac: jam, weather: null, ship: kapal() } : { mode: 'port', cityId: c.CityId, cityType: c.Type, fixedFrac: jam, weather: null, ship: kapal() }); T.sc.start(); } else if (T.sc) T.sc.stop(); } catch (e) { console.warn('[S8] kota', id, e); } T.pgg.classList.remove('ganti'); cb(); }
    if (awal || A.tenang()) ubah(); else { T.pgg.classList.add('ganti'); nanti(ubah, 500); }
  }

  /* ---------- kepala layar ---------- */
  function kepala(n, pundi) {
    if (!T) return; var q = S8.Q[n] || {}, bab = Math.ceil(n / 10);
    T.akar.querySelector('.s8-atas').innerHTML = '<div class="s8-judul"><small>' + (n ? 'Bab ' + S8.ROMAWI[bab - 1] + ' &middot; quest ' + n : 'Panel GM') + '</small><b>' + esc(q.judul || S8.BAB[bab - 1]) + '</b></div>' +
      (pundi != null && n >= 4 && n <= 110 ? '<div class="s8-pundi" title="Uang di dalam cerita, bukan gold-mu"><small>Pundi</small>' + Number(pundi).toLocaleString('id-ID') + '</div>' : '');
  }
  function lembar() { return T && T.akar.querySelector('.s8-lembar'); }
  function bersih() { var l = lembar(); if (l) l.innerHTML = ''; var p = T && T.akar.querySelector('.s8-plakat'); if (p) p.innerHTML = ''; if (T) T.letak = null; }
  // kotak biasa (bukan ucapan tokoh): isi HTML dan deret tombol [label, fungsi, utama?]
  function kotak(html, tombol) {
    var l = lembar(); if (!l) return null; l.innerHTML = ''; var k = document.createElement('div'); k.className = 's8-kotak'; k.innerHTML = html;
    if (tombol && tombol.length) { var a = document.createElement('div'); a.className = 's8-aksi'; tombol.forEach(function (t) { var b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + (t[2] ? 'btn-gold' : 's8-tenang'); b.textContent = t[0]; b.onclick = function () { if (b.disabled) return; [].forEach.call(a.children, function (x) { x.disabled = true; }); t[1](b); }; a.appendChild(b); }); k.appendChild(a); }
    l.appendChild(k); l.scrollTop = 0; return k;
  }

  /* ---------- kartu bab: sekali tayang ---------- */
  function kartuBab(bab, cb) {
    var k = 'mt_seen_s8_bab' + bab; if (!T || A.baca(k)) { cb(); return; } A.tulis(k, '1'); bersih();
    var el = document.createElement('div'), beres = false, boleh = false; el.className = 's8-bab'; el.innerHTML = '<small>BAB ' + S8.ROMAWI[bab - 1] + '</small><i></i><b>' + esc(S8.BAB[bab - 1]) + '</b>'; T.akar.appendChild(el); A.au('bell');
    function usai() { if (beres) return; beres = true; el.classList.remove('ada'); setTimeout(function () { el.remove(); }, 520); nanti(cb, 260); }
    requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('ada'); }); }); nanti(function () { boleh = true; }, 1000); nanti(usai, 3400); el.onclick = function () { if (boleh) usai(); };
  }

  /* ---------- peta kecil dan pelayaran cerita ---------- */
  function peta(dari, ke) {
    var L = []; try { L = (state.cities || []).filter(function (c) { return c.MapX != null && !/^(s5_|sudyrman|pusaran|rm_|jd_|titik)/.test(c.CityId); }); } catch (e) { }
    var a = L.filter(function (c) { return c.CityId === dari; })[0], b = L.filter(function (c) { return c.CityId === ke; })[0]; if (!a || !b) return '';
    var xs = L.map(function (c) { return +c.MapX; }), ys = L.map(function (c) { return +c.MapY; }), x0 = Math.min.apply(0, xs), x1 = Math.max.apply(0, xs), y0 = Math.min.apply(0, ys), y1 = Math.max.apply(0, ys), W = 340, H = 150;
    function X(c) { return 24 + (c.MapX - x0) / (x1 - x0 || 1) * (W - 48); } function Y(c) { return 22 + (c.MapY - y0) / (y1 - y0 || 1) * (H - 50); }
    function nama(c, atas) { var x = X(c); return '<text x="' + Math.max(8, Math.min(W - 8, x)).toFixed(1) + '" y="' + (Y(c) + (atas ? -9 : 18)).toFixed(1) + '" text-anchor="' + (x < 60 ? 'start' : x > W - 60 ? 'end' : 'middle') + '" font-family="Georgia,serif" font-size="12.500" font-weight="700" fill="#2c1c0c" stroke="#dfe8df" stroke-width="3" paint-order="stroke">' + esc(c.Name) + '</text>'; }
    var mx = (X(a) + X(b)) / 2, my = (Y(a) + Y(b)) / 2 - 18, atas = Y(a) < Y(b);
    return '<svg class="s8-peta" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Peta: dari ' + esc(a.Name) + ' ke ' + esc(b.Name) + '"><rect width="' + W + '" height="' + H + '" fill="#bfd3d1"/><g stroke="#a3bdbc" fill="none"><path d="M0 40q40-8 80 0t80 0 80 0 100 0M0 92q40-8 80 0t80 0 80 0 100 0"/></g>' +
      L.map(function (c) { return '<ellipse cx="' + X(c).toFixed(1) + '" cy="' + Y(c).toFixed(1) + '" rx="6" ry="4" fill="#a98a56" stroke="#6b5230"/>'; }).join('') +
      '<path d="M' + X(a).toFixed(1) + ' ' + Y(a).toFixed(1) + 'Q' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + X(b).toFixed(1) + ' ' + Y(b).toFixed(1) + '" fill="none" stroke="#8c2f1a" stroke-width="2.500" stroke-dasharray="6 5" stroke-linecap="round"/><circle cx="' + X(b).toFixed(1) + '" cy="' + Y(b).toFixed(1) + '" r="6" fill="#c2452f" stroke="#fff3da" stroke-width="2"/>' + nama(a, atas) + nama(b, !atas) + '</svg>';
  }
  function berlayar(o, cb) {
    if (!T) return; bersih(); var dari = T.kota, ke = o.ke, lama = (o.detik || 7) * 1000, c = A.kota(ke), t0 = 0, selesai = false, iv = 0, el = document.createElement('div'), b = document.createElement('button');
    el.className = 's8-layar'; el.innerHTML = S8.kata(o.teks || ''); b.type = 'button'; b.className = 's8-lewat'; b.textContent = 'Lewati';
    function usai() { if (selesai) return; selesai = true; clearInterval(iv); el.remove(); b.remove(); if (!T) return; T.kota = ' '; keKota(ke, o.jam == null ? T.jam : o.jam, cb); }
    T.pgg.classList.add('ganti');
    nanti(function () {
      try { if (T.sc) { T.sc.configure({ mode: 'sea', originId: dari, destId: ke, destType: c.Type, progress: 0.15, encounter: false, weather: null, fixedFrac: o.jam == null ? T.jam : o.jam, ship: kapal() }); T.sc.start(); } } catch (e) { console.warn('[S8] laut', e); }
      T.pgg.classList.remove('ganti'); T.akar.appendChild(el); T.akar.appendChild(b); requestAnimationFrame(function () { el.classList.add('ada'); }); A.au('splash'); t0 = Date.now(); b.onclick = usai; nanti(function () { b.classList.add('on'); }, 1000);
      iv = setInterval(function () { if (!T) { clearInterval(iv); return; } var k = Math.min(1, (Date.now() - t0) / lama); try { if (T.sc) T.sc.configure({ progress: 0.15 + 0.8 * k }); } catch (e) { } if (k >= 1) usai(); }, 250);
    }, 500);
  }

  /* ---------- bangunan yang bisa diketuk ---------- */
  function bangunan() { try { return T && T.sc && !S8.LATAR[T.kota] ? T.sc.getHotspots().filter(function (h) { return !/^(setsail|fishing)$/.test(h.id); }) : []; } catch (e) { return []; } }
  function plakat(ketuk) {
    if (!T) return; var w = T.akar.querySelector('.s8-plakat'), sudah = {};
    function susun() {
      w.innerHTML = ''; var W = T.akar.clientWidth, kotakL = lembar(), bawah = T.akar.clientHeight - (kotakL ? kotakL.offsetHeight : 0) - 24, atas = (T.akar.querySelector('.s8-atas').offsetHeight || 50) + 62, taruh = [];
      bangunan().map(function (h) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 's8-plak' + (sudah[h.id] ? ' sudah' : ''); b.setAttribute('data-id', h.id); b.innerHTML = (typeof MTIcon === 'function' ? MTIcon(h.icon) : '') + '<span>' + esc(h.label) + '</span>';
        b.onclick = function () { sudah[h.id] = 1; b.classList.add('sudah'); A.au('page'); ketuk(h.id, h.label); }; w.appendChild(b); return { b: b, w: b.offsetWidth, h: b.offsetHeight, x: h.x + h.w / 2, y: h.y + h.h * 0.6 };
      }).sort(function (p, q) { return q.y - p.y; }).forEach(function (p) {
        p.x = Math.max(p.w / 2 + 8, Math.min(W - p.w / 2 - 8, p.x)); p.y = Math.max(atas + p.h, Math.min(bawah, p.y)); var i = 0, k, arah = -1;
        function kena() { return taruh.filter(function (q) { return Math.abs(p.x - q.x) < (p.w + q.w) / 2 + 6 && p.y > q.y - q.h - 6 && p.y - p.h - 6 < q.y; })[0]; }
        while ((k = kena()) && i++ < 24) { p.y = arah < 0 ? k.y - k.h - 6 : k.y + p.h + 6; if (p.y - p.h < atas) { arah = 1; p.y = k.y + p.h + 6; } }
        taruh.push(p); p.b.style.left = p.x + 'px'; p.b.style.top = p.y + 'px';
      });
    }
    T.letak = susun; susun();
  }

  return { pasang: pasang, lepas: lepas, nanti: nanti, keKota: keKota, kepala: kepala, lembar: lembar, bersih: bersih, kotak: kotak, kartuBab: kartuBab, peta: peta, berlayar: berlayar, plakat: plakat, bangunan: bangunan, tandai: function (ids) { if (T) [].forEach.call(T.akar.querySelectorAll('.s8-plak'), function (b) { if (ids.indexOf(b.getAttribute('data-id')) >= 0) b.classList.add('sudah'); }); }, get T() { return T; } };
})();
