// Kelas yang disembunyikan game di perangkat sentuh (html.touch .x { display: none }) tidak boleh dipakai layar Saga 6.
// Asal: papan huruf Sumur Ingatan bernama "kbd" sehingga hilang di semua HP (24 Des 2026).
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '../web/src');
const semua = fs.readdirSync(dir).filter(f => f.endsWith('.html')), baca = f => fs.readFileSync(path.join(dir, f), 'utf8');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const sembunyi = new Set();
for (const f of semua) for (const m of baca(f).matchAll(/([^{}]*html\.touch[^{}]*)\{([^}]*)\}/g)) if (/display:\s*none/.test(m[2])) for (const s of m[1].split(',')) { const c = s.trim().match(/^html\.touch\s+(?:[a-z]+)?\.([\w-]+)$/); if (c) sembunyi.add(c[1]); }
ok(sembunyi.has('kbd'), 'aturan html.touch terbaca');
for (const f of semua.filter(f => /^S6/.test(f))) for (const m of baca(f).matchAll(/class="([^"'<>]+)"/g)) for (const c of m[1].split(/\s+/)) ok(!sembunyi.has(c), f + ' memakai kelas "' + c + '" yang disembunyikan di layar sentuh');
// U.tiap langsung menjalankan bingkai pertama, jadi awal giliran tombak harus sudah terisi: kalau 0, tombak pertama dianggap kehabisan waktu (25 Des 2026).
const lempar = baca('S6Games.html').match(/kadet: function \(U, P\) \{[\s\S]*?pesta: function/)[0]; ok(/\bt0 = performance\.now\(\), log = \[\]/.test(lempar) && !/\bt0 = 0\b/.test(lempar), 'tombak pertama tidak boleh hangus sendiri');
console.log('OK s6-layar-sentuh: ' + [...sembunyi].join(', '));
