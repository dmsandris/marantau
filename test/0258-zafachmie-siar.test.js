// Kabar zafachmie di Obrolan Dunia (0258). Keadaan quest dipaksa di jd_global; jam lewat DtClockOffset;
// hari game dipaksa lewat WorldStartTimestamp dengan hari sangat panjang, jadi tidak ada batas yang terlewati. Tidak ada acak.
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const HARI = 100000 * 60000;
  const hariGame = (n) => cfg('WorldStartTimestamp', String(Math.floor(Date.now() - (n + 0.5) * HARI)));
  const at = (s) => cfg('DtClockOffset', String(Date.parse(s + '+07:00') - Date.now()));
  const cek = () => H.sql('select game.jd_cek()');
  const kabar = async () => (await H.sql(`select msg from game.mp_chat where channel = 'g' and msg ->> 'n' = 'zafachmie' order by id`)).map((r) => r.msg);

  const GM = await H.user('abuy'); await GM.call('api_createCharacter', ['Kapten Abuy', 'merchant']);
  const A = await H.user('satu'); await A.call('api_createCharacter', ['Kapten Satu', 'merchant']);
  await cfg('JdOn', '1'); await cfg('GameDayLengthRealMinutes', '100000'); await hariGame(5);
  await at('2026-12-28T12:00:00');
  await H.sql(`update game.jd_global set umpan_at = now(), lumbung_putus_at = now(), col_maks = 800855, col_hp = 787495 where id = 1`);

  // bawaan mati; hanya GM yang boleh menyalakan
  await cek();
  assert((await kabar()).length === 0, 'mati = tanpa kabar');
  let tolak = false;
  try { await A.call('api_gmJd', ['siar', '1']); } catch (e) { tolak = /khusus GM/.test(e.message); }
  assert(tolak, 'bukan GM ditolak');

  // menyalakan = kabar pertama langsung; sekali per hari game
  const v = await GM.call('api_gmJd', ['siar', '1']);
  assert(v.siar.on && v.siar.serbu, 'status GM');
  await cek(); await cek();
  let k = await kabar();
  assert(k.length === 1 && k[0].p === 'sys' && k[0].city === 'toogood', 'satu kabar');
  assert(/TooGood/.test(k[0].tx) && /Panggung Agung/.test(k[0].tx) && !/HP|787|%/.test(k[0].tx), 'ajakan tanpa angka HP: ' + k[0].tx);
  const idLama = k[0].id;
  assert(k[0].tx.length <= 220, 'muat satu halaman');

  // hari game baru: kabar lama diganti, obrolan lain tetap
  await H.sql(`select game.sys_chat('Kabar Laut', 'penanda lain')`);
  await hariGame(6); await cek();
  k = await kabar();
  assert(k.length === 1 && k[0].id > idLama, 'diganti kabar baru');
  assert(Number((await H.sql(`select count(*) n from game.mp_chat where channel = 'g' and msg ->> 'tx' = 'penanda lain'`))[0].n) === 1, 'obrolan lain utuh');

  // dinding runtuh: satu kabar jam Tarik Gerbang (0262), lalu diam sampai tahap berikutnya
  await H.sql(`update game.jd_global set col_hp = 0, col_nol_at = now(), gerbang_jadwal_at = '2026-12-29T20:00:00+07' where id = 1`);
  await cek(); await hariGame(7); await cek();
  k = await kabar();
  assert(k.length === 1 && /sudah runtuh/.test(k[0].tx) && /20\.00 WIB/.test(k[0].tx), 'kabar jam Gerbang sekali');
  await H.sql(`update game.jd_global set gerbang_at = now() where id = 1`);
  await cek(); await cek();
  k = await kabar();
  assert(k.length === 1 && /Gerbang terbuka/.test(k[0].tx), 'sesudah terbuka: ajakan laga sekali');

  // event usai: kabarnya disapu
  await H.sql(`update game.jd_global set selesai_at = now() where id = 1`);
  await cek();
  assert((await kabar()).length === 0, 'rapi sesudah event');

  // mematikan di tengah serbuan: kabar hilang dan tidak muncul lagi
  await H.sql(`update game.jd_global set selesai_at = null, col_nol_at = null, gerbang_jadwal_at = null, col_hp = 1000 where id = 1`);
  await cek();
  assert((await kabar()).length === 1, 'menyiarkan lagi');
  await GM.call('api_gmJd', ['siar', '0']);
  await hariGame(8); await cek();
  assert((await kabar()).length === 0, 'mati = bersih');
  console.log('OK 0258 zafachmie siar');
})().catch((e) => { console.error(e); process.exit(1); });
