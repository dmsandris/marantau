// 0255: di Asgard upgrade kapal hanya di tiga Dwarfsmith, dan monster tidak dicatat sebagai bajak laut. Mare tidak berubah.
// Klien: modul seberang memuat penyaring panel (gudang, menu mati, titik laut, warga).
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
(async () => {
  const H = await require('./harness').create();
  const u = await H.user('budi'); await u.call('api_createCharacter', ['Kapten Budi', 'merchant']);
  await H.sql(`update game.players set gold = 9000000 where player_id = $1`, [u.id]);
  const dunia = d => H.sql(`insert into game.s5_state(player_id, dunia) values ($1, $2) on conflict (player_id) do update set dunia = excluded.dunia`, [u.id, d]);
  const di = (c, ke) => H.sql(`update game.player_location set city_id = $2, destination_city_id = $3, pending_encounter = null,
    depart_at = case when $3::text is null then null else now() - interval '10 minutes' end, arrive_at = case when $3::text is null then null else now() - interval '1 second' end where player_id = $1`, [u.id, c, ke || null]);
  const gold = async () => Number((await H.sql('select gold from game.players where player_id = $1', [u.id]))[0].gold);
  const log = async () => (await H.sql('select message from game.player_log where player_id = $1 order by id desc limit 1', [u.id]))[0].message;

  const semua = async tahap => {
    await dunia('mare'); await di('sunda_empire');
    assert((await u.call('api_shipUpgrade', ['cargo'])).success, tahap + ': upgrade di Mare tetap jalan');
    await dunia('seberang');
    for (const c of ['s5_p2', 's5_p3', 's5_p4', 's5_t1', 's5_t3']) {
      await di(c); const g = await gold();
      await H.expectError(() => u.call('api_shipUpgrade', ['cargo']), /Tak ada Dwarfsmith/);
      assert.strictEqual(await gold(), g, tahap + ': gold utuh di ' + c);
    }
    for (const c of ['s5_p1', 's5_p5', 's5_p6']) { await di(c); assert((await u.call('api_shipUpgrade', ['cargo'])).success, tahap + ': upgrade di ' + c); }

    // cegatan disuntikkan lewat pembungkus terluar, supaya tidak bergantung pada peluang
    await H.db.exec(`create or replace function game.kd_enc(p_pid uuid, p_enc jsonb) returns jsonb language sql as $$ select case when game.s5_di_seberang(p_pid)
      then '{"s5":true,"enemyName":"Megalodon","enemyHp":10}'::jsonb else '{"enemyName":"Bon Krieq","enemyHp":10}'::jsonb end $$`);
    await di('s5_p1', 's5_p2'); await u.call('api_pollVoyage', []);
    assert.strictEqual(await log(), 'Megalodon menghadang di depan haluan!', tahap + ': log monster');
    await dunia('mare'); await di('sunda_empire', 'joungjava'); await u.call('api_pollVoyage', []);
    assert.strictEqual(await log(), 'Layar terlihat di cakrawala - kapal bajak laut mendekat!', tahap + ': log bajak laut di Mare tetap');
  };
  await semua('awal');
  const dir = path.join(__dirname, '..', 'supabase', 'migrations');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) await H.db.exec(fs.readFileSync(path.join(dir, f), 'utf8'));
  await semua('deploy ulang');

  // ---- klien: warga di jalan tidak pernah memakai gosip Mare selama di seberang ----
  const src = f => fs.readFileSync(path.join(__dirname, '..', 'web', 'src', f), 'utf8');
  const html = src('AsLapau.html'), ctx = { console, Math, state: { city: { CityId: 's5_p2' }, s5: { dunia: 'seberang' }, gameDay: 3 } };
  ctx.window = ctx; ctx.walkerLine_ = () => 'GOSIP MARE';
  vm.createContext(ctx); vm.runInContext(html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>')), ctx);
  for (let i = 0; i < 50; i++) assert.notStrictEqual(ctx.walkerLine_(), 'GOSIP MARE', 'lapau tertutup: tetap celetukan Asgard');
  ctx.state.s5.dunia = 'mare';
  assert.strictEqual(ctx.walkerLine_(), 'GOSIP MARE', 'di Mare tidak berubah');
  const sb = src('S5Seberang.html');
  for (const p of ['kehormatan', 'perantau', 'market', 'bank', 'bursa', 'kedai']) assert(sb.includes(`body.s5-seberang #menuList .btn[data-panel=${p}]`), 'menu ' + p + ' disembunyikan');
  console.log('OK 0255 asgard tanpa mare');
  process.exit(0);
})().catch(e => { console.error('GAGAL:', e.stack || e); process.exit(1); });
