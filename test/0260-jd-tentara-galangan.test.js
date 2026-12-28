// Tentara galangan (0260) dan kolam keping 50.000. Keadaan quest dipaksa di tabel; jam lewat DtClockOffset; hari game dipaksa
// lewat WorldStartTimestamp dengan hari sangat panjang, jadi tidak ada batas yang terlewati. Tidak ada acak.
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const q1 = async (s, p) => (await H.sql(s, p))[0];
  const GM = await H.user('abuy'); await GM.call('api_createCharacter', ['Kapten Abuy', 'merchant']);
  const A = await H.user('satu'); await A.call('api_createCharacter', ['Kapten Satu', 'merchant']);
  const B = await H.user('dua'); await B.call('api_createCharacter', ['Kapten Dua', 'merchant']);
  const di = (u, c) => H.sql(`update game.player_location set city_id = $2, destination_city_id = null where player_id = $1`, [u.id, c]);
  const bekal = (u, beras, arak) => H.sql(`insert into game.inventory(player_id, item_id, qty) values ($1, 'beras', $2), ($1, 'rum', $3) on conflict (player_id, item_id) do update set qty = excluded.qty`, [u.id, beras, arak]);
  const punya = async (u, id) => Number((await q1('select game.item_qty($1, $2) n', [u.id, id])).n);
  const hp = async () => Number((await q1('select col_hp h from game.jd_global where id = 1')).h);
  const kontrib = async (u) => Number(((await q1('select dmg_col d from game.jd_peserta where player_id = $1', [u.id])) || { d: 0 }).d);
  const tolak = async (p, re, m) => { let pesan = ''; try { await p; } catch (e) { pesan = e.message; } assert(re.test(pesan), m + ': ' + pesan); };
  const tg = (u, ...a) => u.call('api_jdTentara', a);
  const HARI = 100000 * 60000;
  const hariGame = (n) => cfg('WorldStartTimestamp', String(Math.floor(Date.now() - (n + 0.5) * HARI)));

  assert((await q1(`select value from game.config where key = 'JdHadiahKeping'`)).value === '50000', 'kolam keping 50.000');
  assert((await q1(`select value from game.config where key = 'JdHadiahGold'`)).value === '30000000', 'gold tetap 30 juta');

  await cfg('JdOn', '1'); await cfg('GameDayLengthRealMinutes', '100000'); await hariGame(5); await cfg('DtClockOffset', String(Date.parse('2026-12-28T12:00:00+07:00') - Date.now()));
  await H.sql(`update game.jd_global set umpan_at = now(), lumbung_putus_at = now(), col_maks = 800855, col_hp = 600000 where id = 1`);
  for (const u of [A, B]) {
    await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 'jd', 8, '{}') on conflict (player_id, quest_id) do update set step = 8`, [u.id]);
    await di(u, 'sunda_empire'); await bekal(u, 600, 150);
  }
  await di(GM, 'sunda_empire');

  // 0261: menyala sendiri, tanpa pengumuman, dan panel GM serta tentara lolos dari pagar seberang titian
  assert((await q1(`select value from game.config where key = 'JdTentaraOn'`)).value === '1', 'bawaan menyala');
  const izin = async (f) => (await q1('select game.s5_rpc_izin($1) i', [f])).i;
  assert(await izin('api_gmjd') && await izin('api_jdtentara') && !(await izin('api_jd')), 'pagar seberang');
  await cfg('JdTentaraOn', '0');

  // tertutup: pemain biasa tak melihat apa pun, GM melihat pratinjau, tak seorang pun bisa merekrut
  assert((await tg(A, 'status')).tampil === false, 'tertutup');
  const pr = await tg(GM, 'status');
  assert(pr.tampil === true && pr.uji === true, 'pratinjau GM');
  await tolak(tg(A, 'rekrut'), /belum dibuka/, 'rekrut saat tertutup');
  await tolak(tg(A, 'on', '1'), /khusus GM/, 'bukan GM');

  let g = await tg(GM, 'on', '1');
  assert(g.on && g.maks === 1 && g.daftar.length === 8 && g.daftar.every((d) => !d.dipakai), 'delapan tentara menunggu');
  assert(Number((await q1(`select count(*) n from game.mp_chat where channel = 'g' and msg ->> 'tx' ilike '%tukang galangan%'`)).n) === 0, 'tanpa pengumuman');

  // bekal kurang: ditolak, tukang tetap tersedia
  await bekal(A, 499, 150);
  await tolak(tg(A, 'rekrut'), /Bekal belum cukup/, 'bekal kurang');
  assert(await hp() === 600000 && (await tg(B, 'status')).tampil === true, 'tak ada yang berubah');
  await bekal(A, 600, 150);

  // rekrut: 5% HP penuh, atas nama kapten, bekal terpotong, lalu hilang untuk semua
  await tg(A, 'rekrut');
  assert(await hp() === 600000 - 40043 && await kontrib(A) === 40043, 'dinding terkikis 5% atas nama kapten');
  assert(await punya(A, 'beras') === 100 && await punya(A, 'rum') === 50, 'bekal terpotong');
  assert((await tg(A, 'status')).tampil === false && (await tg(B, 'status')).tampil === false, 'kartu kembali biasa');
  await tolak(tg(B, 'rekrut'), /sudah berangkat/, 'siapa cepat dia dapat');
  assert(await punya(B, 'beras') === 600, 'yang kalah cepat tidak kehilangan bekal');

  // jatah 1 per kapten per hari game; hari game berikutnya boleh lagi; GM bisa membebaskan
  await di(A, 'bjorneo'); await bekal(A, 1200, 300);
  assert((await tg(A, 'status')).tampil === false, 'jatah hari ini terpakai');
  await tolak(tg(A, 'rekrut'), /tiap hari game/, 'jatah');
  assert(await punya(A, 'beras') === 1200, 'ditolak tanpa potong bekal');
  await hariGame(6);
  assert((await tg(A, 'status')).tampil === true, 'hari game baru: ditawarkan lagi');
  await tg(A, 'rekrut');
  assert(await kontrib(A) === 80086, 'hari game baru: boleh lagi');
  await tg(GM, 'maks', '0');
  await di(A, 'joungjava');
  await tg(A, 'rekrut');
  assert(await kontrib(A) === 120129, 'bebas: tanpa jatah');
  await tg(GM, 'maks', '1');

  // belum lapor dan kota di luar daftar ditolak
  await H.sql(`update game.player_quests set step = 7 where player_id = $1 and quest_id = 'jd'`, [B.id]);
  await di(B, 'skitraw');
  await tolak(tg(B, 'rekrut'), /Lapor dulu/, 'belum lapor');
  await H.sql(`update game.player_quests set step = 8 where player_id = $1 and quest_id = 'jd'`, [B.id]);
  await di(B, 'freeyork');
  await tolak(tg(B, 'rekrut'), /Tidak ada tentara/, 'kota lain');

  // pukulan terakhir: HP tidak minus, dinding runtuh sekali
  await di(B, 'skitraw');
  await H.sql(`update game.jd_global set col_hp = 1000 where id = 1`);
  await tg(B, 'rekrut');
  const s = await q1('select col_hp h, col_nol_at n from game.jd_global where id = 1');
  assert(Number(s.h) === 0 && s.n !== null && await kontrib(B) === 1000, 'runtuh tepat');
  await di(B, 'toogood');
  assert((await tg(B, 'status')).tampil === false, 'sesudah runtuh tak ada tawaran');
  g = await tg(GM, 'gm');
  assert(g.usai === true && g.on === false, 'menutup sendiri sesudah dinding runtuh: ' + JSON.stringify([g.usai, g.on]));
  console.log('OK 0260 tentara galangan');
})().catch((e) => { console.error(e); process.exit(1); });
