// Daftar kota yang dikirim server: tampilan peta harus SAMA dengan sebelumnya, tetapi kota yang belum
// dikenal pemain tidak ikut terkirim. Termasuk jalur Quest 4 (lokasi yang hanya tampak pada waktu tertentu).
const assert = require('assert');

// Klien (Barsati.html): tujuan malam yang belum ada di cache diambil sekali, lalu muncul di peta.
(() => {
  const fs = require('fs'), path = require('path'), vm = require('vm');
  const src = fs.readFileSync(path.join(__dirname, '..', 'web', 'src', 'Barsati.html'), 'utf8');
  const awal = src.indexOf('  var HIDDEN_QC = '), akhir = src.indexOf("  wrap_('renderSetSailWith_'", awal);
  assert(awal >= 0 && akhir > awal, 'blok syncHiddenCities tidak ditemukan');
  const jalankan = daftarServer => {
    let cache = { version: '1', cities: [{ CityId: 'umum' }] }, panggil = 0, gambar = 0;
    const run = { withSuccessHandler: f => ({ withFailureHandler: () => ({ api_getCities: () => { panggil++; f({ version: '2', cities: daftarServer }); } }) }) };
    const ctx = {
      state: { cities: [{ CityId: 'umum' }], unlocks: [] }, currentPanel: 'setsail', google: { script: { run } },
      getCachedCities_: () => cache, setCachedCities_: (version, cities) => { cache = { version, cities }; },
      cityById_: id => ctx.state.cities.find(c => c.CityId === id), cid: () => 'umum', docked: () => true,
      renderSetSailWith_: o => { gambar++; ctx.syncHiddenCities(o); }
    };
    vm.createContext(ctx);
    vm.runInContext(src.slice(awal, akhir), ctx);
    ctx.syncHiddenCities([{ cityId: 'titik_buta' }]);
    return { panggil, gambar, ada: !!ctx.cityById_('titik_buta') };
  };
  assert.deepStrictEqual(jalankan([{ CityId: 'umum' }, { CityId: 'titik_buta' }]), { panggil: 1, gambar: 1, ada: true });
  assert.deepStrictEqual(jalankan([{ CityId: 'umum' }]), { panggil: 1, gambar: 0, ada: false }, 'tidak berulang tanpa henti');
  console.log('0168 klien: semua pemeriksaan lulus');
})();
(async () => {
  const H = await require('./harness').create();
  const u = await H.user('petakota'); await u.call('api_createCharacter', ['Penggambar Peta', 'explorer']);
  const pid = u.id;
  const clock = f => H.sql(`select game.cfg_set('WorldStartTimestamp', (game.now_ms() - ($1::numeric * game.cfg_num('GameDayLengthRealMinutes', 60) * 60000)::bigint)::text)`, [f]);
  const day = () => clock(0.3), night = () => clock(0.8);
  const go = c => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [pid, c]);
  const quest = (id, step, data) => H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, $2, $3, $4::jsonb)
    on conflict (player_id, quest_id) do update set step = excluded.step, data = excluded.data`, [pid, id, step, JSON.stringify(data || {})]);
  const semua = (await H.sql(`select city_id, hidden from game.cities where type not like 'Ps%' and type not like 'S5%' order by sort, city_id`));
  const umum = semua.filter(c => !c.hidden).map(c => c.city_id);
  const ids = list => list.map(c => c.CityId);
  const ambil = async () => ids((await u.call('api_getCities', [])).cities);
  // saringan yang sama dengan visibleCities_() di klien
  const tampil = (list, s) => list.filter(id => umum.includes(id) || s.unlocks.includes(id) || (s.city && s.city.CityId === id));
  const cekPetaSama = async label => {
    const s = await u.call('api_getGameState', [null]);
    assert.deepStrictEqual(tampil(await ambil(), s), tampil(semua.map(c => c.city_id), s), 'peta berubah: ' + label);
    return s;
  };

  await day();
  const anon = await H.anon();
  assert.deepStrictEqual(ids((await anon.call('api_getCities', [])).cities), umum, 'tanpa login hanya kota umum');

  // pemain baru
  let s = await cekPetaSama('pemain baru');
  const awal = await ambil();
  assert(awal.length < semua.length && umum.every(id => awal.includes(id)), 'pemain baru tidak menerima seluruh daftar');
  assert(!awal.includes('titik_buta') && !awal.includes('pusaran'), 'pemain baru belum menerima lokasi quest');
  const lagi = await u.call('api_getGameState', [s.citiesVersion]);
  assert(!('cities' in lagi), 'versi sama: daftar tidak dikirim ulang');

  // Quest 4 langkah setor: respons aksi itu sendiri sudah membawa data lokasi, walau masih siang
  await quest('barsati', 3, { dice: 1 });
  await go('paradiso');
  await H.sql('update game.players set gold = 200000 where player_id = $1', [pid]);
  const sebelum = (await u.call('api_getGameState', [null])).citiesVersion;
  const r = await u.call('api_barsati', ['pay']);
  assert(ids(r.cities).includes('titik_buta'), 'respons setor membawa data lokasi malam');
  assert(!r.unlocks.includes('titik_buta'), 'siang: belum tampil di peta');
  assert(!ids(r.cities).includes('pusaran'), 'lokasi tahap berikutnya belum dikirim');
  assert.notStrictEqual(r.citiesVersion, sebelum, 'versi berubah saat daftar berubah');
  s = await cekPetaSama('Quest 4 siang');
  assert.strictEqual(s.citiesVersion, r.citiesVersion, 'versi respons aksi = versi state');
  await night();
  s = await cekPetaSama('Quest 4 malam');
  assert(s.unlocks.includes('titik_buta'), 'malam: tampil di peta');
  assert.strictEqual(s.citiesVersion, r.citiesVersion, 'pergantian siang-malam tidak mengubah versi');
  assert((await u.call('api_getSailOptions', [])).every(o => ids(r.cities).includes(o.cityId) || /^s5_|^sudyrman_/.test(o.cityId)), 'semua tujuan berlayar punya data kota');
  await day();

  // Langkah lanjut Quest 4
  await quest('barsati', 7);
  s = await cekPetaSama('Quest 4 pusaran');
  assert((await ambil()).includes('pusaran') && s.unlocks.includes('pusaran'), 'pusaran dikirim saat terbuka');
  await quest('barsati', 16);
  await cekPetaSama('Quest 4 selesai');

  // Quest lain yang memakai lokasi malam yang sama
  await quest('tigasilang', 7);
  assert((await ambil()).includes('titik_buta'), 'Quest 7: data lokasi dikirim walau siang');
  await quest('tigasilang', 20);
  assert(!(await ambil()).includes('titik_buta'), 'sesudah lewat, tidak dikirim lagi');
  await H.sql(`insert into game.ks_progress(player_id, kisah, step) values ($1, 'surat_andry', 4)`, [pid]);
  assert((await ambil()).includes('titik_buta'), 'Kisah: data lokasi dikirim walau siang');

  // Sedang merapat di kota tersembunyi: tetap dikirim
  const sembunyi = semua.find(c => c.hidden && !(s.unlocks || []).includes(c.city_id)).city_id;
  await go(sembunyi);
  assert((await ambil()).includes(sembunyi), 'kota tempat kapal merapat tetap dikirim');
  await cekPetaSama('merapat di kota tersembunyi');

  console.log('0168 daftar kota per pemain: semua pemeriksaan lulus');
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
