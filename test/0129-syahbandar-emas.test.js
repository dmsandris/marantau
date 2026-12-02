// 0129: Set Syahbandar Emas: gerbang golongan Pinisi (gol 2), hint, set lengkap = kesaktian.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const dir = path.join(__dirname, '..', 'supabase', 'migrations');
  const run = async f => { try { await H.db.exec(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { console.error('GAGAL: migrasi', f, e.message); process.exit(1); } };
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) await run(f);
  await run('0129-syahbandar-emas.sql');   // idempoten
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  await H.sql(`update game.config set value = '1' where key = 'KedaiOpen'`);
  await H.sql(`update game.config set value = '0' where key = 'EtalaseJumlah'`);
  const A = await H.user('t_a'); await A.call('api_createCharacter', ['Kapten A', 'merchant']);
  await H.sql(`update game.players set keping = 100000 where player_id = $1`, [A.id]);
  const beli = async id => { try { await A.call('api_kedai', ['beli', id]); return null; } catch (x) { return x.message; } };
  const punya = async id => (await one(`select count(*)::int n from game.kd_owned where player_id = $1 and item_id = $2`, [A.id, id])).n === 1;
  const pasang = async id => A.call('api_kedai', ['pasang', id]);

  const W = { lambung_mahoni_emas: ['lambung', 1400], layar_brokat: ['layar', 1600], haluan_kuda_laut: ['haluan', 1400], panji_lambang_keluarga: ['panji', 1200], datang_karpet_merah: ['kedatangan', 1400] };
  const rows = await H.sql(`select id, slot, rarity, price, req from game.kd_items where set_id = 'syahbandar_emas'`);
  ok(rows.length === 5, 'lima item: ' + rows.length);
  for (const r of rows) { const w = W[r.id]; ok(w && r.slot === w[0] && Number(r.price) === w[1] && r.rarity === 'langka' && r.req.gol === 2, 'atribut ' + r.id); }
  const ids = Object.keys(W);
  // golongan 1 (Jukung): ditolak dengan petunjuk
  ok((await one(`select game.golongan($1) g`, [A.id])).g === 1, 'mulai sebagai Jukung');
  const e = await beli(ids[0]); ok(e && e.includes('Pinisi') && !(await punya(ids[0])), 'Jukung ditolak: ' + e);
  // golongan 2: Quest gala tamat (step >= 6)
  await H.sql(`insert into game.player_quests(player_id, quest_id, step) values ($1, 'gala', 6) on conflict (player_id, quest_id) do update set step = 6`, [A.id]);
  ok((await one(`select game.golongan($1) g`, [A.id])).g === 2, 'jadi Pinisi');
  for (const id of ids) ok(await beli(id) === null && await punya(id), 'beli ' + id);
  for (const id of ids) await pasang(id);
  const v = await one(`select game.kd_visual($1) v`, [A.id]);
  ok(v.v && v.v.sakti && v.v.sakti.includes('syahbandar_emas'), 'set lengkap = sakti: ' + JSON.stringify(v.v));
  console.log('0129-syahbandar-emas: OK'); process.exit(0);
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
