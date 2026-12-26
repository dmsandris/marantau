// Cocokkan Manifest: setiap cap yang dipakai buku mana pun harus punya nama. Cap tanpa nama membuat penandaan berhenti di tengah: kalau itu yang terakhir, permainan tidak pernah selesai (Quest 10, 25, 59; 26 Des 2026).
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '../web/src'), ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const G = fs.readFileSync(path.join(dir, 'GudangGames.html'), 'utf8'), CAP = Function('return ' + G.match(/var CAP = (\{[\s\S]*?\n  \});/)[1].replace(/;$/, ''))();
ok(!/CAP\[[^\]]+\]\.n/.test(G.replace(/\(CAP\[k\] \|\| \{\}\)\.n/, '')), 'nama cap hanya lewat capNama');
let banyak = 0;
for (const f of fs.readdirSync(dir).filter(f => /\.html$/.test(f))) for (const baris of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) {
  if (!/crates: \[|KUSUT = |cap: '/.test(baris) || f === 'GudangGames.html') continue;
  const pakai = [...baris.matchAll(/cap: '(\w+)'/g)].map(m => m[1]).filter(k => /^[a-z]+$/.test(k)).concat(...[...baris.matchAll(/, \d+, '([a-z]+)', '/g)].map(m => m[1]));
  for (const k of pakai) { banyak++; ok(CAP[k], f + ': cap "' + k + '" belum punya nama'); }
}
ok(banyak > 30, 'cap terbaca: ' + banyak);
// "mengenal" isi tiap buku S6: setiap yang tidak cocok bisa ditandai dan dijelaskan
const B = fs.readFileSync(path.join(dir, 'BarsatiGames.html'), 'utf8'); ok(/opts\.sebut \|\| 'Pantun'/.test(B) && /sebut: 'Sajak'/.test(fs.readFileSync(path.join(dir, 'S6Bab4.html'), 'utf8')), 'di aula Raja sebutannya sajak');
console.log('OK s6-cap-manifest: ' + banyak + ' pemakaian cap'); process.exit(0);
