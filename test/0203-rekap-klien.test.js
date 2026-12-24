// Rekap Pelayaran 2026 · klien pemain (web/src/Rekap.html): penyusun halaman murni (MTRekapIsi) dan pemicu (MTRekap).
// Dijaga: halaman tanpa data disembunyikan; teks pemain di-escape; label tanggal data per 30 Desember; peringkat dan Hall of Fame hanya
// bila server mengirim global; tanpa nama quest di luar Saga 1; undangan otomatis hanya bila server melapor auto, layar sepi 3 detik berturut-turut
// dan rantai JD tidak berjalan atau menunggu; "Nanti" tidak mengundang lagi dalam sesi; event jd:akhir-selesai mempercepat; tanpa timer yang menutup kartu.
// Tanpa acak, jam asli, atau urutan: semua kunci dan data eksplisit; waktu dikendalikan lewat penghitung sepi dan stub.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '..', 'web', 'src', 'Rekap.html'), 'utf8');
const skrip = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
assert.strictEqual(skrip.length, 2, 'dua blok skrip: penyusun murni dan pemutar');

// ---------- penyusun murni ----------
const ctx1 = { window: {}, console };
vm.createContext(ctx1);
vm.runInContext(skrip[0], ctx1);
const Isi = ctx1.window.MTRekapIsi;
assert.ok(Isi && typeof Isi.susun === 'function', 'MTRekapIsi terpasang');

assert.strictEqual(Isi.angka(1234567), '1.234.567', 'format ribuan');
assert.strictEqual(Isi.angka(-1500), '-1.500', 'format negatif');
assert.strictEqual(Isi.desimal(12.34), '12,3', 'desimal koma');
assert.strictEqual(Isi.tanggal('2026-10-05'), '5 Oktober 2026', 'tanggal Indonesia');
assert.strictEqual(Isi.sampaiTanggal('2026-12-30T17:00:00.000Z'), '30 Desember 2026', 'cutoff 31 Des 00.00 WIB = data sampai 30 Desember');
assert.strictEqual(Isi.waktuPacu(50000), '50,00 dtk', 'waktu pacu detik');
assert.strictEqual(Isi.meter(1000), '1 m', 'mm ke meter');

const penuh = {
  profil: { nama: 'Kapten <b>A</b>', kapal: 'Si "Camar"', mulai: '2026-08-26', hariAktif: 30, barisLog: 100 },
  pelayaran: { berlayar: 12, mendarat: 11, kotaUnik: 4, jarak: 321.5, terjauh: { dari: 'Sunda', ke: 'Bjorneo', jarak: 40.2 }, hariTersibuk: { tanggal: '2026-10-05', n: 5 }, kotaTeratas: [{ kota: 'Sunda', n: 6 }] },
  dagang: { beli: { n: 3, unit: 30, emas: 500 }, jual: { n: 2, unit: 20, emas: 900 }, selisihKas: 400, barangTeratas: [{ barang: 'Sugar', unit: 30, emas: 500 }] },
  perbaikan: { n: 2, emas: 300, kotaTeratas: [{ kota: 'Sunda', n: 2, emas: 300 }] },
  tempur: { pertemuan: 5, menang: 3, tenggelam: 1, kabur: 1, damai: 0, dirampok: 0, ronde: 9, jarahan: 700 },
  duel: { n: 3, menang: 1, kalah: 1, seri: 1, emasMenang: 1000, emasKalah: 300, taruhanTerbesar: 1000, dadu: { n: 1, menang: 1 }, lambung: { n: 1, menang: 0 }, kapal: { n: 1, menang: 0 } },
  pancing: { spesies: 2, tangkapan: 7, terberat: { ikan: 'Tongkol', kg: 3.2 }, termahal: { ikan: 'Kakap', emas: 150 } },
  posisi: { utama: { saga: 4, sub: 'Mahkota <i>', tamat: false }, samping: 6, sampingTotal: 34 },
  pulau: { n: 2, daftar: [{ kota: 'Sunda', gelar: 'Anak Nagari' }, { kota: 'Bjorneo', gelar: 'Kenalan' }] },
  kawan: { serbuan: 4, kapten: 2, daftar: [{ nama: 'Kapten <i>Y</i>', n: 3 }] },
  pacu: [{ jarakMm: 1000000, finMs: 50000, kelas: 'a', topMm: 80 }],
  aktivitas: { jamAktif: 120, jamFavorit: 21 }
};
const global = {
  peringkat: { jarak: { no: 1, dari: 10 }, nolife: { no: 3, dari: 10 }, 'pacu:1000000': { no: 2, dari: 4 } },
  hof: { nolife: [{ nama: 'Kapten X', nilai: 700, no: 1 }], jarak: [{ nama: 'Kapten <b>A</b>', nilai: 321.5, no: 1 }] }
};
const o = { data: penuh, global, tahun: 2026, tutup: '15 Januari 2027', sejak: '29 September 2026', kelilingMil: 100, cutoff: '2026-12-30T17:00:00.000Z' };
const ids = (x) => Array.from(Isi.susun(x), (h) => h.id);    // Array.from: hasil dari konteks vm lain
const semua = ids(o);
assert.deepStrictEqual(semua, ['sampul', 'pelayaran', 'dermaga', 'jejak', 'galangan', 'dagang', 'barang', 'tempur', 'duel', 'pancing', 'saga1', 'pulau', 'kawan', 'pacu', 'jam', 'peringkat', 'hof', 'surat'], 'urutan 18 halaman: ' + semua);
const teks = Isi.susun(o).map((h) => h.html).join('\n');
assert.ok(!teks.includes('Kapten <b>A</b>'), 'nama pemain tidak dipasang sebagai HTML');
assert.ok(teks.includes('Kapten &lt;b&gt;A&lt;/b&gt;'), 'nama tampil sebagai teks');
assert.ok(teks.includes('Si &quot;Camar&quot;'), 'kutip di-escape');
assert.ok(teks.includes('30 Desember 2026'), 'label data per 30 Desember');
assert.ok(teks.includes('15 Januari 2027'), 'surat memuat tanggal penutupan dari config');
assert.ok(teks.includes('3,2 kali</b> keliling Nusantara'), 'setara keliling Nusantara (321,5 / 100)');
assert.ok(teks.includes('#2 dari 4'), 'peringkat pacu dari global');
assert.ok(teks.includes('Si Paling No Life') && teks.includes('Pelaut Terjauh'), 'Hall of Fame memakai nama kategori');
assert.ok(teks.includes('Ini belum laba'), 'selisih kas diberi catatan bukan laba');
assert.ok(!/\bjd\b|tigasilang|Jhonpeace/i.test(teks), 'tidak ada JD atau saga lain di rekap');

assert.ok(teks.includes('Saga 4') && teks.includes('sedang dijalani') && teks.includes('<b>6</b> dari <b>34</b> Sidequest ditemukan'), 'posisi kisah utama dan jumlah sidequest');
assert.ok(teks.includes('Mahkota &lt;i&gt;'), 'label posisi di-escape');
const posisi = (p) => Isi.susun({ data: { profil: { nama: 'A' }, posisi: p }, tutup: 'x' }).find((h) => h.id === 'saga1');
assert.ok(posisi({ utama: { saga: 1, sub: 'Quest 2', tamat: true }, samping: 0, sampingTotal: 34 }).html.includes('Quest 2 · tamat'), 'posisi tamat');
assert.ok(posisi({ utama: null, samping: 2, sampingTotal: 34 }).html.includes('Kisah utama belum dimulai'), 'hanya sidequest');
assert.ok(teks.includes('Pulau yang Menghormatimu') && teks.includes('Anak Nagari') && teks.includes('pulau memberimu gelar'), 'halaman gelar pulau');
assert.ok(teks.includes('2 kapten</b> pernah bertempur di sisimu') && teks.includes('1. Kapten &lt;i&gt;Y&lt;/i&gt;'), 'halaman kawan, nama kawan di-escape');
const bagian = (data, id) => Isi.susun({ data: Object.assign({ profil: { nama: 'A' } }, data), tutup: 'x' }).find((h) => h.id === id);
assert.ok(!bagian({ pulau: { n: 0, daftar: [] } }, 'pulau') && !bagian({ kawan: { serbuan: 0 } }, 'kawan'), 'tanpa gelar atau serbuan: halaman disembunyikan');
assert.ok(bagian({ kawan: { serbuan: 1, kapten: 0, daftar: [] } }, 'kawan').html.includes('seorang diri'), 'serbuan sendirian');
// putar otomatis: 7 detik, berhenti di Kartu Kapten dan halaman terakhir; ketuk kiri kembali, kanan lanjut
assert.strictEqual(Isi.DETIK, 7);
assert.ok(Isi.otomatis('sampul', 0, 5) && Isi.otomatis('hof', 3, 5), 'halaman biasa berpindah sendiri');
assert.ok(!Isi.otomatis('surat', 4, 5) && !Isi.otomatis('kartu', 3, 5), 'kartu dan halaman terakhir menunggu pemain');
assert.strictEqual(Isi.arah(10, 360), -1); assert.strictEqual(Isi.arah(200, 360), 1);
assert.ok(html.includes('rk-isi-waktu ' + Isi.DETIK + 's'), 'animasi garis selama DETIK');
assert.ok(!/rk-prev|rk-next/.test(html), 'tombol Balik dan Lanjut tidak ada');

const surat = (nm) => Isi.susun({ data: { profil: { nama: nm } }, tutup: 'x' }).pop().html;
assert.ok(surat('Abuy').includes('Kapten Abuy') && !surat('Kapten Abuy').includes('Kapten Kapten'), 'sapaan tidak mengulang kata Kapten');
const tanpaGlobal = ids(Object.assign({}, o, { global: null }));
assert.ok(!tanpaGlobal.includes('peringkat') && !tanpaGlobal.includes('hof'), 'tanpa global: halaman peringkat dan Hall of Fame disembunyikan');
assert.ok(!Isi.susun(Object.assign({}, o, { global: null })).map((h) => h.html).join('').includes('#2 dari 4'), 'tanpa global: peringkat pacu tidak muncul');
const tanpaPeringkat = ids(Object.assign({}, o, { global: { peringkat: null, hof: global.hof } }));
assert.ok(!tanpaPeringkat.includes('peringkat') && tanpaPeringkat.includes('hof'), 'pemain tanpa peringkat: hanya halaman peringkat yang hilang');
assert.ok(!Isi.susun(Object.assign({}, o, { kelilingMil: 0 })).map((h) => h.html).join('').includes('keliling Nusantara'), 'RekapKelilingMil=0 menyembunyikan keliling');
const kosong = ids({ data: { profil: { nama: 'Baru', hariAktif: 1 }, pelayaran: { berlayar: 0 }, dagang: { beli: { n: 0 }, jual: { n: 0 } }, perbaikan: { n: 0 }, tempur: { pertemuan: 0 }, duel: { n: 0 }, pancing: { tangkapan: 0 }, posisi: { utama: null, samping: 0, sampingTotal: 34 }, pacu: [], aktivitas: { jamAktif: 0 } }, tahun: 2026, tutup: '15 Januari 2027' });
assert.deepStrictEqual(kosong, ['sampul', 'surat'], 'pemain tanpa catatan: hanya sampul dan surat: ' + kosong);
assert.ok(Isi.susun({ data: penuh, pratinjau: true, tutup: 'x' })[0].html.includes('PRATINJAU'), 'pratinjau berlabel');
assert.ok(!Isi.susun(o)[0].html.includes('PRATINJAU'), 'bukan pratinjau tanpa label');

// ---------- pemicu ----------
function buatDunia(opsi) {
  opsi = opsi || {};
  const log = { kartu: [], status: 0, muat: 0, dilihat: 0, lengkap: 0 };
  const classList = () => ({ add() { }, remove() { }, contains: () => false, toggle() { } });
  const el = () => ({ classList: classList(), insertBefore() { }, appendChild() { }, querySelector: () => null, querySelectorAll: () => [], style: {}, scrollTop: 0, set innerHTML(v) { }, remove() { } });
  const handlers = {};
  const world = {
    console, Date, setTimeout: () => 0, clearTimeout() { }, setInterval: () => 1, clearInterval() { }, requestAnimationFrame: (f) => f(),
    state: opsi.state || { voyage: {}, jd: null, player: { characterName: 'Kapten Ani' }, shipVisual: { name: 'Camar' } },
    currentPanel: null, setModal_() { }, panelHeader_: () => '', closeModal() { }, showToast() { }, au_() { }, loadState() { },
    JD: { sudah: (k) => !!(opsi.sudah && opsi.sudah[k]) }, JDAkhir: { sibuk: () => !!opsi.jdSibuk },
    MTFace: { npc: () => ({}), svg: () => '' },
    S5Kartu: { aktif: () => (opsi.kartuAktif ? 'x' : null), buka(o) { log.kartu.push(o); } },
    wrap_() { },
    document: {
      getElementById: (id) => (id === 'modalOverlay' ? { classList: { contains: () => !!opsi.modal, add() { } } } : id === 'modalBox' ? el() : id === 'modalContent' ? el() : id === 'titleScreen' ? { classList: { contains: () => !opsi.judul } } : null),
      querySelector: () => null, addEventListener(n, f) { handlers[n] = f; }, removeEventListener() { }, createElement: el, body: el()
    },
    google: { script: { run: {
      withSuccessHandler(ok) { return { withFailureHandler() { return { api_rekap(...a) {
        const k = a[0]; log[k] = (log[k] || 0) + 1;
        ok(k === 'status' ? Object.assign({ buka: true, auto: true, tahun: 2026, tutup: '15 Januari 2027', cutoff: '2026-12-30T17:00:00.000Z', kelilingMil: 0 }, opsi.status || {}) : {});
      } }; } }; } } } }
  };
  world.window = world;
  vm.createContext(world);
  vm.runInContext(skrip[0], world); vm.runInContext(skrip[1], world);
  return { w: world, log, handlers, R: world.MTRekap };
}
const tik = (R, n) => { for (let i = 0; i < n; i++) R._uji.tik(); };

// 1) auto + layar sepi: undangan muncul sesudah tiga detik sepi, bukan sebelumnya; tepat satu kartu, pembicara Syahbandar, tanpa timer
{
  const d = buatDunia(); d.R._uji.setST({ buka: true, auto: true, tahun: 2026, cutoff: '2026-12-30T17:00:00.000Z' });
  tik(d.R, 2); assert.strictEqual(d.log.kartu.length, 0, 'sebelum tiga detik sepi belum ada undangan');
  tik(d.R, 1); assert.strictEqual(d.log.kartu.length, 1, 'tiga detik sepi: satu undangan');
  const k = d.log.kartu[0];
  assert.strictEqual(k.tokoh.nama, 'Syahbandar', 'pembicara Syahbandar');
  assert.ok(k.halaman[0].includes('Kapten <b>Kapten Ani</b>') && !k.halaman.join('').includes('Camar'), 'menyapa nama kapten, bukan nama kapal');
  assert.ok(k.halaman.length >= 1 && k.halaman.length <= 4, 'maksimal 4 halaman');
  assert.ok(k.halaman.every((p) => p.replace(/<[^>]*>/g, '').length <= 220), 'tiap halaman <= 220 karakter: ' + k.halaman.map((p) => p.replace(/<[^>]*>/g, '').length));
  assert.ok(k.aksi && k.aksi.label === 'Tonton Rekap' && k.tutup === true, 'ada Tonton Rekap dan Tutup');
  assert.ok(!('tunggu' in k) && !('timer' in k), 'tanpa timer');
  tik(d.R, 10); assert.strictEqual(d.log.kartu.length, 1, 'tidak mengundang dua kali');
  k.onTutup(); assert.strictEqual(d.R._uji.peta().nanti, true, 'Tutup = Nanti');
}
// 2) server tidak melapor auto: tidak ada undangan
{
  const d = buatDunia(); d.R._uji.setST({ buka: true, auto: false });
  tik(d.R, 10); assert.strictEqual(d.log.kartu.length, 0, 'tanpa auto tidak mengundang');
}
// 3) layar tidak sepi: modal, kartu lain, sinematik JD, rantai JD masih menunggu, layar judul, era lampau, di laut
for (const [nama, opsi] of [['modal terbuka', { modal: true }], ['kartu lain aktif', { kartuAktif: true }], ['rantai JD berjalan', { jdSibuk: true }], ['layar judul', { judul: true }],
  ['kapal berlayar', { state: { voyage: { inTransit: true } } }], ['era lampau', { state: { voyage: {}, pasir: { era: 'lampau' } } }],
  ['S7 belum tayang', { state: { voyage: {}, jd: { fase: 'selesai', cine: { selesai: 1000 }, now: 2000, q: { peserta: true } } }, sudah: { kalah: false, dinding: false } }]]) {
  const d = buatDunia(opsi); d.R._uji.setST({ buka: true, auto: true });
  tik(d.R, 12); assert.strictEqual(d.log.kartu.length, 0, 'tidak mengundang saat: ' + nama);
}
// 4) rantai JD sudah ditonton semua: tidak menghalangi; peserta lama yang sudah menonton S7 dan S8 ikut diundang
{
  const d = buatDunia({ state: { voyage: {}, jd: { fase: 'selesai', cine: { selesai: 1000 }, now: 2000, q: { peserta: true } } }, sudah: { kalah: true, dinding: true } });
  d.R._uji.setST({ buka: true, auto: true }); tik(d.R, 3); assert.strictEqual(d.log.kartu.length, 1, 'S7 dan S8 sudah ditonton: diundang');
}
// 5) bukan peserta dan lewat 24 jam: rantai tidak akan berjalan, tidak menghalangi
{
  const d = buatDunia({ state: { voyage: {}, jd: { fase: 'selesai', cine: { selesai: 0 }, now: 3 * 24 * 3600000, q: {} } }, sudah: { kalah: false, dinding: false } });
  d.R._uji.setST({ buka: true, auto: true }); tik(d.R, 3); assert.strictEqual(d.log.kartu.length, 1, 'bukan peserta, lewat 24 jam: cadangan mengundang');
}
// 6) event jd:akhir-selesai mempercepat: cukup satu detik sepi
{
  const d = buatDunia(); d.R._uji.setST({ buka: true, auto: true });
  assert.ok(typeof d.handlers['jd:akhir-selesai'] === 'function', 'mendengar event jd:akhir-selesai');
  d.handlers['jd:akhir-selesai'](); tik(d.R, 1); assert.strictEqual(d.log.kartu.length, 1, 'sesudah event cukup satu detik sepi');
}
// 7) status diperiksa ulang ke server sebelum tampil, dan server yang menolak (auto=false) membatalkan
{
  const d = buatDunia({ status: { auto: false } }); d.R._uji.setST({ buka: true, auto: true });
  tik(d.R, 3); assert.strictEqual(d.log.kartu.length, 0, 'server bilang sudah dilihat: tidak jadi mengundang');
  assert.ok(d.log.status >= 1, 'status diminta ulang sebelum tampil');
}

// ---------- JdAkhir: kartu penutup yang ditutup tanpa Terima ikut mengirim event ----------
const jda = fs.readFileSync(path.join(__dirname, '..', 'web', 'src', 'JdAkhir.html'), 'utf8');
assert.ok(/onTutup: function \(\) \{ kartuTunda = true; jalan = false; tutupKosong\(\); selesaiRantai\(\); \}/.test(jda), 'onTutup kartu penutup mengirim jd:akhir-selesai');
// ---------- terpasang di Index ----------
const idx = fs.readFileSync(path.join(__dirname, '..', 'web', 'src', 'Index.html'), 'utf8');
assert.ok(idx.indexOf("include('JdAkhir')") < idx.indexOf("include('Rekap')"), 'Rekap dimuat sesudah JdAkhir');
assert.ok(idx.includes("include('GmRekap')"), 'panel GM Rekap terpasang');
console.log('0203 rekap klien: lulus');
