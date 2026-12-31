// 0279: Mencari Dua Belas Bulan: check in, jadwal & petunjuk, enam jenis jawaban, jatah, papan, hadiah sekali, bersih sesudah tutup.
// Teka-teki di sini PALSU (bukan yang dimainkan pemain). Jam dunia dan jadwal diatur tes, tidak bergantung pada jam nyata.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const P3 = n => ['petunjuk satu ' + n, 'petunjuk dua ' + n, 'petunjuk tiga ' + n];
const isi = (no, o) => Object.assign({ no, teks: 'Teka-teki palsu nomor ' + no, petunjuk: P3(no), jenis: 'tatap', kota: ['skitraw'], waktu: 'bebas' }, o);
const PALSU = [
  isi(1, { kota: ['joungjava'], waktu: 'malam', barang: 'kopi' }), isi(2, { kota: ['ikn'], waktu: 'senja' }), isi(3, { kota: ['ikn'], waktu: 'siang' }),
  isi(4, { jenis: 'laut', kota: ['sunda_empire', 'skitraw'], waktu: 'malam' }), isi(5, { jenis: 'pancing', kota: ['toogood'], waktu: 'malam', barang: 'garam', kata: { air: 'Lihat ke air.' } }),
  isi(6, { jenis: 'rute', kota: ['toogood', 'ikn', 'bjorneo'], waktu: 'malam' }), isi(7, { jenis: 'bersama', kota: ['skitraw'], waktu: 'malam', orang: 3, kata: { sumpah: '{n} kapal palsu' } }),
  isi(8, { jenis: 'jawab', kota: undefined, jawab: ['kuda laut', 'kudalaut'], akhir: ['Penutup palsu.'] }),
  isi(9, {}), isi(10, {}), isi(11, {}), isi(12, {})];

(async () => {
  const H = await require('./harness').create();
  await H.db.exec(fs.readFileSync(path.join(__dirname, '..', 'supabase/migrations/0279-dua-belas-bulan.sql'), 'utf8'));   // idempoten
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, String(v)]);
  const j0 = (await one(`select string_agg(to_char(buka at time zone 'Asia/Jakarta', 'DD HH24:MI'), ' ' order by no) v from game.bl_jadwal()`)).v;
  ok(j0 === '01 08:00 01 12:00 01 16:00 01 20:00 02 08:00 02 12:00 02 16:00 02 20:00 03 08:00 03 12:00 03 16:00 03 20:00', 'jadwal bawaan: ' + j0);
  const w0 = await one(`select to_char(game.bl_waktu('BlMulai') at time zone 'Asia/Jakarta', 'DD Mon HH24:MI') a, to_char(game.bl_waktu('BlTutup') at time zone 'Asia/Jakarta', 'DD Mon HH24:MI') b`);
  ok(w0.a === '01 Jan 00:01' && w0.b === '04 Jan 07:00', 'mulai dan tutup bawaan');

  const jam = async m => (await one(`select to_char((now() + make_interval(mins => $1::int)) at time zone 'Asia/Jakarta', 'YYYY-MM-DD"T"HH24:MI:SS"+07:00"') t`, [m])).t;
  // mulai, tutup, lalu menit buka tiap bulan (relatif; negatif = sudah lewat)
  const jadwal = async (mulai, tutup, buka) => { await cfg('BlMulai', await jam(mulai)); await cfg('BlTutup', await jam(tutup)); const w = []; for (const m of buka) w.push(await jam(m)); await cfg('BlJadwal', w.join(',')); };
  const SEMUA = Array(12).fill(-45), saat = f => cfg('WorldStartTimestamp', Date.now() - Math.round((10 + f) * 180 * 60000));
  await cfg('GameDayLengthRealMinutes', 180); await cfg('BlOn', '1'); await cfg('BlDibayar', '0'); await cfg('GmUsernames', 't_gm'); await cfg('FiturPenguji', '');
  await saat(0.85);

  const buat = async (u, nama, gala = true) => { const U = await H.user(u); await U.call('api_createCharacter', [nama, 'merchant']);
    if (gala) await H.sql(`insert into game.player_quests(player_id, quest_id, step, done_at) values ($1, 'gala', 6, now())`, [U.id]); return U; };
  const A = await buat('t_a', 'Kapten A'), B = await buat('t_b', 'Kapten B'), C = await buat('t_c', 'Kapten C'), D = await buat('t_d', 'Kapten D'), Baru = await buat('t_baru', 'Kapten Baru', false), GM = await buat('t_gm', 'Kapten GM', false);
  const pergi = (U, kota) => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [U.id, kota]);
  // tiba sungguhan: berangkat lalu tujuan dikosongkan, seperti semua jalur kedatangan
  const layar = (U, dari, ke) => H.sql(`update game.player_location set city_id = $2, destination_city_id = $3, depart_at = now(), arrive_at = now() + interval '5 minutes', pending_encounter = null where player_id = $1`, [U.id, dari, ke]);
  const tiba = async (U, dari, ke) => { await layar(U, dari, ke); await pergi(U, ke); };
  const state = async U => (await U.call('api_getGameState')).bulan || null;
  const api = (U, ...a) => U.call('api_bulan', a);
  const tolak = async (U, ...a) => { try { await api(U, ...a); return ''; } catch (e) { return e.message; } };
  const bawa = (U, b, n) => H.sql(`insert into game.inventory(player_id, item_id, qty, cost) values ($1, $2, $3, 0) on conflict (player_id, item_id) do update set qty = excluded.qty`, [U.id, b, n]);
  const punya = async (U, b) => Number(((await one(`select qty from game.inventory where player_id = $1 and item_id = $2`, [U.id, b])) || { qty: 0 }).qty);
  const lepas = U => H.sql(`update game.player_quests set data = data - 'kunci' - 'kunciJ' where player_id = $1 and quest_id = 'bulan'`, [U.id]);
  const keping = async U => Number((await one(`select keping from game.players where player_id = $1`, [U.id])).keping);
  const chat = async t => (await one(`select count(*)::int n from game.mp_chat where channel = 'g' and msg ->> 'tx' like $1`, ['%' + t + '%'])).n;

  // ---- isi hanya lewat GM, tidak pernah dikirim balik
  const gm = (...a) => GM.call('api_gmBulan', a), gmTolak = async (...a) => { try { await gm(...a); return ''; } catch (e) { return e.message; } };
  let e1 = ''; try { await A.call('api_gmBulan', ['status']); } catch (e) { e1 = e.message; } ok(/khusus GM/.test(e1), 'pemain tidak bisa membuka menu GM');
  ok((await gm('status')).terisi === 0, 'awalnya kosong');
  ok(/Salin ulang/.test(await gmTolak('isi', '[{')) && /12 bulan/.test(await gmTolak('isi', JSON.stringify(PALSU.slice(1)))), 'teks terpotong ditolak');
  ok(/Bulan 1: kotanya/.test(await gmTolak('isi', JSON.stringify([isi(1, { kota: ['entah'] }), ...PALSU.slice(1)]))) && /Bulan 1: barangnya/.test(await gmTolak('isi', JSON.stringify([isi(1, { barang: 'entah' }), ...PALSU.slice(1)]))), 'salah ketik disebut nomornya');
  ok(/tidak lengkap 1 sampai 12/.test(await gmTolak('isi', JSON.stringify([isi(2, {}), ...PALSU.slice(1)]))) && (await gm('status')).terisi === 0, 'gagal = tidak ada yang tersimpan');
  const g1 = await gm('isi', JSON.stringify(PALSU)); ok(g1.terisi === 12 && !/kuda laut|"kota"|"barang"/.test(JSON.stringify(g1)), 'tersimpan, jawaban tidak dikirim balik');

  // ---- sebelum mulai: pemain tidak melihat apa-apa, GM bisa menguji semuanya
  await jadwal(60, 600, [120, 180, 240, 300, 360, 400, 420, 440, 460, 480, 500, 520]);
  ok(await state(A) === null && /kembali ke langit/.test(await tolak(A, 'temui')), 'sebelum mulai: kosong untuk pemain');
  await pergi(GM, 'bjorneo'); await api(GM, 'temui'); let s = await state(GM);
  ok(s.uji && s.bulan.length === 12 && s.bulan[0].petunjuk.length === 3, 'GM menguji semua bulan');
  await pergi(GM, 'skitraw'); let r = await api(GM, 'tatap'); ok(r.hasil === 'temu' && r.temu.join() === '9,10,11,12', 'temuan uji');
  ok(await chat('yang pertama melihat') === 0, 'uji tidak disiarkan');

  // ---- mulai: gosip dulu, check in di Bjorneo
  await H.sql(`update game.bl_temu set at = at - interval '2 hours'`);   // uji tadi terjadi sebelum jam mulai
  await jadwal(-60, 600, [-5, 180, 240, 300, 360, 400, 420, 440, 460, 480, 500, 520]);
  ok((await state(GM)).bulan[0].st === 'buka' && (await state(GM)).punya === 0, 'hasil uji hangus saat mulai');
  ok(await state(Baru) === null && /Belum ada urusanmu/.test(await tolak(Baru, 'temui')), 'belum tamat quest pertama: tidak ikut');
  await H.sql(`insert into game.s5_state(player_id, dunia) values ($1, 'seberang') on conflict (player_id) do update set dunia = 'seberang'`, [D.id]);
  ok(await state(D) === null, 'di seberang: tidak ada gosip atau tombol'); await H.sql(`update game.s5_state set dunia = 'mare' where player_id = $1`, [D.id]);
  s = await state(A); ok(s && s.kenal === false && !s.bulan && !s.hari, 'baru gosip');
  await pergi(A, 'ikn'); ok(/mercusuar/.test(await tolak(A, 'temui')) && /belum tahu/.test(await tolak(A, 'tatap')), 'harus check in di Bjorneo');
  for (const U of [A, B, C, D]) { await pergi(U, 'bjorneo'); await api(U, 'temui'); }

  // ---- jadwal, hitung mundur, petunjuk bertahap
  s = await state(A);
  ok(s.bulan.length === 1 && s.bulan[0].nama === 'Januari' && s.bulan[0].petunjuk.length === 0 && s.bulan[0].next > s.now, 'satu bulan terbuka, belum ada petunjuk');
  ok(s.lanjut.nama === 'Februari' && s.lanjut.buka > s.now && s.berikut === s.bulan[0].next, 'hitung mundur bulan dan petunjuk berikutnya');
  ok(!/joungjava|kopi|malam/.test(JSON.stringify(s)), 'jawaban tidak ada di state');
  ok(await chat('Januari mulai berbisik') === 1, 'dikabarkan sekali');
  for (const [m, n] of [[-11, 1], [-21, 2], [-31, 3], [-200, 3]]) { await jadwal(-300, 600, [m, 180, 240, 300, 360, 400, 420, 440, 460, 480, 500, 520]); ok((await state(A)).bulan[0].petunjuk.length === n, 'petunjuk di menit ' + -m); }

  // ---- tatap: tempat + waktu + barang
  await jadwal(-300, 600, [-45, ...Array(11).fill(500)]);
  await pergi(A, 'ikn'); r = await api(A, 'tatap');
  ok(r.hasil === 'kosong' && r.bulan.kunci > r.bulan.now + 14 * 60000 && r.bulan.kunci <= r.bulan.now + 15 * 60000 + 2000, 'salah tempat: 15 menit');
  ok(/silau/.test(await tolak(A, 'tatap')), 'terkunci'); await lepas(A);
  await pergi(A, 'joungjava'); r = await api(A, 'tatap');
  ok(r.hasil === 'dekat' && r.bulan.kunci <= r.bulan.now + 5 * 60000 + 2000, 'tempat dan waktu benar, barang tidak ada: 5 menit'); await lepas(A);
  await bawa(A, 'kopi', 4); await saat(0.3); ok((await api(A, 'tatap')).hasil === 'kosong', 'siang hari bukan jawabannya'); await lepas(A);
  await saat(0.85); r = await api(A, 'tatap');
  ok(r.hasil === 'temu' && r.temu.join() === '1' && r.bulan.bulan[0].st === 'temu' && await punya(A, 'kopi') === 4, 'benar: bulan turun, barang tidak dipotong');
  ok(await keping(A) === 0 && await chat('Kapten A yang pertama melihat Januari') === 1, 'keping belum dibagi, penemu pertama disebut');
  ok((await api(A, 'tatap')).hasil === 'kosong', 'tidak bisa dua kali'); await lepas(A);

  // ---- batas jam dunia sama dengan label di layar
  const cocok = async w => (await one(`select game.bl_saat($1) v`, [w])).v;
  for (const [f, w] of [[0.03, 'malam,fajar'], [0.3, 'siang'], [0.6, 'senja'], [0.75, 'malam'], [0.97, 'malam']]) { await saat(f); const ada = []; for (const x of ['malam', 'senja', 'siang', 'fajar']) if (await cocok(x)) ada.push(x); ok(ada.join() === w, f + ' = ' + ada); }

  // ---- satu ketukan memeriksa semua yang terbuka
  await jadwal(-300, 600, SEMUA); await saat(0.6); await pergi(B, 'ikn'); r = await api(B, 'tatap'); ok(r.temu.join() === '2', 'senja di kota yang sama: hanya yang cocok');

  // ---- di laut
  await saat(0.85); await layar(A, 'skitraw', 'sunda_empire'); ok((await api(A, 'tatap')).hasil === 'kosong', 'arah terbalik'); await lepas(A);
  await layar(A, 'sunda_empire', 'skitraw'); ok((await api(A, 'tatap')).temu.join() === '4', 'di tengah pelayaran');
  await H.sql(`update game.player_location set pending_encounter = '{"enemyHp":1}'::jsonb where player_id = $1`, [B.id]); ok(/Pertempuran/.test(await tolak(B, 'tatap')), 'tidak saat bertempur'); await pergi(B, 'ikn');

  // ---- pancing: tatap langit hanya memberi isyarat, kail yang menentukan
  await pergi(A, 'toogood'); r = await api(A, 'tatap'); ok(r.hasil === 'air' && r.pesan === 'Lihat ke air.' && !r.bulan.kunci, 'isyarat tanpa hukuman');
  ok((await one(`select game.bl_pancing($1) v`, [A.id])).v === null, 'tanpa umpan'); await bawa(A, 'garam', 1);
  await H.sql(`create or replace function game.api_mgfishreel_bl(a jsonb default '[]'::jsonb) returns jsonb language plpgsql as $f$ begin delete from game.inventory where item_id = 'garam'; return '{"caught":false}'::jsonb; end $f$`);
  r = await A.call('api_mgFishReel', ['x']); ok(r.caught === false && r.bulanTemu === 5, 'ikan lepas dan umpan terpakai: bulan tetap terangkat');
  ok((await A.call('api_mgFishReel', ['x'])).bulanTemu === undefined, 'sekali saja');

  // ---- rute satu malam
  const rute = async (...k) => { let d = 'sunda_empire'; for (const x of k) { await tiba(A, d, x); d = x; } };
  await rute('toogood', 'skitraw', 'ikn', 'bjorneo'); ok((await api(A, 'tatap')).hasil === 'dekat', 'mampir di tempat lain'); await lepas(A);
  await rute('ikn', 'toogood', 'bjorneo'); ok((await api(A, 'tatap')).hasil === 'dekat', 'urutan salah'); await lepas(A);
  await rute('toogood', 'ikn', 'bjorneo'); await H.sql(`update game.player_quests set data = jsonb_set(data, '{rute,-2,t}', to_jsonb(game.bl_awal_malam() - 60000)) where player_id = $1 and quest_id = 'bulan'`, [A.id]);
  ok((await api(A, 'tatap')).hasil === 'dekat', 'beda malam'); await lepas(A);
  await rute('toogood', 'ikn', 'bjorneo'); ok((await api(A, 'tatap')).temu.join() === '6', 'berurutan dalam satu malam');

  // ---- bersama
  await H.sql(`delete from game.bl_sumpah`);
  for (const U of [A, B, C]) await pergi(U, 'skitraw');
  await H.sql(`insert into game.bl_temu(player_id, no, urutan) select p, n, 0 from unnest($1::uuid[]) p, generate_series(9, 12) n on conflict do nothing`, [[A.id, B.id, C.id]]);   // bulan 9-12 di kota yang sama disingkirkan dulu
  r = await api(A, 'tatap'); ok(r.hasil === 'sumpah' && r.bulan.sumpah.n === 1 && r.bulan.sumpah.kata === '{n} kapal palsu' && !r.bulan.kunci, 'sendirian: menunggu');
  await api(A, 'tatap'); ok((await state(A)).sumpah.n === 1, 'orang yang sama tidak dihitung dua kali');
  await api(B, 'tatap'); await H.sql(`update game.bl_sumpah set at = at - interval '61 seconds' where player_id = $1`, [A.id]);
  r = await api(C, 'tatap'); ok(r.hasil === 'sumpah' && r.bulan.sumpah.n === 2, 'lewat 60 detik tidak ikut');
  r = await api(A, 'tatap'); ok(r.hasil === 'temu' && r.temu.join() === '7', 'tiga serempak');
  for (const U of [B, C]) ok((await state(U)).bulan[6].st === 'temu', 'yang lain ikut dapat');
  await H.sql(`delete from game.bl_temu where urutan = 0`);

  // ---- jawab
  await pergi(A, 'ikn'); ok(/mercusuar/.test(await tolak(A, 'jawab', 'kuda laut')), 'hanya di mercusuar'); await pergi(A, 'bjorneo');
  r = await api(A, 'jawab', 'kuda nil'); ok(r.hasil === 'salah' && r.bulan.kunciJ > r.bulan.now && !r.bulan.kunci && /memikirkan/.test(await tolak(A, 'jawab', 'kuda laut')), 'salah: tunggu'); await lepas(A);
  r = await api(A, 'jawab', '  Kuda Laut! '); ok(r.hasil === 'temu' && r.bulan.bulan[7].akhir[0] === 'Penutup palsu.', 'huruf besar dan tanda baca diabaikan');
  ok(!(await state(B)).bulan[7].akhir, 'penutup cerita hanya untuk yang sudah menjawab');

  // ---- jatah
  await cfg('BlJatah', '2'); for (const U of [B, C, D]) await pergi(U, 'skitraw'); await saat(0.3);
  ok((await api(B, 'tatap')).temu.join() === '9,10,11,12' && (await api(C, 'tatap')).temu.length === 4, 'dua kapten pertama');
  r = await api(D, 'tatap'); ok(r.hasil === 'penuh' && r.nama === 'Desember' && !r.bulan.kunci && r.bulan.bulan[8].st === 'habis', 'jatah habis, tanpa hukuman');
  ok(await chat('September sudah pulang') === 1, 'kabar jatah penuh sekali');
  await pergi(GM, 'skitraw'); await api(GM, 'tatap'); ok((await one(`select count(*)::int n from game.bl_temu where player_id = $1 and urutan > 0`, [GM.id])).n === 0, 'GM tidak mengambil jatah');
  await cfg('BlJatah', '12');

  // ---- papan 8 teratas hanya di mercusuar
  ok(!(await state(B)).papan, 'papan tidak ada di kota lain');
  s = await state(A); ok(s.papan[0].n === 'Kapten A' && s.papan[0].b === 6 && s.papan[0].k === 6000 && s.papan[0].aku && !s.papan.some(x => x.n === 'Kapten GM' || x.n === 'Kapten D'), 'papan: ' + JSON.stringify(s.papan));
  const bot = []; for (let i = 0; i < 9; i++) { const U = await buat('t_x' + i, 'Kapten X' + i); bot.push(U.id); }
  await H.sql(`insert into game.bl_temu(player_id, no, urutan) select p, n, 5 from unnest($1::uuid[]) p, generate_series(1, 7) n`, [bot]);
  s = await state(A); ok(s.papan.length === 9 && s.papan[8].r === 10 && s.papan[8].aku, 'delapan teratas + baris sendiri'); await H.sql(`delete from game.bl_temu where player_id = any($1::uuid[])`, [bot]);

  // ---- penutupan: dibayar sekali, semua sisa hilang
  await lepas(A); await pergi(A, 'skitraw'); await saat(0.85); await H.sql(`delete from game.bl_temu where player_id = $1 and no = 7`, [A.id]); await H.sql(`delete from game.bl_sumpah`);
  await jadwal(-3000, -1, SEMUA);
  for (const U of [A, B, C, D, GM]) ok(await state(U) === null, 'key bulan hilang dari state');
  for (const a of [['temui'], ['tatap'], ['jawab', 'kuda laut']]) ok(/kembali ke langit/.test(await tolak(A, ...a)), 'aksi ditolak: ' + a[0]);
  ok((await api(A, 'status')).bulan === null, 'status kosong'); await bawa(A, 'garam', 1);
  ok((await one(`select game.bl_pancing($1) v`, [A.id])).v === null, 'pancing tidak lagi memberi bulan');
  ok(await keping(A) === 5000 && await keping(B) === 6000 && await keping(C) === 5000 && await keping(D) === 0 && await keping(GM) === 0, 'hadiah: ' + [await keping(A), await keping(B), await keping(C)]);
  await state(A); await state(B); ok(await keping(A) === 5000 && await chat('Pemburu terbaik: Kapten B (6)') === 1, 'sekali saja, tiga teratas disebut');
  ok((await one(`select count(*)::int n from game.player_quests where quest_id = 'bulan' and (done_at is null or data ?| array['kunci', 'kunciJ', 'rute'])`)).n === 0 && (await one(`select count(*)::int n from game.bl_sumpah`)).n === 0, 'catatan quest ditutup');
  await tiba(A, 'skitraw', 'ikn'); ok(!((await one(`select data from game.player_quests where player_id = $1 and quest_id = 'bulan'`, [A.id])).data || {}).rute, 'persinggahan tidak dicatat lagi');

  // ---- sakelar darurat
  await jadwal(-300, 600, SEMUA); await gm('on', '0'); ok(await state(B) === null, 'BlOn = 0: semua hilang'); await gm('on', '1'); ok((await state(B)).kenal, 'nyala lagi, data utuh');
  console.log('0279-dua-belas-bulan: OK');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
