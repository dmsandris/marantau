/* Ruang = satu meja Mahjong selama satu ronde. Tidak tahu soal jaringan atau jam: soket hanya objek ber-send(string)/close(),
 * jam disuntikkan lewat tick(nowMs), pengacak lewat opsi.benih. Aturan permainan ada di core/; uang hanya di database (opsi.db).
 * Aturan keras (anti-curang):
 *   - klien hanya menerima pandang(kursinya) - ubin lawan dan tembok tidak pernah dikirim;
 *   - setiap aksi membawa nomor jendela (n); aksi untuk jendela lama diabaikan;
 *   - sesudah buangan selalu ada jeda seragam, dan batas waktu yang dikirim ke klien tidak bergantung siapa yang bisa klaim;
 *   - kocokan dibuat dari benih acak; sidiknya (segel) tampil sejak awal tangan, benihnya dibuka di akhir. */
'use strict';
const crypto = require('crypto');
const A = require('./core/aturan');
const T = require('./core/tangan');
const Bot = require('./core/bot');

const TENGGANG = 500;          // kelonggaran jaringan sesudah hitung mundur habis
const JEDA_EFEK = 1200;        // tambahan waktu sesudah klaim/kong (efek di layar)
const JEDA_HASIL = 15000;      // layar hasil sebelum tangan berikutnya (lebih cepat bila semua kapten menekan Lanjut)
const JEDA_LANJUT = 300;
const JEDA_AWAL = 3000;        // beri waktu kapten tersambung sebelum tangan pertama
const BOT_MS = 1100;           // Bandar berpikir sebentar
const ULANG_SIMPAN = 2000, MAKS_GAGAL_SIMPAN = 30;
const CEPAT_JEDA = 3000;       // jarak antar ucapan cepat
const PILIH_UCAPAN = 8;
const REAKSI_CEPAT = 300;      // ms; dicatat untuk Penjaga (klik secepat mesin)

// Deret acak dari benih: bisa dihitung ulang siapa pun sesudah benih dibuka.
function acakDariBenih(benih) {
  let i = 0, buf = Buffer.alloc(0), p = 0;
  const kata = () => {
    if (p + 4 > buf.length) { buf = crypto.createHash('sha256').update(benih + ':' + (i++)).digest(); p = 0; }
    const x = buf.readUInt32BE(p); p += 4; return x;
  };
  return (n) => { const batas = Math.floor(4294967296 / n) * n; let x; do { x = kata(); } while (x >= batas); return x % n; };
}
const dekDari = (benih) => A.kocok(acakDariBenih(benih));
const segelDari = (benih, dek) => crypto.createHash('sha256').update(benih + ':' + dek.join(',')).digest('hex');

class Ruang {
  /* data = game.ks_mj_ambil(meja): { id, level, jenis, setor, nilai, rake, tangan, jumlah, detik, jeda, gaya, kursi: [{k,pid,bandar,nama,tumpuk,pergi}] } */
  constructor(data, opsi) {
    this.id = data.id; this.data = data;
    this.db = opsi.db; this.log = opsi.log || (() => {});
    this.benih = opsi.benih || (() => crypto.randomBytes(16).toString('hex'));
    this.kursi = [0, 1, 2, 3].map(() => null);
    this.pakaiKursi(data.kursi);
    this.no = data.tangan | 0;       // tangan yang sudah tersimpan
    this.fase = 'tunggu'; this.mulaiAt = null;
    this.S = null; this.jendela = null; this.n = 0; this.ev = [];
    this.selesai = false; this.alasan = '';
    this.simpanan = null; this.sedangSimpan = false; this.gagalSimpan = 0; this.ulangAt = 0;
    this.lanjutAt = 0; this.now = 0;
    this.pesanKeluar = 0;
  }

  // Samakan penghuni kursi dengan database (awal ronde dan sesudah tiap tangan).
  pakaiKursi(daftar) {
    for (const d of daftar) {
      const lama = this.kursi[d.k];
      if (lama && lama.pid === (d.pid || null)) { lama.tumpuk = Number(d.tumpuk); lama.pergi = !!d.pergi; lama.nama = d.nama; continue; }
      if (lama && lama.ws) { this.kirim(lama.ws, { t: 'keluar' }); try { lama.ws.close(4005, 'keluar'); } catch (e) { /* sudah putus */ } }
      this.kursi[d.k] = { pid: d.pid || null, bandar: !!d.bandar, nama: d.nama, tumpuk: Number(d.tumpuk), pergi: !!d.pergi,
        salah: 0, diam: 0, habis: 0, aksi: 0, cepat: 0, diambil: false, lanjut: false, ws: null, cepatAt: 0 };
    }
  }

  kursiDariPid(pid) { for (let k = 0; k < 4; k++) { const s = this.kursi[k]; if (s && s.pid === pid && !s.bandar) return k; } return null; }
  otomatis(k) { const s = this.kursi[k]; return s.bandar || s.pergi || s.diambil; }

  // ---------- sambungan ----------
  kirim(ws, o) { if (!ws) return; this.pesanKeluar++; try { ws.send(JSON.stringify(o)); } catch (e) { /* putus */ } }
  sambung(k, ws, now) {
    const s = this.kursi[k];
    if (s.ws && s.ws !== ws) { try { s.ws.close(4001, 'diganti'); } catch (e) { /* sudah putus */ } }
    s.ws = ws;
    const d = this.data;
    this.kirim(ws, { t: 'hi', meja: this.id, kursi: k, level: d.level, jenis: d.jenis, setor: d.setor, nilai: d.nilai, jumlah: d.jumlah, detik: d.detik });
    this.kirim(ws, this.keadaan(k, now, []));
  }
  putus(k, ws) { const s = this.kursi[k]; if (s && s.ws === ws) s.ws = null; }

  // ---------- siaran ----------
  keadaan(k, now, ev) {
    const v = this.S ? T.pandang(this.S, k) : null;
    return {
      t: 's', n: this.n, fase: this.fase, no: this.noJalan || this.no + 1, v,
      kursi: this.kursi.map((s) => ({ nama: s.nama, bandar: s.bandar, pergi: s.pergi, otomatis: this.otomatis(this.kursi.indexOf(s)), tumpuk: s.tumpuk })),
      sisaMs: this.jendela && this.fase === 'main' ? Math.max(0, this.jendela.tampil - now) : 0,
      lanjutMs: this.fase === 'hasil' || this.fase === 'simpan' ? Math.max(0, this.lanjutAt - now) : 0,
      segel: this.segel || null, benih: this.S && this.S.fase === 'selesai' ? this.benihNow : null,
      // Kong tertutup: ubinnya hanya untuk pemiliknya
      ev: ev.map((e) => (e.tutup && e.k !== k ? { e: e.e, k: e.k, tutup: true } : e))
    };
  }
  siar(now) {
    const ev = this.ev.splice(0);
    for (let k = 0; k < 4; k++) { const s = this.kursi[k]; if (s.ws) this.kirim(s.ws, this.keadaan(k, now, ev)); }
  }

  // ---------- satu tangan ----------
  mulaiTangan(now) {
    const no = this.no + 1, d = this.data;
    this.noJalan = no;
    this.benihNow = this.benih();
    const dek = dekDari(this.benihNow);
    this.segel = segelDari(this.benihNow, dek);
    for (const s of this.kursi) { s.habis = 0; s.aksi = 0; s.cepat = 0; s.diambil = false; s.lanjut = false; }
    this.S = T.mulai({ dek, dealer: (no - 1) % 4, tangan: no, nilai: d.nilai, rake: d.rake, meja: d.jenis, tahan: true,
      tumpuk: this.kursi.map((s) => s.tumpuk), bandar: this.kursi.map((s) => s.bandar), salah: this.kursi.map((s) => s.salah) });
    this.fase = 'main';
    this.ev.push({ e: 'mulai', no });
    this.jendelaBaru(now, 0);
    this.siar(now);
  }

  // Sebelum membagikan: database melepas kapten yang berdiri sejak tangan terakhir, lalu baru dibagikan.
  siapkan() {
    const sebelum = this.fase;
    this.fase = 'siap';
    return Promise.resolve()
      .then(() => this.db.lepas(this.id))
      .then((r) => {
        if (this.selesai) return;
        if (!r || !r.ok) return this.hentikan('meja dibatalkan');
        if (r.selesai) return this.tuntas('semua kapten berdiri');
        this.pakaiKursi(r.kursi);
        this.mulaiTangan(this.now);
      })
      .catch((e) => {
        this.log(`meja ${this.id}: siapkan tangan gagal: ${e.message}`);
        this.fase = sebelum;
        this.mulaiAt = this.lanjutAt = this.now + ULANG_SIMPAN;
      });
  }
  tuntas(alasan) {
    this.selesai = true; this.alasan = alasan;
    for (const s of this.kursi) if (s.ws) this.kirim(s.ws, { t: 'tutup', alasan });
  }

  jendelaBaru(now, tambahan) {
    const S = this.S, detik = this.data.detik * 1000, klaim = S.fase === 'klaim' || S.fase === 'rampas';
    this.n++;
    this.jendela = {
      klaim, awal: now,
      jeda: now + this.data.jeda * 1000,
      tampil: now + detik + tambahan,
      batas: now + detik + tambahan + TENGGANG,
      bot: now + BOT_MS + tambahan,
      jawab: {}
    };
  }

  // Catat apa yang berubah akibat satu langkah mesin, untuk efek di layar.
  potret() {
    const S = this.S;
    return { fase: S.fase, buang: S.buangan.length, meld: S.meld.map((ms) => ms.map((m) => m.t)), giliran: S.giliran, ambil: S.ambil };
  }
  catatPerubahan(a) {
    const S = this.S;
    if (S.buangan.length > a.buang) { const b = S.buangan[S.buangan.length - 1]; this.ev.push({ e: 'buang', k: b.k, u: b.u }); }
    for (let k = 0; k < 4; k++) {
      S.meld[k].forEach((m, i) => {
        if (a.meld[k][i] === m.t) return;
        this.ev.push({ e: m.t, k, u: m.u, ...(m.tutup ? { tutup: true } : {}) });
      });
    }
    if (S.fase === 'selesai' && a.fase !== 'selesai') {
      const h = S.hasil;
      this.ev.push(h.jenis === 'menang' ? { e: 'hu', k: h.pemenang, poin: h.poin, zimo: h.zimo, u: h.ubin } : { e: 'seri' });
    }
  }

  // Jalankan satu langkah mesin lalu buka jendela berikutnya bila keadaannya berganti.
  langkah(now, fn) {
    const S = this.S, a = this.potret();
    const hasil = fn() || {};
    this.catatPerubahan(a);
    const gantiKeadaan = S.fase !== a.fase || S.giliran !== a.giliran || S.ambil !== a.ambil || S.buangan.length !== a.buang
      || S.meld.some((ms, k) => ms.length !== a.meld[k].length || ms.some((m, i) => m.t !== a.meld[k][i]));
    if (S.fase === 'selesai') { this.jendela = null; this.n++; this.akhirTangan(now); }
    else if (gantiKeadaan) {
      const efek = this.ev.some((e) => e.e === 'pung' || e.e === 'chow' || e.e === 'kong') ? JEDA_EFEK : 0;
      this.jendelaBaru(now, efek);
    }
    this.siar(now);
    return hasil;
  }

  // Aksi dari kapten. Kembali false bila diabaikan (jendela lama / tidak sah).
  aksi(k, n, x, now) {
    if (this.fase !== 'main' || n !== this.n || !x || typeof x.a !== 'string' || this.otomatisTetap(k)) return false;
    const S = this.S, s = this.kursi[k], j = this.jendela;
    const bersih = { a: x.a };
    if (Number.isInteger(x.u)) bersih.u = x.u;
    if (typeof x.jenis === 'string') bersih.jenis = x.jenis;
    const sah = T.pilihan(S, k).some((p) => p.a === bersih.a && (p.u === undefined || p.u === bersih.u) && (p.jenis === undefined || p.jenis === bersih.jenis));
    if (j.klaim) {
      if (k === S.sasaran.dari || j.jawab[k] || S.jawab[k]) return false;
      if (sah) {                                   // ditampung; diterapkan sesudah jeda seragam
        j.jawab[k] = bersih; this.hitungAksi(s, j, now);
        this.kirim(s.ws, { t: 'ok', n });
        return true;
      }
    } else if (k !== S.giliran) {
      return false;
    }
    let r;
    try { r = this.langkah(now, () => T.aksi(S, k, bersih)); } catch (e) { return false; }
    this.hitungAksi(s, j, now);
    if (r.salah) {
      s.salah = S.salah[k];
      if (j.klaim) j.jawab[k] = { a: 'lewat' };
      if (r.keluar) s.diambil = 'keluar';
      this.ev.push({ e: 'salah', k });
      this.siar(now);
    }
    return true;
  }
  hitungAksi(s, j, now) { s.aksi++; s.diambil = false; if (now - j.awal < REAKSI_CEPAT) s.cepat++; }
  // Kursi yang tidak boleh lagi digerakkan penghuninya pada tangan ini.
  otomatisTetap(k) { const s = this.kursi[k]; return s.bandar || s.pergi || s.diambil === 'keluar'; }

  ucap(k, i, now) {
    const s = this.kursi[k];
    if (!Number.isInteger(i) || i < 0 || i >= PILIH_UCAPAN || now - s.cepatAt < CEPAT_JEDA) return false;
    s.cepatAt = now;
    for (const p of this.kursi) if (p.ws) this.kirim(p.ws, { t: 'cepat', kursi: k, i });
    return true;
  }

  // "Lanjut" di layar hasil: begitu semua kapten yang tersambung sudah menekan, tangan berikutnya dimulai.
  lanjut(k, now) {
    const s = this.kursi[k];
    if ((this.fase !== 'simpan' && this.fase !== 'hasil') || s.bandar) return false;
    s.lanjut = true;
    const hadir = this.kursi.filter((x) => !x.bandar && !x.pergi && x.ws);
    if (hadir.every((x) => x.lanjut)) this.lanjutAt = Math.min(this.lanjutAt, now + JEDA_LANJUT);
    return true;
  }
  // Kapten yang diambil alih Bandar karena diam meminta tangannya kembali.
  kembali(k, now) {
    const s = this.kursi[k];
    if (this.fase !== 'main' || s.bandar || s.pergi || s.diambil !== true) return false;
    s.diambil = false;
    s.habis = Math.min(s.habis, 1);      // sekali lagi kehabisan waktu = langsung diambil alih
    this.siar(now);
    return true;
  }

  // Langkah Bandar, atau pengganti kapten yang pergi/diam: menang bila bisa, selebihnya seperti Bandar.
  pilihanBot(k) {
    const v = T.pandang(this.S, k);
    return v.pilihan.length ? Bot.pilih(v, this.data.gaya) : null;
  }

  // Dari heartbeat: kapten yang berdiri (atau berlayar) - kursinya dimainkan otomatis sampai tangan ini selesai.
  pergi(daftar) {
    let ubah = false;
    for (const k of daftar) { const s = this.kursi[k]; if (s && !s.bandar && !s.pergi) { s.pergi = true; ubah = true; } }
    if (ubah) this.siar(this.now);
  }

  tick(now) {
    this.now = now;
    if (this.selesai) return true;
    if (this.fase === 'tunggu') {
      if (this.mulaiAt === null) this.mulaiAt = now + JEDA_AWAL;
      else if (now >= this.mulaiAt) this.janji = this.siapkan();
    } else if (this.fase === 'main') this.tickMain(now);
    else if (this.fase === 'simpan') { if (!this.sedangSimpan && now >= this.ulangAt) this.janji = this.kirimSimpanan(); }
    else if (this.fase === 'hasil' && now >= this.lanjutAt) this.janji = this.siapkan();
    return this.selesai;
  }

  tickMain(now) {
    const S = this.S, j = this.jendela;
    if (!j) return;
    if (j.klaim) {
      for (const k of S.tunggu) if (!j.jawab[k] && !S.jawab[k] && this.otomatis(k) && now >= j.jeda) j.jawab[k] = this.pilihanBot(k) || { a: 'lewat' };
      const belum = S.tunggu.filter((k) => !j.jawab[k] && !S.jawab[k]);
      if (now < j.jeda || (belum.length && now < j.batas)) return;
      this.tutupKlaim(now);
      return;
    }
    const k = S.giliran;
    if (this.otomatis(k)) {
      if (now < j.bot) return;
      const x = this.pilihanBot(k);
      this.langkah(now, () => T.aksi(S, k, x));
    } else if (now >= j.batas) {
      const s = this.kursi[k];
      s.habis++;
      if (s.habis >= 2) s.diambil = true;                 // Bandar mengambil alih sampai kapten bergerak lagi
      this.langkah(now, () => T.waktuHabis(S));
    }
  }

  // Terapkan jawaban klaim yang tertampung, sisanya lewat.
  tutupKlaim(now) {
    const S = this.S, j = this.jendela;
    this.langkah(now, () => {
      const antre = S.tunggu.filter((k) => j.jawab[k] && !S.jawab[k]);
      for (const k of antre) {
        if (S.fase !== 'klaim' && S.fase !== 'rampas') break;     // jawaban sebelumnya sudah menutup jendela
        T.aksi(S, k, j.jawab[k]);
      }
      // masih terbuka: ada yang belum menjawab (waktu habis), atau tak seorang pun bisa klaim
      if (S.fase === 'klaim' || S.fase === 'rampas') T.waktuHabis(S);
    });
  }

  // ---------- akhir tangan ----------
  akhirTangan(now) {
    const S = this.S, h = S.hasil;
    const keluar = [];
    this.kursi.forEach((s, k) => {
      s.tumpuk = S.tumpuk[k];
      if (s.bandar) return;
      // diam = tangan yang dilewati tanpa satu pun aksi sendiri padahal waktunya pernah habis
      if (!s.aksi && s.habis > 0) s.diam++; else if (s.aksi) s.diam = 0;
      if (s.diam >= 3 || s.diambil === 'keluar') keluar.push(k);
    });
    this.fase = 'simpan';
    this.lanjutAt = now + JEDA_HASIL;
    this.simpanan = {
      no: this.noJalan,
      isi: {
        tumpuk: S.tumpuk.slice(), rake: S.rake, keluar,
        pemenang: h.jenis === 'menang' ? h.pemenang : null, dari: h.jenis === 'menang' ? h.dari : null,
        zimo: !!h.zimo, poin: h.poin === undefined ? null : h.poin, pola: h.pola || null,
        segel: this.segel, benih: this.benihNow,
        catatan: S.catatan.concat([{ jenis: 'buang', urut: S.buangan }],
          this.kursi.map((s, k) => ({ jenis: 'reaksi', k, n: s.aksi, cepat: s.cepat })).filter((x) => x.n > 0))
      }
    };
    this.ulangAt = now;
  }

  kirimSimpanan() {
    this.sedangSimpan = true;
    const sim = this.simpanan;
    return Promise.resolve()
      .then(() => this.db.simpan(this.id, sim.no, sim.isi))
      .then((r) => {
        this.sedangSimpan = false;
        if (this.selesai) return;
        if (!r || !r.ok) return this.hentikan('meja dibatalkan');
        this.no = sim.no; this.simpanan = null; this.gagalSimpan = 0;
        if (r.selesai) return this.tuntas('ronde selesai');
        this.pakaiKursi(r.kursi);
        this.fase = 'hasil';
        this.siar(this.now);
      })
      .catch((e) => {
        this.sedangSimpan = false; this.gagalSimpan++; this.ulangAt = this.now + ULANG_SIMPAN;
        this.log(`meja ${this.id}: simpan tangan ${sim.no} gagal (${this.gagalSimpan}x): ${e.message}`);
        if (this.gagalSimpan >= MAKS_GAGAL_SIMPAN && !this.selesai) {
          this.hentikan('gagal menyimpan');
          return Promise.resolve(this.db.tutup(this.id, 'gagal menyimpan')).catch(() => {});
        }
      });
  }

  hentikan(alasan) {
    if (this.selesai) return;
    this.selesai = true; this.alasan = alasan;
    for (const s of this.kursi) if (s.ws) this.kirim(s.ws, { t: 'tutup', alasan });
  }
  tutupSoket() { for (const s of this.kursi) if (s.ws) { try { s.ws.close(1000, 'selesai'); } catch (e) { /* putus */ } s.ws = null; } }
}

module.exports = { Ruang, acakDariBenih, dekDari, segelDari, TENGGANG, JEDA_HASIL, JEDA_LANJUT, JEDA_AWAL, BOT_MS };
