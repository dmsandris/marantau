// Murka JD · audit pemicu dan sinematik (18 Des 2026): perilaku KLIEN.
//  - tayang(): subtitel dan akhir adegan digerakkan jam adegan (opts.tick), bukan jam dinding; layar judul tidak pernah menjadi tempat tayang
//  - cek(): adegan yang jatuh tempo tertahan (bukan dibuang) sampai layar judul/kartu/arena bebas, lalu tayang dari awal
//  - penjadwal: state.jd.tunggu (migrasi 0188) memuat ulang data tepat di jam server, dengan jam server diukur pulang-pergi
//  - JdAkhir: S7 -> S8 bersambung tanpa celah (overlay lama baru dilepas setelah yang baru tampil penuh)
// Tanpa acak, tanpa jam nyata, tanpa urutan antar tes: Date.now, setTimeout, setInterval, requestAnimationFrame diganti jam maya yang diputar sendiri.
const { dunia, assert } = require('./jd-dunia');

const nowSrv = (w) => w.T.now + w.srv.selisih;
const cine = (w) => w.dom.cine.filter((e) => e.classList.contains('qt-cine') && !e.dihapus);
const teksCap = (ov) => ov.querySelector('.qt-captext').innerHTML;
const capTampil = (ov) => ov.querySelector('.qt-cap').style.opacity !== '0';
const tandaiSudah = (w, k) => w.simpan['mt_seen_jd_' + k + ':abuy'] === '1';

/* =========================================================================================
 * 1. tayang(): jam adegan menggerakkan subtitel dan akhir
 * ========================================================================================= */
{
  const w = dunia({ judul: false }); w.run('JhonpeaceDandy'); const JD = w.sb.JD;
  let selesai = null;
  JD.tayang({ kind: 'k1', key: 'uji1', slides: ['<p>satu</p>', '<p>dua</p>'], auto: [1000, 2000], intro: 500, tail: 300, opts: { warna: 'x' } }, (n) => { selesai = n; });
  const p = w.sb.MTCine.plays[0], ov = cine(w)[0];
  assert(p && p.kind === 'k1' && p.opts.warna === 'x', 'opts pemanggil diteruskan ke adegan');
  assert(p.opts.tot === 3.8, 'opts.tot = (intro + semua kartu + tail) / 1000 = 3,8 dtk; dapat ' + p.opts.tot);
  assert(typeof p.opts.tick === 'function', 'adegan diberi opts.tick (jam adegan)');
  assert(!ov.classList.contains('instant'), 'tanpa pelepasan layar judul barusan: tidak instan (fade 0,5 dtk)');
  assert(ov.classList.contains('jd-cine'), 'overlay memakai kelas jd-cine (fade 0,5 dtk)');
  assert(!capTampil(ov) || teksCap(ov) === '', 'kotak subtitel tidak tampil sebelum kalimat pertama');

  p.opts.tick(0.4); assert(teksCap(ov) === '', 't=0,4: belum ada kalimat');
  p.opts.tick(0.5); assert(teksCap(ov) === '<p>satu</p>' && capTampil(ov), 't=0,5: kalimat 1');
  p.opts.tick(1.49); assert(teksCap(ov) === '<p>satu</p>', 't=1,49: masih kalimat 1');
  p.opts.tick(1.5); assert(teksCap(ov) === '<p>dua</p>', 't=1,5: kalimat 2');
  p.opts.tick(3.49); assert(capTampil(ov), 't=3,49: kalimat 2 masih tampil');
  p.opts.tick(3.5); assert(!capTampil(ov), 't=3,5: teks hilang saat kalimat terakhir usai (sisa waktu = penutup gambar)');
  p.opts.tick(3.79); assert(selesai === null && !tandaiSudah(w, 'uji1'), 't=3,79: belum selesai');
  p.opts.tick(3.8); assert(tandaiSudah(w, 'uji1'), 't=3,8: selesai dan ditandai sudah dilihat');
  w.T.advance(400); assert(selesai === true, 'callback dipanggil dengan natural=true');
  w.T.advance(300); assert(cine(w).length === 0, 'overlay dilepas sesudah fade 0,5 dtk');
}

// jam dinding TIDAK menggerakkan subtitel selama jam adegan berjalan (HP lambat: teks tidak mendahului gambar)
{
  const w = dunia({ judul: false }); w.run('JhonpeaceDandy');
  w.sb.JD.tayang({ kind: 'k2', key: 'uji2', slides: ['<p>a</p>', '<p>b</p>'], auto: [1000, 1000], intro: 0, tail: 500, opts: {} });
  const p = w.sb.MTCine.plays[0], ov = cine(w)[0];
  p.opts.tick(0.1);
  for (let i = 0; i < 40; i++) { w.T.advance(250); p.opts.tick(0.1 + i * 0.001); }       // 10 dtk jam dinding; adegan nyaris diam (HP sangat lambat)
  assert(teksCap(ov) === '<p>a</p>' && !tandaiSudah(w, 'uji2'), '10 dtk jam dinding dengan jam adegan 0,14: teks tetap kalimat 1, belum selesai');
}

// tab tersembunyi: jam adegan berhenti, jam dinding juga tidak menggantikan; penjaga waktu menutup tanpa menandai "sudah dilihat"
{
  const w = dunia({ judul: false }); w.run('JhonpeaceDandy');
  let natural = null;
  w.sb.JD.tayang({ kind: 'k3', key: 'uji3', slides: ['<p>a</p>'], auto: [2000], intro: 0, tail: 500, opts: {} }, (n) => { natural = n; });
  const ov = cine(w)[0];
  w.sb.MTCine.plays[0].opts.tick(0.3); w.doc.hidden = true;
  w.T.advance(20000); assert(cine(w).length === 1 && !tandaiSudah(w, 'uji3'), 'tab tersembunyi 20 dtk: adegan membeku, tidak selesai sendiri');
  w.T.advance(40000);
  assert(natural === false && !tandaiSudah(w, 'uji3'), 'penjaga waktu (2,5x durasi + 20 dtk): ditutup tanpa menandai sudah dilihat, sehingga diputar lagi nanti');
}

// kanvas gagal menggambar (tidak ada tick): jam dinding mengambil alih setelah 1,5 dtk, adegan tetap selesai
{
  const w = dunia({ judul: false }); w.run('JhonpeaceDandy');
  w.sb.JD.tayang({ kind: 'k4', key: 'uji4', slides: ['<p>a</p>'], auto: [1000], intro: 0, tail: 500, opts: {} });
  w.T.advance(1200); assert(teksCap(cine(w)[0]) === '', 'sebelum 1,5 dtk tanpa tick: belum mengambil alih');
  w.T.advance(6000); assert(tandaiSudah(w, 'uji4'), 'tanpa tick: jam dinding menyelesaikan adegan (tidak macet)');
}

// tombol Lewati muncul setelah 1 dtk; Lewati menandai sudah dilihat
{
  const w = dunia({ judul: false }); w.run('JhonpeaceDandy');
  w.sb.JD.tayang({ kind: 'k5', key: 'uji5', slides: ['<p>a</p>'], auto: [5000], intro: 0, tail: 500, opts: {} });
  const ov = cine(w)[0], sk = ov.querySelector('.cb-skip');
  w.T.advance(999); assert(!sk.classList.contains('on'), 'Lewati belum muncul sebelum 1 dtk');
  w.T.advance(2); assert(sk.classList.contains('on'), 'Lewati muncul tepat setelah 1 dtk');
  sk.onclick(); assert(tandaiSudah(w, 'uji5'), 'Lewati menandai sudah dilihat');
}

/* =========================================================================================
 * 2. cek(): layar judul dan penghalang lain
 * ========================================================================================= */
const JDMUNCUL = 1700000100000;
const dataSesudahMulai = (w) => ({ fase: 'cegat1', now: nowSrv(w), cine: { muncul: JDMUNCUL }, tunggu: null });

// layar judul tampil: S1 tertahan, TIDAK tayang di bawahnya dan TIDAK ditandai sudah dilihat; sesudah PLAY tayang dari awal, instan (judul memudar di atasnya)
{
  const w = dunia({ judul: true }); w.run('JhonpeaceDandy');
  w.T.now = JDMUNCUL + 20000 - w.srv.selisih;                                        // jam server sudah 20 dtk lewat JdMulai
  w.sb.applyFreshState_({ jd: dataSesudahMulai(w) });
  assert(cine(w).length === 0 && w.sb.MTCine.plays.length === 0, 'layar judul tampil: tidak ada adegan yang tayang di bawahnya');
  w.T.advance(14000);
  assert(cine(w).length === 0 && !tandaiSudah(w, 'muncul'), '14 dtk di layar judul: tetap tertahan, tidak ditandai sudah dilihat');
  w.judul.classList.add('hidden'); w.T.advance(1);
  const ov = cine(w)[0];
  assert(ov && w.sb.MTCine.plays.length === 1 && w.sb.MTCine.plays[0].kind === 'jd_muncul', 'PLAY ditekan: S1 tayang seketika');
  assert(ov.classList.contains('instant'), 'tayang dalam 2,5 dtk setelah layar judul ditutup: overlay instan (judul larut ke adegan)');
  assert(!tandaiSudah(w, 'muncul'), 'ditandai sudah dilihat hanya setelah selesai');
  w.sb.MTCine.plays[0].opts.tick(0.2); w.sb.MTCine.plays[0].opts.tick(w.sb.MTCine.plays[0].opts.tot + 0.01);
  assert(tandaiSudah(w, 'muncul'), 'S1 selesai: ditandai sudah dilihat');
}

// penghalang lain: overlay sinematik lain, arena, kartu, perjumpaan di laut: tertahan lalu tayang begitu bebas (dicek tiap 0,5 dtk)
for (const [nama, pasang, lepas] of [
  ['layar sinematik lain', (w) => { const e = new w.El('div', ['qt-cine']); w.dom.cine.push(e); return e; }, (w, e) => { e.remove(); }],
  ['arena', (w) => { w.dom.arena = true; }, (w) => { w.dom.arena = false; }],
  ['kartu terbuka', (w) => { w.sb.S5Kartu.aktif = () => 'kartu-x'; }, (w) => { w.sb.S5Kartu.aktif = () => null; }],
  ['perjumpaan di laut', (w) => { w.sb.state.voyage.encounterPending = true; }, (w) => { w.sb.state.voyage.encounterPending = false; }],
  ['Gelanggang terbuka', (w) => { w.dom.gel = true; }, (w) => { w.dom.gel = false; }],
]) {
  const w = dunia({ judul: false }); w.run('JhonpeaceDandy');
  w.T.now = JDMUNCUL + 1000 - w.srv.selisih;
  const e = pasang(w);
  w.sb.applyFreshState_({ jd: dataSesudahMulai(w) });
  const n0 = cine(w).filter((x) => x !== e).length;
  w.T.advance(3000); assert(cine(w).filter((x) => x !== e).length === n0 && w.sb.MTCine.plays.length === 0, nama + ': S1 tertahan');
  lepas(w, e); w.T.advance(600);
  assert(w.sb.MTCine.plays.length === 1 && w.sb.MTCine.plays[0].kind === 'jd_muncul', nama + ': bebas -> S1 tayang dalam 0,5 dtk');
}

// modal biasa: diberi waktu 15 dtk, sesudah itu adegan menutupnya dan tayang
{
  const w = dunia({ judul: false }); w.run('JhonpeaceDandy');
  w.T.now = JDMUNCUL + 1000 - w.srv.selisih; w.modal.classList.add('open');
  w.sb.applyFreshState_({ jd: dataSesudahMulai(w) });
  w.T.advance(14000); assert(w.sb.MTCine.plays.length === 0, 'modal terbuka 14 dtk: adegan masih menunggu');
  w.T.advance(2000); assert(w.sb.MTCine.plays.length === 1 && !w.modal.classList.contains('open'), 'modal terbuka > 15 dtk: adegan menutup modal dan tayang');
}

// sudah dilihat atau jam server belum tiba: tidak tayang
{
  const w = dunia({ judul: false }); w.run('JhonpeaceDandy');
  w.T.now = JDMUNCUL - 5000 - w.srv.selisih;
  w.sb.applyFreshState_({ jd: dataSesudahMulai(w) }); w.T.advance(2000);
  assert(w.sb.MTCine.plays.length === 0, 'jam server 5 dtk sebelum JdMulai: belum tayang');
  w.T.now = JDMUNCUL + 5000 - w.srv.selisih; w.simpan['mt_seen_jd_muncul:abuy'] = '1';
  w.sb.applyFreshState_({ jd: dataSesudahMulai(w) }); w.T.advance(2000);
  assert(w.sb.MTCine.plays.length === 0, 'sudah pernah dilihat: tidak diulang otomatis');
}

/* =========================================================================================
 * 3. penjadwal pemicu (state.jd.tunggu): pemain diam di pelabuhan menerima adegan tepat waktu
 * ========================================================================================= */
{
  const w = dunia({ judul: false, selisih: 37000, lat: 400 }); w.run('JhonpeaceDandy');
  const MULAI = nowSrv(w) + 90000;                                                  // JdMulai 90 dtk lagi (jam server)
  w.srv.jd = { fase: 'gosipB', cine: null, tunggu: MULAI };
  w.sb.applyFreshState_({ jd: Object.assign({}, w.srv.jd, { now: nowSrv(w) + 3000 }) });  // muatan pertama tiba "terlambat" 3 dtk (jaringan lambat): perkiraan kasar meleset
  const muat0 = w.srv.muat;
  w.T.advance(60000); assert(w.srv.muat === muat0 && w.srv.status === 0, 'jauh dari jam pemicu: tidak ada permintaan ke server');
  w.T.advance(6000);                                                                // sisa ±24 dtk: ukur jam server pulang-pergi
  assert(w.srv.status === 1, 'mendekati jam pemicu (< 25 dtk): jam server diukur sekali dengan pulang-pergi');
  w.srv.jd = { fase: 'cegat1', cine: { muncul: MULAI }, tunggu: MULAI + 7200000 };
  for (let i = 0; i < 1500 && w.srv.muat === muat0; i++) { w.T.advance(50); }
  const lewat = nowSrv(w) - MULAI;
  assert(w.srv.muat === muat0 + 1, 'tepat satu muat ulang saat jam pemicu tiba');
  assert(lewat >= 150 && lewat <= 750, 'muat ulang dalam 0,15-0,75 dtk setelah jam server pemicu (galat pengukuran jam pulang-pergi), dapat ' + lewat + ' ms');
  w.T.advance(400 + 100);                                                           // jawaban tiba
  assert(w.sb.MTCine.plays.length === 1 && w.sb.MTCine.plays[0].kind === 'jd_muncul', 'pemain yang diam: S1 tayang sendiri sesudah muat ulang');
  w.T.advance(20000); assert(w.srv.muat === muat0 + 1, 'sesudah itu tidak menghujani server (jam pemicu berikutnya masih 2 jam lagi)');
}

// server belum menggeser jadwal: dicoba ulang paling cepat tiap 1,5 dtk, paling banyak 6 kali
{
  const w = dunia({ judul: false, selisih: 0, lat: 100 }); w.run('JhonpeaceDandy');
  const MULAI = nowSrv(w) + 30000;
  w.srv.jd = { fase: 'gosipB', cine: null, tunggu: MULAI };                         // server tetap menjawab dengan jadwal lama
  w.sb.applyFreshState_({ jd: Object.assign({}, w.srv.jd, { now: nowSrv(w) }) });
  w.T.advance(25000); const m0 = w.srv.muat;
  w.T.advance(60000);
  assert(w.srv.muat - m0 === 6, 'jadwal tak bergeser: 6 percobaan lalu berhenti; dapat ' + (w.srv.muat - m0));
}

// tab tersembunyi: tidak ada permintaan; saat tampil lagi dan jam sudah lewat, langsung dimuat
{
  const w = dunia({ judul: false, selisih: 0, lat: 100 }); w.run('JhonpeaceDandy');
  const MULAI = nowSrv(w) + 20000; w.srv.jd = { fase: 'gosipB', cine: null, tunggu: MULAI };
  w.sb.applyFreshState_({ jd: Object.assign({}, w.srv.jd, { now: nowSrv(w) }) });
  w.doc.hidden = true; const m0 = w.srv.muat, s0 = w.srv.status;
  w.T.advance(40000); assert(w.srv.muat === m0 && w.srv.status === s0, 'tab tersembunyi: tidak ada permintaan');
  w.srv.jd = { fase: 'cegat1', cine: { muncul: MULAI }, tunggu: MULAI + 7200000 };
  w.doc.hidden = false; (w.doc._l.visibilitychange || []).forEach((f) => f());
  w.T.advance(1500); assert(w.srv.muat === m0 + 1, 'tab tampil lagi sesudah jam pemicu: dimuat segera');
}


/* =========================================================================================
 * 4. JdAkhir: S7 -> S8 tanpa celah
 * ========================================================================================= */
{
  const bikin = (latDinding) => {
    const w = dunia({ judul: false, lat: latDinding }); w.run('JhonpeaceDandy'); w.run('JdAkhir');
    w.srv.rpc.api_jdAkhir = (a) => (a[0] === 'dinding' ? { nama: ['Kapal A', 'Kapal B', 'Kapal C'], saya: 'Kapal A' } : {});
    return w;
  };
  // data dimuat selagi S7 berjalan, S8 bertumpuk di atas overlay S7 yang masih menutup layar penuh, overlay lama dilepas sesudah S8 tampil penuh
  {
    const w = bikin(400); const JDA = w.sb.JDAkhir; let done = 0, akhir = 0;
    JDA.putarKalah(false, () => { done++; }, () => { akhir++; });
    assert(w.sb.MTCine.plays.length === 1 && w.sb.MTCine.plays[0].kind === 'jd_kalah', 'S7 mulai');
    w.T.advance(1000);
    assert(w.srv.log.filter((x) => x[0] === 'api_jdAkhir' && x[1][0] === 'dinding').length === 1, 'Dinding Nama dimuat SELAGI S7 berjalan (satu kali)');
    const s7 = cine(w)[0], tick7 = w.sb.MTCine.plays[0].opts.tick;
    tick7(32.9); assert(w.sb.MTCine.plays.length === 1, 'S7 belum usai');
    tick7(33); w.T.advance(100);
    assert(w.sb.MTCine.plays.length === 2 && w.sb.MTCine.plays[1].kind === 'jd_dinding', 'S7 usai: S8 langsung mulai (tanpa menunggu jaringan lagi)');
    assert(cine(w).length === 2 && cine(w)[0] === s7 && !s7.classList.contains('out'), 'overlay S7 tetap menutup layar penuh (tidak memudar, tidak ada kilasan layar game)');
    assert(done === 0, 'jalur lama (done -> muat -> putar) tidak dipakai');
    assert(!capTampil(s7) && s7.querySelector('.cb-skip').style.display === 'none', 'teks dan tombol Lewati S7 disembunyikan selama larut');
    w.T.advance(700); assert(cine(w).length === 1 && cine(w)[0] !== s7 && s7.dihapus, 'sesudah S8 tampil penuh (0,5 dtk) overlay S7 dilepas; tepat satu overlay tersisa');
    const p8 = w.sb.MTCine.plays[1]; p8.opts.tick(0.1); p8.opts.tick(60); w.T.advance(500);
    assert(akhir === 1, 'S8 usai: callback akhir rantai dipanggil sekali');
  }
  // data belum tiba saat S7 usai: jalur lama (aman), tetap berurutan
  {
    const w = bikin(100000); const JDA = w.sb.JDAkhir; let done = 0, akhir = 0;
    JDA.putarKalah(false, () => { done++; }, () => { akhir++; });
    w.T.advance(1000); w.sb.MTCine.plays[0].opts.tick(33); w.T.advance(600);
    assert(w.sb.MTCine.plays.length === 1 && done === 1 && akhir === 0 && cine(w).length === 0, 'data belum tiba: S7 ditutup biasa, lalu done dipanggil (putarDinding lama)');
  }
  // Kenangan (ulang = true): tidak bersambung otomatis
  {
    const w = bikin(400); let done = 0;
    w.sb.JDAkhir.putarKalah(true, () => { done++; });
    w.T.advance(1000); w.sb.MTCine.plays[0].opts.tick(33); w.T.advance(600);
    assert(w.sb.MTCine.plays.length === 1 && done === 1, 'Kenangan S7 tidak menyambung ke S8');
  }
}

/* =========================================================================================
 * 5. JdBab3: genderang dunia menunggu layar judul; titik yang terlewat diambil tanpa tindakan pemain
 * ========================================================================================= */
{
  const bikin = (judul) => {
    const w = dunia({ judul, selisih: 0, lat: 100 }); w.run('JhonpeaceDandy'); w.run('JdBab3');
    w.srv.rpc.api_jd = (a, rn) => (a[0] === 'status' ? { now: rn, col: 70 } : {});
    return w;
  };
  const dataGen = (w, ada) => ({ fase: 'gelanggang', now: nowSrv(w), col: 70, colBeku: false, q: { peserta: true, step: 8 }, cine: { genderang: ada ? [{ b: 75, at: nowSrv(w) - 2000, nama: ['Kapal A'] }] : [] }, gerbang: null });
  {
    const w = bikin(true);
    w.srv.jd = dataGen(w, true); w.sb.applyFreshState_({ jd: w.srv.jd });
    w.T.advance(5000);
    assert(w.sb.MTCine.plays.length === 0 && !tandaiSudah(w, 'genderang_75'), 'layar judul tampil: genderang 75% tertahan, tidak ditandai sudah dilihat');
    w.judul.classList.add('hidden'); w.T.advance(1200);
    const g = w.sb.MTCine.plays.find((x) => x.kind === 'jd_genderang');
    assert(g && g.opts.b === 75, 'PLAY ditekan: genderang 75% tayang (tertahan lalu diputar, bukan dibuang)');
    assert(g.opts.tot > 7.5, 'durasi adegan mengikuti panjang subtitel (opts.tot) supaya layar tidak gelap sebelum teks usai; dapat ' + g.opts.tot);
  }
  {
    const w = bikin(false);
    w.srv.jd = dataGen(w, false); w.sb.applyFreshState_({ jd: Object.assign({}, w.srv.jd, { now: nowSrv(w) }) });
    const m0 = w.srv.muat;
    w.T.advance(44000); assert(w.srv.muat === m0, 'sebelum 45 dtk: belum memeriksa');
    w.T.advance(2000);
    assert(w.srv.log.some((x) => x[0] === 'api_jd' && x[1][0] === 'status'), 'diam di pelabuhan: titik genderang diperiksa tiap 45 dtk');
    w.T.advance(500); assert(w.srv.muat === m0 + 1, 'titik 75% sudah terlewat di server tetapi belum ada di data klien: data lengkap dimuat ulang (tanpa tindakan pemain)');
  }
  {
    const w = bikin(false);                                                         // titik sudah ada di data: tidak perlu memuat ulang
    w.srv.jd = dataGen(w, true); w.simpan['mt_seen_jd_genderang_75:abuy'] = '1';
    w.sb.applyFreshState_({ jd: Object.assign({}, w.srv.jd, { now: nowSrv(w) }) });
    const m0 = w.srv.muat; w.T.advance(100000);
    assert(w.srv.muat === m0, 'titik sudah dikenal klien: tidak memuat ulang');
  }
}

console.log('0189-jd-pemicu-klien OK');
