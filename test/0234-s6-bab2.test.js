// 0234: S6 Bab 2. Pencegatan cerita (kalah = balik + jeda, menang = langkah selesai tanpa monster susulan), sumur cerita, pilihan bebas, petunjuk, hadiah.
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const tolak = async (p, m) => { try { await p; } catch (e) { return String(e.message); } ok(false, 'harus ditolak: ' + m); };
const LAMBANG = ['kapal', 'matahari', 'burung', 'ikan', 'pohon', 'gunung', 'tanduk', 'tangan'];
(async () => {
  const H = await require('./harness').create();
  const P = await H.user('s6_eka'); await P.call('api_createCharacter', ['Kapten Eka', 'merchant']);
  const G = await H.user('abuy'); await G.call('api_createCharacter', ['Kapten Abuy', 'merchant']);
  await H.sql(`select game.cfg_set('S5aOpen', '1'), game.cfg_set('S5bOpen', '1'), game.cfg_set('S5cOpen', '1'), game.cfg_set('S5MgJedaMs', '0'), game.cfg_set('FiturPenguji', ''), game.cfg_set('S6aOpen', '1'), game.cfg_set('S5MonsterChance', '100'), game.cfg_set('S6JedaHari', '0')`);
  for (const u of [P, G]) await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, jsonb_build_object('tamat', true, 's70', 1)) on conflict (player_id, quest_id) do update set step = 70, data = excluded.data`, [u.id]);
  const pindah = (u, c) => H.sql(`select game.s5_pindah($1, 'seberang', $2)`, [u.id, c]);
  const lewat = () => H.sql(`delete from game.s6_jeda`);
  const st = async u => (await u.call('api_s6', ['status'])).s6;
  const loc = async () => (await H.sql(`select city_id, destination_city_id d, pending_encounter e from game.player_location where player_id = $1`, [P.id]))[0];
  const tua = (id, ms) => H.sql(`update game.mg_session set issued_ms = issued_ms - $2 where id = $1`, [id, ms]);
  await H.sql(`select game.s6_tabung_buat($1)`, [P.id]);
  await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's6', 7, '{}')`, [P.id]);
  const jw = (await H.sql(`select tabung, jawab from game.s6_tabung where player_id = $1`, [P.id])).reduce((o, r) => (o[r.tabung] = r.jawab, o), {});
  const petunjuk = async (t, i, m) => { const v = await st(P); ok(v.sisip === LAMBANG[jw[t][i - 1]], 'petunjuk ' + m + ': ' + v.sisip); };

  // 8-10 Jotunjumbo
  await pindah(P, 's5_p2'); await petunjuk('timur', 2, '8');
  let r = await P.call('api_mg_start', ['batu', 'quest', 'biasa', '8']); await tua(r.session_id, 60000);
  await H.sql(`update game.mg_session set params = params || '{"batu":[2,2],"batas":9,"langkah":9}' where id = $1`, [r.session_id]);
  let v = await P.call('api_mg_finish', [r.session_id, { taruh: [[0, 1], [1, -1]] }]); ok(v.status === 'won' && v.efek.siap, 'batu menang: ' + JSON.stringify(v));
  await P.call('api_s6', ['maju', 8, 'ok']); await petunjuk('timur', 2, '9');
  v = await P.call('api_s6', ['maju', 9, 'ok']); ok(v.s6.data.item_gambar === true, 'gambar didapat'); await petunjuk('utara', 1, '10');
  v = await P.call('api_s6', ['maju', 10, 'ok']); ok(v.s6.d.n === 11 && v.s6.d.laut === 's5_p3', 'langkah laut');

  // 11 pencegatan pasti
  await tolak(P.call('api_s6', ['maju', 11, 'ok']), 'langkah laut tidak bisa dilewati lewat kartu');
  const layar = async dest => { await P.call('api_setSail', [dest || 's5_p3']); return (await H.sql(`select game.s5_sdata($1) -> 'cegat' c`, [P.id]))[0].c; };
  ok(!(await layar('s5_p1')), 'tujuan lain tidak dicegat'); await pindah(P, 's5_p2');
  let c = await layar(); ok(c && c.n === 611 && c.preset === 'searah_kraken' && c.asal === 's5_p2', 'pencegatan terpasang: ' + JSON.stringify(c));
  await tolak(P.call('api_mg_start', ['wave', 'encounter', 'searah_kraken', '611']), 'belum waktunya');
  const tiba = () => H.sql(`update game.player_location set depart_at = now() - interval '60 seconds', arrive_at = now() - interval '1 second' where player_id = $1`, [P.id])
    .then(() => H.sql(`update game.s5_state set data = jsonb_set(data, '{cegat,at}', '0') where player_id = $1 and data ? 'cegat'`, [P.id]));
  await tiba(); await P.call('api_pollVoyage', []); ok((await loc()).d === 's5_p3', 'kapal ditahan sampai pencegatan dilewati');
  const ombak = async menang => {
    const s = await P.call('api_mg_start', ['wave', 'encounter', 'searah_kraken', '611']); ok(s.params.kejar === 'searah' && s.params.dur === 30000, 'preset kraken');
    await H.sql(`update game.mg_session set params = params || jsonb_build_object('course', case when $2 then '[]'::jsonb else '[{"t":2500,"len":700,"m":7,"j":"o"},{"t":5000,"len":700,"m":7,"j":"o"},{"t":7500,"len":700,"m":7,"j":"o"}]'::jsonb end), issued_ms = issued_ms - 40000 where id = $1`, [s.session_id, menang]);
    return P.call('api_mg_finish', [s.session_id, { taps: [] }]);
  };
  v = await ombak(false); ok(v.status === 'lost' && v.efek.balik && v.efek.jeda > 590, 'kalah: ' + JSON.stringify(v));
  let l = await loc(); ok(l.city_id === 's5_p2' && l.d === null, 'terseret ke pelabuhan asal'); ok((await st(P)).jeda > 590, 'jeda langkah laut terlihat');
  ok(/bergolak/.test(await tolak(P.call('api_setSail', ['s5_p3']), 'berlayar saat jeda'))); ok((await loc()).d === null, 'pelayarannya batal'); await lewat();
  await layar(); await tiba(); v = await ombak(true); ok(v.status === 'won' && v.efek.lolos, 'menang: ' + JSON.stringify(v));
  await P.call('api_pollVoyage', []); l = await loc(); ok(l.city_id === 's5_p3' && !l.e, 'tiba tanpa monster susulan: ' + JSON.stringify(l));
  v = await st(P); ok(v.step === 11 && v.d.n === 12, 'langkah 11 selesai');
  await petunjuk('selatan', 1, '12');
  // monster acak kembali di pelayaran berikutnya
  await P.call('api_setSail', ['s5_p2']); ok((await H.sql(`select game.s5_monster_enc($1, (select id from game.s5_monsters limit 1)) e`, [P.id]))[0].e, 'monster kembali seperti biasa');

  // 12-15
  const langsung = (n, extra) => H.sql(`update game.player_quests set step = $2, data = data || $3::jsonb where player_id = $1 and quest_id = 's6'`, [P.id, n - 1, JSON.stringify(extra || {})]);
  await pindah(P, 's5_p3'); await tolak(P.call('api_s6', ['maju', 12, 'ok']), 'tali belum menang');
  await langsung(13); await petunjuk('barat', 2, '13'); v = await P.call('api_s6', ['maju', 13, 'ok']); ok(v.s6.data.item_mainan === true, 'mainan');
  await pindah(P, 's5_p4'); await petunjuk('timur', 3, '14'); await langsung(15); await P.call('api_s6', ['maju', 15, 'ok']);

  // 16 pilihan bebas
  await pindah(P, 's5_p6'); await tolak(P.call('api_s6', ['maju', 16, 'x']), 'pilihan asing');
  v = await P.call('api_s6', ['maju', 16, 'kenapa']); ok(v.maju && v.s6.data.pilih16 === 'kenapa', 'semua pilihan boleh');

  // 17 sumur cerita
  await petunjuk('utara', 2, '17'); await tolak(P.call('api_s6', ['sumur', 'q18']), 'kode lain');
  v = await P.call('api_s6', ['sumur', 'q17']); ok(!('kata' in v) && !JSON.stringify(v).includes('SETIA'), 'kata tidak bocor');
  await tolak(P.call('api_s6', ['maju', 17, 'ok']), 'sumur belum terjawab');
  for (let i = 0; i < 6; i++) v = await P.call('api_s6', ['sumur_tebak', 'q17', 'KABUT']);
  ok(v.gagal && v.jeda > 590 && (await st(P)).jeda > 590, 'enam kali salah kena jeda'); await lewat();
  v = await P.call('api_s6', ['sumur_tebak', 'q17', 'setia']); ok(v.benar && v.efek.siap, 'sumur menang');
  await P.call('api_s6', ['maju', 17, 'ok']); await tolak(P.call('api_s6', ['sumur', 'q17']), 'sumur tertutup sesudah langkahnya lewat');
  const g0 = Number((await H.sql(`select gold from game.players where player_id = $1`, [P.id]))[0].gold);
  v = await P.call('api_s6', ['maju', 18, 'ok']); ok(v.gold === 1200000 && Number(v.newGold) === g0 + 1200000, 'hadiah bab 2');

  // GM: melompat ke langkah laut dan mengulang sumur
  v = await G.call('api_s6', ['gm_langkah', 11]); ok((await H.sql(`select game.current_city($1) c`, [G.id]))[0].c === 's5_p2', 'GM menunggu di kota asal');
  await G.call('api_s6', ['gm_langkah', 17]); await G.call('api_s6', ['sumur', 'q17']); await G.call('api_s6', ['sumur_tebak', 'q17', 'SETIA']);
  await G.call('api_s6', ['gm_langkah', 17]); v = await G.call('api_s6', ['sumur', 'q17']); ok(v.selesai === false && v.tebakan.length === 0, 'sumur bisa diulang GM');
  console.log('OK 0234-s6-bab2');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
