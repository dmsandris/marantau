/* Ruang = satu laga. Tidak tahu soal jaringan atau jam: soket hanya objek ber-send(string)/close(), jam disuntikkan lewat tick(nowMs).
 * Aturan keras (anti-curang):
 *   - server mengonsumsi TEPAT satu masukan per tick per kapten (antrean maks 4; kelebihan dibuang dari yang terlama),
 *     jadi kecepatan tak bisa dipercepat dengan mengirim masukan lebih cepat;
 *   - masukan kosong -> masukan terakhir diulang tanpa menembak; kapten terputus -> kapal diam (layar setengah, kemudi lurus);
 *   - damage, posisi, stat, reload hanya dihitung di inti (core/sim.js) dari stat beku; klien tidak pernah mengirimnya.
 */
'use strict';
const Core = require('./core/sim');
const Bot = require('./core/bot');
const C = Core.C;

const ANTRE_MAKS = 4, SIMPAN_TICK = 100, SELANG_Q = 200;
const DIAM = { q: 0, t: 0, s: 0.5, l: false, r: false };

class Ruang {
  constructor(laga, opsi) {
    this.id = laga.id; this.mode = laga.mode; this.mulaiMs = laga.mulaiMs; this.durasi = laga.durasi;
    this.peserta = laga.peserta;
    this.db = opsi.db; this.log = opsi.log || (() => {});
    this.S = Core.buat(laga.seed, laga.peserta.map((p) => ({ slot: p.slot, tim: p.tim, nama: p.nama, bot: p.bot, cfg: p.cfg })), laga.durasi);
    this.kl = new Map();             // slot -> { ws, antre: [], ack, lastQ, terakhir, pesan, jendela }
    this.mulai = false; this.selesai = false; this.batal = false;
    this.bytes = 0; this.pesanKeluar = 0;
    this.hasil = null;
    this.evBuf = [];                 // kejadian sejak snapshot terakhir (tembak/kena/tenggelam), dikirim sekali
    this.pmap = new Map(laga.peserta.map((p) => [p.slot, p]));
    for (const p of laga.peserta) if (!p.bot) this.kl.set(p.slot, { ws: null, antre: [], ack: 0, lastQ: 0, terakhir: DIAM, pesan: 0, jendela: 0 });
  }

  slotDariPid(pid) { for (const p of this.peserta) if (p.pid === pid && !p.bot) return p.slot;
    return null; }

  meta() {
    return this.peserta.map((p) => ({ slot: p.slot, tim: p.tim, nama: p.nama, bot: !!p.bot, hpMaks: Core.cfgBersih(p.cfg).hp }));
  }

  sambung(slot, ws, nowMs) {
    const k = this.kl.get(slot);
    if (!k) return false;
    if (k.ws && k.ws !== ws) { try { k.ws.close(4001, 'tersambung dari tempat lain'); } catch (e) { /* abaikan */ } }
    k.ws = ws; k.antre.length = 0; k.lastQ = 0; k.ack = 0; k.terakhir = DIAM;
    const sh = Core.bySlot(this.S, slot);
    this.kirim(k, JSON.stringify({
      t: 'hi', laga: this.id, you: slot, k: this.S.tick, mulaiMs: this.mulaiMs, sNow: nowMs, durasi: this.durasi,
      cfg: sh.cfg, ships: this.meta()
    }));
    return true;
  }

  putus(slot, ws) {
    const k = this.kl.get(slot);
    if (k && k.ws === ws) { k.ws = null; k.antre.length = 0; k.terakhir = DIAM; }
  }

  kirim(k, s) {
    if (!k.ws) return;
    try { k.ws.send(s); this.bytes += s.length; this.pesanKeluar += 1; } catch (e) { /* soket mati: dibersihkan oleh close */ }
  }

  // Pesan dari klien. Kembali false bila klien harus diputus (banjir pesan).
  masuk(slot, msg, nowMs) {
    const k = this.kl.get(slot);
    if (!k || !msg) return true;
    const detik = Math.floor(nowMs / 1000);
    if (k.jendela !== detik) { k.jendela = detik; k.pesan = 0; }
    if (++k.pesan > 80) return false;
    if (msg.t === 'ping') {
      this.kirim(k, JSON.stringify({ t: 'pong', c: msg.c, s: nowMs }));
    } else if (msg.t === 'in' && Array.isArray(msg.i)) {
      for (const raw of msg.i.slice(-3)) {
        const q = raw && raw.q | 0;
        if (q <= k.lastQ || q > k.lastQ + SELANG_Q) continue;   // duplikat (kiriman bertumpuk) atau lompatan tak wajar
        const inp = Core.bersih(raw); inp.q = q;
        k.lastQ = q;
        k.antre.push(inp);
        if (k.antre.length > ANTRE_MAKS) k.antre.shift();
      }
    }
    return true;
  }

  // Satu tick. Kembali true bila laga baru saja selesai.
  tick(nowMs) {
    if (this.selesai) return false;
    if (!this.mulai) {
      if (nowMs < this.mulaiMs) return false;
      this.mulai = true;
    }
    const S = this.S, masukan = {};
    for (const sh of S.ships) {
      if (!sh.hidup) continue;
      const p = this.pmap.get(sh.slot);
      if (p && p.bot) { masukan[sh.slot] = Bot.putuskan(sh, S.ships); continue; }
      const k = this.kl.get(sh.slot);
      if (!k) continue;
      if (k.antre.length) { k.terakhir = k.antre.shift(); k.ack = k.terakhir.q; masukan[sh.slot] = k.terakhir; }
      else masukan[sh.slot] = { q: k.terakhir.q, t: k.terakhir.t, s: k.terakhir.s, l: false, r: false };
    }
    Core.step(S, masukan, C.DT);
    for (const e of S.ev) this.evBuf.push(e);
    if (S.tick % C.KIRIM_TIAP === 0 || S.over) this.siar();
    if (S.tick % SIMPAN_TICK === 0 && !S.over) this.db.simpanHp(this.id, null, S.tick).catch((e) => this.log('simpanHp: ' + e.message));
    if (S.over) { this.akhiri(); return true; }
    return false;
  }

  siar() {
    const S = this.S, p = Core.potret(S, 0);
    const badan = JSON.stringify({ sh: p.sh, b: p.b, ev: this.evBuf }).slice(1);
    this.evBuf = [];
    for (const k of this.kl.values()) {
      if (!k.ws) continue;
      this.kirim(k, '{"t":"s","k":' + S.tick + ',"a":' + k.ack + ',' + badan);
    }
  }

  hasilLaga() {
    const S = this.S;
    return {
      durasiMs: Math.round(S.tick * C.DT * 1000), timMenang: S.over ? S.over.tim : -1, sebab: S.over ? S.over.why : 'batal', tick: S.tick,
      peserta: S.ships.map((s) => ({
        slot: s.slot, dmg: Math.round(s.dmg), ditahan: Math.round(s.kena), selamat: !!s.hidup,
        tenggelamMs: s.tenggelamTick >= 0 ? Math.round(s.tenggelamTick * C.DT * 1000) : null, tenggelamkan: s.tenggelamkan
      }))
    };
  }

  akhiri() {
    this.selesai = true;
    this.hasil = this.hasilLaga();
    const pesan = JSON.stringify({ t: 'akhir', hasil: this.hasil });
    for (const k of this.kl.values()) this.kirim(k, pesan);
    let coba = 0;
    const kirimHasil = () => {
      this.db.selesai(this.id, this.hasil).then((r) => this.log(`laga ${this.id} selesai (${this.hasil.sebab}) ${JSON.stringify(r)}`),
        (e) => { if (++coba < 6) setTimeout(kirimHasil, 2000); else this.log(`laga ${this.id}: hasil gagal disimpan: ${e.message}`); });
    };
    kirimHasil();
  }

  // Dibatalkan GM / server berhenti
  hentikan(alasan) {
    if (this.selesai) return;
    this.selesai = true; this.batal = true;
    const pesan = JSON.stringify({ t: 'batal', alasan: alasan || 'batal' });
    for (const k of this.kl.values()) { this.kirim(k, pesan); }
  }

  tutupSoket() {
    for (const k of this.kl.values()) { if (k.ws) { try { k.ws.close(1000, 'selesai'); } catch (e) { /* abaikan */ } k.ws = null; } }
  }

  jumlahKlien() { let n = 0; for (const k of this.kl.values()) if (k.ws) n++; return n; }
}
module.exports = { Ruang };
