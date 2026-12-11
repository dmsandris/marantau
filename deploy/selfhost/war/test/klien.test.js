// Prediksi + rekonsiliasi + interpolasi di atas Ruang sungguhan, dengan jaringan tiruan DETERMINISTIK (jam virtual, bibit tetap):
// kehilangan pesan 5% dan jitter 0..150 ms (urutan dijaga). Tanpa lompatan terlihat dan koreksi kecil.
'use strict';
const { Ruang } = require('../ruang');
const Core = require('../core/sim');
const Bot = require('../core/bot');
const KL = require('../core/klien');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };

function simulasi(loss, base, jitter, bibit, n) {
  const rnd = Core.mulberry32(bibit), db = { async simpanHp() { return {}; }, async selesai() { return {}; } };
  const peserta = []; for (let i = 1; i <= n; i++) peserta.push({ slot: i, pid: 'p' + i, nama: 'K' + i, tim: i % 2, bot: false, cfg: {} });
  const r = new Ruang({ id: 1, mode: 'bebas', seed: 5, mulaiMs: 0, durasi: 600, peserta }, { db });
  let T = 0;
  const jalur = () => { let akhir = 0; return (fn, andal) => { if (!andal && rnd() < loss) return; akhir = Math.max(akhir, T + base + rnd() * jitter); antre.push([akhir, fn]); }; };
  const antre = [];
  const cl = peserta.map((p) => {
    const c = { slot: p.slot, naik: jalur(), turun: jalur(), kl: null };
    c.ws = { send: (s) => c.turun(() => { const m = JSON.parse(s); if (m.t === 'hi') c.kl = new KL.Klien({ you: m.you, ships: m.ships, cfg: m.cfg }); else if (c.kl) c.kl.terima(m, T); }, !s.startsWith('{"t":"s"')), close() { } };
    r.sambung(p.slot, c.ws, 0);
    return c;
  });
  for (let langkah = 0; langkah < 20 * 120; langkah++) {      // 120 dtk
    T = langkah * 50;
    antre.sort((a, b) => a[0] - b[0]);
    while (antre.length && antre[0][0] <= T) antre.shift()[1]();
    r.tick(T);
    for (const c of cl) {
      if (!c.kl) continue;
      const v = c.kl.lihat(T); let inp = { t: 0, s: 0.5 };
      if (v && v.me && v.me.hidup) inp = Bot.putuskan(v.me, v.ships);
      const m = c.kl.masukan(inp);
      if (m) { const js = JSON.stringify(m); c.naik(() => r.masuk(c.slot, JSON.parse(js), T)); }
    }
    if (r.selesai) break;
  }
  const corr = []; let lompat = 0, snap = 0;
  for (const c of cl) { corr.push(...c.kl.stat.corr); lompat += c.kl.stat.lompat; snap += c.kl.stat.n; }
  corr.sort((a, b) => a - b);
  return { p50: corr[Math.floor(corr.length * 0.5)], p99: corr[Math.floor(corr.length * 0.99)], maks: corr[corr.length - 1], lompat, snap, tick: r.S.tick, tembak: r.S.ships.reduce((a, s) => a + s.dmg, 0) };
}

const bagus = simulasi(0, 20, 0, 3, 6);
assert(bagus.snap > 3000 && bagus.p99 <= 4, 'jaringan bersih: koreksi p99 <= 4: ' + JSON.stringify(bagus));
const buruk = simulasi(0.05, 40, 150, 3, 6);
assert(buruk.snap > 2500, 'snapshot cukup: ' + JSON.stringify(buruk));
assert(buruk.lompat === 0, 'tanpa lompatan terlihat (loss 5%, jitter 150 ms): ' + JSON.stringify(buruk));
assert(buruk.p99 <= 8, 'koreksi p99 <= 8 unit (kurang dari sepertiga panjang kapal): ' + JSON.stringify(buruk));
assert(buruk.tembak > 0, 'laga benar-benar terjadi (ada damage)');
const ulang = simulasi(0.05, 40, 150, 3, 6);
assert(JSON.stringify(ulang) === JSON.stringify(buruk), 'simulasi deterministik');
console.log('klien OK', JSON.stringify({ bersih: bagus, loss5_jitter150: buruk }));
