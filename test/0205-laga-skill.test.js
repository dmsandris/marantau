// Laga Bebas: skill kitab kapten ikut dibawa ke laga (0205). Tanpa acak dan tanpa jam nyata.
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const sql = (q, p) => H.sql(q, p);
  const q1 = async (q, p) => (await sql(q, p))[0];
  const api = (u, ...a) => u.call('api_laga', a);
  const kapten = async (nm) => { const u = await H.user(nm); await u.call('api_createCharacter', ['Kapten ' + nm, 'merchant']); return u; };
  await sql(`select game.cfg_set('GmUsernames', 'abuy'), game.cfg_set('S5aOpen', '1'), game.cfg_set('S5cOpen', '1'), game.cfg_set('FiturPenguji', ''), game.cfg_set('AsPustakaOpen', '1'), game.cfg_set('SkDewaOpen', '1')`);
  await sql(`select set_config('app.war_tiket_secret', 'rahasia-tes', false)`);
  const gm = await kapten('abuy'), lain = await kapten('lain');
  await sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, '{"tamat":true}'::jsonb)
    on conflict (player_id, quest_id) do update set step = 70, data = '{"tamat":true}'::jsonb`, [gm.id]);
  const buku = await sql(`select book_id, skill_id, visual from game.sk_catalog where visual in ('v1','v2','v3') order by visual`);
  for (let i = 0; i < buku.length; i++) {
    await sql(`insert into game.player_books(player_id, book_id) values ($1, $2) on conflict do nothing`, [gm.id, buku[i].book_id]);
    await sql(`insert into game.sk_slot(player_id, slot, skill_id) values ($1, $2, $3)`, [gm.id, 3 - i, buku[i].skill_id]);
  }
  const bocor = (x) => /"sk"|"kitab"|sk_|bk_god/.test(JSON.stringify(x));

  for (const [k, v] of [['WbSkillOn', '1'], ['WbSkillCdKali', '2'], ['WbSkillBuka', '8'], ['WbV1Kali', '2.5'], ['WbV1Kena', '85'], ['WbV1N', '3'],
    ['WbV1Jarak', '420'], ['WbV2Detik', '4'], ['WbV3Kali', '10'], ['WbV3Jarak', '560']]) {
    assert((await q1('select value from game.config where key = $1', [k])).value === v, 'config bawaan ' + k);
  }
  for (const f of ['game.wb_sk(uuid)', 'game.wb_cfg(uuid,text)', 'game.wb_mulai(bigint)', 'game.wb_view(uuid)'])
    for (const role of ['authenticated', 'anon']) assert(!(await q1(`select has_function_privilege($1, $2, 'execute') x`, [role, f])).x, f + ' tertutup untuk ' + role);

  // pemilik melihat daftarnya (urut slot), bukan pemilik tidak menerima apa pun
  let v = await api(gm, 'status');
  assert(v.kitab && v.kitab.map((s) => s.v).join() === 'v3,v2,v1' && v.kitab.map((s) => s.i).join() === '1,2,3' && v.kitab.every((s) => s.n && s.cd >= 0), 'kitab pemilik: ' + JSON.stringify(v.kitab));
  assert(!bocor(await api(lain, 'status')), 'bukan pemilik: bersih');

  // laga uji: skill beku di cfg peserta; sebagian bot diberi contoh supaya efek lawan bisa dilihat
  v = await api(gm, 'uji', 300);
  assert(!bocor(v.ruang), 'ruang tidak memuat skill siapa pun');
  v = await api(gm, 'peran', 'penggempur', '1');
  assert(v.laga && !bocor(v.laga), 'laga dibuat tanpa membocorkan skill');
  const ps = await sql(`select slot, bot, cfg from game.war_peserta where laga = $1 order by slot`, [v.laga.id]);
  const saya = ps.find((p) => !p.bot);
  assert(saya.cfg.sk.map((s) => s.v).join() === 'v3,v2,v1' && saya.cfg.wb.skOn === 1 && saya.cfg.wb.skCdKali === 2, 'skill beku: ' + JSON.stringify(saya.cfg.sk));
  assert(ps.filter((p) => p.bot && p.cfg.sk).map((p) => p.slot + p.cfg.sk[0].v).join() === '2v2,6v1,7v1,8v3', 'contoh skill bot: ' + JSON.stringify(ps.map((p) => p.cfg.sk)));
  assert(!bocor(await api(gm, 'hasil', v.laga.id).catch(() => ({}))), 'hasil tanpa skill');

  // sakelar mati: tak ada yang membawa skill
  await sql(`select game.cfg_set('WbSkillOn', '0')`);
  assert((await q1(`select game.wb_sk($1) j`, [gm.id])).j === null && !(await q1(`select game.wb_cfg($1, 'penggempur') j`, [gm.id])).j.sk, 'WbSkillOn=0');
  console.log('0205 OK');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
