// S5 Fase C.3 (0117): Papan Tugas — antaran dan bounty.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'supabase', 'migrations')).filter(f => f.endsWith('.sql')).sort()) {
    try { await H.db.exec(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', f), 'utf8')); } catch (e) { console.error('GAGAL: migrasi diulang', f, e.message); process.exit(1); }
  }
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const tugas = await H.sql(`select jenis, count(*)::int n from game.s5_tugas group by 1 order by 1`);
  ok(tugas.length === 2 && tugas.find(x => x.jenis === 'antaran').n === 3 && tugas.find(x => x.jenis === 'bounty').n === 5, 'tabel tugas: 3 antaran + 5 bounty');
  ok(await one(`select 1 x from game.item_catalog where item_id='s5_muatan' and type='quest'`), 'item s5_muatan');
  const cfg = await one(`select game.cfg_num('S5AntaranHarian',0)::int a, game.cfg_num('S5BountyHarian',0)::int b`);
  ok(cfg.a === 4 && cfg.b === 3, 'config harian');
  // fungsi dasar ada & dilindungi
  const fn = await one(`select count(*)::int n from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='game' and p.proname in ('s5_papan','s5_papan_view','s5_papan_buka','s5_papan_simpan','s5_view_s5p','s5_act_s5p','api_resolvecombat_s5p')`);
  ok(fn.n === 7, 'fungsi papan lengkap: ' + fn.n);
  // ---------- alur pemain ----------
  const clock = f => H.sql(`select game.cfg_set('WorldStartTimestamp', (game.now_ms() - ($1::numeric * game.cfg_num('GameDayLengthRealMinutes', 60) * 60000)::bigint)::text)`, [f]);
  let HARI = 30; await clock(HARI + 0.5);
  await H.sql(`select game.cfg_set('GmUsernames', 's5p_gm'), game.cfg_set('S5MgJedaMs', '0'), game.cfg_set('S5MgPerJam', '999'), game.cfg_set('S5aOpen','1'), game.cfg_set('S5bOpen','1')`);
  const G = await H.user('s5p_gm'); await G.call('api_createCharacter', ['Juru Papan', 'merchant']);
  const ke = c => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [G.id, c]);
  const st = async () => (await G.call('api_s5', ['status'])).s5;
  const gold = async () => Number((await one(`select gold from game.players where player_id = $1`, [G.id])).gold);
  const qty = async () => Number((await one(`select coalesce((select qty from game.inventory where player_id = $1 and item_id = 's5_muatan'), 0) q`, [G.id])).q);
  const err = async (fn, re, m) => { let e = null; try { await fn(); } catch (x) { e = x.message; } ok(e && re.test(e), m + ': ' + e); };
  await G.call('api_s5', ['gm_uji', '1']);
  await G.call('api_s5', ['gm_langkah', '36']);
  await ke('s5_p2'); await H.sql(`update game.s5_state set dunia = 'seberang' where player_id = $1`, [G.id]);
  let v = await st();
  ok(v.step === 35 && v.papan && v.papan.antaran.length === 2 && v.papan.bounty.length === 5, 'papan terbuka setelah langkah 35 (p1 + p3; p4 belum): ' + JSON.stringify(v.papan && v.papan.antaran));
  // antaran
  const g0 = await gold();
  await err(() => G.call('api_s5', ['papan_ambil', 'ant_p4']), /belum terbuka/, 'tujuan belum terbuka ditolak');
  await err(() => G.call('api_s5', ['papan_antar']), /tidak membawa/, 'antar tanpa muatan');
  const cap = Number(v.papan.cap), muat = Math.max(1, Math.min(Math.floor(cap * 0.8), cap - 10));
  await H.sql(`insert into game.inventory(player_id, item_id, qty) values ($1, 'qi_mk_gigi', $2) on conflict (player_id, item_id) do update set qty = $2`, [G.id, cap - 5]);
  await err(() => G.call('api_s5', ['papan_ambil', 'ant_p1']), /belum cukup lapang/, 'palka penuh menolak');
  await H.sql(`delete from game.inventory where player_id = $1 and item_id = 'qi_mk_gigi'`, [G.id]);
  await G.call('api_s5', ['papan_ambil', 'ant_p1']);
  ok((await qty()) === muat, 'muatan masuk palka');
  await err(() => G.call('api_s5', ['papan_ambil', 'ant_p3']), /masih membawa/, 'satu antaran sekali');
  await err(() => G.call('api_s5', ['papan_antar']), /Bukan di sini/, 'antar di tempat salah');
  await G.call('api_s5', ['papan_batal']);
  ok((await qty()) === 0 && (await gold()) === g0, 'batal: muatan hilang, gold tetap');
  for (let i = 0; i < 4; i++) {
    await ke('s5_p2'); await G.call('api_s5', ['papan_ambil', 'ant_p1']);
    await ke('s5_p1'); await G.call('api_s5', ['papan_antar']);
  }
  ok((await gold()) === g0 + 4 * 90000 && (await qty()) === 0, 'empat antaran dibayar penerima');
  await ke('s5_p2');
  await err(() => G.call('api_s5', ['papan_ambil', 'ant_p1']), /sudah cukup/, 'batas harian antaran');
  await clock(HARI + 1.5);
  await G.call('api_s5', ['papan_ambil', 'ant_p3']); await G.call('api_s5', ['papan_batal']);
  // bounty
  await err(() => G.call('api_s5', ['papan_setor']), /tidak memegang/, 'setor tanpa tugas');
  await G.call('api_s5', ['papan_ambil', 'bnt_serpent']);
  await err(() => G.call('api_s5', ['papan_ambil', 'bnt_kraken']), /masih memegang/, 'satu bounty sekali');
  await err(() => G.call('api_s5', ['papan_setor']), /belum selesai/, 'setor sebelum selesai');
  const menang = async mon => {
    for (let i = 0; i < 40; i++) {
      await ke('s5_p2'); await G.call('api_setSail', ['s5_p1']);
      await H.sql(`update game.player_location set pending_encounter = (game.s5_monster_enc(player_id, $2) || '{"enemyHp": 1, "ammoRemaining": 50, "maxAmmo": 50}'::jsonb) where player_id = $1`, [G.id, mon]);
      const r = await G.call('api_resolveCombat', ['fire']);
      if (r.result === 'won') return r;
      if (r.ongoing === false) continue;
      for (let j = 0; j < 6 && r.ongoing !== false; j++) { const r2 = await G.call('api_resolveCombat', ['fire']); if (r2.result === 'won') return r2; if (r2.ongoing === false) break; }
    }
    return null;
  };
  const prog = async () => ((await st()).papan.bnt || {}).prog;
  const w1 = await menang('mn_megalodon');
  ok(w1 && (await prog()) === 0, 'monster lain tidak menambah progres');
  const w2 = await menang('mn_serpent'); ok(w2 && (await prog()) === 1 && w2.bounty && w2.bounty.prog === 1, 'menang serpent: progres 1');
  await menang('mn_serpent'); await menang('mn_serpent');
  ok((await prog()) === 3, 'progres 3');
  await menang('mn_serpent'); ok((await prog()) === 3, 'progres tidak melebihi n');
  await err(() => G.call('api_s5', ['papan_setor']), /Balai/, 'setor harus di Balai');
  await ke('s5_p2'); const g1 = await gold();
  await G.call('api_s5', ['papan_setor']);
  ok((await gold()) === g1 + 60000, 'bounty dibayar saat setor');
  await err(() => G.call('api_s5', ['papan_setor']), /tidak memegang/, 'setor ganda ditolak');
  // pemain tanpa Saga 5
  const U = await H.user('s5p_biasa'); await U.call('api_createCharacter', ['Biasa', 'merchant']);
  await err(() => U.call('api_s5', ['papan_ambil', 'ant_p1']), /belum terbuka|tidak dikenal/, 'pemain biasa ditolak');
  console.log('OK 0117 Papan: antaran (palka, batal, antar, batas harian), bounty (monster, progres, setor), pemain biasa ditolak');
  process.exit(0);
})().catch(e => { console.error('GAGAL', e); process.exit(1); });
