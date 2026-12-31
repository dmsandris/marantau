// Menyamakan inti permainan BroomBack Island antara server dan klien. Pemakaian:
//   node tools/sync-pulau.js          tulis ulang kedua berkas buatan
//   node tools/sync-pulau.js --cek    keluar kode 1 bila ada yang tidak sama (dipakai tes di CI)
// 1. deploy/selfhost/pm/inti/{dasar,satu,dua,tiga}.js  ->  web/src/PulauInti.html
// 2. inti nilai lama di klien (Ombak, Tombak, Tempa, Trek)  ->  deploy/selfhost/pm/inti/lama.js
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), INTI = path.join(ROOT, 'deploy/selfhost/pm/inti'), SRC = path.join(ROOT, 'web/src');
const baca = f => fs.readFileSync(f, 'utf8');
const ambil = (berkas, re) => { const m = baca(path.join(SRC, berkas + '.html')).match(re); if (!m) throw new Error('Inti tidak ditemukan di ' + berkas); return m[1].trim(); };
const nilai = b => ambil(b, /\/\*NILAI-MULAI\*\/([\s\S]*?)\/\*NILAI-SELESAI\*\//);
const lama = '/* DIBUAT oleh tools/sync-pulau.js: inti nilai yang sudah ada di klien. JANGAN diedit di sini. */\n' +
  nilai('S5Ombak') + '\n' + nilai('S5Tombak') + '\n' +
  'var TEMPA_INTI = ' + ambil('LimaTanganGames', /var TEMPA_INTI = (\{[\s\S]*?\n  \});/) + ';\n' +
  ambil('TrekSim', /(var MTTrekSim = \(function \(\) \{[\s\S]*?\n\}\)\(\);)/) + '\n' +
  "require('./dasar').lama = { OMBAK: S5OmbakNilai, TOMBAK: S5TombakNilai, TEMPA: TEMPA_INTI, TREK: MTTrekSim };\n";
const klien = '<script>\n/* DIBUAT oleh tools/sync-pulau.js dari deploy/selfhost/pm/inti/. JANGAN diedit di sini. */\n' +
  ['dasar', 'satu', 'dua', 'tiga'].map(n => baca(path.join(INTI, n + '.js')).trim()).join('\n') + '\n</script>\n';
let beda = 0;
for (const [f, isi] of [[path.join(INTI, 'lama.js'), lama], [path.join(SRC, 'PulauInti.html'), klien]]) {
  const ada = fs.existsSync(f) ? baca(f) : '';
  if (ada === isi) continue;
  if (process.argv.includes('--cek')) { console.error(path.relative(ROOT, f) + ' tidak sinkron. Jalankan: node tools/sync-pulau.js'); beda = 1; }
  else { fs.writeFileSync(f, isi); console.log('Ditulis ' + path.relative(ROOT, f)); }
}
process.exit(beda);
