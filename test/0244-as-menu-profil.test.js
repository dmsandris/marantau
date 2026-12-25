// 0244: di Asgard menu Character dan Items terbuka; dagang, bank, jual artefak, dan beli peta tetap ditolak.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };

(async () => {
  const H = await require('./harness').create();
  const A = await H.user('as_menu'); await A.call('api_createCharacter', ['Kapten Menu', 'merchant']);
  await H.sql(`insert into game.s5_state(player_id, dunia) values ($1, 'seberang') on conflict (player_id) do update set dunia = 'seberang'`, [A.id]);
  await H.sql(`update game.player_location set city_id = 's5_p1', destination_city_id = null, depart_at = null, arrive_at = null where player_id = $1`, [A.id]);

  // server: pagar seberang (dipakai mt_pre_request) mengizinkan baca, menolak uang
  const izin = async fn => (await H.sql(`select game.s5_rpc_izin($1) v`, [fn]))[0].v;
  for (const fn of ['api_getArchetypes', 'api_getCharacterStats', 'api_getItems', 'api_equipArtifact', 'api_unequipArtifact', 'api_s5', 'api_s6', 'api_asgard']) {
    ok(await izin(fn) === true, 'diizinkan di seberang: ' + fn);
  }
  for (const fn of ['api_sellItem', 'api_buyTreasureMap', 'api_digTreasure', 'api_getMarket', 'api_buy', 'api_bankDeposit', 'api_warehouseStore']) {
    ok(await izin(fn) === false, 'tetap ditolak di seberang: ' + fn);
  }
  const arch = await A.call('api_getArchetypes', []);
  ok(Array.isArray(arch) && arch.length > 0, 'daftar jalan hidup terbaca');

  // klien: kunci menu sama dengan data-panel tombolnya
  const src = f => fs.readFileSync(path.join(__dirname, '..', 'web', 'src', f), 'utf8');
  const boleh = src('S5Seberang.html').match(/var BOLEH = \{([^}]*)\}/)[1];
  for (const k of ['character', 'items']) {
    ok(new RegExp('\\b' + k + ': 1').test(boleh), 'BOLEH memuat ' + k);
    ok(src('Index.html').includes('data-panel="' + k + '"'), 'tombol menu ' + k + ' ada');
  }
  for (const k of ['market', 'bank', 'bursa']) ok(!new RegExp('\\b' + k + ': 1').test(boleh), 'BOLEH tidak memuat ' + k);
  console.log('AS MENU PROFIL TESTS PASSED');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
