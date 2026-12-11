// Murka Jhonpeace dandy · Fase A · dasar: config, jam uji (jd_now), fase dunia (jd_fase), jd_view, api_gmJd.
// Jam diatur lewat DtClockOffset (tengah hari WIB, jauh dari batas); tidak ada acak.
const fs = require('fs'), path = require('path');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const WIB = (s) => Date.parse(s + '+07:00');
  const at = (s) => H.sql(`update game.config set value = $1 where key = 'DtClockOffset'`, [String(WIB(s) - Date.now())]);
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const fase = async () => (await H.sql('select game.jd_fase() f'))[0].f;
  const view = async () => (await H.sql('select game.jd_view(null) v'))[0].v;
  const kosong = () => H.sql(`update game.jd_global set umpan_at = null, lumbung_putus_at = null, col_nol_at = null, gerbang_at = null, selesai_at = null where id = 1`);
  const cek = async (waktu, harap, ket) => { await at(waktu); const f = await fase(); assert(f === harap, `${ket || waktu}: fase ${f}, diharapkan ${harap}`); };

  const u = await H.user('kapten1'); await u.call('api_createCharacter', ['Kapten Satu', 'navigator']);
  const gm = await H.user('abuy'); await gm.call('api_createCharacter', ['Abuy GM', 'merchant']);

  // ---- bawaan: harness mematikan JD (JdOn = 0) supaya tes lain tidak bergantung tanggal nyata ----
  await at('2026-12-13T12:00:00');
  assert((await fase()) === 'off', 'JdOn = 0 -> off');
  assert((await view()) === null, 'jd_view null saat off');
  assert(!('jd' in await u.call('api_getGameState', [null])), 'state tanpa kunci jd saat off');

  // ---- config bawaan ada ----
  const k = Object.fromEntries((await H.sql(`select key, value from game.config where key like 'Jd%'`)).map(r => [r.key, r.value]));
  assert(k.JdGosipA === '2026-12-12' && k.JdGosipB === '2026-12-16' && k.JdMulai === '2026-12-20T10:00:00+07:00', 'tanggal bawaan: ' + JSON.stringify(k));
  assert(k.JdTenang === '2026-12-25' && k.JdBobby === '2026-12-27' && k.JdAkhir === '2027-01-10' && k.JdTonyMode === '', 'config bawaan lain');
  assert(k.JdColHp === '800855' && k.JdJhonHp === '80000', 'HP bawaan');
  const g = (await H.sql('select * from game.jd_global'));
  assert(g.length === 1 && Number(g[0].col_hp) === 800855 && Number(g[0].jhon_hp) === 80000, 'jd_global satu baris');

  await cfg('JdOn', '1');

  // ---- jalur waktu (tanpa perubahan keadaan dunia) ----
  await cek('2026-12-11T12:00:00', 'off', 'sebelum JdGosipA');
  await cek('2026-12-12T12:00:00', 'gosipA');
  await cek('2026-12-15T23:00:00', 'gosipA', 'sehari sebelum B');
  await cek('2026-12-16T12:00:00', 'gosipB');
  await cek('2026-12-20T09:00:00', 'gosipB', 'sebelum JdMulai 10.00');
  await cek('2026-12-20T11:00:00', 'cegat1');
  await cek('2026-12-24T12:00:00', 'cegat1');
  await cek('2026-12-25T12:00:00', 'tenang', '25 Des laut tenang');
  await cek('2026-12-26T12:00:00', 'cegat1', '26 Des cegatan kembali');

  // gosip & view per fase
  await at('2026-12-13T12:00:00');
  let v = await view();
  assert(v && v.fase === 'gosipA' && v.gosip === 1 && v.mbGugur === false && v.bobby === false && v.tenang === false, 'view gosipA: ' + JSON.stringify(v));
  assert(Number(v.now) > WIB('2026-12-13T11:00:00') && Number(v.now) < WIB('2026-12-13T13:00:00'), 'view.now memakai jam JD');
  await at('2026-12-17T12:00:00');
  v = await view(); assert(v.fase === 'gosipB' && v.gosip === 2, 'view gosipB');
  await at('2026-12-21T12:00:00');
  v = await view(); assert(v.fase === 'cegat1' && v.gosip === 0, 'view cegat1 tanpa gosip periode');
  await at('2026-12-25T12:00:00');
  v = await view(); assert(v.fase === 'tenang' && v.tenang === true, 'view tenang');

  // state klien: kunci jd muncul lewat getGameState selama fase, tanpa teks hadiah
  await at('2026-12-13T12:00:00');
  const s = await u.call('api_getGameState', [null]);
  assert(s.jd && s.jd.fase === 'gosipA' && s.jd.gosip === 1, 'getGameState memuat jd: ' + JSON.stringify(s.jd));
  assert(!/hadiah|gold|keping|kolam|tanda jasa/i.test(JSON.stringify(s.jd)), 'jd_view tanpa info hadiah');

  // ---- keadaan dunia menggerakkan fase pasca-JdMulai ----
  await at('2026-12-26T12:00:00');
  await H.sql(`update game.jd_global set lumbung_putus_at = now() where id = 1`);
  assert((await fase()) === 'cegat2', 'lumbung putus -> cegat2');
  await at('2026-12-25T12:00:00');
  assert((await fase()) === 'tenang', 'tenang menang atas cegat2');
  await at('2026-12-28T12:00:00');
  await H.sql(`update game.jd_global set col_nol_at = now() where id = 1`);
  assert((await fase()) === 'serbu', 'Colosseum tumbang -> serbu');
  await at('2026-12-25T12:00:00');
  assert((await fase()) === 'tenang', 'tenang menang atas serbu');
  await at('2026-12-31T12:00:00');
  await H.sql(`update game.jd_global set gerbang_at = now() where id = 1`);
  assert((await fase()) === 'gelanggang', 'gerbang tertarik -> gelanggang');
  await at('2026-12-25T12:00:00');
  assert((await fase()) === 'gelanggang', 'tenang tidak menimpa gelanggang');
  await at('2027-01-03T12:00:00');
  await H.sql(`update game.jd_global set selesai_at = now() where id = 1`);
  assert((await fase()) === 'selesai', 'Jhonpeace terusir -> selesai');
  let b = (await H.sql('select game.jd_berjalan() b'))[0].b;
  assert(b === false, 'jd_berjalan false saat selesai');
  await at('2026-12-31T12:00:00'); await kosong();
  await H.sql(`update game.jd_global set gerbang_at = now() where id = 1`);
  b = (await H.sql('select game.jd_berjalan() b'))[0].b;
  assert(b === true, 'jd_berjalan true saat gelanggang');

  // ---- JdAkhir (batas darurat) dan JdOn (rem darurat) ----
  await H.sql(`update game.jd_global set selesai_at = now() where id = 1`);
  await at('2027-01-10T12:00:00'); assert((await fase()) === 'selesai', 'hari JdAkhir masih berlaku');
  await at('2027-01-11T12:00:00'); assert((await fase()) === 'off', 'lewat JdAkhir -> off');
  assert((await view()) === null, 'view null sesudah JdAkhir (Mas Bhims belum gugur)');
  await kosong();
  await at('2026-12-21T12:00:00'); assert((await fase()) === 'cegat1', 'pulih');
  await cfg('JdOn', '0'); assert((await fase()) === 'off', 'JdOn=0 -> off di tengah event');
  assert((await view()) === null, 'JdOn=0 -> view null');
  await cfg('JdOn', '1');

  // ---- Mas Bhims gugur / Bobby ----
  await at('2026-12-26T22:00:00');
  await H.sql(`update game.jd_global set umpan_at = now() where id = 1`);
  v = await view(); assert(v.mbGugur === true && v.bobby === false, 'malam 26 Des: Mas Bhims gugur, Bobby belum: ' + JSON.stringify(v));
  await at('2026-12-27T12:00:00');
  v = await view(); assert(v.mbGugur === true && v.bobby === true, 'Bobby tampil 27 Des');
  await at('2027-01-11T12:00:00');
  v = await view(); assert(v && v.fase === 'off' && v.mbGugur === true && v.bobby === true && v.gosip === 0, 'sesudah JdAkhir Mas Bhims tetap gugur: ' + JSON.stringify(v));
  await cfg('JdOn', '0'); assert((await view()) === null, 'JdOn=0 -> null walau Mas Bhims gugur');
  await cfg('JdOn', '1'); await kosong();

  // ---- baca tanggal config: tanpa zona = WIB, gagal parse = bawaan ----
  const ms = async (t) => { const r = (await H.sql('select game.jd_ms_of($1) m', [t]))[0].m; return r === null ? null : Number(r); };
  assert(await ms('2026-12-20') === WIB('2026-12-20T00:00:00'), 'tanggal polos = 00.00 WIB');
  assert(await ms('2026-12-20 10:00') === WIB('2026-12-20T10:00:00'), 'tanpa zona = WIB');
  assert(await ms('2026-12-20T10:00:00+07:00') === WIB('2026-12-20T10:00:00'), 'dengan zona +07:00');
  assert(await ms('2026-12-20T03:00:00Z') === WIB('2026-12-20T10:00:00'), 'dengan zona Z');
  assert(await ms('bukan tanggal') === null && await ms('') === null, 'gagal parse = null');
  await cfg('JdMulai', 'rusak');
  await at('2026-12-21T12:00:00'); assert((await fase()) === 'cegat1', 'JdMulai rusak jatuh ke bawaan');
  await cfg('JdMulai', '2026-12-20T10:00:00+07:00');
  await cfg('JdTenang', '2026-12-22, 2026-12-25');
  await cek('2026-12-22T12:00:00', 'tenang', 'daftar tenang dengan spasi');
  await cfg('JdTenang', '2026-12-25');

  // ---- api_gmJd: hanya GM ----
  await H.expectError(() => u.call('api_gmJd', ['status']), /khusus GM/);
  await H.expectError(() => u.call('api_gmJd', ['tony', 'normal']), /khusus GM/);
  await at('2026-12-21T12:00:00');
  let st = await gm.call('api_gmJd', ['status']);
  assert(st.on === true && st.fase === 'cegat1' && st.tonyMode === '' && st.tonyBeku === true && Number(st.mulai) === WIB('2026-12-20T10:00:00'), 'status GM: ' + JSON.stringify(st));
  st = await gm.call('api_gmJd', ['tony', 'normal']);
  assert(st.tonyMode === 'normal' && st.tonyBeku === false, 'Kembalikan Tony');
  assert((await H.sql(`select value from game.config where key = 'JdTonyMode'`))[0].value === 'normal', 'tersimpan di config');
  st = await gm.call('api_gmJd', ['tony', 'beku']); assert(st.tonyMode === 'beku' && st.tonyBeku === true, 'Paksa hilang');
  st = await gm.call('api_gmJd', ['tony', 'jadwal']); assert(st.tonyMode === '' && st.tonyBeku === true, 'Ikut jadwal (sesudah JdMulai = hilang)');
  await H.expectError(() => gm.call('api_gmJd', ['tony', 'ngawur']), /Mode Tony tidak dikenal/);
  await H.expectError(() => gm.call('api_gmJd', ['ledakkan']), /Aksi tidak dikenal/);
  assert((await H.sql(`select value from game.config where key = 'JdTonyMode'`))[0].value === '', 'mode salah tidak mengubah config');

  // ---- idempoten: migrasi diulang tidak menimpa config GM maupun keadaan dunia ----
  await gm.call('api_gmJd', ['tony', 'normal']);
  await H.sql(`update game.jd_global set col_hp = 500000 where id = 1`);
  const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0161-jd-dasar.sql'), 'utf8');
  await H.db.exec(sql); await H.db.exec(sql);
  assert((await H.sql(`select value from game.config where key = 'JdTonyMode'`))[0].value === 'normal', 'JdTonyMode tidak tertimpa');
  const g2 = await H.sql('select * from game.jd_global');
  assert(g2.length === 1 && Number(g2[0].col_hp) === 500000, 'jd_global tidak tertimpa');
  assert((await fase()) === 'cegat1', 'fungsi tetap jalan sesudah diulang');

  console.log('JD DASAR TESTS PASSED');
})().catch(e => { console.error(e); process.exit(1); });
