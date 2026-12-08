// Ukur kestabilan tes: jalankan satu/beberapa berkas berulang kali, gagal bila ada SATU saja yang merah.
// Pakai:  node tools/test-ulang.js [-n 30] [-p 2] test/0026_duel_lambung.test.js ...
const { execFile } = require('child_process'), os = require('os'), path = require('path');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(k); if (i < 0) return d; const v = Number(argv[i + 1]); argv.splice(i, 2); return v; };
const n = opt('-n', 20), p = opt('-p', Math.max(1, os.cpus().length));
if (!argv.length) { console.error('Sebutkan berkas tes.'); process.exit(2); }
const once = f => new Promise(res => execFile('node', [f], { timeout: 600000, maxBuffer: 1 << 26 },
  (e, out, err) => res(e ? (out + err).split('\n').filter(l => /GAGAL|Error|assert|test\.js:\d+/i.test(l)).slice(0, 3).join(' | ').slice(0, 300) || 'keluar ' + e.code : null)));
(async () => {
  let total = 0;
  for (const f of argv) {
    let next = 0; const fails = [];
    await Promise.all(Array.from({ length: p }, async () => { while (next < n) { next++; const r = await once(f); if (r !== null) fails.push(r); } }));
    total += fails.length;
    console.log(`${path.basename(f).padEnd(36)} ${n - fails.length}/${n} lulus`);
    if (fails.length) console.log('   contoh: ' + fails[0]);
  }
  process.exit(total ? 1 : 0);
})();
