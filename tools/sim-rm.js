// Kalibrasi Pertempuran Jalur Utara (Raja Minyak, 0139) memakai inti simulasi web/src/ArenaUtara.html.
// Pemakaian: node tools/sim-rm.js [ulang=20] [dmgKu=88] [dmgMusuh=1]   (env EP/EA/EU = damage pasukan/admiral/kapal utama, HP, PD = Black Pearl DPS)
// Kapten dikemudikan AI (bukan pemain sungguhan) -> hasil adalah perkiraan kasar, bukan janji.
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'web', 'src', 'ArenaUtara.html'), 'utf8');
const js = src.split('<script>')[1].split('</script>')[0];
const win = {}; vm.runInNewContext(js, { window: win, document: {}, Math, Date, console });
const S = win.MTUTARA._sim;
const N = +(process.argv[2] || 20), base = +(process.argv[3] || 88), dm = +(process.argv[4] || 1);
const EP = +(process.env.EP || 40), EA = +(process.env.EA || 64), EU = +(process.env.EU || 70), PD = +(process.env.PD || 30);
const skala = n => n >= 8 ? 1 : n === 7 ? 0.93 : 0.85;
// pengali meriam: 1 tanpa upgrade, 2 upgrade penuh, 5 Warlord
const komposisi = [
  ['8 kapten, 0 Warlord, upgrade sedang (x1,5)', 8, 0, 1.5], ['8 kapten, 1 Warlord', 8, 1, 1.5], ['8 kapten, 2 Warlord', 8, 2, 1.5],
  ['8 kapten, 4 Warlord', 8, 4, 1.5], ['6 kapten, 0 Warlord', 6, 0, 1.5], ['6 kapten, 1 Warlord', 6, 1, 1.5], ['6 kapten, 2 Warlord', 6, 2, 1.5]
];
for (const [nama, n, wl, up] of komposisi) {
  let menang = 0, det = 0, sisa = 0;
  for (let i = 0; i < N; i++) {
    const dmg = []; for (let k = 0; k < n; k++) dmg.push(Math.round(base * (k < wl ? 5 : up)));
    const sk = skala(n) * dm;
    const r = S.sim({ seed: 1000 + i * 7919, n, dmg, hp: +(process.env.HP || 3000), dmgMusuh: { p: EP * sk, a: EA * sk, u: EU * 2 * sk }, pearlDps: PD });
    if (r.menang) { menang++; det += r.detik; } else sisa += r.sisa;
  }
  console.log(nama.padEnd(44), 'menang', String(Math.round(menang / N * 100)).padStart(3) + '%', menang ? ' rata-rata ' + Math.round(det / menang / 60 * 10) / 10 + ' mnt' : '', menang < N ? ' sisa musuh (kalah) ' + Math.round(sisa / (N - menang) * 10) / 10 : '');
}
