// 0131: Bandar Ungu Mutiara: gerbang 60 ronde settled di >=3 meja, state memuat tamu, set lengkap = sakti.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const dir = path.join(__dirname, '..', 'supabase', 'migrations');
  const run = async f => { try { await H.db.exec(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { console.error('GAGAL: migrasi', f, e.message); process.exit(1); } };
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) await run(f);
  await run('0131-bandar-ungu-mutiara.sql');   // idempoten
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  await H.sql(`update game.config set value = '1' where key = 'KedaiOpen'`);
  await H.sql(`update game.config set value = '0' where key = 'EtalaseJumlah'`);
  const A = await H.user('t_a'); await A.call('api_createCharacter', ['Kapten A', 'merchant']);
  await H.sql(`update game.players set keping = 100000 where player_id = $1`, [A.id]);
  const beli = async id => { try { await A.call('api_kedai', ['beli', id]); return null; } catch (x) { return x.message; } };
  const punya = async id => (await one(`select count(*)::int n from game.kd_owned where player_id = $1 and item_id = $2`, [A.id, id])).n === 1;
  const pasang = async id => A.call('api_kedai', ['pasang', id]);

  const ids = ['layar_wajik_sekop', 'lambung_meja_beludru', 'aura_kartu_orbit', 'lambang_dadu_melayang', 'jejak_kilau_kasino', 'datang_kocokan'];
  const harga = { layar_wajik_sekop: [1800, 'agung'], lambung_meja_beludru: [1800, 'agung'], aura_kartu_orbit: [3000, 'legenda'], lambang_dadu_melayang: [2000, 'agung'], jejak_kilau_kasino: [1200, 'agung'], datang_kocokan: [1400, 'agung'] };
  const rows = await H.sql(`select id, price, rarity, req from game.kd_items where set_id = 'bandar_ungu'`);
  ok(rows.length === 6, 'enam item'); for (const r of rows) ok(Number(r.price) === harga[r.id][0] && r.rarity === harga[r.id][1] && r.req.kasino === true, 'atribut ' + r.id);
  const ronde = async (tipe, n, status) => H.sql(`insert into game.kasino_round(player_id, ks_day, game_day, game_type, gold_before, bet_amount, payout_amount, net_delta, edge_applied, client_nonce, status)
      select $1, current_date, 1, $2, 1000, 100, case when g % 2 = 0 then 200 else 0 end, case when g % 2 = 0 then 100 else -100 end, 0.03, 'nonce-' || $2 || '-' || g || '-' || $3, $3 from generate_series(1, $4) g`, [A.id, tipe, status, n]);
  const tamu = async () => (await one(`select game.tj_kasino($1) t`, [A.id])).t;
  ok((await tamu()).ronde === 0, 'awal 0 ronde');
  let e = await beli(ids[0]); ok(e && e.includes('Kasino Mutiara') && !(await punya(ids[0])), 'ditolak dengan hint: ' + e);
  await ronde('dadu', 40, 'settled'); await ronde('roulette', 30, 'settled');   // 70 ronde, 2 meja
  ok(!(await one(`select game.tj_kasino_ok($1) k`, [A.id])).k, '70 ronde di 2 meja: belum');
  await ronde('slot', 5, 'expired'); await ronde('slot', 1, 'active');   // bukan settled: tidak dihitung
  ok((await tamu()).meja === 2, 'expired/active tidak dihitung: ' + JSON.stringify(await tamu()));
  await ronde('slot', 1, 'settled');
  ok((await tamu()).meja === 3 && (await one(`select game.tj_kasino_ok($1) k`, [A.id])).k, '71 ronde di 3 meja: lolos');
  // ambang ronde: 59 settled di 3 meja belum cukup
  const B = await H.user('t_b'); await B.call('api_createCharacter', ['Kapten B', 'merchant']);
  await H.sql(`insert into game.kasino_round(player_id, ks_day, game_day, game_type, gold_before, bet_amount, edge_applied, client_nonce, status)
     select $1, current_date, 1, (array['dadu','roulette','blackjack'])[1 + g % 3], 1000, 100, 0.03, 'nb-' || g, 'settled' from generate_series(1, 59) g`, [B.id]);
  ok(!(await one(`select game.tj_kasino_ok($1) k`, [B.id])).k, '59 ronde: belum');
  await H.sql(`update game.players set keping = 100000 where player_id = $1`, [A.id]);
  for (const id of ids) ok(await beli(id) === null && await punya(id), 'beli ' + id);
  for (const id of ids) await A.call('api_kedai', ['pasang', id]);
  const v = await one(`select game.kd_visual($1) v`, [A.id]); ok(v.v.sakti && v.v.sakti.includes('bandar_ungu'), 'set lengkap = sakti');
  // status panel kasino memuat tamu; getGameState tetap hanya {on:true}
  await H.sql(`select game.cfg_set('KasinoOpen', '1')`);
  const st = await one(`select game.ks_status($1) s`, [A.id]); ok(st.s && st.s.tamu && st.s.tamu.ronde >= 70 && st.s.tamu.meja === 3, 'status: ' + JSON.stringify(st.s && st.s.tamu));
  console.log('0131-bandar-ungu-mutiara: OK'); process.exit(0);
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
