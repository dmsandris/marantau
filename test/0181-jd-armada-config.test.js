// Panggung Terakhir · G4 (0179): sakelar JdArmadaOn dan sebelas kenop armada 20 kapal di laga Bab 4.
// Yang dijaga: bawaan MATI; kenop bawaan sama dengan core/jd.js KAL (nilai cadangan fungsi = nilai config); kenop F1/G2/G3 tak berubah;
// pagar akses fungsi; GM bisa menyalakan, non-GM ditolak; sakelar dibekukan saat laga dibuat (laga lama tak berubah, laga baru ikut sakelar);
// kenop yang dikirim ke server perang persis yang dipakai simulasi (tak ada kunci yang hilang atau nyasar).
// Tanpa acak, tanpa jam asli, tanpa urutan antar tes. Tidak ada nama skill di sini.
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const sql = (q, p) => H.sql(q, p);
  const q1 = async (q, p) => (await sql(q, p))[0];
  const cfg = (k, v) => sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const kapten = async (nm) => { const u = await H.user(nm); await u.call('api_createCharacter', ['Kapten ' + nm, 'merchant']); return u; };
  const c = async (k) => (await q1('select value from game.config where key = $1', [k])).value;

  await sql(`select game.cfg_set('GmUsernames', 'abuy'), game.cfg_set('FiturPenguji', '')`);
  await cfg('JdOn', '1');
  await sql(`select set_config('app.war_tiket_secret', $1, false)`, ['rahasia-tes-armada']);
  const gm = await kapten('abuy'), biasa = await kapten('biasa');

  // ---- config bawaan (sama dengan core/jd.js KAL) ----
  const BAWAAN = [['JdArmadaOn', '0', 'armadaOn', 0], ['JdLaksN', '3', 'laksN', 3], ['JdLaksHpKali', '1', 'laksHpKali', 1], ['JdLaksDmgKali', '1', 'laksDmgKali', 1],
    ['JdArmAwal', '9', 'armAwal', 9], ['JdArmMaks', '16', 'armMaks', 16], ['JdArmNaik', '25', 'armNaik', 25], ['JdArmIsi', '3', 'armIsi', 3],
    ['JdArmHp', '500', 'armHp', 500], ['JdArmDmg', '15', 'armDmg', 15], ['JdArmCadangan', '20', 'armCadangan', 20]];
  for (const [k, v] of BAWAAN) assert((await c(k)) === v, 'config bawaan ' + k + ' = ' + v + ', dapat ' + (await c(k)));
  const lc = (await q1('select game.jd_laga_cfg() j')).j;
  for (const [, , kj, nilai] of BAWAAN) assert(lc[kj] === nilai, 'jd_laga_cfg.' + kj + ' = ' + nilai + ', dapat ' + lc[kj]);
  assert(lc.defKali === 0.06 && lc.lagaMaks === 25000 && lc.bossDmg === 130 && lc.selaHpMaks === 5000, 'kenop F1 tak berubah');
  assert(lc.grandOn === 0 && lc.layarMaks === 6000 && lc.awakIsi === 0.5 && lc.anggurKroco === 1.8, 'kenop G2 tak berubah');
  assert(lc.skillOn === 0 && lc.v1Kali === 0.1 && lc.v2Detik === 6 && lc.v3Kali === 3 && lc.v3Lambat === 12, 'kenop G3 tak berubah');

  // ---- sama dengan batas dan bawaan di core/jd.js: kunci yang dikirim semuanya dikenal simulasi ----
  const Jd = require('../deploy/selfhost/war/core/jd.js');
  for (const [, , kj, nilai] of BAWAAN) {
    assert(Jd.KAL[kj] && Jd.KAL[kj][0] === nilai, 'bawaan core/jd.js KAL.' + kj + ' = ' + nilai + ', dapat ' + (Jd.KAL[kj] && Jd.KAL[kj][0]));
  }
  for (const kj of Object.keys(lc)) assert(kj in Jd.KAL, 'setiap kenop jd_laga_cfg dikenal simulasi: ' + kj);

  // ---- nilai cadangan di fungsi sama dengan bawaan config (dipakai bila baris config terhapus) ----
  const KUNCI = BAWAAN.map((b) => b[0]);
  const simpan = await sql(`select key, value from game.config where key = any($1)`, [KUNCI]);
  assert(simpan.length === 11, 'sebelas kunci config G4 ada: ' + simpan.length);
  await sql(`delete from game.config where key = any($1)`, [KUNCI]);
  const kosong = (await q1('select game.jd_laga_cfg() j')).j;
  for (const [, , kj] of BAWAAN) assert(kosong[kj] === lc[kj], 'nilai cadangan ' + kj + ': ' + kosong[kj] + ' vs ' + lc[kj]);
  for (const r of simpan) await cfg(r.key, r.value);

  // ---- pagar akses ----
  for (const role of ['authenticated', 'anon']) {
    assert((await q1(`select has_function_privilege($1, 'game.jd_laga_cfg()', 'execute') x`, [role])).x === false, 'jd_laga_cfg tertutup bagi ' + role);
  }

  // ---- GM ----
  assert((await gm.call('api_gmWar', ['status'])).jdArmada === false, 'status GM: jdArmada mati bawaan');
  await H.expectError(() => biasa.call('api_gmWar', ['jdarmada', 1]), /khusus GM/);
  assert((await c('JdArmadaOn')) === '0', 'non-GM tidak mengubah sakelar');
  let st = await gm.call('api_gmWar', ['jdarmada', 1]);
  assert(st.jdArmada === true && (await c('JdArmadaOn')) === '1', 'GM menyalakan JdArmadaOn');
  assert((await q1('select game.jd_laga_cfg() j')).j.armadaOn === 1, 'jd_laga_cfg ikut menyala');
  st = await gm.call('api_gmWar', ['jdarmada', 0]);
  assert(st.jdArmada === false && (await c('JdArmadaOn')) === '0', 'GM mematikan JdArmadaOn');
  assert(st.jdGrand === false && st.jdSkill === false && st.jdOn !== undefined, 'status lain tetap ada (jdGrand, jdSkill, jdOn)');
  // sakelar lama tetap bekerja
  st = await gm.call('api_gmWar', ['jdskill', 1]);
  assert(st.jdSkill === true && st.jdArmada === false, 'jdskill masih bekerja dan tak menyalakan armada');
  await gm.call('api_gmWar', ['jdskill', 0]);

  // ---- dibekukan di laga ----
  await cfg('JdLagaOn', '1'); await cfg('JdGrandOn', '1'); await cfg('JdArmadaOn', '1'); await cfg('JdArmAwal', '7');
  const antre = async (...us) => { for (const u of us) await sql(`insert into game.war_antre(player_id, mode, lihat_at) values ($1, 'jd', now()) on conflict (player_id) do update set mode = 'jd', lihat_at = now()`, [u.id]); };
  await antre(biasa);
  const id1 = Number((await gm.call('api_gmWar', ['uji', { mode: 'jd', bot: 1, hp: 30000 }])).laga);
  const jc = await q1('select jd_cfg -> $2 -> $3 v, jd_cfg -> $2 -> $4 w, jd_cfg -> $2 -> $5 x from game.war_laga where id = $1', [id1, 'cfg', 'armadaOn', 'grandOn', 'armAwal']);
  assert(jc.v === 1 && jc.w === 1 && jc.x === 7, 'laga uji membekukan armadaOn=1, grandOn=1, armAwal=7: ' + JSON.stringify(jc));
  await cfg('JdArmadaOn', '0'); await cfg('JdArmAwal', '9');
  const jc2 = await q1('select jd_cfg -> $2 -> $3 v, jd_cfg -> $2 -> $4 x from game.war_laga where id = $1', [id1, 'cfg', 'armadaOn', 'armAwal']);
  assert(jc2.v === 1 && jc2.x === 7, 'laga yang sudah dibuat tidak berubah');
  assert(!/laks|armada|gerbang/i.test(JSON.stringify(await biasa.call('api_war', ['lobi']))), 'lobi tak memuat rincian armada');
  await sql(`select game.war_batalkan($1)`, [id1]);
  // laga berikut dengan sakelar mati
  await antre(biasa);
  const id2 = Number((await gm.call('api_gmWar', ['uji', { mode: 'jd', bot: 1, hp: 30000 }])).laga);
  const jd2 = await q1('select jd_cfg -> $2 -> $3 v, jd_cfg -> $2 -> $4 x from game.war_laga where id = $1', [id2, 'cfg', 'armadaOn', 'armAwal']);
  assert(jd2.v === 0 && jd2.x === 9, 'laga berikutnya memakai sakelar dan kenop terbaru (0 dan 9)');

  console.log('0181 jd-armada-config: semua pemeriksaan lulus');
  process.exit(0);
})().catch((e) => { console.error('GAGAL:', e && e.stack || e); process.exit(1); });
