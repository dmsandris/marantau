// Menyalin inti Server Gelanggang ke klien: deploy/selfhost/war/core/{sim,bot,jd,klien}.js -> web/src/GelanggangCore.html
// (satu blok <script>, supaya prediksi di peramban memakai kode yang SAMA dengan server). Pemakaian:
//   node tools/sync-gelanggang.js          tulis ulang berkas
//   node tools/sync-gelanggang.js --cek    keluar kode 1 bila berkas tidak sama persis (dipakai tes 0166-war-inti di CI)
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), CORE = path.join(ROOT, 'deploy', 'selfhost', 'war', 'core');
const OUT = path.join(ROOT, 'web', 'src', 'GelanggangCore.html');
const bagian = ['sim', 'bot', 'jd', 'wb', 'klien'].map((n) => `/* ---- core/${n}.js ---- */\n` + fs.readFileSync(path.join(CORE, n + '.js'), 'utf8').replace(/\s+$/, '') + '\n');
const isi = '<script>\n/* DIBUAT oleh tools/sync-gelanggang.js dari deploy/selfhost/war/core/. JANGAN diedit di sini. */\n' + bagian.join('\n') +
  '</script>\n';
if (process.argv.includes('--cek')) {
  const ada = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (ada !== isi) { console.error('web/src/GelanggangCore.html tidak sama dengan core/. Jalankan: node tools/sync-gelanggang.js'); process.exit(1); }
  console.log('GelanggangCore.html sinkron dengan core/');
} else { fs.writeFileSync(OUT, isi); console.log('Ditulis ' + path.relative(ROOT, OUT) + ' (' + isi.length + ' byte)'); }
