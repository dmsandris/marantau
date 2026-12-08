// 0145 Nominal taruhan duel: batas per jenis, nominal tidak valid ditolak, sanksi, batas dari config.
// Hasil duel dadu memang acak; yang diperiksa hanya hal yang pasti (gold kekal, status).
(async () => {
  const H = await require('./harness').create();
  const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
  const mk = async (u, n) => { const c = await H.user(u); await c.call('api_createCharacter', [n, 'pirate']); return c; };
  const A = await mk('dt_alfa', 'Alfa'), B = await mk('dt_bravo', 'Bravo');
  const pubOf = async c => (await c.call('api_mpPulse', [{}])).mePub;
  const pa = await pubOf(A), pb = await pubOf(B);
  const gold = async c => Number((await H.sql('select gold from game.players where player_id = $1', [c.id]))[0].gold);
  const fill = async () => { await H.sql('update game.players set gold = 2000000 where player_id in ($1, $2)', [A.id, B.id]); };
  const open = async () => Number((await H.sql(`select count(*) n from game.mp_duels where status in ('invited', 'active')`))[0].n);
  const cancel = id => A.call('api_mpDuelForfeit', [id]);
  await fill();

  const prof = await A.call('api_mpProfile', [pb]);
  ok(prof.duelMaks && prof.duelMaks.kapal === 1000000 && prof.duelMaks.dadu === 100000, 'batas di profil ' + JSON.stringify(prof.duelMaks));

  // nominal tidak valid ditolak, tidak dipotong diam-diam
  for (const bad of ['1.000', '1,000', '1.000.000', '1000.5', -5, 'abc', '1e6'])
    await H.expectError(() => A.call('api_mpDuelChallenge', [pb, bad, 'lambung']), /angka bulat/);
  await H.expectError(() => A.call('api_mpDuelChallenge', [pb, 1000001, 'lambung']), /duel kapal maksimal 1000000/);
  await H.expectError(() => A.call('api_mpDuelChallenge', [pb, 100001, 'dice']), /duel dadu maksimal 100000/);
  ok(await open() === 0, 'tidak ada duel dari nominal yang ditolak');

  // tepat di batas diterima dan gold ditahan penuh
  let d = await A.call('api_mpDuelChallenge', [pb, 1000000, 'lambung']);
  ok(d.stake === 1000000 && d.status === 'invited', 'tantangan 1 juta ' + JSON.stringify([d.stake, d.status]));
  d = await B.call('api_mpDuelRespond', [d.id, true]);
  ok(d.status === 'active' && await gold(A) === 1000000 && await gold(B) === 1000000, 'gold ditahan ' + [await gold(A), await gold(B)]);
  await A.call('api_mpDuelForfeit', [d.id]);
  ok(await gold(A) === 1000000 && await gold(B) === 3000000, 'pot ke pemenang ' + [await gold(A), await gold(B)]);

  await fill();
  d = await A.call('api_mpDuelChallenge', [pb, 100000, 'dice']);
  d = await B.call('api_mpDuelRespond', [d.id, true]);
  ok(d.status === 'done' && (await gold(A)) + (await gold(B)) === 4000000, 'dadu 100 rb, gold kekal ' + [await gold(A), await gold(B)]);

  // batas bisa diubah lewat game.config
  await fill();
  await H.sql(`update game.config set value = '5000' where key = 'DuelTaruhanMaks'`);
  await H.expectError(() => A.call('api_mpDuelChallenge', [pb, 5001, 'lambung']), /maksimal 5000/);
  ok((await A.call('api_mpProfile', [pb])).duelMaks.kapal === 5000, 'profil ikut config');
  await H.sql(`update game.config set value = '1000000' where key = 'DuelTaruhanMaks'`);

  // akun disanksi: duel bertaruhan ditolak, tanpa taruhan tetap boleh
  const beku = async (user) => (await H.sql(`select game.ops_sanksi($1::jsonb) r`,
    [JSON.stringify({ aksi: 'beri', username: user, jenis: 'bekukan', kode: 'pindah_gold', jam: 24, oleh: 'uji' })]))[0].r.id;
  const cabut = id => H.sql(`update game.sanksi set dicabut_at = now() where id = $1`, [id]);

  let s = await beku('dt_alfa');
  await H.expectError(() => A.call('api_mpDuelChallenge', [pb, 100, 'dice']), /Akunmu sedang dibekukan/);
  await H.expectError(() => A.call('api_mpDuelChallenge', [pb, 100, 'lambung']), /Akunmu sedang dibekukan/);
  await H.expectError(() => B.call('api_mpDuelChallenge', [pa, 100, 'lambung']), /Alfa sedang tidak bisa menerima/);
  d = await A.call('api_mpDuelChallenge', [pb, 0, 'lambung']);
  ok(d.status === 'invited' && d.stake === 0, 'tanpa taruhan boleh ' + d.status);
  await cancel(d.id);
  await cabut(s);

  // sanksi jatuh di antara tantangan dan jawaban (kedua sisi)
  for (const [user, re] of [['dt_alfa', /Alfa sedang tidak bisa berduel/], ['dt_bravo', /Akunmu sedang dibekukan/]]) {
    d = await A.call('api_mpDuelChallenge', [pb, 500, 'dice']);
    s = await beku(user);
    await H.expectError(() => B.call('api_mpDuelRespond', [d.id, true]), re);
    ok(await gold(A) === 2000000 && await gold(B) === 2000000, 'gold tidak tersentuh ' + [await gold(A), await gold(B)]);
    await cancel(d.id);
    await cabut(s);
  }
  console.log('0145 duel taruhan: LULUS');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
