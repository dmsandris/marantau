// Layar meja Mahjong (web/src/KasinoMahjong.html): salinan aturan sinkron dengan server, tombol hanya menyala sesuai
// aturan, semua ubin tergambar; serta pesan "Lanjut" dan "Ambil alih" di server meja. Tanpa jaringan, acak, atau jam.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const cp = require('child_process');
const AKAR = path.join(__dirname, '..');
const baca = (f) => fs.readFileSync(path.join(AKAR, f), 'utf8');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const skrip = (f) => { const m = baca(f).match(/<script>([\s\S]*)<\/script>/); ok(m, f + ' tanpa <script>'); return m[1]; };

// ---------- salinan aturan & pemasangan ----------
cp.execFileSync(process.execPath, [path.join(AKAR, 'tools', 'sync-mahjong.js'), '--cek'], { stdio: 'pipe' });
const index = baca('web/src/Index.html');
const iInti = index.indexOf("include('MahjongCore')"), iLayar = index.indexOf("include('KasinoMahjong')");
ok(iInti > 0 && iLayar > iInti, 'Index memuat aturan lalu layar meja');

// ---------- bantu di klien ----------
const w = { localStorage: { getItem: () => null, setItem() {} } };
w.window = w;
vm.createContext(w);
vm.runInContext(skrip('web/src/MahjongCore.html'), w);
vm.runInContext(skrip('web/src/KasinoMahjong.html'), w);
const M = w.MTMahjong;
ok(M && typeof M.open === 'function', 'modul layar meja termuat tanpa menyentuh DOM');
ok(!M.tampak() && !M.duduk(), 'sebelum server menjawab, meja tidak ditawarkan');
const U = M._uji;

for (let u = 0; u <= 34; u++) ok(U.muka(u).length > 10 && !U.muka(u).includes('__') && U.nama(u), 'ubin ' + u + ' tergambar dan bernama');
ok(U.ubin(null).includes('tertutup') && !U.ubin(null).includes('<svg'), 'ubin tertutup tanpa muka');
ok(String(U.ubinMeld({ t: 'kong' })) === ',,,', 'kong tertutup lawan tidak diketahui isinya');
ok(String(U.ubinMeld({ t: 'chow', u: 3 })) === '3,4,5', 'chow berurutan');
ok(String(U.ubinMeld({ t: 'pung', u: 31, joker: 1 })) === '31,31,34', 'pung memperlihatkan Joker');

const nyala = (t) => Object.keys(t).filter((k) => t[k]).sort().join(',');
const giliran = { fase: 'giliran', giliran: 0, kursi: 0, meja: 'pemula', ambil: 4, pilihan: [] };
ok(nyala(U.tombol(giliran, {})) === 'buang', 'Pemula: giliran biasa hanya Buang');
ok(nyala(U.tombol({ ...giliran, pilihan: [{ a: 'hu' }, { a: 'kong', u: 1, jenis: 'tutup' }] }, {})) === 'buang,hu,kong', 'Pemula: Hu dan Kong saat sah');
ok(nyala(U.tombol({ ...giliran, meja: 'mahir' }, {})) === 'buang,hu', 'Mahir: Hu selalu bisa ditekan setelah mengambil ubin');
ok(nyala(U.tombol({ ...giliran, giliran: 2 }, {})) === '', 'bukan gilirannya');
ok(nyala(U.tombol(giliran, { otomatis: true })) === '' && nyala(U.tombol(giliran, { sudah: true })) === '', 'diambil alih / sudah menjawab: semua mati');
const klaim = { fase: 'klaim', giliran: 3, kursi: 0, meja: 'pemula', sasaran: { u: 4, dari: 3 }, pilihan: [{ a: 'pung' }, { a: 'chow', u: 3 }] };
ok(nyala(U.tombol(klaim, {})) === 'chow,lewat,pung', 'Pemula: klaim hanya yang sah');
ok(nyala(U.tombol({ ...klaim, pilihan: [] }, {})) === '', 'Pemula: tak ada klaim, tak ada tombol');
ok(nyala(U.tombol({ ...klaim, meja: 'mahir', pilihan: [] }, {})) === 'chow,hu,kong,lewat,pung', 'Mahir: semua tombol tampil');
ok(nyala(U.tombol({ ...klaim, fase: 'rampas', meja: 'mahir' }, {})) === 'hu,lewat', 'rampas Kong: hanya Hu atau Lewat');
ok(nyala(U.tombol({ ...klaim, sasaran: { u: 4, dari: 0 } }, {})) === '', 'buangan sendiri tidak bisa diklaim');

const tangan = (tutup) => ({ kursi: 0, tutup, meld: [[], [], [], []], anginKursi: 0, anginRonde: 0, dealer: 0 });
const tunggu = U.ditunggu(tangan([0, 1, 2, 9, 10, 11, 18, 19, 20, 27, 27, 4, 4]));
ok(tunggu.sah.includes(4) && tunggu.sah.includes(27), 'layar terkembang: ' + tunggu.sah);
ok(U.ditunggu(tangan([0, 1, 2])).sah.length === 0, 'jumlah ubin tak pas tidak dianggap menunggu');

ok([5, 7, 8, 11, 12, 19, 20, 40].map(U.tingkat).join() === 'riak,riak,gelombang,gelombang,badai,badai,dewa,dewa', 'tingkat efek menang');
ok(String(U.susunan({ tutup: [9, 2, 20, 2], ambil: 2 }).ubin) === '2,9,20,2', 'ubin yang baru diambil dipisah di ujung');

// ---------- pesan "Lanjut" dan "Ambil alih" di server meja ----------
const { Ruang, JEDA_HASIL, JEDA_LANJUT, TENGGANG } = require(path.join(AKAR, 'deploy', 'selfhost', 'mj', 'ruang'));
const soket = () => { const s = { pesan: [], send(x) { s.pesan.push(JSON.parse(x)); }, close() {}, akhir() { return s.pesan.filter((m) => m.t === 's').pop(); } }; return s; };
const kursi = () => [0, 1, 2, 3].map((k) => ({ k, pid: 'p' + k, bandar: k > 1, nama: k > 1 ? 'Bandar' : 'K' + k, tumpuk: 10000, pergi: false }));
const data = { id: 1, level: 'perunggu', jenis: 'pemula', setor: 10000, nilai: 10, rake: 0.03, tangan: 0, jumlah: 8, detik: 8, jeda: 1, gaya: 'cermat', kursi: kursi() };
const db = { lepas: async () => ({ ok: true, selesai: false, kursi: kursi() }), simpan: async () => ({ ok: true, selesai: false, kursi: kursi() }), tutup: async () => {} };

(async () => {
  const r = new Ruang(data, { db, benih: () => 'klien-1' });
  const wa = soket(), wb = soket();
  let t = 1000;
  r.sambung(0, wa, t); r.sambung(1, wb, t);
  r.tick(t); t += 3000; r.tick(t); await r.janji;
  ok(r.fase === 'main', 'tangan mulai');
  ok(r.lanjut(0, t) === false, '"Lanjut" tidak berlaku selagi main');
  ok(r.kembali(0, t) === false, 'belum diambil alih: tidak ada yang diambil kembali');

  // Kapten di kursi 0 diam sampai diambil alih, lalu meminta tangannya kembali.
  let langkah = 0;
  while (r.fase === 'main' && !r.kursi[0].diambil) { t += 8000 + TENGGANG + 10; r.tick(t); ok(++langkah < 400, 'tidak pernah diambil alih'); }
  ok(r.fase === 'main' && wa.akhir().kursi[0].otomatis === true, 'layar tahu tangannya diambil alih');
  ok(r.kembali(0, t) === true && wa.akhir().kursi[0].otomatis === false, 'tangan kembali ke kapten');
  ok(r.kembali(2, t) === false, 'kursi Bandar tidak bisa diambil');

  langkah = 0;
  while (r.fase !== 'hasil') { t += 8000 + TENGGANG + 10; r.tick(t); if (r.janji) { await r.janji; r.janji = null; } ok(++langkah < 600, 'tangan tidak selesai'); }
  ok(r.lanjutAt > t && r.lanjutAt <= t + JEDA_HASIL && wa.akhir().lanjutMs > 0, 'layar hasil menunggu dengan hitung mundur');
  const semula = r.lanjutAt;
  ok(r.lanjut(2, t) === false, 'Bandar tidak menekan Lanjut');
  ok(r.lanjut(0, t) === true && r.lanjutAt === semula, 'satu kapten menekan: masih menunggu yang lain');
  ok(r.lanjut(1, t) === true && r.lanjutAt === Math.min(semula, t + JEDA_LANJUT), 'semua menekan: tangan berikutnya segera');
  t = r.lanjutAt; r.tick(t); await r.janji;
  ok(r.fase === 'main' && r.noJalan === 2, 'tangan kedua mulai');
  console.log('OK 0212-mahjong-klien');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
