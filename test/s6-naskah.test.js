// Naskah S6 di klien harus cocok dengan tabel langkah server: tiap langkah ada, jenis mini game sama, petunjuk tersisip, panjang kartu sesuai standar, sinematik terdaftar.
const fs = require('fs'), path = require('path'), vm = require('vm'), akar = path.join(__dirname, '..');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const baca = f => fs.readFileSync(path.join(akar, 'web/src', f + '.html'), 'utf8');
const sql = fs.readdirSync(path.join(akar, 'supabase/migrations')).sort().filter(f => /\.sql$/.test(f)).map(f => fs.readFileSync(path.join(akar, 'supabase/migrations', f), 'utf8')).filter(t => /function game\.s6_steps\(\)/.test(t)).pop();
const langkah = JSON.parse(sql.match(/function game\.s6_steps\(\)[\s\S]*?select '(\[[\s\S]*?\])'::jsonb/)[1]);

const kosong = () => '<svg></svg>', el = { addEventListener() {}, classList: { contains: () => true } };
const ctx = { console, setInterval() {}, setTimeout() {}, Date, Math, JSON, Object, localStorage: { getItem: () => null, setItem() {} }, document: Object.assign({ getElementById: () => null, querySelector: () => null }, el),
  MTFace: { npc: () => ({}), svg: kosong }, S5M: { alat: {} }, MTS6: { TUPAI: '' }, S5Rupa: {} };
ctx.window = ctx; vm.createContext(ctx);
const berkas = ['S6Cerita'].concat(fs.readdirSync(path.join(akar, 'web/src')).filter(f => /^S6Bab\d+\.html$/.test(f)).sort((a, b) => parseInt(a.slice(5)) - parseInt(b.slice(5))).map(f => f.replace('.html', '')));
for (const f of berkas) for (const m of baca(f).matchAll(/<script>([\s\S]*?)<\/script>/g)) vm.runInContext(m[1], ctx, { filename: f });
const indeks = baca('Index'); for (const f of berkas) ok(indeks.includes(`include('${f}')`), f + ' belum dimuat di Index');
const cine = fs.readdirSync(path.join(akar, 'web/src')).filter(f => /^CinemaS/.test(f)).map(f => fs.readFileSync(path.join(akar, 'web/src', f), 'utf8')).join('\n');
// satu nama adegan hanya boleh didaftarkan sekali: pendaftaran kedua diam-diam menimpa adegan bab lama
const kembar = [...cine.matchAll(/register\('([^']+)'/g)].map(m => m[1]).filter((k, i, a) => a.indexOf(k) !== i); ok(!kembar.length, 'nama sinematik kembar: ' + kembar);
const susun = require('./duneks-solver.js'); const S = ctx.S6Cerita, T = S.T, polos = h => h.replace(/<div class="s5m-hadiah">[\s\S]*?<\/div>/g, '').replace(/<[^>]+>/g, '').replace(/\{x[123]?\}/g, 'matahari').replace(/&\w+;/g, '.');

for (const n of [690, 691]) { const c = S.cegat(n); ok(c && c.teks && c.petunjuk && typeof c.main === 'function' && polos(c.teks).length <= 220, 'kartu patroli dan intai: ' + n); }
langkah.forEach((d, i) => {
  const n = d.n, t = T[n], w = 'langkah ' + n + ': '; ok(n === i + 1, w + 'nomor berurutan'); ok(t && t.judul && t.next, w + 'naskah atau petunjuk hilang');
  const sinema = [t.pra, t.naik, t.sayap, t.post, t.sesudah, t.kenang].filter(Boolean);
  if (d.laut && !d.tempur) { const c = S.cegat(600 + n); ok(c && c.teks && c.petunjuk && c.lolos, w + 'kartu pencegatan hilang'); sinema.push(c.lolos); ok(polos(c.teks).length <= 220, w + 'teks pencegatan terlalu panjang'); }
  else {
    ok(t.siapa && t.tempat && t.babak && t.a, w + 'babak hilang');
    const semua = [].concat(t.babak, t.a, t.z || [], t.kadet ? Object.values(t.kadet) : [], t.tabung ? t.tabung.babak.concat(t.tabung.bisik.map(h => ['dotty', [h]])) : [], (t.tanya || []).flatMap(q => q.babak), t.bohong ? t.tanya.map(q => ['kompas', [t.bohong + q.babak[0][1].slice(-1)[0]]]) : [], (t.pilihan || []).filter(p => p.putar).flatMap(p => p.putar.babak), (t.pilihan || []).filter(p => p.balas).flatMap(p => p.balas), t.aPilih ? Object.values(t.aPilih).map(h => [t.a[0][0], h.concat(t.a[0][1])]) : []);
    for (const b of semua) {
      ok(S.tokoh(b[0]), w + 'tokoh tidak dikenal: ' + b[0]); ok(b[1].length <= 4, w + 'lebih dari empat halaman');
      for (const h of b[1]) ok(polos(h).length <= 220, w + polos(h).length + ' karakter: ' + polos(h).slice(0, 60));
    }
    if (d.sisip3) ok(['{x1}', '{x2}', '{x3}'].every(x => JSON.stringify([t.babak, t.a]).split(x).length === 2), w + 'ketiga petunjuk harus muncul tepat sekali'); else ok(!d.sisip === !JSON.stringify([t.babak, t.a]).includes('{x}'), w + 'petunjuk tabung tidak cocok dengan server');
    if (d.mg) ok(t.g && (t.g.jenis === 'dengar' ? 'listen' : t.g.kind) === d.mg[0] && t.g.preset === d.mg[1], w + 'mini game server berbeda');
    if (d.mg && d.mg[0] === 'tupai') ok(/^\/\^\(bumbu\|pesan\)/.test(baca('S6Games').match(/o\.jenis === 'tupai' && (\S+)\.test/)[1]) && (d.mg[1] === 'deret' || /^(bumbu|pesan)/.test(d.mg[1])), w + 'layar Bisik Tupai harus tahu mode coret kata');
    if (d.g) { ok(t.g && t.g.jenis === 'lama' && t.g.kind === d.g, w + 'mini game berbeda'); const o = typeof t.g.opts === 'function' ? t.g.opts('ikan') : t.g.opts; ok(o && (d.g !== 'pantun' || (o.bank.length >= 6 && o.bank.some(q => q.k) && o.bank.every(q => q.s.length === 2 && q.i.length === 2 && q.bad.length === 2 && [q.s, q.i, q.bad].every(b => b.every((x, j) => x.replace(/[^a-z]+$/i, '').toLowerCase().endsWith(q.r[j])))))), w + 'rima sajak'); ok(o && (o.title || (o.cfg || o.introCard).title), w + 'opsi mini game');
      if (o.cfg) { ok(o.cfg.clues.length === 5 && o.sceneSvg.length > 500 && !/undefined|NaN/.test(o.sceneSvg), w + 'adegan olah jejak'); o.cfg.deduce.forEach(q => ok(q.opts.filter(p => p.ok).length === 1 && q.opts.every(p => p.why), w + 'satu jawaban benar')); }
      if (d.g === 'saksi') ok(o.ronde.length >= 4 && o.ronde.every(q => q.pilih.length === 3 && q.pilih.filter(p => p[1]).length === 1 && q.pilih.every(p => p[2])), w + 'satu bisikan yang cocok per ronde');
      if (d.g === 'susun') { const L = o.level, h = susun.solve(L); ok(L.items.reduce((a, i) => a + i.shape.length, 0) === L.w * L.h && h.count > 0 && susun.check(L, h.first).ok, w + 'susunan harus bisa penuh'); ok(o.air && o.air.kalah.length === 2, w + 'air naik'); }
      else if (o.level) { const r = Object.fromEntries(o.level.rows.map(x => [x.id, x])); ok(o.level.crates.filter(c => c.qty !== r[c.row].qty || c.cap !== r[c.row].cap || c.berat !== r[c.row].berat).length === 3, w + 'tiga catatan yang tidak cocok'); } }
    if (t.tanya) ok(d.pilih.length === 1 && d.pilih[0] === t.benar && t.sayap && t.bohong && t.tanya.length === 4 && t.tanya.filter(q => q.jika).length === 1 && t.tanya.every(q => q.pilihan.length === 3 && q.pilihan.filter(p => !p.bohong).length === 1), w + 'tiap pertanyaan punya tepat satu jawaban jujur');
    else if (d.pilih) ok(JSON.stringify(t.pilihan.filter(p => !p.putar && !p.balas).map(p => p.k)) === JSON.stringify(d.pilih), w + 'pilihan berbeda');
    ok(!d.tempur === !t.tempur, w + 'langkah tempur tidak cocok dengan server');
    ok((d.tabung || null) === (t.tabung ? t.tabung.kunci : null), w + 'tabung tidak cocok dengan server');
    if (t.tabung) ok(t.tabung.ukiran && t.tabung.b && (t.benar || !d.pilih) && t.tabung.bisik.length === 3 && t.tabung.bisik.every(h => h.includes('{x}')), w + 'ukiran dan bisikan tabung');
    if (d.laut) ok(t.tempur && t.post && t.lanjut && !t.b && !t.babak.length && !d.cegat, w + 'pertempuran di laut dibuka oleh server, bukan oleh kartu');
    else if (!d.mg && !d.g && !d.pilih) ok(!t.g && !t.pilihan && t.b, w + 'tombol aksi');
  }
  sinema.forEach(c => { ok(cine.includes(`register('${c.kind}'`), w + 'sinematik tidak terdaftar: ' + c.kind); ok(c.slides.length <= 4, w + 'subtitel terlalu banyak'); });
});

// Masa kehilangan (sebelum kapal keluar dari kabut di langkah 60): tidak ada kalimat yang menjanjikan atau menenangkan soal kapal, muatan, gold, atau jalan pulang ke Mare
const JANJI = /\butuh\b|tidak akan berkurang|tidak berkurang|(tak|tidak) ada yang hilang|dikembalikan|akan kembali|kembali (untuk|kepada)|kapalmu (aman|kembali)|disegel|tidak disentuh|dibekukan|tidak putus|pulang ke mare|kisah ini/i;
const teks = v => JSON.stringify(v, (k, x) => typeof x === 'function' ? (k === 'opts' ? x('ikan') : String(x)) : x);
for (let n = 27; n < 60; n++) { const m = polos(teks(T[n])).match(JANJI); ok(!m, 'langkah ' + n + ' membocorkan: ' + (m && m[0])); }
ok(!JANJI.test(T[60].judul), 'judul langkah 60 membocorkan'); for (const n of [690, 691]) ok(!JANJI.test(teks(S.cegat(n))), 'patroli membocorkan: ' + n);
const lembar = baca('S6Sampan').match(/function lembar\(\)[\s\S]*?classList\.add\('open'\)/); ok(lembar && !JANJI.test(lembar[0]) && !/ConditionPct/.test(lembar[0]), 'lembar kapal sitaan membocorkan');

console.log('OK s6-naskah (' + langkah.length + ' langkah)');
process.exit(0);
