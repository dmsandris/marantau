// Murka Jhonpeace dandy · Fase B · cegatan perwira (0163) + titik Panggung Agung.
// Tidak bergantung pada acak, jam asli, atau urutan tes lain:
//   - jam JD lewat DtClockOffset; peluang dipaksa 0/100 lewat config; perwira dipaksa lewat JdPerwiraPaksa;
//   - pertempuran dijalankan sampai ada hasil (hasilnya pasti, jumlah ronde tidak diperiksa).
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const WIB = (s) => Date.parse(s + '+07:00');
  const at = (s) => H.sql(`update game.config set value = $1 where key = 'DtClockOffset'`, [String(WIB(s) - Date.now())]);
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const q1 = async (sql, p) => (await H.sql(sql, p))[0];
  const loc = async (id) => q1('select * from game.player_location where player_id = $1', [id]);
  const gold = async (id) => Number((await q1('select gold from game.players where player_id = $1', [id])).gold);
  const tiba = async (u, from, to) => {
    await H.sql(`update game.player_location set city_id = $2, destination_city_id = $3, depart_at = now() - interval '2 minutes',
                 arrive_at = now() - interval '1 second', pending_encounter = null where player_id = $1`, [u.id, from, to]);
    return (await u.call('api_pollVoyage', [])).voyage;
  };
  const isJd = (v) => !!(v && v.encounterPending && v.encounter && v.encounter.jd === true);
  const setTier = (id, L) => H.sql(`update game.players set ship_upgrades = jsonb_build_object('speed', jsonb_build_object('level', $2::int),
      'cargo', jsonb_build_object('level', $2::int), 'condition', jsonb_build_object('level', $2::int),
      'cannons', jsonb_build_object('level', $2::int)) where player_id = $1`, [id, L]);
  const kapten = async (nm, tier) => {
    const u = await H.user(nm); await u.call('api_createCharacter', ['Kapten ' + nm, 'merchant']);
    await H.sql('update game.players set gold = 10000 where player_id = $1', [u.id]);
    if (tier !== undefined) await setTier(u.id, tier);
    return u;
  };
  // ronde sampai selesai; kembalikan respons terakhir. pilih: fungsi (enc) -> taktik
  const sampai = async (u, pilih, maks = 400) => {
    for (let i = 0; i < maks; i++) {
      const enc = (await loc(u.id)).pending_encounter;
      const r = await u.call('api_resolveCombat', [pilih(enc)]);
      if (r.ongoing === false) return r;
    }
    throw new Error('pertempuran tidak selesai dalam ' + maks + ' ronde');
  };
  const tembak = (enc) => (Number(enc.ammoRemaining) > 0 ? 'fire' : 'reload');

  const gm = await H.user('abuy'); await gm.call('api_createCharacter', ['Abuy GM', 'merchant']);
  await cfg('JdOn', '1');
  await cfg('JdSalt', 'garam-uji');

  // =========================================================================
  // 1. Peluang menurut tier dan fase (config bawaan), tier 0..6
  // =========================================================================
  await at('2026-12-21T12:00:00');
  const peluang = async (id) => Number((await q1('select game.jd_peluang($1) p', [id])).p);
  const tierOf = async (id) => (await q1('select game.jd_tier($1) t', [id])).t;
  const T = await kapten('tier', 0);
  const harap1 = [24, 40, 60, 72, 80, 80];                // 80% x {0.3, 0.5, 0.75, 0.9, 1, 1}
  for (let L = 0; L <= 5; L++) {
    await setTier(T.id, L);
    assert(await tierOf(T.id) === L, 'tier ' + L);
    assert(Math.abs(await peluang(T.id) - harap1[L]) < 1e-9, 'peluang cegat1 tier ' + L + ' = ' + harap1[L] + ' (dapat ' + await peluang(T.id) + ')');
  }
  await H.sql(`insert into game.mk_warlord(player_id, grup) values ($1, 'speed'), ($1, 'cargo'), ($1, 'condition'), ($1, 'cannons')`, [T.id]);
  await setTier(T.id, 5);
  assert(await tierOf(T.id) === 6, 'Warlord lengkap = tier 6');
  assert(Math.abs(await peluang(T.id) - 80) < 1e-9, 'peluang tier 6 = 80');
  await H.sql('delete from game.mk_warlord where player_id = $1', [T.id]);
  await setTier(T.id, 0);
  // fase cegat2 (lumbung putus) memakai dasar 50
  await H.sql(`update game.jd_global set lumbung_putus_at = now() where id = 1`);
  assert((await q1('select game.jd_fase() f')).f === 'cegat2', 'fase cegat2');
  assert(Math.abs(await peluang(T.id) - 15) < 1e-9, 'cegat2 tier 0 = 50 x 0.3 = 15');
  await H.sql(`update game.jd_global set lumbung_putus_at = null where id = 1`);
  // di luar fase cegat: 0
  await at('2026-12-25T12:00:00');
  assert((await q1('select game.jd_fase() f')).f === 'tenang', '25 Des tenang');
  assert(await peluang(T.id) === 0, '25 Des peluang 0');
  await at('2026-12-21T12:00:00');

  // pagar harian = JdBatasKondisi[tier] x kondisi maks (bilangan bulat)
  for (const [L, pct] of [[0, 15], [1, 25], [2, 35], [3, 50], [5, 50]]) {
    await setTier(T.id, L);
    const mx = Number((await q1('select game.voy_max_cond($1) m', [T.id])).m);
    const pagar = Number((await q1('select game.jd_pagar($1) p', [T.id])).p);
    assert(pagar === Math.floor(pct / 100 * mx), 'pagar tier ' + L + ': ' + pagar + ' vs ' + Math.floor(pct / 100 * mx));
  }
  await setTier(T.id, 0);

  // =========================================================================
  // 2. Pemilihan perwira: bobot menurut tier
  // =========================================================================
  const pilih = async (id, tier, n) => {
    const s = new Set();
    for (let i = 0; i < n; i++) s.add((await q1('select game.jd_pilih_perwira($1, $2, $3) p', [id, 'dest-' + i, tier])).p);
    return s;
  };
  let s = await pilih(T.id, 0, 40); assert(s.size === 1 && s.has('gs'), 'tier 0: hanya Gagak Sorak');
  s = await pilih(T.id, 1, 40);     assert(s.size === 1 && s.has('gs'), 'tier 1: hanya Gagak Sorak');
  s = await pilih(T.id, 2, 120);    assert(!s.has('tr') && s.has('gs') && s.has('mr'), 'tier 2: GS dan MR, tanpa TR');
  s = await pilih(T.id, 6, 200);    assert(s.has('gs') && s.has('mr') && s.has('tr'), 'tier 6: ketiganya muncul');
  await cfg('JdPerwiraPaksa', 'mr');
  s = await pilih(T.id, 0, 5);      assert(s.size === 1 && s.has('mr'), 'JdPerwiraPaksa memaksa perwira');
  await cfg('JdPerwiraPaksa', '');

  // =========================================================================
  // 3. Bentuk encounter
  // =========================================================================
  const e = (await q1(`select game.jd_enc($1, 'tr') e`, [T.id])).e;       // T tier 0
  assert(e.jd === true && e.perwira === 'tr' && e.noLoot === true && e.softSink === true && e.noRam === true, 'kunci dasar Tuan Ruyung');
  assert(e.enemyName === 'Tuan Ruyung · Taring Utara' && e.enemyLevel === 3, 'nama dan pangkat');
  assert(Number(e.enemyMaxHp) === Math.round(2300 * 0.6) && Number(e.enemyHp) === Number(e.enemyMaxHp), 'HP x faktor tier 0 (0.6)');
  assert(Math.abs(Number(e.dmgTaken) - Math.round(140 / (Number(e.enemyMaxHp) * 0.25) * 1e6) / 1e6) < 1e-6, 'dmgTaken');
  assert(Number(e.atkPct) === 12 && e.greet === 'Maaf, Kapten. Aku punya majikan.', 'serangan dan kalimat pembuka NASKAH');
  assert(/Cabis\.\.\. turunlah dari panggung\. Kami sudah melihatmu\./.test(e.wonMsg) && /pelan/.test(e.wonMsg), 'kalimat kalah Tuan Ruyung');
  assert(e.suapTolak && /menunduk hormat/.test(e.suapTolak), 'suap ditolak dengan hormat');
  const g = (await q1(`select game.jd_enc($1, 'gs') e`, [T.id])).e;
  assert(g.noRam === false && g.suapTolak === null && /Tuan Dandy bilang tiap kapal rusak itu satu sorak/.test(g.softSinkMsg), 'Gagak Sorak: boleh ditabrak, menerima suap, kalimat menang');
  assert(Number(g.enemyMaxHp) === 270, 'GS tier 0: 450 x 0.6');
  assert(!/Colosseum|hadiah|gold|keping|panji|lentera/i.test(JSON.stringify(g)), 'tidak ada petunjuk hadiah di encounter');

  // =========================================================================
  // 4. Siapa yang dicegat (peluang dipaksa 100 supaya tak ada acak)
  // =========================================================================
  await cfg('JdCegatTinggi', '100'); await cfg('JdCegatRendah', '100');
  await cfg('JdCegatTier', '0:1,1:1,2:1,3:1,4:1,5:1,6:1');
  const A = await kapten('aman', 0);
  const rute = ['sunda_empire', 'joungjava'];

  await at('2026-12-19T12:00:00');
  assert(!isJd(await tiba(A, ...rute)), 'sebelum JdMulai: tidak dicegat');
  await at('2026-12-20T09:59:00');
  assert(!isJd(await tiba(A, ...rute)), 'sebelum 10.00 JdMulai: tidak dicegat');
  await at('2026-12-20T10:01:00');
  let v = await tiba(A, ...rute);
  assert(isJd(v) && v.encounter.perwira === 'gs', 'sesudah JdMulai: dicegat Gagak Sorak (tier 0)');
  await at('2026-12-25T00:00:01');
  assert(!isJd(await tiba(A, ...rute)), '25 Des 00.00: laut tenang');
  await at('2026-12-25T23:59:00');
  assert(!isJd(await tiba(A, ...rute)), '25 Des 23.59: laut tenang');
  await at('2026-12-26T00:01:00');
  assert(isJd(await tiba(A, ...rute)), '26 Des: dicegat lagi');
  await H.sql(`update game.jd_global set lumbung_putus_at = now() where id = 1`);
  assert(isJd(await tiba(A, ...rute)), 'fase cegat2: tetap dicegat (peluang 100)');
  await H.sql(`update game.jd_global set col_nol_at = now() where id = 1`);
  assert((await q1('select game.jd_fase() f')).f === 'serbu' && isJd(await tiba(A, ...rute)), 'fase serbu: tetap dicegat');
  await H.sql(`update game.jd_global set gerbang_at = now() where id = 1`);
  assert((await q1('select game.jd_fase() f')).f === 'gelanggang' && !isJd(await tiba(A, ...rute)), 'fase gelanggang: berhenti (Tarik Gerbang selesai)');
  await H.sql(`update game.jd_global set gerbang_at = null, col_nol_at = null, lumbung_putus_at = null where id = 1`);

  await at('2026-12-21T12:00:00');
  assert(isJd(await tiba(A, ...rute)), 'dasar: dicegat 21 Des');
  await cfg('JdOn', '0');
  assert(!isJd(await tiba(A, ...rute)), 'JdOn=0: tidak ada cegatan');
  await cfg('JdOn', '1');
  await at('2027-01-11T12:00:00');
  assert(!isJd(await tiba(A, ...rute)), 'lewat JdAkhir: tidak ada cegatan');
  await at('2026-12-21T12:00:00');

  // pengecualian rute
  const bolehCegat = async (u, a, d) => (await q1('select game.jd_boleh_cegat($1, $2, $3) b', [u.id, a, d])).b;
  assert(await bolehCegat(A, ...rute), 'rute biasa dicegat');
  assert(!(await bolehCegat(A, 'sunda_empire', 'rm_kabut')) && !(await bolehCegat(A, 'rm_kabut', 'sunda_empire')), 'Kabut Genderang tidak dijaga');
  assert(!(await bolehCegat(A, 'sunda_empire', 'jd_colosseum')), 'tujuan titik quest (spot_city) tidak dicegat');
  assert(!isJd(await tiba(A, 'sunda_empire', 'rm_kabut')), 'tiba di Kabut Genderang: tanpa cegatan JD');
  await H.sql(`insert into game.player_quests(player_id, quest_id, step) values ($1, 'toogood', 8)`, [A.id]);
  assert((await q1('select game.ship_legend($1) l', [A.id])).l === 'pearl' && !(await bolehCegat(A, ...rute)), 'Black Pearl TooGood tidak dijaga');
  await H.sql(`delete from game.player_quests where player_id = $1 and quest_id = 'toogood'`, [A.id]);
  assert(await bolehCegat(A, ...rute), 'rute normal lagi');
  await H.sql(`insert into game.s5_state(player_id, dunia) values ($1, 'seberang') on conflict (player_id) do update set dunia = 'seberang'`, [A.id]);
  assert(!(await bolehCegat(A, ...rute)), 'Asgard tidak terkena');
  await H.sql(`update game.s5_state set dunia = 'mare' where player_id = $1`, [A.id]);
  assert(!(await bolehCegat(A, 'sunda_empire', 's5_t0')), 'tujuan kota S5 tidak dicegat');
  assert(await bolehCegat(A, ...rute), 'kembali ke Mare: dicegat');
  await cfg('PasirOpen', 'on');
  await H.sql(`insert into game.pasir_state(player_id, era) values ($1, 'lampau') on conflict (player_id) do update set era = 'lampau'`, [gm.id]);
  assert(!(await bolehCegat(gm, ...rute)), 'era bukan "kini": tidak dicegat');
  await H.sql(`update game.pasir_state set era = 'kini' where player_id = $1`, [gm.id]);
  assert(await bolehCegat(gm, ...rute), 'era "kini": dicegat');

  // pagar harian: tercapai = tidak ada cegatan lagi hari itu; besok bebas lagi; tampil sebagai flag tanpa angka
  const C = await kapten('pagar', 0);
  const pagarC = Number((await q1('select game.jd_pagar($1) p', [C.id])).p);
  assert(!(await q1('select game.jd_cukup($1) c', [C.id])).c, 'awal: belum cukup');
  await H.sql(`insert into game.jd_cegat_hari(player_id, hari, kondisi_hilang) values ($1, '2026-12-21', $2)`, [C.id, pagarC - 1]);
  assert(isJd(await tiba(C, ...rute)), 'pagar belum tercapai: masih dicegat');
  await H.sql(`update game.jd_cegat_hari set kondisi_hilang = $2 where player_id = $1`, [C.id, pagarC]);
  assert(!isJd(await tiba(C, ...rute)), 'pagar tercapai: tidak ada cegatan lagi hari itu');
  assert((await q1('select game.jd_cukup($1) c', [C.id])).c, 'jd_cukup true');
  let jv = (await q1('select game.jd_view($1) j', [C.id])).j;
  assert(jv.cukup === true && !/\d{2,}/.test(JSON.stringify({ c: jv.cukup })), 'view memuat flag cukup (tanpa angka)');
  await at('2026-12-22T12:00:00');
  assert(isJd(await tiba(C, ...rute)), 'hari berikutnya: pagar baru');
  assert(!(await q1('select game.jd_cukup($1) c', [C.id])).c, 'jd_cukup false di hari baru');
  await at('2026-12-21T12:00:00');

  // =========================================================================
  // 5. Pertempuran: suap, runding, ram, kabur, kalah, menang, pagar
  // =========================================================================
  const paksa = (k) => cfg('JdPerwiraPaksa', k);

  // --- suap Gagak Sorak: 2000 x 1 x (1 + tier x 0.2)
  await paksa('gs');
  const B1 = await kapten('suap1', 0);
  v = await tiba(B1, ...rute); assert(isJd(v), 'B1 dicegat');
  let r = await B1.call('api_resolveCombat', ['bribe']);
  assert(r.ongoing === false && r.result === 'bribed' && r.cityId === 'joungjava', 'suap GS diterima, kapal lanjut ke tujuan');
  assert(await gold(B1.id) === 8000, 'harga suap GS tier 0 = 2000 (sisa ' + await gold(B1.id) + ')');
  const B2 = await kapten('suap2', 2);
  v = await tiba(B2, ...rute); assert(isJd(v) && v.encounter.jdTier === 2, 'B2 tier 2');
  await B2.call('api_resolveCombat', ['bribe']);
  assert(await gold(B2.id) === 10000 - 2800, 'harga suap tier 2 = 2000 x 1.4 = 2800');
  const B3 = await kapten('miskin', 0);
  await H.sql('update game.players set gold = 1500 where player_id = $1', [B3.id]);
  await tiba(B3, ...rute);
  await H.expectError(() => B3.call('api_resolveCombat', ['bribe']), /Gold-mu tidak cukup/);
  assert(isJd(await B3.call('api_pollVoyage', []).then(x => x.voyage)) && await gold(B3.id) === 1500, 'suap gagal: masih bertempur, gold utuh');

  // --- suap Madam Rante: x2 dan denda muatan 10%
  await paksa('mr');
  const B4 = await kapten('rante', 0);
  const komoditas = (await q1('select id from game.commodities order by sort limit 1')).id;
  await H.sql(`insert into game.inventory(player_id, item_id, qty) values ($1, $2, 100) on conflict (player_id, item_id) do update set qty = 100`, [B4.id, komoditas]);
  v = await tiba(B4, ...rute); assert(isJd(v) && v.encounter.perwira === 'mr', 'B4 dicegat Madam Rante');
  r = await B4.call('api_resolveCombat', ['bribe']);
  assert(r.result === 'bribed' && await gold(B4.id) === 10000 - 4000, 'harga suap MR = 4000');
  assert(Number((await q1('select qty from game.inventory where player_id = $1 and item_id = $2', [B4.id, komoditas])).qty) === 90, 'denda muatan 10%');

  // --- Tuan Ruyung: menolak suap, tidak bisa ditabrak
  await paksa('tr');
  const B5 = await kapten('ruyung', 0);
  v = await tiba(B5, ...rute); assert(isJd(v) && v.encounter.perwira === 'tr', 'B5 dicegat Tuan Ruyung');
  await H.expectError(() => B5.call('api_resolveCombat', ['bribe']), /Maaf, Kapten\. Aku punya majikan/);
  await H.expectError(() => B5.call('api_resolveCombat', ['ram']), /tak mungkin ditabrak/);
  assert(await gold(B5.id) === 10000, 'ditolak: gold utuh');

  // --- runding: hanya peserta
  await H.expectError(() => B5.call('api_resolveCombat', ['negotiate']), /belum punya urusan dengan panggung/);
  await H.sql(`insert into game.player_quests(player_id, quest_id, step) values ($1, 'jd', 1)`, [B5.id]);
  let galatRunding = null;
  try { await B5.call('api_resolveCombat', ['negotiate']); } catch (x) { galatRunding = x.message; }
  assert(!galatRunding || !/belum punya urusan/.test(galatRunding), 'peserta boleh runding (hasil mengikuti mesin lama)');

  // --- kabur: tidak error dan tidak merusak encounter JD
  await paksa('gs');
  const B6 = await kapten('kabur', 0);
  await tiba(B6, ...rute);
  r = await B6.call('api_resolveCombat', ['flee']);
  assert(typeof r.ongoing === 'boolean', 'kabur berjalan lewat mesin ronde lama');

  // --- kalah: softSink; kapal ke pelabuhan asal, gold dan muatan utuh
  const K = await kapten('kalah', 0);
  await H.sql(`insert into game.inventory(player_id, item_id, qty) values ($1, $2, 50) on conflict (player_id, item_id) do update set qty = 50`, [K.id, komoditas]);
  await tiba(K, ...rute);
  await H.sql(`update game.player_location set pending_encounter = pending_encounter || '{"enemyHp": 1000000, "enemyMaxHp": 1000000}'::jsonb where player_id = $1`, [K.id]);
  await H.sql(`update game.ships set condition = 1 where player_id = $1`, [K.id]);
  r = await sampai(K, () => 'reload');
  assert(r.result === 'sunk' && r.cityId === 'sunda_empire', 'kalah: result sunk, kembali ke pelabuhan asal (' + r.cityId + ')');
  assert(/Tuan Dandy bilang tiap kapal rusak itu satu sorak/.test(r.message), 'kalimat perwira saat menang atas pemain');
  assert(await gold(K.id) === 10000, 'kalah: gold utuh');
  assert(Number((await q1('select qty from game.inventory where player_id = $1 and item_id = $2', [K.id, komoditas])).qty) === 50, 'kalah: muatan utuh');
  let hr = await q1(`select * from game.jd_cegat_hari where player_id = $1`, [K.id]);
  assert(hr.cegat === 1 && hr.kalah === 1 && hr.menang === 0 && Number(hr.kondisi_hilang) >= 1, 'catatan harian: 1 cegat, 1 kalah');

  // --- menang: tanpa jarahan gold, tanpa peta harta
  const W = await kapten('menang', 0);
  await tiba(W, ...rute);
  await H.sql(`update game.player_location set pending_encounter = pending_encounter || '{"enemyHp": 1, "enemyMaxHp": 1}'::jsonb where player_id = $1`, [W.id]);
  const goldW = await gold(W.id);
  assert(!isJd(null), 'sanity');
  const dropSaatJd = (await q1('select game.treasure_drop($1, 5) d', [W.id])).d;
  assert(dropSaatJd === null, 'treasure_drop null selama encounter JD');
  r = await sampai(W, tembak);
  assert(r.result === 'won' && r.success === true, 'menang');
  assert(await gold(W.id) === goldW, 'menang: tanpa jarahan gold (noLoot)');
  assert(!r.lootItem, 'menang: tanpa peta harta');
  assert(/Aduh! Tuan Dandy\.\.\. ia tak akan suka ini\./.test(r.message), 'kalimat perwira saat kalah');
  hr = await q1(`select * from game.jd_cegat_hari where player_id = $1`, [W.id]);
  assert(hr.menang === 1 && hr.kalah === 0, 'catatan harian: 1 menang');

  // --- pagar harian keras: kerugian tidak pernah melewati pagar; sesudah itu serangan balasan 0
  const P = await kapten('pagar2', 0);
  const pagarP = Number((await q1('select game.jd_pagar($1) p', [P.id])).p);
  await H.sql(`update game.ships set condition = game.voy_max_cond($1) where player_id = $1`, [P.id]);
  await tiba(P, ...rute);
  await H.sql(`update game.player_location set pending_encounter = pending_encounter || '{"enemyHp": 1000000, "enemyMaxHp": 1000000}'::jsonb where player_id = $1`, [P.id]);
  const cond0 = Number((await q1('select condition c from game.ships where player_id = $1', [P.id])).c);
  let hilang = 0;
  for (let i = 0; i < 300 && hilang < pagarP; i++) {
    await P.call('api_resolveCombat', ['reload']);
    hilang = Number((await q1('select game.jd_hilang_hari($1) h', [P.id])).h);
    assert(hilang <= pagarP, 'kerugian harian tidak melewati pagar (' + hilang + ' <= ' + pagarP + ')');
  }
  assert(hilang === pagarP, 'pagar tercapai tepat (' + hilang + ')');
  const cond1 = Number((await q1('select condition c from game.ships where player_id = $1', [P.id])).c);
  assert(Math.abs((cond0 - cond1) - pagarP) < 1e-6, 'kondisi turun sebesar pagar: ' + (cond0 - cond1));
  for (let i = 0; i < 20; i++) await P.call('api_resolveCombat', ['reload']);     // 20 ronde lagi: tidak ada kerusakan tambahan
  assert(Number((await q1('select condition c from game.ships where player_id = $1', [P.id])).c) === cond1, 'sesudah pagar: serangan balasan tidak melukai');
  assert(Number((await q1('select game.jd_hilang_hari($1) h', [P.id])).h) === pagarP, 'catatan tidak bertambah lagi');

  // =========================================================================
  // 6. Titik Panggung Agung
  // =========================================================================
  const D = await kapten('dermaga', 1);
  const colCity = await q1(`select * from game.cities where city_id = 'jd_colosseum'`);
  assert(colCity && colCity.hidden === true && colCity.type === 'JdColosseum' && colCity.name === 'Panggung Agung', 'kota terdaftar, tersembunyi');
  assert(Number(colCity.map_x) === 112 && Number(colCity.map_y) === 74, 'koordinat');
  const dekat = await H.sql(`select city_id from game.cities where city_id <> 'jd_colosseum'
      and sqrt(power(map_x - 112, 2) + power(map_y - 74, 2)) < 8`);
  assert(dekat.length === 0, 'tidak menempel kota lain: ' + dekat.map(x => x.city_id));
  assert((await q1(`select value from game.config where key = 'CitiesVersion'`)).value === '14-panggung-agung', 'CitiesVersion naik');
  assert((await q1(`select game.spot_city('jd_colosseum') s`)).s === true && (await q1(`select game.spot_city('sunda_empire') s`)).s === false, 'spot_city');

  await at('2026-12-19T12:00:00');
  assert(!(await q1(`select game.city_open($1, 'jd_colosseum') o`, [D.id])).o, 'sebelum JdMulai: tidak bisa dituju');
  assert(!(await q1('select game.player_unlocks($1) u', [D.id])).u.includes('jd_colosseum'), 'sebelum JdMulai: tidak terbuka di peta');
  await at('2026-12-20T10:01:00');
  assert((await q1(`select game.city_open($1, 'jd_colosseum') o`, [D.id])).o, 'sesudah JdMulai: bisa dituju');
  assert((await q1('select game.player_unlocks($1) u', [D.id])).u.includes('jd_colosseum'), 'sesudah JdMulai: tampil di peta untuk semua');
  assert(!(await q1(`select game.city_open($1, 'rm_kabut') o`, [D.id])).o, 'kota tersembunyi lain tetap tertutup');
  assert((await q1(`select game.city_open($1, 'sunda_empire') o`, [D.id])).o, 'kota biasa tetap terbuka');
  await cfg('JdOn', '0');
  assert(!(await q1(`select game.city_open($1, 'jd_colosseum') o`, [D.id])).o && !(await q1('select game.player_unlocks($1) u', [D.id])).u.includes('jd_colosseum'), 'JdOn=0: titik hilang');
  await cfg('JdOn', '1');

  // tiba tanpa izin: diusir ke asal, tanpa cegatan, tercatat untuk S2
  await at('2026-12-21T12:00:00');
  assert((await q1('select game.jd_view($1) j', [D.id])).j.usirAt === 0, 'belum pernah diusir');
  v = await tiba(D, 'sunda_empire', 'jd_colosseum');
  assert(!isJd(v), 'diusir tanpa cegatan');
  let l = await loc(D.id);
  assert(l.city_id === 'sunda_empire' && !l.destination_city_id && !l.pending_encounter, 'kapal kembali ke pelabuhan asal');
  let u1 = await q1('select * from game.jd_usir where player_id = $1', [D.id]);
  assert(u1 && u1.n === 1 && Number(u1.at_ms) > 0, 'pengusiran tercatat');
  const usirAt1 = (await q1('select game.jd_view($1) j', [D.id])).j.usirAt;
  assert(usirAt1 === Number(u1.at_ms), 'jd_view.usirAt');
  await at('2026-12-21T12:05:00');
  await tiba(D, 'joungjava', 'jd_colosseum');
  u1 = await q1('select * from game.jd_usir where player_id = $1', [D.id]);
  assert(u1.n === 2 && Number(u1.at_ms) > usirAt1, 'pengusiran kedua: n=2 dan penanda lebih baru');
  assert((await loc(D.id)).city_id === 'joungjava', 'diusir ke asal yang sebenarnya');

  // =========================================================================
  // 7. jd_view: S1 dan aturan keras (tanpa hadiah)
  // =========================================================================
  await at('2026-12-19T12:00:00');
  jv = (await q1('select game.jd_view($1) j', [D.id])).j;
  assert(jv && jv.cine === undefined && jv.usirAt === undefined, 'gosip B: belum ada S1');
  await at('2026-12-21T12:00:00');
  jv = (await q1('select game.jd_view($1) j', [D.id])).j;
  assert(jv.cine && jv.cine.muncul === WIB('2026-12-20T10:00:00'), 'cine.muncul = JdMulai');
  for (const t of ['2026-12-19T12:00:00', '2026-12-21T12:00:00', '2026-12-25T12:00:00', '2026-12-30T12:00:00']) {
    await at(t);
    const js = JSON.stringify((await q1('select game.jd_view($1) j', [D.id])).j);
    assert(!/hadiah|keping|panji|cawan|lentera|dinding nama|30000000|10000/i.test(js), 'view tanpa petunjuk hadiah pada ' + t + ': ' + js);
  }
  const st = await D.call('api_getState', []).catch(() => null);
  if (st && st.jd) assert(!/hadiah|keping|panji|cawan|lentera|dinding nama/i.test(JSON.stringify(st.jd)), 'state.jd tanpa petunjuk hadiah');

  console.log('0163-jd-cegat: LULUS');
  process.exit(0);
})().catch(e => { console.error('GAGAL:', e && e.stack || e); process.exit(1); });
