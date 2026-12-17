/* Server Gelanggang (marantau-war) · prototipe Fase B'.
 *   - WebSocket di /war/ws (Caddy: handle /war/* -> war:8090). Pesan pertama klien: {t:'masuk', k:<tiket>}.
 *   - Satu loop 20 Hz untuk semua laga. Postgres hanya disentuh lewat game.war_* (heartbeat tiap 2 dtk, ambil di awal, simpan, selesai).
 *   - /war/healthz (juga /healthz), /war/stat (angka beban). Dengan WAR_DB=memori dan WAR_UJI=1: POST /war/uji membuat laga uji
 *     tanpa Postgres (dipakai tools/war-beban.js dan tes).
 */
'use strict';
const http = require('http');
const crypto = require('crypto');
const { performance } = require('perf_hooks');
const { WebSocketServer } = require('ws');
const Tiket = require('./tiket');
const { Ruang } = require('./ruang');
const Core = require('./core/sim');
const Dbm = require('./db');
const Pantau = require('./dbpantau');

const C = Core.C, TICK_MS = C.DT * 1000;

function buatServer(env, opsi) {
  opsi = opsi || {};
  const log = opsi.log || ((m) => console.log(new Date().toISOString() + ' ' + m));
  const rahasia = env.WAR_TIKET_SECRET || '';
  const memori = env.WAR_DB === 'memori';
  const uji = memori && env.WAR_UJI === '1';
  const db = Pantau.bungkus(opsi.db || (memori ? Dbm.memori() : Dbm.pg(env)), { batasMs: Number(env.WAR_DB_BATAS_MS || 6000) });
  const serverId = crypto.randomBytes(6).toString('hex');
  const maksKlien = Number(env.WAR_MAKS_KLIEN || 64);
  const rooms = new Map();
  const dur = new Float64Array(12000), telat = new Float64Array(12000);
  const st = { n: 0, bytes: 0, pesan: 0, b0: 0, p0: 0, mulai: Date.now(), cpu0: process.cpuUsage(), tHitung: 0, laga: 0, selesai: 0 };
  let hbGalat = '', hbGalatAt = 0, hbBerjalan = false, berhenti = false, jadwal = performance.now() + TICK_MS, timer = null, hbTimer = null, klienN = 0;

  // ---------- statistik ----------
  const persen = (arr, n, p) => { if (!n) return 0; const a = Array.from(arr.subarray(0, Math.min(n, arr.length))).sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(a.length * p))]; };
  const totBytes = () => { let b = st.bytes; for (const r of rooms.values()) b += r.bytes; return b; };
  const totPesan = () => { let b = st.pesan; for (const r of rooms.values()) b += r.pesanKeluar; return b; };
  function stat() {
    const n = st.n, cpu = process.cpuUsage(st.cpu0), detik = (Date.now() - st.mulai) / 1000;
    return {
      laga: rooms.size, klien: klienN, tick: n, db: db.kesehatan(),
      durasiMs: { p50: persen(dur, n, 0.5), p99: persen(dur, n, 0.99), maks: persen(dur, n, 1) },
      telatMs: { p50: persen(telat, n, 0.5), p99: persen(telat, n, 0.99), maks: persen(telat, n, 1) },
      cpuPersenSatuCore: Math.round(((cpu.user + cpu.system) / 1000) / (detik * 10) * 10) / 10,
      rssMB: Math.round(process.memoryUsage().rss / 1048576), detik: Math.round(detik),
      kbDetik: Math.round((totBytes() - st.b0) / 1024 / Math.max(detik, 1) * 10) / 10, pesanDetik: Math.round((totPesan() - st.p0) / Math.max(detik, 1)),
      lagaSelesai: st.selesai
    };
  }
  function resetStat() { st.n = 0; st.b0 = totBytes(); st.p0 = totPesan(); st.mulai = Date.now(); st.cpu0 = process.cpuUsage(); }

  // ---------- loop 20 Hz ----------
  function loop() {
    if (berhenti) return;
    const t0 = performance.now(), now = Date.now();
    const lt = Math.max(0, t0 - jadwal);
    for (const [id, r] of rooms) {
      let selesai = false;
      try { selesai = r.tick(now); } catch (e) { log(`laga ${id}: galat tick ${e.stack}`); r.hentikan('galat'); selesai = true; }
      if (selesai || r.selesai) {
        st.bytes += r.bytes; st.pesan += r.pesanKeluar; st.selesai += 1;
        setTimeout(() => { r.tutupSoket(); }, 3000);
        rooms.delete(id);
      }
    }
    const d = performance.now() - t0, i = st.n % dur.length;
    dur[i] = d; telat[i] = lt; st.n += 1;
    jadwal += TICK_MS;
    if (performance.now() - jadwal > 4 * TICK_MS) jadwal = performance.now();   // tertinggal jauh: sinkron ulang, jangan kejar
    timer = setTimeout(loop, Math.max(0, jadwal - performance.now()));
  }

  // ---------- heartbeat DB ----------
  async function heartbeat() {
    if (hbBerjalan || berhenti) return;
    hbBerjalan = true;
    try {
      const r = await db.heartbeat(serverId, Array.from(rooms.keys()));
      for (const id of (r && r.batal) || []) { const rm = rooms.get(id); if (rm) { rm.hentikan('batal'); setTimeout(() => rm.tutupSoket(), 1000); rooms.delete(id); } }
      for (const id of (r && r.mulai) || []) {
        if (rooms.has(id)) continue;
        const laga = await db.ambil(id);
        if (!laga) continue;
        rooms.set(id, new Ruang(laga, { db, log })); st.laga += 1;
        log(`laga ${id} dimulai: ${laga.peserta.length} kapal, mode ${laga.mode}, mulai ${new Date(laga.mulaiMs).toISOString()}`);
      }
    } catch (e) { if (e.message !== hbGalat || Date.now() - hbGalatAt > 30000) { log('heartbeat gagal: ' + e.message); hbGalat = e.message; hbGalatAt = Date.now(); } }
    hbBerjalan = false;
  }

  // ---------- HTTP + WebSocket ----------
  const baca = (req, maks) => new Promise((ok, gagal) => {
    let b = ''; req.on('data', (d) => { b += d; if (b.length > maks) { gagal(new Error('terlalu besar')); req.destroy(); } }); req.on('end', () => ok(b)); req.on('error', gagal);
  });
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x');
    const json = (kode, o) => { res.writeHead(kode, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
    if (u.pathname === '/healthz' || u.pathname === '/war/healthz') { const kes = db.kesehatan(); return json(kes.sehat ? 200 : 503, { ok: kes.sehat, laga: rooms.size, db: kes }); }   // 503 -> Docker menandai unhealthy -> terlihat di Panel Ops
    if (u.pathname === '/war/stat') { if (uji && u.searchParams.get('reset')) resetStat(); return json(200, stat()); }
    if (u.pathname === '/war/uji' && uji && req.method === 'POST') {
      try {
        const o = JSON.parse(await baca(req, 4096)), peserta = [], tiket = [], exp = Math.floor(Date.now() / 1000) + 600;
        const id = (opsi.nextId = (opsi.nextId || 1000) + 1);
        let slot = 0;
        const tambah = (tim, bot) => {
          slot += 1;
          const pid = crypto.randomUUID();
          peserta.push({ slot, pid: bot ? null : pid, nama: (bot ? 'Bot ' : 'Kapten ') + slot, tim, bot, cfg: o.cfg || {} });
          if (!bot) tiket.push({ slot, tim, tiket: Tiket.buat(rahasia, pid, id, exp) });
        };
        for (let t = 0; t < (o.tim || []).length; t++) { for (let i = 0; i < (o.tim[t].manusia | 0); i++) tambah(t, false); for (let i = 0; i < (o.tim[t].bot | 0); i++) tambah(t, true); }
        const jdMode = o.mode === 'jd';                // laga Bab 4 uji: semua satu tim melawan Jhonpeace
        db.tambah({ id, mode: jdMode ? 'jd' : 'bebas', seed: o.seed | 0 || 12345, mulaiMs: Date.now() + (o.tunda | 0), durasi: o.durasi || 300, peserta,
          jd: jdMode ? Object.assign({ hpAwal: 80000, hpMaks: 80000, cfg: {} }, o.jd || {}) : undefined });
        return json(200, { laga: id, tiket });
      } catch (e) { return json(400, { galat: e.message }); }
    }
    json(404, { galat: 'tidak ada' });
  });
  const wss = new WebSocketServer({ noServer: true, maxPayload: 2048, perMessageDeflate: false });
  server.on('upgrade', (req, socket, head) => {
    const u = new URL(req.url, 'http://x');
    if (u.pathname !== '/war/ws' || klienN >= maksKlien) { socket.destroy(); return; }
    wss.handleUpgrade(req, socket, head, (ws) => sambungan(ws));
  });
  function sambungan(ws) {
    klienN += 1;
    let ruang = null, slot = null;
    const batas = setTimeout(() => { if (!ruang) ws.close(4002, 'tiket'); }, 5000);
    ws.on('message', (data) => {
      let m; try { m = JSON.parse(data.toString()); } catch (e) { return ws.close(4003, 'bentuk'); }
      const now = Date.now();
      if (!ruang) {
        if (!m || m.t !== 'masuk') return ws.close(4002, 'tiket');
        const t = Tiket.periksa(rahasia, m.k, now);
        if (!t.ok) { ws.send(JSON.stringify({ t: 'err', m: 'tiket ' + t.alasan })); return ws.close(4002, 'tiket'); }
        const r = rooms.get(t.laga);
        const s = r && !r.selesai ? r.slotDariPid(t.pid) : null;
        if (s === null) { ws.send(JSON.stringify({ t: 'err', m: 'laga tidak ditemukan atau Anda bukan peserta' })); return ws.close(4004, 'laga'); }
        ruang = r; slot = s; clearTimeout(batas);
        r.sambung(s, ws, now);
        return;
      }
      if (!ruang.masuk(slot, m, now)) ws.close(1008, 'terlalu cepat');
    });
    ws.on('close', () => { klienN -= 1; clearTimeout(batas); if (ruang) ruang.putus(slot, ws); });
    ws.on('error', () => {});
  }

  function mulai(port) {
    return new Promise((ok) => {
      server.listen(port, '0.0.0.0', () => {
        log(`Server Gelanggang ${serverId} di :${server.address().port} (db ${memori ? 'memori' : 'pg'}${rahasia ? '' : ', TANPA rahasia tiket'})`);
        jadwal = performance.now() + TICK_MS; loop(); hbTimer = setInterval(heartbeat, 2000); heartbeat();
        ok(server.address().port);
      });
    });
  }
  async function henti() {
    berhenti = true; clearTimeout(timer); clearInterval(hbTimer);
    for (const r of rooms.values()) { r.hentikan('server berhenti'); r.tutupSoket(); }
    wss.close(); await new Promise((ok) => server.close(ok)); await db.tutup();
  }
  return { mulai, henti, stat, rooms, db, serverId, resetStat, heartbeat };
}

module.exports = { buatServer };

if (require.main === module) {
  const s = buatServer(process.env);
  s.mulai(Number(process.env.PORT || 8090));
  const keluar = () => { s.henti().then(() => process.exit(0), () => process.exit(1)); setTimeout(() => process.exit(0), 4000).unref(); };
  process.on('SIGTERM', keluar); process.on('SIGINT', keluar);
}
