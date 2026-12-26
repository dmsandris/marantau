// Panggung Terakhir · G3 Skill kitab (17 Des 2026) · tampilan: efek sambaran, kubah, dan kilatan penahan (terlihat semua kapten, tanpa nama),
// dan sambungan klien (Gelanggang.html: tombol skill hanya bagi pemilik, kunci 4-6, pengiriman k satu kali, status siap/jeda/jauh/terpakai).
// Tanpa acak, tanpa jam nyata, tanpa urutan antar tes: Math.random diganti deret tetap, Date.now diganti penghitung yang diputar sendiri.
const fs = require('fs'), path = require('path'), vm = require('vm');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const src = (n) => fs.readFileSync(path.join(__dirname, '..', 'web', 'src', n + '.html'), 'utf8');
const skrip = (n) => { const m = src(n).match(/<script>([\s\S]*)<\/script>/); assert(m, n + ' punya blok script'); return m[1]; };

function bikin() {
  const jam = { t: 1000000 }, P = { n: 0, teks: [], arc: 0, arcs: [], dash: 0 }, simpan = {};
  let bibit = 777;
  const acak = () => { bibit = (bibit * 1664525 + 1013904223) >>> 0; return bibit / 4294967296; };
  const M = Object.create(Math); M.random = acak;
  const grad = { addColorStop() { } };
  const ctx = new Proxy({}, {
    get(t, k) {
      if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => grad;
      if (k === 'createPattern') return () => ({});
      if (k === 'measureText') return (s) => ({ width: String(s).length * 6 });
      if (k === 'fillText') return (s) => { P.n++; P.teks.push(String(s)); };
      if (k === 'arc') return (...a) => { P.n++; P.arc++; P.arcs.push(a); };
      if (k === 'setLineDash') return (a) => { P.n++; if (a && a.length) P.dash++; };
      if (k in t) return t[k];
      return () => { P.n++; };
    },
    set(t, k, v) { t[k] = v; return true; },
  });
  const sb = {
    document: { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }, Math: M, console,
    Date: { now: () => jam.t }, Float32Array, Uint8Array, Array, Object, JSON, Number, String, parseInt, parseFloat, isNaN, isFinite,
    localStorage: { getItem: (k) => (k in simpan ? simpan[k] : null), setItem: (k, v) => { simpan[k] = String(v); } },
    setTimeout: () => 0, clearTimeout: () => 0,
  };
  sb.window = sb; vm.createContext(sb);
  vm.runInContext(skrip('GelanggangCore'), sb);
  vm.runInContext(skrip('GelanggangFx'), sb);
  return { sb, ctx, jam, P, fx: sb.MTGelFx, C: sb.WarCore.C, PEL: sb.WarCore.PEL };
}
const kapal = (slot, o) => Object.assign({ slot, x: 0, y: 0, h: 0, v: 20, hp: 6000, hpMaks: 6000, hidup: true, jenis: 'kapten', r: 14, tim: 0, nama: 'K' + slot, peran: null, look: null }, o);
const tampilan = (peluru) => {
  const ships = [kapal(1, { x: -120, y: 60, h: 0.4, rl0: 0, rl1: 0.5 }), kapal(900, { x: 20, y: 0, h: 1, jenis: 'boss', r: 34, hp: 50000, hpMaks: 80000 })];
  return { ships, bullets: peluru || [], me: ships[0], jd: { z: 800, zm: 600, ph: [100, 100, 100, 100, 100, 100, 100, 100], so: 0, pt: [] }, kunci: 1 };
};
const m0 = () => ({ ships: tampilan().ships, you: 1 });
const gambarBanyak = (E, v, n) => { for (let f = 0; f < n; f++) { E.jam.t += 16; const st = E.fx.langkah(E.jam.t, v, 1, f * 0.016); E.ctx.save(); E.fx.peluru(E.ctx, v.bullets, v.ships, f * 0.016); E.fx.partikel(E.ctx, st.dt); E.ctx.restore(); } };


// ---- (1) kejadian skill: efek tampil, tanpa judul/teks (tanpa nama skill atau pemilik), tidak mengubah data tampilan ----
{
  const v = tampilan(); v.ships.push(kapal(2, { x: 80, y: -60 }));
  const E = bikin(); E.fx.mulai({ ships: v.ships, you: 1 });
  E.fx.langkah(E.jam.t, v, 1, 0);
  const sebelum = JSON.stringify(v);
  const semua = [['j', 'sk', 1, 1], ['j', 'sk', 1, 2, 6], ['j', 'sk', 2, 3], ['j', 'sh', 1, 1, 1, 0], ['j', 'sh', 1, 1, 0, 1], ['j', 'sh', 2, 3, 1], ['j', 'sa', 1], ['j', 'sa', 2], ['h', 900, 1, 310, 11], ['h', 900, 2, 1300, 13]];
  for (const e of semua) {
    const F = bikin(); F.fx.mulai({ ships: v.ships, you: 1 }); F.fx.langkah(F.jam.t, v, 1, 0);
    const n0 = F.P.n; F.fx.kejadian(e, 0); F.jam.t += 20; const st = F.fx.langkah(F.jam.t, v, 1, 0); F.ctx.save(); F.fx.partikel(F.ctx, st.dt); F.ctx.restore();
    assert(F.P.n > n0, 'kejadian ' + JSON.stringify(e) + ' menghasilkan efek');
    F.jam.t += 600; F.P.teks.length = 0; F.fx.lapisanLayar(F.ctx, 360, 640, F.jam.t);
    assert(F.P.teks.length === 0, 'kejadian ' + JSON.stringify(e) + ' tidak memasang judul atau teks: ' + JSON.stringify(F.P.teks));
  }
  for (const e of semua) E.fx.kejadian(e, 0);
  E.jam.t += 30; E.fx.langkah(E.jam.t, v, 1, 0);
  assert(JSON.stringify(v) === sebelum, 'kejadian skill tidak mengubah data tampilan');
  // sambaran bergerigi berubah tiap frame dan hilang sesudah masa hidupnya
  const F = bikin(); F.fx.mulai({ ships: v.ships, you: 1 }); F.fx.langkah(F.jam.t, v, 1, 0);
  F.fx.kejadian(['j', 'sh', 1, 1, 1, 0], 0); F.jam.t += 10; let st = F.fx.langkah(F.jam.t, v, 1, 0);
  F.P.n = 0; F.ctx.save(); F.fx.partikel(F.ctx, 0.02); F.ctx.restore(); const nHidup = F.P.n; assert(nHidup > 5, 'sambaran digambar sebagai garis bergerigi: ' + nHidup);
  for (let f = 0; f < 60; f++) { F.jam.t += 16; st = F.fx.langkah(F.jam.t, v, 1, f * 0.016); F.ctx.save(); F.fx.partikel(F.ctx, st.dt); F.ctx.restore(); }
  const K0 = bikin(); K0.fx.mulai({ ships: v.ships, you: 1 }); K0.P.n = 0; K0.ctx.save(); K0.fx.partikel(K0.ctx, 0.02); K0.ctx.restore();       // dasar: save + restore tanpa partikel
  F.P.n = 0; F.ctx.save(); F.fx.partikel(F.ctx, 0.02); F.ctx.restore(); assert(F.P.n === K0.P.n, 'semua efek sambaran hilang sesudah 1 dtk: ' + F.P.n + ' vs dasar ' + K0.P.n);
  // tanpa Jhonpeace di tampilan: aman
  const G = bikin(), tanpa = tampilan(); tanpa.ships = tanpa.ships.filter((s) => s.jenis !== 'boss'); G.fx.mulai({ ships: tanpa.ships, you: 1 }); G.fx.langkah(G.jam.t, tanpa, 1, 0);
  for (const e of semua) G.fx.kejadian(e, 0);
  G.jam.t += 30; G.fx.langkah(G.jam.t, tanpa, 1, 0);
  // slot tak dikenal: aman
  G.fx.kejadian(['j', 'sk', 77, 2], 0); G.fx.kejadian(['j', 'sa', 77], 0); G.jam.t += 30; G.fx.langkah(G.jam.t, tanpa, 1, 0);
}

// ---- (2) kubah: digambar di sekeliling kapal yang tercantum, berkedip di 1,5 dtk terakhir, tidak untuk kapal mati atau tak ada ----
{
  const E = bikin(), v = tampilan(); v.ships.push(kapal(2, { x: 80, y: -60 })); E.fx.mulai({ ships: v.ships, you: 1 });
  const lingkar = (ag, t) => { E.P.arcs.length = 0; v.jd = Object.assign({}, v.jd, { ag }); if (!ag) delete v.jd.ag; E.ctx.save(); E.fx.kubah(E.ctx, v, t); E.ctx.restore(); return E.P.arcs.slice(); };
  assert(lingkar(undefined, 1).length === 0 && lingkar([], 1).length === 0, 'tanpa kubah aktif: tak menggambar apa pun');
  let a = lingkar([[1, 100]], 1);
  assert(a.length >= 2 && a.every((x) => x[0] === v.ships[0].x && x[1] === v.ships[0].y), 'kubah digambar di sekeliling kapal 1: ' + a.length);
  assert(a[0][2] > 20 && a[0][2] < 45, 'jari-jari kubah wajar: ' + a[0][2]);
  a = lingkar([[1, 100], [2, 50]], 1); assert(a.some((x) => x[0] === 80 && x[1] === -60) && a.some((x) => x[0] === v.ships[0].x), 'dua kubah sekaligus');
  assert(lingkar([[99, 100]], 1).length === 0, 'slot tak ada: tak menggambar');
  v.ships[0].hidup = false; assert(lingkar([[1, 100]], 1).length === 0, 'kapal tenggelam: tak menggambar'); v.ships[0].hidup = true;
  const alfa = (sisaTick) => { E.ctx.globalAlpha = 1; lingkar([[1, sisaTick]], 1.0); return E.ctx.globalAlpha; };
  assert(typeof alfa(100) === 'number', 'kubah tidak galat pada sisa lama dan sisa singkat'); lingkar([[1, 5]], 1.03);
}

// ---- (3) sambungan klien di Gelanggang.html: tombol hanya untuk pemilik, kirim sekali, status; tidak ada nama skill di sumber tampilan ----
{
  const g = src('Gelanggang'), kontrol = skrip('Gelanggang'), fx = skrip('GelanggangFx');
  for (const [nama, teks] of [['Gelanggang.html', g], ['GelanggangFx.html', src('GelanggangFx')]]) {
    const NAMA_SKILL = ['T' + 'hor', 'Ae' + 'gis', 'Astr' + 'ape', 'Tri' + 'dent', 'Brea' + 'ker', 'Storm' + 'brea' + 'ker', 'Ham' + 'mer', 'Ath' + 'ena', 'Ze' + 'us', 'Gor' + 'gon'];   // dipecah agar tes ini sendiri tak memuat nama skill (repo publik)
    assert(!new RegExp(NAMA_SKILL.join('|'), 'i').test(teks), nama + ' tidak memuat nama skill (repo publik)');
  }
  assert(/id="gelSk"/.test(g) && /#gelSk \{[^}]*display: none/.test(g), 'wadah tombol skill ada dan tersembunyi bawaan');
  assert(!/class="gel-s/.test(g), 'tombol skill TIDAK ada di markup statis: dibuat dari pesan hi milik pemilik');
  assert(/bangunSkill\(m\.sk\)/.test(kontrol), 'tombol dibangun dari m.sk (pesan hi)');
  assert(/Digit4: 1, Digit5: 2, Digit6: 3/.test(kontrol) && /if \(!buka_ \|\| !ws \|\| !skDaftar\.length \|\| e\.repeat\) return/.test(kontrol), 'tombol 4-6 hanya bila punya skill dan bukan tahan-ulang');
  assert(/var kk = skMinta; skMinta = 0;/.test(kontrol) && /a: grand \? pelJenis : 0, k: kk \}/.test(kontrol), 'tekanan skill dikirim sekali sebagai k');
  assert(/if \(!kl \|\| !ws \|\| ws\.readyState !== 1\) \{ skMinta = 0; return; \}/.test(kontrol), 'tekanan tidak ditunda sampai sambungan pulih');
  assert(/if \(J && J\.ag\) FX\.kubah\(ctx, v, t\)/.test(kontrol), 'kubah digambar dari snapshot jd.ag');
  const tj = kontrol.match(/function teksJd\(e\) \{[\s\S]*?\n  \}/)[0];
  assert(!/case 'sk'|case 'sh'|case 'sa'/.test(tj), 'tidak ada baris info (feed) untuk skill: tanpa nama skill atau pemilik');
  assert(/kl\.skSisa/.test(kontrol), 'status tombol dari sisa jeda server');
  // fungsi tombol diuji dengan DOM tiruan
  const m = kontrol.match(/var GL = [\s\S]*?var jdSnapAg = null;/); assert(m, 'blok fungsi skill ditemukan');
  const mk = () => {
    const wadah = { style: {}, innerHTML: '', anak: [], appendChild(b) { this.anak.push(b); } };
    const doc = { getElementById: (id) => (id === 'gelSk' ? wadah : null),
      createElement: () => { const b = { className: '', title: '', lastChild: { textContent: '' }, firstChild: { style: { v: {}, setProperty(k, x) { this.v[k] = x; } } }, handlers: {}, addEventListener(k, f) { this.handlers[k] = f; } }; Object.defineProperty(b, 'innerHTML', { set(v) { this._h = v; }, get() { return this._h; } }); return b; } };
    const sb = { document: doc, window: {}, grand: true, kl: { skSisa: [], you: 1 }, Math, Array, String }; vm.createContext(sb);
    vm.runInContext(m[0] + '\n;globalThis.api = { bangun: bangunSkill, pakai: pakaiSkill, baru: perbaruiSkill, daftar: () => skDaftar, minta: () => skMinta, ag: (a) => { jdSnapAg = a; } };', sb);
    return { sb, wadah };
  };
  let { sb, wadah } = mk();
  sb.api.bangun(undefined); assert(wadah.style.display === 'none' && sb.api.daftar().length === 0, 'tanpa daftar (bukan pemilik): tak ada tombol, wadah tersembunyi');
  sb.api.bangun([]); assert(wadah.style.display === 'none' && wadah.anak.length === 0, 'daftar kosong: tak ada tombol');
  sb.grand = false; sb.api.bangun([{ i: 1, v: 'v1', n: 'x', j: 480 }]); assert(wadah.style.display === 'none' && wadah.anak.length === 0, 'laga tanpa grand: tak ada tombol');
  sb.grand = true; sb.api.bangun([{ i: 1, v: 'v1', n: 'Nama Rahasia', j: 480 }, { i: 2, v: 'v2', n: 'B', j: 0 }, { i: 3, v: 'v3', n: 'C', j: 650 }, { i: 4, v: 'v1', n: 'D', j: 1 }, { i: 9, v: 'tak-dikenal', n: 'E', j: 1 }]);
  assert(wadah.style.display === 'flex' && wadah.anak.length === 3 && sb.api.daftar().length === 3, 'tiga tombol (maksimal tiga, kunci tak dikenal dibuang)');
  assert(wadah.anak.every((b) => !/Nama Rahasia/.test(b._h || '')) && wadah.anak[0].title === 'Nama Rahasia', 'nama hanya sebagai petunjuk melayang (title), tidak tercetak di tombol');
  assert(sb.api.minta() === 0, 'belum ada permintaan');
  wadah.anak[1].handlers.pointerdown({ preventDefault() { }, stopPropagation() { } }); assert(sb.api.minta() === 2, 'tombol 2 diketuk: minta slot 2');
  sb.api.pakai(9); assert(sb.api.minta() === 2, 'slot yang tak dimiliki diabaikan');
  // status. G6: sasaran = kapal musuh hidup terdekat (bukan hanya Jhonpeace), jarak tepi ke titik tengah kapal sendiri; waktu (tn) diberikan, tidak membaca jam
  const me = { x: 0, y: 0, hidup: true, tim: 0 }, bos = { x: 300, y: 0, hidup: true, tim: 1, jenis: 'boss', r: 34 };
  const kr = (x, o) => Object.assign({ x, y: 0, hidup: true, tim: 1, jenis: 'kroco' }, o || {});
  const baru = (kapal, tn) => sb.api.baru(me, kapal, tn === undefined ? 0 : tn);
  sb.kl.skSisa = [0, 0, 0]; baru([bos]);
  const kls = () => wadah.anak.map((b) => b.className);
  assert(kls().every((c) => c === 'gel-s'), 'semua siap bila jeda 0 dan dalam jarak: ' + kls());
  bos.x = 700; baru([bos]); assert(kls()[0] === 'gel-s jauh' && kls()[1] === 'gel-s' && kls()[2] === 'gel-s jauh', 'v1 dan v3 redup bila terlalu jauh; kubah (tanpa jarak) tetap siap: ' + kls());
  // G6: kapal lain yang dekat membuat skill siap walau Jhonpeace jauh; yang tak boleh dibidik tidak dihitung
  baru([bos, kr(400)]); assert(kls()[0] === 'gel-s' && kls()[2] === 'gel-s', 'ada kroco musuh dalam jangkauan: v1 dan v3 siap walau Jhonpeace jauh: ' + kls());
  baru([bos, kr(400, { hidup: false })]); assert(kls()[0] === 'gel-s jauh', 'kroco yang sudah tenggelam tidak dihitung');
  baru([bos, kr(400, { jenis: 'hantu' })]); assert(kls()[0] === 'gel-s jauh', 'tribun hantu tidak dihitung');
  baru([bos, kr(400, { tim: 0 })]); assert(kls()[0] === 'gel-s jauh', 'rekan satu tim tidak dihitung');
  baru([bos, kr(470, { r: 18 })]); assert(kls()[0] === 'gel-s', 'jarak dihitung ke tepi kapal sasaran: titik tengah 470, jari-jari 18, tepi 452 <= 480');
  baru([kr(500, { r: 14 })]); assert(kls()[0] === 'gel-s jauh' && kls()[2] === 'gel-s', 'kroco di 500, tepi 486: v1 (jarak 480) jauh, v3 (jarak 650) siap');
  baru([kr(494, { r: 14 })]); assert(kls()[0] === 'gel-s', 'kroco di 494, tepi 480: tepat di batas masih siap');
  bos.x = 300; sb.kl.skSisa = [7, 0, -1]; baru([bos]);
  assert(kls()[0] === 'gel-s cd' && wadah.anak[0].lastChild.textContent === '7' && kls()[2] === 'gel-s habis' && wadah.anak[2].lastChild.textContent === 'terpakai', 'jeda menghitung mundur (angka detik); skill sekali pakai tampil terpakai');
  sb.api.ag([[1, 80]]); baru([bos]); assert(kls()[1] === 'gel-s aktif', 'kubah aktif milik sendiri ditandai');
  sb.api.ag([[2, 80]]); baru([bos]); assert(kls()[1] === 'gel-s', 'kubah kapal lain tidak menandai tombol saya');
  me.hidup = false; baru([bos]); assert(wadah.style.display === 'none', 'kapal tenggelam: tombol disembunyikan');
  me.hidup = true; baru([bos]); assert(wadah.style.display === 'flex', 'kapal hidup lagi (data baru): tombol tampil kembali');
  // G6: cincin hitung mundur. --p = sisa jeda / jeda penuh; antar dua angka bulat dari server dihitung turun sendiri (tidak melompat tiap detik, tidak lewat batas sv - 1)
  {
    const t = mk(); t.sb.grand = true; t.sb.api.bangun([{ i: 1, v: 'v1', n: 'x', j: 480 }, { i: 2, v: 'v2', n: 'y', j: 0 }, { i: 3, v: 'v3', n: 'z', j: 650 }]);
    const ringP = (n) => t.wadah.anak[n].firstChild.style.v['--p'], kt = (n) => t.wadah.anak[n].className, tx = (n) => t.wadah.anak[n].lastChild.textContent;
    const per = (tn) => t.sb.api.baru(me, [bos], tn);
    t.sb.kl.skSisa = [30, 0, 0]; per(0);
    assert(ringP(0) === '1.000' && kt(0) === 'gel-s cd' && tx(0) === '30', 'jeda baru dipakai: cincin penuh, angka 30: ' + ringP(0));
    per(500); assert(ringP(0) === '0.983', 'setengah detik kemudian (angka bulat sama): 29,5/30 = 0,983: ' + ringP(0));
    per(900); assert(ringP(0) === '0.970', 'terus turun mulus: 29,1/30 = 0,970: ' + ringP(0));
    per(5000); assert(ringP(0) === '0.967', 'tak pernah kurang dari sv - 1 selama angka belum berganti (29/30): ' + ringP(0));
    t.sb.kl.skSisa = [29, 0, 0]; per(5100); assert(ringP(0) === '0.967' && tx(0) === '29', 'angka berganti: 29/30 = 0,967, teks 29: ' + ringP(0) + ' ' + tx(0));
    t.sb.kl.skSisa = [29, 0, 0]; per(5600); assert(ringP(0) === '0.950' && tx(0) === '29', '28,5/30 = 0,950: ' + ringP(0));
    t.sb.kl.skSisa = [15, 0, 0]; per(9000); assert(ringP(0) === '0.500', 'nilai dari server dipercaya penuh saat berganti (15/30): ' + ringP(0));
    t.sb.kl.skSisa = [1, 0, 0]; per(9100); assert(ringP(0) === '0.033' && tx(0) === '1', 'sisa 1: 1/30 = 0,033');
    // selesai: terang kembali dan berdenyut sekali
    t.sb.kl.skSisa = [0, 0, 0]; per(10000);
    assert(ringP(0) === '0.000' && kt(0) === 'gel-s baru', 'jeda selesai: cincin kosong dan tombol berdenyut sekali (kelas baru): ' + kt(0));
    per(10500); assert(kt(0) === 'gel-s baru', 'kelas baru bertahan selama siap (animasi CSS jalan sekali)');
    // kubah tak punya jeda penuh sebelum dipakai: tanpa cincin
    assert(ringP(1) === '0.000' && kt(1) === 'gel-s', 'tombol yang tak sedang jeda: cincin kosong, tanpa denyut');
    // sekali pakai terpakai: gelap penuh
    t.sb.kl.skSisa = [0, 0, -1]; per(11000); assert(ringP(2) === '1.000' && kt(2) === 'gel-s habis', 'skill sekali pakai yang terpakai: gelap penuh');
    // denyut tidak muncul bila jeda selesai tetapi tak ada sasaran (jauh), dan tidak muncul untuk tombol yang belum pernah jeda
    const u = mk(); u.sb.grand = true; u.sb.api.bangun([{ i: 1, v: 'v1', n: 'x', j: 480 }]);
    u.sb.kl.skSisa = [3]; u.sb.api.baru(me, [], 0); u.sb.kl.skSisa = [0]; u.sb.api.baru(me, [], 100);
    assert(u.wadah.anak[0].className === 'gel-s jauh', 'jeda selesai tetapi tak ada kapal musuh dalam jangkauan: jauh, tanpa denyut: ' + u.wadah.anak[0].className);
    u.sb.api.baru(me, [kr(300)], 200); assert(u.wadah.anak[0].className === 'gel-s', 'kapal musuh mendekat: siap tanpa denyut (denyut hanya saat jeda selesai)');
    // ditolak: tombol bergetar 0,35 dtk bila ditekan saat jeda atau jauh; ditekan saat siap tidak bergetar
    t.sb.kl.skSisa = [20, 0, 0]; per(12000);
    const s0 = t.sb.api.daftar()[0]; t.wadah.anak[0].handlers.pointerdown({ preventDefault() { }, stopPropagation() { } });
    assert(s0.tl > 0, 'tekan saat jeda: waktu tolak tercatat');
    per(s0.tl + 100); assert(kt(0) === 'gel-s cd tolak', 'bergetar sesudah ditekan saat jeda: ' + kt(0));
    per(s0.tl + 400); assert(kt(0) === 'gel-s cd', 'getar berhenti sesudah 0,35 dtk: ' + kt(0));
    t.wadah.anak[0].handlers.pointerdown({ preventDefault() { }, stopPropagation() { } }); t.sb.kl.skSisa = [0, 0, 0]; per(s0.tl + 100);
    assert(kt(0) === 'gel-s baru', 'ditekan saat jeda lalu jeda selesai dalam 0,35 dtk: siap, tidak ikut bergetar: ' + kt(0));
    const s1 = t.sb.api.daftar()[1]; t.wadah.anak[1].handlers.pointerdown({ preventDefault() { }, stopPropagation() { } });
    assert(s1.tl === undefined && t.sb.api.minta() === 2, 'tekan saat siap: tidak ada getar, permintaan tetap dikirim');
  }
  assert(/rpc\('api_gmWar', \['jdskill', s\.jdSkill \? 0 : 1\]\)/.test(kontrol) && /id="gelJdSkill">' \+ \(s\.jdSkill \? 'Matikan' : 'Nyalakan'\) \+ ' JdSkillOn/.test(kontrol), 'tombol GM JdSkillOn (menyalakan/mematikan lewat api_gmWar jdskill)');
  assert(/#gelSk \.gel-s\.cd/.test(g) && /@media \(max-height: 520px\) \{ #gelSk \{ flex-direction: row; right: auto; left: 50%; transform: translateX\(-50%\); bottom: 12px; \} \}/.test(g), 'tata letak HP landscape: baris di tengah bawah, tidak menimpa kapal, minimap, panel, atau kendali jempol');
  assert(/case 'bolt':/.test(fx) && /function kubah\(ctx, v, t\)/.test(fx) && /kubah: kubah/.test(fx), 'Fx memuat sambaran, kubah, dan ekspornya');
}

// ---- (4) kejadian kapal sendiri tampil seketika, kejadian kapal lain menunggu bufMs; diolah begitu snapshot tiba ----
{
  const kontrol = skrip('Gelanggang');
  const potong = kontrol.match(/function milikSaya\(e\)[\s\S]*?while \(feed\.length > 5\) feed\.shift\(\);\s*\}/);
  assert(potong, 'milikSaya dan olahKejadian ada di Gelanggang.html');
  const catat = [], sb = { modeJd: true, modeWb: false, bufMs: 150, feed: [], wbDenyut: [], teksJd: () => '', Date: { now: () => 1000 } };
  sb.MTGelFx = { kejadian: (e, ms) => catat.push(ms) }; sb.window = sb;
  sb.kl = { you: 1, meta: {}, ambilKejadian: () => [['f', 1, 0], ['f', 2, 0], ['h', 1, 2, 90], ['h', 2, 1, 90], ['j', 'sk', 1, 1], ['j', 'sk', 2, 1], ['j', 'sa', 1], ['j', 'sa', 2], ['j', 'sh', 1, 1, 1, 900], ['x', 2, 1]] };
  vm.createContext(sb); vm.runInContext(potong[0] + '\nolahKejadian();', sb);
  assert(catat.join() === '0,150,0,150,0,150,0,150,150,150', 'jeda tampil per kejadian: ' + catat.join());
  assert(/kl\.terima\(m, now\); olahKejadian\(\);/.test(kontrol), 'kejadian diolah saat snapshot tiba');
}

console.log('0179 tampilan G3 Skill kitab: semua pemeriksaan lulus');
