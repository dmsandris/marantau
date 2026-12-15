#!/usr/bin/env node
// Susun halaman pengumuman (tanpa database) ke dist/. Dipakai workflow "Pengumuman maintenis".
// KABAR (opsional) = satu baris kabar terbaru; kosong = teks bawaan.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'dist');
const BAWAAN = 'Jam buka belum bisa dipastikan. Kabar berikutnya hari ini jam 15.00 WIB.';
const kabar = (process.env.KABAR || '').trim() || BAWAAN;
const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8').replace('{{KABAR}}', () => esc(kabar));
fs.writeFileSync(path.join(OUT, 'index.html'), html);
fs.cpSync(path.join(ROOT, 'web', 'fonts'), path.join(OUT, 'fonts'), { recursive: true });
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
// Tab game lama membandingkan build-nya dengan file ini -> muat ulang sendiri ke halaman pengumuman.
fs.writeFileSync(path.join(OUT, 'version.json'), JSON.stringify({ v: 'maintenis-' + Date.now(), at: new Date().toISOString() }));
console.log('Halaman pengumuman siap. Kabar: ' + kabar);
