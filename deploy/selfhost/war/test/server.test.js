// Integrasi: server sungguhan + WebSocket sungguhan (butuh paket ws: jalankan lewat `npm test` di deploy/selfhost/war, bukan CI akar).
'use strict';
const http = require('http');
const WS = require('ws');
const { buatServer } = require('../server');
const Tiket = require('../tiket');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const RAHASIA = 'rahasia-uji-integrasi';
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
function req(port, method, path, body) {
  return new Promise((ok, no) => {
    const r = http.request({ host: '127.0.0.1', port, path, method, headers: { 'content-type': 'application/json' } }, (res) => { let b = ''; res.on('data', (d) => b += d); res.on('end', () => ok({ kode: res.statusCode, json: JSON.parse(b) })); });
    r.on('error', no); if (body) r.write(JSON.stringify(body)); r.end();
  });
}
const sambung = (port, tiket) => new Promise((ok) => {
  const ws = new WS(`ws://127.0.0.1:${port}/war/ws`), pesan = [];
  ws.on('message', (d) => pesan.push(JSON.parse(d.toString())));
  ws.on('open', () => ws.send(JSON.stringify({ t: 'masuk', k: tiket })));
  ws.pesan = pesan; ws.tutup = new Promise((r) => ws.on('close', (kode) => r(kode)));
  ok(ws);
});
const sampai = async (f, ket) => { for (let i = 0; i < 150; i++) { if (f()) return; await tidur(100); } assert(false, 'batas waktu: ' + ket); };

(async () => {
  const s = buatServer({ WAR_DB: 'memori', WAR_UJI: '1', WAR_TIKET_SECRET: RAHASIA }, { log: () => { } });
  const port = await s.mulai(0);
  assert((await req(port, 'GET', '/healthz')).json.ok === true && (await req(port, 'GET', '/war/healthz')).json.ok === true, 'healthz');
  assert((await req(port, 'GET', '/tidak-ada')).kode === 404, '404');
  const o = (await req(port, 'POST', '/war/uji', { tim: [{ manusia: 2 }, { manusia: 1, bot: 1 }], durasi: 60, seed: 4 })).json;
  assert(o.laga && o.tiket.length === 3, 'laga uji dibuat: ' + JSON.stringify(o).slice(0, 100));
  await sampai(() => s.stat().laga === 1, 'server mengklaim laga lewat heartbeat');

  // tiket salah / laga lain / tanpa masuk
  const palsu = await sambung(port, o.tiket[0].tiket.replace(/.$/, (c) => c === '0' ? '1' : '0'));
  assert((await palsu.tutup) === 4002, 'tiket palsu ditolak (4002)');
  const laginLain = await sambung(port, Tiket.buat(RAHASIA, '00000000-0000-4000-8000-000000000001', o.laga, Math.floor(Date.now() / 1000) + 60));
  assert((await laginLain.tutup) === 4004, 'bukan peserta ditolak (4004)');
  const kosong = new WS(`ws://127.0.0.1:${port}/war/ws`); kosong.on('open', () => kosong.send(JSON.stringify({ t: 'in', i: [] })));
  assert(await new Promise((r) => kosong.on('close', (k) => r(k))) === 4002, 'pesan pertama bukan masuk -> ditutup');
  const lama = await sambung(port, Tiket.buat(RAHASIA, o.tiket[0].tiket.split('.')[0], o.laga, Math.floor(Date.now() / 1000) - 5));
  assert((await lama.tutup) === 4002, 'tiket kedaluwarsa ditolak');

  // klien sah: hi, snapshot 10 Hz, pong
  const w = await sambung(port, o.tiket[0].tiket);
  await sampai(() => w.pesan.filter((m) => m.t === 's').length >= 5, 'snapshot tiba');
  const hi = w.pesan.find((m) => m.t === 'hi');
  assert(hi && hi.you === o.tiket[0].slot && hi.laga === o.laga && hi.ships.length === 4, 'hi: ' + JSON.stringify(hi).slice(0, 120));
  w.send(JSON.stringify({ t: 'ping', c: 5 }));
  await sampai(() => w.pesan.some((m) => m.t === 'pong' && m.c === 5), 'pong');
  w.send('bukan json'); assert((await w.tutup) === 4003, 'JSON rusak diputus (4003)');
  const st = s.stat();
  assert(st.tick > 5 && st.durasiMs.p99 < 30, 'statistik: ' + JSON.stringify(st));
  const kes = (await req(port, 'GET', '/war/healthz')).json.db;
  assert(kes && kes.ok === true && kes.gagalBeruntun === 0, 'healthz memuat kesehatan database: ' + JSON.stringify(kes));
  await s.henti();

  // heartbeat DB yang menggantung sekali tidak boleh menghentikan heartbeat selamanya: batas 300 ms, ulang tiap 2 dtk, laga tetap dimulai
  {
    let n = 0; const dbm = require('../db').memori();
    const db = Object.assign({}, dbm, { heartbeat: (sid, ids) => (++n === 1 ? new Promise(() => { }) : dbm.heartbeat(sid, ids)) });
    const s2 = buatServer({ WAR_DB: 'memori', WAR_UJI: '1', WAR_TIKET_SECRET: RAHASIA, WAR_DB_BATAS_MS: '300' }, { log: () => { }, db });
    const p2 = await s2.mulai(0);
    const o2 = (await req(p2, 'POST', '/war/uji', { tim: [{ manusia: 1 }, { bot: 1 }], durasi: 30, seed: 5 })).json;
    assert(o2.laga, 'laga uji kedua dibuat');
    await sampai(() => s2.stat().laga === 1, 'laga dimulai walau heartbeat pertama menggantung');
    const k2 = (await req(p2, 'GET', '/war/healthz')).json.db;
    assert(k2.ok === true && k2.gagal === 1 && k2.sukses >= 1, 'kesehatan DB sesudah pulih: ' + JSON.stringify(k2));
    await s2.henti();
  }
  console.log('server OK');
})().catch((e) => { console.error(e); process.exit(1); });
