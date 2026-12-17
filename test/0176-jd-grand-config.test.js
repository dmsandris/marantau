// Panggung Terakhir · G2 (0175): sakelar JdGrandOn dan kenop jenis peluru + bar layar/awak Jhonpeace.
// Yang dijaga: bawaan MATI (laga Bab 4 persis seperti F1), kenop lama tetap ada di jd_laga_cfg, GM bisa menyalakan lewat api_gmWar (non-GM ditolak),
// sakelar dibekukan di war_laga.jd_cfg saat laga dibuat (laga yang sudah jalan tak berubah), fungsi server tetap tertutup bagi peran publik.
// Tanpa acak, tanpa jam asli, tanpa urutan antar tes.
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const sql = (q, p) => H.sql(q, p);
  const q1 = async (q, p) => (await sql(q, p))[0];
  const cfg = (k, v) => sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const segar = () => sql(`update game.war_antre set lihat_at = now()`);
  const kapten = async (nm) => { const u = await H.user(nm); await u.call('api_createCharacter', ['Kapten ' + nm, 'merchant']); return u; };
  const c = async (k) => (await q1('select value from game.config where key = $1', [k])).value;

  const gm = await kapten('abuy'), biasa = await kapten('biasa');
  await cfg('JdOn', '1');

  // ---- config bawaan ----
  for (const [k, v] of [['JdGrandOn', '0'], ['JdRantaiDmg', '0.35'], ['JdAnggurDmg', '0.3'], ['JdAnggurKroco', '1.8'], ['JdKrocoLambat', '3'], ['JdKrocoKacau', '3'],
    ['JdLayarMaks', '6000'], ['JdLayarDetik', '8'], ['JdLayarJeda', '45'], ['JdAwakMaks', '4000'], ['JdAwakDetik', '8'], ['JdAwakJeda', '45'], ['JdAwakIsi', '0.5']]) {
    assert((await c(k)) === v, 'config bawaan ' + k + ' = ' + v + ', dapat ' + (await c(k)));
  }
  const lc = (await q1('select game.jd_laga_cfg() j')).j;
  assert(lc.grandOn === 0 && lc.layarMaks === 6000 && lc.awakMaks === 4000 && lc.rantaiDmg === 0.35 && lc.anggurDmg === 0.3 && lc.awakIsi === 0.5, 'jd_laga_cfg memuat kenop G2 bawaan: ' + JSON.stringify(lc));
  assert(lc.defKali === 0.06 && lc.lagaMaks === 25000 && lc.bossDmg === 130 && lc.sorotanDmg === 1500 && lc.selaHpMaks === 5000 && lc.ammoIsi === 0.35, 'kenop F1 tidak berubah: ' + JSON.stringify(lc));

  // ---- pagar akses ----
  for (const role of ['authenticated', 'anon']) {
    assert((await q1(`select has_function_privilege($1, 'game.jd_laga_cfg()', 'execute') x`, [role])).x === false, 'jd_laga_cfg tertutup bagi ' + role);
  }

  // ---- GM ----
  assert((await gm.call('api_gmWar', ['status'])).jdGrand === false, 'status GM: jdGrand mati bawaan');
  await H.expectError(() => biasa.call('api_gmWar', ['jdgrand', 1]), /khusus GM/);
  assert((await c('JdGrandOn')) === '0', 'non-GM tidak mengubah sakelar');
  let st = await gm.call('api_gmWar', ['jdgrand', 1]);
  assert(st.jdGrand === true && (await c('JdGrandOn')) === '1', 'GM menyalakan JdGrandOn');
  assert((await q1('select game.jd_laga_cfg() j')).j.grandOn === 1, 'jd_laga_cfg ikut menyala');

  // ---- dibekukan di laga ----
  await cfg('JdLagaOn', '1');
  await gm.call('api_war', ['antre', 'jd']); await segar();
  const uj = await gm.call('api_gmWar', ['uji', { mode: 'jd', bot: 2, hp: 30000 }]);
  const id1 = Number(uj.laga);
  assert((await q1('select jd_cfg -> $2 -> $3 v from game.war_laga where id = $1', [id1, 'cfg', 'grandOn'])).v === 1, 'laga uji membekukan grandOn=1');
  st = await gm.call('api_gmWar', ['jdgrand', 0]);
  assert(st.jdGrand === false && (await c('JdGrandOn')) === '0', 'GM mematikan JdGrandOn');
  assert((await q1('select jd_cfg -> $2 -> $3 v from game.war_laga where id = $1', [id1, 'cfg', 'grandOn'])).v === 1, 'laga yang sudah dibuat tidak berubah');
  await sql(`select game.war_batalkan($1)`, [id1]);
  await gm.call('api_war', ['antre', 'jd']); await segar();
  const id2 = Number((await gm.call('api_gmWar', ['uji', { mode: 'jd', bot: 2, hp: 30000 }])).laga);
  assert((await q1('select jd_cfg -> $2 -> $3 v from game.war_laga where id = $1', [id2, 'cfg', 'grandOn'])).v === 0, 'laga berikutnya memakai sakelar terbaru (0)');

  console.log('0176 jd-grand-config: semua pemeriksaan lulus');
  process.exit(0);
})().catch((e) => { console.error('GAGAL:', e && e.stack || e); process.exit(1); });
