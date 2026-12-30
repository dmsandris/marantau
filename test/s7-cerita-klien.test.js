// Saga 7 di klien: naskah Bab 1-3, tempat dan pemicu, pertanda, dan tingkat mini game. Tanpa browser.
const fs = require('fs'), path = require('path'), vm = require('vm'), ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const baca = f => fs.readFileSync(path.join(__dirname, '../web/src', f + '.html'), 'utf8'), skrip = f => [...baca(f).matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n;');
const polos = h => h.replace(/<small class="s7-ar">[\s\S]*?<\/small>/g, '').replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, "'");
(async () => {
  // ---- muat modul dengan perkakas tiruan ----
  const simpan = {}, dom = { getElementById: () => null, querySelector: () => null, addEventListener() { }, createElement: () => ({ innerHTML: '', get textContent() { return this.innerHTML.replace(/<[^>]+>/g, ''); } }) };
  const ctx = { console, document: dom, state: null, currentPanel: null, localStorage: { getItem: k => simpan[k] || null, setItem: (k, v) => { simpan[k] = String(v); }, removeItem: k => { delete simpan[k]; } }, setInterval() { }, setTimeout() { }, S5Kartu: { aktif: () => null }, MTFace: { npc: () => ({}), svg: () => '<svg></svg>' }, WW: { robotSvg: () => '<svg></svg>' },
    S5M: { alat: { sibuk: () => false, modalTerbuka: () => false, tokohMare: () => ({ nama: 'dwi', gelar: '', wajah: '' }) } }, wrap_() { }, rumors_: () => ['gosip lama'], panel: [], openPanel(p) { ctx.panel.push(p); }, renderBattleSummary_() { } };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(skrip('S7Langit'), ctx); vm.runInContext(skrip('S7Cerita'), ctx); const C = ctx.S7Cerita, T = C.T, server = JSON.parse(fs.readFileSync(path.join(__dirname, '../supabase/migrations/0267-s7-tahap-a.sql'), 'utf8').match(/function game\.s7_steps\(\)[\s\S]*?select '([\s\S]*?)'::jsonb/)[1]); server[14].at = 'cargo';   // dibetulkan 0276
  const PANEL = Object.keys(eval('(' + baca('JavaScript').match(/var HOT_PANEL = (\{[^}]*\})/)[1] + ')')).concat('balaikongsi');

  // ---- klien dan server sepakat ----
  ok(server.length === 25 && Object.keys(T).length === 25, 'dua puluh lima langkah');
  for (const d of server) {
    const k = T[d.n]; ok(k && k.judul && k.siapa && k.tempat && k.babak.length && k.next, 'langkah ' + d.n + ' lengkap');
    if (d.cari) ok(k.samar && k.jelas && (k.panel || k.robot), 'langkah cari ' + d.n + ' punya dua tingkat petunjuk dan bangunan'); if (k.panel && d.cari) ok(k.panel === d.at, 'bangunan langkah ' + d.n); if (k.panel) ok(PANEL.includes(k.panel), `bangunan langkah ${d.n} benar-benar ada di kota: ${k.panel}`);
    if (d.pilih) { ok(k.pilihan.map(p => p.k).join() === d.pilih.join() && d.pilih.includes(d.benar) && k.salah, 'pilihan langkah ' + d.n); ok(k.pilihan.findIndex(p => p.k === d.benar) === 3, 'jawaban benar bukan pilihan pertama'); }
    if (d.mg) ok(k.g.mg === d.mg[0] && k.g.preset === d.mg[1], 'mini game server langkah ' + d.n); if (d.g) ok(k.g && k.g.kind, 'mini game langkah ' + d.n); if (!d.g && !d.mg) ok(!k.g, 'langkah ' + d.n + ' tanpa mini game'); if (d.kirim) ok(k.kirim && k.cicil.length === 2, 'setoran'); if (d.robot) ok(d.robot.every(r => k.robot[r]), 'tiga robot');
  }

  // ---- naskah ----
  const sine = baca('CinemaS7a'), kartu = []; let inggris = 0;
  for (const n of Object.keys(T)) {
    const d = T[n], semua = [].concat(d.babak, d.a || [], d.z || [], d.robot ? Object.values(d.robot) : [], d.cicil ? [['teplon', d.cicil]] : []);
    for (const b of semua) { ok(C.tokoh(b[0]), 'tokoh ' + b[0]); ok(b[1].length <= 4, 'maksimal empat halaman, langkah ' + n); for (const h of b[1]) { kartu.push(h); ok(polos(h).length <= 220, `langkah ${n}: ${polos(h).length} karakter: ${polos(h)}`); if (b[0] === 'teplon' && /"/.test(polos(h))) { inggris++; ok(h.includes('s7-ar'), 'ucapan Teplon Mask selalu punya terjemahan: ' + polos(h)); } } }
    for (const c of [d.pra, d.naik, d.post, d.sesudah]) if (c) { ok(sine.includes(`daftar('${c.kind}'`), 'sinematik ' + c.kind); ok(c.slides.every(s => s.length <= 110), 'subtitel pendek'); }
  }
  ok(sine.includes("daftar('s7_gelap'") && inggris > 25, 'naskah termuat: ' + inggris);
  const isi = JSON.stringify(Object.values(T).map(d => [d.judul, d.siapa, d.next, d.samar, d.jelas, d.b, d.salah])) + kartu.join(' ') + JSON.stringify(C.BAB);
  ok(!/malin|atlantis|zunglaland|jae ho|tidak bisa pulang|takkan kembali/i.test(isi), 'tidak ada rahasia cerita yang bocor'); ok(!/\bquest\b|\bstep\b|\bsaga 7\b|tahap a\b/i.test(isi), 'tidak ada istilah teknis di layar pemain');
  for (const f of ['S7Cerita', 'S7Langit', 'CinemaS7a']) ok(!/malin|zunglaland|jae ho/i.test(baca(f)), f + ' tidak membocorkan bab berikutnya'); ok(!/malin/i.test(baca('GmS7') + baca('S7Dunia') + baca('S7Warga')), 'rahasia terbesar tidak ada di panel GM maupun di ucapan penghuni');

  // ---- mini game selalu bisa diselesaikan ----
  const nilai = {}; C.KAS.kinds.forEach(k => { nilai[k.id] = k.val; });
  for (const r of C.KAS.rounds) { const p = r.stock.kepeng, g = r.stock.gulden, q = r.stock.kuantum, bisa = (t, i, a, b, c) => { if (i === t.length) return 0; let min = Infinity; for (let x = 0; x <= a; x++) for (let y = 0; y <= b; y++) { const s = t[i] - x * nilai.kuantum - y * nilai.gulden; if (s < 0 || s > c) continue; const z = bisa(t, i + 1, a - x, b - y, c - s); min = Math.min(min, x + y + s + z); } return min; }, m = bisa(r.trays, 0, q, g, p); ok(m < Infinity && (r.min == null || r.min === m), `kas ${r.ask}: paling sedikit ${m}`); }
  const baris = Object.fromEntries(C.KATALOG.rows.map(r => [r.id, r])), beda = C.KATALOG.crates.filter(c => ['qty', 'cap', 'berat'].some(k => c[k] !== baris[c.row][k])); ok(beda.length === 3 && beda.every(c => c.note && ['qty', 'cap', 'berat'].filter(k => c[k] !== baris[c.row][k]).length === 1), 'tiga catatan tidak cocok, masing-masing satu perbedaan');
  const isiRak = C.RAK.items.reduce((a, i) => a + i.shape.length, 0); ok(isiRak <= C.RAK.w * C.RAK.h && C.RAK.items.filter(i => i.tags.includes('berat')).reduce((a, i) => a + i.shape.length, 0) <= C.RAK.w, 'rak cukup dan barang berat muat di baris bawah');
  for (const n of [2, 13]) { const c = T[n].g.opts().cfg; ok(c.clues.length === 5 && c.deduce.every(q => q.opts.filter(o => o.ok).length === 1), 'olah jejak ' + n); for (const a of c.clues) for (const b of c.clues.concat(c.decoys)) if (a !== b) ok(Math.hypot(a.x - b.x, a.y - b.y) > Math.max(a.r, b.r) * 0.9, `jejak ${a.id} tidak tertimpa`); }

  // ---- pemicu ----
  const s7 = (n, data, lain) => Object.assign({ p: 3, step: n - 1, d: Object.assign({}, server[n - 1]), data: data || {}, jeda: 0 }, lain), di = (v, kota, jalan, dunia) => { ctx.state = { s5: { dunia: dunia || 'mare', s7: v }, city: { CityId: kota }, username: 'uji', voyage: jalan ? Object.assign({ inTransit: true, etaSeconds: 90, _at: Date.now() }, jalan) : { inTransit: false } }; return C.aktif(); };
  ok(di(s7(1), 'joungjava') === 1 && ctx.rumors_(4)[0] === C.GOSIP, 'gosip pribadi paling atas'); ok(di(s7(1), 'joungjava', {}) === 0 && !ctx.rumors_(4).includes(C.GOSIP), 'tidak di tengah laut'); di(s7(1), 's5_p1', null, 'seberang'); ok(!ctx.rumors_(4).includes(C.GOSIP), 'tidak di seberang'); di({ p: 2, step: 0, d: null, data: {} }, 'joungjava'); ok(!ctx.rumors_(4).includes(C.GOSIP), 'belum tiga pertanda'); di(s7(2), 'joungjava'); ok(!ctx.rumors_(4).includes(C.GOSIP), 'hilang sesudah langkah 1'); ctx.state = { s5: { dunia: 'mare' }, city: { CityId: 'joungjava' }, voyage: {} }; ok(ctx.rumors_(4).join() === 'gosip lama' && C.aktif() === 0, 'kapten lain tidak melihat apa-apa');
  ok(di(s7(2), 'sunda_empire', {}) === 2 && di(s7(2), 'sunda_empire', { etaSeconds: 20 }) === 0 && di(s7(2), 'sunda_empire', { encounterPending: true }) === 0, 'jelaga: di tengah pelayaran, bukan menjelang merapat atau saat dicegat'); ok(di(s7(2, { laut: true }), 'joungjava') === 2, 'jelaga: masih bisa diperiksa sesudah merapat');
  ok(di(s7(3), 'rantai_lama') === 3 && di(s7(3), 'toogood') === 0, 'langkah kota'); ok(di(s7(19), 'rantai_lama') === 0 && di(s7(19, { langit: true }), 'rantai_lama') === 19, 'langkah 19 menunggu pencegatan');
  ctx.panel.length = 0; di(s7(3), 'toogood'); ctx.openPanel('tavern'); di(s7(3), 'rantai_lama'); ctx.openPanel('market'); ok(ctx.panel.join() === 'tavern,market', 'bangunan lain tetap berfungsi seperti biasa');

  // ---- pertanda ----
  const R = ctx.S7Langit.rencana, a = R('2026-12-30T01:00:00Z', 1, 120), b = R('2026-12-30T01:00:00Z', 1, 120); ok(JSON.stringify(a) === JSON.stringify(b), 'HP dan PC melihat lintasan yang sama');
  const arah = new Set(), mulai = new Set(); for (let i = 0; i < 60; i++) for (const total of [16, 45, 300]) for (const ke of [1, 2, 3]) { const r = R('jam' + i, ke, total); arah.add(r.arah); mulai.add(Math.round(r.mulai)); ok(r.lama >= 6 && r.lama <= 10 && r.mulai >= 2.5 && r.mulai + r.lama <= total + 0.01, `lintasan ${ke} muat di pelayaran ${total} detik: ${JSON.stringify(r)}`); } ok(arah.size === 2 && mulai.size > 12, 'arah dan waktunya berganti-ganti');

  // ---- terpasang ----
  const idx = baca('Index'), urut = n => idx.indexOf(`include('${n}')`); for (const n of ['S5Mare', 'S6Sembunyi', 'S6Games', 'Mahkota', 'KedaiRupa', 'CinemaS5k', 'S6Prolog']) ok(urut(n) > 0 && urut(n) < urut('S7Langit'), n + ' dimuat lebih dulu'); ok(urut('S7Langit') < urut('S7Cerita') && urut('S7Cerita') < urut('GmS7'), 'urutan modul Saga 7');
  const re = new RegExp(fs.readFileSync(path.join(__dirname, '../web/mt-supabase.js'), 'utf8').match(/var SEEN_RE = \/(.*)\/;/)[1]); ok(re.test('mt_seen_s7x_bab1:uji'), 'penanda sekali tayang ikut Buku Adegan'); ok(/kas: window\.MTGames6/.test(baca('S5Mare')), 'Hitung Kas terdaftar'); ok(baca('KedaiRupa').includes('BENTUK.bentuk_airship = ') && baca('SceneEngine').includes("'bentuk_airship'"), 'rupa airship punya gambar');
  console.log('s7-cerita-klien lulus'); process.exit(0);
})().catch(e => { console.error('GAGAL:', String(e.stack || e).slice(0, 900)); process.exit(1); });
