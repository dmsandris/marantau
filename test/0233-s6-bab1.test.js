// 0233: mesin langkah S6 + Bab 1. Syarat masuk, urutan, tempat, jeda setiap gagal, hadiah sekali, petunjuk tidak membocorkan jawaban lain.
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const tolak = async (p, m) => { try { await p; } catch (e) { return String(e.message); } ok(false, 'harus ditolak: ' + m); };
const LAMBANG = ['kapal', 'matahari', 'burung', 'ikan', 'pohon', 'gunung', 'tanduk', 'tangan'];
(async () => {
  const H = await require('./harness').create();
  const P = await H.user('s6_citra'); await P.call('api_createCharacter', ['Kapten Citra', 'merchant']);
  const B = await H.user('s6_dodi'); await B.call('api_createCharacter', ['Kapten Dodi', 'merchant']);
  const G = await H.user('abuy'); await G.call('api_createCharacter', ['Kapten Abuy', 'merchant']);
  await H.sql(`select game.cfg_set('S5aOpen', '1'), game.cfg_set('S5bOpen', '1'), game.cfg_set('S5MgJedaMs', '0'), game.cfg_set('FiturPenguji', ''), game.cfg_set('S6aOpen', '0')`);
  const tamat = async (u, hari) => H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, jsonb_build_object('tamat', true, 's70', game.now_ms() - ($2 * game.cfg_num('GameDayLengthRealMinutes', 60) * 60000)::bigint))
    on conflict (player_id, quest_id) do update set step = 70, data = excluded.data`, [u.id, hari]);
  const pindah = (u, c) => H.sql(`select game.s5_pindah($1, 'seberang', $2)`, [u.id, c]);
  const lewat = () => H.sql(`delete from game.s6_jeda`);
  const st = async u => (await u.call('api_s6', ['status'])).s6;

  // syarat masuk (prolognya diuji di 0264)
  for (const u of [P, B]) await H.sql(`insert into game.player_quests(player_id, quest_id, step) values ($1, 's6p', 2) on conflict (player_id, quest_id) do nothing`, [u.id]);
  await tamat(P, 10); await pindah(P, 's5_p6');
  await tolak(P.call('api_s6', ['status']), 'gerbang tertutup');
  await H.sql(`select game.cfg_set('S6aOpen', '1')`);
  await tolak(B.call('api_s6', ['status']), 'S5 belum tamat');
  await tamat(B, 1); await tolak(B.call('api_s6', ['status']), 'belum tiga hari');
  let v = await st(P); ok(v.step === 0 && v.d.n === 1 && v.ada >= 7, 'mulai di langkah 1');
  ok((await H.sql(`select game.s5_view($1) v`, [P.id]))[0].v.s6.step === 0, 'ikut terkirim di state s5');

  // 1-3 di Glamorheim
  await pindah(P, 's5_p1'); await tolak(P.call('api_s6', ['maju', 1, 'ok']), 'kota lain'); await pindah(P, 's5_p6');
  await tolak(P.call('api_s6', ['maju', 2, 'ok']), 'melompat');
  v = await P.call('api_s6', ['maju', 1, 'ok']); ok(v.maju && v.s6.step === 1 && v.gold === 0, 'langkah 1');
  await tolak(P.call('api_s6', ['maju', 1, 'ok']), 'dua kali');
  await tolak(P.call('api_s6', ['maju', 2, 'ok']), 'tanpa mini game');
  const dengar = async benar => {
    const r = await P.call('api_mg_start', ['listen', 'quest', 'panggilan', '2']); if (benar) await H.sql(`update game.mg_session set issued_ms = issued_ms - 60000 where id = $1`, [r.session_id]);
    const p = r.params; ok(p.rupa === 'panggilan' && p.target >= 0 && p.target < 8, 'soal panggilan');
    const t0 = 5000, taps = []; for (let i = 0; i < p.beats; i++) taps.push({ t_ms: t0 + i * p.interval_ms });
    return P.call('api_mg_finish', [r.session_id, benar ? { dir_answers: [{ d: p.target, t_ms: 3000 }], t0_ms: t0, taps } : { dir_answers: [{ d: (p.target + 1) % 8, t_ms: 1000 }, { d: (p.target + 2) % 8, t_ms: 2000 }], t0_ms: 0, taps: [] }]);
  };
  v = await dengar(false); ok(v.status === 'lost' && v.efek.jeda > 470, 'dengar gagal kena jeda'); ok((await st(P)).jeda > 470, 'jeda terlihat di status');
  ok(/menit lagi/.test(await tolak(P.call('api_mg_start', ['listen', 'quest', 'panggilan', '2']), 'saat jeda')), 'pesan jeda'); await lewat();
  {   // menang terlalu cepat tetap ditolak
    const r = await P.call('api_mg_start', ['listen', 'quest', 'panggilan', '2']), p = r.params, taps = []; for (let i = 0; i < 4; i++) taps.push({ t_ms: i * p.interval_ms });
    await H.sql(`update game.mg_session set issued_ms = issued_ms - 10000 where id = $1`, [r.session_id]);
    await tolak(P.call('api_mg_finish', [r.session_id, { dir_answers: [{ d: p.target, t_ms: 0 }], t0_ms: 0, taps }]), 'menang kilat');
  }
  v = await dengar(true); ok(v.status === 'won' && v.efek.siap === true, 'dengar menang: ' + JSON.stringify(v));
  ok((await P.call('api_s6', ['maju', 2, 'ok'])).s6.step === 2, 'langkah 2');
  v = await P.call('api_s6', ['maju', 3, 'ok']); ok(v.s6.data.item_kompas === true, 'kompas didapat');

  // 4-6 di Himinbujang, petunjuk
  await pindah(P, 's5_p1'); v = await st(P);
  const jw = (await H.sql(`select tabung, jawab from game.s6_tabung where player_id = $1`, [P.id])).reduce((o, r) => (o[r.tabung] = r.jawab, o), {});
  ok(v.sisip === LAMBANG[jw.timur[0]], 'petunjuk langkah 4 = cincin kiri timur');
  ok(!/jawab|benar|susun/.test(JSON.stringify(v)), 'tidak membocorkan apa pun: ' + JSON.stringify(v));
  v = await P.call('api_s6', ['gagal', 4]); ok(v.s6.jeda > 470, 'sandi gagal kena jeda');
  await tolak(P.call('api_s6', ['maju', 4, 'ok']), 'maju saat jeda'); await lewat();
  await tolak(P.call('api_s6', ['maju', 4, '']), 'tanpa menang');
  v = await P.call('api_s6', ['maju', 4, 'ok']); ok(v.s6.sisip === LAMBANG[jw.timur[0]], 'petunjuk yang sama muncul kedua kali');
  await tolak(P.call('api_s6', ['gagal', 5]), 'gagal hanya untuk mini game lama');
  await tolak(P.call('api_s6', ['maju', 5, 'empat']), 'pilihan asing');
  v = await P.call('api_s6', ['maju', 5, 'dua']); ok(v.salah && v.s6.step === 4 && v.s6.jeda > 470, 'jawaban salah = jeda'); await lewat();
  v = await P.call('api_s6', ['maju', 5, 'semua']); ok(v.s6.step === 5 && v.s6.sisip === LAMBANG[jw.barat[0]], 'langkah 5, petunjuk barat');
  v = await P.call('api_s6', ['maju', 6, 'ok']); ok(v.s6.step === 6 && v.s6.sisip === null, 'langkah 6');

  // catatan
  await P.call('api_s6', ['catatan', 'x'.repeat(5000)]); ok((await st(P)).catatan.length === 2000, 'catatan dibatasi 2000');

  // 7 di Akar Yggdrasil, hadiah sekali
  await tolak(P.call('api_mg_start', ['tupai', 'quest', 'deret', '7']), 'tupai di kota lain'); await pindah(P, 's5_t1');
  await tolak(P.call('api_mg_start', ['tupai', 'quest', 'deret_sulit', '7']), 'preset lain');
  const r = await P.call('api_mg_start', ['tupai', 'quest', 'deret', '7']); await H.sql(`update game.mg_session set issued_ms = issued_ms - 60000 where id = $1`, [r.session_id]);
  await P.call('api_mg_finish', [r.session_id, { ulang: r.params.ronde.map(n => r.params.seq.slice(0, n)) }]);
  const g0 = Number((await H.sql(`select gold from game.players where player_id = $1`, [P.id]))[0].gold);
  v = await P.call('api_s6', ['maju', 7, 'ok']); ok(v.gold === 750000 && Number(v.newGold) === g0 + 750000, 'hadiah bab 1');
  await tolak(P.call('api_s6', ['maju', 7, 'ok']), 'hadiah dua kali'); v = await st(P); ok(v.step === 7, 'bab 1 selesai');
  await tolak(P.call('api_s6', ['maju', 8, 'ok']), 'langkah berikutnya bukan di kota ini');

  // alat GM
  await tolak(P.call('api_s6', ['gm_langkah', 1]), 'pemain memakai alat GM');
  await tamat(G, 10); await pindah(G, 's5_p1'); v = await G.call('api_s6', ['gm_langkah', 7]);
  ok(v.gm.cerita.langkah === 7 && v.gm.gerbang.a === '1' && v.s6.d.n === 7, 'lompat langkah');
  ok((await H.sql(`select game.current_city($1) c`, [G.id]))[0].c === 's5_t1', 'ikut pindah kota');
  await tolak(G.call('api_s6', ['gm_langkah', 99]), 'langkah di luar cerita');
  console.log('OK 0233-s6-bab1');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
