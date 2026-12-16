// Murka Jhonpeace dandy · Fase D · Bab 2 (0165): 2.1, 2.2, Malam Umpan, serbu lumbung, Papan Penyerbu.
// Tidak bergantung pada acak, jam asli, atau urutan tes lain:
//   - jam JD lewat DtClockOffset; angka damage diperiksa terhadap RUMUS dengan waktu yang dicatat server (kena_ms),
//     bukan terhadap jam dinding tes;
//   - tiap keadaan disiapkan sendiri lewat SQL (step, kota, HP lumbung).
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const WIB = (s) => Date.parse(s + '+07:00');
  const at = (s) => H.sql(`update game.config set value = $1 where key = 'DtClockOffset'`, [String(WIB(s) - Date.now())]);
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const q1 = async (sql, p) => (await H.sql(sql, p))[0];
  const kapten = async (nm) => {
    const u = await H.user(nm); await u.call('api_createCharacter', ['Kapten ' + nm, 'merchant']);
    await H.sql('update game.players set gold = 10000 where player_id = $1', [u.id]);
    return u;
  };
  const sandar = (u, kota) => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, pending_encounter = null where player_id = $1`, [u.id, kota]);
  const setStep = (u, n) => H.sql(`insert into game.player_quests(player_id, quest_id, step, data, started_at, updated_at) values ($1, 'jd', $2, '{}'::jsonb, now(), now())
                                   on conflict (player_id, quest_id) do update set step = excluded.step`, [u.id, n]);
  const step = async (u) => Number((await q1('select game.jd_step($1) s', [u.id])).s);
  const view = async (u) => (await q1('select game.jd_view($1) j', [u.id])).j;
  const chat = async (tx) => Number((await q1(`select count(*)::int n from game.mp_chat where msg ->> 'tx' = $1`, [tx])).n);
  const lum = async () => { const r = await H.sql('select id, hp::float8 hp, hp_maks::float8 maks from game.jd_lumbung order by id'); return Object.fromEntries(r.map(x => [x.id, x])); };
  const serbuRow = (id) => q1('select *, dmg::float8 d, raw::float8 r from game.jd_serbu where id = $1', [id]);
  const KAPAN = /hadiah|gold|keping|juta|panji|lentera|imbalan|upah/i;
  const dekat = (a, b, e = 0.011) => Math.abs(a - b) <= e;

  const gm = await H.user('abuy'); await gm.call('api_createCharacter', ['Abuy GM', 'merchant']);
  await cfg('JdOn', '1');

  // =========================================================================
  // 1. Config bawaan
  // =========================================================================
  const c = async (k) => (await q1('select value from game.config where key = $1', [k])).value;
  for (const [k, v] of [['JdUmpan', '2026-12-26T20:00:00+07:00'], ['JdLumbungHp', '30000'], ['JdDmgKali', '0.22'], ['JdSerbuDetik', '120'],
                        ['JdSerbuJeda', '600'], ['JdSerbuMaksHari', '6'], ['JdKerusakanSerbu', '25'], ['JdSerbuKondisiMin', '30'], ['JdPenyerbuOn', '1']]) {
    assert(await c(k) === v, k + ' bawaan');
  }
  assert((await H.sql('select 1 from game.jd_lumbung')).length === 0, 'lumbung belum ada sebelum Malam Umpan');

  // =========================================================================
  // 2. Peserta dan keadaan awal
  // =========================================================================
  const P0 = await kapten('bukanpeserta');            // step 0
  const P2 = await kapten('papantuntas');             // step 2 (1.3 belum dibaca)
  const A = await kapten('alur');                     // step 3 -> 2.1 -> 2.2 -> pengawal
  const B = await kapten('lewatlunas');               // step 4: 2.1 saja
  const C = await kapten('baru3');                    // step 3 sampai akhir
  const D = await kapten('serbuan');                  // step 3, dipakai menguji serbuan
  await setStep(P2, 2); await setStep(A, 3); await setStep(B, 3); await setStep(C, 3); await setStep(D, 3);
  for (const u of [P0, P2, A, B, C, D]) await sandar(u, 'sunda_empire');

  // =========================================================================
  // 3. Gerbang waktu 2.1 (Lapau Sunda) dan 2.2 (FreeYork)
  // =========================================================================
  await at('2026-12-24T12:00:00');
  await H.expectError(() => A.call('api_jd', ['bhims']), /hari Natal/);               // sebelum JdBab2Buka
  await at('2026-12-25T10:00:00');
  assert((await q1('select game.jd_fase() f')).f === 'tenang', '25 Des fase tenang');
  await H.expectError(() => P0.call('api_jd', ['bhims']), /Belum waktunya/);          // bukan peserta
  await H.expectError(() => P2.call('api_jd', ['bhims']), /Belum waktunya/);          // Bab 1 belum tuntas
  await sandar(A, 'joungjava');
  await H.expectError(() => A.call('api_jd', ['bhims']), /Aksi tidak dikenal/);       // bukan Lapau Sunda
  await sandar(A, 'sunda_empire');
  await H.sql(`update game.player_location set city_id = 'sunda_empire', destination_city_id = 'joungjava' where player_id = $1`, [A.id]);
  await H.expectError(() => A.call('api_jd', ['bhims']), /Merapatlah dulu/);          // di tengah laut
  await sandar(A, 'sunda_empire');
  await H.expectError(() => A.call('api_jd', ['togar']), /Aksi tidak dikenal/);       // togar hanya di FreeYork
  let r = await A.call('api_jd', ['bhims']);
  assert(r.ok === true && r.q.step === 4, '2.1: step 3 -> 4');
  const t21 = (await q1(`select data from game.player_quests where player_id = $1 and quest_id = 'jd'`, [A.id])).data.t21;
  r = await A.call('api_jd', ['bhims']);
  assert(r.q.step === 4 && (await q1(`select data from game.player_quests where player_id = $1 and quest_id = 'jd'`, [A.id])).data.t21 === t21, '2.1 idempoten');
  await B.call('api_jd', ['bhims']);
  assert((await step(B)) === 4, 'B: 2.1');

  await sandar(A, 'freeyork'); await sandar(B, 'freeyork'); await sandar(C, 'freeyork');
  await H.expectError(() => C.call('api_jd', ['togar']), /Belum waktunya/);           // 2.1 belum dilakukan
  r = await A.call('api_jd', ['togar']);
  assert(r.ok === true && r.q.step === 5, '2.2: step 4 -> 5');
  r = await A.call('api_jd', ['togar']);
  assert(r.q.step === 5, '2.2 idempoten');
  assert((await step(P0)) === 0 && (await step(P2)) === 2, 'non-peserta tidak berubah');

  // =========================================================================
  // 4. Sebelum Malam Umpan: belum ada apa-apa
  // =========================================================================
  await at('2026-12-26T19:59:00');
  let v = await view(A);
  assert(v.mbGugur === false && v.bobby === false && !(v.cine && v.cine.umpan) && v.lumbung === undefined, 'sebelum JdUmpan: tak ada umpan, tak ada lumbung');
  assert((await q1('select umpan_at from game.jd_global where id = 1')).umpan_at === null, 'umpan_at kosong');
  await H.expectError(() => D.call('api_jd', ['serbu_mulai', 'barat']), /Belum ada lumbung/);

  // =========================================================================
  // 5. Malam Umpan: sekali, idempoten, pengawal = step >= 5, chat sekali
  // =========================================================================
  await at('2026-12-26T20:01:00');
  v = await view(P0);                                  // siapa pun yang membuka state memicunya
  assert(v.mbGugur === true && v.bobby === false, 'sesudah JdUmpan: Mas Bhims gugur, Bobby belum (27 Des)');
  assert(v.cine.umpan && v.cine.umpan.at === WIB('2026-12-26T20:00:00') && v.cine.umpan.hadir === false, 'cine.umpan: waktu = JdUmpan, P0 bukan pengawal');
  assert(v.putus === false && v.lumbung && v.lumbung.barat === 100 && v.lumbung.tengah === 100 && v.lumbung.timur === 100, 'tiga lumbung penuh (persen)');
  const lm = await lum();
  assert(lm.barat.hp === 30000 && lm.tengah.maks === 30000 && lm.timur.hp === 30000, 'HP lumbung dari config');
  const TX = 'Sebuah layar tua berlayar ke utara malam ini. Ia tak kembali.';
  assert(await chat(TX) === 1, 'chat dunia Malam Umpan: sekali');
  for (let i = 0; i < 3; i++) await view(A);
  assert((await q1('select game.jd_umpan_jalan() u')).u === false, 'jd_umpan_jalan kedua: tak berbuat apa pun');
  assert(await chat(TX) === 1, 'chat tetap sekali');
  assert((await step(A)) === 6, 'A (step 5) -> 6: kapal pengawal');
  assert((await step(B)) === 4 && (await step(C)) === 3 && (await step(P2)) === 2, 'yang belum tuntas 2.2 tidak berubah');
  v = await view(A);
  assert(v.cine.umpan.hadir === true && v.cine.umpan.nama.length === 1, 'A = pengawal; daftar nama kapal pengawal');
  assert((await view(B)).cine.umpan.hadir === false, 'B bukan pengawal');
  assert(!v.serbu === false && v.serbu.sisaHari === 6 && v.serbu.jedaMs === 0 && v.serbu.aktif === 0, 'A (step >= 3): info serbu');
  assert((await view(P0)).serbu === undefined && (await view(P2)).serbu === undefined, 'step < 3: tanpa info serbu');
  await sandar(B, 'freeyork');
  await H.expectError(() => B.call('api_jd', ['togar']), /Kapal itu sudah berangkat/);   // 2.2 sesudah JdUmpan
  assert((await step(B)) === 4, 'B tetap step 4');
  await sandar(C, 'sunda_empire');
  await H.expectError(() => C.call('api_jd', ['bhims']), /Belum waktunya/);              // 2.1 sesudah JdUmpan
  await at('2026-12-26T21:00:00');
  v = await view(A); assert(v.mbGugur === true && v.bobby === false, '26 Des malam: Bobby belum tampil');
  await at('2026-12-26T20:30:00');

  // =========================================================================
  // 6. Serbu: izin, sesi tunggal
  // =========================================================================
  await H.expectError(() => P0.call('api_jd', ['serbu_mulai', 'barat']), /belum ikut barisan/);
  await H.expectError(() => P2.call('api_jd', ['serbu_mulai', 'barat']), /belum ikut barisan/);
  await H.expectError(() => D.call('api_jd', ['serbu_mulai', 'selatan']), /tidak ada/);
  await H.expectError(() => D.call('api_jd', ['serbu_hit', 'abc', { h: 1 }]), /tidak ada/);
  await H.sql(`update game.player_location set city_id = 'sunda_empire', destination_city_id = 'joungjava' where player_id = $1`, [D.id]);
  await H.expectError(() => D.call('api_jd', ['serbu_mulai', 'barat']), /Merapatlah dulu/);
  await sandar(D, 'sunda_empire');
  await H.sql(`update game.ships set condition = 20 where player_id = $1`, [D.id]);
  await H.expectError(() => D.call('api_jd', ['serbu_mulai', 'barat']), /terlalu rusak/);
  await H.sql(`update game.ships set condition = game.voy_max_cond($1) where player_id = $1`, [D.id]);

  r = await D.call('api_jd', ['serbu_mulai', 'barat']);
  assert(r.sesi > 0 && r.arena.target === 'barat' && r.arena.detik === 120 && r.arena.dmg > 0 && r.arena.hp >= 3000 && r.arena.seed >= 0, 'serbu_mulai: sesi dan arena');
  assert(!('maks' in r.arena) && JSON.stringify(r).indexOf('30000') < 0, 'arena tanpa angka HP lumbung');
  const S1 = r.sesi;
  const dmgku = r.arena.dmg;
  await H.expectError(() => D.call('api_jd', ['serbu_mulai', 'tengah']), /masih dalam serbuan/);
  assert((await view(D)).serbu.aktif === S1, 'view: sesi aktif');
  assert((await q1(`select count(*)::int n from game.jd_serbu where player_id = $1 and status = 'jalan'`, [D.id])).n === 1, 'satu sesi jalan');

  // =========================================================================
  // 7. Pagar DPS kumulatif + JdDmgKali + HP atomik
  // =========================================================================
  const kali = 0.22;
  const capRaw = (row) => { const el = Math.min((Number(row.akhir_ms) - Number(row.mulai_ms)) / 1000, Math.max(0, (Number(row.kena_ms) - Number(row.mulai_ms)) / 1000) + 1.5); return dmgku * 2 / 2.6 * 1.35 * el + dmgku * 2.2; };
  r = await D.call('api_jd', ['serbu_hit', S1, { h: 1e9 }]);
  assert(r.selesai === false && r.lumbung.barat <= 100, 'laporan 1: sesi lanjut');
  let row = await serbuRow(S1);
  const cap1 = capRaw(row);
  assert(dekat(row.r, cap1, 1e-6), 'laporan berlebih dipotong ke pagar DPS (raw = pagar): ' + row.r + ' vs ' + cap1);
  assert(dekat(row.d, Math.round(cap1 * kali * 100) / 100), 'damage efektif = raw x JdDmgKali');
  const raw1 = row.r;
  r = await D.call('api_jd', ['serbu_hit', S1, { h: 1e9 }]);
  row = await serbuRow(S1);
  const cap2 = capRaw(row);
  assert(dekat(row.r, cap2, 1e-6), 'pagar KUMULATIF: laporan kedua tidak mendapat ledakan awal lagi (' + row.r + ' vs ' + cap2 + ')');
  assert(row.r - raw1 < dmgku * 2.2, 'tambahan laporan kedua lebih kecil dari ledakan awal');
  const sebelum = await lum();
  assert(dekat(sebelum.barat.maks - sebelum.barat.hp, row.d), 'HP lumbung berkurang tepat sebesar damage efektif');
  assert(dekat(Number((await q1('select dmg_lumbung::float8 d from game.jd_peserta where player_id = $1', [D.id])).d), row.d), 'kontribusi pribadi = damage efektif');

  // damage nol / negatif / bukan angka tidak menambah apa pun
  const d0 = row.d;
  await D.call('api_jd', ['serbu_hit', S1, { h: -50 }]);
  await D.call('api_jd', ['serbu_hit', S1, { h: 'banyak' }]);
  await D.call('api_jd', ['serbu_hit', S1, {}]);
  assert(dekat((await serbuRow(S1)).d, d0), 'h negatif / bukan angka / kosong: tanpa damage');

  // laporan sesudah waktu habis (> akhir + 3 dtk): damage diabaikan, sesi ditutup
  await H.sql(`update game.jd_serbu set mulai_ms = mulai_ms - 130000, akhir_ms = akhir_ms - 130000 where id = $1`, [S1]);
  r = await D.call('api_jd', ['serbu_hit', S1, { h: 1e9 }]);
  row = await serbuRow(S1);
  assert(r.selesai === true && row.status === 'selesai' && row.hasil === 'waktu' && dekat(row.d, d0), 'terlambat: ditutup tanpa tambahan damage');
  assert(r.hasil.persen > 0 && r.hasil.peringkat === 1 && r.hasil.penyerbu === 1, 'hasil: kontribusi pribadi (persen, peringkat)');
  assert(!KAPAN.test(JSON.stringify(r)) && !/"hp"|"maks"/.test(JSON.stringify(r.hasil)), 'hasil tanpa hadiah dan tanpa angka HP');
  r = await D.call('api_jd', ['serbu_hit', S1, { h: 5 }]);
  assert(r.selesai === true && r.hasil, 'sesi yang sudah selesai: jawaban sama, tidak ada perubahan');

  // =========================================================================
  // 8. Kondisi hilang (tunduk pada pagar harian), jeda, batas harian
  // =========================================================================
  const kd = await q1(`select s.condition::float8 c, game.voy_max_cond($1)::float8 mx, game.jd_pagar($1)::float8 pg from game.ships s where s.player_id = $1`, [D.id]);
  const harapRus = Math.min(Math.floor(kd.mx * 25 / 100), kd.pg);
  assert(dekat(kd.mx - kd.c, harapRus), 'kondisi hilang = min(25% kondisi maks, pagar harian): ' + (kd.mx - kd.c) + ' vs ' + harapRus);
  const ch = await q1(`select kondisi_hilang::float8 k from game.jd_cegat_hari where player_id = $1 and hari = game.jd_hari()`, [D.id]);
  assert(dekat(ch.k, harapRus), 'pagar harian ikut tercatat');
  assert((await q1('select serbu_n, serbu_hari_n from game.jd_peserta where player_id = $1', [D.id])).serbu_n === 1, 'serbu_n = 1');
  await H.expectError(() => D.call('api_jd', ['serbu_mulai', 'barat']), /belum siap/);          // jeda 600 dtk
  assert((await view(D)).serbu.jedaMs > 0 && (await view(D)).serbu.sisaHari === 5, 'view: jeda dan sisa serbu hari ini');
  await cfg('JdSerbuJeda', '0'); await cfg('JdSerbuMaksHari', '2');
  await H.sql(`update game.ships set condition = game.voy_max_cond($1) where player_id = $1`, [D.id]);
  r = await D.call('api_jd', ['serbu_mulai', 'timur']);
  const S2 = r.sesi;
  await D.call('api_jd', ['serbu_hit', S2, { h: 1e9, akhir: true }]);
  assert((await serbuRow(S2)).status === 'selesai', 'akhir: true menutup sesi');
  await H.expectError(() => D.call('api_jd', ['serbu_mulai', 'timur']), /sudah cukup/);        // batas harian = 2
  await at('2026-12-27T10:00:00');                                                              // hari baru
  v = await view(D);
  assert(v.bobby === true && v.serbu.sisaHari === 2, 'hari baru: Bobby tampil (27 Des) dan jatah serbu pulih');
  r = await D.call('api_jd', ['serbu_mulai', 'timur']);
  await D.call('api_jd', ['serbu_hit', r.sesi, { h: 10, mundur: true }]);
  assert((await serbuRow(r.sesi)).hasil === 'mundur', 'kapal habis HP: sesi selesai (mundur)');
  await H.sql(`update game.ships set condition = game.voy_max_cond($1) where player_id = $1`, [D.id]);

  // sesi basi (tab ditutup): ditutup otomatis saat mulai lagi, kondisi tetap berkurang
  await cfg('JdSerbuMaksHari', '50');
  r = await D.call('api_jd', ['serbu_mulai', 'tengah']);
  const S3 = r.sesi;
  await H.sql(`update game.jd_serbu set mulai_ms = mulai_ms - 700000, akhir_ms = akhir_ms - 700000 where id = $1`, [S3]);
  r = await D.call('api_jd', ['serbu_mulai', 'tengah']);
  assert((await serbuRow(S3)).status === 'selesai' && (await serbuRow(S3)).hasil === 'basi', 'sesi basi ditutup');
  assert(r.sesi !== S3, 'sesi baru terbuka');
  await D.call('api_jd', ['serbu_hit', r.sesi, { h: 0, akhir: true }]);

  // =========================================================================
  // 9. Beberapa kapten: Σ kontribusi = HP yang hilang, tepat
  // =========================================================================
  await sandar(C, 'sunda_empire'); await sandar(A, 'sunda_empire');
  await H.sql(`update game.ships set condition = game.voy_max_cond(player_id)`);
  const hit = async (u, target) => {
    const s = await u.call('api_jd', ['serbu_mulai', target]);
    await Promise.all([u.call('api_jd', ['serbu_hit', s.sesi, { h: 1e9 }]), u.call('api_jd', ['serbu_hit', s.sesi, { h: 1e9 }])]);
    await u.call('api_jd', ['serbu_hit', s.sesi, { h: 0, akhir: true }]);
    return s.sesi;
  };
  await hit(A, 'barat'); await hit(C, 'barat'); await hit(C, 'tengah'); await hit(A, 'timur');
  const lk = await lum();
  const hilang = ['barat', 'tengah', 'timur'].reduce((s, k) => s + (lk[k].maks - lk[k].hp), 0);
  const tot = Number((await q1('select coalesce(sum(dmg_lumbung), 0)::float8 s from game.jd_peserta')).s);
  const sesiTot = Number((await q1('select coalesce(sum(dmg), 0)::float8 s from game.jd_serbu')).s);
  assert(dekat(hilang, tot, 0.001) && dekat(hilang, sesiTot, 0.001), 'Σ dmg_lumbung = Σ dmg sesi = HP lumbung yang hilang (' + hilang + ' / ' + tot + ' / ' + sesiTot + ')');
  assert(Object.values(lk).every(x => x.hp >= 0 && x.hp <= x.maks), 'HP lumbung dalam batas');

  // =========================================================================
  // 10. Papan Penyerbu: publik, urut, tanpa angka HP / hadiah
  // =========================================================================
  const pb = await P0.call('api_jd', ['penyerbu', 'lumbung']);           // non-peserta boleh melihat
  assert(pb.tab === 'lumbung' && pb.n === 3 && pb.baris.length === 3, 'papan: tiga penyerbu, dilihat non-peserta');
  for (let i = 1; i < pb.baris.length; i++) assert(pb.baris[i - 1].persen >= pb.baris[i].persen && pb.baris[i].rk === i + 1, 'urut menurun');
  assert(Math.abs(pb.baris.reduce((s, x) => s + x.persen, 0) - 100) <= 0.3, 'persen berjumlah 100');
  const pa = await A.call('api_jd', ['penyerbu', 'lumbung']);
  assert(pa.baris.filter(x => x.aku).length === 1 && pa.baris.find(x => x.aku).nama === 'Kapten alur', 'baris sendiri ditandai');
  assert(pb.baris.every(x => x.nama && x.kapal && x.serbu >= 1), 'baris: nama, kapal, jumlah serbu');
  const ps = JSON.stringify(pb);
  assert(!/"hp"|"maks"|"dmg"/.test(ps) && !KAPAN.test(ps), 'papan tanpa angka HP dan tanpa hadiah');
  assert((await P0.call('api_jd', ['penyerbu', 'colosseum'])).baris.length === 0, 'tab Colosseum belum ada isi (Fase E)');
  await cfg('JdPenyerbuOn', '0');
  assert((await P0.call('api_jd', ['penyerbu', 'lumbung'])).off === true, 'JdPenyerbuOn=0 menyembunyikan papan');
  await cfg('JdPenyerbuOn', '1');

  // =========================================================================
  // 11. Lumbung jatuh satu per satu, lalu pasokan putus
  // =========================================================================
  await cfg('JdSerbuJeda', '0');
  await H.sql(`update game.jd_lumbung set hp = 3 where id = 'barat'`);
  await hit(D, 'barat');
  assert((await lum()).barat.hp === 0, 'lumbung Barat jatuh');
  assert(await chat('Lumbung Barat jatuh.') === 1, 'pengumuman dunia sekali (tanpa angka)');
  assert((await view(D)).lumbung.barat === 0 && (await view(D)).putus === false, 'view: Barat 0%, pasokan belum putus');
  await H.expectError(() => D.call('api_jd', ['serbu_mulai', 'barat']), /sudah jatuh/);
  assert((await q1('select lumbung_putus_at from game.jd_global where id = 1')).lumbung_putus_at === null, 'belum putus');
  assert((await q1('select game.jd_fase() f')).f === 'cegat1', 'fase masih cegat1');
  await H.sql(`update game.jd_lumbung set hp = 3 where id in ('tengah', 'timur')`);
  await hit(C, 'tengah');
  assert((await q1('select lumbung_putus_at from game.jd_global where id = 1')).lumbung_putus_at === null, 'dua jatuh: belum putus');
  const sr = await C.call('api_jd', ['serbu_mulai', 'timur']);
  const rf = await C.call('api_jd', ['serbu_hit', sr.sesi, { h: 1e9 }]);
  assert(rf.selesai === true && rf.putus === true && rf.hasil.alasan === 'jatuh', 'lumbung ketiga jatuh: pasokan putus');
  assert((await q1('select lumbung_putus_at from game.jd_global where id = 1')).lumbung_putus_at !== null, 'lumbung_putus_at terisi');
  assert((await q1('select game.jd_fase() f')).f === 'cegat2', 'fase -> cegat2');
  assert(await chat('Pasokan Panggung Agung terputus.') === 1, 'pengumuman putus sekali');
  assert((await step(A)) === 7 && (await step(B)) === 7 && (await step(C)) === 7 && (await step(D)) === 7, 'step 3..6 -> 7 untuk semua peserta');
  assert((await step(P2)) === 2 && (await step(P0)) === 0, 'step 2 dan 0 tidak berubah');
  assert((await q1('select game.jd_lumbung_cek_putus() p')).p === false, 'cek putus kedua: tak berbuat apa pun');
  assert(await chat('Pasokan Panggung Agung terputus.') === 1, 'chat tetap sekali');
  await H.expectError(() => D.call('api_jd', ['serbu_mulai', 'barat']), /sudah terputus/);
  v = await view(D); assert(v.putus === true && v.q.putus === true && v.q.step === 7, 'view: putus, step 7');

  // peserta menyusul: 1.3 sesudah pasokan putus langsung melompat ke step 7
  await sandar(P2, 'sunda_empire');
  r = await P2.call('api_jd', ['dengar']);
  assert(r.q.step === 7, 'menyusul: dengar -> step 7');

  // =========================================================================
  // 12. Tanpa hadiah / petunjuk hadiah di mana pun
  // =========================================================================
  for (const u of [P0, P2, A, B, C, D]) assert(!KAPAN.test(JSON.stringify(await view(u))), 'jd_view tanpa petunjuk hadiah');
  const bocor = await H.sql(`select msg ->> 'tx' tx from game.mp_chat where msg ->> 'n' = 'Kabar Laut'`);
  assert(bocor.length >= 3 && bocor.every(x => !KAPAN.test(x.tx) && !/\d{3,}/.test(x.tx)), 'chat dunia: tanpa hadiah dan tanpa angka');
  const gs = await gm.call('api_gmJd', ['status']);
  assert(gs.umpan === true && gs.putus === true && gs.lumbung.length === 3 && Number(gs.dmgKali) === 0.22 && Number(gs.penyerbu) === 3, 'status GM: umpan, putus, lumbung, kalibrasi');

  console.log('0165-jd-serbu: LULUS');
  process.exit(0);
})().catch(e => { console.error('GAGAL:', e && e.stack || e); process.exit(1); });
