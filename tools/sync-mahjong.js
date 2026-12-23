// Menyalin aturan Mahjong dari server ke klien: deploy/selfhost/mj/core/aturan.js -> web/src/MahjongCore.html
// (petunjuk "tinggal satu ubin" dan "poin belum 5" di peramban memakai kode yang SAMA dengan server). Pemakaian:
//   node tools/sync-mahjong.js          tulis ulang berkas
//   node tools/sync-mahjong.js --cek    keluar kode 1 bila berkas tidak sama persis (dipakai tes 0212 di CI)
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SUMBER = path.join(ROOT, 'deploy', 'selfhost', 'mj', 'core', 'aturan.js');
const OUT = path.join(ROOT, 'web', 'src', 'MahjongCore.html');
const isi = '<script>\n/* DIBUAT oleh tools/sync-mahjong.js dari deploy/selfhost/mj/core/aturan.js. JANGAN diedit di sini. */\n' +
  fs.readFileSync(SUMBER, 'utf8').replace(/\s+$/, '') + '\n</script>\n';
if (process.argv.includes('--cek')) {
  const ada = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (ada !== isi) { console.error('web/src/MahjongCore.html tidak sama dengan core/aturan.js. Jalankan: node tools/sync-mahjong.js'); process.exit(1); }
  console.log('MahjongCore.html sinkron dengan core/aturan.js');
} else { fs.writeFileSync(OUT, isi); console.log('Ditulis ' + path.relative(ROOT, OUT) + ' (' + isi.length + ' byte)'); }
