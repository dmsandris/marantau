// Panggung Agung (jd_colosseum) hanya tampil dan bisa dituju dari Mare Nusantara masa kini (0254).
// Jam cerita digeser lewat DtClockOffset, jadi hasil tidak bergantung pada tanggal saat tes dijalankan.
const assert = require('assert');
const fs = require('fs'), path = require('path');
(async () => {
  const H = await require('./harness').create();
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const COL = 'jd_colosseum';
  await cfg('GmUsernames', 'abuy');
  await cfg('JdOn', '1'); await cfg('PasirOpen', '1');
  await cfg('DtClockOffset', String(Date.parse('2026-12-27T12:00:00+07:00') - Date.now()));
  const u = await H.user('abuy'); await u.call('api_createCharacter', ['Kapten Abuy', 'merchant']);   // GM: era Pasir ikut aktif
  await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 67, '{}'::jsonb) on conflict (player_id, quest_id) do update set step = excluded.step`, [u.id]);
  const dunia = d => H.sql(`insert into game.s5_state(player_id, dunia) values ($1, $2) on conflict (player_id) do update set dunia = excluded.dunia`, [u.id, d]);
  const era = e => H.sql(`insert into game.pasir_state(player_id, era) values ($1, $2) on conflict (player_id) do update set era = excluded.era`, [u.id, e]);
  const di = c => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [u.id, c]);
  const lihat = async () => {
    const s = await u.call('api_getGameState', [null]);
    const opsi = await u.call('api_getSailOptions', []);
    const buka = (await H.sql(`select game.city_open($1, $2) o`, [u.id, COL]))[0].o;
    return { peta: s.unlocks.includes(COL), daftar: s.cities.some(c => c.CityId === COL), tujuan: opsi.some(o => o.cityId === COL), buka, unlocks: s.unlocks };
  };
  const ada = async (m) => { const r = await lihat(); assert(r.peta && r.daftar && r.tujuan && r.buka, m + ' ' + JSON.stringify(r)); };
  const tiada = async (m) => { const r = await lihat(); assert(!r.peta && !r.daftar && !r.tujuan && !r.buka, m + ' ' + JSON.stringify(r)); return r; };

  const semua = async (tahap) => {
    await dunia('mare'); await era('kini'); await di('bjorneo');
    await ada(tahap + ': tampil di Mare');

    await dunia('seberang'); await di('s5_p1');
    await tiada(tahap + ': tidak tampil di Asgard');
    let e = null; try { await u.call('api_setSail', [COL]); } catch (x) { e = x.message; }
    assert(e, tahap + ': berlayar dari Asgard ke Panggung Agung ditolak');
    const l = (await H.sql('select city_id, destination_city_id d from game.player_location where player_id = $1', [u.id]))[0];
    assert(l.city_id === 's5_p1' && !l.d, tahap + ': kapal tetap di Himinbujang');

    await dunia('mare'); await di('ikn'); await era('lampau');
    await tiada(tahap + ': tidak tampil di 40 Tahun Lalu');

    await era('kini'); await di('bjorneo');
    await ada(tahap + ': tampil lagi sepulang ke Mare');
  };
  await semua('awal');
  // deploy berikutnya menjalankan semua migrasi lagi: pagar tidak boleh hilang
  const dir = path.join(__dirname, '..', 'supabase', 'migrations');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) await H.db.exec(fs.readFileSync(path.join(dir, f), 'utf8'));
  await semua('deploy ulang');
  console.log('OK 0254 panggung hanya mare');
  process.exit(0);
})().catch(e => { console.error('GAGAL:', e.stack || e); process.exit(1); });
