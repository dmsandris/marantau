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
const Jd = require('./core/jd');
const Wb = require('./core/wb');
const C = Core.C;

const ANTRE_MAKS = 4, SIMPAN_TICK = 100, SELANG_Q = 200;
const ANTRE_WB = 2;   // Laga Bebas: paling banyak 2 masukan (100 ms) menunggu giliran
const DIAM = { q: 0, t: 0, s: 0.5, l: false, r: false };

class Ruang {
  constructor(laga, opsi) {
    this.id = laga.id; this.mode = laga.mode; this.mulaiMs = laga.mulaiMs; this.durasi = laga.durasi;
    this.peserta = laga.peserta;
    this.db = opsi.db; this.log = opsi.log || (() => {});
    this.jd = laga.mode === 'jd';     // Bab 4: rombongan kapten melawan Jhonpeace (core/jd.js); mode lain: dua tim saling tembak (core/sim.js)
    this.wb = !this.jd && laga.peserta.length > 0 && laga.peserta.every((p) => p.cfg && p.cfg.wb);   // War of Captains (core/wb.js): Peran, pilar, kabut
    this.S = this.jd
      ? Jd.buat(laga.seed, laga.peserta.map((p) => ({ slot: p.slot, nama: p.nama, bot: p.bot, cfg: p.cfg, peran: p.peran })), laga.durasi, laga.jd || {})
      : this.wb
      ? Wb.buat(laga.seed, laga.peserta.map((p) => ({ slot: p.slot, tim: p.tim, nama: p.nama, bot: p.bot, cfg: p.cfg, peran: p.peran })), laga.durasi)
      : Core.buat(laga.seed, laga.peserta.map((p) => ({ slot: p.slot, tim: p.tim, nama: p.nama, bot: p.bot, cfg: p.cfg })), laga.durasi);
    // Laga Bebas (War of Captains): snapshot 20 Hz (laga lain tetap 10 Hz) dan antrean masukan dijaga pendek, demi latensi
    this.kirimTiap = this.wb ? 1 : C.KIRIM_TIAP;
    this.antreSisa = this.wb ? ANTRE_WB : ANTRE_MAKS;
    this.kl = new Map();             // slot -> { ws, antre: [], ack, lastQ, terakhir, pesan, jendela }
    this.mulai = false; this.selesai = false; this.batal = false;
    this.bytes = 0; this.pesanKeluar = 0;
    this.hasil = null;
    this.evBuf = [];                 // kejadian sejak snapshot terakhir (tembak/kena/tenggelam), dikirim sekali
    this.pmap = new Map(laga.peserta.map((p) => [p.slot, p]));
    for (const p of laga.peserta) if (!p.bot) this.kl.set(p.slot, { slot: p.slot, ws: null, antre: [], ack: 0, lastQ: 0, terakhir: DIAM, pesan: 0, jendela: 0, putusAt: null });
  }

  slotDariPid(pid) { for (const p of this.peserta) if (p.pid === pid && !p.bot) return p.slot;
    return null; }

  meta() {
    const m = this.peserta.map((p) => {
      const o = { slot: p.slot, tim: this.jd ? 0 : p.tim, nama: p.nama, bot: !!p.bot, hpMaks: Core.cfgBersih(p.cfg).hp };
      if (p.cfg && p.cfg.look) o.look = p.cfg.look;               // rupa kapal asli (Bab 4), dikirim sekali di 'hi'
      if (p.cfg && typeof p.cfg.kapal === 'string' && p.cfg.kapal) o.kapal = p.cfg.kapal.slice(0, 40);   // nama kapal (sapaan S6)
      if (p.peran) o.peran = p.peran;
      return o;
    });
    if (this.jd) for (const s of this.S.ships) if (s.tim === 1) m.push({ slot: s.slot, tim: 1, nama: s.nama, bot: true, hpMaks: s.boss ? this.S.jd.hpMaks : s.cfg.hp, jenis: Jd.jenis(s.slot), r: s.r || null });
    return m;
  }

  // War of Captains: geometri dan jeda keahlian untuk klien
  infoWb() { return this.wb ? { pilar: this.S.rint, cd: { penggempur: this.S.wb.cfg.cdPenggempur, pemburu: this.S.wb.cfg.cdPemburu, benteng: this.S.wb.cfg.cdBenteng, rawat: this.S.wb.cfg.cdRawat }, radius: this.S.wb.cfg.radiusSembuh } : null; }

  // Bab 4: kenop dan geometri untuk klien (gambar zona, pilar, tahap Tirai); tak ada yang rahasia
  infoJd() { return this.jd ? { hpMaks: this.S.jd.hpMaks, hpAwal: this.S.jd.hpAwal, zona: Jd.ZONA, pilar: Jd.rintDari(this.S.jd.pilar.map((q) => q.hidup)), buka: this.S.jd.cfg.bukaDetik, lagaMaks: this.S.jd.cfg.lagaMaks, grand: this.S.jd.cfg.grandOn ? 1 : 0 } : null; }

  sambung(slot, ws, nowMs) {
    const k = this.kl.get(slot);
    if (!k) return false;
    if (k.ws && k.ws !== ws) { try { k.ws.close(4001, 'tersambung dari tempat lain'); } catch (e) { /* abaikan */ } }
    k.ws = ws; k.antre.length = 0; k.lastQ = 0; k.ack = 0; k.terakhir = DIAM; k.putusAt = null;
    const sh = Core.bySlot(this.S, slot);
    const hi = {
      t: 'hi', laga: this.id, you: slot, k: this.S.tick, mulaiMs: this.mulaiMs, sNow: nowMs, durasi: this.durasi,
      cfg: sh.cfg, ships: this.meta(), jd: this.infoJd(), wb: this.infoWb()
    };
    if (this.jd && sh.sk) hi.sk = Jd.skInfo(this.S, sh);          // daftar skill HANYA untuk pemiliknya (meta() yang dibagi ke semua tak memuatnya)
    if (this.wb && sh.sk) hi.sk = Wb.skInfo(this.S, sh);          // Laga Bebas: sama, hanya pemilik
    this.kirim(k, JSON.stringify(hi));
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
    } else if (msg.t === 'keluar' && this.wb) {      // keluar sengaja: kapal tenggelam dan dicatat
      k.minta = true;                                // diproses di tick berikutnya supaya kejadiannya ikut tersiar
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
    if (this.wb) this.periksaPutus(nowMs);
    for (const sh of S.ships) {
      if (!sh.hidup) continue;
      const p = this.pmap.get(sh.slot);
      if (p && p.bot) { masukan[sh.slot] = this.jd ? Jd.aiKapten(sh, S) : Bot.putuskan(sh, S.ships); continue; }
      const k = this.kl.get(sh.slot);
      if (!k) continue;
      if (this.wb && !k.ws) { masukan[sh.slot] = { q: k.terakhir.q, t: 0, s: 0.5, l: false, r: false }; continue; }   // terputus: lurus, layar setengah
      while (k.antre.length > this.antreSisa) {      // masukan menumpuk = tunda menetap: lewati yang terlama, tekanan tembak/skill ikut diteruskan
        const lama = k.antre.shift(), berikut = k.antre[0];
        berikut.l = berikut.l || lama.l; berikut.r = berikut.r || lama.r;
        if (lama.k && !berikut.k) berikut.k = lama.k;
      }
      if (k.antre.length) { k.terakhir = k.antre.shift(); k.ack = k.terakhir.q; masukan[sh.slot] = k.terakhir; }
      else masukan[sh.slot] = { q: k.terakhir.q, t: k.terakhir.t, s: k.terakhir.s, l: false, r: false };
    }
    const sebelum = this.evGugur; this.evGugur = [];
    Core.step(S, masukan, C.DT);
    if (sebelum) for (const e of sebelum) this.evBuf.push(e);
    for (const e of S.ev) this.evBuf.push(e);
    if (S.tick % this.kirimTiap === 0 || S.over) this.siar();
    if (S.tick % SIMPAN_TICK === 0 && !S.over) this.db.simpanHp(this.id, this.jd ? Math.round(S.jd.boss.hp) : null, S.tick).catch((e) => this.log('simpanHp: ' + e.message));
    if (S.over) { this.akhiri(); return true; }
    return false;
  }

  // War of Captains: keluar sengaja sebelum mulai, atau terputus lebih lama dari batas -> kapal tenggelam
  periksaPutus(nowMs) {
    const S = this.S, batas = S.wb.cfg.putusDetik * 1000;
    S.ev = [];
    for (const k of this.kl.values()) {
      const sh = Core.bySlot(S, k.slot);
      if (!sh || !sh.hidup) continue;
      if (k.minta) { Wb.gugur(S, sh, true); continue; }
      if (k.ws) { k.putusAt = null; continue; }
      if (k.putusAt === null) k.putusAt = nowMs;
      else if (nowMs - k.putusAt > batas) Wb.gugur(S, sh, false);
    }
    this.evGugur = S.ev;
  }

  siar() {
    const S = this.S, p = Core.potret(S, 0);
    const badan = JSON.stringify(this.jd ? { sh: p.sh, b: p.b, ev: this.evBuf, jd: Jd.potret(S) } : this.wb ? { sh: p.sh, b: p.b, ev: this.evBuf, wb: Wb.potret(S) } : { sh: p.sh, b: p.b, ev: this.evBuf }).slice(1, -1);
    this.evBuf = [];
    for (const k of this.kl.values()) {
      if (!k.ws) continue;
      const sk = (this.jd || this.wb) && k.slot !== undefined ? Core.bySlot(S, k.slot) : null;
      const sisa = this.wb && sk ? Wb.sisaSkill(S, sk) : sk && sk.sk ? Jd.skSisa(S, sk) : null;
      this.kirim(k, '{"t":"s","k":' + S.tick + ',"a":' + k.ack + ',' + badan + (sisa ? ',"sk":' + JSON.stringify(sisa) : '') + '}');   // "sk": sisa jeda, hanya untuk pemilik
    }
  }

  hasilLaga() {
    const S = this.S;
    const h = {
      durasiMs: Math.round(S.tick * C.DT * 1000), timMenang: S.over ? S.over.tim : -1, sebab: S.over ? S.over.why : 'batal', tick: S.tick,
      peserta: S.ships.filter((s) => this.pmap.has(s.slot)).map((s) => ({
        slot: s.slot, dmg: Math.round(s.dmg), ditahan: Math.round(s.kena), selamat: !!s.hidup,
        tenggelamMs: s.tenggelamTick >= 0 ? Math.round(s.tenggelamTick * C.DT * 1000) : null, tenggelamkan: s.tenggelamkan
      }))
    };
    if (this.wb) {
      for (const o of h.peserta) { const s = Core.bySlot(S, o.slot); o.bantu = s.bantu; o.sembuh = Math.round(s.sembuh); o.keluar = !!s.keluar; o.peran = s.peran; }
      h.wb = { hidup: [Wb.hidupTim(S, 0), Wb.hidupTim(S, 1)] };
    }
    if (this.jd) h.jd = Jd.hasil(S);
    return h;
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
