// Dermaga Tamu (Des 2026): tata tambat kapal kapten lain. Model murni MTBerth di web/src/SceneEngine.html.
// Tanpa acak, tanpa jam: semua masukan tetap.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const src = fs.readFileSync(path.join(__dirname, '..', 'web', 'src', 'SceneEngine.html'), 'utf8');
const a = src.indexOf('var MTBerth = (function'), b = src.indexOf('})();', a) + 5;
ok(a > 0, 'MTBerth ada');
const B = new Function(src.slice(a, b) + ';return MTBerth;')();

// panjang kapal (unit lokal × sizeK): Tier I, Tier V, Bentuk Kedai, Warlord
const T1 = { aft: 53, fore: 71 }, T5 = { aft: 118, fore: 139 }, BK = { aft: 114, fore: 109 }, WL = { aft: 122, fore: 143 };
const MIX = [T5, T1, BK, WL, T5, T1, BK, T5, WL, T1, T5, BK];
const PC = { xL: 20, xRf: 930, xRb: 1010, sMax: 1.3, sMin: 0.8, capF: 6, capB: 5, gap: 8, kb: 0.64 };
const HP = { xL: 6, xRf: 170, xRb: 205, sMax: 0.6, sMin: 0.38, capF: 3, capB: 3, gap: 8, kb: 0.64 };

function cek(L, z, label) {
  const P = B.plan(L, z), rows = { f: [], b: [] };
  P.list.forEach((q, i) => { if (q) rows[q.row].push([q.x - L[i].aft * q.s, q.x + L[i].fore * q.s, i]); });
  for (const r of ['f', 'b']) {
    const iv = rows[r].slice().sort((x, y) => x[0] - y[0]);
    iv.forEach(([x0, x1]) => ok(x0 >= z.xL - 0.01 && x1 <= (r === 'f' ? z.xRf : z.xRb) + 0.01, `${label}: baris ${r} di dalam zona (${x0.toFixed(1)}..${x1.toFixed(1)})`));
    for (let i = 1; i < iv.length; i++) ok(iv[i][0] >= iv[i - 1][1] + z.gap - 0.01, `${label}: baris ${r} tidak bertumpuk (${iv[i - 1][2]} & ${iv[i][2]})`);
  }
  ok(P.front <= z.capF && P.back <= z.capB, `${label}: kapasitas dipatuhi`);
  ok(P.sf >= z.sMin - 1e-9 && P.sf <= z.sMax + 1e-9, `${label}: skala depan dalam batas`);
  // kapal yang datang lebih awal tidak pernah tersingkir oleh yang datang belakangan
  let seenNull = false; P.list.forEach(q => { if (!q) seenNull = true; else ok(!seenNull, `${label}: urutan masuk dipatuhi`); });
  return P;
}

// 0..12 tamu di PC dan HP: tidak ada tumpang tindih, semua di dalam zona
for (let n = 0; n <= 12; n++) { cek(MIX.slice(0, n), PC, 'PC n=' + n); cek(MIX.slice(0, n), HP, 'HP n=' + n); }

// PC cukup lega: minimal 8 kapal terlihat saat 12 tamu; HP minimal 3
let P = B.plan(MIX, PC); ok(P.front + P.back >= 8, 'PC 12 tamu: >= 8 terlihat (dapat ' + (P.front + P.back) + ')');
P = B.plan(MIX, HP); ok(P.front + P.back >= 3, 'HP 12 tamu: >= 3 terlihat (dapat ' + (P.front + P.back) + ')');

// satu tamu: skala maksimum, rapat ke dermaga
P = B.plan([T5], PC); ok(P.sf === PC.sMax && P.list[0].row === 'f', '1 tamu: skala penuh di Baris Tambat');
ok(Math.abs(P.list[0].x + T5.fore * P.sf - PC.xRf) < 1e-9, '1 tamu: haluan rapat ke dermaga');

// zona sangat sempit: tidak ada kapal digambar di luar zona (semua masuk teluk)
P = B.plan([WL, WL], { ...HP, xRf: 30, xRb: 30 }); ok(P.front === 0 && P.back === 0, 'zona sempit: semua ke teluk');

// urutan stabil: presence berganti urutan, kapal tidak pindah tempat
let ord = B.order([], ['a', 'b', 'c']);
ok(ord.join() === 'a,b,c', 'urutan awal');
ord = B.order(ord, ['c', 'a', 'b']); ok(ord.join() === 'a,b,c', 'urutan presence dibalik: tempat tetap');
ord = B.order(ord, ['c', 'd', 'a']); ok(ord.join() === 'a,c,d', 'b pergi, d datang: a & c tetap, d paling belakang');
ord = B.order(ord, []); ok(ord.length === 0, 'semua pergi');

// rencana deterministik: masukan sama -> hasil sama
ok(JSON.stringify(B.plan(MIX, PC)) === JSON.stringify(B.plan(MIX.slice(), { ...PC })), 'deterministik');
console.log('OK dermaga-tamu: tanpa tumpuk 0..12 tamu (PC & HP), urutan stabil');
