// Selinap Lorong (Sv2): model murni di web/src/SvGames.html; tiap babak harus bisa diselesaikan dan tidak sepele.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const src = fs.readFileSync(path.join(__dirname, '..', 'web', 'src', 'SvGames.html'), 'utf8');
const a = src.indexOf('var LORONG = (function'), b = src.indexOf('})();', a) + 5;
const L = new Function(src.slice(a, b) + ';return LORONG;')();
ok(L.LV.length === 4, 'empat babak');
for (let i = 0; i < L.LV.length; i++) {
  const sol = L.selesaikan(i);
  ok(sol && sol.length >= 8, 'babak ' + (i + 1) + ' bisa diselesaikan dan tidak sepele: ' + (sol && sol.join('')));
  // memutar ulang solusi di model yang sama harus menang
  let s = L.mulai(i); for (const x of sol) { s = L.langkah(s, x); ok(s && !s.dead, 'solusi sah babak ' + (i + 1)); }
  ok(s.win, 'solusi menang babak ' + (i + 1));
}
// kemampuan: zafachmie tak lewat celah, Marlya tak menggeser peti, siulan hanya untuk yang bisa
let s = L.mulai(0); ok(L.langkah(s, 'S') === null, 'zafachmie tak bisa bersiul');
const m2 = L.mulai(1); ok(L.langkah(m2, 'S') === null, 'Marlya tak bisa bersiul');
// tanpa kemampuan dorong, babak 1 tidak bisa diselesaikan
const lv0 = L.LV[0].who; L.LV[0].who = 'marlya'; ok(L.selesaikan(0) === null, 'babak 1 butuh dorong peti'); L.LV[0].who = lv0;
// babak 2 butuh celah
const lv1 = L.LV[1].who; L.LV[1].who = 'zafachmie'; ok(L.selesaikan(1) === null, 'babak 2 butuh celah'); L.LV[1].who = lv1;
// babak 3 butuh siulan
const lv2 = L.LV[2].who; L.LV[2].who = 'zafachmie'; ok(L.selesaikan(2) === null, 'babak 3 butuh siulan'); L.LV[2].who = lv2;
console.log('OK sv-lorong: 4 babak terselesaikan, kemampuan wajib');
