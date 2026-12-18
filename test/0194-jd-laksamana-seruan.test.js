// Murka JD · seruan tiga laksamana + baris Jhonpeace (JdArmada.html), disetujui pemilik 18 Des 2026 (lingkup C).
// Kontrak yang dijaga:
//  - 13 kalimat persis seperti yang disetujui; tiap kalimat tampil >= 1,5 dtk dan >= 0,06 dtk per karakter (+0,5 dtk); tidak ada kata rahasia (dicek lewat hash di bawah, supaya daftar katanya sendiri tidak tertulis di repo publik)
//  - satu kartu pada satu waktu, jeda >= 2,5 dtk antar kartu, tiap seruan sekali per laksamana per laga, varian pembuka dari nomor laga (genap A, ganjil B), bukan acak
//  - tenggelam memotong kartu lain (keluar 0,25 dtk); antrean peristiwa maksimal satu; yang menunggu > 4 dtk dibuang; laksamana yang tenggelam tidak bicara lagi
//  - baris Jhonpeace hanya sesudah laksamana TERAKHIR tenggelam, sekali; sambung ulang di tengah laga tidak memutar ulang yang sudah lewat
//  - kartu digambar di tumpukan pita (tinggi 64 + jarak 12), teks muat, tidak melempar galat, tanpa wajah pun tetap tampil
// Tanpa acak dan tanpa jam nyata: jam laga diputar sendiri, 30 fps.
const fs = require('fs'), path = require('path'), vm = require('vm');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const src = (n) => fs.readFileSync(path.join(__dirname, '..', 'web', 'src', n + '.html'), 'utf8');
const skrip = (n) => { const m = src(n).match(/<script>([\s\S]*)<\/script>/); assert(m, n + ' punya blok script'); return m[1]; };

// Kata yang tidak boleh ada di repo publik (nama skill kitab dan petunjuk cerita yang belum diumumkan). Disimpan sebagai hash supaya daftarnya sendiri tidak membocorkan.
const crypto = require('crypto');
const hash8 = (x) => crypto.createHash('sha256').update(x).digest('hex').slice(0, 16);
const HASH_TERLARANG = new Set(['7d445240c97cb8b3', 'e04ea923deab5015', '598f7a741a1e3a05', 'fb2b9bb163acf7e3', 'f9f66427da5cc2c7', '084328c53a9de563', '4a6fbdfa62803286', '5667ef73dac709ef', '52f3141f5cb06025', '55512bb15af51c74', 'e5ff91327b8d3a18', '67b4219edee7068c', '7696fff84f26472a', 'fa974907d6e990a3', '5878d347cd804c67', '3101bb2941284400', '4b391f852d1544ee']);
function bocorHash(teks, daftar) {
  daftar = daftar || HASH_TERLARANG; const k = String(teks).toLowerCase().match(/[a-z0-9]+/g) || [];
  for (let i = 0; i < k.length; i++) { if (daftar.has(hash8(k[i]))) return hash8(k[i]); if (i + 1 < k.length && daftar.has(hash8(k[i] + ' ' + k[i + 1]))) return hash8(k[i] + ' ' + k[i + 1]); }
  return null;
}

function muat(opsi) {
  const sb = { console, Math, JSON, Object, Array, Number, String, parseInt, isFinite, isNaN, Error };
  sb.window = sb; sb.gambarDibuat = [];
  if (opsi && opsi.wajah) {
    sb.MTFace = { npc: (seed, role, fem) => ({ seed, role, fem }), svg: (ap) => '<svg viewBox="0 0 100 100" class="face-svg"><title>' + ap.seed + '</title></svg>' };
    sb.Image = function () { const o = this; sb.gambarDibuat.push(o); Object.defineProperty(o, 'src', { set(v) { o._src = v; if (opsi.wajah === 'siap' && typeof o.onload === 'function') o.onload(); }, get() { return o._src; } }); };
  }
  vm.createContext(sb); vm.runInContext(skrip('JdArmada'), sb, { filename: 'JdArmada' });
  assert(sb.JdArmada && sb.JdArmada.mulai, 'JdArmada terpasang');
  return sb.JdArmada;
}
const kapal = (hp) => [700, 701, 702].map((s, i) => ({ jenis: 'laks', slot: s, hp: hp[i] == null ? 100 : hp[i], hpMaks: 100, hidup: hp[i] !== 0 }));
const PESAN = (laga) => ({ laga, jd: { grand: true }, ships: kapal([]).concat([{ jenis: 'boss', slot: 600 }, { slot: 0 }]) });

/* ---------- 1. teks: persis yang disetujui, standar lama tampil, tanpa kata rahasia ---------- */
{
  const A = muat();
  const D = { 700: ['Tuan Dandy menonton! Jangan memalukanku, Kapten!', 'Gagak Kelabu di sini! Semua mata ke aku dulu, baru ke Tuan!', 'Aduh! Lambungku! Tuan Dandy, jangan lihat bagian ini!', 'Tuan Dandy... tadi bagus, kan? Katakan tadi bagus...'],
    701: ['Rantaiku sudah menghitungmu, Kapten. Tenanglah.', 'Dinding ini kuatur. Jangan menyentuh rantainya.', 'Satu mata rantai lepas. Kucatat.', 'Ternyata rantaiku pun punya ujung.'],
    702: ['Maaf, Kapten. Cabis masih tanggunganku.', 'Maaf, Kapten. Aku sudah tua, tapi panggung ini belum selesai.', 'Tulangku berbunyi. Belum, Nak. Belum.', 'Maafkan aku, Cabis. Aku tak bisa menemanimu sampai akhir.'] };
  assert(A.LAKS.length === 3, 'tiga laksamana');
  A.LAKS.forEach((l) => {
    const d = D[l.slot]; assert(d, 'slot ' + l.slot + ' dikenal');
    assert(l.baris.A === d[0] && l.baris.B === d[1] && l.baris.s === d[2] && l.baris.t === d[3], l.nama + ': kalimat persis seperti yang disetujui');
  });
  assert(A.JHON.teks === 'Satu per satu mereka pergi. Tapi kalian masih menontonku, kan?', 'baris Jhonpeace persis seperti yang disetujui');
  const semua = []; A.LAKS.forEach((l) => ['A', 'B', 's', 't'].forEach((k) => semua.push(l.baris[k]))); semua.push(A.JHON.teks);
  assert(semua.length === 13, '13 kalimat');
  semua.forEach((t) => {
    assert(t.length <= 220, 'kalimat <= 220 karakter: ' + t);
    const l = A.lama(t); assert(l >= 1.5 + 0.5 - 1e-9 && l >= t.length * 0.06 + 0.5 - 1e-9, 'lama tampil memenuhi standar (>= 1,5 dtk dan >= 0,06 dtk per karakter, +0,5): ' + t);
  });
  assert(Math.abs(A.lama(A.LAKS[0].baris.A) - 3.38) < 1e-9 && Math.abs(A.lama(A.JHON.teks) - 4.22) < 1e-9, 'lama tampil: 48 karakter = 3,38 dtk, 62 karakter = 4,22 dtk');
  // data pelat cut-in: nama, gelar, kapal dari NASKAH §2
  const p = A.pelat();
  assert(JSON.stringify(p.map((x) => [x.nama, x.gelar, x.kapal])) === JSON.stringify([['GAGAK SORAK', 'Squadron Commander JD', 'Gagak Kelabu'], ['MADAM RANTE', 'Rear-Admiral JD', 'Rantai Kelabu'], ['TUAN RUYUNG', 'Vice-Admiral JD', 'Taring Utara']]), 'pelat sesuai NASKAH');
  // kerahasiaan: repo publik
  const kode = src('JdArmada');
  [['JdArmada.html', kode], ['0194', fs.readFileSync(__filename, 'utf8')], ['0195', fs.readFileSync(path.join(__dirname, '0195-jd-armada-cutin.test.js'), 'utf8')]].forEach(([nama, teks]) => {
    const b = bocorHash(teks); assert(b === null, nama + ' memuat kata rahasia (hash ' + b + ')');
  });
  // pencari hash sendiri benar (diuji dengan kata contoh, bukan dengan kata rahasia)
  const contoh = new Set([hash8('kata contoh'), hash8('tunggal')]);
  assert(bocorHash('ini kalimat biasa', contoh) === null, 'teks biasa lolos');
  assert(bocorHash('ada TUNGGAL di sini', contoh) === hash8('tunggal'), 'kata tunggal terdeteksi (huruf besar pun)');
  assert(bocorHash('dan Kata, Contoh!', contoh) === hash8('kata contoh'), 'pasangan dua kata terdeteksi');
  // "Cabis" hanya dipanggil Tuan Ruyung
  A.LAKS.forEach((l) => { const ada = ['A', 'B', 's', 't'].some((k) => /Cabis/.test(l.baris[k])); assert(ada === (l.slot === 702), l.nama + ': hanya Tuan Ruyung yang menyebut Cabis'); });
  A.LAKS.slice(0, 2).concat([A.JHON]).forEach((x) => assert(!/Cabis/.test(JSON.stringify(x.baris || x.teks)), 'Cabis hanya untuk Tuan Ruyung'));
}

/* ---------- 2. varian dari nomor laga ---------- */
{
  const A = muat();
  assert(A.varian('42') === 'A' && A.varian(42) === 'A' && A.varian('7') === 'B' && A.varian(7) === 'B', 'genap A, ganjil B');
  const u = 'laga-uuid-ab12'; assert(A.varian(u) === A.varian(u) && A.nomor(u) === A.nomor(u), 'id bukan angka: hash tetap (semua klien sama)');
  assert(A.nomor('laga-uuid-ab12') !== A.nomor('laga-uuid-ab13'), 'id berbeda: nomor berbeda');
  const dua = new Set(); for (let i = 0; i < 40; i++) dua.add(A.varian('laga-' + i)); assert(dua.size === 2, 'hash menyebar ke dua varian (bukan konstanta)');
  // pembuka memakai varian itu
  [['42', 'A'], ['7', 'B']].forEach(([laga, v]) => {
    const J = muat(); assert(J.mulai(PESAN(laga)), 'mulai');
    let teks = null; for (let lt = -20; lt < 3 && !teks; lt += 1 / 30) { J.langkah(lt, kapal([])); const a = J._st().aktif; if (a) teks = a.teks; }
    assert(teks === J.LAKS[0].baris[v], 'laga ' + laga + ': pembuka Gagak Sorak varian ' + v + '; dapat ' + teks);
  });
}

/* ---------- 3. gerbang: hanya bila laga membawa laksamana ---------- */
{
  const J = muat();
  assert(J.mulai({ laga: 1, jd: { grand: true }, ships: [{ jenis: 'boss' }, { jenis: 'kroco' }] }) === false && J.aktif() === false, 'tanpa kapal laksamana: tidak aktif');
  assert(J.mulai({ laga: 1, ships: kapal([]) }) === false, 'bukan laga Jhonpeace (tanpa m.jd): tidak aktif');
  assert(J.mulai(null) === false, 'pesan kosong: tidak aktif');
  assert(J.mulai(PESAN(1)) === true && J.aktif() === true, 'laga dengan laksamana: aktif');
  J.reset(); assert(J.aktif() === false, 'reset mematikan');
  J.langkah(5, kapal([])); J.tenggelam(700, 5);                              // tanpa laga: tidak melempar
  assert(J.gambar({}, {}, 0, 0, 300, 5) === 0, 'tanpa laga: gambar 0');
}

/* ---------- 4. pembuka beruntun: urut, sekali, satu kartu, jeda >= 2,5 dtk, hangus ---------- */
function putar(J, dari, sampai, ships, peristiwa) {
  const log = []; let akt = null;
  for (let lt = dari; lt <= sampai + 1e-9; lt += 1 / 30) {
    (peristiwa || []).forEach((p) => { if (!p.sudah && lt >= p.at) { p.sudah = true; p.fn(lt); } });
    J.langkah(lt, typeof ships === 'function' ? ships(lt) : ships);
    const a = J._st() && J._st().aktif;
    if (a !== akt) { if (akt) log.push({ aksi: 'akhir', lt, teks: akt.teks }); if (a) log.push({ aksi: 'mulai', lt, teks: a.teks, jenis: a.jenis, tokoh: a.tokoh, lama: a.lama }); akt = a; }
  }
  return log;
}
{
  [['42', 'A'], ['7', 'B']].forEach(([laga, v]) => {
    const J = muat(); J.mulai(PESAN(laga));
    const log = putar(J, -20, 40, kapal([]));
    const mulai = log.filter((x) => x.aksi === 'mulai');
    assert(mulai.length === 3, 'laga ' + laga + ': tepat 3 pembuka; dapat ' + mulai.length);
    assert(mulai.map((x) => x.tokoh).join() === '0,1,2', 'urut Gagak, Madam, Tuan');
    assert(mulai.every((x, i) => x.teks === J.LAKS[i].baris[v]), 'varian ' + v + ' untuk semua');
    assert(Math.abs(mulai[0].lt - 1.5) < 0.1, 'Gagak mulai +1,5 dtk; dapat ' + mulai[0].lt.toFixed(2));
    mulai.forEach((x, i) => {
      assert(x.lt >= J.LAKS[i].tBuka - 0.05, 'tidak lebih awal dari jadwalnya (' + x.lt.toFixed(2) + ')');
      assert(Math.abs(x.lama - J.lama(x.teks)) < 1e-9, 'lama = lama(teks)');
    });
    const akhir = log.filter((x) => x.aksi === 'akhir');
    for (let i = 1; i < mulai.length; i++) {
      assert(mulai[i].lt >= akhir[i - 1].lt - 1e-9, 'satu kartu pada satu waktu (kartu ' + i + ' mulai sesudah sebelumnya berakhir)');
      assert(mulai[i].lt - akhir[i - 1].lt >= 2.5 - 0.04, 'jeda >= 2,5 dtk antar kartu; dapat ' + (mulai[i].lt - akhir[i - 1].lt).toFixed(2));
    }
    assert(mulai[2].lt < 22, 'pembuka ketiga masih dalam 22 dtk pertama (' + mulai[2].lt.toFixed(1) + ')');
    assert(putar(J, 40, 80, kapal([])).length === 0, 'sesudah selesai: tidak ada seruan ulang');
  });
  // pembuka hangus bila tidak sempat (laga sudah > 22 dtk)
  const J = muat(); J.mulai(PESAN('9'));
  const log = putar(J, 23, 40, kapal([]));
  assert(log.length === 0, 'pembuka tidak diputar setelah 22 dtk (basi)');
}

/* ---------- 5. separuh nyawa: sekali, sekali per laksamana ---------- */
{
  const J = muat(); J.mulai(PESAN('42'));
  let hp = [100, 100, 100];
  const log = putar(J, -20, 60, () => kapal(hp), [
    { at: 25, fn: () => { hp = [100, 49, 100]; } }, { at: 31, fn: () => { hp = [100, 80, 100]; } }, { at: 36, fn: () => { hp = [100, 30, 100]; } },
    { at: 40, fn: () => { hp = [49, 30, 100]; } }]);
  const s = log.filter((x) => x.aksi === 'mulai' && x.jenis === 's');
  assert(s.length === 2, 'separuh nyawa: Madam sekali, Gagak sekali; dapat ' + s.map((x) => x.teks).join(' | '));
  assert(s[0].teks === J.LAKS[1].baris.s && s[1].teks === J.LAKS[0].baris.s, 'teks separuh sesuai tokohnya');
  const J2 = muat(); J2.mulai(PESAN('42')); const l2 = putar(J2, -20, 60, kapal([50, 50, 50]));
  assert(l2.filter((x) => x.jenis === 's').length === 0, 'tepat 50% belum dihitung separuh (harus di bawah 50%)');
}

/* ---------- 6. tenggelam memotong; laksamana yang tenggelam tidak bicara lagi ---------- */
{
  const J = muat(); J.mulai(PESAN('42'));
  let hp = [100, 100, 100];
  // 3,0 dtk: kartu pembuka Gagak sedang tampil; Madam tenggelam pada 3,0
  const log = putar(J, -20, 40, () => kapal(hp), [{ at: 3.0, fn: (lt) => { hp = [100, 0, 100]; J.tenggelam(701, lt); } }]);
  const mulai = log.filter((x) => x.aksi === 'mulai');
  assert(mulai[0].tokoh === 0 && mulai[0].jenis === 'p', 'Gagak pembuka tampil dulu');
  const t = mulai.find((x) => x.jenis === 't' && x.tokoh === 1); assert(t, 'seruan tenggelam Madam tampil');
  const akhirGagak = log.find((x) => x.aksi === 'akhir' && x.teks === mulai[0].teks);
  assert(akhirGagak.lt <= 3.0 + 0.25 + 0.1, 'kartu Gagak dipotong: berakhir paling lama 0,25 dtk sesudah tenggelam; berakhir ' + akhirGagak.lt.toFixed(2));
  assert(t.lt - akhirGagak.lt < 0.1, 'tenggelam langsung tampil sesudah kartu terpotong (tanpa jeda 2,5 dtk); selisih ' + (t.lt - akhirGagak.lt).toFixed(2));
  assert(!mulai.some((x) => x.tokoh === 1 && x.jenis !== 't'), 'Madam yang tenggelam tidak lagi memutar pembuka atau separuh');
  assert(mulai.filter((x) => x.tokoh === 1).length === 1, 'Madam bicara tepat sekali (tenggelam)');
  assert(mulai.some((x) => x.tokoh === 2 && x.jenis === 'p'), 'Tuan Ruyung masih mengucap pembukanya sesudah itu');
  // tenggelam dua kali untuk slot yang sama tidak mengulang
  const l2 = putar(J, 40, 60, () => kapal(hp), [{ at: 41, fn: (lt) => J.tenggelam(701, lt) }]);
  assert(l2.length === 0, 'tenggelam kedua untuk laksamana yang sama diabaikan');
  // separuh yang menunggu dari laksamana yang tenggelam hangus
  const K = muat(); K.mulai(PESAN('42')); let h2 = [100, 100, 100];
  const l3 = putar(K, -20, 60, () => kapal(h2), [{ at: 2.0, fn: () => { h2 = [100, 49, 100]; } }, { at: 2.05, fn: (lt) => { h2 = [100, 0, 100]; K.tenggelam(701, lt); } }]);
  assert(l3.some((x) => x.aksi === 'mulai' && x.tokoh === 0 && x.jenis === 'p'), 'prasyarat: kartu pembuka Gagak sedang tampil saat separuh Madam tiba (separuh antre)');
  assert(l3.filter((x) => x.aksi === 'mulai' && x.tokoh === 1 && x.jenis === 's').length === 0, 'separuh Madam hangus bila ia tenggelam sebelum sempat bicara');
}

/* ---------- 7. antrean: satu tempat, yang penting menang, basi > 4 dtk dibuang ---------- */
{
  const J = muat(); J.mulai(PESAN('42'));
  putar(J, -20, 40, kapal([]));                                              // pembuka selesai semua
  const st = J._st();
  // Gagak tenggelam pada 50 → tampil 50-53,6. Separuh Madam datang 50,1 (antre). Tenggelam Tuan datang 50,2: lebih penting, menggantikan antrean.
  let hp = [100, 100, 100];
  const log = putar(J, 50, 80, () => kapal(hp), [
    { at: 50, fn: (lt) => { hp = [0, 100, 100]; J.tenggelam(700, lt); } },
    { at: 50.1, fn: () => { hp = [0, 49, 100]; } },
    { at: 50.2, fn: (lt) => { hp = [0, 49, 0]; J.tenggelam(702, lt); } }]);
  const mulai = log.filter((x) => x.aksi === 'mulai');
  assert(mulai.map((x) => x.jenis + x.tokoh).join() === 't0,t2', 'urutan: tenggelam Gagak, lalu tenggelam Tuan; separuh Madam yang kalah penting dibuang. Dapat ' + mulai.map((x) => x.jenis + x.tokoh).join());
  assert(mulai[1].lt - log.find((x) => x.aksi === 'akhir' && x.teks === mulai[0].teks).lt >= 2.5 - 0.04, 'jeda 2,5 dtk dijaga untuk peristiwa yang antre');
  // basi: antrean yang menunggu > 4 dtk dibuang. Kartu panjang tampil 100-104,2 (Tuan tenggelam), separuh tiba 100,1 → baru boleh tampil 106,7 → usia 6,6 dtk → dibuang
  const K = muat(); K.mulai(PESAN('42')); putar(K, -20, 40, kapal([]));
  let h2 = [100, 100, 100];
  const l2 = putar(K, 100, 130, () => kapal(h2), [{ at: 100, fn: (lt) => { h2 = [100, 100, 0]; K.tenggelam(702, lt); } }, { at: 100.1, fn: () => { h2 = [49, 100, 0]; } }]);
  const m2 = l2.filter((x) => x.aksi === 'mulai');
  assert(m2.length === 1 && m2[0].jenis === 't', 'separuh yang menunggu > 4 dtk dibuang; hanya tenggelam tampil (dapat ' + m2.map((x) => x.jenis + x.tokoh).join() + ')');
  assert(K._st().antre === null, 'antrean kosong sesudahnya');
  // tidak pernah dua kartu bersamaan, di seluruh simulasi
}

/* ---------- 8. baris Jhonpeace: sesudah laksamana terakhir, sekali ---------- */
{
  const J = muat(); J.mulai(PESAN('42')); putar(J, -20, 40, kapal([]));
  let hp = [100, 100, 100];
  const log = putar(J, 50, 90, () => kapal(hp), [
    { at: 50, fn: (lt) => { hp = [0, 100, 100]; J.tenggelam(700, lt); } },
    { at: 56, fn: (lt) => { hp = [0, 0, 100]; J.tenggelam(701, lt); } },
    { at: 62, fn: (lt) => { hp = [0, 0, 0]; J.tenggelam(702, lt); } }]);
  const mulai = log.filter((x) => x.aksi === 'mulai');
  assert(mulai.map((x) => x.jenis + x.tokoh).join() === 't0,t1,t2,j-1', 'tiga seruan tenggelam lalu satu baris Jhonpeace; dapat ' + mulai.map((x) => x.jenis + x.tokoh).join());
  const j = mulai[3]; assert(j.teks === J.JHON.teks, 'baris Jhonpeace yang disetujui');
  const akhir2 = log.find((x) => x.aksi === 'akhir' && x.teks === mulai[2].teks);
  assert(j.lt >= akhir2.lt + 2.5 - 0.04, 'baris Jhonpeace sesudah seruan tenggelam laksamana terakhir, dengan jeda');
  assert(mulai.filter((x) => x.jenis === 'j').length === 1, 'baris Jhonpeace sekali');
  // hanya dua yang tenggelam: tanpa baris Jhonpeace
  const K = muat(); K.mulai(PESAN('42')); putar(K, -20, 40, kapal([]));
  const l2 = putar(K, 50, 90, () => kapal([0, 0, 100]), [{ at: 50, fn: (lt) => K.tenggelam(700, lt) }, { at: 56, fn: (lt) => K.tenggelam(701, lt) }]);
  assert(!l2.some((x) => x.jenis === 'j'), 'baris Jhonpeace tidak keluar bila masih ada laksamana');
  // laksamana terakhir tenggelam saat kartu lain tampil dan antrean penuh: baris Jhonpeace tetap keluar (batas 15 dtk)
  const M = muat(); M.mulai(PESAN('42')); putar(M, -20, 40, kapal([]));
  const l3 = putar(M, 50, 90, () => kapal([0, 0, 0]), [{ at: 50, fn: (lt) => M.tenggelam(700, lt) }, { at: 50.1, fn: (lt) => M.tenggelam(701, lt) }, { at: 50.2, fn: (lt) => M.tenggelam(702, lt) }]);
  const m3 = l3.filter((x) => x.aksi === 'mulai');
  assert(m3.map((x) => x.jenis + x.tokoh).join() === 't0,t1,j-1', 'tiga laksamana tenggelam hampir bersamaan: yang pertama dan kedua bicara, yang ketiga (sama penting, antre penuh) terbuang, baris Jhonpeace tetap keluar; dapat ' + m3.map((x) => x.jenis + x.tokoh).join());
  // satu kartu pada satu waktu di semua skenario: dicek lewat log (setiap awal didahului akhir)
  [log, l2, l3].forEach((lg) => { let buka = 0; lg.forEach((x) => { buka += x.aksi === 'mulai' ? 1 : -1; assert(buka >= 0 && buka <= 1, 'tidak lebih dari satu kartu pada satu waktu'); }); });
}

/* ---------- 9. sambung ulang di tengah laga ---------- */
{
  const SHIPS_X = [{ jenis: 'laks', slot: 700, hp: 20, hpMaks: 100, hidup: true }, { jenis: 'laks', slot: 701, hp: 0, hpMaks: 100, hidup: false }, { jenis: 'laks', slot: 702, hp: 90, hpMaks: 100, hidup: true }];
  // sambung ulang di menit 5 dan di detik ke-10 (masih dalam masa pembuka): tidak ada yang diputar ulang
  [300, 10].forEach((awal) => {
    const J = muat(); J.mulai(PESAN('42'));
    const log = putar(J, awal, awal + 40, SHIPS_X);
    assert(log.length === 0, 'sambung ulang di ' + awal + ' dtk laga: tidak ada pembuka, separuh, atau tenggelam yang diputar ulang; dapat ' + log.map((x) => x.teks).join(' | '));
    // kejadian lama untuk laksamana yang sudah tenggelam diabaikan (tidak ada seruan, tidak dihitung dua kali)
    const lk = putar(J, awal + 40, awal + 60, SHIPS_X, [{ at: awal + 42, fn: (lt) => J.tenggelam(701, lt) }]);
    assert(lk.length === 0, 'kejadian tenggelam untuk yang sudah tenggelam sebelum sambung: diabaikan');
    // yang masih hidup tetap berseru saat tenggelam
    const l3 = putar(J, awal + 60, awal + 80, SHIPS_X, [{ at: awal + 65, fn: (lt) => J.tenggelam(702, lt) }]);
    assert(l3.some((x) => x.aksi === 'mulai' && x.jenis === 't' && x.tokoh === 2), 'laksamana yang masih hidup tetap berseru saat tenggelam');
    assert(!l3.some((x) => x.jenis === 'j'), 'masih ada satu laksamana (Gagak): belum ada baris Jhonpeace');
  });
  // semuanya sudah tenggelam sebelum sambung: tidak ada baris Jhonpeace yang terlambat
  const K = muat(); K.mulai(PESAN('42')); const l2 = putar(K, 300, 340, kapal([0, 0, 0]), [{ at: 310, fn: (lt) => { K.tenggelam(700, lt); K.tenggelam(701, lt); K.tenggelam(702, lt); } }]);
  assert(l2.length === 0, 'semua sudah tenggelam sebelum sambung: tidak ada seruan atau baris Jhonpeace yang terlambat');
}

/* ---------- 9b. data kapal dan kejadian bisa tidak serempak ---------- */
{
  // kejadian tenggelam sudah diproses tetapi snapshot masih menunjukkan laksamana hidup dengan nyawa rendah: tidak ada seruan separuh sesudahnya
  const J = muat(); J.mulai(PESAN('42')); putar(J, -20, 40, kapal([]));
  const log = putar(J, 50, 80, () => kapal([100, 30, 100]), [{ at: 50, fn: (lt) => J.tenggelam(701, lt) }]);
  assert(log.filter((x) => x.aksi === 'mulai').map((x) => x.jenis + x.tokoh).join() === 't1', 'tenggelam dulu, snapshot menyusul: hanya seruan tenggelam, tanpa separuh; dapat ' + log.filter((x) => x.aksi === 'mulai').map((x) => x.jenis + x.tokoh).join());
  // dan sesudah seruan tenggelam tampil, snapshot yang masih tertinggal tidak mengantrekan seruan separuh untuk laksamana yang sudah tenggelam
  const M = muat(); M.mulai(PESAN('42')); putar(M, -20, 40, kapal([]));
  for (let lt = 50; lt < 50.5; lt += 1 / 30) {
    if (lt === 50) M.tenggelam(701, lt);
    M.langkah(lt, lt === 50 ? kapal([]) : kapal([100, 30, 100]));      // kejadian tiba lebih dulu; snapshot berikutnya masih menunjukkan Madam hidup dengan nyawa rendah
  }
  assert(M._st().aktif && M._st().aktif.jenis === 't' && M._st().antre === null, 'seruan tenggelam tampil, tidak ada seruan separuh yang antre untuk laksamana yang sudah tenggelam');
  // kejadian tenggelam ganda untuk satu laksamana tidak dihitung dua kali: dua laksamana berbeda belum cukup untuk baris Jhonpeace
  const K = muat(); K.mulai(PESAN('42')); putar(K, -20, 40, kapal([]));
  const l2 = putar(K, 50, 90, kapal([0, 0, 100]), [{ at: 50, fn: (lt) => K.tenggelam(700, lt) }, { at: 56, fn: (lt) => K.tenggelam(700, lt) }, { at: 57, fn: (lt) => K.tenggelam(700, lt) }, { at: 60, fn: (lt) => K.tenggelam(701, lt) }]);
  assert(!l2.some((x) => x.jenis === 'j'), 'kejadian ganda untuk satu laksamana tidak memicu baris Jhonpeace');
  assert(l2.filter((x) => x.aksi === 'mulai' && x.tokoh === 0).length === 1, 'Gagak hanya sekali berseru tenggelam');
}

/* ---------- 10. gambar: kartu di tumpukan pita ---------- */
{
  const J = muat({ wajah: true }); J.mulai(PESAN('42'));
  const ctx = (() => { const c = { teks: [], klip: 0 }; const p = new Proxy(c, { get(t, k) {
    if (k === 'measureText') return (s) => ({ width: String(s).length * 5.6 });
    if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() { } });
    if (k === 'fillText') return (s, x, y, mw) => { t.teks.push({ s: String(s), x, y, mw, font: t.font, alfa: t.globalAlpha }); };
    if (k === 'clip') return () => { t.klip++; };
    if (k in t) return t[k]; return () => { }; }, set(t, k, v) { t[k] = v; return true; } }); return p; })();
  const FX = { G: { brass3: '#f0cf78', parch1: '#f4e7c8' }, FF: { body: 'EB Garamond', title: 'Cinzel' }, fn: (b, px, f) => b + ' ' + px + 'px ' + f, plak() { }, rr() { } };
  assert(J.gambar(ctx, FX, 100, 180, 336, 0) === 0, 'tanpa kartu aktif: gambar 0');
  let tampilAda = false;
  for (let lt = -20; lt < 10; lt += 1 / 30) {
    J.langkah(lt, kapal([]));
    const h = J.gambar(ctx, FX, 100, 180, 336, lt);
    if (h) { tampilAda = true; assert(h === 76, 'kartu memakai 64 px + jarak 12 px (--ui-gap); dapat ' + h); }
  }
  assert(tampilAda, 'kartu tergambar saat seruan aktif');
  // isi: nama + isi seruan, muat dalam lebar, paling banyak 3 baris, tanpa melempar galat meski wajah belum dimuat
  const uk = [[336, 360], [240, 568], [380, 1280]];
  uk.forEach(([maks]) => {
    ctx.teks.length = 0;
    const J3 = muat({ wajah: true }); J3.mulai(PESAN('7'));
    let sudah = false;
    for (let lt = -20; lt < 2.2 && !sudah; lt += 1 / 30) { J3.langkah(lt, kapal([])); if (J3._st().aktif) { J3.gambar(ctx, FX, 100, 180, maks, J3._st().aktif.t0 + 1); sudah = true; } }
    assert(sudah, 'kartu muncul (lebar maks ' + maks + ')');
    const nama = ctx.teks.find((x) => x.s === 'Gagak Sorak'); assert(nama, 'nama tokoh tergambar');
    const isi = ctx.teks.filter((x) => /italic/.test(x.font || '')); assert(isi.length >= 1 && isi.length <= 3, 'isi seruan 1-3 baris; dapat ' + isi.length + ' pada lebar ' + maks);
    const lebarMaks = Math.max(160, Math.min(maks, 360)) - (8 + 48 + 9) - 10;
    isi.forEach((x) => assert(x.s.length * 5.6 <= lebarMaks + 0.01, 'baris muat dalam lebar kartu (' + x.s.length * 5.6 + ' <= ' + lebarMaks + ')'));
    assert(isi.map((x) => x.s).join(' ') === J3.LAKS[0].baris.B, 'isi seruan tertulis utuh (laga 7 = varian B)');
  });
  // masuk dan keluar 0,25 dtk: alfa naik dari 0, turun ke 0
  const J4 = muat(); J4.mulai(PESAN('42'));
  let a0 = null; for (let lt = -20; lt < 3 && !a0; lt += 1 / 30) { J4.langkah(lt, kapal([])); if (J4._st().aktif) a0 = J4._st().aktif; }
  const A = (lt) => { ctx.teks.length = 0; ctx.globalAlpha = 1; const hh = J4.gambar(ctx, FX, 0, 180, 336, lt); return hh ? 1 : 0; };
  assert(A(a0.t0 - 0.001) === 0, 'sebelum t0 tidak tergambar');
  assert(A(a0.t0 + 0.125) === 1 && A(a0.t0 + 1) === 1, 'mulai tergambar sesudah t0');
  assert(A(a0.t0 + a0.lama + 0.001) === 0, 'sesudah selesai tidak tergambar');
  assert(A(a0.t0 + a0.lama - 0.01) === 1, 'masih tergambar sampai ujung (keluar 0,25 dtk terakhir)');
  // alfa: naik dari 0 ke 1 dalam 0,25 dtk, turun lagi dalam 0,25 dtk terakhir
  const alfaDi = (lt) => { ctx.teks.length = 0; J4.gambar(ctx, FX, 0, 180, 336, lt); const x = ctx.teks[0]; return x ? x.alfa : null; };
  assert(Math.abs(alfaDi(a0.t0 + 0.125) - 0.5) < 0.01, 'masuk 0,25 dtk: alfa 0,5 di tengah masuk; dapat ' + alfaDi(a0.t0 + 0.125));
  assert(alfaDi(a0.t0 + 0.5) === 1 && alfaDi(a0.t0 + a0.lama / 2) === 1, 'alfa penuh di tengah');
  assert(Math.abs(alfaDi(a0.t0 + a0.lama - 0.125) - 0.5) < 0.01, 'keluar 0,25 dtk: alfa 0,5 di tengah keluar; dapat ' + alfaDi(a0.t0 + a0.lama - 0.125));
}

/* ---------- 10b. wajah: dibuat dari MTFace, dimuat sebagai gambar; belum siap tidak menahan seruan ---------- */
{
  const mkc = () => { const c = { gambar: 0, teks: [] }; return new Proxy(c, { get(t, k) {
    if (k === 'measureText') return (s) => ({ width: String(s).length * 5.6 });
    if (k === 'createLinearGradient') return () => ({ addColorStop() { } });
    if (k === 'drawImage') return () => { t.gambar++; };
    if (k === 'fillText') return (s) => { t.teks.push(String(s)); };
    if (k in t) return t[k]; return () => { }; }, set(t, k, v) { t[k] = v; return true; } }); };
  const FX = { G: { brass3: '#f0cf78', parch1: '#f4e7c8' }, FF: { body: 'EB Garamond', title: 'Cinzel' }, fn: (b, px, f) => b + ' ' + px + 'px ' + f, plak() { }, rr() { } };
  function dunia2(mode) {
    const sb = { console, Math, JSON, Object, Array, Number, String, parseInt, isFinite, isNaN, Error, gambarDibuat: [] };
    sb.window = sb; sb.MTFace = { npc: (seed, role, fem) => ({ seed, role, fem }), svg: (ap) => '<svg viewBox="0 0 100 100" class="face-svg"><title>' + ap.seed + '|' + ap.role + '|' + ap.fem + '|' + ap.skin + '</title></svg>' };
    sb.Image = function () { const o = this; sb.gambarDibuat.push(o); Object.defineProperty(o, 'src', { set(v) { o._src = v; if (mode === 'siap') { o.naturalWidth = 96; if (typeof o.onload === 'function') o.onload(); } }, get() { return o._src; } }); };
    vm.createContext(sb); vm.runInContext(skrip('JdArmada'), sb, { filename: 'JdArmada' });
    return sb;
  }
  const siap = dunia2('siap'); siap.JdArmada.mulai(PESAN('42'));
  assert(siap.gambarDibuat.length === 4, 'empat wajah dibuat per laga (tiga laksamana + Jhonpeace); dapat ' + siap.gambarDibuat.length);
  const dekode = siap.gambarDibuat.map((g) => decodeURIComponent(String(g._src).replace(/^data:image\/svg\+xml;charset=utf-8,/, '')));
  assert(dekode.every((x) => /^<svg width="96" height="96" viewBox/.test(x)), 'SVG diberi width dan height (aman di semua peramban)');
  assert(dekode[0].includes('laksamana-gagak-sorak|bajak|0|2') && dekode[1].includes('laksamana-madam-rante|bajak|1|1') && dekode[2].includes('laksamana-tuan-ruyung|bajak|0|3') && dekode[3].includes('jhonpeace-dandy-panggung|bajak|0|1'), 'seed tetap, peran bajak, Madam Rante perempuan, wajah sangar ditimpakan');
  const c1 = mkc(); let ada1 = false;
  for (let lt = -20; lt < 3 && !ada1; lt += 1 / 30) { siap.JdArmada.langkah(lt, kapal([])); if (siap.JdArmada._st().aktif) { siap.JdArmada.gambar(c1, FX, 0, 180, 336, siap.JdArmada._st().aktif.t0 + 0.5); ada1 = true; } }
  assert(ada1 && c1.gambar === 1, 'wajah yang sudah dimuat digambar (drawImage dipanggil sekali)');
  const belum = dunia2('belum'); belum.JdArmada.mulai(PESAN('42'));
  const c2 = mkc(); let ada2 = false;
  for (let lt = -20; lt < 3 && !ada2; lt += 1 / 30) { belum.JdArmada.langkah(lt, kapal([])); if (belum.JdArmada._st().aktif) { belum.JdArmada.gambar(c2, FX, 0, 180, 336, belum.JdArmada._st().aktif.t0 + 0.5); ada2 = true; } }
  assert(ada2 && c2.gambar === 0 && c2.teks.includes('Gagak Sorak'), 'wajah belum siap: kartu tetap tampil tanpa wajah (tidak menahan seruan)');
  const rusak = dunia2('siap'); rusak.MTFace.svg = () => { throw new Error('rusak'); };
  assert(rusak.JdArmada.mulai(PESAN('42')) === true, 'MTFace melempar galat: laga tetap aktif');
}

/* ---------- 11. kait ke arena: terpasang di tempat yang benar ---------- */
{
  const G = src('Gelanggang'), F = src('GelanggangFx'), I = src('Index');
  assert(/JdArmada\.mulai\(m\)/.test(G), 'masukMatch memulai JdArmada');
  assert(/JdArmada\.reset\(\)/.test(G), 'stopMatch mereset JdArmada');
  const iLangkah = G.indexOf('JdArmada.langkah(-sisa, v.ships)'), iHud = G.indexOf('if (modeJd && v.jd) hudJd(v, d, now, skala, cx, cy, L.plakat);'), iPita = G.indexOf('pitaY = L.pita.y; pitaCx');
  assert(iLangkah > iPita && iLangkah < iHud, 'kartu seruan digambar sesudah pita diatur dan SEBELUM banner Bab 4 (paling atas di tumpukan pita)');
  assert(/pitaY \+= JdArmada\.gambar\(ctx, FXH, pitaY, pitaCx, pitaMaks, -sisa\)/.test(G), 'kartu menggeser tumpukan pita (jarak 12 px diurus gambar)');
  assert(/case 'lk':[\s\S]{0,700}JdArmada\.tenggelam\(e\[2\]\)/.test(F), "kejadian 'lk' memanggil JdArmada.tenggelam");
  assert(I.indexOf("include('JdArmada')") > I.indexOf("include('GelanggangFx')") && I.indexOf("include('JdArmada')") < I.indexOf("include('Gelanggang')"), 'JdArmada dimuat sesudah GelanggangFx dan sebelum Gelanggang');
  assert(!/mt_war|ruang\.js|migrations/.test(src('JdArmada')), 'klien saja: tanpa sentuhan server');
}

console.log('0194-jd-laksamana-seruan OK');
