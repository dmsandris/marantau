// 0278: sejak kapalnya menjadi airship sampai berangkat, kapal di Rantai Lama tidak bisa berlayar; di luar itu tidak ada yang tertahan.
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create(), P = await H.user('s7_278'), B = await H.user('b_278'); for (const u of [P, B]) await u.call('api_createCharacter', ['Kapten ' + u.id.slice(0, 5), 'merchant']);
  const set = (k, v) => H.sql(`select game.cfg_set($1, $2)`, [k, v]), langkah = n => H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's7', $2, '{"langit":true}') on conflict (player_id, quest_id) do update set step = excluded.step`, [P.id, n - 1]), di = (u, c) => H.sql(`select game.s5_pindah($1, 'mare', $2)`, [u.id, c]);
  for (const [k, v] of [['S5aOpen', '1'], ['S5bOpen', '1'], ['S5cOpen', '1'], ['S6aOpen', '1'], ['S6bOpen', '1'], ['S7aOpen', '1'], ['S7bOpen', '1']]) await set(k, v);
  for (const u of [P, B]) for (const [q, n, d] of [['s5', 70, '{"tamat":true,"s70":1}'], ['s6', 75, '{}'], ['s7p', 3, '{}']]) await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, $2, $3, $4::jsonb) on conflict (player_id, quest_id) do update set step = excluded.step, data = excluded.data`, [u.id, q, n, d]);
  const lok = async u => (await H.sql(`select city_id, destination_city_id d from game.player_location where player_id = $1`, [u.id]))[0], layar = async (u, dari) => { await di(u, dari); let e = ''; try { await u.call('api_setSail', ['sunda_empire']); } catch (x) { e = String(x.message); } const l = await lok(u); return { e, pergi: l.d === 'sunda_empire' }; };
  for (const n of [22, 23, 24, 25, 26]) { await langkah(n); const r = await layar(P, 'rantai_lama'); ok(!r.pergi && /Ki Dorus menunggu/.test(r.e), `quest ${n}: tertahan di Rantai Lama: ${JSON.stringify(r)}`); }
  ok((await layar(P, 'joungjava')).pergi, 'yang sudah telanjur di kota lain tetap bisa berlayar'); await langkah(21); ok((await layar(P, 'rantai_lama')).pergi, 'sebelum menjadi airship: bebas'); ok((await layar(B, 'rantai_lama')).pergi, 'kapten lain: bebas');
  await set('S7bOpen', '0'); await langkah(26); ok((await layar(P, 'rantai_lama')).pergi, 'gerbang Bab 4 tertutup: tidak ada yang terkurung'); await set('S7bOpen', '1');
  await di(P, 'rantai_lama'); const r = await P.call('api_s7', ['maju', 26, 'ok']); ok(r.maju && (await lok(P)).city_id === 's5_h1', 'Quest 26 tetap mengantarnya ke pulau pertama');
  console.log('OK 0278: tertahan hanya di Rantai Lama, hanya Quest 22-26'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
