// 0125: Set Takhta Bebas (6 rupa Legenda, hadiah tamat Q22, retroaktif, nomor penamat, kd.tk, Kesaktian Set).
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const dir = path.join(__dirname, '..', 'supabase', 'migrations');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
    try { await H.db.exec(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { console.error('GAGAL: migrasi', f, e.message); process.exit(1); }
  }
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const IDS = ['layar_takhta_bebas', 'lambung_takhta', 'haluan_mahkota_retak', 'jejak_rantai_tenggelam', 'aura_lentera_dorus', 'datang_teluk_berangin'];
  const SLOT = { layar: 'layar_takhta_bebas', lambung: 'lambung_takhta', haluan: 'haluan_mahkota_retak', jejak: 'jejak_rantai_tenggelam', aura: 'aura_lentera_dorus', kedatangan: 'datang_teluk_berangin' };

  const it = await H.sql(`select id, slot, set_id, exclusive, price, rarity from game.kd_items where set_id = 'takhta_bebas' order by id`);
  ok(it.length === 6, 'enam barang set: ' + it.length);
  ok(it.every(r => r.exclusive && Number(r.price) === 0 && r.rarity === 'legenda' && SLOT[r.slot] === r.id), 'semua hadiah, Legenda, satu per slot');
  ok((await one(`select game.kd_set_name('takhta_bebas') n, game.kd_set_name('perintis_pulang') p`)).p === 'Set Perintis Pulang', 'set lama utuh');

  // idempoten: jalankan ulang tidak error, tidak menggandakan pembungkus
  await H.db.exec(fs.readFileSync(path.join(dir, '0125-takhta-bebas.sql'), 'utf8'));
  ok((await one(`select game.kd_set_name('takhta_bebas') n`)).n === 'Set Takhta Bebas', 'nama set setelah diulang');
  ok((await one(`select game.kd_set_info('api_gunung') i`)).i.length > 10, 'rantai pembungkus info tidak putus');

  const A = await H.user('tk_a'), B = await H.user('tk_b'), C = await H.user('tk_c');
  for (const u of [A, B, C]) await u.call('api_createCharacter', ['Kapten ' + u.id.slice(0, 4), 'merchant']);
  const owned = async u => (await H.sql(`select item_id from game.kd_owned where player_id = $1 and item_id = any($2)`, [u.id, IDS])).length;

  ok(await owned(A) === 0, 'belum tamat = belum punya');
  ok((await one(`select game.tk_nomor($1) n`, [A.id])).n === null, 'tanpa nomor sebelum tamat');
  ok((await one(`select game.kd_visual($1) v`, [A.id])).v === null, 'kd_visual kosong tetap null');

  // tamat berurutan: B dulu, lalu A
  for (const [u, at] of [[B, '2026-12-01 10:00+00'], [A, '2026-12-01 11:00+00']]) {
    await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 'mahkota2', 60, $2::jsonb) on conflict (player_id, quest_id) do update set data = excluded.data`, [u.id, u === A ? '{"mahkota":"ocid"}' : '{"mahkota":"hancurkan"}']);
    await H.sql(`update game.player_quests set done_at = $2::timestamptz where player_id = $1 and quest_id = 'mahkota2'`, [u.id, at]);
  }
  ok(await owned(A) === 6 && await owned(B) === 6, 'pemicu memberi 6 rupa: A=' + await owned(A));
  ok(await owned(C) === 0, 'yang belum tamat tetap kosong');
  ok((await one(`select game.tk_nomor($1) n`, [B.id])).n === 1 && (await one(`select game.tk_nomor($1) n`, [A.id])).n === 2, 'nomor penamat urut waktu tamat');

  // perubahan lain pada baris tidak memberi ulang / tidak error
  await H.sql(`update game.player_quests set step = 60 where player_id = $1 and quest_id = 'mahkota2'`, [A.id]);
  ok(await owned(A) === 6, 'tidak menggandakan');

  // retroaktif: C sudah tamat sebelum migrasi (done_at ada, belum punya) lalu migrasi dijalankan ulang
  await H.sql(`alter table game.player_quests disable trigger tk_pemicu`);
  await H.sql(`insert into game.player_quests(player_id, quest_id, step, data, done_at) values ($1, 'mahkota2', 60, '{}'::jsonb, '2026-12-01 12:00+00')`, [C.id]);
  await H.sql(`alter table game.player_quests enable trigger tk_pemicu`);
  ok(await owned(C) === 0, 'C punya nol sebelum retro');
  await H.db.exec(fs.readFileSync(path.join(dir, '0125-takhta-bebas.sql'), 'utf8'));
  ok(await owned(C) === 6, 'retroaktif memberi 6');
  ok((await one(`select game.tk_nomor($1) n`, [C.id])).n === 3, 'nomor C = 3');

  // pasang semua enam: Kesaktian Set + kd.tk
  await H.sql(`insert into game.kd_loadout(player_id, equipped) values ($1, $2::jsonb) on conflict (player_id) do update set equipped = excluded.equipped`, [A.id, JSON.stringify(SLOT)]);
  const v = (await one(`select game.kd_visual($1) v`, [A.id])).v;
  ok(v && v.tk && v.tk.n === 2 && v.tk.v === 'ocid', 'kd.tk A: ' + JSON.stringify(v && v.tk));
  ok(Array.isArray(v.sakti) && v.sakti.includes('takhta_bebas'), 'Kesaktian Set aktif: ' + JSON.stringify(v.sakti));
  ok(v.layar === 'layar_takhta_bebas' && v.haluan === 'haluan_mahkota_retak', 'slot terbaca');

  // lima dari enam = tidak ada kesaktian
  const lima = Object.assign({}, SLOT); delete lima.aura;
  await H.sql(`update game.kd_loadout set equipped = $2::jsonb where player_id = $1`, [A.id, JSON.stringify(lima)]);
  const v5 = (await one(`select game.kd_visual($1) v`, [A.id])).v;
  ok(!(v5.sakti || []).includes('takhta_bebas') && v5.tk, 'lima slot: tanpa kesaktian, tk tetap ada');

  // varian default 'hancurkan' bila data kosong; kapal tanpa rupa ini tidak membawa tk
  await H.sql(`insert into game.kd_loadout(player_id, equipped) values ($1, $2::jsonb) on conflict (player_id) do update set equipped = excluded.equipped`, [B.id, JSON.stringify({ layar: 'layar_takhta_bebas' })]);
  ok((await one(`select game.kd_visual($1) v`, [B.id])).v.tk.v === 'hancurkan', 'varian hancurkan');
  await H.sql(`insert into game.kd_loadout(player_id, equipped) values ($1, '{"layar":"layar_kawung"}'::jsonb) on conflict (player_id) do update set equipped = excluded.equipped`, [C.id]);
  ok(!(await one(`select game.kd_visual($1) v`, [C.id])).v.tk, 'rupa lain tidak membawa tk');

  // tidak bisa dibeli
  const u = await H.user('tk_d'); await u.call('api_createCharacter', ['Pembeli', 'merchant']);
  await H.sql(`update game.players set keping = 99999 where player_id = $1`, [u.id]);
  let e = null; try { await u.call('api_kedai', ['beli', 'lambung_takhta']); } catch (x) { e = x.message; }
  ok(e && !/tidak dikenal/i.test(e), 'hadiah tidak dijual: ' + e);
  ok(await owned(u) === 0, 'tidak ada yang masuk');
  console.log('0125-takhta-bebas: OK');
  process.exit(0);
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
