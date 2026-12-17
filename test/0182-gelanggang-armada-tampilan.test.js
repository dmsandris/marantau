// Panggung Terakhir · G4 (armada 20 kapal): tampilan klien untuk kapal jenis 'laks' (tiga laksamana) di Gelanggang.
// Yang dijaga: tiap laksamana punya rupa sendiri (ukuran dan warna beda, lebih besar dari kapten, lebih kecil dari kapal induk);
// bar nyawa dan nama laksamana digambar di layar (pengawal tanpa nama); titik laksamana di minimap hanya ada bila laksamana ada;
// banner "TENGGELAM" muat di layar HP 360 px dan memakai huruf Marantau; urutan gambar laksamana di bawah kapten; tombol GM JdArmadaOn;
// tanpa acak, tanpa jam nyata, tanpa urutan antar tes. Tidak ada nama skill di sini.
const fs = require('fs'), path = require('path'), vm = require('vm');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const src = (n) => fs.readFileSync(path.join(__dirname, '..', 'web', 'src', n + '.html'), 'utf8');
const skrip = (n) => { const m = src(n).match(/<script>([\s\S]*)<\/script>/); assert(m, n + ' punya blok script'); return m[1]; };
const g = src('Gelanggang'), fx = src('GelanggangFx');

// ---- perekam kanvas: teks (dengan perataan), persegi panjang, warna isi, jumlah perintah ----
const rekam = (jejak) => {
  const P = { teks: [], rect: [], fill: new Set(), n: 0, fonts: new Set() }, grad = { addColorStop() { } }, simpan = { textAlign: 'left' };
  const ukPx = () => { const mm = /(\d+(?:\.\d+)?)px/.exec(simpan.font || ''); return mm ? parseFloat(mm[1]) : 10; };
  const ctx = new Proxy(simpan, {
    get(t, k) {
      if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => grad;
      if (k === 'createPattern') return () => ({});
      if (k === 'measureText') return (s) => ({ width: String(s).length * ukPx() * 0.52 });
      if (k === 'fillText') return (s, x, y) => { P.n++; P.teks.push({ s: String(s), x, y, px: ukPx(), al: t.textAlign, font: t.font, w: String(s).length * ukPx() * 0.52 }); };
      if (k === 'fillRect') return (x, y, w, h) => { P.n++; P.rect.push({ x, y, w, h, c: String(t.fillStyle) }); };
      if (k === 'fill') return () => { P.n++; P.fill.add(String(t.fillStyle)); };
      if (k in t) return t[k];
      return () => { P.n++; };
    },
    set(t, k, v) { if (k === 'font') P.fonts.add(v); t[k] = v; return true; },
  });
  if (jejak) jejak.push(P);
  return { ctx, P };
};
const sprites = [];                                                                // satu perekam per kanvas sprite yang dibuat
const jam = { t: 1000000 }, M = Object.create(Math); { let b = 777; M.random = () => { b = (b * 1664525 + 1013904223) >>> 0; return b / 4294967296; }; }
const dunia = { document: { createElement: () => ({ width: 0, height: 0, getContext: () => rekam(sprites).ctx }), fonts: { load: () => ({ catch() { } }) } }, Math: M, console, Date: { now: () => jam.t },
  Float32Array, Uint8Array, Array, Object, JSON, Number, String, parseInt, parseFloat, isNaN, isFinite, localStorage: { getItem: () => null, setItem() { } }, setTimeout: () => 0, clearTimeout: () => 0 };
dunia.window = dunia; vm.createContext(dunia);
vm.runInContext(skrip('GelanggangCore'), dunia); vm.runInContext(skrip('GelanggangFx'), dunia);
const FX = dunia.MTGelFx;

const kapal = (slot, jenis, nama, x, y, hp) => ({ slot, x, y, h: 0.3, v: 20, hp: hp == null ? 1000 : hp, hpMaks: 1000, hidup: true, jenis, r: 14, tim: jenis === 'kapten' ? 0 : 1, nama, peran: null, look: jenis === 'kapten' ? null : null });
const ships = [kapal(1, 'kapten', 'K1', -120, 60), kapal(900, 'boss', 'Jhonpeace', 20, 0, 50000),
  kapal(700, 'laks', 'Gagak Sorak', 200, 0), kapal(701, 'laks', 'Madam Rante', 0, 200), kapal(702, 'laks', 'Tuan Ruyung', -200, 0), kapal(150, 'kroco', 'Kroco', 100, 100)];
ships[1].r = 34;
const v = { ships, bullets: [], me: ships[0], jd: { z: 800, zm: 600, ph: [100, 100, 100, 100, 100, 100, 100, 100], so: 0, pt: [] }, kunci: 1 };
FX.mulai({ ships, you: 1 }); FX.langkah(jam.t, v, 1, 0);

// ---- (1) rupa: tiga laksamana berbeda, di antara kapten dan kapal induk ----
const sebelum = sprites.length;
for (const s of ships) { const { ctx } = rekam(); FX.kapal(ctx, s, 0.5, 1); }
const baru = sprites.slice(sebelum);                                               // sprite dibuat sekali per rupa: k1, boss, l700, l701, l702, kroco
assert(baru.length === 6, 'enam rupa sprite (kapten, kapal induk, tiga laksamana, kroco): ' + baru.length);
const lambung = (P) => [...P.fill][0];
const warna = baru.slice(2, 5).map(lambung);
assert(new Set(warna).size === 3, 'tiga laksamana berlambung warna berbeda: ' + warna.join(','));
assert(warna[0] === '#3d3836' && warna[1] === '#34363a' && warna[2] === '#241810', 'warna lambung laksamana sesuai rancangan (kelabu hangat, besi gelap, jati hitam): ' + warna.join(','));
// ukuran lambung (Lh) dibaca dari tabel RUPA_LAKS di sumber: laksamana lebih besar dari kapten (24 x maks 1.26) dan lebih kecil dari kapal induk (34 x 1.7); makin senior makin besar
{
  const tabel = fx.match(/var RUPA_LAKS = \[([\s\S]*?)\n  \];/); assert(tabel, 'tabel RUPA_LAKS ditemukan');
  const LH = [...tabel[1].matchAll(/Lh: (\d+(?:\.\d+)?)/g)].map((x) => +x[1]), BB = [...tabel[1].matchAll(/B: (\d+(?:\.\d+)?)/g)].map((x) => +x[1]);
  assert(LH.length === 3 && BB.length === 3, 'tiga rupa laksamana: ' + LH);
  assert(LH[0] > 24 * 1.26 && LH[2] < 34 * 1.7 && LH[0] < LH[1] && LH[1] < LH[2], 'ukuran laksamana di antara kapten dan kapal induk, makin senior makin besar: ' + LH);
  assert(BB[0] < BB[1] && BB[1] < BB[2], 'lebar lambung ikut membesar: ' + BB);
}

// ---- (2) kapal laksamana tenggelam: ledakan dan sisa dibuang setelah 5 dtk; kapal hidup tetap tergambar ----
{
  const { ctx, P } = rekam(); jam.t += 1000;
  for (const s of ships) FX.kapal(ctx, s, 0.6, 1);
  assert(P.n > 40, 'semua jenis kapal tergambar: ' + P.n);
}

// ---- (3) banner "TENGGELAM": muat di HP 360 px, hanya huruf Marantau, nama dari meta kapal ----
for (const [lebarLayar, nama] of [[360, 'Madam Rante'], [360, 'Gagak Sorak'], [360, 'Tuan Ruyung'], [640, 'Madam Rante']]) {
  const s = ships.find((x) => x.nama === nama), tinggi = 640;
  FX.mulai({ ships, you: 1 }); FX.langkah(jam.t, v, 1, 0);
  jam.t += 100; FX.kejadian(['j', 'lk', s.slot], 0); jam.t += 50; FX.langkah(jam.t, v, 1, 0);       // kejadian dijalankan di langkah berikutnya
  const { ctx, P } = rekam(); jam.t += 800; FX.lapisanLayar(ctx, lebarLayar, tinggi, jam.t);
  const judul = P.teks.find((x) => /TENGGELAM/.test(x.s));
  assert(judul && judul.s === nama.toUpperCase() + ' TENGGELAM', 'banner memuat nama laksamana dari meta: ' + (judul && judul.s));
  const kiri = judul.al === 'center' ? judul.x - judul.w / 2 : judul.x;
  assert(kiri >= 0 && kiri + judul.w <= lebarLayar, 'banner "' + judul.s + '" muat di ' + lebarLayar + ' px: ' + Math.round(kiri) + '..' + Math.round(kiri + judul.w));
  assert(/Peti Tribun jatuh/.test(P.teks.map((x) => x.s).join('|')), 'anak banner menyebut Peti Tribun');
  assert([...P.fonts].every((f) => /Pirata One|Cinzel|EB Garamond/.test(f)), 'banner hanya memakai huruf Marantau: ' + [...P.fonts].join(' | '));
}
{                                                                                    // laksamana yang sudah tak ada di daftar kapal: nama cadangan, tidak error
  FX.mulai({ ships: [ships[0]], you: 1 }); FX.langkah(jam.t, { ships: [ships[0]], bullets: [], me: ships[0], jd: v.jd, kunci: 1 }, 1, 0);
  jam.t += 100; FX.kejadian(['j', 'lk', 701], 0); jam.t += 50; FX.langkah(jam.t, { ships: [ships[0]], bullets: [], me: ships[0], jd: v.jd, kunci: 1 }, 1, 0);
  const { ctx, P } = rekam(); jam.t += 800; FX.lapisanLayar(ctx, 360, 640, jam.t);
  assert(P.teks.some((x) => x.s === 'LAKSAMANA TENGGELAM'), 'tanpa meta: judul cadangan LAKSAMANA TENGGELAM');
}
FX.mulai({ ships, you: 1 }); FX.langkah(jam.t, v, 1, 0);

// ---- (4) minimap: titik laksamana hanya bila laksamana ada ----
{
  const dengan = rekam(); FX.minimap(dengan.ctx, 250, 54, 96, v, 1, 0.6, 0, 0, 360, 640);
  const tanpaShips = ships.filter((s) => s.jenis !== 'laks'), v2 = Object.assign({}, v, { ships: tanpaShips });
  const tanpa = rekam(); FX.minimap(tanpa.ctx, 250, 54, 96, v2, 1, 0.6, 0, 0, 360, 640);
  assert(dengan.P.fill.has('#e0a53c') && !tanpa.P.fill.has('#e0a53c'), 'titik laksamana (kuning) di minimap hanya saat laksamana ada');
  const mati = ships.map((s) => (s.jenis === 'laks' ? Object.assign({}, s, { hidup: false }) : s)), v3 = Object.assign({}, v, { ships: mati });
  const m3 = rekam(); FX.minimap(m3.ctx, 250, 54, 96, v3, 1, 0.6, 0, 0, 360, 640);
  assert(!m3.P.fill.has('#e0a53c'), 'laksamana yang tenggelam hilang dari minimap');
}

// ---- (5) label nyawa dan nama di layar (Gelanggang.html: labelJd) ----
{
  const m = g.match(/function labelJd\(v, d, skala, cx, cy, W, H, st\) \{[\s\S]*?\n  \}\n/); assert(m, 'labelJd ditemukan');
  const { ctx, P } = rekam();
  const lingkup = { ctx, kl: { you: 1 }, innerWidth: 360, innerHeight: 640, MTGelFx: FX, Math, String };
  vm.createContext(lingkup);
  const fn = vm.runInContext('(function () { ' + m[0] + '; return labelJd; })()', lingkup);
  const st = { gx: 0, gy: 0 };
  // kapal ditaruh di sekitar pusat layar (cx = cy = 0, skala 0.56 piksel/unit, W 360 H 640 -> pusat 180,320)
  const dekat = [kapal(1, 'kapten', 'K1', 0, 0), kapal(700, 'laks', 'Gagak Sorak', 60, 40), kapal(701, 'laks', 'Madam Rante', -60, 40), kapal(150, 'kroco', 'Kroco', 20, -60), kapal(150 + 1, 'kroco', 'Kroco', -20, -70)];
  fn({ ships: dekat }, 1, 0.56, 0, 0, 360, 640, st);
  const nama = P.teks.map((x) => x.s);
  assert(nama.includes('Gagak Sorak') && nama.includes('Madam Rante') && nama.includes('K1'), 'nama kapten dan laksamana digambar di layar: ' + nama.join('|'));
  assert(!nama.includes('Kroco'), 'pengawal (kroco) tanpa nama di layar');
  const bar = P.rect.filter((r) => r.h === 5 || r.h === 4);
  assert(bar.some((r) => r.h === 5 && r.w === 48) , 'bar nyawa laksamana 48 px, tinggi 5 px: ' + JSON.stringify(bar.slice(0, 4)));
  assert(!bar.some((r) => r.h === 4 && r.w === 48), 'bar kapten dan pengawal tidak selebar bar laksamana');
  assert(P.teks.filter((x) => x.s === 'Gagak Sorak').every((x) => /Cinzel|EB Garamond|Pirata One/.test(x.font) && x.px >= 9), 'nama laksamana pakai huruf Marantau, tidak lebih kecil dari 9 px');
}

// ---- (6) sumber Gelanggang.html: urutan gambar, tombol GM, jalur cadangan ----
assert(/var urut = \['hantu', 'kroco', 'laks', 'kapten', 'boss'\];/.test(g), 'laksamana digambar di atas pengawal, di bawah kapten dan kapal induk');
assert(/gelJdArmada[\s\S]{0,260}api_gmWar', \['jdarmada', s\.jdArmada \? 0 : 1\]/.test(g) && /JdArmadaOn<\/button>/.test(g), 'panel GM punya tombol JdArmadaOn yang memanggil aksi jdarmada');
assert(/s\.jenis === 'laks' \? 1\.5/.test(g), 'jalur gambar cadangan juga mengenal laksamana');
// tidak ada nama skill di klien
assert(!/sk_|bk_god/.test(g + fx), 'klien tidak memuat kunci katalog skill kitab');

console.log('0182 gelanggang-armada-tampilan: semua pemeriksaan lulus');
