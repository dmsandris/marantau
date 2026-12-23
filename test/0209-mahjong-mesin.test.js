// Mahjong Mutiara · Fase 2 · mesin aturan murni (deploy/selfhost/mj/core): bentuk menang + Joker, nilai kombinasi,
// bayaran (contoh di claude/ATURAN-Mahjong-Mutiara.md §7), alur klaim/Kong/salah panggil, dan Bandar tidak bisa mengintip.
// Tanpa database, tanpa jam; semua acak memakai bibit tetap.
const path = require('path'), assert0 = require('assert');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const sama = (a, b, m) => { try { assert0.deepStrictEqual(a, b); } catch (e) { assert(false, m + ': ' + JSON.stringify(a) + ' != ' + JSON.stringify(b)); } };
const core = path.join(__dirname, '..', 'deploy', 'selfhost', 'mj', 'core');
const A = require(path.join(core, 'aturan')), T = require(path.join(core, 'tangan')), B = require(path.join(core, 'bot'));
const sim = require(path.join(__dirname, '..', 'tools', 'sim-mahjong.js'));

const J = A.JOKER, HURUF = { E: 27, S: 28, W: 29, N: 30, R: 31, G: 32, P: 33, J: J }, SUIT = { d: 0, b: 9, c: 18 };
// h('d123 b99 RRR J') -> daftar kode ubin
const h = (s) => s.split(/\s+/).filter(Boolean).flatMap((g) => (g[0] in SUIT ? [...g.slice(1)].map((n) => (n === 'J' ? J : SUIT[g[0]] + Number(n) - 1)) : [...g].map((x) => HURUF[x])));
const u = (s) => h(s)[0];

// ---- ubin ----
const dek = A.dek();
assert(dek.length === 140 && dek.filter((x) => x === J).length === 4, '140 ubin, 4 Joker');
sama(A.kocok(sim.rng(7)).slice().sort((a, b) => a - b), dek.slice().sort((a, b) => a - b), 'kocokan tidak menambah atau menghilangkan ubin');

// ---- bentuk menang ----
assert(A.bentukMenang(h('d123 b456 c789 d555 EE'), 0), '4 kelompok + pasang');
assert(!A.bentukMenang(h('d124 b456 c789 d555 EE'), 0), 'bukan menang');
assert(A.bentukMenang(h('d1J3 b456 c789 d55J EJ'), 0), 'Joker mengisi kelompok dan pasangan');
assert(!A.bentukMenang(h('d147 b258 c369 E JJJJ'), 0), 'Joker tidak bisa menyelamatkan ubin yang tercerai');
assert(A.bentukMenang(h('d11 d33 b55 c77 EE RR G J'), 0), 'Tujuh Pasang dengan Joker');
assert(A.bentukMenang(h('d19 b19 c19 ESWNRGP d1'), 0), 'Tiga Belas Yatim');
assert(A.bentukMenang(h('d19 b19 c19 ESWNRG J d1'), 0), 'Tiga Belas Yatim dengan Joker');
assert(!A.bentukMenang(h('d19 b19 c19 ESWNRG d11'), 0), 'Yatim kurang satu jenis');

// Pembanding independen: ganti Joker dengan semua ubin lalu cek tanpa Joker. 1 Joker: hasil harus persis sama.
function polos(c, pasang) {
  let t = 0; while (t < 34 && !c[t]) t++;
  if (t === 34) return pasang;
  if (!pasang && c[t] >= 2) { c[t] -= 2; const ok = polos(c, true); c[t] += 2; if (ok) return true; }
  if (c[t] >= 3) { c[t] -= 3; const ok = polos(c, pasang); c[t] += 3; if (ok) return true; }
  if (t < 27 && t % 9 < 7 && c[t + 1] && c[t + 2]) { c[t]--; c[t + 1]--; c[t + 2]--; const ok = polos(c, pasang); c[t]++; c[t + 1]++; c[t + 2]++; if (ok) return true; }
  return false;
}
const acak = sim.rng(99);
let positif = 0;
for (let i = 0; i < 1500; i++) {
  const c = new Array(34).fill(0), ubin = [];
  const tambah = (x) => { if (c[x] >= 4) return false; c[x]++; ubin.push(x); return true; };
  while (ubin.length < 14) {                       // tangan "hampir jadi" supaya banyak kasus menang
    const x = acak(34);
    if (ubin.length >= 12) { tambah(x); if (ubin.length < 14) tambah(x); }
    else if (x < 27 && x % 9 < 7 && acak(2) && c[x] < 4 && c[x + 1] < 4 && c[x + 2] < 4) { tambah(x); tambah(x + 1); tambah(x + 2); }
    else if (c[x] === 0) { tambah(x); tambah(x); tambah(x); }
  }
  ubin.length = 14;
  const ganti = acak(14), tanpa = ubin.filter((_, k) => k !== ganti), hit = A.hitung(tanpa).c;
  let brute = false;
  for (let x = 0; x < 34 && !brute; x++) { hit[x]++; brute = polos(hit, false); hit[x]--; }
  const kita = A.bagi(A.hitung(tanpa).c, 1, 4, true).length > 0;
  assert(kita === brute, 'beda dengan pembanding: ' + tanpa.join(',') + ' kita=' + kita);
  positif += kita ? 1 : 0;
}
assert(positif > 200, 'pembanding harus banyak kasus menang: ' + positif);

// ---- nilai kombinasi ----
const ctx = (tutup, menang, o = {}) => Object.assign({ tutup: h(tutup), menang: u(menang), meld: [], zimo: false, anginKursi: 1, anginRonde: 0, terakhir: false, bungaKong: false, rampas: false }, o);
const nomor = (r) => r.pola.map((p) => p.no).sort((a, b) => a - b);
let r = A.nilai(ctx('d222 d567 b456 b99 c78', 'c9'));
sama([r.poin, nomor(r)], [5, [8, 11]], 'tertutup + tanpa Joker = 5');
r = A.nilai(ctx('d24 d567 b345 c456 c88', 'd3', { zimo: true }));
sama([r.poin, nomor(r)], [12, [1, 8, 9, 10, 11]], 'semua chow, tanpa ujung, menunggu satu = 12');
r = A.nilai(ctx('RRR GGG PP d456 b99', 'P'));
sama(r.poin, 40, 'Tiga Naga Besar kena batas 40');
assert(nomor(r).includes(28) && !nomor(r).includes(4) && !nomor(r).includes(11), 'pola besar tidak digabung dengan Pung Naga / Tanpa Joker');
r = A.nilai(ctx('RRR GGG PJ d456 b99', 'P'));
sama(r.pola.find((p) => p.no === 28).poin, 30, 'Tiga Naga Besar dengan Joker = 30');
r = A.nilai(ctx('d123 d345 d567 d789 d9', 'd9'));
sama(r.pola.find((p) => p.no === 23).poin, 24, 'Satu suit penuh murni');
assert(!nomor(r).includes(3), 'Satu suit penuh sudah memuat "satu suit tidak dipakai"');
r = A.nilai(ctx('d123 d345 d567 d789 J', 'd9'));
sama(r.pola.find((p) => p.no === 23).poin, 16, 'Satu suit penuh dengan Joker');
// Pung yang dilengkapi buangan dihitung terbuka; diambil sendiri tetap tersembunyi.
const tigaPung = 'd222 b555 c77 d678 EE';
assert(nomor(A.nilai(ctx(tigaPung, 'c7', { zimo: true }))).includes(21), 'Zi-Mo: tiga pung tersembunyi');
assert(!nomor(A.nilai(ctx(tigaPung, 'c7'))).includes(21), 'dari buangan: pung terakhir tidak tersembunyi');
const bukaPung = [{ t: 'pung', u: u('d2'), joker: 0, tutup: false }];
assert(A.nilai(ctx('b456 c789 d567 b9', 'b9', { meld: bukaPung })).poin === 4, 'menunggu satu + tanpa Joker = 4 (di bawah minimal)');

// ---- bayaran dan alur ----
const meja = (o = {}) => {
  const S = T.mulai(Object.assign({ dek: A.kocok(sim.rng(3)), dealer: 0, tangan: 1, nilai: 10, tumpuk: [10000, 10000, 10000, 10000], bandar: [false, true, true, true] }, o));
  S.tutup = [h('d1 d1 d4 d7 b2 b5 b8 c3 c6 c9 E S W'), h('d2 d5 d8 b3 b6 b9 c1 c4 c7 N R G P'), h('d3 d6 d9 b1 b4 b7 c2 c5 c8 N R G P'), h('d2 d5 d8 b3 b6 b9 c1 c4 c7 E S W P')];
  S.ambil = null;
  return S;
};
const total = (S) => S.tumpuk.reduce((a, b) => a + b, 0) + S.rake;
// Kursi 1 membuang `buang`; kursi 0 memegang `tangan`.
const buangKe = (S, tangan, buang) => { S.tutup[0] = h(tangan); S.tutup[1] = h('d2 d5 d8 b3 b6 c1 c4 c7 N R G P d4').concat(u(buang)); S.giliran = 1; T.aksi(S, 1, { a: 'buang', u: u(buang) }); };
const lewati = (S) => { for (const k of (S.tunggu || []).slice()) if (S.fase !== 'selesai' && S.tunggu && !S.jawab[k]) T.aksi(S, k, { a: 'lewat' }); };

let S = meja();
buangKe(S, 'd222 d567 b456 b99 c78', 'c9');
assert(T.pilihan(S, 0).some((p) => p.a === 'hu'), 'Hu 5 poin boleh');
S.tunggu.forEach((k) => { if (k !== 0) S.jawab[k] = { a: 'lewat' }; });
T.aksi(S, 0, { a: 'hu' });
sama([S.tumpuk[1], S.tumpuk[0], S.rake, S.hasil.diterima], [9700, 10291, 9, 291], 'Hu 5 poin: 300 gold, rake 9, diterima 291');
assert(total(S) === 40000, 'gold tidak bertambah atau hilang');

S = meja();
S.tutup[0] = h('d24 d567 b345 c456 c88 d3'); S.ambil = u('d3'); S.giliran = 0;
T.aksi(S, 0, { a: 'hu' });
sama([S.tumpuk.slice(1), S.tumpuk[0], S.rake], [[9680, 9680, 9680], 10932, 28], 'Zi-Mo 12 poin: 320 per lawan, diterima 932');

S = meja({ tumpuk: [10000, 1000, 10000, 10000] });
buangKe(S, 'RRR GGG PP d456 b99', 'P');
S.tunggu.forEach((k) => { if (k !== 0) S.jawab[k] = { a: 'lewat' }; });
T.aksi(S, 0, { a: 'hu' });
sama([S.tumpuk[1], S.hasil.poin, S.hasil.diterima], [0, 40, 970], 'tanpa minus: hanya sebatas tumpukan');

// Prioritas Hu > Pung > Chow, dan dua Hu sekaligus: hanya yang terdekat
S = meja();
S.tutup[2] = h('d45 b123 b456 c111 EE'); S.tutup[3] = h('d45 b789 c234 c999 WW'); S.tutup[0] = h('d66 b2 b5 b8 c3 c6 c9 S N R G P');
buangKe(S, 'd66 b2 b5 b8 c3 c6 c9 S N R G P', 'd6');
const punya = (k, a) => T.pilihan(S, k).some((p) => p.a === a);
assert(punya(2, 'hu') && punya(3, 'hu') && punya(0, 'pung'), 'dua pemain bisa Hu, satu bisa Pung');
T.aksi(S, 0, { a: 'pung' }); T.aksi(S, 3, { a: 'hu' }); T.aksi(S, 2, { a: 'hu' });
sama([S.hasil.jenis, S.hasil.pemenang], ['menang', 2], 'Hu terdekat menang');

// Kong
S = meja();
S.tutup[0] = h('d1111 d4 b5 b8 c3 c6 c9 E S W N'); S.giliran = 0; S.ambil = u('N');
T.aksi(S, 0, { a: 'kong', jenis: 'tutup', u: u('d1') });
sama([S.tumpuk, S.meld[0][0].tutup, S.fase], [[10120, 9960, 9960, 9960], true, 'giliran'], 'Kong tersembunyi: tiap lawan 4 poin');
sama(T.pandang(S, 1).meld[0], [{ t: 'kong', tutup: true }], 'Kong tersembunyi tidak diperlihatkan ke lawan');
S = meja();
S.tutup[0] = h('d55 b5 b8 c3 c6 c9 E S W N R G');
buangKe(S, 'd555 b8 c3 c6 c9 E S W N R', 'd5');
T.aksi(S, 0, { a: 'kong', jenis: 'buangan', u: u('d5') });
if (S.fase === 'klaim') lewati(S);
sama([S.tumpuk[0], S.tumpuk[1]], [10060, 9940], 'Kong dari buangan: pembuang 6 poin');
// Kong tambah bisa dirampas
S = meja();
S.meld[1] = [{ t: 'pung', u: u('d6'), joker: 0, tutup: false, dari: 0 }];
S.tutup[1] = h('b3 b6 c1 c4 c7 N R G P d4 d6'); S.giliran = 1; S.ambil = u('d6');
S.tutup[2] = h('d45 b123 b456 c111 EE');
T.aksi(S, 1, { a: 'kong', jenis: 'tambah', u: u('d6') });
sama(S.fase, 'rampas', 'jendela rampas Kong');
T.aksi(S, 2, { a: 'hu' });
assert(S.hasil.pemenang === 2 && S.hasil.pola.some((p) => p.no === 15), 'Rampas Kong');
sama([S.meld[1][0].t, S.tutup[1].includes(u('d6')), total(S)], ['pung', false, 40000], 'Kong batal, ubin pindah ke pemenang, tanpa bayaran Kong');

// Joker dibuang tidak bisa diklaim
S = meja();
S.tutup[1] = h('b3 b6 c1 c4 c7 N R G P d4 d6 d8 b1 J'); S.giliran = 1;
T.aksi(S, 1, { a: 'buang', u: J });
sama([S.fase, S.giliran], ['giliran', 2], 'langsung giliran berikutnya');

// Salah panggil (Mahir): 5 poin ke tiap lawan, 3x = keluar. Pemula: ditolak.
S = meja({ meja: 'mahir' });
S.tutup[1] = h('b3 b6 c1 c4 c7 N R G P d4 d6 d8 b1 b9'); S.giliran = 1;
S.tutup[2] = h('b99 d3 d6 d9 b1 b4 b7 c2 c5 N R G P');
T.aksi(S, 1, { a: 'buang', u: u('b9') });
sama(S.fase, 'klaim', 'jendela klaim terbuka');
const x = T.aksi(S, 0, { a: 'hu' });
sama([x.salah, x.keluar, S.tumpuk[0]], [true, false, 9850], 'salah panggil bayar 50 gold ke tiap lawan');
S = meja({ meja: 'mahir', salah: [2, 0, 0, 0] });
S.giliran = 0; S.ambil = S.tutup[0][0];
sama(T.aksi(S, 0, { a: 'hu' }), { salah: true, keluar: true }, 'salah panggil ke-3 = keluar');
S = meja(); S.giliran = 0; S.ambil = S.tutup[0][0];
assert0.throws(() => T.aksi(S, 0, { a: 'hu' }), /tidak sah/);

// Tembok tinggal 14 = seri; waktu habis membuang ubin yang baru diambil
S = meja();
S.depan = S.belakang - 13; S.giliran = 0; S.tutup[0].push(u('J')); S.ambil = J;
T.waktuHabis(S);
sama(S.hasil, { jenis: 'seri' }, 'seri saat tembok habis');
assert(!S.tutup[0].includes(J), 'waktu habis membuang ubin yang diambil');

// ---- permainan penuh: ubin dan gold utuh, Bandar hanya melihat yang boleh ----
const rng = sim.rng(20261223);
let menang = 0;
for (let i = 0; i < 40; i++) {
  const P = T.mulai({ dek: A.kocok(rng), dealer: i % 4, tangan: (i % 8) + 1, nilai: 10, tumpuk: [10000, 10000, 10000, 10000], bandar: [false, true, true, true] });
  sim.mainkan(P, ['cermat', 'cermat', 'sederhana', 'cermat'], (X, k, v) => {
    assert(!('tembok' in v) && v.tutup.length === X.tutup[k].length && v.kursi === k, 'pandang hanya memuat tangan sendiri');
    assert(v.pilihan.length > 0, 'kursi yang ditunggu selalu punya pilihan');
  });
  const semua = P.tembok.slice(P.depan, P.belakang + 1);
  P.tutup.forEach((t) => semua.push(...t));
  P.buangan.forEach((b) => semua.push(b.u));
  P.meld.forEach((ms) => ms.forEach((m) => {
    const n = (m.t === 'kong' ? 4 : 3) - m.joker;
    if (m.t === 'chow') assert(n >= 1, 'chow punya ubin asli'); else for (let y = 0; y < n; y++) semua.push(m.u);
    for (let y = 0; y < m.joker; y++) semua.push(J);
  }));
  const chow = P.meld.flat().filter((m) => m.t === 'chow');
  // Ubin asli chow tidak disimpan satu-satu, jadi cukup cek jumlahnya (menang dari buangan memindahkan 1 ubin ke pemenang).
  const pindah = P.hasil.jenis === 'menang' && !P.hasil.zimo ? 1 : 0;
  assert(semua.length + chow.reduce((a, m) => a + 3 - m.joker, 0) + pindah === 140, 'jumlah ubin tetap 140 (tangan ' + i + ')');
  assert(total(P) === 40000, 'gold tetap utuh (tangan ' + i + ')');
  if (P.hasil.jenis === 'menang') { menang++; assert(P.hasil.poin >= 5 && P.hasil.poin <= 40, 'poin menang 5..40'); }
}
assert(menang >= 30, 'Bandar mampu menyelesaikan tangan: ' + menang + '/40');
assert(B.jarak(A.hitung(h('d123 b456 c789 d555 EE')).c, 0, 0) === -1, 'jarak -1 = sudah menang');
console.log('0209-mahjong-mesin OK (' + menang + '/40 tangan berakhir menang)');
