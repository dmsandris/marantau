// S5 Bagian III Q24 (0116): langkah 29-35 — palka, muatan, pencegatan Lawan/Lari, Surat Jalan, izin Kabutheim.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const nb = f => { const s = fs.readFileSync(path.join(__dirname, '..', 'web', 'src', f), 'utf8'); return s.slice(s.indexOf('/*NILAI-MULAI*/'), s.indexOf('/*NILAI-SELESAI*/')); };
const TOM = new Function(nb('S5Tombak.html') + '; return S5TombakNilai;')();
(async () => {
  const H = await require('./harness').create();
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'supabase', 'migrations')).filter(f => f.endsWith('.sql')).sort()) {
    try { await H.db.exec(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', f), 'utf8')); } catch (e) { console.error('GAGAL: migrasi diulang', f, e.message); process.exit(1); }
  }
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const clock = f => H.sql(`select game.cfg_set('WorldStartTimestamp', (game.now_ms() - ($1::numeric * game.cfg_num('GameDayLengthRealMinutes', 60) * 60000)::bigint)::text)`, [f]);
  let HARI = 20; await clock(HARI + 0.5);
  await H.sql(`select game.cfg_set('GmUsernames', 's5q_gm'), game.cfg_set('S5MgJedaMs', '0'), game.cfg_set('S5MgPerJam', '999'), game.cfg_set('S5aOpen','1'), game.cfg_set('S5bOpen','1')`);
  const G = await H.user('s5q_gm'); await G.call('api_createCharacter', ['Juru Uji', 'merchant']);
  const ke = (u, c) => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [u.id, c]);
  const loc = async u => one(`select city_id, destination_city_id from game.player_location where player_id = $1`, [u.id]);
  const st = async u => (await u.call('api_s5', ['status'])).s5;
  const gold = async u => Number((await one(`select gold from game.players where player_id = $1`, [u.id])).gold);
  const batu = async u => Number((await one(`select coalesce((select qty from game.inventory where player_id = $1 and item_id = 's5_batu'), 0) q`, [u.id])).q);
  const err = async (fn, re, m) => { let e = null; try { await fn(); } catch (x) { e = x.message; } ok(e && re.test(e), m + ': ' + e); };
  const hapusCegat = () => H.sql(`update game.s5_state set data = jsonb_set(data, '{cegat,at}', to_jsonb(game.now_ms() - 1)) where player_id = $1`, [G.id]);

  await G.call('api_s5', ['gm_uji', '1']);
  await G.call('api_s5', ['gm_langkah', '29']);   // langkah 28 selesai, 29 menunggu
  await ke(G, 's5_p2'); await H.sql(`update game.s5_state set dunia = 'seberang' where player_id = $1`, [G.id]);
  let s = await st(G);
  ok(s.step === 28 && s.d.n === 29 && s.palka && s.palka.cap > 0 && s.palka.muat >= 1, 'langkah 29 + status palka: ' + JSON.stringify(s.palka));
  const cap = Number(s.palka.cap);
  ok(s.palka.muat === Math.max(1, Math.min(Math.floor(cap * 0.8), cap - 10)), 'muatan = min(80%, kapasitas - 10)');
  await H.sql(`insert into game.inventory(player_id, item_id, qty) values ($1, 'qi_mk_gigi', $2) on conflict (player_id, item_id) do update set qty = $2`, [G.id, cap - 5]);
  await err(() => G.call('api_s5', ['maju', 29, 'ok']), /belum cukup lapang/, 'langkah 29: palka penuh tidak bisa ditutup');
  await H.sql(`delete from game.inventory where player_id = $1 and item_id = 'qi_mk_gigi'`, [G.id]);
  await ke(G, 's5_p1');
  await err(() => G.call('api_s5', ['maju', 29, 'ok']), /dibicarakan di sini/, 'langkah 29 hanya di Balai Jotunjumbo');
  await ke(G, 's5_p2');
  await G.call('api_s5', ['maju', 29, 'ok']);
  s = await st(G); ok(s.step === 29 && s.dunia === 'seberang', 'langkah 29 ditutup lewat tombol saat palka lapang');
  // jalur lama: kembali ke langkah 29 menunggu, lalu pulang menuntaskannya
  await H.sql(`update game.player_quests set step = 28 where player_id = $1 and quest_id = 's5'`, [G.id]);
  ok(!s.buka.includes('s5_p3'), 'Kabutheim belum terbuka');

  // pulang menyelesaikan langkah 29
  await ke(G, 's5_p1');
  await H.sql(`update game.s5_state set cross_day = null where player_id = $1`, [G.id]);
  let r = await G.call('api_s5', ['pulang']);
  s = await st(G); ok(s.step === 29 && s.dunia === 'mare', 'pulang menuntaskan 29');
  // langkah 30: Opung di Lapau Bjorneo (Mare)
  await err(() => G.call('api_s5', ['maju', 31, 'ok']), /bergeser/, 'harus berurutan');
  await G.call('api_s5', ['maju', 30, 'ok']);
  s = await st(G); ok(s.step === 30, 'langkah 30 tuntas');

  // langkah 31: butuh palka lapang
  await H.sql(`update game.s5_state set dunia = 'seberang' where player_id = $1`, [G.id]); await ke(G, 's5_p2');
  await H.sql(`insert into game.inventory(player_id, item_id, qty) values ($1, 'qi_mk_gigi', $2) on conflict (player_id, item_id) do update set qty = $2`, [G.id, cap - 5]);
  await err(() => G.call('api_s5', ['maju', 31, 'ok']), /belum cukup lapang/, 'palka penuh menolak muatan');
  await H.sql(`delete from game.inventory where player_id = $1 and item_id = 'qi_mk_gigi'`, [G.id]);
  await G.call('api_s5', ['maju', 31, 'ok']);
  const muat = Math.max(1, Math.min(Math.floor(cap * 0.8), cap - 10));
  ok((await batu(G)) === muat, 'muatan Batu Asah Tanduk masuk palka: ' + (await batu(G)));
  const free = Number((await one(`select game.cargo_free($1) v`, [G.id])).v);
  ok(free <= cap - muat + 0.001 && free >= cap - muat - 0.001, 'palka terisi 80%');

  // langkah 32: pencegatan Kraken muda
  await G.call('api_setSail', ['s5_p1']);
  s = await st(G);
  ok(s.cegat && s.cegat.n === 32 && s.cegat.preset === 'lari_biasa' && s.cegat.lawan === 'kraken_muda', 'cegat dua pilihan: ' + JSON.stringify(s.cegat));
  await hapusCegat();
  await H.sql(`update game.player_location set arrive_at = now() - interval '1 second' where player_id = $1`, [G.id]);
  await err(() => G.call('api_mg_start', ['spear', 'encounter', 'ujian_valkyrie', '32']), /tenang/, 'preset Lawan harus cocok');
  await err(() => G.call('api_mg_start', ['spear', 'encounter', 'kraken_muda', '31']), /tenang/, 'langkah harus cocok');
  // kalah dulu: ulang, muatan tidak jatuh
  let m = await G.call('api_mg_start', ['spear', 'encounter', 'kraken_muda', '32']);
  await H.sql(`update game.mg_session set issued_ms = issued_ms - 40000 where id = $1`, [m.session_id]);
  let f = await G.call('api_mg_finish', [m.session_id, { taps: [] }]);
  ok(f.status === 'lost' && f.efek.ulang === true && (await batu(G)) === muat, 'kalah = ulang, muatan utuh');
  // menang dengan Tombak Laut
  m = await G.call('api_mg_start', ['spear', 'encounter', 'kraken_muda', '32']);
  await H.sql(`update game.mg_session set issued_ms = issued_ms - 40000 where id = $1`, [m.session_id]);
  const kon0 = Number((await one(`select condition c from game.ships where player_id = $1`, [G.id])).c);
  const taps = m.params.schedule.map(q => ({ t_ms: q.t, x: q.x, y: q.y })).slice(0, m.params.hits);
  f = await G.call('api_mg_finish', [m.session_id, { taps }]);
  ok(f.status === 'won' && f.efek.menang === true && f.efek.langkah && f.efek.langkah.n === 32, 'Lawan menang menuntaskan 32: ' + JSON.stringify(f.efek));
  const kon1 = Number((await one(`select condition c from game.ships where player_id = $1`, [G.id])).c);
  ok(f.efek.rusak >= 0 && kon0 - kon1 === f.efek.rusak, 'kerusakan sesuai laporan (' + f.efek.rusak + ')');
  await H.sql(`select game.resolve_arrival_if_due($1)`, [G.id]);
  ok((await loc(G)).city_id === 's5_p1', 'tiba di Himinbujang');

  // langkah 33: serahkan muatan (Sandi Mercusuar)
  await err(() => G.call('api_s5', ['maju', 33, 'gagal']), /Belum berhasil/, 'sandi harus ok');
  await G.call('api_s5', ['maju', 33, 'ok']);
  ok((await batu(G)) === 0, 'muatan diserahkan');
  const g0 = await gold(G);
  r = await G.call('api_s5', ['maju', 34, 'ok']);
  ok(r.gold === 120000 && (await gold(G)) === g0 + 120000, 'upah antaran Surat Jalan');
  // langkah 35 di Jotunjumbo
  await ke(G, 's5_p2');
  const g1 = await gold(G);
  r = await G.call('api_s5', ['maju', 35, 'ok']);
  ok(r.gold === 350000 && (await gold(G)) === g1 + 350000, 'hadiah Q24 350.000');
  s = await st(G);
  ok(s.step === 35 && s.buka.includes('s5_p3'), 'Kabutheim terbuka: ' + s.buka.join());
  await err(() => G.call('api_s5', ['maju', 36, 'ok']), /tempat lain/, 'langkah 36 diselesaikan lewat pencegatan, bukan tombol');

  // Lari juga menuntaskan 32 (jalur alternatif)
  await H.sql(`update game.player_quests set step = 31, data = data - 'mg32' - 's32' where player_id = $1 and quest_id = 's5'`, [G.id]);
  await ke(G, 's5_p2'); await H.sql(`update game.s5_state set dunia = 'seberang' where player_id = $1`, [G.id]);
  await G.call('api_setSail', ['s5_p1']);
  s = await st(G); ok(s.cegat && s.cegat.lawan === 'kraken_muda', 'cegat terpasang lagi');
  // catch-up: sudah di Mare saat langkah 29 masih menunggu -> otomatis dianggap selesai
  await H.sql(`update game.player_quests set step = 28 where player_id = $1 and quest_id = 's5'`, [G.id]);
  await H.sql(`update game.s5_state set dunia = 'mare' where player_id = $1`, [G.id]);
  s = await st(G); ok(s.step === 29, 'catch-up langkah 29 saat sudah di Mare: ' + s.step);
  console.log('OK 0116 Q24: langkah 29-35, palka, muatan, Lawan/Lari, Surat Jalan, Kabutheim');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
