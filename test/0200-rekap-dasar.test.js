// Rekap Pelayaran 2026 · server dasar (0200): rekap_hitung, rekap_status, api_rekap.
// Dijaga: parser log (pelayaran, pendaratan, dagang, perbaikan) membaca format asli dan melewati baris asing;
// batas cutoff (baris tepat di cutoff tidak masuk); uji emas terhadap aksi sungguhan (api_buy, api_sell, api_repairShip, api_setSail);
// kota rahasia dan pulau Asgard tidak disebut namanya; gerbang RekapOpen dan mode penguji; snapshot beku; isolasi pemain;
// syarat undangan otomatis; pemain tanpa log; migrasi idempoten dan tidak menimpa config.
// Tanpa acak, jam asli, atau urutan tes lain: semua ts eksplisit dan cutoff diatur lewat config.
const fs = require('fs'), path = require('path');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const q1 = async (sql, p) => (await H.sql(sql, p))[0];
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const WIB = (s) => s + '+07';
  const log = (id, ts, msg) => H.sql('insert into game.player_log(player_id, game_day, ts, message) values ($1, 1, $2, $3)', [id, ts, msg]);
  const hitung = async (id, cut) => (await q1('select game.rekap_hitung($1, $2::timestamptz) r', [id, cut])).r;
  const CUT = WIB('2026-12-31 00:00:00');

  const A = await H.user('abuy'); await A.call('api_createCharacter', ['Kapten Abuy', 'merchant']);
  const B = await H.user('budi'); await B.call('api_createCharacter', ['Kapten Budi', 'merchant']);
  const K = await H.user('kosong'); await K.call('api_createCharacter', ['Kapten Kosong', 'merchant']);
  for (const u of [A, B, K]) await H.sql('delete from game.player_log where player_id = $1', [u.id]);

  // ---- nama kota nyata dari seed ----
  const kota = async (w) => (await q1(`select name, city_id from game.cities where ${w} order by city_id limit 1`));
  const kA = await q1(`select name, city_id from game.cities where city_id = 'sunda_empire'`);
  const kB = await q1(`select name, city_id from game.cities where city_id = 'bjorneo'`);
  const rahasia = await kota(`hidden`);
  const asgard = await kota(`city_id like 's5\\_%' and not hidden`) || await kota(`city_id like 's5\\_%'`);
  assert(kA && kB, 'seed kota sunda_empire dan bjorneo ada');
  const jarakAB = Number((await q1('select game.voy_map_distance($1, $2) d', [kA.city_id, kB.city_id])).d);

  // ---- parser dan cutoff (data sintetis, ts eksplisit) ----
  const t = (s) => WIB(s);
  await log(A.id, t('2026-10-01 08:00:00'), `Set sail from ${kA.name} toward ${kB.name}.`);
  await log(A.id, t('2026-10-01 20:00:00'), `Made landfall at ${kB.name}. Angin baik menyambutmu.`);
  await log(A.id, t('2026-10-02 08:00:00'), `Set sail from ${kB.name} toward ${kA.name}.`);
  await log(A.id, t('2026-10-02 20:00:00'), `Made landfall at ${kA.name}. Para kuli mengangkut peti.`);
  await log(A.id, t('2026-10-02 21:00:00'), `Made landfall at ${kA.name}. Hari sepi.`);
  await log(A.id, t('2026-10-03 08:00:00'), 'Set sail from Negeri Antah Berantah toward Pulau Fiktif.');   // kota tak dikenal: dihitung berlayar, tanpa jarak
  if (rahasia) await log(A.id, t('2026-10-04 08:00:00'), `Made landfall at ${rahasia.name}. Sunyi.`);
  if (asgard) await log(A.id, t('2026-10-04 09:00:00'), `Made landfall at ${asgard.name}. Gerbang batu.`);
  await log(A.id, t('2026-10-05 08:00:00'), `Bought 10 units of Sugar for 500 gold.`);
  await log(A.id, t('2026-10-05 09:00:00'), `Bought 1 unit of Sugar for 60 gold.`);
  await log(A.id, t('2026-10-05 10:00:00'), `Sold 6 units of Sugar for 420 gold.`);
  await log(A.id, t('2026-10-05 11:00:00'), `Sold 1 unit of Spice Mix for 90 gold.`);
  await log(A.id, t('2026-10-05 12:00:00'), `Bought "Peta Harta Karun" for 777 gold.`);                    // peta: dikecualikan
  await log(A.id, t('2026-10-05 13:00:00'), `Sold 2x "Pedang Tua" for 300 gold.`);                          // barang bukan komoditas: dikecualikan
  await log(A.id, t('2026-10-06 08:00:00'), `Repaired the ship at ${kA.name} for 450 gold (Condition restored to 130).`);
  await log(A.id, t('2026-10-07 08:00:00'), `Repaired the ship at ${kB.name} for 100 gold (Condition restored to 95.5).`);
  await log(A.id, t('2026-10-07 09:00:00'), `Repaired the ship at ${kA.name} for 50 gold (Condition restored to 100).`);
  await log(A.id, t('2026-10-08 08:00:00'), 'Kapal ini tidak dikenali parser mana pun, Kapten.');           // baris asing: dilewati
  await log(A.id, t('2026-12-30 23:59:59'), `Sold 5 units of Sugar for 250 gold.`);                          // satu detik sebelum cutoff: masuk
  await log(A.id, CUT, `Sold 100 units of Sugar for 99999 gold.`);                                           // tepat di cutoff: tidak masuk
  await log(A.id, t('2026-12-31 08:00:00'), `Set sail from ${kA.name} toward ${kB.name}.`);                 // sesudah cutoff: tidak masuk

  const a = await hitung(A.id, CUT);
  assert(a.versi >= 1 && a.profil.nama === 'Kapten Abuy', 'profil: ' + JSON.stringify(a.profil));
  assert(a.pelayaran.berlayar === 3, 'berlayar 3 (dua dikenal, satu kota fiktif): ' + a.pelayaran.berlayar);
  assert(Math.abs(Number(a.pelayaran.jarak) - Math.round(2 * jarakAB * 10) / 10) < 0.11, 'jarak dua pelayaran: ' + a.pelayaran.jarak + ' vs ' + 2 * jarakAB);
  assert(a.pelayaran.terjauh && Math.abs(Number(a.pelayaran.terjauh.jarak) - jarakAB) < 0.06, 'pelayaran terjauh: ' + JSON.stringify(a.pelayaran.terjauh));
  const dikunjungi = 3 + (rahasia ? 1 : 0) + (asgard ? 1 : 0);
  assert(a.pelayaran.mendarat === dikunjungi, 'mendarat ' + dikunjungi + ': ' + a.pelayaran.mendarat);
  assert(a.pelayaran.kotaUnik === 2 + (rahasia ? 1 : 0) + (asgard ? 1 : 0), 'kota unik: ' + a.pelayaran.kotaUnik);
  const nama = a.pelayaran.kotaTeratas.map((x) => x.kota);
  assert(nama[0] === kA.name && a.pelayaran.kotaTeratas[0].n === 2, 'kota teratas: ' + JSON.stringify(a.pelayaran.kotaTeratas));
  if (rahasia) assert(!nama.includes(rahasia.name), 'kota rahasia tidak disebut: ' + JSON.stringify(nama));
  if (asgard) assert(!nama.includes(asgard.name), 'pulau Asgard tidak disebut: ' + JSON.stringify(nama));
  assert(a.pelayaran.hariTersibuk && a.pelayaran.hariTersibuk.n === 1, 'hari tersibuk (seri: tanggal paling awal): ' + JSON.stringify(a.pelayaran.hariTersibuk));
  assert(a.pelayaran.hariTersibuk.tanggal === '2026-10-01', 'tanggal seri paling awal: ' + a.pelayaran.hariTersibuk.tanggal);

  assert(a.dagang.beli.n === 2 && a.dagang.beli.unit === 11 && a.dagang.beli.emas === 560, 'beli: ' + JSON.stringify(a.dagang.beli));
  assert(a.dagang.jual.n === 3 && a.dagang.jual.unit === 12 && a.dagang.jual.emas === 760, 'jual: ' + JSON.stringify(a.dagang.jual));
  assert(a.dagang.selisihKas === 200, 'selisih kas: ' + a.dagang.selisihKas);
  assert(a.dagang.barangTeratas[0].barang === 'Sugar' && a.dagang.barangTeratas[0].unit === 11 && a.dagang.barangTeratas[0].emas === 670, 'barang teratas: ' + JSON.stringify(a.dagang.barangTeratas));
  assert(a.perbaikan.n === 3 && a.perbaikan.emas === 600, 'perbaikan: ' + JSON.stringify(a.perbaikan));
  assert(a.perbaikan.kotaTeratas[0].kota === kA.name && a.perbaikan.kotaTeratas[0].emas === 500 && a.perbaikan.kotaTeratas[0].n === 2, 'kota perbaikan teratas: ' + JSON.stringify(a.perbaikan.kotaTeratas));

  // deterministik: hitung ulang = hasil sama persis
  assert(JSON.stringify(await hitung(A.id, CUT)) === JSON.stringify(a), 'hasil sama dihitung dua kali');
  // cutoff diundur ke sesudah semua baris: baris tepat-di-cutoff dan sesudahnya ikut masuk
  const b2 = await hitung(A.id, WIB('2027-01-01 00:00:00'));
  assert(b2.pelayaran.berlayar === 4 && b2.dagang.jual.emas === 760 + 99999, 'cutoff diundur: ' + JSON.stringify([b2.pelayaran.berlayar, b2.dagang.jual.emas]));

  // ---- pemain tanpa log dan pemain yang tidak ada ----
  const k = await hitung(K.id, CUT);
  assert(k.pelayaran.berlayar === 0 && k.pelayaran.jarak === 0 && k.pelayaran.terjauh === null && k.pelayaran.kotaTeratas.length === 0, 'kosong: pelayaran ' + JSON.stringify(k.pelayaran));
  assert(k.dagang.selisihKas === 0 && k.dagang.beli.n === 0 && k.dagang.barangTeratas.length === 0, 'kosong: dagang ' + JSON.stringify(k.dagang));
  assert(k.perbaikan.n === 0 && k.perbaikan.emas === 0 && k.perbaikan.kotaTeratas.length === 0, 'kosong: perbaikan ' + JSON.stringify(k.perbaikan));
  const tak = (await q1(`select game.rekap_hitung('00000000-0000-0000-0000-000000000001'::uuid, $1::timestamptz) r`, [CUT])).r;
  assert(tak.kosong === true, 'pemain tak ada: kosong');

  // ---- uji emas: aksi sungguhan di harness ----
  const gold = async () => Number((await q1('select gold from game.players where player_id = $1', [B.id])).gold);
  await H.sql('update game.players set gold = 100000 where player_id = $1', [B.id]);
  await H.sql('delete from game.player_log where player_id = $1', [B.id]);
  const g0 = await gold();
  await B.call('api_buy', ['sunda_empire', 'sugar', 4]);
  const g1 = await gold();
  await B.call('api_sell', ['sunda_empire', 'sugar', 3]);
  const g2 = await gold();
  await H.sql('update game.ships set condition = 50 where player_id = $1', [B.id]);
  const rep = await B.call('api_repairShip', ['sunda_empire']);
  assert(rep.goldSpent > 0, 'perbaikan nyata terjadi');
  const g3 = await gold();
  const ss = await B.call('api_setSail', ['bjorneo']);
  const FUT = WIB('2099-01-01 00:00:00');
  const b = await hitung(B.id, FUT);
  assert(b.dagang.beli.emas === g0 - g1 && b.dagang.beli.unit === 4 && b.dagang.beli.n === 1, 'emas beli = selisih gold nyata: ' + JSON.stringify(b.dagang.beli) + ' vs ' + (g0 - g1));
  assert(b.dagang.jual.emas === g2 - g1 && b.dagang.jual.unit === 3 && b.dagang.jual.n === 1, 'emas jual = selisih gold nyata: ' + JSON.stringify(b.dagang.jual) + ' vs ' + (g2 - g1));
  assert(b.dagang.selisihKas === (g2 - g1) - (g0 - g1), 'selisih kas');
  assert(b.perbaikan.emas === rep.goldSpent && b.perbaikan.n === 1 && g2 - g3 === rep.goldSpent, 'perbaikan = goldSpent: ' + JSON.stringify(b.perbaikan));
  assert(b.pelayaran.berlayar === 1 && Math.abs(Number(b.pelayaran.jarak) - Math.round(jarakAB * 10) / 10) < 0.06, 'jarak pelayaran nyata: ' + b.pelayaran.jarak + ' vs ' + jarakAB);
  assert(ss.destinationCityId === 'bjorneo', 'setSail jalan');

  // ---- gerbang, penguji, pratinjau ----
  await cfg('FiturPenguji', 'abuy');
  await cfg('RekapOpen', '0');
  await cfg('RekapCutoff', WIB('2099-01-01 00:00:00'));
  let st = await B.call('api_rekap', ['status']);
  assert(st.buka === false && st.auto === false && st.pratinjau === false, 'pemain biasa, gerbang tertutup: ' + JSON.stringify(st));
  let galat = ''; try { await B.call('api_rekap', ['muat']); } catch (e) { galat = String(e.message || e); }
  assert(/Belum ada kabar/.test(galat), 'muat ditolak untuk pemain biasa: ' + galat);
  st = await A.call('api_rekap', ['status']);
  assert(st.buka === true && st.beku === false && st.pratinjau === true, 'penguji, sebelum cutoff = pratinjau: ' + JSON.stringify(st));
  let m = await A.call('api_rekap', ['muat']);
  assert(m.pratinjau === true && m.data.profil.nama === 'Kapten Abuy', 'pratinjau memuat data sementara');
  assert(Number((await q1('select count(*) n from game.rekap_snapshot')).n) === 0, 'pratinjau tidak disimpan');
  await cfg('JdGmAuto', '0');   // tes ini menguji snapshot per permintaan; pembekuan otomatis di 0243-gm-otomatis.test.js
  await cfg('RekapOpen', '1');
  galat = ''; try { await B.call('api_rekap', ['muat']); } catch (e) { galat = String(e.message || e); }
  assert(/belum siap/.test(galat), 'dibuka untuk semua sebelum cutoff: ditolak (data belum beku): ' + galat);

  // ---- snapshot beku ----
  await cfg('RekapCutoff', WIB('2000-01-01 00:00:00'));
  m = await A.call('api_rekap', ['muat']);
  assert(m.pratinjau === false && m.dilihat === false, 'sesudah cutoff: snapshot, belum dilihat');
  const n0 = Number((await q1('select count(*) n from game.rekap_snapshot')).n);
  assert(n0 === 1, 'snapshot tersimpan: ' + n0);
  await log(A.id, WIB('1999-12-31 10:00:00'), `Set sail from ${kA.name} toward ${kB.name}.`);                 // baris lama terlambat: snapshot tidak berubah
  const m2 = await A.call('api_rekap', ['muat']);
  assert(JSON.stringify(m2.data) === JSON.stringify(m.data), 'snapshot beku: tidak berubah walau log baru masuk');
  // isolasi: argumen tambahan tidak bisa membaca pemain lain
  const mb = await B.call('api_rekap', ['muat', A.id]);
  assert(mb.data.profil.nama === 'Kapten Budi', 'muat selalu milik sendiri: ' + mb.data.profil.nama);

  // ---- syarat undangan otomatis ----
  st = await A.call('api_rekap', ['status']);
  assert(st.beku === true && st.auto === false, 'JD belum selesai: tidak otomatis: ' + JSON.stringify(st));
  await H.sql('update game.jd_global set selesai_at = $1 where id = 1', [WIB('2026-12-31 10:00:00')]);
  st = await A.call('api_rekap', ['status']);
  assert(st.auto === true, 'JD selesai + beku + belum dilihat: otomatis');
  await H.sql('update game.jd_global set selesai_at = null where id = 1');
  await cfg('RekapTungguJd', '0');
  st = await A.call('api_rekap', ['status']);
  assert(st.auto === true, 'RekapTungguJd = 0: otomatis tanpa JD');
  await cfg('RekapTungguJd', '1');
  await H.sql('update game.jd_global set selesai_at = $1 where id = 1', [WIB('2026-12-31 10:00:00')]);
  await A.call('api_rekap', ['dilihat']);
  st = await A.call('api_rekap', ['status']);
  assert(st.auto === false && st.dilihat === true && st.lengkap === false, 'sesudah dilihat: tidak otomatis lagi');
  await A.call('api_rekap', ['lengkap']);
  st = await A.call('api_rekap', ['status']);
  assert(st.lengkap === true, 'lengkap tercatat');
  // putar ulang tetap mengembalikan data yang sama
  const m3 = await A.call('api_rekap', ['muat']);
  assert(m3.dilihat === true && JSON.stringify(m3.data) === JSON.stringify(m.data), 'putar ulang: data sama');
  // JD kembali off sesudah JdAkhir: tidak memengaruhi replay
  await cfg('JdOn', '0');
  assert((await A.call('api_rekap', ['muat'])).data.profil.nama === 'Kapten Abuy', 'replay tidak bergantung pada fase JD');
  await H.expectError(() => A.call('api_rekap', ['ngawur']), /Aksi tidak dikenal/);

  // ---- migrasi: idempoten, tidak menimpa config atau data ----
  const nSebelum = Number((await q1('select count(*) n from game.rekap_snapshot')).n);
  assert(nSebelum === 2, 'dua snapshot (A dan B): ' + nSebelum);
  const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0200-rekap-dasar.sql'), 'utf8');
  await cfg('RekapOpen', '1'); await cfg('RekapTanggalTutup', '1 Februari 2027');
  await H.db.exec(sql); await H.db.exec(sql);
  assert((await q1(`select value from game.config where key = 'RekapOpen'`)).value === '1', 'RekapOpen tidak ditimpa');
  assert((await q1(`select value from game.config where key = 'RekapTanggalTutup'`)).value === '1 Februari 2027', 'tanggal tutup tidak ditimpa');
  assert(Number((await q1('select count(*) n from game.rekap_snapshot')).n) === nSebelum, 'snapshot utuh sesudah migrasi diulang');
  console.log('REKAP DASAR TESTS PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
