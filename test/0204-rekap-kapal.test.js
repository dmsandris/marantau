// Rekap Pelayaran 2026 · kapal pemain dan poster (web/src/RekapKapal.html, Rekap.html, KedaiRupa.html).
// Dijaga: nama berkas poster tanpa garis bawah dan aman; isi teks poster dari data server; halaman kartu kolektor dan tombol poster
// hanya bila diminta; poster tetap jadi bila kanvas tercemar (digambar ulang tanpa logo); mode poster tidak mengubah pemuatan logo game biasa.
// Tanpa acak, jam asli, atau urutan: pemanggilan waktu dan gambar memakai stub.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const baca = (f) => fs.readFileSync(path.join(__dirname, '..', 'web', 'src', f), 'utf8');
const blok = (h) => [...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const kapalSkrip = blok(baca('RekapKapal.html'));
assert.strictEqual(kapalSkrip.length, 2, 'dua blok skrip: murni dan runtime');

(async () => {
  // ---------- bagian murni ----------
  const c1 = { window: {}, console }; vm.createContext(c1); vm.runInContext(kapalSkrip[0], c1);
  const P = c1.window.MTRekapPoster;
  assert.strictEqual(P.namaBerkas('Kapten Abuy', 2026), 'poster-rekap-pelayaran-2026-kapten-abuy.png', 'nama berkas dasar');
  assert.ok(!P.namaBerkas('Zé_Çavá/../x!!', 2026).includes('_'), 'tanpa garis bawah');
  assert.strictEqual(P.namaBerkas('Zé_Çavá/../x!!', 2026), 'poster-rekap-pelayaran-2026-ze-cava-x.png', 'aksen dan simbol dibersihkan');
  assert.strictEqual(P.namaBerkas('', 2026), 'poster-rekap-pelayaran-2026-kapten.png', 'nama kosong');
  assert.ok(/^poster-rekap-pelayaran-2026-[a-z0-9-]+\.png$/.test(P.namaBerkas('A'.repeat(100) + '___', 2026)) && P.namaBerkas('a'.repeat(39) + ' b', 2026).indexOf('--') < 0, 'nama panjang dipotong tanpa tanda ganda');

  const data = { profil: { nama: 'Abuy', kapal: 'Camar', hariAktif: 58 }, pelayaran: { berlayar: 412, jarak: 9876.5 }, tempur: { menang: 30 }, pancing: { tangkapan: 88 }, perbaikan: { n: 4 } };
  const t = P.teks({ data, global: { peringkat: { jarak: { no: 3, dari: 41 }, nolife: { no: 1, dari: 41 } } }, tahun: 2026, cutoff: '2026-12-30T17:00:00.000Z' });
  assert.strictEqual(t.stat.length, 4, 'empat statistik');
  assert.strictEqual(t.stat[0].angka, '412', 'layar'); assert.strictEqual(t.stat[1].angka, '9.876,5', 'mil'); assert.strictEqual(t.stat[2].angka, '58', 'hari'); assert.strictEqual(t.stat[3].label, 'pertempuran menang', 'statistik keempat: tempur lebih dulu');
  assert.strictEqual(t.peringkat, '#1 jam di geladak dari 41 kapten', 'peringkat terbaik dipilih');
  assert.ok(t.kaki.includes('30/12/2026'), 'kaki: data sampai 30/12/2026: ' + t.kaki);
  const t2 = P.teks({ data: { profil: { nama: 'Baru', hariAktif: 1 }, pancing: { tangkapan: 5 } }, tahun: 2026 });
  assert.deepStrictEqual(Array.from(t2.stat, (s) => s.label), ['hari di geladak', 'tangkapan ikan'], 'pemain tanpa layar: hanya statistik yang ada');
  assert.strictEqual(t2.peringkat, '', 'tanpa global: tanpa peringkat');
  assert.ok(!JSON.stringify(t).includes('_'), 'teks poster tanpa garis bawah');

  // ---------- halaman kartu kolektor ----------
  const c0 = { window: {}, console }; vm.createContext(c0); vm.runInContext(blok(baca('Rekap.html'))[0], c0);
  const Isi = c0.window.MTRekapIsi;
  const o = { data: Object.assign({}, data, { duel: { n: 0 } }), global: null, tahun: 2026, tutup: '15 Januari 2027', cutoff: '2026-12-30T17:00:00.000Z' };
  const idsOf = (x) => Array.from(Isi.susun(x), (h) => h.id);
  assert.ok(!idsOf(o).includes('kartu'), 'tanpa kapal: tidak ada halaman kartu');
  assert.ok(!Isi.susun(o)[0].html.includes('<canvas'), 'tanpa kapal: sampul tanpa kanvas');
  const dgKapal = Isi.susun(Object.assign({}, o, { kapal: true, poster: true }));
  const ids = Array.from(dgKapal, (h) => h.id);
  assert.strictEqual(ids[ids.length - 2], 'kartu', 'kartu kolektor tepat sebelum surat: ' + ids);
  assert.ok(dgKapal[0].html.includes('data-rk="hero"'), 'sampul memuat kanvas kapal');
  const kartu = dgKapal.find((h) => h.id === 'kartu').html;
  assert.ok(kartu.includes('data-rk-poster') && kartu.includes('data-rk-bagi'), 'tombol poster ada saat poster=true');
  const tanpaPoster = Isi.susun(Object.assign({}, o, { kapal: true, poster: false })).find((h) => h.id === 'kartu').html;
  assert.ok(!tanpaPoster.includes('data-rk-poster'), 'tombol poster hilang di luar era kini (poster=false)');

  // ---------- poster: pembuatan, fallback kanvas tercemar ----------
  function dunia(opsi) {
    const log = { toBlob: 0, drawn: 0 };
    const ctx = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 100 }) : k === 'createLinearGradient' ? () => ({ addColorStop() { } }) : typeof k === 'string' && k !== 'canvas' ? function () { log.drawn++; } : undefined), set: () => true, has: () => true });
    const w = {
      console, Promise, setTimeout: (f) => { f(); return 0; }, Date, URL, File: undefined, navigator: {},
      MTUtil: { rng: () => () => 0.5 }, MTSky: { palette: () => ({ lights: 0, lit: 0 }), makeClouds: () => [], makeGlitter: () => [], paintSky() { }, paintClouds() { }, paintSea() { } },
      MTShip: { extent: () => ({ aft: 72, fore: 90, up: 160 }), draw() { log.drawn++; }, foam() { } },
      myShipOpts_: () => ({}), performance: { now: () => 0 }, requestAnimationFrame() { },
      document: { fonts: { load: () => Promise.resolve() }, body: { contains: () => true, appendChild() { } }, createElement: () => ({ width: 0, height: 0, getContext: () => ctx, toBlob(cb) { log.toBlob++; opsi.toBlob(cb, log); } }) }
    };
    w.window = w; vm.createContext(w);
    vm.runInContext(kapalSkrip[0], w); vm.runInContext(kapalSkrip[1], w);
    return { w, log };
  }
  const jalan = (d, ctxInfo) => new Promise((ok, gagal) => d.w.MTRekapKapal.poster(ctxInfo, (b) => ok({ blob: b }), (m) => ok({ gagal: m })));
  const info = { data, global: null, tahun: 2026, cutoff: '2026-12-30T17:00:00.000Z' };
  {
    const d = dunia({ toBlob: (cb) => cb('BLOB') });
    const r = await jalan(d, info);
    assert.strictEqual(r.blob, 'BLOB', 'poster jadi'); assert.ok(d.log.drawn > 20, 'poster menggambar adegan, kapal, teks');
    assert.strictEqual(d.w.MT_POSTER_MODE, false, 'mode poster dimatikan lagi'); assert.strictEqual(d.w.MT_TANPA_LOGO, false, 'bendera tanpa logo bersih');
  }
  {
    let n = 0, modeSaatGagal = null;
    const d = dunia({ toBlob: (cb, log) => { n++; if (n === 1) { modeSaatGagal = d.w.MT_TANPA_LOGO; throw new Error('SecurityError: tainted'); } cb('BLOB2'); } });
    const r = await jalan(d, info);
    assert.strictEqual(r.blob, 'BLOB2', 'kanvas tercemar: digambar ulang dan tetap jadi'); assert.strictEqual(modeSaatGagal, false, 'percobaan pertama masih dengan logo');
    assert.strictEqual(d.log.toBlob, 2, 'tepat dua percobaan'); assert.strictEqual(d.w.MT_TANPA_LOGO, false, 'bendera tanpa logo dibersihkan sesudahnya');
  }
  {
    const d = dunia({ toBlob: () => { throw new Error('SecurityError'); } });
    const r = await jalan(d, info);
    assert.ok(r.gagal && /gagal/i.test(r.gagal), 'gagal total: pesan ramah, tidak menggantung'); assert.strictEqual(d.w.MT_POSTER_MODE, false, 'mode poster dimatikan walau gagal'); assert.strictEqual(d.w.MT_TANPA_LOGO, false, 'bendera tanpa logo dibersihkan walau gagal');
  }

  // ---------- Kedai: mode poster tidak mengubah pemuatan logo biasa ----------
  const kedai = baca('KedaiRupa.html');
  const awal = kedai.indexOf('  function logoOf(id) {'), akhir = kedai.indexOf('\n  }\n', awal);
  assert.ok(awal > 0 && akhir > awal, 'logoOf ditemukan');
  const dibuat = [];
  class Gambar { constructor() { this.complete = true; this.naturalWidth = 10; dibuat.push(this); } }
  const ck = { window: { MT_CONFIG: { supabaseUrl: 'https://api.x' } }, Image: Gambar, LOGO_IMG: {}, LOGO_IMG_CORS: {}, tribunOv: () => ({ logo: 'a.png' }), console };
  vm.createContext(ck); vm.runInContext(kedai.slice(awal, akhir + 5) + ';this.logoOf = logoOf;', ck);
  const g1 = ck.logoOf('t1');
  assert.ok(g1 && g1.crossOrigin === undefined && dibuat.length === 1, 'mode biasa: tanpa crossOrigin (tampilan game tidak berubah)');
  ck.window.MT_POSTER_MODE = true;
  const g2 = ck.logoOf('t1');
  assert.ok(g2 && g2 !== g1 && g2.crossOrigin === 'anonymous', 'mode poster: gambar terpisah dengan crossOrigin anonymous');
  assert.strictEqual(ck.logoOf('t1'), g2, 'mode poster: gambar dipakai ulang dari cache CORS');
  ck.window.MT_TANPA_LOGO = true; assert.strictEqual(ck.logoOf('t1'), null, 'tanpa logo: tidak ada gambar');
  ck.window.MT_POSTER_MODE = false; ck.window.MT_TANPA_LOGO = false; assert.strictEqual(ck.logoOf('t1'), g1, 'sesudah poster: kembali ke gambar biasa');

  const idx = baca('Index.html');
  assert.ok(idx.indexOf("include('Rekap')") < idx.indexOf("include('RekapKapal')"), 'RekapKapal dimuat sesudah Rekap');
  console.log('0204 rekap kapal: lulus');
})().catch((e) => { console.error(e); process.exit(1); });
