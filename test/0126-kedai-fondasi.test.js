// 0126: fondasi Kedai lanjutan: kd_loadout.opts, kunci syarat baru (gol, ikan, obor, kasino, selat), hint, idempoten.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const dir = path.join(__dirname, '..', 'supabase', 'migrations');
  const run = async f => { try { await H.db.exec(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { console.error('GAGAL: migrasi', f, e.message); process.exit(1); } };
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) await run(f);
  const one = async (q, p) => (await H.sql(q, p || []))[0];

  ok((await one(`select count(*)::int n from information_schema.columns where table_schema = 'game' and table_name = 'kd_loadout' and column_name = 'opts'`)).n === 1, 'kolom opts ada');

  // idempoten: ulang tanpa error dan tanpa rekursi
  await run('0126-kedai-fondasi.sql'); await run('0126-kedai-fondasi.sql');

  await H.sql(`update game.config set value = '1' where key = 'KedaiOpen'`);
  const A = await H.user('kf_a'); await A.call('api_createCharacter', ['Kapten A', 'merchant']);
  const B = await H.user('kf_b'); await B.call('api_createCharacter', ['Kapten B', 'merchant']);
  await H.sql(`update game.players set keping = 999999 where player_id = any($1)`, [[A.id, B.id]]);

  // barang uji dengan tiap kunci
  const K = [['uji_gol', { gol: 2, hint: 'Untuk saudagar golongan Pinisi ke atas.' }], ['uji_ikan', { ikan: true, hint: 'Lengkapi Buku Ikan.' }],
    ['uji_obor', { obor: true, hint: 'Untuk Juara Turnamen Obor.' }], ['uji_kasino', { kasino: true, hint: 'Untuk Tamu Kasino.' }],
    ['uji_selat', { selat: true, hint: 'Untuk Juara Selat.' }], ['uji_polos', null]];
  for (const [id, req] of K) {
    await H.sql(`insert into game.kd_items(id, rak, slot, set_id, name, rarity, price, info, tokoh, req, exclusive, active, sort) values ($1, 'rupa', 'jejak', null, $1, 'biasa', 1000, 'uji', null, $2::jsonb, false, true, 999)
      on conflict (id) do update set req = excluded.req`, [id, req ? JSON.stringify(req) : null]);
  }
  const reqOk = async (u, id) => (await one(`select game.kd_req_ok($1, $2) v`, [u.id, id])).v;
  const beli = async (u, id) => { try { await u.call('api_kedai', ['beli', id]); return null; } catch (x) { return x.message; } };

  // gol: Jukung ditolak, Pinisi diterima
  ok(await reqOk(A, 'uji_gol') === false, 'golongan 1 belum');
  let e = await beli(A, 'uji_gol'); ok(e && e.includes('golongan Pinisi'), 'pesan memakai hint: ' + e);
  await H.sql(`insert into game.player_quests(player_id, quest_id, step) values ($1, 'gala', 6) on conflict (player_id, quest_id) do update set step = 6`, [A.id]);
  ok(await reqOk(A, 'uji_gol') === true, 'golongan 2 lolos');
  ok(await beli(A, 'uji_gol') === null, 'beli golongan 2 berhasil');
  ok((await one(`select count(*)::int n from game.kd_owned where player_id = $1 and item_id = 'uji_gol'`, [A.id])).n === 1, 'masuk milik');

  // ikan: 13 dari N belum, N lengkap lolos
  const tot = (await one(`select count(*)::int n from game.mp_fish_types`)).n;
  const ikan = (await H.sql(`select id from game.mp_fish_types order by id`)).map(r => r.id);
  for (const f of ikan.slice(0, tot - 1)) await H.sql(`insert into game.mp_fish_book(player_id, fish_id, n, best_kg, best_gold) values ($1, $2, 1, 1, 1)`, [A.id, f]);
  ok(await reqOk(A, 'uji_ikan') === false, 'buku ikan ' + (tot - 1) + '/' + tot + ' belum');
  await H.sql(`insert into game.mp_fish_book(player_id, fish_id, n, best_kg, best_gold) values ($1, $2, 1, 1, 1)`, [A.id, ikan[tot - 1]]);
  ok(await reqOk(A, 'uji_ikan') === true, 'buku ikan lengkap lolos');

  // obor: langkah 29 (belum tamat) vs 30
  await H.sql(`insert into game.player_quests(player_id, quest_id, step) values ($1, 'mahkota', 29) on conflict (player_id, quest_id) do update set step = 29`, [A.id]);
  ok(await reqOk(A, 'uji_obor') === false, 'langkah 29 belum');
  await H.sql(`update game.player_quests set step = 30 where player_id = $1 and quest_id = 'mahkota'`, [A.id]);
  ok(await reqOk(A, 'uji_obor') === true, 'langkah 30 lolos');

  // kasino/selat: penampung false sampai batch 5/6
  ok(await reqOk(A, 'uji_kasino') === false && await reqOk(A, 'uji_selat') === false, 'kasino dan selat belum aktif (penampung)');
  e = await beli(A, 'uji_kasino'); ok(e && e.includes('Tamu Kasino'), 'pesan kasino: ' + e);

  // barang tanpa syarat tetap bisa dibeli; barang lama (kisah, mahkota, pasir) tidak berubah
  ok(await reqOk(B, 'uji_polos') === true && await beli(B, 'uji_polos') === null, 'tanpa req bisa dibeli');
  const lama = await H.sql(`select id from game.kd_items where req is not null and not (req ?| array['gol','ikan','obor','kasino','selat']) and id not like 'uji_%' limit 25`);
  ok(lama.length > 0, 'ada barang bersyarat lama');
  for (const r of lama) { const v = await reqOk(B, r.id); ok(v === true || v === false, 'barang lama tetap dihitung: ' + r.id); }
  const kisah = await one(`select id from game.kd_items where req ? 'kisah' limit 1`);
  if (kisah) { e = await beli(B, kisah.id); ok(e && /Kisah Lapau/.test(e), 'pesan Kisah Lapau lama utuh: ' + e); }

  // kd_list: barang terkunci tetap muncul membawa hint di req
  const L = (await B.call('api_kedai', ['daftar'])).kedai.items.find(x => x.id === 'uji_gol');
  ok(L && L.locked === true && L.req.hint, 'kd_list: terkunci + hint terbawa');
  console.log('0126-kedai-fondasi: OK');
  process.exit(0);
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
