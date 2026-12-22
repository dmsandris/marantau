// Rekap Pelayaran 2026 · hiasan megah (web/src/RekapHias.html): fungsi murni (medali, nilai batang, hitung naik) dan pemasangan.
// Dijaga: hitungan naik selalu berakhir di teks asli dari server; teks bukan angka tidak disentuh; hiasan dipasang lewat pemutar sebelum
// kanvas kapal, ikut build, dan kegagalannya tidak menghentikan rekap. Tanpa acak, jam, atau urutan.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const baca = (f) => fs.readFileSync(path.join(__dirname, '..', 'web', 'src', f), 'utf8');
const skrip = [...baca('RekapHias.html').matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
assert.strictEqual(skrip.length, 2, 'dua blok: murni dan pemasang');
const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(skrip[0], ctx);
const H = ctx.window.MTRekapHiasIsi;

assert.strictEqual(H.medali('2. Joungjava').no, 2);
assert.strictEqual(H.medali('2. Joungjava').teks, 'Joungjava');
assert.strictEqual(H.medali('Harta Uda Gala'), null, 'tanpa nomor: tanpa medali');
assert.strictEqual(H.medali('400 m'), null, 'jarak pacu bukan nomor urut');
assert.strictEqual(H.nilai('128 kali'), 128);
assert.strictEqual(H.nilai('1.234 unit'), 1234);
assert.strictEqual(H.nilai('6 kali · 148.327 gold'), 6);
assert.strictEqual(H.nilai('tamat'), 0);

for (const t of ['1.025', '57.758,9', '-160.083', '+400', '0', '34']) {
  assert.strictEqual(H.hitung(t, 1), t, 'akhir hitungan = teks asli: ' + t);
  assert.strictEqual(H.hitung(t, 1.7), t, 'lewat 1 tetap teks asli: ' + t);
}
assert.strictEqual(H.hitung('1.025', 0), '0');
assert.strictEqual(H.hitung('2.000', 0.5), '1.000');
assert.strictEqual(H.hitung('-160.000', 0.5), '-80.000', 'tanda dan titik ribuan dipertahankan');
assert.strictEqual(H.hitung('10,0', 0.5), '5,0', 'satu desimal dipertahankan');
for (const t of ['tamat', '50,00 dtk', '2 kali', '', '1,25']) assert.strictEqual(H.hitung(t, 0.5), null, 'bukan angka bulat/satu desimal: ' + t);

const rekap = baca('Rekap.html'), idx = baca('Index.html');
const hias = rekap.indexOf('MTRekapHias.pasang(p'), kapal = rekap.indexOf('MTRekapKapal.pasang(p');
assert.ok(hias > 0 && kapal > hias, 'hiasan dipasang sebelum kanvas kapal (hiasan memindahkan isi halaman)');
assert.ok(/if \(window\.MTRekapHias\) \{ try \{ MTRekapHias\.pasang/.test(rekap), 'hiasan opsional dan dibungkus try');
assert.ok(idx.includes("include('RekapHias')"), 'ikut build');
assert.ok(!/<img|url\((?!#)/.test(baca('RekapHias.html')), 'tanpa berkas gambar luar');
console.log('OK 0206 rekap hias');
