// Murka Jhonpeace dandy · Fase C · Bab 1 (0164): peserta, Papan Buruan, step 1-3.
// Tidak bergantung pada acak, jam asli, atau urutan tes lain:
//   - jam JD lewat DtClockOffset; peluang cegat dipaksa 100 lewat config; perwira dipaksa lewat JdPerwiraPaksa;
//   - pertempuran dijalankan sampai ada hasil (hasilnya pasti, jumlah ronde tidak diperiksa).
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const WIB = (s) => Date.parse(s + '+07:00');
  const at = (s) => H.sql(`update game.config set value = $1 where key = 'DtClockOffset'`, [String(WIB(s) - Date.now())]);
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const q1 = async (sql, p) => (await H.sql(sql, p))[0];
  const loc = async (id) => q1('select * from game.player_location where player_id = $1', [id]);
  const tiba = async (u, from, to) => {
    await H.sql(`update game.player_location set city_id = $2, destination_city_id = $3, depart_at = now() - interval '2 minutes',
                 arrive_at = now() - interval '1 second', pending_encounter = null where player_id = $1`, [u.id, from, to]);
    return (await u.call('api_pollVoyage', [])).voyage;
  };
  const isJd = (v) => !!(v && v.encounterPending && v.encounter && v.encounter.jd === true);
  const setTier = (id, L) => H.sql(`update game.players set ship_upgrades = jsonb_build_object('speed', jsonb_build_object('level', $2::int),
      'cargo', jsonb_build_object('level', $2::int), 'condition', jsonb_build_object('level', $2::int),
      'cannons', jsonb_build_object('level', $2::int)) where player_id = $1`, [id, L]);
  const kapten = async (nm, tier) => {
    const u = await H.user(nm); await u.call('api_createCharacter', ['Kapten ' + nm, 'merchant']);
    await H.sql('update game.players set gold = 10000 where player_id = $1', [u.id]);
    if (tier !== undefined) await setTier(u.id, tier);
    return u;
  };
  const sampai = async (u, pilih, maks = 400) => {
    for (let i = 0; i < maks; i++) {
      const enc = (await loc(u.id)).pending_encounter;
      const r = await u.call('api_resolveCombat', [pilih(enc)]);
      if (r.ongoing === false) return r;
    }
    throw new Error('pertempuran tidak selesai dalam ' + maks + ' ronde');
  };
  const tembak = (enc) => (Number(enc.ammoRemaining) > 0 ? 'fire' : 'reload');
  const sandar = (u, kota) => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, pending_encounter = null where player_id = $1`, [u.id, kota]);
  const view = async (u) => (await q1('select game.jd_view($1) j', [u.id])).j;
  const qv = async (u) => (await view(u)).q;
  const step = async (u) => Number((await q1('select game.jd_step($1) s', [u.id])).s);
  const baris = (u) => q1(`select * from game.player_quests where player_id = $1 and quest_id = 'jd'`, [u.id]);
  const menangVs = async (u, per) => {
    await cfg('JdPerwiraPaksa', per);
    await H.sql(`update game.ships set condition = game.voy_max_cond($1) where player_id = $1`, [u.id]);
    await H.sql(`delete from game.jd_cegat_hari where player_id = $1`, [u.id]);
    const v = await tiba(u, 'sunda_empire', 'joungjava');
    assert(isJd(v) && v.encounter.perwira === per, 'dicegat ' + per);
    await H.sql(`update game.player_location set pending_encounter = pending_encounter || '{"enemyHp": 1, "enemyMaxHp": 100}'::jsonb where player_id = $1`, [u.id]);
    const r = await sampai(u, tembak);
    assert(r.result === 'won', 'menang atas ' + per);
  };
  const TANPA_HADIAH = /hadiah|gold|keping|juta|panji|lentera|Colosseum|Panggung Agung|imbalan|upah/i;

  const gm = await H.user('abuy'); await gm.call('api_createCharacter', ['Abuy GM', 'merchant']);
  await cfg('JdOn', '1');
  await cfg('JdSalt', 'garam-uji');
  await cfg('JdCegatTinggi', '100'); await cfg('JdCegatRendah', '100');
  await cfg('JdCegatTier', '0:1,1:1,2:1,3:1,4:1,5:1,6:1');

  // =========================================================================
  // 1. Config bawaan
  // =========================================================================
  const c = async (k) => (await q1('select value from game.config where key = $1', [k])).value;
  assert(await c('JdBab1Jam') === '2026-12-20T12:00:00+07:00', 'JdBab1Jam bawaan');
  assert(await c('JdBab2Buka') === '2026-12-25T00:00:00+07:00', 'JdBab2Buka bawaan');
  assert(await c('JdPapanTarget') === '0:18,1:20,2:36,3:42,4:58,5:68,6:70', 'JdPapanTarget bawaan (0199)');
  await cfg('JdPapanTarget', '0:3,1:4,2:6,3:8,4:9,5:9,6:9');    // skenario berikut memakai target kecil agar tes singkat; angka bawaan dijaga 0199-jd-papan-target
  assert(await c('JdPapanPoin') === '1:1,2:2,3:3', 'JdPapanPoin bawaan');

  // =========================================================================
  // 2. Target menurut tier (config rusak -> pakai bawaan)
  // =========================================================================
  const T = await kapten('tier', 0);
  const harap = [3, 4, 6, 8, 9, 9];
  for (let L = 0; L <= 5; L++) {
    await setTier(T.id, L);
    const t = Number((await q1('select game.jd_papan_target($1) t', [T.id])).t);
    assert(t === harap[L], 'target tier ' + L + ' = ' + harap[L] + ' (dapat ' + t + ')');
  }
  await cfg('JdPapanTarget', 'rusak!!');
  await setTier(T.id, 2);
  assert(Number((await q1('select game.jd_papan_target($1) t', [T.id])).t) === 6, 'config rusak: pakai bawaan');
  await cfg('JdPapanTarget', '0:3,1:4,2:6,3:8,4:9,5:9,6:9');

  // =========================================================================
  // 3. Tombol 1.1 "Dengar kabar dari utara": jam, fase, kota, pelayaran
  // =========================================================================
  const A = await kapten('peserta', 0);
  await sandar(A, 'sunda_empire');
  await at('2026-12-11T12:00:00');
  await H.expectError(() => A.call('api_jd', ['mulai']), /Belum ada kabar/);       // fase off
  await at('2026-12-12T12:00:00');
  await H.expectError(() => A.call('api_jd', ['mulai']), /Belum ada kabar/);       // gosip
  await at('2026-12-20T11:00:00');
  assert((await q1('select game.jd_fase() f')).f === 'cegat1', 'fase cegat1 sejak JdMulai');
  assert((await qv(A)).boleh === false && (await qv(A)).peserta === false && (await qv(A)).step === 0, 'sebelum JdBab1Jam: belum boleh');
  await H.expectError(() => A.call('api_jd', ['mulai']), /Belum ada kabar/);       // sebelum JdBab1Jam
  assert((await step(A)) === 0 && !(await baris(A)), 'tak ada baris quest');
  await at('2026-12-20T12:01:00');
  assert((await qv(A)).boleh === true, 'sesudah JdBab1Jam: boleh');
  await sandar(A, 'rm_kabut');
  await H.expectError(() => A.call('api_jd', ['mulai']), /Aksi tidak dikenal/);    // bukan kota gubernur / ketua balai
  await H.sql(`update game.player_location set city_id = 'sunda_empire', destination_city_id = 'joungjava' where player_id = $1`, [A.id]);
  await H.expectError(() => A.call('api_jd', ['mulai']), /Merapatlah dulu/);       // di tengah laut
  await sandar(A, 'sunda_empire');
  await H.expectError(() => A.call('api_jd', ['ngawur']), /Aksi tidak dikenal/);
  await cfg('JdOn', '0');
  await H.expectError(() => A.call('api_jd', ['mulai']), /Belum ada kabar/);       // JdOn=0
  await cfg('JdOn', '1');
  let r = await A.call('api_jd', ['mulai']);
  assert(r.ok === true && r.q.peserta === true && r.q.step === 1 && r.q.poin === 0 && r.q.target === 3, 'mulai: peserta step 1, poin 0/3');
  assert((await q1('select game.jd_peserta_ya($1) y', [A.id])).y === true, 'jd_peserta_ya (kait Fase B) true');
  const b0 = await baris(A);
  assert(b0.step === 1 && Number(b0.data.t11) > 0 && b0.data.poin === 0, 'baris quest tercatat');
  r = await A.call('api_jd', ['mulai']);                                            // idempoten
  assert(r.q.step === 1 && (await baris(A)).data.t11 === b0.data.t11, 'mulai ulang tidak mengubah apa pun');

  // tiap ketua balai & gubernur boleh menjadi pintu masuk
  for (const kota of ['sunda_empire', 'joungjava', 'bjorneo', 'skitraw', 'toogood', 'ikn', 'paradiso', 'marie_regal',
                      'gading_island', 'otoland', 'empeer_depeer', 'freeyork', 'karang_garam', 'sowtour']) {
    assert((await q1('select game.jd_kota_bab1($1) k', [kota])).k === true, 'kota Bab 1: ' + kota);
  }
  assert((await q1(`select game.jd_kota_bab1('rm_kabut') k`)).k === false, 'kota non-Bab 1');
  const E = await kapten('ketuabalai', 0);
  await sandar(E, 'otoland');
  assert((await E.call('api_jd', ['mulai'])).q.step === 1, 'ketua balai Otoland: mulai');

  // =========================================================================
  // 4. Papan Buruan: poin per perwira, hanya peserta, hanya menang
  // =========================================================================
  await at('2026-12-21T12:00:00');
  // bukan peserta: menang tidak mencatat apa pun
  const N = await kapten('bukanpeserta', 0);
  await menangVs(N, 'tr');
  assert(!(await baris(N)) && (await step(N)) === 0, 'bukan peserta: tak ada baris, tak ada poin');
  assert(!(await qv(N)).peserta && (await qv(N)).poin === undefined && (await qv(N)).target === undefined, 'bukan peserta: view tanpa poin/target');

  // peserta: GS = 1 poin
  await menangVs(A, 'gs');
  let bq = await baris(A);
  assert(bq.data.poin === 1 && bq.data.menang.gs === 1 && bq.step === 1, 'GS: +1 poin');
  assert((await qv(A)).poin === 1 && (await qv(A)).target === 3, 'view: 1 dari 3');
  // kalah (tenggelam) tidak menambah poin
  await cfg('JdPerwiraPaksa', 'gs');
  await H.sql(`delete from game.jd_cegat_hari where player_id = $1`, [A.id]);
  const vKalah = await tiba(A, 'sunda_empire', 'joungjava');
  assert(isJd(vKalah) && vKalah.encounter.perwira === 'gs', 'kalah: dicegat gs, pagar harian bersih: ' + JSON.stringify((await q1('select game.jd_hilang_hari($1) h, game.jd_pagar($1) p', [A.id]))));
  await H.sql(`update game.player_location set pending_encounter = pending_encounter || '{"enemyHp": 1000000, "enemyMaxHp": 1000000}'::jsonb where player_id = $1`, [A.id]);
  await H.sql(`update game.ships set condition = 1 where player_id = $1`, [A.id]);
  // [FLAKY-11] diperbaiki: serangan balasan perwira berkisar 0,7 sampai 1,3 kali, jadi kerugian dari menangVs di atas kadang sudah
  // menyentuh pagar harian (jd_cukup = true) dan cegat tidak muncul sama sekali ("Tidak ada pertempuran..."). Pagar direset sebelum tiba dan cegatnya diperiksa.
  r = await sampai(A, () => 'reload');
  assert(r.result === 'sunk', 'kalah: sunk');
  bq = await baris(A);
  assert(bq.data.poin === 1 && bq.step === 1, 'kalah: poin tetap 1');
  // MR = 2 poin -> 3 dari 3 -> step 2
  await menangVs(A, 'mr');
  bq = await baris(A);
  assert(bq.data.poin === 3 && bq.data.menang.mr === 1 && bq.data.menang.gs === 1, 'MR: +2 poin (3)');
  assert(bq.step === 2 && Number(bq.data.t12) > 0, 'poin >= target: step 2 (1.2 tuntas)');
  assert((await qv(A)).step === 2 && (await qv(A)).poin === 3, 'view: step 2, 3 dari 3');
  // sesudah tuntas poin boleh bertambah (TR = 3), tetapi view dipotong di target
  await menangVs(A, 'tr');
  bq = await baris(A);
  assert(bq.data.poin === 6 && bq.data.menang.tr === 1 && bq.step === 2, 'TR: +3 poin, tetap step 2');
  assert((await qv(A)).poin === 3 && (await qv(A)).target === 3, 'view dipotong di target');

  // target mengikuti tier: tier 2 butuh 6 poin (TR 3 + TR 3)
  const B = await kapten('tier2', 2);
  await sandar(B, 'ikn');
  r = await B.call('api_jd', ['mulai']);
  assert(r.q.target === 6 && r.q.step === 1, 'tier 2: target 6');
  await menangVs(B, 'tr');
  assert((await baris(B)).step === 1 && (await qv(B)).poin === 3, 'tier 2: 3 dari 6, masih step 1');
  await menangVs(B, 'tr');
  assert((await baris(B)).step === 2 && (await qv(B)).poin === 6, 'tier 2: 6 dari 6, step 2');

  // =========================================================================
  // 5. Kartu 1.3 ("dengar"): hanya sesudah Papan Buruan tuntas, di kota Bab 1, dermaga
  // =========================================================================
  const D = await kapten('belumtuntas', 0);
  await sandar(D, 'skitraw');
  await H.expectError(() => D.call('api_jd', ['dengar']), /Aksi tidak dikenal/);   // belum peserta
  await D.call('api_jd', ['mulai']);
  await H.expectError(() => D.call('api_jd', ['dengar']), /Papan Buruan belum tuntas/);
  assert((await step(D)) === 1, 'dengar sebelum tuntas: step tetap 1');

  await sandar(A, 'rm_kabut');
  await H.expectError(() => A.call('api_jd', ['dengar']), /Aksi tidak dikenal/);   // bukan kota Bab 1
  await H.sql(`update game.player_location set city_id = 'joungjava', destination_city_id = 'sunda_empire' where player_id = $1`, [A.id]);
  await H.expectError(() => A.call('api_jd', ['dengar']), /Merapatlah dulu/);
  await sandar(A, 'joungjava');
  r = await A.call('api_jd', ['dengar']);
  assert(r.ok === true && r.q.step === 3, 'dengar: step 3');
  const t13 = (await baris(A)).data.t13;
  assert(Number(t13) > 0, 't13 tercatat');
  r = await A.call('api_jd', ['dengar']);
  assert(r.q.step === 3 && (await baris(A)).data.t13 === t13, 'dengar ulang: idempoten');
  await A.call('api_jd', ['mulai']);
  assert((await step(A)) === 3, 'mulai ulang tidak menurunkan step');

  // menang lagi sesudah step 3 tidak menurunkan / mengubah step
  await menangVs(A, 'gs');
  assert((await step(A)) === 3, 'step 3 tetap sesudah menang lagi');

  // =========================================================================
  // 6. Bab 2 terbuka JdBab2Buka (25 Des 00.00); fase tenang tetap menampilkan keadaan quest
  // =========================================================================
  await at('2026-12-24T23:00:00');
  assert((await qv(A)).bab2 === false, '24 Des 23.00: Bab 2 belum terbuka');
  await at('2026-12-25T00:01:00');
  assert((await view(A)).fase === 'tenang' && (await qv(A)).bab2 === true && (await qv(A)).step === 3, '25 Des: Bab 2 terbuka, step 3');

  // =========================================================================
  // 7. Fase gosip & JdOn=0: tanpa blok quest; peserta lama tidak bocor
  // =========================================================================
  await at('2026-12-13T12:00:00');
  assert((await view(A)).fase === 'gosipA' && (await view(A)).q === undefined, 'gosip: tanpa blok q');
  await at('2026-12-21T12:00:00');
  await cfg('JdOn', '0');
  assert((await view(A)) === null, 'JdOn=0: jd_view null');
  await H.expectError(() => A.call('api_jd', ['dengar']), /Belum ada kabar/);
  await cfg('JdOn', '1');

  // =========================================================================
  // 8. Tanpa hadiah / petunjuk hadiah di mana pun di bab ini
  // =========================================================================
  for (const u of [A, B, D, N]) {
    const j = JSON.stringify((await view(u)));
    assert(!TANPA_HADIAH.test(j), 'jd_view tanpa petunjuk hadiah: ' + j);
  }
  for (const [u, a] of [[A, ['status']], [D, ['mulai']], [A, ['dengar']]]) {
    const j = JSON.stringify(await u.call('api_jd', a));
    assert(!TANPA_HADIAH.test(j), 'api_jd tanpa petunjuk hadiah: ' + j);
  }
  const bocor = await H.sql(`select channel from game.mp_chat where msg::text ~* 'hadiah|keping|juta'`);
  assert(bocor.length === 0, 'chat dunia tanpa teks hadiah');

  console.log('0164-jd-quest: LULUS');
  process.exit(0);
})().catch(e => { console.error('GAGAL:', e && e.stack || e); process.exit(1); });
