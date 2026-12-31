/* marantau-pm · penghitung nilai BroomBack Island.
 *   Tiap detik (tiap 10 detik bila sepi) mengambil catatan permainan yang antre, memainkannya ulang dengan inti yang sama
 *   dengan yang dipakai HP (inti/), lalu menulis nilainya. Tidak menerima sambungan pemain; hanya /healthz di jaringan dalam. */
'use strict';
const http = require('http');
const I = require('./inti');
const Pantau = require('./dbpantau');

function nilai(m) { const h = I.periksa(m.kode, Number(m.bibit), m.log, Number(m.lewat)); return h; }

function buatServer(env, opsi) {
  opsi = opsi || {};
  const log = opsi.log || ((t) => console.log(new Date().toISOString() + ' ' + t));
  const db = Pantau.bungkus(opsi.db || require('./db').pg(env), { batasMs: 10000 });
  const st = { mulai: Date.now(), dinilai: 0, ditolak: 0 };
  let henti = false, timer = null;
  async function putaran() {
    let jeda = 5000;
    try {
      const r = await db.ambil(I.V); jeda = r.main.length ? 50 : r.ramai ? 1000 : 10000;
      for (const m of r.main) {
        const h = nilai(m); await db.nilai(m.id, h); st.dinilai += 1;
        if (!h.ok) { st.ditolak += 1; log('ditolak ' + m.kode + ' ' + m.id + ': ' + h.alasan); }
      }
    } catch (e) { log('galat: ' + e.message); }
    if (!henti) timer = setTimeout(putaran, jeda);
    return jeda;
  }
  const server = http.createServer((req, res) => {
    const k = db.kesehatan(), ada = req.url === '/healthz';
    res.writeHead(ada ? (k.sehat ? 200 : 503) : 404, { 'content-type': 'application/json' }); res.end(JSON.stringify(ada ? { ok: k.sehat, versi: I.V, permainan: I.KODE.length, st, db: k } : {}));
  });
  return { server, putaran, mulai() { server.listen(Number(env.PORT || 8092)); putaran(); log('penghitung nilai siap, versi ' + I.V + ', ' + I.KODE.length + ' permainan'); }, tutup() { henti = true; clearTimeout(timer); server.close(); return db.tutup(); } };
}
module.exports = { buatServer, nilai };
if (require.main === module) { const s = buatServer(process.env); s.mulai(); for (const t of ['SIGTERM', 'SIGINT']) process.on(t, () => { s.tutup(); setTimeout(() => process.exit(0), 500); }); }
