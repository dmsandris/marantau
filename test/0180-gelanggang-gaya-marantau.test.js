// Panggung Terakhir · G3b Gaya Marantau (17 Des 2026): tampilan Gelanggang (laga Jhonpeace) harus bergaya Marantau: kayu jati + kuningan + perkamen,
// huruf Pirata One / Cinzel / EB Garamond (bukan huruf sistem), tombol bergambar SVG (bukan tanda dingbat), dan tata letak HUD tidak saling menimpa
// (jarak antar kartu 12 px, simetris, aman di HP 360 px, HP landscape, notch, dan PC). Tidak menguji mekanik: hanya gaya dan tata letak.
// Tanpa acak, tanpa jam nyata, tanpa urutan antar tes.
const fs = require('fs'), path = require('path'), vm = require('vm');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const src = (n) => fs.readFileSync(path.join(__dirname, '..', 'web', 'src', n + '.html'), 'utf8');
const skrip = (n) => { const m = src(n).match(/<script>([\s\S]*)<\/script>/); assert(m, n + ' punya blok script'); return m[1]; };
const g = src('Gelanggang'), fx = src('GelanggangFx'), css = src('Stylesheet');

// ---- (1) sumber: tidak ada huruf sistem, warna dingin lama, atau tanda dingbat sebagai kontrol ----
for (const [nama, teks] of [['Gelanggang', g], ['GelanggangFx', fx]]) {
  assert(!/system-ui|-apple-system|Arial|Helvetica|monospace|[^-]sans-serif/i.test(teks), nama + ': tidak memakai huruf sistem');
  const lama = ['#4a6272', '#12303f', '#0b1a24', '#1b6e5a', '#2fa88a', '#284050', '#8aa2b2'];
  for (const w of lama) assert(!teks.includes(w), nama + ': tak ada warna biru dingin lama ' + w);
  // tanda dingbat sebagai kontrol diganti gambar SVG; dirangkai dari kode agar berkas tes ini tetap ASCII
  const dingbat = [0x25c4, 0x25ba, 0x25b2, 0x25bc, 0x26a1, 0x25c8, 0x3a8, 0x266a, 0x2715, 0x2713, 0x2717].map((c) => String.fromCharCode(c));
  for (const d of dingbat) assert(!teks.includes(d), nama + ': kontrol tidak memakai tanda dingbat U+' + d.charCodeAt(0).toString(16));
  // setiap pengaturan huruf kanvas lewat fn() / fnt() (tiga keluarga Marantau)
  const bebas = (teks.match(/\.font\s*=\s*[^;]+;/g) || []).filter((a) => !/\bfnt?\(/.test(a) || /['"][^'"]*\d\s*px/.test(a));    // setiap RHS memakai fn()/fnt() (boleh bercabang ?:) dan tanpa string huruf mentah
  assert(bebas.length === 0, nama + ': semua ctx.font lewat fn()/fnt(): ' + bebas.slice(0, 3).join(' | '));
}
assert(!/system-ui/.test(g) && !/system-ui/.test(fx), 'tidak ada system-ui');
for (const fam of ['Pirata One', 'Cinzel', 'EB Garamond']) {
  assert(new RegExp('@font-face[^}]*font-family:\\s*[\'"]?' + fam).test(css), 'Stylesheet memuat huruf ' + fam);
  assert(fx.includes('"' + fam + '"'), 'GelanggangFx memakai ' + fam);
}
assert(/var\(--font-body/.test(g) && /var\(--font-title/.test(g) && /var\(--brass-/.test(g) && /var\(--parch-/.test(g), 'gaya DOM memakai token Marantau (huruf, kuningan, perkamen)');
assert(/<svg viewBox="0 0 24 24">/.test(g) && /gel-x/.test(g), 'tombol tutup dan suara bergambar SVG');

// ---- (2) tata letak HUD: fungsi murni tataHud, diuji di banyak ukuran layar ----
const m = g.match(/var PW = 184, PH = 72;[^\n]*\n[\s\S]*?function tataHud[\s\S]*?\n  \}\n/); assert(m, 'tataHud ditemukan');
const sb = {}; vm.createContext(sb); vm.runInContext(m[0] + '\n;globalThis.api = { tata: tataHud, PW: PW, PH: PH };', sb);
const { tata, PW, PH } = sb.api;
const ukuran = [
  ['HP 360x640', 360, 640, { l: 0, r: 0, t: 0, b: 0 }], ['HP 375x812 berponi', 375, 812, { l: 0, r: 0, t: 47, b: 34 }], ['HP 412x915', 412, 915, { l: 0, r: 0, t: 0, b: 0 }],
  ['HP landscape 640x360', 640, 360, { l: 0, r: 0, t: 0, b: 0 }], ['HP landscape 844x390 berponi', 844, 390, { l: 47, r: 47, t: 0, b: 21 }], ['HP landscape 740x360', 740, 360, { l: 0, r: 0, t: 0, b: 0 }],
  ['tablet 768x1024', 768, 1024, { l: 0, r: 0, t: 0, b: 0 }], ['PC 1280x720', 1280, 720, { l: 0, r: 0, t: 0, b: 0 }], ['PC 2560x1440', 2560, 1440, { l: 0, r: 0, t: 0, b: 0 }],
];
const pisah = (a, b, jarak, nama) => assert(a.x + a.w + jarak <= b.x || b.x + b.w + jarak <= a.x || a.y + a.h + jarak <= b.y || b.y + b.h + jarak <= a.y, nama + ': kartu tidak boleh menempel (jarak >= ' + jarak + ' px): ' + JSON.stringify([a, b]));
for (const [nama, W, H, ap] of ukuran) for (const jd of [true, false]) for (const pb of [true, false]) {
  const L = tata(W, H, ap, jd, pb), id = nama + (jd ? ' · Jhonpeace' : ' · duel biasa') + (pb ? ' · bagian' : ''), land = H <= 520;
  assert(L.panel.w === PW && L.panel.h === PH, id + ': ukuran panel kapten tetap');
  assert(L.panel.x >= 10 + ap.l && L.panel.y >= 8 + ap.t, id + ': panel di dalam area aman (margin kiri dan atas)');
  if (!jd) { assert(L.plakat === null && L.mm === null, id + ': duel biasa tanpa plakat Jhonpeace dan minimap'); assert(L.pita.y >= L.panel.y + PH + 12, id + ': pita di bawah panel'); continue; }
  const pl = L.plakat, mm = L.mm, tombolBawah = ap.t + 8 + 38, tombolKiri = W - ap.r - 54 - 38;                  // tepi kiri tombol suara (right: 54px, lebar 38px)
  assert(pl.x >= 10 + ap.l && pl.x + pl.w + 12 <= tombolKiri, id + ': plakat Jhonpeace tidak menimpa tombol suara/tutup: ' + JSON.stringify(pl));
  assert(pl.w >= 200, id + ': plakat cukup lebar untuk nama, fase, persen: ' + pl.w);
  assert(mm.x + mm.w <= W - 8 - ap.r && mm.y + mm.h + 8 <= H, id + ': minimap di dalam layar');
  assert(mm.y >= tombolBawah + 12, id + ': minimap di bawah tombol suara/tutup dengan jarak 12 px: ' + mm.y);
  pisah(pl, { x: L.panel.x, y: L.panel.y, w: PW, h: PH }, 12, id + ' plakat vs panel'); pisah(pl, mm, 12, id + ' plakat vs minimap');
  assert(pl.y + pl.h + pl.bagian + 12 <= L.panel.y && pl.y + pl.h + pl.bagian + 12 <= mm.y, id + ': panel dan minimap di bawah plakat beserta bilah bagian dengan jarak 12 px');
  pisah(L.panel, mm, 12, id + ' panel vs minimap');
  if (land) {
    assert(mm.w === 80, id + ': minimap 80 px di HP landscape');
    const kiri = L.pita.cx - L.pita.maks / 2, kanan = L.pita.cx + L.pita.maks / 2;
    assert(kiri >= L.panel.x + PW + 12 - 0.5 && kanan <= mm.x - 12 + 0.5, id + ': pita pengumuman di celah antara panel dan minimap (jarak 12 px): ' + JSON.stringify(L.pita));
    assert(L.pita.maks >= 240, id + ': celah cukup lebar untuk pita: ' + L.pita.maks);
    assert(L.pita.y >= pl.y + pl.h + pl.bagian + 12, id + ': pita di bawah plakat');
    assert(L.pita.y + 3 * 34 + 12 <= H - 12 - 46, id + ': tiga pita tidak menyentuh deretan tombol skill di tengah bawah');
  } else {
    assert(L.pita.y >= Math.max(L.panel.y + PH, mm.y + mm.w) + 12, id + ': pita di bawah panel dan minimap dengan jarak 12 px: ' + L.pita.y);
    assert(L.pita.cx === W / 2 && L.pita.maks <= W - 24 && L.pita.maks >= Math.min(380, W - 24), id + ': pita di tengah layar, margin 12 px');
  }
}

// ---- (3) gambar: pita/plak/bilah/minimap/pilar/peti memakai hanya huruf Marantau, pita tidak melebihi lebar maksimum ----
const rekam = () => {
  const P = { fonts: new Set(), teks: [], tepi: [], awal: [], n: 0 }, grad = { addColorStop() { } }, simpan = {};
  const ukPx = () => { const mm = /(\d+(?:\.\d+)?)px/.exec(simpan.font || ''); return mm ? parseFloat(mm[1]) : 10; };
  const ctx = new Proxy(simpan, {
    get(t, k) {
      if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => grad;
      if (k === 'createPattern') return () => ({});
      if (k === 'measureText') return (s) => ({ width: String(s).length * ukPx() * 0.52 });
      if (k === 'fillText' || k === 'strokeText') return (s, x, y) => { P.n++; if (k === 'fillText') P.teks.push({ s: String(s), x, y, px: ukPx(), font: t.font, w: String(s).length * ukPx() * 0.52 }); };
      if (k === 'arcTo') return (x1) => { P.n++; P.tepi.push(x1); };
      if (k === 'moveTo') return (x1) => { P.n++; P.awal.push(x1); };
      if (k in t) return t[k];
      return () => { P.n++; };
    },
    set(t, k, v) { if (k === 'font') P.fonts.add(v); t[k] = v; return true; },
  });
  return { ctx, P };
};
const jam = { t: 1000000 }, M = Object.create(Math); { let b = 4242; M.random = () => { b = (b * 1664525 + 1013904223) >>> 0; return b / 4294967296; }; }
const dunia = { document: { createElement: () => ({ width: 0, height: 0, getContext: () => rekam().ctx }), fonts: { load: () => ({ catch() { } }) } }, Math: M, console, Date: { now: () => jam.t }, Float32Array, Uint8Array, Array, Object, JSON, Number, String, parseInt, parseFloat, isNaN, isFinite,
  localStorage: { getItem: () => null, setItem() { } }, setTimeout: () => 0, clearTimeout: () => 0 };
dunia.window = dunia; vm.createContext(dunia);
vm.runInContext(skrip('GelanggangCore'), dunia); vm.runInContext(skrip('GelanggangFx'), dunia);
const FX = dunia.MTGelFx, keluarga = ['"Pirata One"', '"Cinzel"', '"EB Garamond"'];
assert(FX.G && FX.G.teak9 === '#170e09' && FX.G.brass5 === '#d3a342' && FX.G.parch1 === '#f4e7c8', 'palet Fx sama dengan token Marantau (kayu jati, kuningan, perkamen)');
for (const fam of ['judul', 'title', 'body']) assert(keluarga.some((k) => FX.FF[fam].startsWith(k)), 'keluarga huruf ' + fam + ' dimulai dari huruf Marantau: ' + FX.FF[fam]);

const banner = ['Panggung dibuka. Jhonpeace belum bisa dilukai.', 'SOROTAN PADAMU \u00b7 12 dtk', 'SOROTAN PADAMU \u00b7 12 dtk \u00b7 Oper (O)', 'SALVO SERENTAK 5 \u00b7 berlindung di balik pilar', 'Jhonpeace murka \u00b7 hindari api spiral', 'RENTAN \u00b7 Serang sekarang \u00b7 12 dtk', 'DI LUAR TIRAI \u00b7 Masuk ke zona aman', 'KAPAL TENGGELAM \u00b7 Menonton sampai laga selesai', 'Koneksi tersendat\u2026'];
for (const [lebar, maks, cx] of [[360, 336, 180], [640, 334, 373], [1280, 380, 640]]) for (const besar of [false, true]) for (const t of banner) {
  const { ctx, P } = rekam(); const tinggi = FX.pita(ctx, lebar, 100, t, FX.G.brass5, { besar, cx, maks });
  const kiri = P.awal[0] - 6, kanan = P.tepi[0];                                   // plak pertama: moveTo(x + r) dan arcTo(x + w) dengan r = 6
  assert(tinggi >= 24 && tinggi <= 40, 'pita punya tinggi wajar: ' + tinggi);
  assert(P.teks.length >= 1 && P.teks.every((x) => x.px >= 9), 'pita: huruf tidak lebih kecil dari 9 px: ' + t);
  assert(kanan - kiri <= maks + 0.5 && Math.abs((kiri + kanan) / 2 - cx) <= 1, 'pita "' + t + '" (' + lebar + ' px, maks ' + maks + ') di tengah dan tidak melebihi lebar maksimum: ' + kiri + '..' + kanan);
  assert(P.teks.every((x) => x.x >= kiri && x.x + x.w <= kanan), 'pita "' + t + '": teks berada di dalam papan (kiri ' + kiri + ', kanan ' + kanan + '): ' + JSON.stringify(P.teks.map((x) => [x.x, x.w])));
  assert(P.teks.every((x) => /Cinzel|EB Garamond/.test(x.font)), 'pita hanya memakai Cinzel dan EB Garamond');
}
// satu frame penuh elemen Fx baru: semua huruf berasal dari tiga keluarga Marantau
{
  const { ctx, P } = rekam(), ships = [{ slot: 1, x: -120, y: 60, h: 0.4, v: 20, hp: 6000, hpMaks: 6000, hidup: true, jenis: 'kapten', r: 14, tim: 0, nama: 'K1', peran: null, look: null },
    { slot: 900, x: 20, y: 0, h: 1, v: 20, hp: 50000, hpMaks: 80000, hidup: true, jenis: 'boss', r: 34, tim: 1, nama: 'Jhonpeace', peran: null, look: null }];
  const v = { ships, bullets: [], me: ships[0], jd: { z: 800, zm: 600, ph: [100, 100, 100, 100, 100, 100, 100, 100], so: 0, pt: [] }, kunci: 1 };
  FX.mulai({ ships, you: 1 }); FX.langkah(jam.t, v, 1, 0);
  FX.plak(ctx, 10, 10, 184, 72); FX.bilah(ctx, 20, 40, 150, 8, 0.7, '#46a862', '#8dd69a', { tanda: [0.35, 0.65] });
  FX.pilar(ctx, v.jd, [100, 40, 0, 100, 100, 100, 100, 100], 0.2); FX.peti(ctx, { x: 10, y: 10, t: 1 }, 0.2); FX.minimap(ctx, 250, 54, 96, v, 1, 0.6, 0, 0, 360, 640);
  jam.t += 900; FX.kejadian(['j', 'sk', 1, 1], 0); FX.lapisanLayar(ctx, 360, 640, jam.t);
  assert(P.n > 150, 'elemen Fx baru benar-benar menggambar: ' + P.n);
  for (const f of P.fonts) assert(keluarga.some((k) => f.includes(k)) && !/system-ui|sans-serif|Arial|Helvetica/.test(f), 'huruf kanvas berasal dari Marantau: ' + f);
}
console.log('0180 gaya Marantau (Gelanggang): semua pemeriksaan lulus');
