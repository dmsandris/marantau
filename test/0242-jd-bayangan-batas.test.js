// Bayangan Panggung tidak memakan pagar harian perwira (0242). Peluang dan jam dipaksa lewat config;
// semua pemeriksaan kerusakan memakai batas, bukan angka acak.
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const WIB = (s) => Date.parse(s + '+07:00');
  const at = (s) => H.sql(`update game.config set value = $1 where key = 'DtClockOffset'`, [String(WIB(s) - Date.now())]);
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const q1 = async (sql, p) => (await H.sql(sql, p))[0];

  assert((await q1(`select value from game.config where key = 'JdBayanganBatas'`)).value === '25', 'bawaan 25');
  await at('2026-12-26T12:00:00');
  await cfg('JdOn', '1'); await cfg('JdSalt', 'garam-uji'); await cfg('JdTenang', '2026-12-25');
  await cfg('JdCegatTinggi', '100'); await cfg('JdCegatRendah', '100'); await cfg('JdCegatTier', '0:1,1:1,2:1,3:1,4:1,5:1,6:1');
  await cfg('JdPerwiraPaksa', 'gs'); await cfg('JdBayanganOn', '1'); await cfg('JdBayanganKabur', '0');

  const A = await H.user('biasa'); await A.call('api_createCharacter', ['Kapten Biasa', 'merchant']);
  const hari = async () => (await q1(`select coalesce(sum(kondisi_hilang), 0)::float perwira, coalesce(sum(bay_hilang), 0)::float bay from game.jd_cegat_hari where player_id = $1`, [A.id]));
  const loc = async () => q1('select * from game.player_location where player_id = $1', [A.id]);
  const layar = async () => {
    await H.sql(`update game.ships set condition = game.voy_max_cond(player_id) where player_id = $1`, [A.id]);
    await H.sql(`update game.player_location set city_id = 'sunda_empire', destination_city_id = 'joungjava', depart_at = now() - interval '2 minutes',
                 arrive_at = now() - interval '1 second', pending_encounter = null where player_id = $1`, [A.id]);
    return (await A.call('api_pollVoyage', [])).voyage.encounter;
  };
  const tempur = async () => {
    await H.sql(`update game.player_location set pending_encounter = pending_encounter || '{"ammoRemaining": 50, "maxAmmo": 50}'::jsonb where player_id = $1`, [A.id]);
    for (let i = 0; i < 80; i++) {
      const r = await A.call('api_resolveCombat', ['fire']);
      if (r.ongoing === false) return r;
    }
    throw new Error('pertempuran tidak selesai');
  };
  const batasBay = async () => Number((await q1(`select floor(game.cfg_num('JdBayanganBatas', 25) / 100.0 * game.voy_max_cond($1)) b`, [A.id])).b);

  // ---- Bayangan: kerusakan masuk hitungan sendiri, pagar perwira utuh ----
  let e = await layar(); assert(e && e.bayangan === true, 'dicegat Bayangan');
  for (const t of ['negotiate', 'ram', 'bribe']) await H.expectError(() => A.call('api_resolveCombat', [t]), /tidak menjawab|tak bisa ditabrak/);
  let r = await A.call('api_resolveCombat', ['flee']);
  assert(r.ongoing === true && /sudah di depanmu/.test(r.message), 'kabur gagal: ' + r.message);
  let h = await hari(); assert(h.bay > 0 && h.perwira === 0, 'kabur: tercatat di bay_hilang saja: ' + JSON.stringify(h));
  r = await tempur();
  assert(r.result === 'lost' && /memudar/.test(r.message), 'memudar: ' + r.result + ' ' + r.message);
  h = await hari(); assert(h.perwira === 0 && h.bay > 0 && h.bay <= await batasBay(), 'bay_hilang dalam batas: ' + JSON.stringify(h));

  // ---- batas Bayangan habis: bertemu lagi tidak merusak, pagar perwira tetap utuh ----
  await H.sql(`update game.jd_cegat_hari set bay_hilang = $2 where player_id = $1`, [A.id, await batasBay()]);
  await H.sql('update game.jd_bayangan set hari_game = hari_game - 1');
  e = await layar(); assert(e && e.bayangan === true, 'muncul lagi di hari game berikut');
  r = await A.call('api_resolveCombat', ['fire']);
  h = await hari();
  assert(r.ongoing === false && /memudar/.test(r.message) && h.bay === await batasBay() && h.perwira === 0, 'batas habis: langsung memudar tanpa kerusakan: ' + JSON.stringify([r.message, h]));

  // ---- sesudahnya perwira tetap mencegat dan tercatat di pagarnya sendiri ----
  e = await layar(); assert(e && !e.bayangan && e.perwira === 'gs', 'perwira tetap mencegat: ' + JSON.stringify(e && e.enemyName));
  r = await A.call('api_resolveCombat', ['flee']);
  for (let i = 0; i < 20 && r.ongoing !== false && (await hari()).perwira === 0; i++) r = await A.call('api_resolveCombat', ['flee']);
  const h2 = await hari(); assert(h2.bay === h.bay, 'perwira tidak menyentuh bay_hilang: ' + JSON.stringify(h2));

  // ---- batas diatur config ----
  await cfg('JdBayanganBatas', '1'); await H.sql('delete from game.jd_cegat_hari'); await H.sql('update game.jd_bayangan set hari_game = hari_game - 1');
  await H.sql(`update game.player_location set pending_encounter = null where player_id = $1`, [A.id]);
  e = await layar(); assert(e && e.bayangan === true, 'muncul');
  r = await A.call('api_resolveCombat', ['fire']);
  h = await hari(); assert(h.bay <= await batasBay() && h.perwira === 0, 'batas 1%: ' + JSON.stringify(h));
  assert((await loc()).player_id === A.id, 'selesai');
  console.log('0242-jd-bayangan-batas: LULUS');
})().catch((e) => { console.error(e); process.exit(1); });
