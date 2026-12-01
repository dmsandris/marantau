// 0118: side quest veteran (sv1-sv3): gerbang, beku S5, langkah, hadiah, titipan Syahbandar.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'supabase', 'migrations')).filter(f => f.endsWith('.sql')).sort()) {
    try { await H.db.exec(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', f), 'utf8')); } catch (e) { console.error('GAGAL: migrasi diulang', f, e.message); process.exit(1); }
  }
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const err = async (fn, re, m) => { let e = null; try { await fn(); } catch (x) { e = x.message; } ok(e && re.test(e), m + ': ' + e); };
  ok((await one(`select game.sv_ada(1) a, game.sv_ada(2) b, game.sv_ada(3) c`)).a === 8, 'sv1 8 langkah');
  const n = await one(`select game.sv_ada(2) b, game.sv_ada(3) c`); ok(n.b === 7 && n.c === 11, 'sv2 7 dan sv3 11 langkah');
  await H.sql(`select game.cfg_set('GmUsernames', 'sv_gm'), game.cfg_set('WorldStartTimestamp', (game.now_ms() - (30.5 * game.cfg_num('GameDayLengthRealMinutes', 60) * 60000)::bigint)::text)`);
  const G = await H.user('sv_gm'); await G.call('api_createCharacter', ['Juru Kisah', 'merchant']);
  const U = await H.user('sv_biasa'); await U.call('api_createCharacter', ['Biasa', 'merchant']);
  const ke = (u, c) => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [u.id, c]);
  const stok = async (u, it) => Number((await one(`select coalesce((select qty from game.inventory where player_id = $1 and item_id = $2), 0) q`, [u.id, it])).q);
  const set = (u, it, q) => H.sql(`insert into game.inventory(player_id, item_id, qty) values ($1, $2, $3) on conflict (player_id, item_id) do update set qty = $3`, [u.id, it, q]);
  const M = async n => { await H.sql(`update game.player_quests set data = data || jsonb_build_object('mg' || $2::text, 'tes') where player_id = $1 and quest_id like 'sv%' and done_at is null`, [G.id, n]); return G.call('api_sv', ['maju', n, 'ok']); };   // sesi mini game server diuji di 0121
  const titip = async (u, it) => Number((await one(`select coalesce((select jumlah from game.sv_titip where player_id = $1 and item = $2), 0) q`, [u.id, it])).q);

  // pemain biasa: tidak ada key, aksi ditolak
  await err(() => U.call('api_sv', ['maju', 1, 'ok']), /Belum ada yang menunggu/, 'pemain biasa ditolak');
  ok((await U.call('api_sv', ['status'])).sv === null, 'status null untuk pemain biasa');
  // gerbang dibuka tapi mahkota2 belum tamat: tidak ada pemicu
  await H.sql(`select game.cfg_set('Sv1Open', '1')`);
  ok((await U.call('api_sv', ['status'])).sv === null, 'tanpa mahkota2 tamat: tidak ada pemicu');
  await H.sql(`insert into game.player_quests(player_id, quest_id, step, done_at) values ($1, 'mahkota2', 60, now())`, [U.id]);
  ok((await U.call('api_sv', ['status'])).sv.q === 1, 'mahkota2 tamat + gerbang terbuka: sv1 muncul');
  await H.sql(`select game.cfg_set('Sv1Open', '0')`);
  ok((await U.call('api_sv', ['status'])).sv === null, 'gerbang tertutup: hilang');
  await H.sql(`delete from game.player_quests where player_id = $1`, [U.id]);
  // GM tanpa mode uji ditolak; dengan mode uji tetap butuh mahkota2 tamat? (mode uji membuka gerbang)
  await err(() => G.call('api_sv', ['maju', 1, 'ok']), /Belum ada yang menunggu/, 'GM tanpa mode uji ditolak');
  await G.call('api_sv', ['gm_uji', '1']);
  ok((await G.call('api_sv', ['status'])).sv.q === 1, 'mode uji membuka sv1');

  // ---------- titipan Syahbandar ----------
  await set(G, 'qi_mk_rantai', 10);
  let r = await H.sql(`select game.sv_grant($1, 'qi_mk_rantai', 3) r`, [G.id]);
  ok((await stok(G, 'qi_mk_rantai')) === 12 && (await titip(G, 'qi_mk_rantai')) === 1, '10 + 3 -> 12, titip 1');
  await H.sql(`select game.sv_grant($1, 'qi_mk_rantai', 4)`, [G.id]);
  ok((await titip(G, 'qi_mk_rantai')) === 5, 'stok penuh: 4 masuk titipan (akumulasi)');
  ok((await H.sql(`select game.sv_titip_cairkan($1) n`, [G.id]))[0].n === 0, 'tidak cair saat stok penuh');
  await H.sql(`select game.sv_grant($1, 'qi_mk_gigi', 2)`, [G.id]);
  ok((await stok(G, 'qi_mk_gigi')) === 2 && (await titip(G, 'qi_mk_gigi')) === 0, 'gigi dihitung terpisah');
  await set(G, 'qi_mk_rantai', 0);   // dipakai Warlord
  const c = await H.sql(`select game.sv_titip_cairkan($1) n`, [G.id]);
  ok(c[0].n === 5 && (await stok(G, 'qi_mk_rantai')) === 5 && (await titip(G, 'qi_mk_rantai')) === 0, 'cair semua saat ada ruang');
  ok((await H.sql(`select game.sv_titip_cairkan($1) n`, [G.id]))[0].n === 0, 'pencairan tidak ganda');
  await set(G, 'qi_mk_rantai', 11); await H.sql(`select game.sv_grant($1, 'qi_mk_rantai', 5)`, [G.id]);
  await set(G, 'qi_mk_rantai', 9); await H.sql(`select game.sv_titip_cairkan($1)`, [G.id]);
  ok((await stok(G, 'qi_mk_rantai')) === 12 && (await titip(G, 'qi_mk_rantai')) === 1, 'cair parsial tidak melewati 12');
  await H.sql(`select game.sv_titip_cairkan($1)`, [G.id]);
  await set(G, 'qi_mk_rantai', 5); await H.sql(`select game.sv_titip_cairkan($1)`, [G.id]);
  ok((await titip(G, 'qi_mk_rantai')) === 0, 'sisa titipan cair');
  await err(() => H.sql(`select game.sv_grant($1, 'besi', 1)`, [G.id]), /Bahan tidak dikenal/, 'hanya dua bahan');
  // lazy lewat getGameState
  await set(G, 'qi_mk_rantai', 12); await H.sql(`select game.sv_grant($1, 'qi_mk_rantai', 2)`, [G.id]); await set(G, 'qi_mk_rantai', 3);
  await G.call('api_getGameState', []);
  ok((await stok(G, 'qi_mk_rantai')) === 5 && (await titip(G, 'qi_mk_rantai')) === 0, 'getGameState mencairkan titipan');
  await set(G, 'qi_mk_rantai', 0); await set(G, 'qi_mk_gigi', 0);

  // ---------- alur sv1 ----------
  const nightFix = async v => H.sql(`create or replace function game.s5_malam() returns boolean language sql stable as $f$ select ${v} $f$`);
  await nightFix('true'); await ke(G, 'skitraw');
  await err(() => G.call('api_sv', ['maju', 2, 'ok']), /bergeser/, 'langkah salah ditolak');
  await err(() => G.call('api_sv', ['pilih', 1, 'x']), /Tidak ada yang harus dipilih/, 'pilih di langkah biasa ditolak');
  await M(1);
  await err(() => G.call('api_sv', ['maju', 2, 'x']), /Belum berhasil/, 'mini game tanpa ok ditolak');
  await M(2);
  await err(() => G.call('api_sv', ['maju', 3, 'ok']), /perlu dibicarakan/, 'kota salah ditolak');
  await ke(G, 'joungjava');
  for (const k of [3, 4, 5]) await M(k);
  await ke(G, 'skitraw'); await M(6); await M(7);
  // beku selama S5 aktif
  await H.sql(`insert into game.player_quests(player_id, quest_id, step) values ($1, 's5', 0)`, [G.id]);
  await err(() => G.call('api_sv', ['pilih', 8, 'cerita']), /Belum ada yang menunggu/, 'beku saat S5 aktif');
  ok((await G.call('api_sv', ['status'])).sv === null, 'view null saat beku');
  await H.sql(`update game.player_quests set done_at = now() where player_id = $1 and quest_id = 's5'`, [G.id]);
  ok((await G.call('api_sv', ['status'])).sv.step === 7, 'progres utuh setelah S5 tamat');
  await nightFix('false');
  await err(() => G.call('api_sv', ['pilih', 8, 'cerita']), /lampu dinyalakan/, 'langkah malam ditolak siang hari');
  await nightFix('true');
  await set(G, 'qi_mk_rantai', 10);
  const g0 = Number((await one(`select gold from game.players where player_id = $1`, [G.id])).gold);
  await err(() => G.call('api_sv', ['maju', 8, 'ok']), /ada di tanganmu/, 'langkah berpilihan wajib pilih');
  const e = await G.call('api_sv', ['pilih', 8, 'cerita']);
  ok(e.tamat && e.gold === 100000 && e.gelar === 'Saksi Kapal Putih', 'sv1 tamat dengan hadiah');
  ok((await stok(G, 'qi_mk_rantai')) === 12 && (await titip(G, 'qi_mk_rantai')) === 2, 'rantai 10 + 4 -> 12, titip 2');
  ok(Number((await one(`select gold from game.players where player_id = $1`, [G.id])).gold) === g0 + 100000, 'gold masuk');
  const q = await one(`select data, done_at from game.player_quests where player_id = $1 and quest_id = 'sv1'`, [G.id]);
  ok(q.done_at && q.data.pemilik === 'cerita' && q.data.gelar === 'Saksi Kapal Putih', 'pilihan dan gelar tersimpan');
  await err(() => G.call('api_sv', ['pilih', 8, 'diam']), /bergeser|selesai|perlu dibicarakan/, 'hadiah tidak bisa diulang');
  ok((await stok(G, 'qi_mk_rantai')) === 12 && (await titip(G, 'qi_mk_rantai')) === 2, 'hadiah idempoten');
  // sv2 mulai otomatis setelah sv1 tamat; syarat malam/siang
  ok((await G.call('api_sv', ['status'])).sv.q === 2, 'sv2 berikutnya');
  await H.sql(`update game.player_quests set step = 2 where player_id = $1 and quest_id = 'sv2'`, [G.id]).catch(() => { });
  await G.call('api_sv', ['gm_langkah', '2', '3']);
  await ke(G, 'toogood'); await nightFix('true');
  await err(() => G.call('api_sv', ['maju', 3, 'ok']), /matahari tinggi/, 'langkah siang ditolak malam hari');
  await nightFix('false'); await M(3);
  await nightFix('true'); await set(G, 'qi_mk_gigi', 11);
  await M(4); await G.call('api_sv', ['pilih', 5, 'lebur']);
  ok((await stok(G, 'qi_mk_gigi')) === 12 && (await titip(G, 'qi_mk_gigi')) === 3, 'gigi 11 + 4 -> 12, titip 3 (terpisah dari rantai)');
  ok((await titip(G, 'qi_mk_rantai')) === 2, 'titipan dua bahan terpisah');
  // sv3 lengkap lewat gm_langkah
  await G.call('api_sv', ['gm_langkah', '3', '11']);
  await H.sql(`update game.player_quests set done_at = now() where player_id = $1 and quest_id = 'sv2'`, [G.id]);
  await ke(G, 'paradiso');
  ok((await G.call('api_sv', ['status'])).sv.q === 3, 'sv3 aktif');
  const e3 = await M(11);
  ok(e3.tamat && e3.gelar === 'Penari Kedelapan', 'sv3 tamat');
  ok((await G.call('api_sv', ['status'])).sv === null, 'semua tamat: tidak ada yang menunggu');
  // pemain biasa tetap tak terpengaruh
  ok(!(await U.call('api_getGameState', [])).sv, 'key sv tidak ada untuk pemain biasa');
  await H.sql(`create or replace function game.s5_malam() returns boolean language sql stable as $f$ select game.fish_is_night() $f$`);
  console.log('OK 0118 sv: gerbang, beku S5, 3 quest, hadiah idempoten, titipan Syahbandar');
  process.exit(0);
})().catch(e => { console.error('GAGAL', e); process.exit(1); });
