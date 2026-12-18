// Murka Jhonpeace dandy · GM menggeser jadwal event dari Panel GM (0192): api_gmJd ['jadwal'] dan ['jadwal_set', kunci, nilai].
// Yang dijaga: hanya GM; hanya enam kunci; format dan tanggal valid; jadwal yang sudah lewat tidak boleh diubah; waktu baru harus di depan;
// urutan S1 <= Bab 1 <= Bab 2 <= Malam Umpan, hari Bobby >= hari Umpan, akhir event >= Bobby; nilai tersimpan dengan format WIB baku;
// penjadwal klien (jd_tunggu, 0188) ikut bergeser; gagal tidak mengubah config; migrasi diulang tidak menimpa jadwal GM.
// Jam diatur lewat DtClockOffset; tanpa acak, tanpa jam nyata.
const fs = require('fs'), path = require('path');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const WIB = (s) => Date.parse(s + '+07:00');
  const at = (s) => H.sql(`update game.config set value = $1 where key = 'DtClockOffset'`, [String(WIB(s) - Date.now())]);
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const nilai = async (k) => (await H.sql(`select value from game.config where key = $1`, [k]))[0].value;
  const tunggu = async () => { const r = (await H.sql('select game.jd_tunggu() t'))[0].t; return r == null ? null : Number(r); };
  const u = await H.user('kapten1'); await u.call('api_createCharacter', ['Kapten Satu', 'navigator']);
  const gm = await H.user('abuy'); await gm.call('api_createCharacter', ['Abuy GM', 'merchant']);
  await cfg('JdOn', '1');
  const sebelum = async () => JSON.stringify(await Promise.all(['JdMulai', 'JdBab1Jam', 'JdBab2Buka', 'JdUmpan', 'JdBobby', 'JdAkhir'].map(nilai)));
  const ditolak = async (a, re, ket) => {
    const s0 = await sebelum();
    await H.expectError(() => gm.call('api_gmJd', a), re);
    assert((await sebelum()) === s0, ket + ': config tidak berubah');
  };

  await at('2026-12-18T10:00:00');

  // ---- hanya GM ----
  await H.expectError(() => u.call('api_gmJd', ['jadwal']), /khusus GM/);
  await H.expectError(() => u.call('api_gmJd', ['jadwal_set', 'JdMulai', '2026-12-18 14:00']), /khusus GM/);
  assert((await nilai('JdMulai')) === '2026-12-20T10:00:00+07:00', 'bukan GM: config tidak berubah');

  // ---- daftar jadwal ----
  let st = await gm.call('api_gmJd', ['jadwal']);
  const per = Object.fromEntries(st.jadwal.map((b) => [b.kunci, b]));
  assert(st.jadwal.length === 8 && st.on === true && st.hadiahOn === false, 'daftar memuat delapan jadwal; status dasar tetap ada');
  assert(Number(per.JdMulai.ms) === WIB('2026-12-20T10:00:00') && per.JdMulai.jenis === 'w' && per.JdMulai.ubah === true && per.JdMulai.lewat === false, 'JdMulai: jam, dapat diubah');
  assert(Number(per.JdBobby.ms) === WIB('2026-12-27T00:00:00') && per.JdBobby.jenis === 'd', 'JdBobby: tanggal');
  assert(per.JdGosipA.lewat === true && per.JdGosipA.ubah === false && per.JdGosipB.lewat === true && per.JdGosipB.ubah === false, 'gosip A dan B sudah lewat, tidak dapat diubah');
  st = await gm.call('api_gmJd', ['status']); assert(Array.isArray(st.jadwal), 'status juga memuat jadwal');
  await H.expectError(() => gm.call('api_gmJd', ['ledakkan']), /Aksi tidak dikenal/);
  st = await gm.call('api_gmJd', ['tony', 'normal']); assert(st.tonyMode === 'normal' && Array.isArray(st.jadwal), 'aksi lama tetap bekerja');
  await gm.call('api_gmJd', ['tony', 'jadwal']);

  // ---- format dan kunci ----
  await ditolak(['jadwal_set', 'JdOn', '1'], /tidak bisa diubah dari sini/, 'kunci lain');
  await ditolak(['jadwal_set', 'JdGosipB', '2026-12-17'], /tidak bisa diubah dari sini/, 'gosip B');
  await ditolak(['jadwal_set', 'JdMulai', 'besok sore'], /Format jam/, 'format jam');
  await ditolak(['jadwal_set', 'JdMulai', '2026-12-18'], /Format jam/, 'jam tanpa waktu');
  await ditolak(['jadwal_set', 'JdBobby', '2026-12-27 10:00'], /Format tanggal/, 'tanggal dengan jam');
  await ditolak(['jadwal_set', 'JdMulai', '2026-12-18 25:00'], /tidak valid/, 'jam 25');
  await ditolak(['jadwal_set', 'JdBobby', '2026-02-31'], /tidak valid/, '31 Februari');
  await ditolak(['jadwal_set', 'JdMulai'], /Format jam/, 'nilai kosong');

  // ---- waktu baru harus di depan ----
  await ditolak(['jadwal_set', 'JdMulai', '2026-12-18 09:00'], /di depan/, 'jam yang sudah lewat');
  await ditolak(['jadwal_set', 'JdMulai', '2026-12-18 10:00'], /di depan/, 'jam sekarang');

  // ---- urutan dijaga ----
  await ditolak(['jadwal_set', 'JdBab1Jam', '2026-12-18 16:00'], /sebelum S1/, 'Bab 1 mendahului S1 (S1 masih 20 Des)');
  await ditolak(['jadwal_set', 'JdMulai', '2026-12-26 10:00'], /Tombol Bab 1 tidak boleh sebelum S1/, 'S1 melewati Bab 1');
  await ditolak(['jadwal_set', 'JdBab2Buka', '2026-12-19 00:00'], /Bab 2 tidak boleh dibuka sebelum tombol Bab 1/, 'Bab 2 mendahului Bab 1');
  await ditolak(['jadwal_set', 'JdUmpan', '2026-12-24 20:00'], /Malam Umpan tidak boleh sebelum Bab 2/, 'Umpan mendahului Bab 2');
  await ditolak(['jadwal_set', 'JdBobby', '2026-12-25'], /sebelum hari Malam Umpan/, 'Bobby mendahului hari Umpan');
  await ditolak(['jadwal_set', 'JdAkhir', '2026-12-26'], /sebelum hari Bobby/, 'akhir event sebelum hari Bobby');

  // ---- memajukan semuanya: S1 dulu, lalu tombol Bab 1 ----
  st = await gm.call('api_gmJd', ['jadwal_set', 'JdMulai', '2026-12-18T14:00']);
  assert((await nilai('JdMulai')) === '2026-12-18T14:00:00+07:00', 'JdMulai tersimpan dalam format WIB baku: ' + (await nilai('JdMulai')));
  assert(Number(st.mulai) === WIB('2026-12-18T14:00:00'), 'status.mulai ikut bergeser');
  assert(Number(st.jadwal.find((b) => b.kunci === 'JdMulai').ms) === WIB('2026-12-18T14:00:00'), 'daftar jadwal ikut bergeser');
  assert((await tunggu()) === WIB('2026-12-18T14:00:00'), 'jd_tunggu: pemicu berikutnya = S1 baru');
  st = await gm.call('api_gmJd', ['jadwal_set', 'JdBab1Jam', '2026-12-18 16:00:30']);
  assert((await nilai('JdBab1Jam')) === '2026-12-18T16:00:00+07:00', 'detik dibuang, zona WIB ditambahkan');
  await ditolak(['jadwal_set', 'JdBab1Jam', '2026-12-18 13:00'], /sebelum S1/, 'Bab 1 mendahului S1 baru');

  // ---- fase mengikuti jadwal baru (jd_fase memakai JdMulai) ----
  await at('2026-12-18T13:59:00'); assert((await H.sql('select game.jd_fase() f'))[0].f === 'gosipB', 'sebelum S1 baru: gosipB');
  await at('2026-12-18T14:00:05'); assert((await H.sql('select game.jd_fase() f'))[0].f === 'cegat1', 'sesudah S1 baru: cegat1');
  const v = (await H.sql('select game.jd_view(null) v'))[0].v;
  assert(v && v.fase === 'cegat1' && Number(v.tunggu) === WIB('2026-12-18T16:00:00'), 'jd_view: tunggu = tombol Bab 1 baru');

  // ---- jadwal yang sudah lewat tidak boleh diubah (dunia tidak mundur ke fase sebelumnya) ----
  await ditolak(['jadwal_set', 'JdMulai', '2026-12-19 10:00'], /sudah lewat/, 'S1 yang sudah tayang');
  st = await gm.call('api_gmJd', ['jadwal']);
  const p2 = Object.fromEntries(st.jadwal.map((b) => [b.kunci, b]));
  assert(p2.JdMulai.lewat === true && p2.JdMulai.ubah === false && p2.JdBab1Jam.ubah === true && p2.JdBab1Jam.lewat === false, 'S1 lewat dan terkunci; Bab 1 masih bisa diubah');
  await at('2026-12-18T16:00:05');
  await ditolak(['jadwal_set', 'JdBab1Jam', '2026-12-19 10:00'], /sudah lewat/, 'tombol Bab 1 yang sudah muncul');

  // ---- Bobby dan akhir event (pertanyaan pemilik): boleh digeser selama belum lewat dan urutan terjaga ----
  await gm.call('api_gmJd', ['jadwal_set', 'JdBobby', '2026-12-26']);
  assert((await nilai('JdBobby')) === '2026-12-26', 'Bobby 26 Des (hari Malam Umpan) boleh');
  await gm.call('api_gmJd', ['jadwal_set', 'JdAkhir', '2027-01-17']);
  assert((await nilai('JdAkhir')) === '2027-01-17', 'akhir event diperpanjang');
  assert(Number((await gm.call('api_gmJd', ['jadwal'])).jadwal.find((b) => b.kunci === 'JdAkhir').ms) === WIB('2027-01-17T00:00:00'), 'daftar memuat akhir baru');
  await ditolak(['jadwal_set', 'JdAkhir', '2026-12-25'], /sebelum hari Bobby/, 'akhir event sebelum Umpan (juga sebelum Bobby)');
  await gm.call('api_gmJd', ['jadwal_set', 'JdUmpan', '2026-12-26 21:00']);
  assert((await nilai('JdUmpan')) === '2026-12-26T21:00:00+07:00', 'Malam Umpan digeser');

  // ---- JdAkhir berlaku sampai akhir harinya: di hari itu masih boleh diubah, sesudah tengah malam terkunci ----
  await cfg('JdAkhir', '2027-01-10'); await at('2027-01-10T12:00:00');
  const ak = (await gm.call('api_gmJd', ['jadwal'])).jadwal.find((b) => b.kunci === 'JdAkhir');
  assert(ak.lewat === false && ak.ubah === true, 'hari JdAkhir: belum lewat dan masih bisa diubah');
  await gm.call('api_gmJd', ['jadwal_set', 'JdAkhir', '2027-01-12']);
  assert((await nilai('JdAkhir')) === '2027-01-12', 'JdAkhir diperpanjang pada harinya sendiri');
  await cfg('JdAkhir', '2027-01-10'); await at('2027-01-11T00:30:00');
  const ak2 = (await gm.call('api_gmJd', ['jadwal'])).jadwal.find((b) => b.kunci === 'JdAkhir');
  assert(ak2.lewat === true && ak2.ubah === false, 'sehari sesudah JdAkhir: lewat dan terkunci');
  await ditolak(['jadwal_set', 'JdAkhir', '2027-01-20'], /sudah lewat/, 'JdAkhir yang sudah lewat');

  // ---- migrasi diulang tidak menimpa jadwal GM ----
  const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0192-jd-jadwal-gm.sql'), 'utf8');
  const s1 = await sebelum();
  await H.db.exec(sql); await H.db.exec(sql);
  assert((await sebelum()) === s1, 'migrasi diulang: jadwal tidak tertimpa');
  console.log('OK');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
