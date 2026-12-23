// Murka Jhonpeace dandy · Bayangan Panggung (0202). Peluang dipaksa 0/100 lewat config, jam lewat DtClockOffset,
// sehingga hasil tidak bergantung pada acak, tanggal asli, atau urutan tes lain.
const fs = require('fs'), path = require('path');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const WIB = (s) => Date.parse(s + '+07:00');
  const at = (s) => H.sql(`update game.config set value = $1 where key = 'DtClockOffset'`, [String(WIB(s) - Date.now())]);
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const q1 = async (sql, p) => (await H.sql(sql, p))[0];
  const c = async (k) => (await q1('select value from game.config where key = $1', [k])).value;

  for (const [k, v] of [['JdBayanganOn', '0'], ['JdBayanganUji', '0'], ['JdBayanganPeluang', '4'], ['JdBayanganKabur', '5'], ['JdBayanganHp', '5600'],
    ['JdBayanganAtk', '7'], ['JdBayanganRonde', '6']]) assert((await c(k)) === v, k + ' bawaan');

  await at('2026-12-21T12:00:00');
  await cfg('JdOn', '1'); await cfg('JdSalt', 'garam-uji');
  await cfg('JdCegatTinggi', '100'); await cfg('JdCegatRendah', '100'); await cfg('JdCegatTier', '0:1,1:1,2:1,3:1,4:1,5:1,6:1');
  await cfg('JdPerwiraPaksa', 'gs');
  const gm = await H.user('abuy'); await gm.call('api_createCharacter', ['Abuy GM', 'merchant']);
  const buat = async (u, nama, warlord) => {
    const p = await H.user(u); await p.call('api_createCharacter', [nama, 'merchant']);
    await H.sql('update game.players set gold = 50000 where player_id = $1', [p.id]);
    if (warlord) {
      const top = `jsonb_build_object('level', 5, 'tier', 4, 'accumulated', 0)`;
      await H.sql(`update game.players set ship_upgrades = jsonb_build_object('speed', ${top}, 'cargo', ${top}, 'condition', ${top}, 'cannons', ${top}) where player_id = $1`, [p.id]);
      await H.sql(`insert into game.mk_warlord(player_id, grup) values ($1, 'cannons')`, [p.id]);
    }
    return p;
  };
  const A = await buat('biasa', 'Kapten Biasa', false), W = await buat('panglima', 'Kapten Panglima', true);
  const loc = async (p) => q1('select * from game.player_location where player_id = $1', [p.id]);
  const penuh = async (p) => {
    await H.sql(`update game.ships set condition = game.voy_max_cond(player_id) where player_id = $1`, [p.id]);
    await H.sql(`delete from game.jd_cegat_hari where player_id = $1`, [p.id]);
  };
  const layar = async (p) => {
    await penuh(p);
    await H.sql(`update game.player_location set city_id = 'sunda_empire', destination_city_id = 'joungjava', depart_at = now() - interval '2 minutes',
                 arrive_at = now() - interval '1 second', pending_encounter = null where player_id = $1`, [p.id]);
    return (await p.call('api_pollVoyage', [])).voyage.encounter;
  };
  const tempur = async (p) => {
    for (let i = 0; i < 80; i++) {
      const e = (await loc(p)).pending_encounter;
      const r = await p.call('api_resolveCombat', [Number(e.ammoRemaining) > 0 ? 'fire' : 'reload']);
      if (r.ongoing === false) return r;
    }
    throw new Error('pertempuran tidak selesai');
  };
  const catat = async (p) => (await q1('select coalesce(max(temu), 0)::int temu, coalesce(max(tumbang), 0)::int tumbang from game.jd_bayangan where player_id = $1', [p.id]));

  // ---- bawaan mati: tidak pernah muncul, juga bila peluang 100 ----
  await cfg('JdBayanganPeluang', '100');
  let e = await layar(A);
  assert(e && e.perwira === 'gs' && !e.bayangan, 'mati: perwira biasa: ' + JSON.stringify(e && e.perwira));

  // ---- mode uji: hanya GM/penguji ----
  await cfg('JdBayanganUji', '1');
  e = await layar(A); assert(!e.bayangan, 'mode uji: pemain biasa tidak terkena');
  await cfg('FiturPenguji', 'biasa');
  e = await layar(A); assert(e.bayangan === true, 'mode uji: penguji terkena');
  e = await layar(A); assert(e.bayangan === true, 'mode uji: tidak dibatasi sekali sehari');
  await cfg('FiturPenguji', ''); await cfg('JdBayanganUji', '0');

  // ---- umum: pasti sekali per kapten per hari game (0214) ----
  const hariBaru = () => H.sql('update game.jd_bayangan set hari_game = hari_game - 1');
  await cfg('JdBayanganOn', '1');
  await H.sql('delete from game.jd_bayangan');
  e = await layar(A);
  assert(e.bayangan === true && e.enemyName === 'Bayangan Panggung' && Number(e.enemyMaxHp) === 5600 && e.noRam === true && e.noTalk === true && e.softSink === true && e.noLoot === true, 'bentuk encounter: ' + JSON.stringify(e));
  assert(String(e.greet).length <= 220, 'sapaan muat satu halaman');
  for (const t of ['negotiate', 'ram', 'bribe']) await H.expectError(() => A.call('api_resolveCombat', [t]), /tidak menjawab|tak bisa ditabrak/);
  e = await layar(A); assert(!e.bayangan && e.perwira === 'gs', 'hari game yang sama: tidak muncul lagi');
  await hariBaru();
  e = await layar(A); assert(e.bayangan === true, 'hari game berikutnya: muncul lagi');
  await cfg('JdBayanganPeluang', '0'); await cfg('JdCegatTinggi', '0'); await cfg('JdCegatRendah', '0'); await hariBaru();
  e = await layar(A); assert(e && e.bayangan === true, 'tanpa peluang cegat pun pasti muncul');
  await cfg('JdCegatTinggi', '100'); await cfg('JdCegatRendah', '100');
  await cfg('JdTenang', '2026-12-21'); await hariBaru();
  e = await layar(A); assert(!e || !e.bayangan, 'hari tenang: tidak muncul');
  await cfg('JdTenang', '');
  await cfg('PasirOpen', '1'); await H.sql('insert into game.pasir_state(player_id) values ($1) on conflict do nothing', [gm.id]);
  assert((await q1('select game.jd_bay_muncul($1) m', [gm.id])).m === false, 'sedang di Saga 3: tidak muncul');
  await H.sql('delete from game.pasir_state where player_id = $1', [gm.id]);
  assert((await q1('select game.jd_bay_muncul($1) m', [gm.id])).m === true, 'di luar Saga 3: muncul');

  // ---- kapal biasa: tak mungkin menang; memudar pada batas ronde; tanpa kehilangan emas atau muatan ----
  await cfg('JdBayanganHp', '100');                                      // HP kecil pun tak bisa habis
  await H.sql('delete from game.jd_bayangan');
  e = await layar(A); assert(e.bayangan === true && Number(e.enemyMaxHp) === 100, 'HP dari config');
  await H.sql(`update game.player_location set pending_encounter = pending_encounter || '{"ammoRemaining": 50, "maxAmmo": 50}'::jsonb where player_id = $1`, [A.id]);
  const gold0 = Number((await q1('select gold from game.players where player_id = $1', [A.id])).gold);
  let r = await tempur(A);
  assert(r.result === 'lost' && /memudar/.test(r.message), 'kapal biasa: memudar, bukan menang: ' + r.result + ' ' + r.message);
  assert(Number((await q1('select gold from game.players where player_id = $1', [A.id])).gold) === gold0, 'emas tidak berubah');
  assert((await catat(A)).tumbang === 0, 'tidak tercatat tumbang');

  // ---- kabur: diatur config ----
  await cfg('JdBayanganHp', '5600'); await hariBaru();
  e = await layar(A); assert(e.bayangan === true, 'muncul');
  await cfg('JdBayanganKabur', '0');
  r = await A.call('api_resolveCombat', ['flee']);
  assert(r.ongoing === true && /sudah di depanmu/.test(r.message), 'kabur 0%: gagal: ' + r.message);
  await cfg('JdBayanganKabur', '100');
  r = await A.call('api_resolveCombat', ['flee']);
  assert(r.ongoing === false && r.result === 'fled', 'kabur 100%: lolos: ' + r.result);

  // ---- Warlord: bisa menumbangkan, tercatat, tanpa poin Papan ----
  await cfg('JdBayanganHp', '100');
  const r0 = await W.call('api_jd', ['mulai']).catch(() => null);
  e = await layar(W); assert(e.bayangan === true, 'Warlord dicegat Bayangan');
  r = await tempur(W);
  assert(r.result === 'won' && /memadamkan lampuku/.test(r.message), 'Warlord menang: ' + r.result + ' ' + r.message);
  assert((await catat(W)).tumbang === 1, 'tumbang tercatat 1');
  const poin = (await q1(`select coalesce((data ->> 'poin')::int, 0) p from game.player_quests where player_id = $1 and quest_id = 'jd'`, [W.id]));
  assert(!poin || Number(poin.p) === 0, 'tanpa poin Papan');

  // ---- Papan: tampil di jd_view; yang belum pernah bertemu tetap melihat penumbangnya ----
  const v = (await q1('select game.jd_view($1) j', [W.id])).j;
  assert(v.bayangan && v.bayangan.tumbang === 1 && v.bayangan.penumbang[0].nama === 'Kapten Panglima', 'jd_view: ' + JSON.stringify(v.bayangan));
  const vg = (await q1('select game.jd_view($1) j', [gm.id])).j;
  assert(vg.bayangan && vg.bayangan.temu === 0 && vg.bayangan.penumbang.length === 1, 'jd_view orang lain: ' + JSON.stringify(vg.bayangan));

  // ---- Panel GM ----
  let st = await gm.call('api_gmBayangan', ['on', 0]); assert(st.on === false && (await c('JdBayanganOn')) === '0', 'GM mematikan');
  st = await gm.call('api_gmBayangan', ['uji', 1]); assert(st.uji === true && st.tumbang === 1, 'GM mode uji');
  await H.expectError(() => A.call('api_gmBayangan', ['on', 1]), /khusus GM/);

  // ---- migrasi aman diulang dan tidak menimpa sakelar ----
  await cfg('JdBayanganOn', '1');
  await H.db.exec(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0202-jd-bayangan.sql'), 'utf8'));
  await H.db.exec(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0214-jd-bayangan-wajib.sql'), 'utf8'));
  assert((await c('JdBayanganOn')) === '1', 'sakelar tidak ditimpa');
  await hariBaru();
  e = await layar(A); assert(e.bayangan === true, 'sesudah diulang tetap bekerja');
  console.log('0202-jd-bayangan: LULUS');
})().catch((e) => { console.error(e); process.exit(1); });
