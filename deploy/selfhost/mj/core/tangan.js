/* =====================================================================
 * Mahjong Mutiara · satu tangan permainan (mesin keadaan) dan bayaran.
 *   MURNI: tanpa I/O dan tanpa jam. Waktu habis = server mengirim aksi waktuHabis().
 *   Keadaan S hanya hidup di server; klien hanya menerima pandang(S, kursi).
 *
 *   Fase: 'giliran' (S.giliran boleh hu / kong / buang), 'klaim' (menunggu jawaban atas buangan),
 *         'rampas' (menunggu jawaban atas Kong tambah), 'selesai'.
 *   Aksi: {a:'buang', u} · {a:'kong', jenis:'tutup'|'tambah'|'buangan', u, joker} · {a:'hu'} · {a:'pung'} ·
 *         {a:'chow', u: ubin awal} · {a:'lewat'}
 * ===================================================================== */
(function (root, fac) {
  if (typeof module === 'object' && module.exports) module.exports = fac(require('./aturan'));
  else root.MjTangan = fac(root.MjAturan);
})(typeof self !== 'undefined' ? self : this, function (A) {
  'use strict';

  var J = A.JOKER, SISA_MATI = 14;
  var BAYAR = Object.freeze({ HU: 6, ZIMO: 8, KONG_BUANGAN: 6, KONG_TAMBAH: 2, KONG_TUTUP: 4, SALAH: 5, RAKE: 0.03 });

  /* opt = { dek: [140 ubin terkocok], dealer 0-3, tangan 1-8, nilai: gold per poin, tumpuk: [4], bandar: [4 bool],
   *         meja: 'pemula'|'mahir', salah: [4] (hitungan salah panggil seronde), rake: bagian rake (bawaan 0.03),
   *         tahan: true = jendela klaim tetap terbuka walau tak ada yang bisa klaim (server menutupnya lewat waktuHabis) } */
  function mulai(opt) {
    var S = {
      tembok: opt.dek.slice(), depan: 0, belakang: opt.dek.length - 1,
      dealer: opt.dealer, tangan: opt.tangan || 1, anginRonde: (opt.tangan || 1) > 4 ? 1 : 0,
      nilai: opt.nilai, tumpuk: opt.tumpuk.slice(), bandar: (opt.bandar || [false, false, false, false]).slice(),
      meja: opt.meja || 'pemula', salah: (opt.salah || [0, 0, 0, 0]).slice(), rake: 0,
      persenRake: opt.rake === undefined ? BAYAR.RAKE : opt.rake, tahan: !!opt.tahan,
      tutup: [[], [], [], []], meld: [[], [], [], []], buangan: [],
      fase: 'giliran', giliran: opt.dealer, ambil: null, bungaKong: false, habisKlaim: false,
      tunggu: null, jawab: null, hasil: null, catatan: []
    };
    for (var i = 0; i < 13; i++) for (var k = 0; k < 4; k++) S.tutup[(opt.dealer + k) % 4].push(S.tembok[S.depan++]);
    var u = S.tembok[S.depan++];
    S.tutup[opt.dealer].push(u); S.ambil = u;
    return S;
  }

  var sisa = function (S) { return S.belakang - S.depan + 1; };
  var anginKursi = function (S, k) { return (k - S.dealer + 4) % 4; };
  var jumlah = function (arr, u) { var n = 0; for (var i = 0; i < arr.length; i++) if (arr[i] === u) n++; return n; };
  function lepas(arr, u, n) {
    for (var x = 0; x < n; x++) {
      var i = arr.lastIndexOf(u);
      if (i < 0) throw new Error('ubin tidak ada di tangan');
      arr.splice(i, 1);
    }
  }

  function nilaiMenang(S, k, u, o) {
    var tutup = S.tutup[k].slice();
    if (o.zimo) lepas(tutup, u, 1);
    var r = A.nilai({
      tutup: tutup, menang: u, meld: S.meld[k], zimo: !!o.zimo, anginKursi: anginKursi(S, k), anginRonde: S.anginRonde,
      terakhir: o.zimo ? (!S.bungaKong && sisa(S) <= SISA_MATI) : sisa(S) <= SISA_MATI,
      bungaKong: o.zimo && S.bungaKong, rampas: !!o.rampas
    });
    return r && r.poin >= A.MIN_POIN ? r : null;
  }

  /* Cara mengambil klaim dari ubin buangan u: ubin asli dipakai dulu, paling banyak 1 Joker, minimal 1 ubin asli (buangan). */
  function klaimPung(S, k, u) {
    var asli = Math.min(2, jumlah(S.tutup[k], u)), j = 2 - asli;
    return j <= 1 && j <= jumlah(S.tutup[k], J) ? { asli: asli, joker: j } : null;
  }
  function klaimKong(S, k, u) {
    var asli = Math.min(3, jumlah(S.tutup[k], u)), j = 3 - asli;
    return j <= 1 && j <= jumlah(S.tutup[k], J) ? { asli: asli, joker: j } : null;
  }
  function klaimChow(S, k, u) {
    var h = [];
    if (u >= 27) return h;
    var dasar = u - (u % 9);
    for (var s = Math.max(dasar, u - 2); s <= Math.min(dasar + 6, u); s++) {
      var butuh = [s, s + 1, s + 2].filter(function (x) { return x !== u; });
      var pakai = butuh.filter(function (x) { return jumlah(S.tutup[k], x) > 0; });
      var j = 2 - pakai.length;
      if (j <= 1 && j <= jumlah(S.tutup[k], J)) h.push({ u: s, pakai: pakai, joker: j });
    }
    return h;
  }

  function kongSendiri(S, k) {
    var h = [], t = S.tutup[k], j = jumlah(t, J);
    if (sisa(S) <= SISA_MATI) return h;
    var lihat = new Set(t);
    lihat.forEach(function (u) {
      if (u === J) return;
      var n = jumlah(t, u);
      if (n + j >= 4) h.push({ a: 'kong', jenis: 'tutup', u: u });
    });
    S.meld[k].forEach(function (m) {
      if (m.t !== 'pung') return;
      if (lihat.has(m.u)) h.push({ a: 'kong', jenis: 'tambah', u: m.u });
      else if (j) h.push({ a: 'kong', jenis: 'tambah', u: m.u, joker: true });
    });
    return h;
  }

  // Semua aksi sah kursi k saat ini.
  function pilihan(S, k) {
    var h = [];
    if (S.fase === 'giliran') {
      if (k !== S.giliran) return h;
      if (S.ambil !== null) {
        if (nilaiMenang(S, k, S.ambil, { zimo: true })) h.push({ a: 'hu' });
        h = h.concat(kongSendiri(S, k));
      }
      var lihat = new Set(S.tutup[k]);
      lihat.forEach(function (u) { h.push({ a: 'buang', u: u }); });
      return h;
    }
    if (S.fase !== 'klaim' && S.fase !== 'rampas') return h;
    if (S.tunggu.indexOf(k) < 0 || S.jawab[k]) return h;
    var u = S.sasaran.u, dari = S.sasaran.dari;
    if (nilaiMenang(S, k, u, { rampas: S.fase === 'rampas' })) h.push({ a: 'hu' });
    if (S.fase === 'klaim') {
      if (klaimPung(S, k, u)) h.push({ a: 'pung' });
      if (sisa(S) > SISA_MATI && klaimKong(S, k, u)) h.push({ a: 'kong', jenis: 'buangan', u: u });
      if (k === (dari + 1) % 4) klaimChow(S, k, u).forEach(function (c) { h.push({ a: 'chow', u: c.u }); });
    }
    if (h.length) h.push({ a: 'lewat' });
    return h;
  }

  // Bayar sebatas tumpukan (tanpa minus).
  function bayar(S, dari, ke, gold, sebab) {
    var n = Math.max(0, Math.min(gold, S.tumpuk[dari]));
    S.tumpuk[dari] -= n; S.tumpuk[ke] += n;
    if (n) S.catatan.push({ jenis: 'bayar', dari: dari, ke: ke, gold: n, sebab: sebab });
    return n;
  }
  function potongRake(S, k, diterima) {
    if (S.bandar[k]) return 0;
    var r = Math.floor(diterima * S.persenRake);
    S.tumpuk[k] -= r; S.rake += r;
    return r;
  }

  function menang(S, k, u, o) {
    var r = nilaiMenang(S, k, u, o), masuk = 0, i;
    if (o.zimo) {
      var per = Math.floor(r.poin * BAYAR.ZIMO * S.nilai / 3);
      for (i = 1; i < 4; i++) masuk += bayar(S, (k + i) % 4, k, per, 'zimo');
    } else masuk = bayar(S, o.dari, k, r.poin * BAYAR.HU * S.nilai, o.rampas ? 'rampas' : 'hu');
    var rake = potongRake(S, k, masuk);
    S.hasil = { jenis: 'menang', pemenang: k, ubin: u, zimo: !!o.zimo, dari: o.zimo ? null : o.dari, poin: r.poin, pola: r.pola, diterima: masuk - rake, rake: rake };
    S.fase = 'selesai'; S.tunggu = null;
  }
  function seri(S) { S.hasil = { jenis: 'seri' }; S.fase = 'selesai'; S.tunggu = null; }

  function ambilUbin(S, k, dariBelakang) {
    if (sisa(S) <= SISA_MATI) return seri(S);
    var u = dariBelakang ? S.tembok[S.belakang--] : S.tembok[S.depan++];
    S.tutup[k].push(u);
    S.fase = 'giliran'; S.giliran = k; S.ambil = u; S.bungaKong = !!dariBelakang; S.tunggu = null;
  }

  function buka(S, fase, u, dari, lanjut) {
    S.fase = fase; S.sasaran = { u: u, dari: dari }; S.jawab = {}; S.tunggu = [];
    for (var i = 1; i < 4; i++) {
      var k = (dari + i) % 4;
      S.tunggu.push(k);
      if (!pilihan(S, k).length) S.tunggu.pop();
    }
    if (!S.tunggu.length && !S.tahan) lanjut();
  }

  function sesudahBuangan(S) { ambilUbin(S, (S.sasaran.dari + 1) % 4, false); }

  function selesaikanKongTambah(S) {
    var k = S.sasaran.dari, u = S.sasaran.u, pakaiJoker = S.sasaran.joker;
    var m = S.meld[k].find(function (x) { return x.t === 'pung' && x.u === u; });
    m.t = 'kong';
    if (pakaiJoker) m.joker = (m.joker || 0) + 1;
    for (var i = 1; i < 4; i++) bayar(S, (k + i) % 4, k, BAYAR.KONG_TAMBAH * S.nilai, 'kong');
    ambilUbin(S, k, true);
  }

  function putuskan(S) {
    var dari = S.sasaran.dari, u = S.sasaran.u, urut = [1, 2, 3].map(function (i) { return (dari + i) % 4; });
    var cari = function (cek) { return urut.find(function (k) { return S.jawab[k] && cek(S.jawab[k]); }); };
    var k = cari(function (x) { return x.a === 'hu'; });
    if (k !== undefined) {
      var rampas = S.fase === 'rampas';
      if (!rampas) S.buangan.pop();
      else lepas(S.tutup[dari], u, 1);
      return menang(S, k, u, { dari: dari, rampas: rampas });
    }
    if (S.fase === 'rampas') return selesaikanKongTambah(S);
    k = cari(function (x) { return x.a === 'pung' || x.a === 'kong'; });
    if (k === undefined) k = cari(function (x) { return x.a === 'chow'; });
    if (k === undefined) return sesudahBuangan(S);
    var a = S.jawab[k];
    S.buangan.pop();
    if (a.a === 'chow') {
      var c = klaimChow(S, k, u).find(function (x) { return x.u === a.u; });
      c.pakai.forEach(function (x) { lepas(S.tutup[k], x, 1); });
      lepas(S.tutup[k], J, c.joker);
      S.meld[k].push({ t: 'chow', u: c.u, joker: c.joker, tutup: false, dari: dari });
    } else {
      var p = a.a === 'pung' ? klaimPung(S, k, u) : klaimKong(S, k, u);
      lepas(S.tutup[k], u, p.asli); lepas(S.tutup[k], J, p.joker);
      S.meld[k].push({ t: a.a, u: u, joker: p.joker, tutup: false, dari: dari });
    }
    if (a.a === 'kong') {
      bayar(S, dari, k, BAYAR.KONG_BUANGAN * S.nilai, 'kong');
      return ambilUbin(S, k, true);
    }
    S.fase = 'giliran'; S.giliran = k; S.ambil = null; S.bungaKong = false; S.tunggu = null;
  }

  function sama(x, y) { return x.a === y.a && (x.u === undefined || x.u === y.u) && (x.jenis === undefined || x.jenis === y.jenis); }

  // Salah panggil (hanya meja Mahir): bayar 5 poin ke tiap lawan. Kembali: { salah, keluar }.
  function salahPanggil(S, k) {
    for (var i = 1; i < 4; i++) bayar(S, k, (k + i) % 4, BAYAR.SALAH * S.nilai, 'salah');
    S.salah[k]++;
    return { salah: true, keluar: S.salah[k] >= 3 };
  }

  // Terapkan aksi kursi k. Melempar Error bila tidak sah (kecuali salah panggil di meja Mahir).
  function aksi(S, k, x) {
    if (S.fase === 'selesai') throw new Error('tangan sudah selesai');
    var ada = pilihan(S, k).find(function (y) { return sama(y, x); });
    if (!ada) {
      var klaim = x.a === 'hu' || x.a === 'pung' || x.a === 'chow' || (x.a === 'kong' && x.jenis === 'buangan');
      var jendela = (S.fase === 'klaim' || S.fase === 'rampas') && k !== S.sasaran.dari && !S.jawab[k];
      if (klaim && S.meja === 'mahir' && (jendela || (x.a === 'hu' && S.fase === 'giliran' && k === S.giliran))) {
        var r = salahPanggil(S, k);
        if (jendela) { S.jawab[k] = { a: 'lewat' }; if (S.tunggu.indexOf(k) >= 0) cekJawab(S); }   // satu salah panggil per jendela
        return r;
      }
      throw new Error('aksi tidak sah: ' + x.a);
    }
    if (S.fase === 'giliran') {
      if (x.a === 'hu') { menang(S, k, S.ambil, { zimo: true }); return {}; }
      if (x.a === 'buang') {
        lepas(S.tutup[k], x.u, 1);
        S.buangan.push({ u: x.u, k: k }); S.ambil = null;
        if (x.u === J) ambilUbin(S, (k + 1) % 4, false);   // Joker boleh dibuang tetapi tidak bisa diklaim
        else buka(S, 'klaim', x.u, k, function () { sesudahBuangan(S); });
        return {};
      }
      if (ada.jenis === 'tutup') {
        var asli = Math.min(4, jumlah(S.tutup[k], ada.u));
        lepas(S.tutup[k], ada.u, asli); lepas(S.tutup[k], J, 4 - asli);
        S.meld[k].push({ t: 'kong', u: ada.u, joker: 4 - asli, tutup: true });
        for (var i = 1; i < 4; i++) bayar(S, (k + i) % 4, k, BAYAR.KONG_TUTUP * S.nilai, 'kong');
        ambilUbin(S, k, true);
        return {};
      }
      if (ada.joker) {                                     // Kong tambah dengan Joker: tidak bisa dirampas
        lepas(S.tutup[k], J, 1); S.ambil = null;
        S.sasaran = { u: ada.u, dari: k, joker: true };
        selesaikanKongTambah(S);
        return {};
      }
      S.ambil = null;
      buka(S, 'rampas', ada.u, k, function () { lepas(S.tutup[k], ada.u, 1); selesaikanKongTambah(S); });
      return {};
    }
    S.jawab[k] = x;
    cekJawab(S);
    return {};
  }

  function cekJawab(S) {
    if (!S.tunggu.every(function (k) { return S.jawab[k]; })) return;
    var rampasLewat = S.fase === 'rampas' && !S.tunggu.some(function (k) { return S.jawab[k].a === 'hu'; });
    if (rampasLewat) lepas(S.tutup[S.sasaran.dari], S.sasaran.u, 1);
    putuskan(S);
  }

  // Waktu habis: giliran = buang ubin yang baru diambil; klaim = lewat.
  function waktuHabis(S) {
    if (S.fase === 'giliran') {
      var t = S.tutup[S.giliran];
      var u = S.ambil !== null ? S.ambil : t[t.length - 1];
      return aksi(S, S.giliran, { a: 'buang', u: u });
    }
    if (S.fase === 'klaim' || S.fase === 'rampas') {
      var belum = S.tunggu.filter(function (k) { return !S.jawab[k]; });
      belum.forEach(function (k) { S.jawab[k] = { a: 'lewat' }; });
      cekJawab(S);
    }
    return {};
  }

  // Yang boleh dilihat kursi k. Ubin lawan dan tembok TIDAK PERNAH dikirim.
  function pandang(S, k) {
    var selesai = S.fase === 'selesai';
    return {
      kursi: k, fase: S.fase, giliran: S.giliran, dealer: S.dealer, tangan: S.tangan, anginRonde: S.anginRonde,
      anginKursi: anginKursi(S, k), sisa: sisa(S), nilai: S.nilai, meja: S.meja,
      tutup: S.tutup[k].slice(), ambil: S.fase === 'giliran' && S.giliran === k ? S.ambil : null,
      jumlahUbin: S.tutup.map(function (t) { return t.length; }),
      meld: S.meld.map(function (ms, i) {
        return ms.map(function (m) { return m.tutup && i !== k && !selesai ? { t: m.t, tutup: true } : { t: m.t, u: m.u, joker: m.joker, tutup: m.tutup }; });
      }),
      buangan: S.buangan.slice(), tumpuk: S.tumpuk.slice(), bandar: S.bandar.slice(),
      sasaran: S.fase === 'klaim' || S.fase === 'rampas' ? { u: S.sasaran.u, dari: S.sasaran.dari } : null,
      pilihan: pilihan(S, k),
      hasil: selesai ? S.hasil : null,
      terbuka: selesai && S.hasil.jenis === 'menang' ? S.tutup[S.hasil.pemenang].slice() : null
    };
  }

  return Object.freeze({ BAYAR: BAYAR, SISA_MATI: SISA_MATI, mulai: mulai, pilihan: pilihan, aksi: aksi, waktuHabis: waktuHabis, pandang: pandang, sisa: sisa });
});
