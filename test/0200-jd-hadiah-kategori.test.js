// Murka Jhonpeace dandy · pembagian kolam hadiah menurut empat kategori (0200): Papan, Lumbung, Colosseum, Laga.
// Tanpa acak, jam asli, atau urutan tes lain: semua nilai disiapkan lewat SQL, hasil dihitung ulang di sini dan dibandingkan dengan server.
const fs = require('fs'), path = require('path');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const sql = (q, p) => H.sql(q, p);
  const q1 = async (q, p) => (await sql(q, p))[0];
  const cfg = (k, v) => sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const c = async (k) => (await q1('select value from game.config where key = $1', [k])).value;
  const kapten = async (nm, poin, o) => {
    const u = await H.user(nm); await u.call('api_createCharacter', ['Kapten ' + nm, 'merchant']);
    await sql(`insert into game.player_quests(player_id, quest_id, step, data, started_at, updated_at) values ($1, 'jd', 2, $2::jsonb, now(), now())
      on conflict (player_id, quest_id) do update set data = excluded.data`, [u.id, JSON.stringify({ poin })]);
    await sql(`insert into game.jd_peserta(player_id, dmg_lumbung, dmg_col, kontribusi_beku, laga_dmg) values ($1, $2, $3, $4, $5)
      on conflict (player_id) do update set dmg_lumbung = excluded.dmg_lumbung, dmg_col = excluded.dmg_col, kontribusi_beku = excluded.kontribusi_beku, laga_dmg = excluded.laga_dmg`,
      [u.id, o.lum || 0, o.col || 0, o.kb || 0, o.laga || 0]);
    return u;
  };
  const skor = async () => Object.fromEntries((await sql(`select pid::text, skor::float8 s from game.jd_hadiah_skor(true)`)).map((r) => [r.pid, r.s]));
  const bagian = async (u) => { const b = await q1('select gold::text g, keping::text k from game.jd_hadiah_bagian($1)', [u.id]); return [BigInt(b.g), BigInt(b.k)]; };
  const near = (a, b) => Math.abs(a - b) < 1e-9;

  // ---- config bawaan ----
  for (const [k, v] of [['JdHadiahWPapan', '10'], ['JdHadiahWLumbung', '20'], ['JdHadiahWColosseum', '40'], ['JdHadiahWLaga', '30'], ['JdHadiahPapanCap', '70']]) assert((await c(k)) === v, k + ' bawaan');

  // ---- empat kapten; nilai dipilih agar bagian tiap kategori mudah dihitung ----
  const A = await kapten('aa', 30, { lum: 100, kb: 100, laga: 100 });          // Papan 30, tiap kategori 100
  const B = await kapten('bb', 40, { lum: 300, kb: 300, laga: 300 });          // Papan 40, tiap kategori 300
  const C = await kapten('cc', 500, { lum: 0, kb: 0, laga: 0 });               // Papan 500 dijepit 70, selebihnya 0
  const D = await kapten('dd', 0, {});                                         // tanpa nilai apa pun
  let s = await skor();
  const capC = 70, tp = 30 + 40 + capC, tl = 400, tc = 400, tg = 400;
  const harap = (vp, vl, vc, vg) => (10 * vp / tp + 20 * vl / tl + 40 * vc / tc + 30 * vg / tg) / 100;
  assert(near(s[A.id], harap(30, 100, 100, 100)), 'skor A: ' + s[A.id]);
  assert(near(s[B.id], harap(40, 300, 300, 300)), 'skor B: ' + s[B.id]);
  assert(near(s[C.id], harap(capC, 0, 0, 0)), 'skor C (Papan dijepit 70): ' + s[C.id]);
  assert(near(s[D.id] || 0, 0), 'D tanpa nilai: skor 0');
  assert(near(s[A.id] + s[B.id] + s[C.id], 1), 'skor semua kapten berjumlah 1');

  // ---- bagian kolam: lantai, Σ <= kolam, D tanpa bagian ----
  const [ga, ka] = await bagian(A), [gb, kb] = await bagian(B), [gc, kc] = await bagian(C), [gd, kd] = await bagian(D);
  assert(gd === 0n && kd === 0n, 'D tanpa bagian');
  assert(ga + gb + gc <= 30000000n && ga + gb + gc > 29999990n, 'Σ emas <= kolam dan sisa pembulatan kecil: ' + (ga + gb + gc));
  assert(ka + kb + kc <= 50000n && ka + kb + kc >= 49997n, 'Σ keping <= kolam: ' + (ka + kb + kc));
  assert(gb > ga && ga > 0n && gc > 0n, 'B (usaha terbesar) > A > 0; C dengan Papan saja tetap dapat');

  // ---- kategori kosong tidak mengambil bobot: tanpa Laga, kolam tetap terbagi penuh ----
  await sql(`update game.jd_peserta set laga_dmg = 0`);
  s = await skor();
  const h2 = (vp, vl, vc) => (10 * vp / tp + 20 * vl / tl + 40 * vc / tc) / 70;
  assert(near(s[A.id], h2(30, 100, 100)) && near(s[B.id], h2(40, 300, 300)) && near(s[C.id], h2(capC, 0, 0)), 'tanpa Laga bobotnya dibagi 70');
  assert(near(s[A.id] + s[B.id] + s[C.id], 1), 'tanpa Laga skor tetap berjumlah 1');

  // ---- bobot dari config dipakai: hanya Colosseum ----
  await cfg('JdHadiahWPapan', '0'); await cfg('JdHadiahWLumbung', '0'); await cfg('JdHadiahWLaga', '0');
  s = await skor();
  assert(near(s[A.id], 0.25) && near(s[B.id], 0.75) && near((s[C.id] || 0), 0), 'bobot hanya Colosseum: 25/75/0');
  await cfg('JdHadiahWPapan', '10'); await cfg('JdHadiahWLumbung', '20'); await cfg('JdHadiahWLaga', '30');

  // ---- jepitan Papan dari config ----
  await cfg('JdHadiahPapanCap', '30');
  s = await skor();
  assert(near(s[C.id], (10 * 30 / (30 + 30 + 30)) / 70), 'cap Papan 30 dipakai: ' + s[C.id]);
  await cfg('JdHadiahPapanCap', '70');

  // ---- pratinjau GM memuat rincian kategori ----
  const gm = await H.user('abuy'); await gm.call('api_createCharacter', ['Abuy GM', 'merchant']);
  const pr = (await gm.call('api_gmJd', ['hadiah_pratinjau'])).hadiah;
  assert(pr.bobotKategori && pr.bobotKategori.colosseum === 40 && pr.bobotKategori.laga === 30 && pr.penerima === 3, 'pratinjau: bobotKategori dan penerima: ' + JSON.stringify(pr.bobotKategori) + ' ' + pr.penerima);
  assert(pr.top[0].skorPersen !== undefined && pr.top[0].papan !== undefined && pr.sumGold <= pr.kolamGold, 'pratinjau: rincian per kapten dan Σ <= kolam');

  // ---- migrasi aman diulang dan tidak menimpa bobot hasil ubahan GM ----
  await cfg('JdHadiahWColosseum', '55');
  await H.db.exec(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0200-jd-hadiah-kategori.sql'), 'utf8'));
  assert((await c('JdHadiahWColosseum')) === '55', 'ubahan GM tidak ditimpa migrasi');
  console.log('0200-jd-hadiah-kategori: LULUS');
})().catch((e) => { console.error(e); process.exit(1); });
