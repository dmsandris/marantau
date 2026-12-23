/* Server Mahjong Mutiara (marantau-mj).
 *   - WebSocket di /mj/ws (Caddy: handle /mj/* -> mj:8091). Pesan pertama klien: {t:'masuk', k:<tiket dari api_mahjong>}.
 *   - Klien -> server: {t:'aksi', n, a:{a,u,jenis}} · {t:'cepat', i} · {t:'lanjut'} · {t:'kembali'} · {t:'ping'}.  Server -> klien: hi, s (keadaan), ok, cepat, keluar, tutup, err.
 *   - Postgres hanya disentuh lewat game.ks_mj_* (heartbeat tiap 2 dtk, ambil di awal, simpan tiap tangan).
 *   - /healthz (juga /mj/healthz) dan /mj/stat. */
'use strict';
const http = require('http');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const Tiket = require('./tiket');
const { Ruang } = require('./ruang');
const Dbm = require('./db');
const Pantau = require('./dbpantau');

const TICK_MS = 100, HEARTBEAT_MS = 2000;

function buatServer(env, opsi) {
  opsi = opsi || {};
  const log = opsi.log || ((m) => console.log(new Date().toISOString() + ' ' + m));
  const rahasia = env.MJ_TIKET_SECRET || '';
  const db = Pantau.bungkus(opsi.db || Dbm.pg(env), { batasMs: Number(env.MJ_DB_BATAS_MS || 6000) });
  const serverId = crypto.randomBytes(6).toString('hex');
  const maksKlien = Number(env.MJ_MAKS_KLIEN || 120);
  const rooms = new Map();
  const st = { mulai: Date.now(), meja: 0, selesai: 0 };
  let klienN = 0, berhenti = false, hbBerjalan = false, hbGalat = '', hbGalatAt = 0, timer = null, hbTimer = null;

  const stat = () => ({ meja: rooms.size, klien: klienN, mejaDimulai: st.meja, mejaSelesai: st.selesai, db: db.kesehatan(),
    rssMB: Math.round(process.memoryUsage().rss / 1048576), detik: Math.round((Date.now() - st.mulai) / 1000) });

  // Database tiap meja: id server ikut di setiap panggilan.
  const dbMeja = {
    lepas: (id) => db.lepas(id, serverId),
    simpan: (id, no, isi) => db.simpan(id, serverId, no, isi),
    tutup: (id, alasan) => db.tutupMeja(id, serverId, alasan)
  };

  function buang(id, r) {
    st.selesai += 1; rooms.delete(id);
    setTimeout(() => r.tutupSoket(), 3000).unref();
  }
  function loop() {
    const now = Date.now();
    for (const [id, r] of rooms) {
      try { if (r.tick(now)) buang(id, r); }
      catch (e) {
        log(`meja ${id}: galat ${e.stack}`);
        r.hentikan('galat server'); buang(id, r);
        dbMeja.tutup(id, 'galat server').catch((x) => log(`meja ${id}: gagal ditutup: ${x.message}`));
      }
    }
  }

  async function heartbeat() {
    if (hbBerjalan || berhenti) return;
    hbBerjalan = true;
    try {
      const r = await db.heartbeat(serverId, Array.from(rooms.keys()));
      for (const id of (r && r.batal) || []) { const rm = rooms.get(id); if (rm) { rm.hentikan('meja dibatalkan'); buang(id, rm); } }
      for (const [id, daftar] of Object.entries((r && r.pergi) || {})) { const rm = rooms.get(Number(id)); if (rm) rm.pergi(daftar); }
      for (const id of (r && r.mulai) || []) {
        if (rooms.has(id)) continue;
        const data = await db.ambil(id, serverId);
        if (!data) continue;
        rooms.set(id, new Ruang(data, { db: dbMeja, log })); st.meja += 1;
        log(`meja ${id} dimulai: ${data.level} ${data.jenis}, ${data.kursi.filter((k) => !k.bandar).length} kapten`);
      }
    } catch (e) {
      if (e.message !== hbGalat || Date.now() - hbGalatAt > 30000) { log('heartbeat gagal: ' + e.message); hbGalat = e.message; hbGalatAt = Date.now(); }
    }
    hbBerjalan = false;
  }

  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    const json = (kode, o) => { res.writeHead(kode, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
    if (u.pathname === '/healthz' || u.pathname === '/mj/healthz') { const kes = db.kesehatan(); return json(kes.sehat ? 200 : 503, { ok: kes.sehat, meja: rooms.size, db: kes }); }
    if (u.pathname === '/mj/stat') return json(200, stat());
    json(404, { galat: 'tidak ada' });
  });
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024, perMessageDeflate: false });
  server.on('upgrade', (req, socket, head) => {
    const u = new URL(req.url, 'http://x');
    if (u.pathname !== '/mj/ws' || klienN >= maksKlien) { socket.destroy(); return; }
    wss.handleUpgrade(req, socket, head, (ws) => sambungan(ws));
  });
  function sambungan(ws) {
    klienN += 1;
    let ruang = null, kursi = null, jatah = 0, jendela = 0;
    const batas = setTimeout(() => { if (!ruang) ws.close(4002, 'tiket'); }, 5000);
    ws.on('message', (data) => {
      const now = Date.now();
      if (now - jendela > 1000) { jendela = now; jatah = 0; }
      if (++jatah > 20) return ws.close(1008, 'terlalu cepat');
      let m; try { m = JSON.parse(data.toString()); } catch (e) { return ws.close(4003, 'bentuk'); }
      if (!m || typeof m !== 'object') return ws.close(4003, 'bentuk');
      if (!ruang) {
        if (m.t !== 'masuk') return ws.close(4002, 'tiket');
        const t = Tiket.periksa(rahasia, m.k, now);
        if (!t.ok) { ws.send(JSON.stringify({ t: 'err', m: 'tiket ' + t.alasan })); return ws.close(4002, 'tiket'); }
        const r = rooms.get(t.meja);
        const k = r && !r.selesai ? r.kursiDariPid(t.pid) : null;
        if (k === null) { ws.send(JSON.stringify({ t: 'err', m: 'meja belum mulai atau Kapten tidak duduk di sini' })); return ws.close(4004, 'meja'); }
        ruang = r; kursi = k; clearTimeout(batas);
        r.sambung(k, ws, now);
        return;
      }
      // kursi bisa sudah berpindah penghuni: soket lama tidak boleh menggerakkannya
      if (!ruang.kursi[kursi] || ruang.kursi[kursi].ws !== ws) return;
      if (m.t === 'aksi') ruang.aksi(kursi, m.n, m.a, now);
      else if (m.t === 'cepat') ruang.ucap(kursi, m.i, now);
      else if (m.t === 'lanjut') ruang.lanjut(kursi, now);
      else if (m.t === 'kembali') ruang.kembali(kursi, now);
      else if (m.t === 'ping') ws.send('{"t":"pong"}');
    });
    ws.on('close', () => { klienN -= 1; clearTimeout(batas); if (ruang) ruang.putus(kursi, ws); });
    ws.on('error', () => {});
  }

  function mulai(port) {
    return new Promise((ok) => {
      server.listen(port, '0.0.0.0', () => {
        log(`Server Mahjong ${serverId} di :${server.address().port}${rahasia ? '' : ' (TANPA rahasia tiket)'}`);
        timer = setInterval(loop, TICK_MS); hbTimer = setInterval(heartbeat, HEARTBEAT_MS); heartbeat();
        ok(server.address().port);
      });
    });
  }
  // Dimatikan (deploy / restart): tiap meja ditutup di database, tumpukan tersimpan langsung kembali ke kapten.
  async function henti() {
    berhenti = true; clearInterval(timer); clearInterval(hbTimer);
    await Promise.all(Array.from(rooms, async ([id, r]) => {
      r.hentikan('server dimulai ulang');
      try { if (r.janji) await r.janji; await dbMeja.tutup(id, 'server dimulai ulang'); } catch (e) { log(`meja ${id}: gagal ditutup: ${e.message}`); }
      r.tutupSoket();
    }));
    rooms.clear();
    wss.close(); await new Promise((ok) => { server.close(ok); server.closeAllConnections(); }); await db.tutup();
  }
  return { mulai, henti, stat, rooms, db, serverId, heartbeat };
}

module.exports = { buatServer };

if (require.main === module) {
  const s = buatServer(process.env);
  s.mulai(Number(process.env.PORT || 8091));
  const keluar = () => { s.henti().then(() => process.exit(0), () => process.exit(1)); setTimeout(() => process.exit(0), 6000).unref(); };
  process.on('SIGTERM', keluar); process.on('SIGINT', keluar);
}
