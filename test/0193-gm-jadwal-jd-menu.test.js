// Murka Jhonpeace dandy · menu GM "Jadwal Murka JD" di Panel GM (client untuk migrasi 0192).
// Yang dijaga: menu terpasang di Index sesudah panel GM dasar; bukan GM tidak memanggil server; daftar memuat enam jadwal (bukan gosip A dan B);
// jam tampil WIB; jadwal yang sudah lewat tanpa kotak isian; SATU ketukan hanya menampilkan perubahan dan TIDAK menyimpan, ketukan kedua dengan
// nilai yang sama menyimpan; mengubah isian di antara dua ketukan mengulang dari awal; galat server tampil; tanggal polos dikirim tanpa jam.
// DOM tiruan kecil, tanpa jam dan tanpa acak.
const fs = require('fs'), path = require('path'), vm = require('vm');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const SRC = path.join(__dirname, '..', 'web', 'src');
const html = fs.readFileSync(path.join(SRC, 'GmJadwalJd.html'), 'utf8');
const index = fs.readFileSync(path.join(SRC, 'Index.html'), 'utf8');
const WIB = (s) => Date.parse(s + '+07:00');

const inc = [...index.matchAll(/include\('([^']+)'\)/g)].map((m) => m[1]);
assert(inc.filter((n) => n === 'GmJadwalJd').length === 1, 'Index memuat GmJadwalJd tepat sekali');
assert(inc.indexOf('GmJadwalJd') > inc.indexOf('GmMaint'), 'GmJadwalJd dimuat sesudah GmMaint (wadah panel GM sudah ada)');

// ---- DOM tiruan ----
const reg = {};
function el(id) {
  const e = { _id: '', textContent: '', _html: '', children: [], handlers: {}, attrs: {}, onclick: null, onchange: null, value: undefined, cls: new Set(),
    classList: { toggle: (c, on) => { if (on) e.cls.add(c); else e.cls.delete(c); }, contains: (c) => e.cls.has(c) },
    setAttribute: (k, v) => { e.attrs[k] = v; }, getAttribute: (k) => e.attrs[k],
    addEventListener: (t, f) => { (e.handlers[t] = e.handlers[t] || []).push(f); },
    querySelector: () => null, appendChild: (c) => { e.children.push(c); return c; }, insertBefore: (c) => { e.children.push(c); return c; } };
  Object.defineProperty(e, 'innerHTML', { get: () => e._html, set: (h) => { e._html = h; for (const m of String(h).matchAll(/id="([^"]+)"/g)) if (!reg[m[1]]) reg[m[1]] = el(m[1]); } });
  Object.defineProperty(e, 'id', { get: () => e._id, set: (v) => { e._id = v; reg[v] = e; } });
  if (id) { e._id = id; reg[id] = e; }
  return e;
}
const box = el(null);
const btnGm = el('mtGmBtn');
const document = { readyState: 'complete', getElementById: (id) => reg[id] || null, querySelector: (s) => (s === '#mtGmPanel .mtp-box' ? box : null), createElement: () => el(null), addEventListener: () => {} };

// ---- server tiruan ----
const S = { galat: null, jadwal: [
  { kunci: 'JdGosipA', jenis: 'd', ms: WIB('2026-12-12T00:00:00'), lewat: true, ubah: false },
  { kunci: 'JdGosipB', jenis: 'd', ms: WIB('2026-12-16T00:00:00'), lewat: true, ubah: false },
  { kunci: 'JdMulai', jenis: 'w', ms: WIB('2026-12-20T10:00:00'), lewat: false, ubah: true },
  { kunci: 'JdBab1Jam', jenis: 'w', ms: WIB('2026-12-20T12:00:00'), lewat: false, ubah: true },
  { kunci: 'JdBab2Buka', jenis: 'w', ms: WIB('2026-12-25T00:00:00'), lewat: false, ubah: true },
  { kunci: 'JdUmpan', jenis: 'w', ms: WIB('2026-12-26T20:00:00'), lewat: false, ubah: true },
  { kunci: 'JdBobby', jenis: 'd', ms: WIB('2026-12-27T00:00:00'), lewat: false, ubah: true },
  { kunci: 'JdAkhir', jenis: 'd', ms: WIB('2027-01-10T00:00:00'), lewat: false, ubah: true },
] };
const panggilan = [];
const salin = () => ({ jadwal: S.jadwal.map((b) => Object.assign({}, b)) });
const google = { script: { run: { withSuccessHandler: (ok) => ({ withFailureHandler: (fail) => ({
  api_gmJd: (...a) => {
    panggilan.push(a);
    Promise.resolve().then(() => {
      if (S.galat) return fail({ message: S.galat });
      if (a[0] === 'jadwal_set') {
        const b = S.jadwal.find((x) => x.kunci === a[1]);
        b.ms = b.jenis === 'w' ? WIB(a[2].replace(' ', 'T') + ':00') : WIB(a[2] + 'T00:00:00');
      }
      ok(salin());
    });
  } }) }) } } };
let gm = true;
const MTGM = { isGm: () => gm };
const ctx = { document, google, MTGM, console };
ctx.window = ctx;
vm.createContext(ctx);
const skrip = /<script>([\s\S]*)<\/script>/.exec(html)[1];
vm.runInContext(skrip, ctx);
const tick = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r)); };
const ketuk = async (k) => { reg['gmjBt-' + k].onclick(); await tick(); };
const isi = (k, v) => { reg['gmjIn-' + k].value = v; if (reg['gmjIn-' + k].onchange) reg['gmjIn-' + k].onchange(); };

(async () => {
  // ---- terpasang di wadah panel GM ----
  const sec = box.children[0];
  assert(sec && sec.id === 'gmjGm' && sec.getAttribute('data-k') === 'jadwaljd', 'bagian terpasang di panel GM');
  assert(/<h4>Jadwal Murka JD/.test(sec.innerHTML), 'bagian berjudul Jadwal Murka JD (h4 pertama)');
  for (const id of ['gmjList', 'gmjRef', 'gmjMsg', 'gmjSum']) assert(reg[id], 'elemen ' + id + ' ada');
  assert(/jam dalam WIB/i.test(sec.innerHTML) && /sudah lewat tidak bisa diubah/i.test(sec.innerHTML), 'catatan: WIB dan jadwal lewat terkunci');

  // ---- bukan GM: tidak memanggil server ----
  gm = false; btnGm.handlers.click.forEach((f) => f()); await tick();
  assert(panggilan.length === 0, 'bukan GM: tidak ada panggilan ke server');

  // ---- GM: daftar terisi ----
  gm = true; btnGm.handlers.click.forEach((f) => f()); await tick();
  assert(panggilan.length === 1 && JSON.stringify(panggilan[0]) === '["jadwal"]', 'GM: memanggil jadwal');
  const L = () => reg.gmjList.innerHTML;
  for (const t of ['S1 · Panggung Agung muncul', 'Tombol Bab 1 muncul', 'Bab 2 dibuka', 'Malam Umpan (S3)', 'Bobby tampil di Lapau', 'Akhir event']) assert(L().includes(t), 'daftar memuat: ' + t);
  assert(!/GosipA|gosip/i.test(L()), 'gosip A dan B tidak ditampilkan');
  assert((L().match(/class="gmj-row/g) || []).length === 6 && !/undefined/.test(L()), 'tepat enam baris, tanpa label kosong');
  assert(L().includes('Sekarang: 20/12/2026 10:00 WIB') && L().includes('Sekarang: 27/12/2026<') , 'jam tampil WIB; hari Bobby tanpa jam: ' + L());
  assert(/type="datetime-local" id="gmjIn-JdMulai"/.test(L()) && /type="date" id="gmjIn-JdBobby"/.test(L()), 'jam memakai datetime-local, hari memakai date');
  assert(/id="gmjIn-JdMulai" value="2026-12-20T10:00"/.test(L()) && /id="gmjIn-JdBobby" value="2026-12-27"/.test(L()), 'isian awal = jadwal sekarang');

  // ---- tanpa isian: tidak memanggil server ----
  reg['gmjIn-JdMulai'].value = '';
  await ketuk('JdMulai');
  assert(panggilan.length === 1 && /Isi tanggal/.test(reg.gmjMsg.textContent) && reg.gmjMsg.cls.has('err'), 'isian kosong: pesan, tanpa panggilan');

  // ---- SATU ketukan tidak menyimpan; ketukan kedua menyimpan ----
  isi('JdMulai', '2026-12-18T14:00');
  await ketuk('JdMulai');
  assert(panggilan.length === 1, 'ketukan pertama: TIDAK memanggil server');
  assert(/20\/12\/2026 10:00 WIB → 18\/12\/2026 14:00 WIB/.test(reg.gmjMsg.textContent) && /Ketuk Ubah sekali lagi/.test(reg.gmjMsg.textContent), 'ketukan pertama menampilkan lama → baru dan meminta ketukan kedua: ' + reg.gmjMsg.textContent);
  await ketuk('JdMulai');
  assert(panggilan.length === 2 && JSON.stringify(panggilan[1]) === '["jadwal_set","JdMulai","2026-12-18 14:00"]', 'ketukan kedua menyimpan: ' + JSON.stringify(panggilan[1]));
  assert(L().includes('Sekarang: 18/12/2026 14:00 WIB') && /diubah/.test(reg.gmjMsg.textContent) && !reg.gmjMsg.cls.has('err'), 'daftar dimuat ulang dari jawaban server; pesan berhasil');
  await ketuk('JdMulai');
  assert(panggilan.length === 2, 'ketukan berikutnya mulai dari awal: tidak langsung menyimpan lagi');

  // ---- mengubah isian di antara dua ketukan: mulai dari awal ----
  isi('JdBab1Jam', '2026-12-18T16:00'); await ketuk('JdBab1Jam');
  isi('JdBab1Jam', '2026-12-18T17:00'); await ketuk('JdBab1Jam');
  assert(panggilan.length === 2, 'isian berubah sesudah ketukan pertama: ketukan berikutnya hanya meminta konfirmasi');
  assert(/18\/12\/2026 17:00 WIB/.test(reg.gmjMsg.textContent), 'konfirmasi memuat nilai terbaru');
  await ketuk('JdBab1Jam');
  assert(panggilan.length === 3 && JSON.stringify(panggilan[2]) === '["jadwal_set","JdBab1Jam","2026-12-18 17:00"]', 'menyimpan nilai terbaru');

  // ---- ketukan pada baris lain tidak memakai konfirmasi baris sebelumnya ----
  isi('JdBab2Buka', '2026-12-26T21:00'); await ketuk('JdBab2Buka');
  isi('JdUmpan', '2026-12-26T21:00'); await ketuk('JdUmpan');   // nilai sama dengan baris sebelumnya: tetap ketukan pertama
  assert(panggilan.length === 3, 'ketukan pertama di baris lain tidak menyimpan apa pun');
  await ketuk('JdUmpan'); assert(panggilan.length === 4 && panggilan[3][1] === 'JdUmpan', 'ketukan kedua menyimpan baris Umpan saja');

  // ---- tanggal polos dikirim tanpa jam ----
  isi('JdBobby', '2026-12-26'); await ketuk('JdBobby'); await ketuk('JdBobby');
  assert(JSON.stringify(panggilan[4]) === '["jadwal_set","JdBobby","2026-12-26"]', 'hari dikirim apa adanya: ' + JSON.stringify(panggilan[4]));
  assert(L().includes('Sekarang: 26/12/2026<'), 'Bobby tampil 26/12/2026');

  // ---- galat server tampil, tampilan tidak berubah ----
  isi('JdAkhir', '2027-01-17'); await ketuk('JdAkhir');
  S.galat = 'Akhir event tidak boleh sebelum hari Bobby.';
  await ketuk('JdAkhir');
  assert(reg.gmjMsg.textContent === 'Akhir event tidak boleh sebelum hari Bobby.' && reg.gmjMsg.cls.has('err'), 'galat server tampil di pesan');
  assert(L().includes('Sekarang: 10/01/2027<'), 'tampilan tidak berubah saat gagal');
  S.galat = null; reg.gmjRef.onclick(); await tick();
  assert(reg.gmjMsg.textContent === '' && !reg.gmjMsg.cls.has('err'), 'muat ulang membersihkan pesan galat');

  // ---- jadwal yang sudah lewat: tanpa kotak isian dan tombol ----
  const m = S.jadwal.find((b) => b.kunci === 'JdMulai'); m.lewat = true; m.ubah = false;
  reg.gmjRef.onclick(); await tick();
  assert(!/id="gmjIn-JdMulai"/.test(L()) && !/id="gmjBt-JdMulai"/.test(L()) && /sudah lewat, tidak bisa diubah/.test(L()), 'jadwal lewat: tidak ada isian atau tombol, ada keterangan');
  assert(/id="gmjIn-JdBab1Jam"/.test(L()), 'jadwal yang belum lewat tetap bisa diubah');

  // ---- kerahasiaan Kitab Dewa: repo publik, tak boleh ada nama skill ----
  assert(!/sk_|bk_god|kitab dewa/i.test(html), 'tidak ada nama atau penanda skill di berkas');

  console.log('0193 gm-jadwal-jd-menu: semua pemeriksaan lulus');
  process.exit(0);
})().catch((e) => { console.error('GAGAL:', e && e.stack || e); process.exit(1); });
