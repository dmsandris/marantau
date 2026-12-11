// Menjalankan semua tes server gelanggang berurutan. --murni: tanpa server.test.js (yang butuh paket ws; dipakai CI akar).
'use strict';
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const murni = process.argv.includes('--murni');
let gagal = 0;
for (const f of fs.readdirSync(__dirname).filter((x) => x.endsWith('.test.js')).sort()) {
  if (murni && f === 'server.test.js') continue;
  try { console.log(f.padEnd(18) + execFileSync('node', [path.join(__dirname, f)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim().split('\n').pop().slice(0, 200)); }
  catch (e) { gagal++; console.log(f + ' GAGAL\n' + (e.stdout || '') + (e.stderr || '')); }
}
process.exit(gagal ? 1 : 0);
