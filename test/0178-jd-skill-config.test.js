// Panggung Terakhir · G3 (0178): sakelar JdSkillOn dan daftar skill kitab per kapten di laga Bab 4.
// Yang dijaga: bawaan MATI; daftar skill ('sk') masuk war_peserta.cfg HANYA bila JdGrandOn=1 dan JdSkillOn=1 dan kapten berhak (kitab dimiliki + dibawa,
// tamat Saga 5, fitur dibuka); kapten lain tak punya apa pun; maksimal tiga, urut slot; kenop lama tak berubah; GM bisa menyalakan, non-GM ditolak;
// sakelar dan daftar dibekukan saat laga dibuat; respons publik (lobi, tiket, status) tak memuat id, nama, atau jeda skill siapa pun.
// Tanpa acak, tanpa jam asli, tanpa urutan antar tes. Nama skill tidak ditulis di sini: kitab dicari lewat kunci tampilan netral (v1/v2/v3).
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const sql = (q, p) => H.sql(q, p);
  const q1 = async (q, p) => (await sql(q, p))[0];
  const cfg = (k, v) => sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const kapten = async (nm) => { const u = await H.user(nm); await u.call('api_createCharacter', ['Kapten ' + nm, 'merchant']); return u; };
  const c = async (k) => (await q1('select value from game.config where key = $1', [k])).value;
  const tamat = (u) => sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, '{"tamat":true}'::jsonb)
    on conflict (player_id, quest_id) do update set step = 70, data = '{"tamat":true}'::jsonb`, [u.id]);
  const buku = async (visual) => (await q1(`select book_id, skill_id, nama from game.sk_catalog where visual = $1`, [visual]));
  const punyaBuku = (u, b) => sql(`insert into game.player_books(player_id, book_id) values ($1, $2) on conflict do nothing`, [u.id, b]);
  const pasang = (u, slot, skill) => sql(`insert into game.sk_slot(player_id, slot, skill_id) values ($1, $2, $3) on conflict (player_id, slot) do update set skill_id = excluded.skill_id`, [u.id, slot, skill]);
  const kosongkan = (u) => sql(`delete from game.sk_slot where player_id = $1`, [u.id]);
  const cfgKapten = async (u) => (await q1(`select game.jd_war_cfg($1) j`, [u.id])).j;
  const bocor = (x) => /"sk"|"v[123]"|sk_|bk_god/.test(JSON.stringify(x));

  await sql(`select game.cfg_set('GmUsernames', 'abuy'), game.cfg_set('S5aOpen', '1'), game.cfg_set('S5cOpen', '1'), game.cfg_set('FiturPenguji', ''), game.cfg_set('AsPustakaOpen', '1'), game.cfg_set('SkDewaOpen', '1')`);
  await cfg('JdOn', '1');
  await sql(`select set_config('app.war_tiket_secret', $1, false)`, ['rahasia-tes-skill']);
  const gm = await kapten('abuy'), pemilik = await kapten('pemilik'), biasa = await kapten('biasa'), belum = await kapten('belum');
  for (const u of [gm, pemilik, biasa]) await tamat(u);                      // 'belum' tidak tamat Saga 5
  const b1 = await buku('v1'), b2 = await buku('v2'), b3 = await buku('v3');
  assert(b1 && b2 && b3 && b1.book_id && b2.book_id && b3.book_id, 'katalog memuat tiga kitab berkunci v1, v2, v3');
  for (const b of [b1, b2, b3]) await punyaBuku(pemilik, b.book_id);
  for (const b of [b1, b2]) await punyaBuku(belum, b.book_id);
  await pasang(pemilik, 1, b3.skill_id); await pasang(pemilik, 2, b1.skill_id); await pasang(pemilik, 3, b2.skill_id);
  await pasang(belum, 1, b1.skill_id);

  // ---- config bawaan ----
  for (const [k, v] of [['JdSkillOn', '0'], ['JdSkillCdKali', '1'], ['JdV1Kali', '0.1'], ['JdV1Kena', '85'], ['JdV1N', '3'], ['JdV1Jarak', '480'], ['JdV1Sela', '0.4'],
    ['JdV2Detik', '6'], ['JdV3Kali', '3'], ['JdV3Jarak', '650'], ['JdV3Lambat', '12']]) {
    assert((await c(k)) === v, 'config bawaan ' + k + ' = ' + v + ', dapat ' + (await c(k)));
  }
  const lc = (await q1('select game.jd_laga_cfg() j')).j;
  assert(lc.skillOn === 0 && lc.skillCdKali === 1 && lc.v1Kali === 0.1 && lc.v1Kena === 85 && lc.v1N === 3 && lc.v1Jarak === 480 && lc.v1Sela === 0.4
    && lc.v2Detik === 6 && lc.v3Kali === 3 && lc.v3Jarak === 650 && lc.v3Lambat === 12, 'jd_laga_cfg memuat kenop G3 bawaan: ' + JSON.stringify(lc));
  assert(lc.defKali === 0.06 && lc.lagaMaks === 25000 && lc.bossDmg === 130 && lc.grandOn === 0 && lc.layarMaks === 6000 && lc.awakIsi === 0.5 && lc.selaHpMaks === 5000, 'kenop F1 dan G2 tidak berubah: ' + JSON.stringify(lc));

  // nilai cadangan di fungsi sama dengan bawaan config (dipakai bila baris config terhapus)
  const KUNCI_G3 = ['JdSkillOn', 'JdSkillCdKali', 'JdV1Kali', 'JdV1Kena', 'JdV1N', 'JdV1Jarak', 'JdV1Sela', 'JdV2Detik', 'JdV3Kali', 'JdV3Jarak', 'JdV3Lambat'];
  const simpanCfg = await sql(`select key, value from game.config where key = any($1)`, [KUNCI_G3]);
  assert(simpanCfg.length === 11, 'sebelas kunci config G3 ada: ' + simpanCfg.length);
  await sql(`delete from game.config where key = any($1)`, [KUNCI_G3]);
  const lcKosong = (await q1('select game.jd_laga_cfg() j')).j;
  for (const k of ['skillOn', 'skillCdKali', 'v1Kali', 'v1Kena', 'v1N', 'v1Jarak', 'v1Sela', 'v2Detik', 'v3Kali', 'v3Jarak', 'v3Lambat']) assert(lcKosong[k] === lc[k], 'nilai cadangan ' + k + ': ' + lcKosong[k] + ' vs bawaan config ' + lc[k]);
  for (const r of simpanCfg) await cfg(r.key, r.value);

  // ---- pagar akses ----
  for (const role of ['authenticated', 'anon']) {
    assert((await q1(`select has_function_privilege($1, 'game.jd_laga_cfg()', 'execute') x`, [role])).x === false, 'jd_laga_cfg tertutup bagi ' + role);
    assert((await q1(`select has_function_privilege($1, 'game.jd_war_cfg(uuid)', 'execute') x`, [role])).x === false, 'jd_war_cfg tertutup bagi ' + role);
  }

  // ---- daftar skill per kapten: gerbang ----
  assert(!('sk' in await cfgKapten(pemilik)), 'semua sakelar mati: tak ada sk');
  await cfg('JdSkillOn', '1');
  assert(!('sk' in await cfgKapten(pemilik)), 'JdSkillOn=1 tetapi JdGrandOn=0: tak ada sk');
  await cfg('JdSkillOn', '0'); await cfg('JdGrandOn', '1');
  assert(!('sk' in await cfgKapten(pemilik)), 'JdGrandOn=1 tetapi JdSkillOn=0: tak ada sk');
  await cfg('JdSkillOn', '1');
  const base = await cfgKapten(biasa);
  assert(base.hp > 0 && base.vmax > 0 && base.reload > 0 && base.ammo > 0 && !('sk' in base), 'kapten tanpa kitab: cfg kapal normal tanpa sk');
  const sk = (await cfgKapten(pemilik)).sk;
  assert(Array.isArray(sk) && sk.length === 3, 'pemilik: tiga skill: ' + JSON.stringify(sk));
  assert(sk[0].i === 1 && sk[0].v === 'v3' && sk[1].i === 2 && sk[1].v === 'v1' && sk[2].i === 3 && sk[2].v === 'v2', 'urut slot, kunci tampilan netral: ' + JSON.stringify(sk.map((x) => [x.i, x.v])));
  assert(sk.every((x) => typeof x.n === 'string' && x.n.length > 0 && x.n.length <= 40 && Number.isInteger(x.cd) && x.cd >= 0 && x.cd <= 300), 'nama (maks 40) dan jeda bulat 0-300');
  assert(sk[0].cd === 0, 'skill sekali pakai: jeda 0');
  assert((await cfgKapten(pemilik)).hp === base.hp, 'cfg kapal lain tak berubah oleh sk');
  assert(!('sk' in await cfgKapten(biasa)) && !('sk' in await cfgKapten(belum)), 'tanpa kitab / belum tamat Saga 5: tak ada sk (walau slot terisi)');
  // kitab yang dilepas dari rak: dikeluarkan dari daftar
  await sql(`delete from game.player_books where player_id = $1 and book_id = $2`, [pemilik.id, b1.book_id]);
  const sk2 = (await cfgKapten(pemilik)).sk;
  assert(sk2.length === 2 && sk2.every((x) => x.v !== 'v1') && sk2[0].i === 1 && sk2[1].i === 2, 'kitab tak lagi dimiliki: skill dikeluarkan dan nomor dirapatkan: ' + JSON.stringify(sk2.map((x) => [x.i, x.v])));
  await punyaBuku(pemilik, b1.book_id);
  await cfg('SkDewaOpen', '0');
  assert(!('sk' in await cfgKapten(pemilik)), 'fitur kitab ditutup: tak ada sk');
  await cfg('SkDewaOpen', '1');
  assert((await cfgKapten(pemilik)).sk.length === 3, 'fitur dibuka lagi: tiga skill');
  await cfg('JdGrandOn', '0'); await cfg('JdSkillOn', '0');

  // ---- bot tak punya skill ----
  assert(!('sk' in (await q1('select game.jd_bot_cfg() j')).j), 'bot tak membawa skill');

  // ---- GM ----
  assert((await gm.call('api_gmWar', ['status'])).jdSkill === false, 'status GM: jdSkill mati bawaan');
  await H.expectError(() => biasa.call('api_gmWar', ['jdskill', 1]), /khusus GM/);
  assert((await c('JdSkillOn')) === '0', 'non-GM tidak mengubah sakelar');
  let st = await gm.call('api_gmWar', ['jdskill', 1]);
  assert(st.jdSkill === true && (await c('JdSkillOn')) === '1', 'GM menyalakan JdSkillOn');
  assert((await q1('select game.jd_laga_cfg() j')).j.skillOn === 1, 'jd_laga_cfg ikut menyala');
  st = await gm.call('api_gmWar', ['jdskill', 0]);
  assert(st.jdSkill === false && (await c('JdSkillOn')) === '0', 'GM mematikan JdSkillOn');
  assert(st.jdGrand === false && st.jdOn !== undefined, 'status lain tetap ada');

  // ---- dibekukan di laga, dan tak bocor ke respons publik ----
  await cfg('JdLagaOn', '1'); await cfg('JdGrandOn', '1'); await cfg('JdSkillOn', '1');
  const antre = async (...us) => { for (const u of us) await sql(`insert into game.war_antre(player_id, mode, lihat_at) values ($1, 'jd', now()) on conflict (player_id) do update set mode = 'jd', lihat_at = now()`, [u.id]); };
  await antre(pemilik, biasa);
  const id1 = Number((await gm.call('api_gmWar', ['uji', { mode: 'jd', bot: 1, hp: 30000 }])).laga);
  const jc = (await q1('select jd_cfg -> $2 -> $3 v, jd_cfg -> $2 -> $4 w from game.war_laga where id = $1', [id1, 'cfg', 'skillOn', 'grandOn']));
  assert(jc.v === 1 && jc.w === 1, 'laga uji membekukan skillOn=1 dan grandOn=1');
  const ps = await sql(`select player_id, bot, cfg from game.war_peserta where laga = $1 order by slot`, [id1]);
  const dp = ps.find((p) => p.player_id === pemilik.id), db = ps.find((p) => p.player_id === biasa.id), bot = ps.find((p) => p.bot);
  assert(dp && dp.cfg.sk && dp.cfg.sk.length === 3 && dp.cfg.sk[0].v === 'v3', 'peserta pemilik membawa daftar skill beku');
  assert(db && !('sk' in db.cfg) && bot && !('sk' in bot.cfg), 'kapten lain dan bot tanpa sk');
  await cfg('JdSkillOn', '0');
  assert((await q1('select jd_cfg -> $2 -> $3 v from game.war_laga where id = $1', [id1, 'cfg', 'skillOn'])).v === 1, 'laga yang sudah dibuat tidak berubah');
  assert((await q1('select cfg -> $2 j from game.war_peserta where laga = $1 and player_id = $3', [id1, 'sk', pemilik.id])).j.length === 3, 'daftar skill beku tidak berubah');
  // respons publik: lobi, tiket, status
  for (const u of [pemilik, biasa]) {
    const lobi = await u.call('api_war', ['lobi']);
    assert(!bocor(lobi), 'lobi tak memuat skill: ' + JSON.stringify(lobi).slice(0, 200));
    const tk = await u.call('api_war', ['tiket']);
    assert(!bocor(tk) && tk.laga === id1, 'tiket tak memuat skill');
  }
  assert(!bocor(await gm.call('api_gmWar', ['status'])), 'status GM tak memuat daftar skill kapten');
  await sql(`select game.war_batalkan($1)`, [id1]);
  // laga berikut dengan sakelar mati: tanpa sk
  await antre(pemilik, biasa);
  const id2 = Number((await gm.call('api_gmWar', ['uji', { mode: 'jd', bot: 1, hp: 30000 }])).laga);
  const p2 = await sql(`select cfg from game.war_peserta where laga = $1 and not bot`, [id2]);
  assert(p2.length === 2 && p2.every((p) => !('sk' in p.cfg)), 'laga berikutnya dengan JdSkillOn=0: tak ada sk');
  assert((await q1('select jd_cfg -> $2 -> $3 v from game.war_laga where id = $1', [id2, 'cfg', 'skillOn'])).v === 0, 'laga berikutnya memakai sakelar terbaru (0)');

  console.log('0178 jd-skill-config: semua pemeriksaan lulus');
  process.exit(0);
})().catch((e) => { console.error('GAGAL:', e && e.stack || e); process.exit(1); });
