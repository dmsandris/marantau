/* =====================================================================
 * S8.G - kerangka semua permainan kanvas Saga 8.
 *   S8.G.main(M, o, cb): M = aturan satu permainan, o = opsi quest, cb({ win, ... }) | cb({ cancelled: true }).
 *   M.baru(o, acak) -> keadaan S · M.langkah(S, dt, I) memajukan permainan · M.gambar(S, c, L) menggambar · M.hud(S) -> [[label, 0..1 atau teks, warna?]] · M.bot(S) -> I, dipakai tes: tiap permainan wajib bisa dimenangkan.
 *   I = { x, y (satuan dunia), tekan, ketuk: [{x, y}], geser: [{x0, y0, x1, y1}], kiri, kanan, atas, bawah, aksi }. S.usai = 'menang' | 'kalah' mengakhiri.
 *   Dunia selalu selebar 100 satuan dan setinggi L.T (160 di HP). Di layar lebar dunianya di tengah, pemandangannya tetap memenuhi layar.
 *   Aturannya murni (tanpa DOM, tanpa Math.random), jadi bisa dimainkan program saat tes.
 * ===================================================================== */
S8.G = (function () {
  'use strict';
  var A = S8.alat || {}, cur = null, TAU = Math.PI * 2;
  function acak(s) { s = (s >>> 0) || 1; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function jepit(v, a, b) { return v < a ? a : v > b ? b : v; } function lerp(a, b, k) { return a + (b - a) * k; } function halus(k) { k = jepit(k, 0, 1); return k * k * (3 - 2 * k); }

  var GAYA = '.s8-main{position:absolute;inset:0;z-index:14;background:#0b1118;touch-action:none;-webkit-user-select:none;user-select:none}.s8-main canvas{position:absolute;inset:0;width:100%;height:100%;display:block}' +
    '.s8-hud{position:absolute;z-index:2;left:12px;right:104px;top:max(12px,env(safe-area-inset-top));display:grid;gap:6px;pointer-events:none;max-width:420px;box-sizing:border-box;padding:8px 10px;border-radius:12px;background:rgba(10,14,20,.46)}.s8-hud:empty{display:none}.s8-hud div{display:grid;grid-template-columns:72px 1fr;gap:8px;align-items:center;font:700 13px/1.2 Georgia,serif;color:#fff1cf;text-shadow:0 1px 4px #000}.s8-hud i{display:block;height:10px;border-radius:6px;background:rgba(0,0,0,.45);border:1px solid rgba(255,240,200,.4);overflow:hidden}.s8-hud i b{display:block;height:100%;border-radius:5px;background:linear-gradient(90deg,#e0a93a,#ffe9ad);transition:width .12s linear}.s8-hud span{font-variant-numeric:tabular-nums}' +
    '.s8-psn{position:absolute;z-index:2;left:24px;right:24px;top:24%;text-align:center;font:700 21px/1.3 Georgia,serif;color:#fff6dc;text-shadow:0 2px 12px #000,0 0 3px #000;opacity:0;transition:opacity .2s;pointer-events:none}.s8-psn.ada{opacity:1}' +
    '.s8-krt{position:absolute;z-index:4;inset:0;display:grid;place-items:center;padding:16px;background:rgba(6,10,14,.5)}.s8-krt>div{width:min(420px,100%);box-sizing:border-box;padding:18px;border-radius:16px;color:#3a2a18;background:linear-gradient(180deg,#fffaee,#f4e8ce);border:1px solid rgba(120,90,50,.5);box-shadow:0 12px 32px rgba(0,0,0,.45);font:400 16px/1.5 Georgia,serif;animation:s8naik .25s ease both}.s8-krt h3{margin:0 0 8px;font:700 20px/1.25 "Cinzel",Georgia,serif;color:#3a2410}.s8-krt p{margin:0 0 10px}.s8-krt .btn{min-height:48px;margin:0}' +
    '.s8-tbl{position:absolute;z-index:3;left:12px;right:12px;bottom:max(14px,env(safe-area-inset-bottom));display:flex;gap:12px;justify-content:center;flex-wrap:wrap}.s8-tbl button{flex:1 1 0;min-width:0;max-width:220px;min-height:64px;padding:8px 6px;border-radius:16px;border:1px solid rgba(255,233,173,.6);background:linear-gradient(180deg,rgba(74,48,24,.94),rgba(38,24,12,.96));color:#fff1cf;font:700 15px/1.2 Georgia,serif;cursor:pointer;touch-action:manipulation;box-shadow:0 4px 14px rgba(0,0,0,.4)}.s8-tbl button small{display:block;font:400 12.5px/1.25 Georgia,serif;color:#e6d3a4}.s8-tbl button:active{transform:scale(.96)}.s8-tbl button.nyala{border-color:#ffe9ad;box-shadow:0 0 18px rgba(255,220,130,.6)}.s8-tbl button[disabled]{opacity:.35}';
  function gaya() { if (document.getElementById('s8GayaMain')) return; var s = document.createElement('style'); s.id = 's8GayaMain'; s.textContent = GAYA; document.head.appendChild(s); }

  function main(M, o, cb) {
    if (cur) cur.tutup(null); gaya(); var host = o.host || document.body, el = document.createElement('div'); el.className = 's8-main'; el.setAttribute('role', 'application'); el.setAttribute('aria-label', o.judul || M.judul || 'Permainan');
    el.innerHTML = '<canvas></canvas><div class="s8-hud"></div><div class="s8-psn" role="status"></div>'; host.appendChild(el);
    var R = { el: el, o: o, W: 0, H: 0, L: null, jalan: false, mati: false, AC: null }, cv = el.querySelector('canvas'), c = cv.getContext('2d'), hud = el.querySelector('.s8-hud'), psn = el.querySelector('.s8-psn'), S = null, raf = 0, lalu = 0, t = 0, I = kosong(), jari = null, psnT = 0, kabar = '';
    cur = R; R.pal = null;
    function kosong() { return { x: 50, y: 120, tekan: false, ketuk: [], geser: [], kiri: false, kanan: false, atas: false, bawah: false, aksi: 0 }; }
    function ukur() {
      var dp = Math.min(window.devicePixelRatio || 1, 2); R.W = el.clientWidth || 360; R.H = el.clientHeight || 740; cv.width = Math.round(R.W * dp); cv.height = Math.round(R.H * dp); c.setTransform(dp, 0, 0, dp, 0, 0);
      var s = R.W / R.H < 0.72 ? R.W / 100 : R.H / 150; R.L = { W: R.W, H: R.H, s: s, ox: (R.W - 100 * s) / 2, T: R.H / s, kiri: -((R.W - 100 * s) / 2) / s, kanan: 100 + ((R.W - 100 * s) / 2) / s, t: 0 }; if (S) S.T = R.L.T;
    }
    function dunia(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left - R.L.ox) / R.L.s, y: (e.clientY - r.top) / R.L.s }; }
    function turun(e) { if (!R.jalan || e.target.closest('button')) return; e.preventDefault(); var p = dunia(e); jari = { id: e.pointerId, x: p.x, y: p.y, t: performance.now() }; I.x = p.x; I.y = p.y; I.tekan = true; I.ketuk.push(p); bunyikan(); try { el.setPointerCapture(e.pointerId); } catch (x) { } }
    function gerak(e) { if (!jari || e.pointerId !== jari.id) { if (R.jalan && e.pointerType === 'mouse' && M.ikutMouse) { var q = dunia(e); I.x = q.x; I.y = q.y; } return; } var p = dunia(e); if (Math.hypot(p.x - jari.x, p.y - jari.y) > 2) { I.geser.push({ x0: jari.x, y0: jari.y, x1: p.x, y1: p.y }); jari.x = p.x; jari.y = p.y; } I.x = p.x; I.y = p.y; }
    function naik(e) { if (jari && e.pointerId === jari.id) { jari = null; I.tekan = false; I.lepas = true; } }
    var TB = { ArrowLeft: 'kiri', ArrowRight: 'kanan', ArrowUp: 'atas', ArrowDown: 'bawah', a: 'kiri', d: 'kanan', w: 'atas', s: 'bawah', A: 'kiri', D: 'kanan' };
    function tuts(e) { var b = e.type === 'keydown'; if (TB[e.key]) { I[TB[e.key]] = b; if (b && !e.repeat) I['k_' + TB[e.key]] = 1; e.preventDefault(); } else if (e.key === ' ' && R.jalan) { if (b && !e.repeat) I.aksi++; I.spasi = b; e.preventDefault(); } }
    el.addEventListener('pointerdown', turun); el.addEventListener('pointermove', gerak); el.addEventListener('pointerup', naik); el.addEventListener('pointercancel', naik); window.addEventListener('keydown', tuts, true); window.addEventListener('keyup', tuts, true); window.addEventListener('resize', ukur);

    function bunyikan() { try { if (window.MTAudio && MTAudio.prefs && MTAudio.prefs().on === false) return null; R.AC = R.AC || new (window.AudioContext || window.webkitAudioContext)(); if (R.AC.state === 'suspended') R.AC.resume(); return R.AC; } catch (e) { return null; } }
    R.nada = function (f, d, g, j, f2) { var X = R.AC; if (!X) return; try { var n = X.currentTime, s = X.createOscillator(), a = X.createGain(); s.type = j || 'sine'; s.frequency.setValueAtTime(f, n); if (f2) s.frequency.exponentialRampToValueAtTime(f2, n + d); a.gain.setValueAtTime(0.0001, n); a.gain.exponentialRampToValueAtTime(g || 0.1, n + 0.012); a.gain.exponentialRampToValueAtTime(0.0001, n + d); s.connect(a); a.connect(X.destination); s.start(n); s.stop(n + d + 0.02); } catch (e) { } };
    R.getar = function (p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { } };
    R.pesan = function (x, ms) { kabar = x; psn.innerHTML = S8.kata(x); psn.classList.add('ada'); psnT = t + (ms || 1400) / 1000; };
    R.S = function () { return S; };
    var BUNYI = { baik: [660, 0.16, 0.1, 'triangle', 880], hebat: [880, 0.3, 0.12, 'triangle', 1320], buruk: [180, 0.25, 0.14, 'sawtooth', 110], tembak: [150, 0.28, 0.2, 'square', 50], kena: [90, 0.35, 0.22, 'sawtooth', 40], potong: [1200, 0.08, 0.1, 'square', 500], klik: [420, 0.05, 0.07, 'triangle'], angin: [300, 0.5, 0.05, 'sine', 520], lonceng: [1180, 0.9, 0.1, 'sine'] };
    function kejadian() { if (!S.ev || !S.ev.length) return; var e = S.ev.slice(); S.ev.length = 0; e.forEach(function (x) { if (x.b && BUNYI[x.b]) R.nada.apply(0, BUNYI[x.b]); if (x.g) R.getar(x.g); if (x.p) R.pesan(x.p, x.ms); if (x.goyang) R.goyang = Math.max(R.goyang || 0, x.goyang); if (x.tanya) tanya(x.tanya); }); }
    // pertanyaan di tengah permainan: waktu berhenti sampai dijawab
    function tanya(q) { R.jalan = false; kartu(q.judul, q.isi, q.pilihan.map(function (p) { return [p[1], function () { lepasKartu(); S.jawab = p[0]; if (M.jawab) M.jawab(S, p[0]); kejadian(); lalu = 0; if (S.usai) { S.pesanUsai = S.pesanUsai || (psn.classList.contains('ada') ? psn.textContent : ''); selesai(); } else R.jalan = true; }, p[2]]; })); }

    function kartu(j, isi, tb) { lepasKartu(); var k = document.createElement('div'); k.className = 's8-krt'; k.innerHTML = '<div><h3>' + j + '</h3><div>' + S8.kata(isi) + '</div><div class="s8-aksi"></div></div>'; tb.forEach(function (b) { var x = document.createElement('button'); x.type = 'button'; x.className = 'btn ' + (b[2] ? 'btn-gold' : 's8-tenang'); x.textContent = b[0]; x.onclick = function () { bunyikan(); b[1](); }; k.querySelector('.s8-aksi').appendChild(x); }); el.appendChild(k); var u = k.querySelector('.btn-gold'); if (u) try { u.focus({ preventScroll: true }); } catch (e) { } return k; }
    function lepasKartu() { var k = el.querySelector('.s8-krt'); if (k) k.remove(); } R.kartu = kartu;
    R.tombol = function (daftar, fn) { var w = el.querySelector('.s8-tbl'); if (w) w.remove(); if (!daftar) return null; w = document.createElement('div'); w.className = 's8-tbl'; daftar.forEach(function (d) { var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-k', d[0]); b.innerHTML = d[1] + (d[2] ? '<small>' + d[2] + '</small>' : ''); b.addEventListener('pointerdown', function (e) { e.stopPropagation(); bunyikan(); if (R.jalan && !b.disabled) fn(d[0], true); }); b.addEventListener('pointerup', function () { fn(d[0], false); }); b.addEventListener('pointerleave', function () { fn(d[0], false); }); b.addEventListener('click', function (e) { if (e.detail === 0 && R.jalan) { fn(d[0], true); fn(d[0], false); } }); w.appendChild(b); }); el.appendChild(w); return w; };

    function lukisHud() { var h = M.hud ? M.hud(S) : []; var s = h.map(function (x) { return '<div><span>' + x[0] + '</span>' + (typeof x[1] === 'number' ? '<i><b style="width:' + (jepit(x[1], 0, 1) * 100).toFixed(1) + '%' + (x[2] ? ';background:' + x[2] : '') + '"></b></i>' : '<span>' + x[1] + '</span>') + '</div>'; }).join(''); if (hud._s !== s) { hud._s = s; hud.innerHTML = s; } }
    function bingkai(ts) {
      if (R.mati) return; raf = requestAnimationFrame(bingkai); if (document.hidden) { lalu = 0; return; } var dt = lalu ? Math.min(0.05, (ts - lalu) / 1000) : 0.016; lalu = ts; t += dt;
      if (R.jalan && S && !S.usai) { S.T = R.L.T; var J = R.otomatis && M.bot ? Object.assign(kosong(), M.bot(S)) : I; for (var u = 0; u < (R.cepat || 1) && !S.usai; u++) M.langkah(S, dt, J); I.ketuk.length = 0; I.geser.length = 0; I.aksi = 0; I.lepas = false; I.k_kiri = I.k_kanan = I.k_atas = I.k_bawah = 0; kejadian(); if (S.usai) selesai(); }
      if (psnT && t > psnT) { psnT = 0; psn.classList.remove('ada'); }
      R.L.t = t; R.L.dt = dt; c.save(); if (R.goyang > 0.05 && !A.tenang()) { c.translate((Math.sin(t * 91) * R.goyang), (Math.cos(t * 77) * R.goyang)); R.goyang *= 0.88; } M.gambar(S, c, R.L, R); c.restore(); lukisHud();
    }
    function selesai() {
      R.jalan = false; var m = S.usai === 'menang'; if (M.saatUsai) M.saatUsai(S, R); if (m) [392, 494, 587, 784].forEach(function (f, i) { setTimeout(function () { R.nada(f, 0.55, 0.09, 'triangle'); }, i * 110); }); else R.nada(160, 0.7, 0.14, 'sawtooth', 70);
      R.pesan(S.pesanUsai || (m ? (o.menang || 'Berhasil!') : (o.gagalTeks || 'Belum berhasil')), 2600); setTimeout(function () { R.tutup(Object.assign({ win: m }, S.hasil || {})); }, m ? 1900 : 1700);
    }
    R.tutup = function (x) { if (R.mati) return; R.mati = true; if (cur === R) cur = null; cancelAnimationFrame(raf); window.removeEventListener('keydown', tuts, true); window.removeEventListener('keyup', tuts, true); window.removeEventListener('resize', ukur); try { if (R.AC) R.AC.close(); } catch (e) { } el.remove(); tahan(false); if (x && cb) cb(x); };
    ukur(); S = M.baru(o, acak((o.n || 1) * 7919 + (o.gagal || 0) * 104729 + 17), R.L.T); S.T = R.L.T; S.ev = S.ev || []; if (M.pasang) M.pasang(S, R, I); tahan(true); raf = requestAnimationFrame(bingkai);
    kartu(o.judul || M.judul, '<p>' + (o.cara || M.cara) + '</p>' + ((o.gagal || 0) >= 2 ? '<p><em>Kali ini sedikit lebih longgar.</em></p>' : ''), [['Nanti dulu', function () { R.tutup({ cancelled: true }); }], [o.mulai || 'Mulai', function () { lepasKartu(); R.jalan = true; lalu = 0; if (M.mulai) M.mulai(S, R); }, 1]]);
    return R;
  }
  // pemandangan permainan utama dan panggung berhenti digambar selama kanvas permainan menutupnya
  function tahan(b) { try { if (b) window.MT_SCENE_HOLD = true; else window.MT_SCENE_HOLD = false; } catch (e) { } }

  /* ---------- gambar bersama ---------- */
  var ST = {};
  function suasana(benih) { return ST[benih] || (ST[benih] = { clouds: MTSky.makeClouds(MTUtil.rng(benih + 1), 5), glit: MTSky.makeGlitter(MTUtil.rng(benih + 2)) }); }
  /** Langit dan laut memenuhi layar. hy = cakrawala dalam satuan dunia. Mengembalikan palet. */
  function laut(c, L, o) {
    o = o || {}; var hy = (o.hy || 44) * L.s, st = suasana(o.benih || 8100), p = MTSky.palette(o.jam == null ? 0.3 : o.jam, o.cuaca || null, o.mood || null);
    MTSky.paintSky(c, L.W, hy, p, L.t, null); c.save(); c.globalAlpha = o.awan == null ? 0.85 : o.awan; if (o.awan !== 0) MTSky.paintClouds(c, L.W, hy, p, st.clouds, (L.dt || 0.016) * 1000, o.angin == null ? 0.4 : o.angin); c.restore();
    MTSky.paintSea(c, L.W, L.H, hy, p, L.t, { glitter: st.glit, rough: o.ombak == null ? 0.35 : o.ombak, drift: o.arus || 0 }); return p;
  }
  function X(L, x) { return L.ox + x * L.s; }
  function masuk(c, L) { c.translate(L.ox, 0); c.scale(L.s, L.s); }
  function cahaya(c, x, y, r, w, a) { var g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(' + w + ',' + a + ')'); g.addColorStop(1, 'rgba(' + w + ',0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  var SEMUA = {};
  function kapal(jenis) {   // dari MTShip; disimpan supaya tidak dihitung tiap gambar
    if (SEMUA[jenis]) return SEMUA[jenis]; var v; try {
      if (jenis === 'aku') return MTShip.fromVisual(shipVisual_());
      v = MTShip.fromVisual({ look: { gull: { hull: '#8a5a34', trim: '#d8b070', sail: '#f5ecd6', flag: '#3f6f86' }, penambat: { hull: '#5a6268', trim: '#aab4ba', sail: '#c9d0d4', flag: '#e8ecee', emblemColor: '#5a6268' }, diam: { hull: '#6a4a30', trim: '#9a7a50', sail: '#d8cbb0', flag: '#7a4030' }, perompak: { hull: '#2b1d16', trim: '#7a6440', sail: '#4d4843', flag: '#111111' }, tony: { hull: '#3a4248', trim: '#7a868c', sail: '#7d878c', flag: '#20262a' } }[jenis], tier: jenis === 'gull' ? 1 : jenis === 'penambat' ? 3 : 2 });
    } catch (e) { v = {}; } return (SEMUA[jenis] = v);
  }
  function lukisKapal(c, jenis, x, y, s, arah, t, ubah) { var o = Object.assign({}, kapal(jenis), { dir: arah, t: t, moving: 1 }, ubah || {}); try { MTShip.draw(c, x, y, s, o); } catch (e) { } }
  function teks(c, s, x, y, u, w, rata) { c.font = '700 ' + u + 'px Georgia,serif'; c.textAlign = rata || 'center'; c.lineWidth = u * 0.22; c.strokeStyle = 'rgba(8,6,4,.8)'; c.lineJoin = 'round'; c.strokeText(s, x, y); c.fillStyle = w || '#fff1cf'; c.fillText(s, x, y); }

  return { main: main, acak: acak, jepit: jepit, lerp: lerp, halus: halus, TAU: TAU, laut: laut, X: X, masuk: masuk, cahaya: cahaya, lukisKapal: lukisKapal, teks: teks, kini: function () { return cur; },
    berhenti: function () { if (cur) cur.tutup(null); },
    daftar: function (nama, M) { var x = {}; x[nama] = function (o, cb) { main(M, o, cb); }; S8.tambah({ mesin: x }); S8.ATURAN = S8.ATURAN || {}; S8.ATURAN[nama] = M; } };
})();
