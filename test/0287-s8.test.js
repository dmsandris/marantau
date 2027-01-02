// 0287: Saga 8 di server. Urutan 120 langkah, gold cair tepat sekali, gerbang, bab yang dilewati, teka-teki ketik, jejak, dan akun kapten yang tidak tersentuh.
// Jawaban teka-teki TIDAK ditulis di sini (repo publik): tes memakai padanan yang ditambahkan GM.
const fs = require('fs'), path = require('path'), ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const tolak = async (p, m) => { try { await p; } catch (e) { return String(e.message); } ok(false, 'harus ditolak: ' + m); };
(async () => {
  const H = await require('./harness').create(), set = (k, v) => H.sql(`select game.cfg_set($1, $2)`, [k, v]), satu = async (q, p) => (await H.sql(q, p))[0], orang = async (n, k) => { const u = await H.user(n); await u.call('api_createCharacter', [k, 'merchant']); return u; };
  const P = await orang('s8_p', 'Kapten Jejak'), B = await orang('s8_b', 'Kapten Belum'), G = await orang('s8_gm', 'Kapten GM'), T = await orang('s8_t', 'Kapten Penguji'), K = await orang('s8_k', 'Kapten Kosong');
  for (const [k, v] of [['S5aOpen', '1'], ['S5bOpen', '1'], ['S6aOpen', '1'], ['S6bOpen', '1'], ['FiturPenguji', ''], ['GmUsernames', 's8_gm'], ['KedaiOpen', '1']]) await set(k, v);
  ok((await H.sql(`select value from game.config where key in ('S8aOpen', 'S8bOpen') and value = '0'`)).length === 2, 'bawaan: tertutup');
  for (const [u, n] of [[P, 75], [B, 74], [T, 75], [K, 75]]) await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's6', $2, '{}')`, [u.id, n]);
  const keadaan = async u => (await u.call('api_getGameState')).s8, s8 = (u, ...a) => u.call('api_s8', a), lama = u => H.sql(`update game.player_quests set data = data || '{"t":0}' where player_id = $1 and quest_id = 's8'`, [u.id]);
  const maju = async (u, n, pundi, pilih) => { await lama(u); return s8(u, 'maju', n, pundi == null ? null : pundi, pilih || null); };
  const akun = async u => JSON.stringify(await satu(`select (select gold from game.players where player_id = $1) gold, (select keping from game.players where player_id = $1) keping, (select jsonb_agg(i order by item_id) from game.inventory i where player_id = $1) muatan,
    (select to_jsonb(l) from game.player_location l where player_id = $1) lokasi, (select to_jsonb(s) from game.ships s where player_id = $1) kapal, (select equipped from game.kd_loadout where player_id = $1) rupa`, [u.id]));
  const gold = async u => Number((await satu(`select gold from game.players where player_id = $1`, [u.id])).gold);

  // ---- tabel langkah ----
  const L = await H.sql(`select * from game.s8_langkah order by n`); ok(L.length === 120 && L.every((x, i) => x.n === i + 1 && x.bab === Math.floor(i / 10) + 1), '120 langkah, 12 bab');
  ok(L.every((x, i) => !i || x.jenis !== L[i - 1].jenis), 'tidak ada dua langkah sejenis berurutan'); ok(L[109].pundi_maks === 0 && L[108].pundi_min === 5000 && L[108].pundi_maks === 5000, 'pundi dipaksa 5.000 sebelum langkah 110, habis sesudahnya');
  const total = Number((await satu(`select sum(value::bigint) t from game.config where key like 'S8Gold%'`)).t); ok(total === 25000000, 'hadiah 25 juta: ' + total);
  for (const x of L.filter(x => x.sandi)) ok((await H.sql(`select bagian from game.s8_jawab where n = $1 and hasil = 0 group by bagian`, [x.n])).length === x.sandi, 'setiap bagian punya jawaban: langkah ' + x.n);
  ok((await satu(`select count(*)::int n from game.s8_jawab j where not exists (select 1 from game.s8_langkah l where l.n = j.n and j.bagian <= l.sandi)`)).n === 0, 'tidak ada jawaban tanpa langkah');
  const rapi = async t => (await satu(`select game.s8_rapi($1) r`, [t])).r; ok((await rapi('  Si  Kapal-Tua! ')) === 'kapaltua' && (await rapi('KAPAL TUA')) === 'kapaltua' && (await rapi('itu')) === 'itu' && (await rapi('?!')) === '' && (await rapi('Émas')) === 'emas', 'jawaban disamakan');

  // ---- gerbang ----
  ok(!(await keadaan(P)) && (await s8(P, 'status')).s8 === null, 'gerbang tertutup'); await tolak(s8(P, 'mulai'), 'gerbang tertutup');
  await set('FiturPenguji', 's8_t'); ok(!(await keadaan(P)) && (await keadaan(T)).step === 0, 'hanya penguji'); await set('FiturPenguji', ''); await set('S8aOpen', '1');
  ok(!(await keadaan(B)), 'belum tamat Saga 6'); let v = await keadaan(P); ok(v && v.step === 0 && !v.mulai && !v.tutup, 'terbuka: ' + JSON.stringify(v)); await tolak(s8(P, 'maju', 1), 'belum dimulai');

  // ---- jejak pelayaran asli ----
  const catat = (u, hari, m) => H.sql(`insert into game.player_log(player_id, game_day, ts, message) values ($1, 1, $2, $3)`, [u.id, hari, m]);
  await catat(P, '2026-10-01T02:00:00Z', 'Set sail from Sunda Empire toward Skitraw.'); await catat(P, '2026-10-02T02:00:00Z', 'Set sail from Skitraw toward Joungjava.'); await catat(P, '2026-10-02T05:00:00Z', 'Set sail from Joungjava toward Skitraw.'); await catat(P, '2026-10-03T02:00:00Z', 'Set sail from Skitraw toward Joungjava.');
  await H.sql(`insert into game.combat_log(player_id, enemy_level, action, result) values ($1, 1, 'fire', 'won'), ($1, 1, 'flee', 'fled')`, [P.id]);

  // ---- mulai: hanya di dermaga Mare ----
  await H.sql(`update game.player_location set destination_city_id = 'joungjava', depart_at = now(), arrive_at = now() + interval '9 minutes' where player_id = $1`, [P.id]); await tolak(s8(P, 'mulai'), 'sedang berlayar');
  await H.sql(`update game.player_location set destination_city_id = null, depart_at = null, arrive_at = null where player_id = $1`, [P.id]); let r = await s8(P, 'mulai'), j = r.s8.jejak;
  ok(j.mulai === '2026-10-01' && j.dari === 'sunda_empire' && j.ke === 'skitraw' && j.n === 4 && j.hari === 3 && j.menang === 1 && j.asli && j.sering && j.rute[0].join() === 'skitraw,joungjava,2' && j.rute.length === 3, 'jejak: ' + JSON.stringify(j));
  ok((await s8(P, 'mulai')).s8.step === 0, 'mulai dua kali tidak berakibat'); await catat(P, '2026-12-03T02:00:00Z', 'Set sail from Skitraw toward Joungjava.'); ok((await s8(P, 'status')).s8.jejak.n === 4, 'jejak dihitung sekali');
  r = await s8(K, 'mulai'); ok(!r.s8.jejak.asli && r.s8.jejak.dari === 'sunda_empire' && r.s8.jejak.ke === 'bjorneo' && /^\d{4}-\d\d-\d\d$/.test(r.s8.jejak.mulai) && r.s8.jejak.n === 0 && r.s8.jejak.rute.length === 0, 'kapten tanpa catatan tetap punya jejak');

  // ---- urutan, lama minimum, kiriman ulang ----
  ok(r.s8.d.n === 1 && !r.s8.d.jawaban, 'langkah 1'); await H.sql(`update game.player_quests set data = data || jsonb_build_object('t', game.now_ms() + 3600000) where player_id = $1 and quest_id = 's8'`, [P.id]); r = await s8(P, 'maju', 1); ok(r.maju === false && r.tunggu > 0 && r.s8.step === 0, 'terlalu cepat: menunggu, bukan galat: ' + r.tunggu);
  r = await maju(P, 1); ok(r.maju && r.s8.step === 1 && r.gold === 0, 'langkah 1 selesai'); r = await s8(P, 'maju', 1); ok(r.maju === false && r.s8.step === 1, 'kiriman ulang tidak berakibat'); await tolak(maju(P, 3), 'melompat'); await tolak(maju(P, 2, null, 'Pilihan Aneh!'), 'pilihan asing');
  await maju(P, 2, 900, 'tinta'); r = await maju(P, 3); ok(r.s8.pundi === 0 && r.s8.pilih['2'] === 'tinta', 'pundi sebelum langkah 4 selalu nol, pilihan diingat');

  // ---- teka-teki ketik ----
  await tolak(maju(P, 4, 5000), 'belum terjawab'); r = await s8(P, 'jawab', 4, 1, 'Bukan Ini'); ok(!r.benar && !r.hampir && r.s8.d.salah === 1, 'salah'); await s8(P, 'jawab', 4, 1, 'bukan ini!'); await tolak(s8(P, 'jawab', 4, 1, '  '), 'kosong'); await tolak(s8(P, 'jawab', 4, 2, 'x'), 'bagian asing'); await tolak(s8(P, 'jawab', 5, 1, 'x'), 'langkah tanpa teka-teki');
  r = await s8(P, 'jawab', 117, 1, 'coba coba'); ok(r.benar === false && r.dini === true && r.s8.d.salah === 2, 'teka-teki di sampul buku boleh dicoba sejak awal');
  await tolak(s8(P, 'gm_jawab', 4, 1, 'bukan ini'), 'bukan GM'); r = await s8(G, 'gm_status'); ok(r.gm.salah.length === 1 && r.gm.salah[0].teks === 'bukan' && r.gm.salah[0].kali === 2, 'jawaban salah tersering: ' + JSON.stringify(r.gm.salah));
  const kunci = {}; for (const x of L.filter(x => x.sandi)) for (let b = 1; b <= x.sandi; b++) { kunci[x.n + ':' + b] = `uji ${x.n} ${b}`; r = await s8(G, 'gm_jawab', x.n, b, kunci[x.n + ':' + b]); } await tolak(s8(G, 'gm_jawab', 5, 1, 'x'), 'langkah tanpa teka-teki');
  r = await s8(P, 'jawab', 4, 1, 'UJI 4, 1'); ok(r.benar && r.s8.d.terjawab.join() === '1', 'padanan GM diterima'); ok((await s8(P, 'jawab', 4, 1, 'uji 4 1')).s8.d.terjawab.length === 1, 'dua kali menjawab tidak dihitung dua');
  ok(!JSON.stringify(r).includes('sidik'), 'sidik jawaban tidak pernah dikirim'); r = await maju(P, 4, 999999999); ok(r.s8.pundi === 200000, 'pundi dijepit di batas'); ok((await maju(P, 5)).s8.pundi === 200000, 'pundi bertahan bila tidak dikirim'); ok((await s8(P, 'jawab', 4, 1, 'apa saja')).benar, 'teka-teki yang sudah lewat tidak menghalangi');

  // ---- catatan klien ----
  r = await s8(P, 'catat', { tembak: 3, hindar: 1 }); r = await s8(P, 'catat', { hindar: 4, tembak: null }); ok(JSON.stringify(r.s8.catat) === '{"hindar":4}', 'catatan digabung: ' + JSON.stringify(r.s8.catat)); await tolak(s8(P, 'catat', { 'A B': 1 }), 'kunci asing'); await tolak(s8(P, 'catat', { a: 'x'.repeat(5000) }), 'terlalu besar'); await tolak(s8(P, 'catat', 'x'), 'bukan objek');

  // ---- sampai akhir bab: gold tepat sekali ----
  const jawabSemua = async (u, n) => { for (let b = 1; b <= L[n - 1].sandi; b++) ok((await s8(u, 'jawab', n, b, kunci[n + ':' + b])).benar, 'jawab ' + n); };
  const jalan = async (u, dari, ke) => { let x; for (let n = dari; n <= ke; n++) { await jawabSemua(u, n); x = await maju(u, n, 5000, 'p' + n % 3); ok(x.maju && x.s8.step >= n, 'langkah ' + n); } return x; };
  const g0 = await gold(P); await jalan(P, 6, 9); ok((await gold(P)) === g0, 'gold tidak berubah di tengah bab'); await lama(P); const dua = await Promise.all([s8(P, 'maju', 10), s8(P, 'maju', 10)]); ok(dua.filter(x => x.maju).length === 1 && (await gold(P)) === g0 + 1000000, 'dua ketukan, sekali cair'); ok(dua.find(x => x.maju).gold === 1000000 && dua.find(x => x.maju).newGold === g0 + 1000000, 'jumlahnya dilaporkan');

  // ---- keadaan yang menahan cerita ----
  await lama(P); await H.sql(`update game.player_location set pending_encounter = '{"enemyName":"x"}' where player_id = $1`, [P.id]); await tolak(s8(P, 'maju', 11), 'sedang dihadang'); await H.sql(`update game.player_location set pending_encounter = null where player_id = $1`, [P.id]);
  await H.sql(`select game.s5_pindah($1, 'seberang', 's5_p1')`, [P.id]); ok(!(await keadaan(P)), 'tidak terlihat di Asgard'); ok(/Mare/.test(await tolak(s8(P, 'maju', 11), 'di Asgard'))); await H.sql(`select game.s5_pindah($1, 'mare', 'sunda_empire')`, [P.id]);
  await set('S8aOpen', '0'); ok(!(await keadaan(P)), 'gerbang ditutup di tengah jalan'); await tolak(s8(P, 'maju', 11), 'gerbang ditutup'); await set('S8aOpen', '1'); ok((await keadaan(P)).step === 10, 'kemajuan utuh');

  // ---- gelombang kedua, Tanda Jasa ----
  r = await jalan(P, 11, 30); ok(r.tj === 's8_telapak' && (await satu(`select meta -> 'u' -> 's8_telapak' t from game.players where player_id = $1`, [P.id])).t >= 1, 'Tanda Jasa langkah 30'); r = await jalan(P, 31, 60);
  ok(r.s8.tutup && !r.s8.d, 'Bab 7 menunggu gelombang kedua'); ok(/belum terbuka/.test(await tolak(maju(P, 61), 'belum terbuka'))); await tolak(s8(P, 'armada'), 'armada belum terbuka'); await tolak(s8(G, 'gm_bantu', 's8_p'), 'kapten sedang menunggu'); ok((await s8(P, 'sambutan')).sambutan === null, 'sambutan belum ada');
  ok((await satu(`select active from game.kd_items where id = 'bentuk_gull'`)).active === false, 'rupa belum aktif'); await s8(G, 'gm_gerbang', 'b', '1'); ok((await satu(`select active from game.kd_items where id = 'bentuk_gull'`)).active === true, 'rupa aktif bersama gelombang kedua');
  const kedai = async u => (await u.call('api_kedai', ['daftar'])).kedai.items.some(i => i.id === 'bentuk_gull'); ok(!(await kedai(P)), 'rupa tidak tampil sebelum dimiliki');
  r = await jalan(P, 61, 108); ok(r.s8.pundi === 5000, 'pundi'); r = await maju(P, 109, 77); ok(r.tj === 's8_bertiga' && r.s8.pundi === 5000, 'pundi tepat 5.000'); r = await maju(P, 110, 5000); ok(r.s8.pundi === 0, 'pundi diserahkan');

  // ---- armada: hanya nama dan rupa ----
  await H.sql(`insert into game.sanksi(player_id, jenis, kode, alasan) values ($1, 'suspend', 'x', 'x')`, [B.id]); await set('RekapSembunyi', 's8_t'); r = await s8(P, 'armada'); ok(r.armada.map(x => x.nama).join() === 'Kapten Kosong' && Object.keys(r.armada[0]).sort().join() === 'kapal,nama,v', 'armada tanpa GM, yang bersanksi, yang bersembunyi, dan diri sendiri: ' + JSON.stringify(r.armada.map(x => x.nama)));

  // ---- penutup ----
  await tolak(s8(P, 'surat', 'terlalu dini'), 'surat belum waktunya'); await jalan(P, 111, 116); ok((await s8(P, 'jawab', 117, 1, 'kapten jejak!')).benar, 'nama sendiri diterima di langkah 117'); await maju(P, 117); await maju(P, 118);
  await tolak(s8(P, 'surat', 'x'.repeat(121)), 'kepanjangan'); await tolak(s8(P, 'surat', ' '), 'kosong'); r = await s8(P, 'surat', '  Belajar\n\n berenang  '); ok(r.s8.surat.kalimat === 'Belajar berenang', 'kalimat dirapikan'); await tolak(s8(P, 'salam', 'pelan'), 'salam belum waktunya'); await maju(P, 119); await tolak(s8(P, 'salam', 'Ketikan bebas'), 'salam dari daftar'); await s8(P, 'salam', 'pelan');
  const sebelum = await akun(P); r = await maju(P, 120); ok(r.tj === 's8_marantau' && r.rupa === 'bentuk_gull' && r.s8.step === 120 && !r.s8.d && r.gold === 4000000, 'tamat'); await tolak(maju(P, 121), 'tidak ada langkah 121');
  ok((await gold(P)) === g0 + 25000000, 'total 25 juta: ' + ((await gold(P)) - g0)); ok((await satu(`select done_at from game.player_quests where player_id = $1 and quest_id = 's8'`, [P.id])).done_at, 'ditandai selesai'); ok(await kedai(P), 'rupa dimiliki');
  const buang = s => { const o = JSON.parse(s); delete o.gold; return JSON.stringify(o); }; ok(buang(sebelum) === buang(await akun(P)), 'muatan, lokasi, kapal, dan rupa terpasang tidak berubah');
  r = await s8(B, 'sambutan'); ok(r.sambutan.salam === 'pelan' && r.sambutan.nama === 'Kapten Jejak' && !JSON.stringify(r).includes('berenang'), 'sambutan boleh dibaca semua, Surat Jalan tidak'); ok((await s8(P, 'sambutan')).sambutan === null, 'bukan sambutannya sendiri');

  // ---- bab yang dilewati: hadiah tetap cair, sekali ----
  const k0 = await gold(K); await jalan(K, 1, 39); await s8(G, 'gm_lewati', '5,6'); r = await jalan(K, 40, 40); ok(r.s8.step === 60 && r.gold === 1500000 + 1500000 + 1800000, 'Bab 5-6 dilewati: ' + r.s8.step + ' ' + r.gold); ok((await gold(K)) === k0 + 8800000, 'enam bab cair'); await s8(K, 'status'); ok((await gold(K)) === k0 + 8800000, 'tidak cair lagi');
  await tolak(s8(G, 'gm_lewati', '7'), 'Bab 7 tidak boleh dilewati'); await H.sql(`update game.player_quests set step = 40, data = data - 'g5' - 'g6' where player_id = $1 and quest_id = 's8'`, [K.id]); r = await s8(K, 'status'); ok(r.s8.step === 60 && r.gold === 3300000, 'kapten yang sudah menunggu di ambang ikut melompat'); await s8(G, 'gm_lewati', '');
  await jalan(K, 61, 109); ok((await gold(K)) === k0 + 8800000 + 3300000 + 2200000 + 2000000 + 2000000 + 3000000, 'kapten kedua sampai langkah 109');

  // ---- GM ----
  await tolak(s8(P, 'gm_status'), 'bukan GM'); ok(!(await keadaan(G)), 'GM yang belum tamat Saga 6 belum punya cerita'); r = await s8(G, 'gm_langkah', 10); ok(r.s8.d.n === 10 && r.s8.pundi === 5000 && r.s8.jejak, 'GM melompat'); const gg = await gold(G); await s8(G, 'maju', 10); await s8(G, 'gm_langkah', 10); await s8(G, 'maju', 10); ok((await gold(G)) === gg + 1000000, 'lompatan GM tidak mencairkan gold dua kali, dan GM tidak menunggu');
  r = await s8(G, 'gm_langkah', 1); ok(r.s8.step === 0 && r.s8.pundi === 0, 'ulang dari awal'); r = await s8(G, 'gm_langkah', 121); ok(!r.s8.d, 'ke ujung'); await tolak(s8(G, 'gm_langkah', 122), 'di luar batas');
  const kb = await gold(K); r = await s8(G, 'gm_bantu', 'S8_K'); ok((await satu(`select step from game.player_quests where player_id = $1 and quest_id = 's8'`, [K.id])).step === 110 && (await gold(K)) === kb + 3000000, 'kapten macet dibantu satu langkah'); await tolak(s8(G, 'gm_bantu', 'tidakada'), 'nama asing'); await tolak(s8(G, 'gm_bantu', 's8_p'), 'sudah tamat');
  ok(r.gm.tamat === 2 && r.gm.kapten.find(x => x.u === 's8_k').langkah === 110, 'daftar kapten'); await s8(G, 'gm_atur', 7, 'min_dtk', 3); await s8(G, 'gm_atur', 43, 'sandi', 9); r = await s8(G, 'gm_atur', 43, 'sandi', 2); ok(r.gm.diatur.join() === '7,43', 'aturan langkah diubah'); await tolak(s8(G, 'gm_atur', 7, 'bab', 3), 'kolom asing');

  // ---- berkas diulang: ubahan GM dan kemajuan bertahan ----
  await H.db.exec(fs.readFileSync(path.join(__dirname, '..', 'supabase/migrations/0287-s8.sql'), 'utf8')); const L2 = await H.sql(`select n, min_dtk, sandi from game.s8_langkah where n in (7, 43) order by n`); ok(L2[0].min_dtk === 3 && L2[1].sandi === 2, 'aturan dari GM tidak tertimpa'); ok((await keadaan(P)).step === 120 && (await satu(`select value from game.config where key = 'S8bOpen'`)).value === '1' && (await satu(`select active from game.kd_items where id = 'bentuk_gull'`)).active, 'berkas diulang');
  ok((await satu(`select count(*)::int n from game.s8_jawab where sumber = 'gm'`)).n === Object.keys(kunci).length, 'padanan GM bertahan');
  console.log('0287 lulus'); process.exit(0);
})().catch(e => { console.error('GAGAL:', String(e.stack || e.message || e).slice(0, 1500)); process.exit(1); });
