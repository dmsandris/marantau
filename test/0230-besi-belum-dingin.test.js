// 0230: Besi yang Belum Dingin: tempa dihitung ulang server (JS = SQL), tiga kesempatan, setor besi, hadiah sekali; hari tenang tanpa bajak laut acak.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const ROOT = path.join(__dirname, '..');
// inti tempa diambil langsung dari klien supaya yang dibandingkan memang kode yang dipakai pemain
const src = fs.readFileSync(path.join(ROOT, 'web/src/LimaTanganGames.html'), 'utf8');
const T = new Function('return ' + src.match(/var TEMPA_INTI = (\{[\s\S]*?\n  \});/)[1])();
const pos = s => Math.abs(Math.sin(2 * Math.PI * (s.sw % 145) / 145));
// pemain buatan: strategi menentukan kapan menahan ububan dan mengetuk; hasilnya catatan + skor klien
function main(strategi) {
  const s = T.baru(), log = []; let bell = false;
  const tahan = b => { if (b !== bell) { log.push([s.t, b ? 1 : 0]); bell = b; } };
  tahan(true);
  while (!s.usai) {
    T.langkah(s, bell); if (s.usai) break;
    const a = strategi(s);
    if (a.bell !== undefined) tahan(a.bell);
    if (a.ketuk && T.ketuk(s)) log.push([s.t, 2]);
  }
  return { log, skor: T.skor(s), tik: s.t };
}
const jago = (tunda = 0, meleset = 0) => s => s.ph === 1 ? { bell: s.t >= tunda && s.h < 8500, ketuk: s.t >= tunda && s.h >= 8000 }
  : s.ph === 2 ? { bell: s.h < 8500, ketuk: s.n < meleset ? pos(s) > 0.95 : pos(s) < 0.05 } : { bell: false, ketuk: s.h <= 7000 };
let benih = 7; const acak = () => (benih = (benih * 48271) % 2147483647) / 2147483647;   // tetap, bukan Math.random

(async () => {
  const H = await require('./harness').create();
  await H.db.exec(fs.readFileSync(path.join(ROOT, 'supabase/migrations/0230-besi-belum-dingin.sql'), 'utf8'));   // idempoten
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const jam = async m => (await one(`select to_char((now() + make_interval(mins => $1::int)) at time zone 'Asia/Jakarta', 'YYYY-MM-DD"T"HH24:MI:SS"+07:00"') t`, [m])).t;
  // jadwal relatif terhadap jam server (menit dari sekarang)
  const jadwal = async (gosip, mulai, tutup, akhir) => { await cfg('BdGosip', await jam(gosip)); await cfg('BdMulai', await jam(mulai)); await cfg('BdTutup', await jam(tutup)); await cfg('BdAkhir', await jam(akhir)); };
  const hitung = async log => (await one(`select game.bd_hitung($1::jsonb) h`, [JSON.stringify(log)])).h;

  // ---- JS = SQL
  const sempurna = main(jago());
  ok(sempurna.skor === 100, 'pemain jago mendapat 100: ' + sempurna.skor);
  const contoh = [sempurna, main(jago(0, 3)), main(jago(200)), main(() => ({}))];
  for (let i = 0; i < 60; i++) contoh.push(main(s => ({ bell: acak() < 0.02 ? acak() < 0.6 : undefined, ketuk: acak() < (s.ph === 3 ? 0.008 : 0.03) })));
  for (const [i, c] of contoh.entries()) {
    const h = await hitung(c.log);
    ok(h && h.skor === c.skor && h.tik === c.tik, `JS = SQL #${i}: ${JSON.stringify(h)} vs ${c.skor}/${c.tik}`);
  }
  ok(new Set(contoh.map(c => c.skor)).size > 8, 'contoh cukup beragam');
  for (const [nama, l] of [['bukan array', {}], ['kosong', []], ['tak mulai dari ububan', [[0, 2], [5, 2]]], ['mundur', [[0, 1], [90, 0], [80, 1]]], ['kode asing', [[0, 1], [5, 9]]],
    ['teks', [[0, 1], ['x', 2]]], ['sesudah tamat', sempurna.log.concat([[sempurna.tik + 5, 1]])], ['terlalu lama', [[0, 1], [12001, 0]]]]) ok(await hitung(l) === null, 'ditolak: ' + nama);
  const rapat = sempurna.log.flatMap(e => e[1] === 2 ? [e, [e[0], 2]] : [e]).slice(0, -1);
  ok((await hitung(rapat)).ketuk === 8 && (await hitung(rapat)).skor === 100, 'ketukan ganda serapat itu tidak dihitung');

  // ---- pemain
  await cfg('BdOn', '1'); await cfg('BdDibayar', '0'); await cfg('GmUsernames', 't_gm'); await cfg('FiturPenguji', '');
  // akses FreeYork: lewat kait yang sama dengan game (city_open); di tes cukup dua kelompok pemain
  const buat = async (u, nama) => { const U = await H.user(u); await U.call('api_createCharacter', [nama, 'merchant']); return U; };
  const [A, B, C, D, E] = [await buat('t_a', 'Kapten A'), await buat('t_b', 'Kapten B'), await buat('t_c', 'Kapten C'), await buat('t_d', 'Kapten D'), await buat('t_e', 'Kapten E')];
  const GM = await buat('t_gm', 'Kapten GM');
  const pergi = (U, kota) => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [U.id, kota]);
  const state = async U => (await U.call('api_getGameState')).besi || null;
  const tolak = async (U, ...a) => { try { await U.call('api_besi', a); return ''; } catch (e) { return e.message; } };
  const keping = async U => Number((await one(`select keping from game.players where player_id = $1`, [U.id])).keping);
  const tempa = async (U, c) => {
    const ke = (await U.call('api_besi', ['mulai'])).hasil.ke;
    await H.sql(`update game.bd_tempa set mulai = mulai - interval '3 minutes' where player_id = $1 and ke = $2`, [U.id, ke]);
    return (await U.call('api_besi', ['selesai', String(ke), c.log])).hasil;
  };

  await jadwal(60, 120, 500, 900);
  ok(await state(A) === null, 'sebelum gosip: tidak ada apa-apa');
  await pergi(GM, 'freeyork');
  let g = await state(GM); ok(g.uji && !g.gosip, 'GM bisa menguji sebelum gosip');
  ok((await tempa(GM, sempurna)).skor === 100 && (await tempa(GM, sempurna)).ke === 0, 'tempa uji GM boleh berulang');

  await jadwal(-5, 60, 500, 900);
  await pergi(A, 'freeyork');
  let s = await state(A);
  ok(s.fase === 'tunggu' && s.gosip && s.mulai > Date.now() && s.sisa === 3, 'menunggu: jam kembali dikirim');
  ok(/belum panas/.test(await tolak(A, 'mulai')), 'datang awal ditolak');

  await jadwal(-60, -30, 300, 900);
  ok(/FreeYork/.test(await (await pergi(B, 'joungjava'), tolak(B, 'mulai'))), 'harus di FreeYork');
  let ke = (await A.call('api_besi', ['mulai'])).hasil.ke;
  ok(ke === 1 && /tidak sah/.test(await tolak(A, 'selesai', '1', sempurna.log)), 'catatan lebih lama daripada waktu nyata ditolak');
  ok(/tidak sah/.test(await tolak(A, 'selesai', '1', [[0, 1]])), 'catatan rusak ditolak');
  await H.sql(`update game.bd_tempa set mulai = mulai - interval '3 minutes' where player_id = $1`, [A.id]);
  const pelan = main(jago(400));
  ok(pelan.skor === 100 && pelan.tik > sempurna.tik, 'contoh pelan');
  let r = await A.call('api_besi', ['selesai', '1', pelan.log]);
  ok(r.hasil.skor === 100 && r.hasil.tik === pelan.tik && r.besi.riwayat[0].skor === 100 && !r.besi.papan, 'skor sendiri terlihat, peringkat belum');
  ok((await A.call('api_besi', ['selesai', '1', contoh[1].log])).hasil.skor === 100, 'kiriman ulang tidak mengubah skor');
  await A.call('api_besi', ['mulai']);   // ditinggal
  ok((await state(A)).sisa === 1, 'yang ditinggal tetap terhitung');
  await tempa(A, main(jago(300, 3)));
  ok(/habis/.test(await tolak(A, 'mulai')) && (await state(A)).sisa === 0, 'tiga kesempatan');

  for (const U of [B, C, D, GM]) await pergi(U, 'freeyork');
  await tempa(B, sempurna);                                   // 100 juga, lebih cepat tapi sesudah A
  await tempa(C, main(jago(300, 1)));
  const lemah = main(() => ({})); ok(lemah.skor < 50, 'contoh retak'); await tempa(D, lemah);
  await tempa(GM, sempurna);

  // ---- setor besi: hanya yang belum bisa ke FreeYork
  await pergi(E, 'sunda_empire');
  const isi = (U, n) => H.sql(`insert into game.inventory(player_id, item_id, qty, cost) values ($1, 'besi', $2, 0) on conflict (player_id, item_id) do update set qty = excluded.qty`, [U.id, n]);
  s = await state(E); ok(s.akses === false && s.setor === false && s.butuh === 20, 'Sunda: titip besi');
  await isi(E, 19); ok(/belum cukup/.test(await tolak(E, 'setor')), 'besi kurang');
  await isi(E, 25); const e0 = await keping(E);
  await E.call('api_besi', ['setor']);
  ok(await keping(E) - e0 === 200 && (await state(E)).punya === 5 && (await state(E)).setor === true, 'dibayar langsung');
  ok(/sudah diterima/.test(await tolak(E, 'setor')), 'sekali saja');
  await H.sql(`create or replace function game.city_open(p_pid uuid, p_city text) returns boolean language sql stable as $f$ select true $f$`);
  await pergi(D, 'sunda_empire'); await isi(D, 20);
  ok(/tanganmu/.test(await tolak(D, 'setor')) && (await state(D)).setor === undefined, 'yang bisa ke FreeYork tidak menyetor');

  // ---- menjelang tutup & hasil
  await jadwal(-600, -500, 2, 900);
  await pergi(D, 'freeyork');
  ok(/Terlambat/.test(await tolak(D, 'mulai')), 'tidak bisa mulai bila tak sempat selesai');
  const awal = {}; for (const [k, U] of Object.entries({ A, B, C, D, GM })) awal[k] = await keping(U);
  await jadwal(-600, -500, -1, 900);
  s = await state(E);
  ok(s.fase === 'hasil' && !s.gosip && s.papan.map(x => x.n).join() === 'Kapten A,Kapten B,Kapten C', 'peringkat: skor, lalu yang lebih awal; GM dan retak tidak ikut: ' + JSON.stringify(s.papan));
  ok(s.cepat.n === 'Kapten B' && s.cepat.t === sempurna.tik, 'palu tercepat');
  await state(A); await state(B);
  const dapat = async (k, U) => await keping(U) - awal[k];
  ok(await dapat('A', A) === 3500, 'juara 1 + bonus mutu'); ok(await dapat('B', B) === 2800, 'juara 2 + bonus tercepat');
  ok(await dapat('C', C) === 1000 && await dapat('D', D) === 0 && await dapat('GM', GM) === 0, 'juara 3; retak dan GM tidak dibayar');
  ok((await state(A)).hadiah === 3500 && (await state(E)).hadiah === 0, 'hadiah di kartu hasil');
  ok((await one(`select count(*)::int n from game.mp_chat where msg ->> 'n' = 'Tassyaaa'`)).n === 1, 'satu kabar di chat');
  ok(/ditutup/.test(await tolak(A, 'mulai')) && /belum dibuka|ditutup/.test(await tolak(E, 'setor')), 'sesudah tutup ditolak');
  await jadwal(-600, -500, -400, -1);
  ok(await state(A) === null, 'papan hilang');

  // ---- hari tenang: bajak laut acak libur, pencegatan quest tidak disentuh
  await H.sql(`create or replace function game.voy_roll_encounter_bay(p_pid uuid, p_dest text) returns jsonb language sql as $f$
    select case when p_dest = 'ikn' then '{"hunter":true}'::jsonb else '{"randomPirate":true}'::jsonb end $f$`);
  const roll = async kota => (await one(`select game.voy_roll_encounter($1, $2) e`, [A.id, kota])).e;
  await cfg('JdBayanganOn', '0'); await pergi(A, 'joungjava');
  const fase = f => H.sql(`create or replace function game.jd_fase() returns text language sql stable as $f$ select '${f}'::text $f$`);
  await fase('tenang'); ok(await roll('bjorneo') === null && (await roll('ikn')).hunter, 'tenang');
  await fase('cegat1'); ok((await roll('bjorneo')).randomPirate, 'hari biasa: bajak laut acak tetap ada');
  console.log('0230-besi-belum-dingin: OK');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
