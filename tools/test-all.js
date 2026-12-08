// Jalankan semua tes (test/0*.test.js) berurutan. Keluar kode 1 bila ada yang gagal.
// MT_SHARD=2/4 menjalankan bagian ke-2 dari 4 (dipakai CI supaya cepat).
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'test');
let bad = 0;
const flaky = [];
const [bagian, total] = (process.env.MT_SHARD || '1/1').split('/').map(Number);
for (const f of fs.readdirSync(dir).filter(f => /^0.*\.test\.js$/.test(f)).sort().filter((_, i) => i % total === bagian - 1)) {
  process.stdout.write(f.padEnd(34));
  const run = () => execFileSync('node', [path.join(dir, f)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  try { console.log('OK  ' + run().trim().split('\n').pop()); }
  catch (e) {
    // Tes combat memakai angka acak: ulang sekali sebelum dianggap gagal (dicatat sebagai flaky)
    try { console.log('OK  (percobaan ke-2, flaky) ' + run().trim().split('\n').pop()); flaky.push(f); console.log((e.stdout || '').split('\n').slice(-3).join('\n') + (e.stderr || '').slice(0, 600)); }
    catch (e2) { bad++; console.log('GAGAL'); console.log((e2.stdout || '') + (e2.stderr || '')); }
  }
}
// Lulus di percobaan ke-2 tetap dilaporkan: muncul sebagai peringatan kuning di GitHub Actions
for (const f of flaky) console.log(`::warning file=test/${f}::FLAKY ${f} - gagal sekali lalu lulus. Catat di test/FLAKY.md dan perbaiki.`);
if (bad) { console.error(bad + ' tes gagal.'); process.exit(1); }
console.log('Semua tes lulus.');
