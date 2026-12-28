// Kartu percakapan: situasi (yang terjadi) dan ucapan tokoh terpisah, tanpa mengubah satu kata pun dari naskah.
const fs = require('fs'), path = require('path'), src = fs.readFileSync(path.join(__dirname, '../web/src/S5Kartu.html'), 'utf8');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const gaya = new Function(src.match(/  function gaya\(html\) \{[\s\S]*?\n  \}\n/)[0] + '; return gaya;')();
const urut = h => [...gaya(h).matchAll(/<div class="(sit|ucap)">([\s\S]*?)<\/div>/g)].map(m => m[1] + ':' + m[2].replace(/<[^>]+>/g, '|').replace(/\|+/g, '|').replace(/^\||\|$/g, '')).join(' / ');
const uji = [
  ['<p><i>Ia menggulung tali.</i></p><p>"Sayang."</p>', 'sit:Ia menggulung tali. / ucap:"Sayang."'],
  ['<p>"Aku," <i>ulangnya pelan.</i> "Jarang ada."</p>', 'ucap:"Aku," |ulangnya pelan.| "Jarang ada."'],                       // keterangan pendek tetap menempel
  ['<p>"Pagi." <i>Ia menoleh ke selatan.</i> "Ada satu."</p>', 'ucap:"Pagi." / sit:Ia menoleh ke selatan. / ucap:"Ada satu."'],   // kalimat utuh dipisah
  ['<p>"Kubacakan <i>Ode untuk Besi.</i> Tiga bait."</p>', 'ucap:"Kubacakan |Ode untuk Besi.| Tiga bait."'],                      // miring di dalam kutipan bukan situasi
  ['<p><i>Satu.</i></p><p><i>Dua.</i></p><p><b>"Lari."</b></p>', 'sit:Satu.|Dua. / ucap:"Lari."']
];
for (const [h, mau] of uji) ok(urut(h) === mau, h + ' => ' + urut(h));
for (const h of ['<p>Teks biasa tanpa kutip.</p>', '<p class="s6-ingat">Aturan "x"</p>', '<div class="s5m-hadiah">+1</div>', '']) ok(gaya(h) === h, 'harus apa adanya: ' + h);
// seluruh naskah S6: kata-katanya sama, dan tiap tag terbuka ditutup
const kata = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); let n = 0;
for (const f of fs.readdirSync(path.join(__dirname, '../web/src')).filter(f => /^S6(Cerita|Bab\d+)\.html$/.test(f))) for (const m of fs.readFileSync(path.join(__dirname, '../web/src', f), 'utf8').matchAll(/'((?:<p>(?:[^'\\]|\\.)*<\/p>)+)'/g)) {
  const h = m[1].replace(/\\'/g, "'"), g = gaya(h); n++; ok(kata(g) === kata(h), f + ' kata berubah: ' + h); ok((g.match(/<div/g) || []).length === (g.match(/<\/div>/g) || []).length, f + ' tag tidak seimbang');
  for (const u of g.matchAll(/<div class="sit">([\s\S]*?)<\/div>/g)) ok(!/^\s*"/.test(kata(u[1])), f + ' ucapan masuk ke situasi: ' + kata(u[1]).slice(0, 80));
}
ok(n > 200, 'naskah terbaca: ' + n);
console.log('OK s5-kartu-ucapan (' + n + ' halaman)');
