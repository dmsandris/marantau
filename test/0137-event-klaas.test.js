// 0137 · Event Natal Mr. Klaas: fase tanggal, gerbang Gading, lima peti (barter persis), Peti Emas lemparan ke-15 malam tanggal valid,
// hadiah Christmas Set bertahap per jumlah peti diserahkan, tanpa jurnal & tanpa Tanda Jasa.
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const mk = async name => { const u = await H.user(name); await u.call('api_createCharacter', ['Kapten ' + name, 'merchant']); return u; };
  const go = (p, c) => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [p, c]);
  const clock = f => H.sql(`select game.cfg_set('WorldStartTimestamp', (game.now_ms() - ($1::numeric * game.cfg_num('GameDayLengthRealMinutes', 60) * 60000)::bigint)::text)`, [f]);
  const hari = (await one(`select game.klaas_hari()::text d`)).d;
  const geser = async n => (await one(`select (game.klaas_hari() + $1::int)::text d`, [n])).d;
  const atur = async (mulai, quest, akhir) => H.sql(`select game.cfg_set('KlaasMulai', $1), game.cfg_set('KlaasQuest', $2), game.cfg_set('KlaasAkhir', $3)`, [await geser(mulai), await geser(quest), await geser(akhir)]);
  const fase = async () => (await one(`select game.klaas_fase() f, game.klaas_gosip() g`));
  const owned = async (p, id) => !!(await one(`select 1 x from game.kd_owned where player_id = $1 and item_id = $2`, [p, id]));
  const inv = (p, item, n) => H.sql(`select game.adjust_inventory($1, $2, $3)`, [p, item, n]);

  // migrasi aman diulang
  const fs = require('fs'), path = require('path');
  await H.db.exec(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0137-event-klaas.sql'), 'utf8'));

  // fase menurut tanggal WIB
  await atur(1, 6, 21); let f = await fase(); assert(f.f === 'off' && f.g === null, 'sebelum mulai: off ' + JSON.stringify(f));
  await atur(0, 5, 20); f = await fase(); assert(f.f === 'rumor' && f.g === 1, 'hari 1 rumor: gosip 1 ' + JSON.stringify(f));
  await atur(-2, 3, 18); f = await fase(); assert(f.f === 'rumor' && f.g === 2, 'hari 3 rumor: gosip 2');
  await atur(-5, 0, 15); f = await fase(); assert(f.f === 'aktif' && f.g === 3, 'quest aktif: gosip 3');
  await atur(-20, -15, 0); f = await fase(); assert(f.f === 'aktif' && f.g === 4, 'hari terakhir: gosip 4');
  await atur(-22, -17, -2); f = await fase(); assert(f.f === 'selesai' && f.g === 4, 'sesudah: penutup');
  await atur(-30, -25, -10); f = await fase(); assert(f.f === 'selesai' && f.g === null, 'lama sesudah: tanpa gosip');
  await H.sql(`select game.cfg_set('KlaasOn', '0')`); await atur(-5, 0, 15); assert((await fase()).f === 'off', 'sakelar mati'); await H.sql(`select game.cfg_set('KlaasOn', '1')`);

  // pemain tanpa Gading: gosip ya, quest tidak
  const B = await mk('klaas_budi');
  let gs = await B.call('api_getGameState', []);
  assert(gs.klaas && gs.klaas.boleh === false && gs.klaas.gosip === 3 && gs.klaas.punya === undefined, 'tanpa Gading: hanya gosip ' + JSON.stringify(gs.klaas));
  await go(B.id, 'gading_island');
  await H.expectError(() => B.call('api_klaas', ['temu']), /Aksi tidak dikenal/);

  // pemain dengan Gading
  const A = await mk('klaas_ana'), pid = A.id;
  await H.sql(`insert into game.player_quests(player_id, quest_id, step) values ($1, 'cocoepan', 4) on conflict (player_id, quest_id) do update set step = 4`, [pid]);
  gs = await A.call('api_getGameState', []);
  assert(gs.klaas && gs.klaas.boleh === true && gs.klaas.n === 0 && gs.klaas.temu === false, 'dengan Gading ' + JSON.stringify(gs.klaas));

  // peti merah di Sunda: kota salah ditolak, barang kurang ditolak, cukup -> dipotong persis
  await go(pid, 'skitraw'); await inv(pid, 'jackdaniels', 10);
  await H.expectError(() => A.call('api_klaas', ['ambil', 'merah']), /Aksi tidak dikenal/);
  await go(pid, 'sunda_empire'); await inv(pid, 'jackdaniels', -5);
  await H.expectError(() => A.call('api_klaas', ['ambil', 'merah']), /Butuh 6/);
  await inv(pid, 'jackdaniels', 3);
  let r = await A.call('api_klaas', ['ambil', 'merah']);
  assert(r.ok && r.klaas.punya.includes('merah'), 'ambil merah');
  assert(Number((await one(`select qty from game.inventory where player_id = $1 and item_id = 'jackdaniels'`, [pid])).qty) === 2, 'jackdaniels dipotong 6');
  await H.expectError(() => A.call('api_klaas', ['ambil', 'merah']), /sudah kau bawa/);
  await H.expectError(() => A.call('api_klaas', ['ambil', 'emas']), /Aksi tidak dikenal/);

  // serah butuh bertemu Mr. Klaas lebih dulu, di Gading
  await H.expectError(() => A.call('api_klaas', ['serah']), /Aksi tidak dikenal/);
  await go(pid, 'gading_island');
  await H.expectError(() => A.call('api_klaas', ['serah']), /Aksi tidak dikenal/);
  r = await A.call('api_klaas', ['temu']); assert(r.klaas.temu, 'temu');
  r = await A.call('api_klaas', ['serah']);
  assert(r.serah === 1 && r.baru.join() === 'lambung_pita_kado' && await owned(pid, 'lambung_pita_kado') && !(await owned(pid, 'aura_salju_pertama')), 'serah 1: lambung ' + JSON.stringify(r));
  await H.expectError(() => A.call('api_klaas', ['serah']), /Tak ada peti/);

  // biru + hitam sekaligus: dua tahap hadiah
  await go(pid, 'skitraw'); await inv(pid, 'gaharu', 11); await A.call('api_klaas', ['ambil', 'biru']);
  await go(pid, 'bjorneo'); await inv(pid, 'sarang_walet', 12); await A.call('api_klaas', ['ambil', 'hitam']);
  await go(pid, 'gading_island'); r = await A.call('api_klaas', ['serah']);
  assert(r.serah === 3 && r.tambah === 2 && await owned(pid, 'aura_salju_pertama') && await owned(pid, 'jejak_kristal_es'), 'serah 3 ' + JSON.stringify(r));

  // hijau di IKN: benih branch story
  await go(pid, 'ikn'); await inv(pid, 'arms', 77); await A.call('api_klaas', ['ambil', 'hijau']);
  const d = (await one(`select data from game.player_quests where player_id = $1 and quest_id = 'klaas_2026'`, [pid])).data;
  assert(d.hijauIkn === true && d.hijauSenjata === 77, 'benih peti hijau');

  // Peti Emas: bukan tanggal valid -> tak pernah; tanggal valid siang -> tak dihitung; malam -> persis lemparan ke-15
  const lempar = async () => { await H.sql('update game.mp_fish set cooldown_until = 0'); await H.sql('delete from game.mp_daily where player_id = $1', [pid]); return A.call('api_mgFishCast', [0.5, 'cacing', false]); };
  const reel = c => A.call('api_mgFishReel', [c.castId, 'lost', 0]);
  await H.sql('update game.players set gold = 1000000 where player_id = $1', [pid]);
  await H.sql(`select game.cfg_set('KlaasEmasTgl', $1)`, [await geser(1)]);
  await clock(0.8);
  for (let i = 0; i < 16; i++) { const c = await lempar(); const rr = await reel(c); assert(!rr.klaasEmas, 'bukan tanggal valid'); }
  await H.sql(`select game.cfg_set('KlaasEmasTgl', $1)`, [hari + ',' + await geser(2)]);
  await clock(0.3);
  for (let i = 0; i < 16; i++) { const c = await lempar(); await reel(c); }
  assert(!(await one(`select data ->> 'emasN' n from game.player_quests where player_id = $1 and quest_id = 'klaas_2026'`, [pid])).n, 'siang tidak dihitung');
  await clock(0.8);
  for (let i = 1; i <= 14; i++) { const c = await lempar(); const rr = await reel(c); assert(!rr.klaasEmas, 'lemparan ' + i + ' belum'); }
  let c15 = await lempar();
  // cast ke-15 ditinggal (panel ditutup): peti pindah ke lemparan berikutnya
  let c16 = await lempar(); r = await reel(c16);
  assert(r.klaasEmas && r.klaas.punya.includes('emas'), 'peti emas di lemparan ke-15 (dibawa ke cast berikutnya) ' + JSON.stringify(r.klaas));
  await H.expectError(() => reel(c15), /Umpan sudah lepas/);   // cast lama sudah diganti; peti tidak keluar dua kali
  for (let i = 0; i < 20; i++) { const c = await lempar(); const rr = await reel(c); assert(!rr.klaasEmas, 'emas hanya sekali'); }

  // serah dua terakhir: set lengkap + kesaktian
  await go(pid, 'gading_island'); r = await A.call('api_klaas', ['serah']);
  assert(r.serah === 5 && r.selesai && r.baru.includes('lambang_cemara_lampu') && r.baru.includes('layar_bintang_natal') && r.baru.includes('penghuni_pak_salju'), 'serah 5 ' + JSON.stringify(r));
  await H.sql(`update game.config set value = '1' where key = 'KedaiOpen'`);
  for (const id of ['layar_bintang_natal', 'lambung_pita_kado', 'aura_salju_pertama', 'jejak_kristal_es', 'lambang_cemara_lampu', 'penghuni_pak_salju']) await A.call('api_kedai', ['pasang', id]);
  const v = await one(`select game.kd_visual($1) v`, [pid]); assert(v.v.sakti && v.v.sakti.includes('christmas'), 'Holly Night');
  await H.expectError(() => A.call('api_klaas', ['serah']), /Tak ada peti/);

  // event selesai: aksi ditolak, hadiah tetap
  await atur(-22, -17, -2);
  await H.expectError(() => A.call('api_klaas', ['temu']), /Aksi tidak dikenal/);
  assert(await owned(pid, 'penghuni_pak_salju'), 'hadiah tetap milik');
  await atur(-40, -35, -20); gs = await A.call('api_getGameState', []); assert(gs.klaas === undefined, 'di luar musim: tanpa key klaas');

  console.log('0137-event-klaas: OK'); process.exit(0);
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
