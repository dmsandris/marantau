// Panggung Terakhir · G6 (0183): skill menyerang kapal musuh terdekat. Sakelar JdSkTerdekat dan dua kenop pengali damage (JdV1Kapal, JdV3Kapal).
// Yang dijaga: bawaan (terdekat menyala, v1 x1, v3 x6) sama dengan core/jd.js KAL; kenop G3/G4 tak berubah; nilai cadangan fungsi = bawaan config;
// GM bisa membalik sakelar lewat api_gmWar, non-GM ditolak; sakelar dan pengali dibekukan saat laga dibuat; migrasi aman diulang.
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
  await sql(`select set_config('app.war_tiket_secret', $1, false)`, ['rahasia-tes-skill-terdekat']);
  const gm = await kapten('abuy'), biasa = await kapten('biasa');

  // ---- bawaan: sama dengan core/jd.js KAL ----
  const BAWAAN = [['JdSkTerdekat', '1', 'skTerdekat', 1], ['JdV1Kapal', '1', 'v1Kapal', 1], ['JdV3Kapal', '6', 'v3Kapal', 6]];
  for (const [k, v] of BAWAAN) assert((await c(k)) === v, 'config bawaan ' + k + ' = ' + v + ', dapat ' + (await c(k)));
  const lc = (await q1('select game.jd_laga_cfg() j')).j;
  const Jd = require('../deploy/selfhost/war/core/jd.js');
  for (const [, , kj, nilai] of BAWAAN) {
    assert(lc[kj] === nilai, 'jd_laga_cfg.' + kj + ' = ' + nilai + ', dapat ' + lc[kj]);
    assert(Jd.KAL[kj] && Jd.KAL[kj][0] === nilai, 'bawaan core/jd.js KAL.' + kj + ' = ' + nilai);
  }
  for (const kj of Object.keys(lc)) assert(kj in Jd.KAL, 'setiap kenop jd_laga_cfg dikenal simulasi: ' + kj);
  assert(lc.skillOn === 0 && lc.grandOn === 0 && lc.armadaOn === 0, 'gerbang skill, grand, armada tetap MATI bawaan');
  assert(lc.v1Kali === 0.1 && lc.v1N === 3 && lc.v1Kena === 85 && lc.v1Jarak === 480 && lc.v2Detik === 6 && lc.v3Kali === 3 && lc.v3Jarak === 650 && lc.v3Lambat === 12, 'kenop G3 tak berubah');
  assert(lc.laksN === 3 && lc.armAwal === 9 && lc.armCadangan === 20 && lc.defKali === 0.06 && lc.lagaMaks === 25000, 'kenop F1/G4 tak berubah');

  // ---- nilai cadangan di fungsi sama dengan bawaan config ----
  const KUNCI = BAWAAN.map((b) => b[0]);
  const simpan = await sql(`select key, value from game.config where key = any($1)`, [KUNCI]);
  assert(simpan.length === 3, 'tiga kunci config G6 ada: ' + simpan.length);
  await sql(`delete from game.config where key = any($1)`, [KUNCI]);
  const kosong = (await q1('select game.jd_laga_cfg() j')).j;
  for (const [, , kj, nilai] of BAWAAN) assert(kosong[kj] === nilai, 'nilai cadangan ' + kj + ': ' + kosong[kj] + ' vs ' + nilai);
  for (const r of simpan) await cfg(r.key, r.value);

  // ---- migrasi aman diulang: nilai yang sudah diubah GM tidak ditimpa ----
  await cfg('JdV3Kapal', '9');
  const fs = require('fs'), path = require('path');
  const mig = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0183-jd-skill-terdekat.sql'), 'utf8');
  await H.db.exec(mig);
  assert((await c('JdV3Kapal')) === '9', 'menjalankan migrasi lagi tidak menimpa nilai GM');
  assert((await q1('select game.jd_laga_cfg() j')).j.v3Kapal === 9, 'jd_laga_cfg membaca nilai GM');
  await cfg('JdV3Kapal', '6');

  // ---- GM ----
  assert((await gm.call('api_gmWar', ['status'])).jdSkTerdekat === true, 'status GM: jdSkTerdekat menyala bawaan');
  await H.expectError(() => biasa.call('api_gmWar', ['jdskterdekat', 0]), /khusus GM/);
  assert((await c('JdSkTerdekat')) === '1', 'non-GM tidak mengubah sakelar');
  let st = await gm.call('api_gmWar', ['jdskterdekat', 0]);
  assert(st.jdSkTerdekat === false && (await c('JdSkTerdekat')) === '0', 'GM mematikan JdSkTerdekat (kembali ke hanya Jhonpeace)');
  assert((await q1('select game.jd_laga_cfg() j')).j.skTerdekat === 0, 'jd_laga_cfg ikut mati');
  assert(st.jdSkill === false && st.jdGrand === false && st.jdArmada === false && st.jdOn !== undefined, 'status lain tetap ada');
  st = await gm.call('api_gmWar', ['jdskterdekat', 1]);
  assert(st.jdSkTerdekat === true && (await c('JdSkTerdekat')) === '1', 'GM menyalakan lagi');
  // sakelar lama tetap bekerja dan tak menyentuh yang baru
  st = await gm.call('api_gmWar', ['jdskill', 1]);
  assert(st.jdSkill === true && st.jdSkTerdekat === true, 'jdskill masih bekerja dan tak mengubah jdSkTerdekat');
  await gm.call('api_gmWar', ['jdskill', 0]);

  // ---- dibekukan di laga ----
  await cfg('JdLagaOn', '1'); await cfg('JdGrandOn', '1'); await cfg('JdSkTerdekat', '0'); await cfg('JdV1Kapal', '2');
  const antre = async (...us) => { for (const u of us) await sql(`insert into game.war_antre(player_id, mode, lihat_at) values ($1, 'jd', now()) on conflict (player_id) do update set mode = 'jd', lihat_at = now()`, [u.id]); };
  await antre(biasa);
  const id1 = Number((await gm.call('api_gmWar', ['uji', { mode: 'jd', bot: 1, hp: 30000 }])).laga);
  const jc = await q1('select jd_cfg -> $2 -> $3 v, jd_cfg -> $2 -> $4 w from game.war_laga where id = $1', [id1, 'cfg', 'skTerdekat', 'v1Kapal']);
  assert(jc.v === 0 && jc.w === 2, 'laga uji membekukan skTerdekat=0 dan v1Kapal=2: ' + JSON.stringify(jc));
  await cfg('JdSkTerdekat', '1'); await cfg('JdV1Kapal', '1');
  const jc2 = await q1('select jd_cfg -> $2 -> $3 v, jd_cfg -> $2 -> $4 w from game.war_laga where id = $1', [id1, 'cfg', 'skTerdekat', 'v1Kapal']);
  assert(jc2.v === 0 && jc2.w === 2, 'laga yang sudah dibuat tidak berubah');
  await sql(`select game.war_batalkan($1)`, [id1]);
  await antre(biasa);
  const id2 = Number((await gm.call('api_gmWar', ['uji', { mode: 'jd', bot: 1, hp: 30000 }])).laga);
  const jd2 = await q1('select jd_cfg -> $2 -> $3 v, jd_cfg -> $2 -> $4 w from game.war_laga where id = $1', [id2, 'cfg', 'skTerdekat', 'v1Kapal']);
  assert(jd2.v === 1 && jd2.w === 1, 'laga berikutnya memakai sakelar dan pengali terbaru (1 dan 1)');

  console.log('0186 jd-skill-terdekat-config: semua pemeriksaan lulus');
  process.exit(0);
})().catch((e) => { console.error('GAGAL:', e && e.stack || e); process.exit(1); });
