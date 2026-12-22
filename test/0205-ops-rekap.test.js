// Panel Ops tab Rekap (Rekap Pelayaran 2026): bagian murni (CSV, nama berkas, ekspor), seluruh query berjalan sebagai role baca-saja mt_ops_ro
// terhadap data hasil pembekuan sungguhan, dan pemasangan berkas (Dockerfile menyalin rekap.js, halaman dan tab terdaftar).
// Tanpa acak, jam asli, atau urutan tes lain: data berangka tahun 2020 dan cutoff diatur lewat config (selalu sudah lewat).
'use strict';
const fs = require('fs'), path = require('path');
const R = require('../deploy/selfhost/ops/rekap');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const baca = (...p) => fs.readFileSync(path.join(__dirname, '..', ...p), 'utf8');

(async () => {
  /* ---------- 1. bagian murni ---------- */
  assert(R.sel(null) === '' && R.sel(undefined) === '', 'null kosong');
  assert(R.sel(-250000) === '-250000' && R.sel(0) === '0' && R.sel(true) === 'true', 'angka (termasuk negatif) tidak diubah');
  assert(R.sel('Budi, Si "Kuat"') === '"Budi, Si ""Kuat"""', 'koma dan tanda kutip dikutip');
  assert(R.sel('baris\nbaru') === '"baris\nbaru"', 'baris baru dikutip');
  for (const x of ['=SUM(A1)', '+1', '-1+1', '@cmd', '\tx']) assert(R.sel(x)[0] === "'" || R.sel(x)[1] === "'", 'rumus dinetralkan: ' + JSON.stringify(x));
  assert(R.sel('Kapten =Aman') === 'Kapten =Aman', 'tanda = di tengah teks tidak diubah');

  const c = R.csv([['a', 'Nama'], ['b', 'Nilai']], [{ a: '=HYPERLINK("x")', b: -5 }, { a: 'Ana', b: null }]);
  assert(c.charCodeAt(0) === 0xfeff, 'BOM UTF-8');
  const baris = c.slice(1).split('\r\n');
  assert(baris[0] === 'Nama,Nilai' && baris[1] === `"'=HYPERLINK(""x"")",-5` && baris[2] === 'Ana,' && baris[3] === '', 'isi CSV dan CRLF: ' + JSON.stringify(baris));
  assert(R.csv([['a', 'A']], []).slice(1) === 'A\r\n', 'CSV tanpa baris tetap punya judul kolom');

  assert(R.namaBerkas('kapten', 2026) === 'rekap-pelayaran-2026-semua-kapten.csv', 'nama kapten');
  assert(R.namaBerkas('hof', 2026) === 'rekap-pelayaran-2026-hall-of-fame.csv', 'nama hof');
  assert(R.namaBerkas('arsip', 2026) === 'rekap-pelayaran-2026-arsip-lengkap.json', 'nama arsip');
  assert(R.namaBerkas('arsip', 'ngawur') === 'rekap-pelayaran-2026-arsip-lengkap.json', 'tahun ngawur jatuh ke 2026');
  assert(R.namaBerkas('arsip', '2026"; x=') === 'rekap-pelayaran-2026-arsip-lengkap.json', 'tahun tidak bisa menyelipkan karakter ke nama berkas');
  for (const j of Object.keys(R.JENIS)) assert(!R.namaBerkas(j, 2026).includes('_'), 'tanpa garis bawah: ' + j);
  let galat = ''; try { R.namaBerkas('../../etc/passwd', 2026); } catch (e) { galat = e.message; }
  assert(/tidak dikenal/.test(galat), 'jenis asing ditolak');
  galat = ''; try { R.ekspor('x', {}); } catch (e) { galat = e.message; }
  assert(/tidak dikenal/.test(galat), 'ekspor jenis asing ditolak');

  const ek = R.ekspor('arsip', { tahun: 2020, dibuat: 'T', arsip: [{ player_id: 'p1', data: { a: 1 } }], arsipGlobal: [{ tahun: 2020, data: { hof: {} } }] });
  const js = JSON.parse(ek.body);
  assert(ek.nama === 'rekap-pelayaran-2020-arsip-lengkap.json' && ek.baris === 1 && js.jumlahKapten === 1 && js.global.tahun === 2020 && js.kapten[0].data.a === 1, 'ekspor arsip');
  const e0 = R.ekspor('kapten', { tahun: 2020, daftar: [] });
  assert(e0.baris === 0 && e0.body.split('\r\n')[0].includes('Kapten,Username'), 'ekspor kosong tetap berjudul');

  /* ---------- 2. pemasangan berkas ---------- */
  const server = baca('deploy', 'selfhost', 'ops', 'server.js'), dock = baca('deploy', 'selfhost', 'ops', 'Dockerfile');
  const salinan = [...dock.matchAll(/^COPY (.+?) \.\/\s*$/gm)].map(m => m[1]).join(' ');
  const butuh = [...server.matchAll(/require\('\.\/([a-z0-9_-]+)'\)/g)].map(m => m[1] + '.js');
  assert(butuh.includes('rekap.js'), 'server.js memuat rekap.js');
  for (const f of butuh) assert(salinan.split(/\s+/).includes(f), 'Dockerfile harus menyalin ' + f + ' (kalau tidak, panel gagal start)');
  assert(/ringkas\|kasino\|kedai\|sanksi\|rekap\)\\\.js/.test(server), 'rekap.js disajikan sebagai berkas statis');
  assert(/'\/api\/rekap'/.test(server) && /'\/api\/rekap\/ekspor'/.test(server), 'rute ada');
  assert(!/POST[^\n]*\/api\/rekap/.test(server), 'tab Rekap tidak punya rute tulis');
  const idx = baca('deploy', 'selfhost', 'ops', 'public', 'index.html'), app = baca('deploy', 'selfhost', 'ops', 'public', 'app.js');
  assert(idx.includes('data-panel="rekap"') && idx.includes('src="/rekap.js"') && idx.includes('data-tab="rekap"'), 'panel, skrip, dan tab di index.html');
  assert(/const TABS = \[[^\]]*'rekap'/.test(app) && /rekap: 'Rekap'/.test(app), 'tab terdaftar di app.js');
  assert(!/fetch\([^)]*method:\s*'POST'/.test(baca('deploy', 'selfhost', 'ops', 'public', 'rekap.js')), 'klien tab Rekap hanya membaca');

  /* ---------- 3. query sebagai mt_ops_ro terhadap data pembekuan sungguhan ---------- */
  const H = await require('./harness').create();
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  await cfg('RekapCutoff', '2020-12-31 00:00:00+07'); await cfg('RekapOpen', '1'); await cfg('RekapTahun', '2020'); await cfg('GmUsernames', 'gm_ro');
  const mk = async (u, nama) => { const x = await H.user(u); await x.call('api_createCharacter', [nama, 'merchant']); await H.sql('delete from game.player_log where player_id = $1', [x.id]); return x; };
  const A = await mk('ro_a', 'Kapten =Rumus'), B = await mk('ro_b', 'Kapten B'), C = await mk('ro_c', 'Kapten C kosong'), G = await mk('gm_ro', 'Kapten GM');
  const kA = (await H.sql(`select name from game.cities where city_id = 'sunda_empire'`))[0], kB = (await H.sql(`select name from game.cities where city_id = 'bjorneo'`))[0];
  const log = (id, ts, msg) => H.sql('insert into game.player_log(player_id, game_day, ts, message) values ($1, 1, $2, $3)', [id, ts + '+07', msg]);
  for (const [id, n] of [[A.id, 5], [B.id, 2]]) for (let i = 0; i < n; i++) await log(id, `2020-10-0${i + 1} 08:00`, `Set sail from ${kA.name} toward ${kB.name}.`);

  // Role baca-saja: izin tabel rekap hanya dari migrasi 0202 (dijalankan ulang di sini setelah role ada, seperti di server).
  await H.db.exec(`create role mt_ops_ro bypassrls; grant usage on schema game, extensions to mt_ops_ro;
    grant select on game.players, game.config to mt_ops_ro;`);
  await H.db.exec(baca('supabase', 'migrations', '0202-rekap-lengkap.sql'));

  await H.db.exec('set role mt_ops_ro');
  const q = async (k, p) => (await H.db.query(R.Q[k], p || [])).rows;
  let rg = (await q('ringkas'))[0];
  assert(rg.tahun === 2020 && rg.pemain === 4 && rg.beku === 0 && rg.sisa === 4 && rg.global_ada === false && rg.peserta === null, 'sebelum pembekuan: ' + JSON.stringify(rg));
  assert((await q('daftar')).length === 0 && (await q('hof')).length === 0 && (await q('arsip')).length === 0 && (await q('arsipGlobal')).length === 0, 'belum ada data');
  const cf = await q('config'); assert(cf.some(x => x.key === 'RekapOpen' && x.value === '1') && cf.every(x => x.key.startsWith('Rekap')), 'config hanya kunci Rekap');
  await H.db.exec('reset role');

  for (let i = 0; i < 4; i++) { const s = await G.call('api_gmRekap', ['bekukan', 5]); if (s.sisa === 0) break; }   // pembekuan sungguhan oleh GM

  await H.db.exec('set role mt_ops_ro');
  rg = (await q('ringkas'))[0];
  assert(rg.pemain === 4 && rg.beku === 4 && rg.sisa === 0 && rg.global_ada === true && rg.peserta >= 1 && rg.dilihat === 0 && rg.lengkap === 0, 'sesudah pembekuan: ' + JSON.stringify(rg));
  assert(/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(rg.beku_akhir) && /^2020-12-31 00:00:00$/.test(rg.cutoff), 'waktu WIB: ' + rg.beku_akhir + ' / ' + rg.cutoff);

  const dft = await q('daftar');
  assert(dft.length === 4, 'satu baris per kapten beku: ' + dft.length);
  const a = dft.find(x => x.username === 'ro_a'), b = dft.find(x => x.username === 'ro_b'), cc = dft.find(x => x.username === 'ro_c');
  assert(a.berlayar === 5 && b.berlayar === 2 && cc.berlayar === 0, 'jumlah berlayar: ' + [a.berlayar, b.berlayar, cc.berlayar]);
  assert(a.no_jarak === null || a.no_jarak >= 1, 'peringkat boleh kosong atau angka');
  assert(dft[0].username === 'ro_a', 'urut jam aktif terbanyak lebih dulu: ' + dft.map(x => x.username));
  assert(dft.every(x => x.dibekukan && x.dilihat === null && x.lengkap === null), 'dilihat/lengkap kosong sebelum pemain membuka');

  const hof = await q('hof'); assert(Array.isArray(hof) && hof.every(x => x.kategori && x.no >= 1 && x.nama), 'hof terbaca: ' + JSON.stringify(hof).slice(0, 200));
  const ar = await q('arsip'), ag = await q('arsipGlobal');
  assert(ar.length === 4 && ar.every(x => x.data && x.data.profil && x.player_id) && ag.length === 1 && ag[0].data.hof, 'arsip berisi data lengkap');

  // Ekspor dari hasil nyata
  const tahun = rg.tahun;
  const eK = R.ekspor('kapten', { tahun, daftar: dft }), eH = R.ekspor('hof', { tahun, hof }), eA = R.ekspor('arsip', { tahun, arsip: ar, arsipGlobal: ag, dibuat: 'T' });
  assert(eK.nama === 'rekap-pelayaran-2020-semua-kapten.csv' && eK.baris === 4, 'ekspor kapten nyata');
  assert(eK.body.includes('Kapten =Rumus,ro_a'), 'nama dengan = di tengah tampil apa adanya di CSV');
  assert(eH.baris === hof.length, 'ekspor hof nyata');
  const arsip = JSON.parse(eA.body); assert(arsip.jumlahKapten === 4 && arsip.kapten.every(x => x.data.profil), 'arsip JSON nyata dapat dibaca ulang');

  // Tanpa izin tulis: role baca-saja tidak bisa mengubah rekap
  await H.db.exec('begin read only');
  let tulis = ''; try { await H.db.exec(`update game.rekap_snapshot set versi = 99`); } catch (e) { tulis = e.message; }
  await H.db.exec('rollback');
  assert(/read-only|permission denied/i.test(tulis), 'role baca-saja tidak bisa menulis: ' + tulis);
  await H.db.exec('reset role');

  console.log('OK 0205 ops rekap');
  process.exit(0);
})().catch(e => { console.error(e.stack || e.message); process.exit(1); });
