// 0182: gerbang S5Tampak — kapten di dunia seberang saling terlihat; bawaan tetap tersamar.
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const A = await H.user('s5_ana'); await A.call('api_createCharacter', ['Kapten Ana', 'merchant']);
  const B = await H.user('s5_budi'); await B.call('api_createCharacter', ['Kapten Budi', 'merchant']);
  for (const u of [A, B]) {
    await H.sql(`insert into game.s5_state(player_id, dunia) values ($1, 'seberang') on conflict (player_id) do update set dunia = 'seberang'`, [u.id]);
    await H.sql(`update game.player_location set city_id = 's5_p1', destination_city_id = null, depart_at = null, arrive_at = null where player_id = $1`, [u.id]);
  }
  const pulse = async () => { await A.call('api_mpPulse', []); return B.call('api_mpPulse', []); };

  ok((await H.sql(`select game.cfg('S5Tampak') v`))[0].v === '1', 'bawaan: terbuka');
  await H.sql(`select game.cfg_set('S5Tampak', '0')`);
  let r = await pulse();
  ok(r.here.length === 0 && r.me.sea === true, 'gerbang 0: tetap tersamar');

  await H.sql(`select game.cfg_set('FiturPenguji', 's5_ana,s5_budi')`);
  r = await pulse();
  ok(r.here.length === 0, 'penguji pun tersamar selama gerbang 0');
  await H.sql(`select game.cfg_set('S5Tampak', 'uji')`);
  r = await pulse();
  ok(r.here.length === 1, 'mode uji: sesama penguji terlihat');
  await H.sql(`select game.cfg_set('FiturPenguji', ''), game.cfg_set('S5Tampak', '1')`);
  r = await pulse();
  ok(r.me.c === 's5_p1' && r.me.sea === false, 'posisi sendiri terbaca: ' + JSON.stringify(r.me));
  ok(r.here.length === 1 && r.here[0].n === 'Kapten Ana', 'sesama kapten terlihat: ' + JSON.stringify(r.here));
  await A.call('api_mpChat', ['city', 'halo dari seberang']);
  r = await B.call('api_mpPulse', []);
  ok(r.chat.c.some(m => m.tx === 'halo dari seberang'), 'obrolan pelabuhan sampai');

  console.log('OK 0182-s5-tampak');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
