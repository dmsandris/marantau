// Server Gelanggang · (a) web/src/GelanggangCore.html sama persis dengan core/ (b) inti simulasi, ruang (satu laga), prediksi klien: tes murni (tanpa jaringan, tanpa jam, bibit tetap)
// di deploy/selfhost/war/test. server.test.js (WebSocket sungguhan) butuh paket ws: dijalankan lewat `npm test` di folder war.
const { execFileSync } = require('child_process'), path = require('path');
try {
  execFileSync('node', [path.join(__dirname, '..', 'tools', 'sync-gelanggang.js'), '--cek'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });   // klien memakai inti yang SAMA dengan server
  const out = execFileSync('node', [path.join(__dirname, '..', 'deploy', 'selfhost', 'war', 'test', 'jalankan.js'), '--murni'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  console.log(out.trim().split('\n').join(' | ').slice(0, 300));
  console.log('0166-war-inti OK');
} catch (e) { console.error('GAGAL:\n' + (e.stdout || '') + (e.stderr || '')); process.exit(1); }
