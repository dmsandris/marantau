// Dockerfile menyalin berkas satu per satu: berkas .js baru yang di-require server tapi lupa disalin membuat kontainer mati saat naik.
'use strict';
const fs = require('fs'), path = require('path');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const dir = path.join(__dirname, '..');
const df = fs.readFileSync(path.join(dir, 'Dockerfile'), 'utf8');
const disalin = new Set();
for (const m of df.matchAll(/^COPY\s+(.+?)\s+\.\/\s*$/gm)) for (const f of m[1].split(/\s+/)) disalin.add(f);
assert(disalin.has('server.js'), 'Dockerfile menyalin server.js');
const antre = ['server.js'], dilihat = new Set();
while (antre.length) {
  const f = antre.pop(); if (dilihat.has(f)) continue; dilihat.add(f);
  assert(fs.existsSync(path.join(dir, f)), f + ' ada di folder war');
  const isi = fs.readFileSync(path.join(dir, f), 'utf8');
  for (const m of isi.matchAll(/require\('\.\/([a-z0-9_-]+)(?:\.js)?'\)/gi)) {
    const dep = m[1] + '.js';
    assert(disalin.has(dep), f + ' me-require ./' + m[1] + ' tetapi Dockerfile tidak menyalin ' + dep);
    antre.push(dep);
  }
  for (const m of isi.matchAll(/require\('\.\/core\/([a-z0-9_-]+)'\)/gi)) assert(fs.existsSync(path.join(dir, 'core', m[1] + '.js')), 'core/' + m[1] + '.js ada');
}
assert(/^COPY core \.\/core$/m.test(df), 'Dockerfile menyalin folder core');
console.log('dockerfile OK (' + [...dilihat].join(', ') + ')');
