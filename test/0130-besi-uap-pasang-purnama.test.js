// 0130: Besi Uap (req mahkota, tersembunyi) + Pasang Purnama (req ikan, terkunci + hint).
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  await H.sql(`update game.config set value = '0' where key = 'KedaiTampilSemua'`);   // aturan sembunyi lama (gerbang 0216 mati); tampil semua diuji di 0216
  const dir = path.join(__dirname, '..', 'supabase', 'migrations');
  const run = async f => { try { await H.db.exec(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { console.error('GAGAL: migrasi', f, e.message); process.exit(1); } };
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) await run(f);
  await run('0130-besi-uap-pasang-purnama.sql');   // idempoten
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  await H.sql(`update game.config set value = '1' where key = 'KedaiOpen'`);
  await H.sql(`update game.config set value = '0' where key = 'EtalaseJumlah'`);
  const A = await H.user('t_a'); await A.call('api_createCharacter', ['Kapten A', 'merchant']);
  await H.sql(`update game.players set keping = 100000 where player_id = $1`, [A.id]);
  const beli = async id => { try { await A.call('api_kedai', ['beli', id]); return null; } catch (x) { return x.message; } };
  const punya = async id => (await one(`select count(*)::int n from game.kd_owned where player_id = $1 and item_id = $2`, [A.id, id])).n === 1;
  const pasang = async id => A.call('api_kedai', ['pasang', id]);

  const BU = ['lambung_pelat_keling', 'layar_kipas_tembaga', 'haluan_gigi_ombak', 'lambang_cerobong', 'datang_peluit_uap'];
  const PP = ['haluan_pari_manta', 'lambung_karang_hidup', 'layar_riak_bulan', 'aura_cincin_pasang', 'datang_pasang_naik'];
  const rows = await H.sql(`select id, set_id, rarity, price from game.kd_items where set_id in ('besi_uap','pasang_purnama')`);
  ok(rows.length === 10 && rows.every(r => r.rarity === 'agung'), 'sepuluh item agung: ' + rows.length);
  ok((await one(`select game.kd_set_name('besi_uap') n`)).n === 'Set Besi Uap Dok Karat' && (await one(`select game.kd_set_name('pasang_purnama') n`)).n === 'Set Pasang Purnama', 'nama set');
  ok((await one(`select game.kd_set_name('jati_mendung') n`)).n === 'Set Jati Mega Mendung', 'nama set lama utuh');
  const daftar = async () => (await A.call('api_kedai', ['daftar'])).kedai.items;
  // Besi Uap: tersembunyi sebelum Saga 4 tamat
  let d = await daftar(); ok(!d.some(x => BU.includes(x.id)), 'besi uap tersembunyi');
  let e = await beli(BU[0]); ok(e && !(await punya(BU[0])), 'besi uap tak bisa dibeli: ' + e);
  await H.sql(`insert into game.player_quests(player_id, quest_id, step) values ($1, 'mahkota', 40) on conflict (player_id, quest_id) do update set step = 40`, [A.id]);
  d = await daftar(); ok(BU.every(id => d.some(x => x.id === id)), 'besi uap muncul setelah tamat');
  for (const id of BU) ok(await beli(id) === null && await punya(id), 'beli ' + id);
  for (const id of BU) await A.call('api_kedai', ['pasang', id]);
  let v = await one(`select game.kd_visual($1) v`, [A.id]); ok(v.v.sakti && v.v.sakti.includes('besi_uap'), 'sakti besi_uap');
  // Pasang Purnama: terkunci + hint bila buku ikan belum lengkap
  const nTipe = Number((await one(`select count(*) n from game.mp_fish_types`)).n);
  const tipe = (await H.sql(`select id from game.mp_fish_types order by id`)).map(r => r.id);
  for (const f of tipe.slice(0, nTipe - 1)) await H.sql(`insert into game.mp_fish_book(player_id, fish_id) values ($1, $2) on conflict do nothing`, [A.id, f]);
  d = await daftar(); const k = d.find(x => x.id === PP[0]); ok(k && k.locked, 'pasang purnama terkunci: ' + JSON.stringify(k));
  e = await beli(PP[0]); ok(e && e.includes('Buku Ikan') && !(await punya(PP[0])), 'ditolak dengan hint: ' + e);
  await H.sql(`insert into game.mp_fish_book(player_id, fish_id) values ($1, $2) on conflict do nothing`, [A.id, tipe[nTipe - 1]]);
  for (const id of PP) ok(await beli(id) === null && await punya(id), 'beli ' + id);
  for (const id of PP) await A.call('api_kedai', ['pasang', id]);
  v = await one(`select game.kd_visual($1) v`, [A.id]); ok(v.v.sakti && v.v.sakti.includes('pasang_purnama'), 'sakti pasang_purnama');
  console.log('0130-besi-uap-pasang-purnama: OK'); process.exit(0);
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
