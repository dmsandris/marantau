// Murka Jhonpeace dandy · Fase A · sakelar Tony and Gank (jd_tony_beku, pembungkus tony_active dan th_rabu).
// Keputusan GM 11 Des: Tony hilang sampai GM menekan "Kembalikan Tony"; tidak lepas oleh JdAkhir atau selesainya event.
// Jam JD diatur lewat DtClockOffset (tengah hari WIB); peluang Tony dipaksa 100; tidak ada acak.
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const now = Date.now(), H1 = 3600000;
  const WIB = (s) => Date.parse(s + '+07:00');
  const at = (s) => H.sql(`update game.config set value = $1 where key = 'DtClockOffset'`, [String(WIB(s) - Date.now())]);
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const getCfg = async (k) => (await H.sql('select value from game.config where key = $1', [k]))[0].value;
  const aktif = async () => (await H.sql(`select (game.tony_active('sunda_empire', 'toogood')).id is not null a`))[0].a;
  const beku = async () => (await H.sql('select game.jd_tony_beku() b'))[0].b;
  const rabu = async () => (await H.sql('select game.th_rabu() r'))[0].r;
  const buka = async () => (await H.sql('select game.th_open() o'))[0].o;
  const harta = async () => Number((await H.sql('select game.th_harta() h'))[0].h);
  const tiba = async (u, from, to) => {
    await H.sql(`update game.player_location set city_id = $2, destination_city_id = $3, depart_at = now() - interval '2 minutes',
                 arrive_at = now() - interval '1 second', pending_encounter = null where player_id = $1`, [u.id, from, to]);
    return (await u.call('api_pollVoyage', [])).voyage;
  };
  const isTony = (v) => !!(v && v.encounterPending && v.encounter && v.encounter.kind === 'tony');

  const gm = await H.user('abuy'); await gm.call('api_createCharacter', ['Abuy GM', 'merchant']);
  const korban = await H.user('korban'); await korban.call('api_createCharacter', ['Kapten Korban', 'navigator']);
  await H.sql(`update game.players set gold = 10000 where player_id = $1`, [korban.id]);

  // event Tony nyata: peluang 100, jendela waktu nyata (tidak ikut jam JD)
  await gm.call('api_gmTony', ['add', { dest: 'toogood', startAt: now, endAt: now + 2 * H1, chance: 100, kabar: 'diam' }]);
  await cfg('JdOn', '1');
  await cfg('TonyHuntForce', 'on');   // pilihan lama GM; tidak boleh tertimpa

  // ---- sebelum JdMulai: Tony hidup seperti biasa ----
  await at('2026-12-19T12:00:00');
  assert(!(await beku()), 'sebelum JdMulai tidak beku');
  assert(await aktif(), 'tony_active mengembalikan event');
  assert(await rabu() && await buka(), 'Kabut Abu-abu terbuka (TonyHuntForce on)');
  let v = await tiba(korban, 'sunda_empire', 'toogood');
  assert(isTony(v), 'korban dikepung Tony sebelum JdMulai');
  await korban.call('api_tonyRaid', ['serah']);
  const hartaAwal = await harta();
  assert(hartaAwal > 0, 'harta Tony bertambah dari korban (' + hartaAwal + ')');

  // ---- sesudah JdMulai: Tony hilang, Kabut Abu-abu tertutup, harta beku ----
  await at('2026-12-20T11:00:00');
  assert(await beku(), 'beku mulai JdMulai');
  assert(!(await aktif()), 'tony_active kosong saat beku');
  assert(!(await rabu()) && !(await buka()), 'th_rabu dan th_open false saat beku (walau TonyHuntForce on)');
  v = await tiba(korban, 'sunda_empire', 'toogood');
  assert(!isTony(v), 'tidak ada Tony saat beku (peluang 100)');
  assert((await harta()) === hartaAwal, 'harta Tony beku');
  assert((await getCfg('TonyHuntForce')) === 'on', 'TonyHuntForce tidak tertimpa');
  assert((await H.sql(`select count(*)::int n from game.tony_raid where cancelled_at is null`))[0].n === 1, 'event Tony terpasang tidak dihapus');

  // hari laut tenang 25 Des juga beku
  await at('2026-12-25T12:00:00'); assert(await beku() && !(await aktif()), 'beku di hari tenang');

  // ---- tidak lepas sendiri: sesudah selesai dan sesudah JdAkhir ----
  await H.sql(`update game.jd_global set gerbang_at = now(), selesai_at = now() where id = 1`);
  await at('2027-01-05T12:00:00');
  assert((await H.sql('select game.jd_fase() f'))[0].f === 'selesai', 'fase selesai');
  assert(await beku() && !(await aktif()) && !(await rabu()), 'tetap beku sesudah fase selesai');
  v = await tiba(korban, 'sunda_empire', 'toogood'); assert(!isTony(v), 'tidak ada Tony sesudah selesai');
  await at('2027-01-20T12:00:00');
  assert((await H.sql('select game.jd_fase() f'))[0].f === 'off', 'fase off sesudah JdAkhir');
  assert(await beku() && !(await aktif()) && !(await rabu()) && !(await buka()), 'tetap beku sesudah JdAkhir');
  v = await tiba(korban, 'sunda_empire', 'toogood'); assert(!isTony(v), 'tidak ada Tony sesudah JdAkhir');
  assert((await harta()) === hartaAwal, 'harta tetap sama sesudah JdAkhir');

  // ---- hanya GM yang mengembalikan: "Kembalikan Tony" ----
  await H.expectError(() => korban.call('api_gmJd', ['tony', 'normal']), /khusus GM/);
  assert(await beku(), 'bukan GM tidak bisa mengembalikan');
  let st = await gm.call('api_gmJd', ['tony', 'normal']);
  assert(st.tonyMode === 'normal' && st.tonyBeku === false, 'status GM sesudah Kembalikan');
  assert(!(await beku()) && await aktif(), 'Tony kembali (event masih dalam jendela waktunya)');
  assert(await rabu() && await buka(), 'Kabut Abu-abu kembali');
  v = await tiba(korban, 'sunda_empire', 'toogood'); assert(isTony(v), 'Tony menyergap lagi');
  await korban.call('api_tonyRaid', ['serah']);
  assert((await harta()) > hartaAwal, 'harta berjalan lagi');

  // ---- paksa hilang sebelum JdMulai; ikut jadwal; rem darurat JdOn ----
  await at('2026-12-19T12:00:00');
  assert(!(await beku()), 'mode normal: tidak beku');
  await gm.call('api_gmJd', ['tony', 'beku']);
  assert(await beku() && !(await aktif()) && !(await rabu()), 'paksa hilang bekerja sebelum JdMulai');
  await gm.call('api_gmJd', ['tony', 'jadwal']);
  assert((await getCfg('JdTonyMode')) === '' && !(await beku()) && await aktif(), 'ikut jadwal: sebelum JdMulai Tony hidup');
  await at('2026-12-21T12:00:00'); assert(await beku() && !(await aktif()), 'ikut jadwal: sesudah JdMulai beku');
  await cfg('JdOn', '0');
  assert(!(await beku()) && await aktif() && await rabu(), 'JdOn=0 mengembalikan Tony');
  await gm.call('api_gmJd', ['tony', 'beku']);   // GM memaksa hilang, lalu rem darurat tetap menang
  assert(!(await beku()) && await aktif(), 'JdOn=0 menang atas mode beku');
  await cfg('JdOn', '1'); assert(await beku(), 'JdOn=1 lagi: mode beku berlaku');

  // ---- gagal-terbuka: konfigurasi rusak tidak mematikan Tony ----
  await gm.call('api_gmJd', ['tony', 'jadwal']);
  await cfg('JdMulai', 'rusak');   // jatuh ke bawaan: tetap tidak error
  assert(await beku(), 'JdMulai rusak jatuh ke bawaan 20 Des (21 Des = beku)');
  await cfg('JdMulai', '2026-12-20T10:00:00+07:00');
  assert((await getCfg('TonyHuntForce')) === 'on', 'TonyHuntForce tetap utuh sampai akhir');

  console.log('JD TONY TESTS PASSED');
})().catch(e => { console.error(e); process.exit(1); });
