// Uji beban Server Gelanggang (kriteria B' Lanjutan §11.6): klien bot sungguhan lewat WebSocket ke server sungguhan
// (proses terpisah, db memori), dengan kehilangan pesan dan jitter yang disimulasikan, dan pengukuran tick + desync.
//   node tools/war-beban.js [--klien 16] [--detik 300] [--paralel 1] [--loss 0.05] [--jitter 150] [--base 40] [--tunggu 2]
//   --klien   jumlah kapten per laga (dibagi dua tim)   --paralel jumlah laga bersamaan
//   --jd 1    laga Bab 4 (semua kapten satu tim melawan Jhonpeace, kapal bernyawa maks) dengan JdGrandOn; --armada 1 menambah armada 20 kapal (G4, JdArmadaOn)
//   --loss    peluang pesan hilang tiap arah (0..1)      --jitter  tambahan tunda acak 0..N ms (urutan pesan dijaga, seperti TCP)
// Keluaran: JSON ringkas + ya/tidak tiap kriteria. Acak jaringan memakai bibit tetap (--bibit) supaya bisa diulang.
const { spawn } = require('child_process'), path = require('path'), os = require('os'), http = require('http');
const WAR = path.join(__dirname, '..', 'deploy', 'selfhost', 'war');
const WS = require(path.join(WAR, 'node_modules', 'ws'));
const Core = require(path.join(WAR, 'core', 'sim')), Bot = require(path.join(WAR, 'core', 'bot')), KL = require(path.join(WAR, 'core', 'klien'));
const Tiket = require(path.join(WAR, 'tiket'));

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? Number(process.argv[i + 1]) : d; };
const JD = arg('jd', 0), ARM = arg('armada', 0), K = arg('klien', 16), DETIK = arg('detik', 300), P = arg('paralel', 1), LOSS = arg('loss', 0.05), JIT = arg('jitter', 150), BASE = arg('base', 40);
const BIBIT = arg('bibit', 7), PORT = 18000 + Math.floor(Math.random() * 1000), RAHASIA = 'rahasia-uji-beban';
const rnd = Core.mulberry32(BIBIT);

function http_(method, p, body) {
  return new Promise((ok, gagal) => {
    const r = http.request({ host: '127.0.0.1', port: PORT, path: p, method, headers: { 'content-type': 'application/json' } }, (res) => {
      let b = ''; res.on('data', (d) => b += d); res.on('end', () => ok(JSON.parse(b)));
    });
    r.on('error', gagal); if (body) r.write(JSON.stringify(body)); r.end();
  });
}
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));

// jalur jaringan satu arah: hilang LOSS, tunda BASE + 0..JIT, urutan dijaga (tidak saling salip)
function jalur() {
  let terakhir = 0;
  return (fn, andal) => {
    if (!andal && rnd() < LOSS) return;
    const t = Math.max(terakhir, Date.now() + BASE + rnd() * JIT); terakhir = t;
    setTimeout(fn, Math.max(0, t - Date.now()));
  };
}

async function main() {
  const anak = spawn('node', [path.join(WAR, 'server.js')], {
    env: Object.assign({}, process.env, { WAR_DB: 'memori', WAR_UJI: '1', WAR_TIKET_SECRET: RAHASIA, PORT: String(PORT) }), stdio: ['ignore', 'pipe', 'inherit']
  });
  let siap = false; anak.stdout.on('data', (d) => { if (!siap && /di :/.test(d.toString())) siap = true; });
  for (let i = 0; i < 50 && !siap; i++) await tidur(100);
  if (!siap) throw new Error('server tidak naik');

  const klien = [];
  for (let g = 0; g < P; g++) {
    const o = await http_('POST', '/war/uji', JD
      ? { mode: 'jd', tim: [{ manusia: K }], cfg: { hp: 20000 }, jd: { hpAwal: 80000, hpMaks: 80000, cfg: { grandOn: 1, armadaOn: ARM ? 1 : 0 } }, durasi: DETIK + 10, seed: 100 + g, tunda: 1500 }
      : { tim: [{ manusia: Math.ceil(K / 2) }, { manusia: Math.floor(K / 2) }], durasi: DETIK + 10, seed: 100 + g, tunda: 1500 });
    for (const t of o.tiket) klien.push({ laga: o.laga, slot: t.slot, tiket: t.tiket, g });
  }
  for (let i = 0; i < 60 && (await http_('GET', '/war/stat')).laga < P; i++) await tidur(250);   // server mengklaim laga lewat heartbeat
  let akhir = 0, putus = 0;
  for (const c of klien) {
    c.naik = jalur(); c.turun = jalur(); c.kl = null; c.msg = 0;
    c.ws = new WS(`ws://127.0.0.1:${PORT}/war/ws`);
    c.ws.on('open', () => c.ws.send(JSON.stringify({ t: 'masuk', k: c.tiket })));
    c.ws.on('message', (d) => {
      const s = d.toString(), andal = !s.startsWith('{"t":"s"');   // hanya snapshot yang boleh hilang; hi/akhir/pong andal (TCP)
      c.turun(() => {
        const m = JSON.parse(s);
        if (m.t === 'hi') {
          c.kl = new KL.Klien({ you: m.you, ships: m.ships, cfg: m.cfg, jd: m.jd });
        } else if (m.t === 's' && c.kl) c.kl.terima(m, Date.now());
        else if (m.t === 'akhir') akhir += 1;
      }, andal);
    });
    c.ws.on('close', () => { putus += 1; });
    c.timer = setInterval(() => {
      if (!c.kl || c.ws.readyState !== 1) return;
      const v = c.kl.lihat(Date.now());
      let inp = { t: 0, s: 0.5, l: false, r: false };
      if (v && v.me && v.me.hidup) inp = Bot.putuskan(v.me, v.ships);
      const m = c.kl.masukan(inp);
      if (m) { const s = JSON.stringify(m); c.naik(() => { if (c.ws.readyState === 1) c.ws.send(s); }); }
    }, Core.C.DT * 1000);
  }
  await tidur(5000);                                  // pemanasan: jangan hitung 5 dtk pertama
  await http_('GET', '/war/stat?reset=1');
  for (const c of klien) if (c.kl) { c.kl.stat = { snap: 0, n: 0, lompat: 0, maks: 0, corr: [], terlambat: 0 }; }
  const t0 = Date.now();
  const cuplik = [];
  while (Date.now() - t0 < DETIK * 1000) { await tidur(Math.min(30000, DETIK * 1000 - (Date.now() - t0))); cuplik.push(await http_('GET', '/war/stat')); }
  const stat = await http_('GET', '/war/stat');
  for (const c of klien) { clearInterval(c.timer); }
  const semua = [], rk = klien.filter((c) => c.kl).map((c) => c.kl.ringkas());
  for (const c of klien) if (c.kl) semua.push(...c.kl.stat.corr);
  semua.sort((a, b) => a - b);
  const pc = (p) => semua.length ? semua[Math.min(semua.length - 1, Math.floor(semua.length * p))] : 0;
  const ring = { klienTersambung: rk.length, snapshot: semua.length, koreksiP50: +pc(0.5).toFixed(2), koreksiP99: +pc(0.99).toFixed(2), koreksiMaks: +Math.max(0, ...rk.map((r) => r.maks)).toFixed(1), lompatTerlihat: rk.reduce((a, r) => a + r.lompat, 0) };
  const hasil = {
    setelan: { mode: JD ? (ARM ? 'jd + armada 20 kapal' : 'jd') : 'bebas', klienPerLaga: K, paralel: P, detik: DETIK, loss: LOSS, jitterMs: JIT, baseMs: BASE, inti: os.cpus().length },
    server: stat, klien: ring,
    cpuMaksCuplikan: Math.max(...cuplik.map((c) => c.cpuPersenSatuCore)),
    kriteria: {
      'tick p99 <= 30 ms': stat.durasiMs.p99 <= 30,
      'telat jadwal p99 <= 30 ms': stat.telatMs.p99 <= 30,
      'tanpa lompatan terlihat (koreksi > 60 u)': ring.lompatTerlihat === 0,
      'koreksi p99 <= 8 u (kurang dari sepertiga panjang kapal)': ring.koreksiP99 <= 8
    }
  };
  console.log(JSON.stringify(hasil, null, 1));
  for (const c of klien) try { c.ws.close(); } catch (e) { /* abaikan */ }
  anak.kill('SIGTERM');
  setTimeout(() => process.exit(Object.values(hasil.kriteria).every(Boolean) ? 0 : 2), 500);
}
main().catch((e) => { console.error(e); process.exit(1); });
