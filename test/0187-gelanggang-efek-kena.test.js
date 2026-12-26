// Panggung Terakhir · G6 · efek kapal terkena peluru (kapal sendiri dan kapal musuh) + sasaran sambaran skill.
// Yang dijaga: percikan, cincin, serpihan, kilat lambung (kapal sendiri merah, musuh kuning), tepi layar memerah dan goyang hanya untuk kapal sendiri,
// getar HP, angka damage hanya yang melibatkan saya, jejak nyawa yang baru hilang (bilah), sambaran skill jatuh di kapal sasaran (bukan selalu Jhonpeace).
// Tanpa acak, tanpa jam nyata, tanpa urutan antar tes: Math.random diganti deret tetap, Date.now diganti penghitung yang diputar sendiri. Tidak ada nama skill di sini.
const fs = require('fs'), path = require('path'), vm = require('vm');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const src = (n) => fs.readFileSync(path.join(__dirname, '..', 'web', 'src', n + '.html'), 'utf8');
const skrip = (n) => { const m = src(n).match(/<script>([\s\S]*)<\/script>/); assert(m, n + ' punya blok script'); return m[1]; };

function bikin() {
  const jam = { t: 1000000 }, P = { n: 0, teks: [], img: 0, rect: 0, komp: [], garis: [], vib: [], fills: [], aT: [], terang: false }, simpan = {};
  let bibit = 777;
  const acak = () => { bibit = (bibit * 1664525 + 1013904223) >>> 0; return bibit / 4294967296; };
  const M = Object.create(Math); M.random = acak;
  const grad = { addColorStop() { } };
  const ctx = new Proxy({}, {
    get(t, k) {
      if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => grad;
      if (k === 'createPattern') return () => ({});
      if (k === 'measureText') return (s) => ({ width: String(s).length * 6 });
      if (k === 'fillText' || k === 'strokeText') return (s) => { P.n++; P.teks.push(String(s)); };
      if (k === 'drawImage') return () => { P.n++; P.img++; };
      if (k === 'fillRect') return () => { P.n++; P.rect++; };
      if (k === 'lineTo' || k === 'moveTo') return (x, y) => { P.n++; P.garis.push([x, y]); };
      if (k in t) return t[k];
      return () => { P.n++; };
    },
    set(t, k, v) { if (k === 'globalCompositeOperation') { P.komp.push(v); P.terang = v === 'lighter'; } if (k === 'fillStyle') P.fills.push(v); if (k === 'globalAlpha' && P.terang) P.aT.push(v); t[k] = v; return true; },
  });
  const sb = {
    document: { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }, Math: M, console,
    Date: { now: () => jam.t }, Float32Array, Uint8Array, Array, Object, JSON, Number, String, parseInt, parseFloat, isNaN, isFinite,
    localStorage: { getItem: (k) => (k in simpan ? simpan[k] : null), setItem: (k, v) => { simpan[k] = String(v); } },
    navigator: { vibrate: (n) => { P.vib.push(n); return true; } },
    setTimeout: () => 0, clearTimeout: () => 0,
  };
  sb.window = sb; vm.createContext(sb);
  vm.runInContext(skrip('GelanggangCore'), sb);
  vm.runInContext(skrip('GelanggangFx'), sb);
  return { sb, ctx, jam, P, fx: sb.MTGelFx };
}
const kapal = (slot, o) => Object.assign({ slot, x: 0, y: 0, h: 0, v: 20, hp: 6000, hpMaks: 6000, hidup: true, jenis: 'kapten', r: 14, tim: 0, nama: 'K' + slot, peran: null, look: null }, o);
const tampilan = () => {
  const ships = [kapal(1, { x: -120, y: 60 }), kapal(2, { x: 60, y: 50 }), kapal(500, { x: 300, y: 200, jenis: 'kroco', tim: 1, hp: 500, hpMaks: 500 }), kapal(900, { x: 20, y: 0, jenis: 'boss', r: 34, tim: 1, hp: 50000, hpMaks: 80000 })];
  return { ships, bullets: [], me: ships[0], jd: { z: 800, zm: 600, ph: [100, 100, 100, 100, 100, 100, 100, 100], so: 0, pt: [] }, kunci: 1 };
};
const mulai = (v) => { const E = bikin(); E.fx.mulai({ ships: v.ships, you: 1 }); E.fx.langkah(E.jam.t, v, 1, 0); return E; };
// satu kejadian dijalankan; mengembalikan jumlah operasi gambar partikel yang dipakai dan data goyang
const kena = (v, e) => {
  const E = mulai(v); const n0 = E.P.n; E.fx.kejadian(e, 0); E.jam.t += 20; const st = E.fx.langkah(E.jam.t, v, 1, 0);
  E.ctx.save(); E.fx.partikel(E.ctx, st.dt); E.ctx.restore(); E.baru = E.P.n - n0; return E;
};
const gambarKapal = (E, v, slot) => { const n = E.P.img; E.ctx.save(); E.fx.kapal(E.ctx, v.ships.filter((s) => s.slot === slot)[0], E.jam.t / 1000, 1); E.ctx.restore(); return E.P.img - n; };

// ---- 1. kapal sendiri terkena: efek terbanyak + tepi layar + goyang + getar + angka merah ----
{
  const v = tampilan();
  const sendiri = kena(v, ['h', 1, 900, 440, 0]), musuhSaya = kena(v, ['h', 500, 1, 440, 0]), lain = kena(v, ['h', 2, 500, 440, 0]);
  assert(sendiri.baru > 12 && musuhSaya.baru > 12 && lain.baru > 12, 'setiap kapal yang terkena menghasilkan banyak efek (percikan, kilat, cincin, serpihan): ' + [sendiri.baru, musuhSaya.baru, lain.baru]);
  assert(sendiri.P.rect >= 3 && musuhSaya.P.rect >= 3 && lain.P.rect >= 3, 'serpihan kayu beterbangan di setiap kapal yang terkena: ' + [sendiri.P.rect, musuhSaya.P.rect, lain.P.rect]);
  assert(sendiri.fx.kenaSaya(sendiri.jam.t) > 0.5, 'kapal sendiri terkena: tepi layar menyala kuat: ' + sendiri.fx.kenaSaya(sendiri.jam.t));
  assert(musuhSaya.fx.kenaSaya(musuhSaya.jam.t) === 0 && lain.fx.kenaSaya(lain.jam.t) === 0, 'kapal lain terkena: tepi layar tidak menyala');
  const r0 = sendiri.P.rect; sendiri.ctx.save(); sendiri.fx.kenaLayar(sendiri.ctx, 360, 640, sendiri.jam.t); sendiri.ctx.restore();
  assert(sendiri.P.rect === r0 + 1, 'kenaLayar menggambar satu lapis merah saat kapal sendiri terkena');
  const r1 = lain.P.rect; lain.ctx.save(); lain.fx.kenaLayar(lain.ctx, 360, 640, lain.jam.t); lain.ctx.restore(); assert(lain.P.rect === r1, 'kenaLayar tidak menggambar apa pun bila bukan kapal sendiri yang terkena');
  assert(sendiri.fx.kenaSaya(sendiri.jam.t + 600) === 0, 'kilat tepi layar padam sesudah 0,45 dtk');
  assert(sendiri.P.vib.length === 1 && sendiri.P.vib[0] >= 16 && sendiri.P.vib[0] <= 60 && musuhSaya.P.vib.length === 0 && lain.P.vib.length === 0, 'HP bergetar hanya saat kapal sendiri terkena: ' + JSON.stringify([sendiri.P.vib, musuhSaya.P.vib, lain.P.vib]));
  assert(sendiri.P.teks.indexOf('-440') >= 0 && musuhSaya.P.teks.indexOf('440') >= 0 && lain.P.teks.length === 0, 'angka damage: merah untuk kapal sendiri, kuning untuk yang saya tembak, kapal lain tanpa angka: ' + JSON.stringify([sendiri.P.teks, musuhSaya.P.teks, lain.P.teks]));
  // goyang layar lebih kuat dari sebelumnya (dulu paling besar 1,8 piksel)
  const E = mulai(v); E.fx.kejadian(['h', 1, 900, 440, 0], 0); let mak = 0;
  for (let f = 0; f < 24; f++) { E.jam.t += 16; const st = E.fx.langkah(E.jam.t, v, 1, f * 0.016); mak = Math.max(mak, Math.abs(st.gx), Math.abs(st.gy)); }
  assert(mak > 1.8, 'goyang kapal sendiri terkena lebih kuat daripada 1,8 px: ' + mak);
  const G = mulai(v); G.fx.kejadian(['h', 500, 1, 440, 0], 0); let mk = 0;
  for (let f = 0; f < 24; f++) { G.jam.t += 16; const st = G.fx.langkah(G.jam.t, v, 1, f * 0.016); mk = Math.max(mk, Math.abs(st.gx), Math.abs(st.gy)); }
  assert(mk === 0, 'musuh yang saya tembak tidak menggoyang layar: ' + mk);
  // kuat sebanding damage: peluru ringan menghasilkan kilat tepi lebih redup dari peluru berat
  const ringan = kena(v, ['h', 1, 900, 60, 0]), berat = kena(v, ['h', 1, 900, 900, 0]);
  assert(ringan.fx.kenaSaya(ringan.jam.t) < berat.fx.kenaSaya(berat.jam.t), 'damage kecil: kilat lebih redup daripada damage besar');
}

// ---- 2. kilat lambung: kapal yang terkena digambar ulang secara aditif sebentar, lalu normal kembali ----
{
  const v = tampilan();
  const E = mulai(v); const dasar = gambarKapal(E, v, 500);
  assert(dasar >= 1, 'kapal digambar: ' + dasar);
  E.P.komp.length = 0; assert(gambarKapal(E, v, 500) === dasar && E.P.komp.indexOf('lighter') < 0, 'tanpa kena: tidak ada kilat');
  E.fx.kejadian(['h', 500, 1, 440, 0], 0); E.jam.t += 20; E.fx.langkah(E.jam.t, v, 1, 0);
  E.P.komp.length = 0; assert(gambarKapal(E, v, 500) === dasar + 1 && E.P.komp.indexOf('lighter') >= 0, 'sesudah kena: lambung digambar ulang aditif (kilat)');
  assert(E.P.komp[E.P.komp.length - 1] === 'source-over', 'mode gambar dikembalikan ke normal sesudah kilat');
  E.jam.t += 400; E.P.komp.length = 0; assert(gambarKapal(E, v, 500) === dasar && E.P.komp.indexOf('lighter') < 0, 'kilat lambung padam sesudah 0,23 dtk');
  // kilat meredup: lebih terang tepat sesudah kena daripada sesudah 0,15 dtk; kena lebih keras = lebih terang
  const terangnya = (dm, tunggu) => { const w = tampilan(), F = mulai(w); F.fx.kejadian(['h', 500, 1, dm, 0], 0); F.jam.t += 1; F.fx.langkah(F.jam.t, w, 1, 0); F.jam.t += tunggu; F.P.aT.length = 0; gambarKapal(F, w, 500); return F.P.aT[0]; };
  const a20 = terangnya(440, 20), a150 = terangnya(440, 150), aRingan = terangnya(40, 20);
  assert(a20 > a150 && a150 > 0 && a20 <= 1 && aRingan < a20, 'kilat lambung meredup seiring waktu dan menguat sesuai damage: ' + [a20, a150, aRingan]);
  // warna berbeda: kapal sendiri terkena (merah), musuh yang saya tembak (kuning), lain (putih)
  const warna = (e, slot) => {                                                       // warna yang hanya muncul saat kena: bandingkan dengan gambar yang sama tanpa kena
    const F0 = mulai(v); gambarKapal(F0, v, slot); F0.P.fills.length = 0; gambarKapal(F0, v, slot); const dasarW = new Set(F0.P.fills);
    const F = mulai(v); F.fx.kejadian(e, 0); F.jam.t += 20; F.fx.langkah(F.jam.t, v, 1, 0); F.P.fills.length = 0; gambarKapal(F, v, slot);
    return F.P.fills.filter((w) => !dasarW.has(w)).join('|');
  };
  const wS = warna(['h', 1, 900, 440, 0], 1), wM = warna(['h', 500, 1, 440, 0], 500), wL = warna(['h', 2, 500, 440, 0], 2);
  assert(wS && wM && wL && wS !== wM && wM !== wL && wS !== wL, 'warna kilat berbeda untuk kapal sendiri, musuh yang saya tembak, dan kapal lain: ' + [wS, wM, wL]);
  // kapal yang tenggelam tidak berkilat: gambar tenggelamnya sama dengan yang tak pernah terkena
  const tenggelam = (denganKena) => {
    const w = tampilan(), F = mulai(w); if (denganKena) F.fx.kejadian(['h', 500, 1, 440, 0], 0); F.fx.kejadian(['x', 500, 1], 0); F.jam.t += 20; F.fx.langkah(F.jam.t, w, 1, 0);
    w.ships[2].hidup = false; F.P.komp.length = 0; const n = gambarKapal(F, w, 500); return { n, terang: F.P.komp.indexOf('lighter') >= 0 };
  };
  const t1 = tenggelam(true), t0 = tenggelam(false);
  assert(t0.n >= 1 && t1.n === t0.n && !t1.terang, 'kapal yang sudah tenggelam tidak berkilat: ' + JSON.stringify([t0, t1]));
}

// ---- 3. jejak nyawa (bilah): bagian yang baru hilang bertahan lalu menyusut; naik langsung ----
{
  const E = bikin(), fx = E.fx;
  assert(fx.chip('a', 1, 0) === 1, 'awal: penuh');
  assert(fx.chip('a', 0.6, 100) === 1 && fx.chip('a', 0.6, 400) === 1 && fx.chip('a', 0.6, 540) === 1, 'sesudah turun: jejak bertahan 0,45 dtk');
  const t1 = fx.chip('a', 0.6, 700); assert(t1 < 1 && t1 > 0.6, 'lalu menyusut perlahan: ' + t1);
  let w = 700; let nilai = t1; for (let i = 0; i < 40; i++) { w += 100; const b = fx.chip('a', 0.6, w); assert(b <= nilai + 1e-9 && b >= 0.6, 'menyusut tanpa naik dan tak kurang dari nyawa sebenarnya: ' + b); nilai = b; }
  assert(Math.abs(nilai - 0.6) < 1e-9, 'akhirnya sama dengan nyawa sebenarnya');
  fx.chip('a', 0.5, w + 100); assert(fx.chip('a', 0.5, w + 200) > 0.5, 'turun lagi memulai ulang jeda: jejak masih ada');
  assert(fx.chip('a', 0.9, w + 300) === 0.9, 'nyawa naik: jejak langsung ikut');
  assert(fx.chip('b', 0.3, 0) === 0.3 && fx.chip('a', 0.9, w + 400) === 0.9, 'tiap kunci terpisah');
  // bilah: lapisan jejak dan kilat hanya bila diminta
  const hitung = (o) => { const F = bikin(); F.ctx.save(); F.fx.bilah(F.ctx, 10, 10, 100, 9, 0.5, '#2f8a4c', '#6cc487', o); F.ctx.restore(); return F.P.rect; };
  const r0 = hitung(undefined), rE = hitung({ eko: 0.8 }), rK = hitung({ kilat: 1 }), rEK = hitung({ eko: 0.8, kilat: 1 }), rN = hitung({ eko: 0.5, kilat: 0 });
  assert(rE === r0 + 1 && rK === r0 + 1 && rEK === r0 + 2 && rN === r0, 'bilah menambah satu lapis untuk jejak dan satu untuk kilat; tidak menambah bila tak ada selisih: ' + [r0, rE, rK, rEK, rN]);
  const kosong = (() => { const F = bikin(); F.ctx.save(); F.fx.bilah(F.ctx, 10, 10, 100, 9, 0, '#fff', '#fff', { eko: 0.4 }); F.ctx.restore(); return F.P.rect; })();
  assert(kosong >= 1, 'nyawa 0 tetapi jejak masih ada: jejak tetap tergambar');
}

// ---- 4. sambaran skill jatuh di kapal sasaran (e[5]); tanpa e[5] atau slot tak dikenal: Jhonpeace ----
{
  // percikan dan sambaran dimulai tepat di sasarannya: hitung titik garis dalam 12 px dari sasaran (percikan latar kapal yang bergerak jauh lebih jarang di sini)
  const v = tampilan(), jml = (P, x, y) => P.garis.filter((g) => Math.hypot(g[0] - x, g[1] - y) < 12).length, dekat = (P, x, y) => jml(P, x, y) >= 8;
  const kr = v.ships[2], bs = v.ships[3];
  const A = kena(v, ['j', 'sh', 1, 1, 1, 500]); assert(dekat(A.P, kr.x, kr.y) && jml(A.P, bs.x, bs.y) === 0, 'sambaran ke kroco: efek di kroco, bukan di Jhonpeace: ' + [jml(A.P, kr.x, kr.y), jml(A.P, bs.x, bs.y)]);
  const B = kena(v, ['j', 'sh', 1, 3, 1, 900]); assert(dekat(B.P, bs.x, bs.y) && jml(B.P, kr.x, kr.y) === 0, 'sambaran ke Jhonpeace tetap di Jhonpeace');
  const C = kena(v, ['j', 'sh', 1, 1, 1]); assert(dekat(C.P, bs.x, bs.y) && jml(C.P, kr.x, kr.y) === 0, 'tanpa slot sasaran (format G3): Jhonpeace');
  const D = kena(v, ['j', 'sh', 1, 1, 1, 777]); assert(dekat(D.P, bs.x, bs.y), 'slot sasaran tak dikenal: Jhonpeace');
  const M2 = kena(v, ['j', 'sh', 1, 1, 0, 500]); assert(M2.baru > 0, 'meleset di dekat kapal sasaran menghasilkan efek');
  const tanpa = tampilan(); tanpa.ships = tanpa.ships.filter((s) => s.jenis !== 'boss'); const Z = mulai(tanpa); Z.fx.kejadian(['j', 'sh', 1, 1, 1, 900], 0); Z.jam.t += 30; Z.fx.langkah(Z.jam.t, tanpa, 1, 0);
}

// ---- 5. e[5] = 1 (serbu lumbung): goyang, tepi merah, dan getar tetap ada, tanpa angka damage ----
{
  const v = tampilan(), kirim = kena(v, ['h', 1, 900, 220, 0, 1]), keLawan = kena(v, ['h', 500, 1, 220, 0, 1]);
  assert(kirim.P.teks.length === 0 && keLawan.P.teks.length === 0, 'tanpa angka damage: ' + kirim.P.teks.concat(keLawan.P.teks));
  assert(kirim.P.vib.length === 1 && keLawan.P.vib.length === 0, 'getar hanya bila kapal sendiri terkena');
  assert(kirim.baru > 12 && keLawan.baru > 12, 'percikan dan serpihan tetap ada');
  assert(kena(v, ['h', 1, 900, 220, 0]).P.teks.indexOf('-220') >= 0, 'tanpa e[5], angka tetap tampil');
}

console.log('0187 gelanggang-efek-kena: semua pemeriksaan lulus');
