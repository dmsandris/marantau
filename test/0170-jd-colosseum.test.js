// Murka Jhonpeace dandy · Fase E · Bab 3 (0170): lapor pada zafachmie, serbu Colosseum, titik balik, pembekuan kontribusi, Tarik Gerbang.
// Tidak bergantung pada acak, jam asli, atau urutan tes lain:
//   - jam JD lewat DtClockOffset; damage diperiksa terhadap RUMUS dengan waktu yang dicatat server (kena_ms);
//   - tiap keadaan disiapkan sendiri lewat SQL (step, kota, HP Colosseum); jeda tarik uji memakai 60 dtk supaya tak peka kecepatan mesin.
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
    await H.sql(`update game.ships set ship_name = $2 where player_id = $1`, [u.id, 'Layar ' + nm]);
    return u;
  };
  const sandar = (u, kota) => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, pending_encounter = null where player_id = $1`, [u.id, kota]);
  const setStep = (u, n) => H.sql(`insert into game.player_quests(player_id, quest_id, step, data, started_at, updated_at) values ($1, 'jd', $2, '{}'::jsonb, now(), now())
                                   on conflict (player_id, quest_id) do update set step = excluded.step`, [u.id, n]);
  const step = async (u) => Number((await q1('select game.jd_step($1) s', [u.id])).s);
  const view = async (u) => (await q1('select game.jd_view($1) j', [u.id])).j;
  const chat = async (tx) => Number((await q1(`select count(*)::int n from game.mp_chat where msg ->> 'tx' = $1`, [tx])).n);
  const glob = () => q1(`select *, col_hp::float8 hp, col_maks::float8 maks, (extract(epoch from gerbang_jadwal_at) * 1000)::float8 jad, (extract(epoch from tarik_mulai_at) * 1000)::float8 mul,
                                (extract(epoch from gerbang_at) * 1000)::float8 ger, (extract(epoch from col_nol_at) * 1000)::float8 nol from game.jd_global where id = 1`);
  const serbuRow = (id) => q1('select *, dmg::float8 d, raw::float8 r from game.jd_serbu where id = $1', [id]);
  const kontrib = async (u) => Number((await q1('select coalesce(dmg_col, 0)::float8 d from game.jd_peserta where player_id = $1', [u.id])).d || 0);
  const KAPAN = /hadiah|gold|keping|juta|panji|lentera|imbalan|upah/i;
  const TX_RETAK = 'Dinding Panggung Agung retak.';
  const TX_RUNTUH = 'Dinding Panggung Agung runtuh. Gerbang akan ditarik malam ini.';
  const TX_TUNDA = 'Gerbang belum sempat ditarik. Kabarnya ditunda hingga malam berikutnya.';
  const TX_BUKA = 'Gerbang Panggung Agung terbuka. Kapal-kapal hitam berbalik ke utara.';

  const gm = await H.user('abuy'); await gm.call('api_createCharacter', ['Abuy GM', 'merchant']);
  await cfg('JdOn', '1');

  // =========================================================================
  // 1. Config bawaan dan kolom dasar
  // =========================================================================
  const c = async (k) => (await q1('select value from game.config where key = $1', [k])).value;
  for (const [k, v] of [['JdGerbangJam', '20:00'], ['JdGerbangTunggu', '30'], ['JdGerbangBuka', '150'], ['JdTarikPerOrang', '25'], ['JdTarikMaks', '6'], ['JdTarikJedaMs', '800'], ['JdColHp', '800855'], ['JdColDef', '0.5']]) {
    assert(await c(k) === v, k + ' bawaan');
  }
  let g = await glob();
  assert(g.hp === 800855 && g.maks === 800855 && g.titik === 0 && g.col_nol_at === null && g.gerbang_jadwal_at === null && g.tarik_orang === 0, 'jd_global awal: HP Colosseum penuh, belum ada titik');

  // =========================================================================
  // 2. Keadaan dunia: Malam Umpan lewat, pasokan terputus (ketiga lumbung jatuh)
  // =========================================================================
  const P0 = await kapten('bukanpeserta');           // step 0
  const P2 = await kapten('papantuntas');            // step 2
  const A = await kapten('aa'); const B = await kapten('bb'); const C = await kapten('cc'); const D = await kapten('dd'); const E = await kapten('ee');
  const Z = await kapten('zz');                      // peserta yang tidak lapor sampai akhir (menyusul)
  await setStep(P2, 2);
  for (const u of [A, B, C, D, E, Z]) await setStep(u, 3);
  await at('2026-12-26T20:01:00');
  await view(P0);                                    // memicu Malam Umpan
  assert((await glob()).umpan_at !== null, 'Malam Umpan jalan');
  await H.sql('update game.jd_lumbung set hp = 0');
  assert((await q1('select game.jd_lumbung_cek_putus() p')).p === true, 'pasokan putus');
  for (const u of [A, B, C, D, E, Z]) assert((await step(u)) === 7, 'peserta step 7');
  await at('2026-12-28T10:00:00');
  assert((await q1('select game.jd_fase() f')).f === 'cegat2', 'fase cegat2 sesudah pasokan putus');
  await cfg('JdSerbuJeda', '0'); await cfg('JdSerbuMaksHari', '99'); await cfg('JdTarikJedaMs', '0');
  const fullKondisi = () => H.sql('update game.ships set condition = game.voy_max_cond(player_id)');

  // =========================================================================
  // 3. 3.1 Lapor pada zafachmie (TooGood)
  // =========================================================================
  assert((await q1('select game.jd_izin_col($1) b', [A.id])).b === false, 'izin Colosseum belum ada sebelum lapor');
  await sandar(A, 'sunda_empire');
  await H.expectError(() => A.call('api_jd', ['lapor']), /Aksi tidak dikenal/);            // bukan TooGood
  await sandar(P0, 'toogood'); await sandar(P2, 'toogood');
  await H.expectError(() => P0.call('api_jd', ['lapor']), /Belum waktunya/);                 // bukan peserta
  await H.expectError(() => P2.call('api_jd', ['lapor']), /Belum waktunya/);                 // Bab 1 belum tuntas (step 2)
  await H.sql(`update game.player_location set city_id = 'toogood', destination_city_id = 'joungjava' where player_id = $1`, [A.id]);
  await H.expectError(() => A.call('api_jd', ['lapor']), /Merapatlah dulu/);                 // di tengah laut
  await sandar(A, 'toogood');
  let r = await A.call('api_jd', ['lapor']);
  assert(r.ok === true && r.q.step === 8, '3.1: step 7 -> 8');
  const t31 = (await q1(`select data from game.player_quests where player_id = $1 and quest_id = 'jd'`, [A.id])).data.t31;
  assert(typeof t31 === 'number', 't31 tercatat');
  r = await A.call('api_jd', ['lapor']);
  assert(r.q.step === 8 && (await q1(`select data from game.player_quests where player_id = $1 and quest_id = 'jd'`, [A.id])).data.t31 === t31, '3.1 idempoten');
  assert((await q1('select game.jd_izin_col($1) b', [A.id])).b === true, 'izin Colosseum sesudah lapor');
  for (const u of [B, C, D, E]) { await sandar(u, 'toogood'); await u.call('api_jd', ['lapor']); }
  assert((await step(Z)) === 7 && (await step(P0)) === 0 && (await step(P2)) === 2, 'yang tak lapor / bukan peserta tidak berubah');

  // izin memengaruhi redirect kedatangan: tanpa izin diusir (S2), dengan izin dicatat pelabuhan asal
  let rd = (await q1(`select game.quest_arrival_redirect($1, 'sunda_empire', 'jd_colosseum') r`, [P0.id])).r;
  assert(rd && rd.jdUsir === true && rd.city === 'sunda_empire', 'tanpa izin: diusir ke asal');
  rd = (await q1(`select game.quest_arrival_redirect($1, 'sunda_empire', 'jd_colosseum') r`, [Z.id])).r;
  assert(rd && rd.jdUsir === true, 'step 7 (belum lapor): diusir');
  for (const u of [A, B, C, D, E]) {
    rd = (await q1(`select game.quest_arrival_redirect($1, 'sunda_empire', 'jd_colosseum') r`, [u.id])).r;
    assert(!rd || rd.jdUsir !== true, 'dengan izin: tidak diusir');
    assert((await q1('select col_asal from game.jd_peserta where player_id = $1', [u.id])).col_asal === 'sunda_empire', 'pelabuhan asal tercatat');
  }

  // =========================================================================
  // 4. Serbu Colosseum: gerbang izin
  // =========================================================================
  await H.sql(`update game.jd_global set col_hp = 100000, col_maks = 100000 where id = 1`);
  await H.sql(`update game.jd_global set lumbung_putus_at = null where id = 1`);
  await sandar(A, 'jd_colosseum');
  await H.expectError(() => A.call('api_jd', ['serbu_mulai', 'col']), /masih diberi makan/);                // lumbung belum putus
  await H.sql(`update game.jd_global set lumbung_putus_at = to_timestamp($1 / 1000.0) where id = 1`, [WIB('2026-12-27T01:00:00')]);
  await sandar(Z, 'jd_colosseum'); await sandar(P0, 'jd_colosseum');
  await H.expectError(() => Z.call('api_jd', ['serbu_mulai', 'col']), /belum melapor/);                    // step 7
  await H.expectError(() => P0.call('api_jd', ['serbu_mulai', 'col']), /belum ikut barisan/);
  await sandar(B, 'sunda_empire');
  await H.expectError(() => B.call('api_jd', ['serbu_mulai', 'col']), /Merapatlah di Panggung Agung/);    // bukan di Colosseum
  await H.sql(`update game.ships set condition = 20 where player_id = $1`, [A.id]);
  await H.expectError(() => A.call('api_jd', ['serbu_mulai', 'col']), /terlalu rusak/);
  await fullKondisi();
  await H.expectError(() => A.call('api_jd', ['serbu_mulai', 'barat']), /sudah terputus/);                  // lumbung tak bisa diserbu lagi

  // =========================================================================
  // 5. Serbu Colosseum: pagar DPS kumulatif, HP bulat atomik, kapal mundur ke asal
  // =========================================================================
  r = await A.call('api_jd', ['serbu_mulai', 'col']);
  assert(r.sesi > 0 && r.arena.target === 'col' && r.arena.detik === 120 && r.arena.dmg > 0 && r.arena.col === 100, 'serbu_mulai col: sesi dan arena');
  assert(JSON.stringify(r).indexOf('100000') < 0 && JSON.stringify(r).indexOf('800855') < 0 && !('maks' in r.arena), 'arena tanpa angka HP Colosseum');
  const SA = r.sesi; const dmgku = r.arena.dmg;
  await H.expectError(() => A.call('api_jd', ['serbu_mulai', 'col']), /masih dalam serbuan/);
  const kali = 0.22 / 0.5;   // JdDmgKali dibagi pertahanan dinding JdColDef (0259)
  const capRaw = (row) => { const el = Math.min((Number(row.akhir_ms) - Number(row.mulai_ms)) / 1000, Math.max(0, (Number(row.kena_ms) - Number(row.mulai_ms)) / 1000) + 1.5); return dmgku * 2 / 2.6 * 1.35 * el + dmgku * 2.2; };
  r = await A.call('api_jd', ['serbu_hit', SA, { h: 1e9 }]);
  assert(r.selesai === false && typeof r.col === 'number' && r.col <= 100, 'laporan 1: lanjut');
  let row = await serbuRow(SA);
  const cap1 = capRaw(row);
  assert(Math.abs(row.r - cap1) < 1e-6, 'raw = pagar DPS (' + row.r + ' vs ' + cap1 + ')');
  assert(Number.isInteger(row.d) && Math.abs(row.d - Math.round(cap1 * kali)) <= 1, 'damage efektif BULAT = raw x JdDmgKali / JdColDef (' + row.d + ')');
  g = await glob();
  assert(g.maks - g.hp === row.d && (await kontrib(A)) === row.d, 'HP Colosseum berkurang tepat sebesar damage efektif; kontribusi pribadi sama');
  const d1 = row.d;
  r = await A.call('api_jd', ['serbu_hit', SA, { h: 1e9 }]);
  row = await serbuRow(SA);
  assert(Math.abs(row.r - capRaw(row)) < 1e-6 && row.d >= d1, 'pagar KUMULATIF: laporan kedua tidak mendapat ledakan awal lagi');
  await A.call('api_jd', ['serbu_hit', SA, { h: -5 }]); await A.call('api_jd', ['serbu_hit', SA, { h: 'banyak' }]); await A.call('api_jd', ['serbu_hit', SA, {}]);
  assert((await serbuRow(SA)).d === row.d, 'h negatif / bukan angka / kosong: tanpa damage');
  const kondSebelum = Number((await q1('select condition::float8 c from game.ships where player_id = $1', [A.id])).c);
  r = await A.call('api_jd', ['serbu_hit', SA, { h: 0, akhir: true }]);
  assert(r.selesai === true && r.hasil.alasan === 'waktu' && r.hasil.col <= 100 && r.hasil.runtuh === false, 'akhir: sesi ditutup, hasil Colosseum');
  assert(r.hasil.peringkat === 1 && r.hasil.persen === 100 && r.hasil.penyerbu === 1, 'hasil: kontribusi pribadi (persen, peringkat)');
  assert(!KAPAN.test(JSON.stringify(r)) && !/"hp"|"maks"/.test(JSON.stringify(r.hasil)), 'hasil tanpa hadiah dan tanpa angka HP');
  const lok = await q1('select city_id from game.player_location where player_id = $1', [A.id]);
  assert(lok.city_id === 'sunda_empire', 'kapal mundur ke pelabuhan asal sesudah serbu Colosseum');
  assert(Number((await q1('select condition::float8 c from game.ships where player_id = $1', [A.id])).c) < kondSebelum, 'kondisi berkurang sesudah serbu');
  await H.expectError(() => A.call('api_jd', ['serbu_mulai', 'col']), /Merapatlah di Panggung Agung/);   // harus sandar lagi
  r = await A.call('api_jd', ['serbu_hit', SA, { h: 5 }]);
  assert(r.selesai === true && r.hasil, 'sesi yang sudah selesai: jawaban sama');
  // laporan terlambat (> akhir + 3 dtk): tanpa tambahan damage
  await fullKondisi(); await sandar(A, 'jd_colosseum');
  r = await A.call('api_jd', ['serbu_mulai', 'col']);
  const SL = r.sesi;
  await H.sql(`update game.jd_serbu set mulai_ms = mulai_ms - 130000, akhir_ms = akhir_ms - 130000 where id = $1`, [SL]);
  r = await A.call('api_jd', ['serbu_hit', SL, { h: 1e9 }]);
  assert(r.selesai === true && (await serbuRow(SL)).d === 0 && (await serbuRow(SL)).hasil === 'waktu', 'terlambat: ditutup tanpa tambahan damage');
  // sesi basi (tab ditutup): ditutup otomatis saat mulai lagi; kapal TIDAK terkunci
  await fullKondisi(); await sandar(A, 'jd_colosseum');
  r = await A.call('api_jd', ['serbu_mulai', 'col']);
  const SB = r.sesi;
  await H.sql(`update game.jd_serbu set mulai_ms = mulai_ms - 700000, akhir_ms = akhir_ms - 700000 where id = $1`, [SB]);
  r = await A.call('api_jd', ['serbu_mulai', 'col']);
  assert((await serbuRow(SB)).status === 'selesai' && (await serbuRow(SB)).hasil === 'basi' && r.sesi !== SB, 'sesi basi ditutup dan sesi baru terbuka (tanpa terkunci)');
  await A.call('api_jd', ['serbu_hit', r.sesi, { h: 0, akhir: true }]);

  // =========================================================================
  // 6. Beberapa kapten sekaligus: Σ kontribusi = HP yang hilang, tepat
  // =========================================================================
  await H.sql(`update game.jd_global set col_hp = 100000, col_maks = 100000 where id = 1`);
  await H.sql(`update game.jd_peserta set dmg_col = 0`);
  await H.sql(`update game.jd_serbu set dmg = 0, raw = 0 where target = 'col'`);
  const hit = async (u) => {
    await fullKondisi(); await sandar(u, 'jd_colosseum');
    const s = await u.call('api_jd', ['serbu_mulai', 'col']);
    await Promise.all([u.call('api_jd', ['serbu_hit', s.sesi, { h: 1e9 }]), u.call('api_jd', ['serbu_hit', s.sesi, { h: 1e9 }])]);
    await u.call('api_jd', ['serbu_hit', s.sesi, { h: 0, akhir: true }]);
    return s.sesi;
  };
  await hit(A); await hit(B); await hit(C); await hit(B);
  g = await glob();
  const tot = Number((await q1('select coalesce(sum(dmg_col), 0)::float8 s from game.jd_peserta')).s);
  const sesiTot = Number((await q1(`select coalesce(sum(dmg), 0)::float8 s from game.jd_serbu where target = 'col'`)).s);
  assert(g.maks - g.hp === tot && tot === sesiTot && tot > 0, 'Σ dmg_col = Σ dmg sesi = HP Colosseum yang hilang (' + (g.maks - g.hp) + ' / ' + tot + ' / ' + sesiTot + ')');
  assert(g.titik === 0 && g.hp > 0, 'belum ada titik balik (HP masih jauh di atas 75%)');
  // beberapa kapten berurutan (harness memakai satu koneksi, jadi panggilan lintas-pemain tidak bisa serentak; kunci baris diuji lewat dua laporan serentak per kapten di atas)
  await hit(C); await hit(D); await hit(E);
  g = await glob();
  const tot2 = Number((await q1('select coalesce(sum(dmg_col), 0)::float8 s from game.jd_peserta')).s);
  assert(g.maks - g.hp === tot2 && g.hp >= 0, 'berurutan: Σ dmg_col = HP yang hilang (' + (g.maks - g.hp) + ' / ' + tot2 + ')');

  // =========================================================================
  // 7. Titik balik 75 / 50 / 25: sekali tiap titik, chat sekali, nama penyumbang terakhir
  // =========================================================================
  await H.sql(`update game.jd_global set col_hp = 760, col_maks = 1000, titik = 0, titik_info = '{}'::jsonb where id = 1`);
  assert((await view(P0)).cine.genderang === undefined, 'sebelum titik: tak ada genderang');
  assert(await chat(TX_RETAK) === 0, 'belum ada chat retak');
  await hit(D);
  g = await glob();
  assert(g.hp < 750 && g.hp > 500 && g.titik === 1, 'titik 75 tercapai: bit 1 (hp ' + g.hp + ')');
  assert(await chat(TX_RETAK) === 1, 'chat retak: sekali di titik 75');
  assert(g.titik_info['75'] && g.titik_info['75'].nama.length >= 1 && g.titik_info['75'].nama.length <= 5 && g.titik_info['75'].nama[0] === 'Layar dd' && g.titik_info['75'].at > 0, 'titik 75: nama penyumbang terakhir + waktu');
  await H.sql(`update game.jd_global set col_hp = 745 where id = 1`);
  await hit(E);
  assert((await glob()).titik === 1 && await chat(TX_RETAK) === 1, 'titik 75 tidak terulang; chat tetap sekali');
  await H.sql(`update game.jd_global set col_hp = 520 where id = 1`);
  await hit(C);
  g = await glob();
  assert(g.titik === 3 && await chat(TX_RETAK) === 2 && g.titik_info['50'].nama[0] === 'Layar cc', 'titik 50: bit 2, chat kedua, nama C paling baru');
  assert(g.titik_info['50'].nama.length >= 2 && g.titik_info['50'].nama.length <= 5 && new Set(g.titik_info['50'].nama).size === g.titik_info['50'].nama.length, 'nama berbeda, maks 5');
  await H.sql(`update game.jd_global set col_hp = 260 where id = 1`);
  await hit(B);
  g = await glob();
  assert(g.titik === 7 && await chat(TX_RETAK) === 3, 'titik 25: bit 4, chat ketiga');
  let v = await view(P0);
  assert(Array.isArray(v.cine.genderang) && v.cine.genderang.map((x) => x.b).join() === '75,50,25', 'cine.genderang berurutan 75, 50, 25');
  assert(v.cine.genderang.every((x) => x.at > 0 && Array.isArray(x.nama)), 'tiap titik: waktu dan daftar nama');
  assert(v.col > 0 && v.col < 100 && v.colBeku === false, 'view: Colosseum persen, belum beku');
  // satu pukulan melewati beberapa titik sekaligus: satu chat, semua bit
  await H.sql(`update game.jd_global set col_hp = 200, col_maks = 1000, titik = 0, titik_info = '{}'::jsonb where id = 1`);
  await hit(A);
  g = await glob();
  assert(g.titik === 7 && await chat(TX_RETAK) === 4 && Object.keys(g.titik_info).length === 3, 'melewati tiga titik sekaligus: tiga bit, satu chat');

  // =========================================================================
  // 8. Colosseum 0: pembekuan kontribusi, jadwal Tarik Gerbang, step 8 -> 9
  // =========================================================================
  // jadwal: JdGerbangJam 20:00 WIB, paling cepat JdGerbangTunggu menit sesudah runtuh
  const jad = async (iso, tunggu) => Number((await q1(`select extract(epoch from game.jd_gerbang_waktu($1::timestamptz, $2)) * 1000 ms`, [iso, tunggu])).ms);
  assert(await jad('2026-12-28T10:00:00+07:00', true) === WIB('2026-12-28T20:00:00'), 'pagi: Gerbang malam ini 20:00');
  assert(await jad('2026-12-28T19:29:00+07:00', true) === WIB('2026-12-28T20:00:00'), '19:29 + 30 menit = 19:59: masih malam ini');
  assert(await jad('2026-12-28T19:31:00+07:00', true) === WIB('2026-12-29T20:00:00'), '19:31 + 30 menit lewat 20:00: besok malam');
  assert(await jad('2026-12-28T23:50:00+07:00', true) === WIB('2026-12-29T20:00:00'), 'tengah malam: besok malam');
  assert(await jad('2026-12-28T20:03:00+07:00', false) === WIB('2026-12-29T20:00:00'), 'tanpa tunggu, lewat jam: besok malam');
  await H.sql(`update game.jd_global set col_hp = 30, col_maks = 1000 where id = 1`);
  // C membuka sesi sebelum pukulan terakhir B (sesi yang masih berjalan saat dinding runtuh)
  await fullKondisi(); await sandar(B, 'jd_colosseum'); await sandar(C, 'jd_colosseum');
  const sc = await C.call('api_jd', ['serbu_mulai', 'col']);
  const sb = await B.call('api_jd', ['serbu_mulai', 'col']);
  const dcSebelum = await kontrib(C);
  const dbSebelum = await kontrib(B);
  assert(await chat(TX_RUNTUH) === 0, 'belum ada pengumuman runtuh');
  r = await B.call('api_jd', ['serbu_hit', sb.sesi, { h: 1e9 }]);
  assert(r.selesai === true && r.putus === true && r.hasil.alasan === 'jatuh' && r.hasil.runtuh === true && r.col === 0, 'pukulan terakhir: Colosseum jatuh');
  g = await glob();
  assert(g.hp === 0 && g.col_nol_at !== null && g.nol > 0, 'HP 0 dan col_nol_at terisi');
  assert((await kontrib(B)) === dbSebelum + 30, 'B mendapat tepat sisa HP (30) sebagai kontribusi');
  assert(g.jad === WIB('2026-12-28T20:00:00'), 'jadwal Gerbang: malam ini 20:00 WIB (dihitung dari saat runtuh)');
  assert(await chat(TX_RUNTUH) + await chat('Dinding Panggung Agung runtuh. Gerbang akan ditarik besok malam.') === 1, 'pengumuman runtuh: sekali, tanpa angka');
  const beku = await H.sql('select player_id, dmg_col::float8 d, kontribusi_beku::float8 k from game.jd_peserta where dmg_col > 0');
  assert(beku.length >= 5 && beku.every((x) => x.k === x.d), 'kontribusi dibekukan: kontribusi_beku = dmg_col untuk semua penyerbu');
  assert(Number(g.kontribusi_total) === beku.reduce((s, x) => s + x.d, 0), 'kontribusi_total = Σ dmg_col');
  assert((await q1('select game.jd_col_nol() b')).b === false, 'jd_col_nol kedua: tak berbuat apa pun');
  assert(await chat(TX_RUNTUH) + await chat('Dinding Panggung Agung runtuh. Gerbang akan ditarik besok malam.') === 1, 'chat runtuh tetap sekali');
  for (const u of [A, B, C, D, E]) assert((await step(u)) === 9, 'step 8 -> 9 (Colosseum tumbang)');
  assert((await step(Z)) === 7 && (await step(P2)) === 2 && (await step(P0)) === 0, 'step 7 / 2 / 0 tidak berubah');
  assert((await q1('select game.jd_fase() f')).f === 'serbu', 'fase serbu');
  // sesi C yang masih berjalan: ditutup "jatuh" tanpa tambahan damage; kontribusi beku tidak berubah
  r = await C.call('api_jd', ['serbu_hit', sc.sesi, { h: 1e9 }]);
  assert(r.selesai === true && r.hasil.alasan === 'jatuh' && (await kontrib(C)) === dcSebelum, 'sesi lain: tutup jatuh, tanpa tambahan kontribusi sesudah runtuh');
  const lokC = await q1('select city_id from game.player_location where player_id = $1', [C.id]);
  assert(lokC.city_id === 'sunda_empire', 'C ikut mundur ke asal');
  await sandar(D, 'jd_colosseum');
  await H.expectError(() => D.call('api_jd', ['serbu_mulai', 'col']), /sudah runtuh/);
  v = await view(D);
  assert(v.col === 0 && v.colBeku === true && v.q.col === true && v.q.gerbang === false, 'view: Colosseum 0 beku');
  assert(v.gerbang && v.gerbang.jadwal === g.jad && v.gerbang.buka === false && v.gerbang.selesai === false && v.gerbang.mulai === null, 'view.gerbang: jadwal, belum buka');
  // peserta menyusul: lapor sesudah Colosseum runtuh melompat ke step 9
  await sandar(Z, 'toogood');
  r = await Z.call('api_jd', ['lapor']);
  assert(r.q.step === 9, 'menyusul: lapor -> step 9');

  // =========================================================================
  // 9. Papan Penyerbu tab Colosseum: publik, urut, tanpa HP / hadiah, beku
  // =========================================================================
  const pb = await P0.call('api_jd', ['penyerbu', 'colosseum']);
  assert(pb.tab === 'colosseum' && pb.n >= 5 && pb.baris.length === pb.n && pb.beku === true && pb.col === 0, 'papan Colosseum: semua penyerbu, beku, dilihat non-peserta');
  for (let i = 1; i < pb.baris.length; i++) assert(pb.baris[i - 1].persen >= pb.baris[i].persen && pb.baris[i].rk === i + 1, 'urut menurun');
  assert(Math.abs(pb.baris.reduce((s, x) => s + x.persen, 0) - 100) <= 0.5, 'persen berjumlah 100');
  assert(pb.baris.every((x) => x.nama && x.kapal && x.serbu >= 1), 'baris: nama, kapal, jumlah serbu');
  const pa = await A.call('api_jd', ['penyerbu', 'col']);
  assert(pa.tab === 'colosseum' && pa.baris.filter((x) => x.aku).length === 1 && pa.baris.find((x) => x.aku).nama === 'Kapten aa', 'alias "col" dan baris sendiri ditandai');
  const ps = JSON.stringify(pb);
  assert(!/"hp"|"maks"|"dmg"/.test(ps) && !KAPAN.test(ps), 'papan tanpa angka HP dan tanpa hadiah');
  const pl = await P0.call('api_jd', ['penyerbu', 'lumbung']);
  assert(pl.tab === 'lumbung' && pl.baris.every((x) => x.serbu >= 0), 'tab Lumbung tetap bekerja');
  await cfg('JdPenyerbuOn', '0');
  assert((await P0.call('api_jd', ['penyerbu', 'colosseum'])).off === true, 'JdPenyerbuOn=0 menyembunyikan papan');
  await cfg('JdPenyerbuOn', '1');

  // =========================================================================
  // 10. Tarik Gerbang: sebelum jadwal, malam sepi (tak seorang pun menarik) digeser
  // =========================================================================
  await H.expectError(() => A.call('api_jd', ['tarik', 1]), /belum waktunya/);                    // sebelum jadwal
  await at('2026-12-28T19:59:00');
  await H.expectError(() => A.call('api_jd', ['tarik', 1]), /belum waktunya/);
  await at('2026-12-28T20:00:30');
  v = await view(A);
  g = await glob();
  assert(g.mul === WIB('2026-12-28T20:00:00') && v.gerbang.buka === true && v.gerbang.mulai === g.mul && v.gerbang.akhir === g.mul + 150000, 'jendela terbuka tepat pada jadwal (bukan saat dilihat), lama 150 dtk');
  assert(v.gerbang.total === 0 && v.gerbang.orang === 0 && v.gerbang.per === 25, 'bar bersama kosong');
  await H.expectError(() => P0.call('api_jd', ['tarik', 1]), /tidak ikut barisan/);
  await H.expectError(() => P2.call('api_jd', ['tarik', 1]), /tidak ikut barisan/);
  await at('2026-12-28T20:03:00');                                                                  // jendela habis, tak seorang pun menarik
  v = await view(A);
  g = await glob();
  assert(g.mul === null && g.ger === null && v.gerbang.buka === false && v.gerbang.selesai === false, 'sepi: jendela ditutup tanpa Gerbang terbuka');
  assert(g.jad === WIB('2026-12-29T20:00:00') && v.gerbang.jadwal === g.jad, 'sepi: jadwal digeser ke malam berikutnya');
  assert(await chat(TX_TUNDA) === 1, 'pengumuman tunda: sekali');
  for (let i = 0; i < 3; i++) await view(B);
  assert(await chat(TX_TUNDA) === 1 && (await step(A)) === 9 && (await q1('select game.jd_fase() f')).f === 'serbu', 'idempoten: chat tetap sekali, step dan fase tidak berubah');

  // =========================================================================
  // 11. Tarik Gerbang malam berikutnya: ketukan bertumpuk, jeda, batas, jendela habis
  // =========================================================================
  await at('2026-12-29T20:00:20');
  v = await view(A);
  g = await glob();
  assert(g.mul === WIB('2026-12-29T20:00:00') && v.gerbang.buka === true, 'malam kedua: jendela terbuka');
  r = await A.call('api_jd', ['tarik', 0]);
  assert(r.total === 0 && r.orang === 0 && r.buka === true, 'tarik 0: hanya membaca bar bersama');
  r = await A.call('api_jd', ['tarik', 3]);
  assert(r.total === 3 && r.orang === 1, 'A menarik 3');
  r = await A.call('api_jd', ['tarik', 99]);
  assert(r.total === 9 && r.orang === 1, 'n dipotong JdTarikMaks (6); A tetap satu orang (' + r.total + ')');
  r = await B.call('api_jd', ['tarik', 2]);
  assert(r.total === 11 && r.orang === 2, 'B menarik: dua orang');
  r = await B.call('api_jd', ['tarik', 'abc']);
  assert(r.total === 11, 'n bukan angka = baca saja');
  await cfg('JdTarikJedaMs', '60000');                                                              // jeda uji 60 dtk: aman dari kecepatan mesin
  r = await C.call('api_jd', ['tarik', 4]);
  assert(r.total === 15 && r.orang === 3, 'C menarik 4');
  r = await C.call('api_jd', ['tarik', 4]);
  assert(r.total === 15, 'jeda antar panggilan: panggilan kedua diabaikan');
  await cfg('JdTarikJedaMs', '0');
  const pr = await q1('select tarik_n from game.jd_peserta where player_id = $1', [C.id]);
  assert(Number(pr.tarik_n) === 4, 'tarik_n pribadi tercatat');
  r = await P0.call('api_jd', ['tarik', 0]).catch((e) => ({ err: String(e.message || e) }));
  assert(r.err && /tidak ikut barisan/.test(r.err), 'bukan peserta tetap ditolak');
  // bar bersama sama untuk semua yang melihat
  v = await view(D);
  assert(v.gerbang.total === 15 && v.gerbang.orang === 3 && v.gerbang.buka === true, 'view peserta lain: bar bersama sama');
  assert(!KAPAN.test(JSON.stringify(v)), 'view saat Tarik Gerbang tanpa hadiah');
  await at('2026-12-29T20:02:00');                                                                  // 120 dtk: masih terbuka
  r = await D.call('api_jd', ['tarik', 5]);
  assert(r.total === 20 && r.orang === 4 && r.buka === true, 'D menarik di sisa jendela');
  assert((await step(A)) === 9, 'jendela masih terbuka: step belum 10');
  await at('2026-12-29T20:03:00');                                                                  // 180 dtk: habis
  await H.expectError(() => A.call('api_jd', ['tarik', 1]), /sudah terbuka|sudah lewat/);
  v = await view(E);
  g = await glob();
  assert(g.ger === WIB('2026-12-29T20:02:30') && v.gerbang.selesai === true && v.gerbang.buka === false, 'Gerbang terbuka: gerbang_at = akhir jendela');
  assert(Number(g.tarik) === 20 && g.tarik_orang === 4, 'jumlah ketukan dan orang tersimpan');
  for (const u of [A, B, C, D, E, Z]) assert((await step(u)) === 10, 'step 9 -> 10 (Gerbang tertarik)');
  assert((await step(P2)) === 2 && (await step(P0)) === 0, 'bukan peserta tidak berubah');
  assert((await q1('select game.jd_fase() f')).f === 'gelanggang', 'fase gelanggang (cegatan berhenti)');
  assert(v.q.gerbang === true, 'quest view: Gerbang terbuka');
  assert(await chat(TX_BUKA) === 1, 'pengumuman Gerbang: sekali');
  for (let i = 0; i < 3; i++) await view(A);
  await A.call('api_jd', ['status']);
  assert(await chat(TX_BUKA) === 1 && (await glob()).ger === g.ger, 'idempoten: chat sekali, gerbang_at tetap');
  await H.expectError(() => A.call('api_jd', ['tarik', 1]), /sudah terbuka/);
  assert((await q1('select game.jd_fase() f')).f === 'gelanggang', 'fase tetap gelanggang');
  // peserta yang lapor sesudah Gerbang terbuka: langsung step 10
  const Y = await kapten('yy'); await setStep(Y, 7); await sandar(Y, 'toogood');
  r = await Y.call('api_jd', ['lapor']);
  assert(r.q.step === 10, 'menyusul sesudah Gerbang: lapor -> step 10');

  // =========================================================================
  // 12. Tanpa hadiah / petunjuk hadiah di mana pun; HP asli hanya untuk GM
  // =========================================================================
  for (const u of [P0, P2, A, B, C, D, E, Z, Y]) {
    const s = JSON.stringify(await view(u));
    assert(!KAPAN.test(s), 'jd_view tanpa petunjuk hadiah');
    assert(!/colHp|colMaks|"hp"|"maks"/.test(s), 'jd_view tanpa HP Colosseum');
  }
  const bocor = await H.sql(`select msg ->> 'tx' tx from game.mp_chat where msg ->> 'n' = 'Kabar Laut'`);
  assert(bocor.length >= 8 && bocor.every((x) => !KAPAN.test(x.tx) && !/\d{3,}/.test(x.tx)), 'chat dunia: tanpa hadiah dan tanpa angka');
  const gs = await gm.call('api_gmJd', ['status']);
  assert(gs.colHp === 0 && gs.colMaks === 1000 && gs.colTitik === 7 && gs.colNol === true && Number(gs.colPenyerbu) >= 5, 'status GM: HP Colosseum asli, titik, runtuh, penyerbu');
  assert(gs.gerbang && gs.gerbang.selesai === true && gs.gerbang.total === 20 && gs.gerbang.orang === 4, 'status GM: Tarik Gerbang');

  console.log('0170-jd-colosseum: LULUS');
  process.exit(0);
})().catch((e) => { console.error('GAGAL:', e && e.stack || e); process.exit(1); });
