// Murka JD · Kejar Buruan (0250): TooGood -> Panggung Agung pasti dicegat selama Papan Buruan belum tuntas.
// Tidak bergantung pada acak atau jam asli: jam lewat DtClockOffset, peluang biasa dipaksa 0 lewat config,
// perwira dipaksa lewat JdPerwiraPaksa, pertempuran dijalankan sampai ada hasil.
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const WIB = (s) => Date.parse(s + '+07:00');
  const at = (s) => H.sql(`update game.config set value = $1 where key = 'DtClockOffset'`, [String(WIB(s) - Date.now())]);
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const q1 = async (sql, p) => (await H.sql(sql, p))[0];
  const loc = async (id) => q1('select * from game.player_location where player_id = $1', [id]);
  const step = async (id) => (await q1(`select step from game.player_quests where player_id = $1 and quest_id = 'jd'`, [id])).step;
  const view = async (id) => (await q1('select game.jd_view($1) v', [id])).v;

  assert((await q1(`select value from game.config where key = 'JdKejarOn'`)).value === '0', 'bawaan mati');
  await at('2026-12-27T12:00:00');
  await cfg('JdOn', '1'); await cfg('JdSalt', 'garam-uji'); await cfg('JdPerwiraPaksa', 'gs'); await cfg('JdBayanganOn', '1');
  await cfg('JdCegatTinggi', '0'); await cfg('JdCegatRendah', '0');

  const gm = await H.user('abuy'); await gm.call('api_createCharacter', ['Abuy GM', 'merchant']);
  const kapten = async (nm, stp) => {
    const u = await H.user(nm); await u.call('api_createCharacter', ['Kapten ' + nm, 'merchant']);
    await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 'jd', $2, '{"poin": 0, "menang": {}}'::jsonb)`, [u.id, stp]);
    return u;
  };
  const A = await kapten('belum', 1), B = await kapten('tuntas', 6);
  // berlayar lalu paksa tiba; kembalikan voyage
  const layar = async (u, dari, ke) => {
    await H.sql(`update game.ships set condition = game.voy_max_cond(player_id) where player_id = $1`, [u.id]);
    await H.sql(`update game.player_location set city_id = $2, destination_city_id = $3, depart_at = now() - interval '2 minutes',
                 arrive_at = now() - interval '1 second', pending_encounter = null where player_id = $1`, [u.id, dari, ke]);
    return (await u.call('api_pollVoyage', [])).voyage;
  };
  const enc = (v) => v && v.encounter;
  const tempur = async (u) => {
    await H.sql(`update game.player_location set pending_encounter = pending_encounter || '{"ammoRemaining": 200, "maxAmmo": 200}'::jsonb where player_id = $1`, [u.id]);
    for (let i = 0; i < 200; i++) {
      const r = await u.call('api_resolveCombat', ['fire']);
      if (r.ongoing === false) return r;
    }
    throw new Error('pertempuran tidak selesai');
  };

  // ---- sakelar mati: tidak ada paksaan (peluang 0, Bayangan sudah dipakai hari game ini) ----
  await H.sql(`insert into game.jd_bayangan(player_id, temu, hari, hari_game) values ($1, 1, game.jd_hari(), game.game_day()), ($2, 1, game.jd_hari(), game.game_day())`, [A.id, B.id]);
  assert(!enc(await layar(A, 'toogood', 'jd_colosseum')), 'mati: tidak dicegat');
  assert((await view(A.id)).kejar === undefined, 'mati: tanpa tanda kejar');
  const usir1 = (await q1('select at_ms, n from game.jd_usir where player_id = $1', [A.id]));
  assert(usir1 && (await loc(A.id)).city_id === 'toogood', 'belum berizin: dipulangkan ke TooGood');

  // ---- GM saja yang menyalakan ----
  await H.expectError(() => A.call('api_gmKejar', ['on', 1]), /khusus GM/);
  const st = await gm.call('api_gmKejar', ['on', 1]);
  assert(st.on === true && st.belum === 1, 'GM menyalakan: ' + JSON.stringify(st));
  assert((await view(A.id)).kejar === true && (await view(B.id)).kejar === undefined, 'tanda kejar hanya untuk yang belum tuntas');

  // ---- menyala: pasti dicegat perwira walau pagar harian penuh dan Bayangan menunggu ----
  await H.sql('delete from game.jd_bayangan');
  await H.sql(`insert into game.jd_cegat_hari as h (player_id, hari, kondisi_hilang) values ($1, game.jd_hari(), 999999)
               on conflict (player_id, hari) do update set kondisi_hilang = 999999`, [A.id]);
  let e = enc(await layar(A, 'toogood', 'jd_colosseum'));
  assert(e && e.jd === true && e.perwira === 'gs' && !e.bayangan, 'dicegat perwira: ' + JSON.stringify(e));
  const penuh = Number((await q1('select condition from game.ships where player_id = $1', [A.id])).condition);
  const r = await tempur(A);
  assert(r.result === 'won', 'menang: ' + r.result + ' ' + r.message);
  const aus = Number((await q1('select game.voy_decay_for_voyage($1) d', [A.id])).d);   // aus pelayaran biasa, bukan serangan
  const sisa = Number((await q1('select condition from game.ships where player_id = $1', [A.id])).condition);
  assert(sisa === penuh - aus, 'pagar penuh: hanya aus pelayaran, bukan serangan: ' + JSON.stringify([penuh, aus, sisa]));
  assert(Number((await q1('select game.jd_hilang_hari($1) h', [A.id])).h) === 999999, 'catatan kerusakan tidak bertambah');
  assert(Number((await q1(`select data->>'poin' p from game.player_quests where player_id = $1 and quest_id = 'jd'`, [A.id])).p) === 1, 'poin Papan bertambah');
  await A.call('api_pollVoyage', []);
  assert((await loc(A.id)).city_id === 'toogood', 'kembali ke TooGood');
  const usir2 = (await q1('select at_ms, n from game.jd_usir where player_id = $1', [A.id]));
  assert(String(usir2.at_ms) === String(usir1.at_ms) && Number(usir2.n) === Number(usir1.n), 'sinematik usir tidak diulang');

  // ---- kapten baru (belum pernah diusir): dicegat tanpa mencatat usir ----
  const C = await kapten('baru', 1);
  const z = enc(await layar(C, 'toogood', 'jd_colosseum'));
  assert(z && z.jd === true, 'kapten baru dicegat');
  assert((await H.sql('select 1 from game.jd_usir where player_id = $1', [C.id])).length === 0, 'tanpa sinematik usir di tengah tempur');

  // ---- jalur lain dan kapten yang sudah tuntas tidak dipaksa ----
  await H.sql(`insert into game.jd_bayangan(player_id, temu, hari, hari_game) values ($1, 1, game.jd_hari(), game.game_day()), ($2, 1, game.jd_hari(), game.game_day())
               on conflict (player_id) do update set hari_game = excluded.hari_game`, [A.id, B.id]);
  for (const [dari, ke] of [['sunda_empire', 'jd_colosseum'], ['toogood', 'joungjava']]) {
    const x = enc(await layar(A, dari, ke));
    assert(!(x && x.jd === true), 'jalur ' + dari + ' -> ' + ke + ' tidak dipaksa');
  }
  const y = enc(await layar(B, 'toogood', 'jd_colosseum'));
  assert(!(y && y.jd === true), 'kapten tuntas tidak dipaksa');

  // ---- target tercapai: langkah 2, pengejaran berhenti ----
  await cfg('JdPapanTarget', '0:2,1:2,2:2,3:2,4:2,5:2,6:2');
  e = enc(await layar(A, 'toogood', 'jd_colosseum'));
  assert(e && e.jd === true, 'dicegat sekali lagi');
  await tempur(A);
  assert(await step(A.id) === 2, 'Papan tuntas');
  assert(!enc(await layar(A, 'toogood', 'jd_colosseum')), 'tuntas: tidak dicegat lagi');

  // ---- mode uji: hanya GM/penguji ----
  await gm.call('api_gmKejar', ['on', 0]);
  await gm.call('api_gmKejar', ['uji', 1]);
  e = enc(await layar(gm, 'toogood', 'jd_colosseum'));
  assert(e && e.jd === true, 'GM dicegat di mode uji');
  assert((await view(B.id)).kejar === undefined, 'mode uji tidak berlaku untuk pemain');
  console.log('0250-jd-kejar: LULUS');
})().catch((e) => { console.error(e); process.exit(1); });
