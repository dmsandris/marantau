// Kartu sisipan modul tidak menempel: aturan jarak bersama ada di lapisan gaya paling akhir dan memakai --ui-gap (12 px).
// Membaca web/src/Index.html saja; tanpa acak, jam, atau urutan.
const fs = require('fs'), path = require('path'), assert = require('assert');
const css = fs.readFileSync(path.join(__dirname, '..', 'web', 'src', 'Index.html'), 'utf8');
assert.ok(/--ui-gap:\s*12px/.test(css), '--ui-gap 12 px');
const m = css.match(/#modalContent \.qg-callout, #modalContent \.qg-card \{([^}]*)\}/);
assert.ok(m, 'aturan jarak bersama ada');
assert.ok(/margin-top:\s*var\(--ui-gap\)/.test(m[1]) && /margin-bottom:\s*var\(--ui-gap\)/.test(m[1]), 'jarak atas dan bawah simetris');
assert.ok(m.index > css.indexOf('--ui-gap: 12px'), 'berada di lapisan akhir, menimpa gaya lama');
console.log('0229 jarak kartu: lulus');
