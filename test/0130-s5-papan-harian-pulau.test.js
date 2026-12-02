// S5 0130: Papan Tugas — jatah per hari nyata (reset 00:00 WIB, dihitung saat diambil) + tugas menyesuaikan pulau terbuka.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const dir = path.join(__dirname, '..', 'supabase', 'migrations');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
    try { await H.db.exec(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { console.error('GAGAL: migrasi', f, e.message); process.exit(1); }
  }
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const DAY = 86400000;
  await H.sql(`select game.cfg_set('WorldStartTimestamp', (game.now_ms() - (30.5 * game.cfg_num('GameDayLengthRealMinutes', 60) * 60000)::bigint)::text)`);
  await H.sql(`select game.cfg_set('GmUsernames', 's5h_gm'), game.cfg_set('S5MgJedaMs', '0'), game.cfg_set('S5MgPerJam', '999'), game.cfg_set('S5aOpen','1'), game.cfg_set('S5bOpen','1')`);
  const G = await H.user('s5h_gm'); await G.call('api_createCharacter', ['Juru Papan', 'merchant']);
  const ke = c => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [G.id, c]);
  const st = async () => (await G.call('api_s5', ['status'])).s5;
  const gold = async () => Number((await one(`select gold from game.players where player_id = $1`, [G.id])).gold);
  const err = async (fn, re, m) => { let e = null; try { await fn(); } catch (x) { e = x.message; } ok(e && re.test(e), m + ': ' + e); };
  const hari = d => H.sql(`select game.cfg_set('HarianClockOffset', $1)`, [String(d * DAY)]);
  await G.call('api_s5', ['gm_uji', '1']);
  await G.call('api_s5', ['gm_langkah', '36']);
  await ke('s5_p2'); await H.sql(`update game.s5_state set dunia = 'seberang' where player_id = $1`, [G.id]);

  // ---- 3 pulau terbuka (p1, p2, p3) ----
  let p = (await st()).papan;
  ok(p.pulau === 3 && p.maksAnt === 2 && p.maksBnt === 1, 'n=3: jatah antaran 2, bounty 1: ' + JSON.stringify([p.pulau, p.maksAnt, p.maksBnt]));
  ok(p.antaran.length === 2 && p.antaran.every(t => t.sudah === false), 'dua tujuan antaran terbuka');
  const kunci = id => p.bounty.find(t => t.id === id).kunci;
  ok(!kunci('bnt_serpent') && !kunci('bnt_megalodon') && kunci('bnt_kraken') && kunci('bnt_scylla') && kunci('bnt_leviathan'), 'bounty terkunci menurut pulau');
  ok(typeof p.resetMs === 'number' && p.resetMs > 0 && p.resetMs <= DAY, 'resetMs menuju 00:00 WIB');
  await err(() => G.call('api_s5', ['papan_ambil', 'bnt_kraken']), /baru dibuka/, 'bounty terkunci ditolak');

  // ---- jatah dihitung saat DIAMBIL; tugas sama sekali per hari ----
  await G.call('api_s5', ['papan_ambil', 'ant_p1']);
  p = (await st()).papan; ok(p.nAnt === 1 && p.antaran.find(t => t.id === 'ant_p1').sudah, 'jatah terpakai saat diambil');
  await G.call('api_s5', ['papan_batal']);
  p = (await st()).papan; ok(p.nAnt === 1 && !p.ant, 'batal tidak mengembalikan jatah');
  await err(() => G.call('api_s5', ['papan_ambil', 'ant_p1']), /sudah kauambil hari ini/, 'tugas sama diambil lagi');
  await G.call('api_s5', ['papan_ambil', 'ant_p3']);
  const g0 = await gold(); await ke('s5_p3'); await G.call('api_s5', ['papan_antar']);
  ok((await gold()) === g0 + 150000, 'upah dibayar penerima');
  p = (await st()).papan; ok(p.nAnt === 2 && !p.ant, 'antar tidak menambah hitungan');
  await ke('s5_p2');
  await err(() => G.call('api_s5', ['papan_ambil', 'ant_p1']), /sudah kauambil|habis/, 'jatah antaran habis');

  // ---- bounty: jatah 1 ----
  await G.call('api_s5', ['papan_ambil', 'bnt_serpent']);
  await err(() => G.call('api_s5', ['papan_ambil', 'bnt_megalodon']), /masih memegang/, 'satu bounty sekali');
  await H.sql(`update game.s5_state set data = jsonb_set(data, '{papan,bnt,prog}', '3'::jsonb) where player_id = $1`, [G.id]);
  await G.call('api_s5', ['papan_setor']);
  p = (await st()).papan; ok(p.nBnt === 1 && !p.bnt, 'setor tidak menambah hitungan');
  await err(() => G.call('api_s5', ['papan_ambil', 'bnt_megalodon']), /Jatah bounty hari ini sudah habis/, 'jatah bounty habis');

  // ---- tugas yang dipegang bertahan lewat pergantian hari; jatah direset ----
  await H.sql(`update game.s5_state set data = jsonb_set(data, '{papan,nAnt}', '0'::jsonb) where player_id = $1`, [G.id]);
  await H.sql(`update game.s5_state set data = (data #- '{papan,ambil}') where player_id = $1`, [G.id]);
  await G.call('api_s5', ['papan_ambil', 'ant_p1']);
  await hari(1);
  p = (await st()).papan;
  ok(p.nAnt === 0 && p.nBnt === 0 && p.ant && p.ant.id === 'ant_p1', 'hari baru: jatah 0, antaran yang dipegang tetap: ' + JSON.stringify([p.nAnt, p.nBnt, p.ant]));
  ok(p.antaran.every(t => t.sudah === false) && p.bounty.every(t => t.sudah === false), 'hari baru: semua tugas bisa diambil lagi');
  await G.call('api_s5', ['papan_batal']);
  await G.call('api_s5', ['papan_ambil', 'ant_p1']); await G.call('api_s5', ['papan_batal']);
  await hari(1);
  p = (await st()).papan; ok(p.nAnt === 1, 'masih hari yang sama: tidak reset (' + p.nAnt + ')');
  await hari(2);
  p = (await st()).papan; ok(p.nAnt === 0, 'hari nyata berikutnya: reset');

  // ---- jumlah tugas mengikuti pulau terbuka ----
  const langkah = async n => { await G.call('api_s5', ['gm_langkah', String(n)]); await ke('s5_p2'); await H.sql(`update game.s5_state set dunia = 'seberang' where player_id = $1`, [G.id]); return (await st()).papan; };
  p = await langkah(42);
  ok(p.pulau === 4 && p.maksAnt === 3 && p.maksBnt === 2 && p.antaran.length === 3 && !p.bounty.find(t => t.id === 'bnt_kraken').kunci && p.bounty.find(t => t.id === 'bnt_scylla').kunci, 'n=4: ' + JSON.stringify([p.pulau, p.maksAnt, p.maksBnt, p.antaran.length]));
  p = await langkah(57);
  ok(p.pulau === 6 && p.maksAnt === 5 && p.maksBnt === 3 && p.antaran.length === 5 && p.bounty.every(t => !t.kunci), 'n=6: ' + JSON.stringify([p.pulau, p.maksAnt, p.maksBnt, p.antaran.length]));
  const g1 = await gold(); await G.call('api_s5', ['papan_ambil', 'ant_p6']); await ke('s5_p6'); await G.call('api_s5', ['papan_antar']);
  ok((await gold()) === g1 + 320000, 'antaran ke Glamorheim');
  console.log('OK 0130 Papan: jatah per hari nyata (saat diambil, reset 00:00 WIB), tugas sekali per hari, tugas & jatah mengikuti pulau terbuka');
  process.exit(0);
})().catch(e => { console.error('GAGAL', e); process.exit(1); });
