// 0207 · Mahjong Mutiara: uang di meja (setoran, simpan tangan, berdiri, berlayar, server mati), gerbang, tiket, GM.
// Server Mahjong diwakili panggilan SQL langsung, jadi tidak bergantung acak; waktu "tua" dibuat dengan mengubah cap waktu.
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const num = v => Number(v);

  await H.sql(`select game.cfg_set('GmUsernames', 'mj_gm'), game.cfg_set('KasinoJedaMs', '0'), game.cfg_set('KasinoOpen', '1')`);
  const G = await H.user('mj_gm'); await G.call('api_createCharacter', ['Bandar GM', 'merchant']);
  const mk = async (u, n) => { const x = await H.user(u); await x.call('api_createCharacter', [n, 'merchant']);
    await H.sql(`update game.player_location set city_id = 'paradiso', destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [x.id]);
    await H.sql(`update game.players set gold = 1000000, bank_balance = 0, debt_balance = 0 where player_id = $1`, [x.id]); return x; };
  const A = await mk('mj_ana', 'Kapten Ana'), B = await mk('mj_budi', 'Kapten Budi');
  const gold = async (u) => num((await one(`select gold from game.players where player_id = $1`, [u.id])).gold);
  const mj = async (u, ...a) => (await u.call('api_mahjong', a.length ? a : ['lobi'])).mj;
  const hb = async (aktif = [], srv = 's1') => (await one(`select game.ks_mj_heartbeat($1, $2::bigint[]) h`, [srv, aktif])).h;
  const simpan = async (meja, no, h, srv = 's1') => (await one(`select game.ks_mj_simpan($1, $2, $3, $4::jsonb) r`, [meja, srv, no, JSON.stringify(h)])).r;
  const mulai = async (meja) => { await H.sql(`update game.kasino_mj_meja set mulai_pada = now() - interval '1 second' where id = $1`, [meja]); return hb(); };
  const ronde = async (u) => one(`select * from game.kasino_round where player_id = $1 and game_type = 'mahjong' order by id desc limit 1`, [u.id]);
  const harian = async (u) => num(((await one(`select net from game.kasino_daily where player_id = $1 and ks_day = game.ks_day()`, [u.id])) || { net: 0 }).net);

  // ---------- Gerbang tertutup bawaan ----------
  let st = (await A.call('api_kasino', ['status'])).kasino;
  ok(st.tables.mahjong === false, 'mahjong tertutup bawaan');
  ok((await mj(A)).on === false, 'lobi: tertutup');
  await H.expectError(() => A.call('api_mahjong', ['duduk', 'perunggu', 'pemula']), /belum dibuka|ditutup/);
  await H.expectError(() => A.call('api_gmMahjong', ['status']), /khusus GM/);

  // ---------- Penguji (FiturPenguji) boleh masuk walau tertutup ----------
  await H.sql(`select game.cfg_set('FiturPenguji', 'mj_budi')`);
  ok((await mj(B)).on === true && (await mj(A)).on === false, 'hanya penguji yang melihat meja terbuka');
  await H.sql(`select game.cfg_set('FiturPenguji', '')`);

  await G.call('api_gmKasino', ['gate', 'mahjong', true]);
  ok((await mj(A)).on === true, 'GM membuka meja');
  await H.expectError(() => A.call('api_mahjong', ['duduk', 'naga', 'pemula']), /Meja tidak dikenal/);
  await H.expectError(() => A.call('api_mahjong', ['duduk', 'perunggu', 'dewa']), /Meja tidak dikenal/);
  await H.sql(`update game.players set gold = 5000 where player_id = $1`, [A.id]);
  await H.expectError(() => A.call('api_mahjong', ['duduk', 'perunggu', 'pemula']), /sedikitnya 10\.000/);
  await H.sql(`update game.players set gold = 1000000 where player_id = $1`, [A.id]);
  await H.sql(`select game.cfg_set('KasinoMenangHarian', '20000')`);
  await H.expectError(() => A.call('api_mahjong', ['duduk', 'perunggu', 'pemula']), /tidak menerima/);
  await H.sql(`select game.cfg_set('KasinoMenangHarian', '2500000')`);

  // ---------- Duduk lalu berdiri di lobi: setoran utuh ----------
  let g0 = await gold(A);
  let v = await mj(A, 'duduk', 'perunggu', 'pemula');
  ok(v.saya && v.saya.status === 'lobi' && v.saya.tumpuk === 10000, 'duduk di lobi');
  ok(await gold(A) === g0 - 10000, 'setoran dipotong');
  ok((await ronde(A)).status === 'pending', 'jejak uang pending');
  await H.expectError(() => A.call('api_mahjong', ['duduk', 'perak', 'pemula']), /sudah duduk/);
  v = await mj(A, 'berdiri');
  ok(!v.saya && await gold(A) === g0, 'berdiri di lobi: gold kembali utuh');
  ok((await ronde(A)).status === 'expired' && await harian(A) === 0, 'tidak dihitung ronde');
  ok((await H.sql(`select 1 from game.kasino_mj_meja where status = 'lobi'`)).length === 0, 'lobi kosong ditutup');

  // ---------- Dua kapten satu meja, Bandar mengisi sisanya ----------
  const ga = await gold(A), gb = await gold(B);
  const m1 = (await mj(A, 'duduk', 'perunggu', 'pemula')).saya.meja;
  const vb = await mj(B, 'duduk', 'perunggu', 'pemula');
  ok(vb.saya.meja === m1 && vb.saya.kursi === 1, 'kapten kedua bergabung di meja yang sama');
  let h = await hb();
  ok(h.mulai.length === 0, 'belum waktunya mulai');
  h = await mulai(m1);
  ok(h.mulai.length === 1 && h.mulai[0] === m1, 'server menjemput meja');
  let data = (await one(`select game.ks_mj_ambil($1, 's1') d`, [m1])).d;
  ok(data.kursi.length === 4 && data.kursi.filter(k => k.bandar).length === 2 && data.nilai === 10 && data.jumlah === 8 && data.detik === 8, 'data meja lengkap');
  ok((await one(`select game.ks_mj_ambil($1, 's2') d`, [m1])).d === null, 'server lain tidak boleh mengambil');

  // ---------- Simpan tangan: kekekalan gold ----------
  await H.expectError(() => simpan(m1, 1, { tumpuk: [10500, 10000, 10000, 10000], rake: 0 }), /tidak cocok/);
  await H.expectError(() => simpan(m1, 1, { tumpuk: [-1, 20001, 10000, 10000], rake: 0 }), /tidak sah/);
  await H.expectError(() => simpan(m1, 1, { tumpuk: [10000, 9000, 9000, 9000], rake: 3000, pemenang: 0 }), /rake tidak wajar/);
  await H.expectError(() => simpan(m1, 1, { tumpuk: [10000, 10000, 9900, 10000], rake: 100, pemenang: 2 }), /rake tidak wajar/);
  await H.expectError(() => simpan(m1, 2, { tumpuk: [10000, 10000, 10000, 10000] }), /tidak urut/);
  let r = await simpan(m1, 1, { tumpuk: [10466, 9520, 10000, 10000], rake: 14, pemenang: 0, dari: 1, poin: 8 });
  ok(r.ok && !r.selesai && r.kursi[0].tumpuk === 10466, 'tangan 1 tersimpan');
  r = await simpan(m1, 1, { tumpuk: [10466, 9520, 10000, 10000], rake: 14, pemenang: 0, dari: 1 });
  ok(r.sudah === true, 'kirim ulang tidak menggandakan');
  ok((await H.sql(`select 1 from game.kasino_mj_tangan where meja = $1`, [m1])).length === 1, 'satu catatan tangan');

  // ---------- Berdiri di tengah ronde: selesai sesudah tangan berjalan ----------
  v = await mj(A, 'berdiri');
  ok(v.saya && v.saya.pergi === true && await gold(A) === ga - 10000, 'belum dibayar selagi tangan berjalan');
  await H.expectError(() => A.call('api_mahjong', ['tiket']), /belum duduk/);
  h = await hb([m1]);
  ok(h.pergi[String(m1)][0] === 0, 'server diberi tahu kursi yang pergi');
  r = await simpan(m1, 2, { tumpuk: [10466, 9520, 10000, 10000], rake: 0 });
  ok(r.kursi[0].bandar && r.kursi[0].tumpuk === 10000, 'kursinya diisi Bandar');
  ok(await gold(A) === ga + 466, 'sisa tumpukan kembali ke gold');
  let kr = await ronde(A);
  ok(kr.status === 'settled' && num(kr.net_delta) === 466 && await harian(A) === 466, 'tercatat di ringkasan harian');

  // ---------- Kapten terakhir pergi: meja selesai ----------
  await mj(B, 'berdiri');
  r = await simpan(m1, 3, { tumpuk: [10000, 9520, 10000, 10000], rake: 0 });
  ok(r.selesai === true, 'meja selesai');
  ok(await gold(B) === gb - 480 && await harian(B) === -480, 'kekalahan hanya dari setoran');
  ok((await simpan(m1, 4, { tumpuk: [1, 1, 1, 1] })).batal === true, 'meja selesai tidak bisa ditulis lagi');

  // ---------- Server mati: kembali ke tumpukan tersimpan terakhir ----------
  const g2 = await gold(B);
  const m2 = (await mj(B, 'duduk', 'perak', 'mahir')).saya.meja;
  await mulai(m2);
  await simpan(m2, 1, { tumpuk: [49000, 51000, 50000, 50000], rake: 0 });
  await H.sql(`update game.kasino_mj_meja set hb_at = now() - interval '2 minutes' where id = $1`, [m2]);
  await mj(B);
  ok(await gold(B) === g2 - 1000, 'tumpukan tersimpan dikembalikan walau server mati');
  ok((await one(`select status from game.kasino_mj_meja where id = $1`, [m2])).status === 'batal', 'meja batal');

  // ---------- Server tak pernah menjemput lobi ----------
  const g3 = await gold(A);
  const m3 = (await mj(A, 'duduk', 'emas', 'pemula')).saya.meja;
  await H.sql(`update game.kasino_mj_meja set mulai_pada = now() - interval '2 minutes' where id = $1`, [m3]);
  await mj(A);
  ok(await gold(A) === g3, 'lobi macet: setoran kembali utuh');

  // ---------- Berlayar = berdiri ----------
  const g4 = await gold(A);
  const m4 = (await mj(A, 'duduk', 'perunggu', 'mahir')).saya.meja;
  await H.sql(`select game.ks_bj_expire($1, true)`, [A.id]);
  ok(await gold(A) === g4 && (await one(`select status from game.kasino_mj_meja where id = $1`, [m4])).status === 'batal', 'berlayar dari lobi: setoran kembali');

  // ---------- Tutup sementara (sebelum deploy): meja berjalan selesai sesudah tangan ini ----------
  const g5 = await gold(A);
  const m5 = (await mj(A, 'duduk', 'perunggu', 'pemula')).saya.meja;
  await mulai(m5);
  await G.call('api_gmMahjong', ['drain', '1']);
  await H.expectError(() => B.call('api_mahjong', ['duduk', 'perunggu', 'pemula']), /perawatan/);
  r = await simpan(m5, 1, { tumpuk: [10100, 9900, 10000, 10000], rake: 0 });
  ok(r.selesai === true && await gold(A) === g5 + 100, 'ronde ditutup rapi dan dibayar');
  await G.call('api_gmMahjong', ['drain', '0']);

  // ---------- Batas menang harian memotong bayaran ----------
  await H.sql(`delete from game.kasino_daily where player_id = $1`, [A.id]);
  await H.sql(`select game.cfg_set('KasinoMenangHarian', '30000'), game.cfg_set('KasinoMjTangan', '1')`);
  const g6 = await gold(A);
  const m6 = (await mj(A, 'duduk', 'perunggu', 'pemula')).saya.meja;
  await mulai(m6);
  await H.sql(`insert into game.kasino_daily(player_id, ks_day, net, rounds, turnover) values ($1, game.ks_day(), 29000, 1, 0)
    on conflict (player_id, ks_day) do update set net = 29000`, [A.id]);
  r = await simpan(m6, 1, { tumpuk: [12000, 8000, 10000, 10000], rake: 0 });
  ok(r.selesai === true && await gold(A) === g6 + 1000, 'menang bersih dipotong di sisa kuota');
  ok((await ronde(A)).capped === true, 'ditandai terpotong');
  await H.sql(`select game.cfg_set('KasinoMenangHarian', '2500000'), game.cfg_set('KasinoMjTangan', '8')`);
  await H.sql(`delete from game.kasino_daily where player_id = $1`, [A.id]);

  // ---------- Berdiri di antara dua tangan: tidak ikut satu tangan lagi ----------
  const g8 = await gold(A), gb8 = await gold(B);
  const m8 = (await mj(A, 'duduk', 'perunggu', 'pemula')).saya.meja;
  await mj(B, 'duduk', 'perunggu', 'pemula');
  await mulai(m8);
  await simpan(m8, 1, { tumpuk: [9800, 10200, 10000, 10000], rake: 0 });
  await mj(A, 'berdiri');
  let lp = (await one(`select game.ks_mj_lepas($1, 's1') r`, [m8])).r;
  ok(lp.ok && !lp.selesai && lp.kursi[0].bandar && await gold(A) === g8 - 200, 'langsung dibayar sebelum tangan berikutnya');
  await mj(B, 'berdiri');
  lp = (await one(`select game.ks_mj_lepas($1, 's1') r`, [m8])).r;
  ok(lp.selesai === true && await gold(B) === gb8 + 200, 'kapten terakhir pergi: meja selesai');

  // ---------- Tiket ----------
  const m7 = (await mj(A, 'duduk', 'perunggu', 'pemula')).saya.meja;
  await H.expectError(() => A.call('api_mahjong', ['tiket']), /rahasia tiket/);
  await H.sql(`select set_config('app.mj_tiket_secret', 'rahasia-uji', false)`);
  const t = await A.call('api_mahjong', ['tiket']);
  const [pid, meja, exp, mac] = t.tiket.split('.');
  const mau = require('crypto').createHmac('sha256', 'rahasia-uji').update(`${pid}|${meja}|${exp}`).digest('hex');
  ok(pid === A.id && Number(meja) === m7 && mac === mau && t.ws === '/mj/ws', 'tiket bertanda tangan benar');
  await mj(A, 'berdiri');

  // ---------- GM ----------
  await H.expectError(() => G.call('api_gmMahjong', ['rake', '15', 'coba']), /0% dan 10%/);
  await H.expectError(() => G.call('api_gmMahjong', ['rake', '2', '']), /catatan/);
  let gm = await G.call('api_gmMahjong', ['rake', '2', 'uji']);
  ok(gm.rake === 2 && gm.buka === true, 'rake diubah dan tercatat');
  ok((await H.sql(`select 1 from game.kasino_edge_audit where game_type = 'mahjong'`)).length === 1, 'audit rake');
  gm = await G.call('api_gmMahjong', ['gaya', 'sederhana', 'uji']);
  ok(gm.gaya === 'sederhana', 'gaya Bandar');
  await G.call('api_gmKasino', ['gate', 'mahjong', false]);
  ok((await G.call('api_gmMahjong', ['status'])).buka === false, 'ditutup lagi');

  // ---------- Hak akses: pemain tidak bisa memanggil fungsi uang langsung ----------
  const bocor = await H.sql(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'game' and p.proname like 'ks\\_mj\\_%'
      and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))`);
  ok(bocor.length === 0, 'fungsi ks_mj_* tertutup: ' + bocor.map(x => x.proname).join(','));

  // ---------- Penjaga: query jalan pada data tangan, dan aturannya menandai pola kongkalikong ----------
  const PJ = require('../deploy/selfhost/ops/penjaga.js');
  await H.sql(`insert into game.kasino_mj_tangan(meja, no, pids, delta, pemenang, dari, catatan)
    values ($1, 9, array[$2, $3, null, null]::uuid[], array[800, -800, 0, 0]::bigint[], 0, 1,
      '[{"jenis":"bayar","dari":1,"ke":0,"gold":800},{"jenis":"buang","urut":[]},{"jenis":"reaksi","k":0,"n":10,"cepat":7}]')`, [m1, A.id, B.id]);
  const alir = await H.sql(PJ.Q.mj, [24]);
  ok(alir.length === 1 && alir[0].dari_u === 'mj_budi' && alir[0].ke_u === 'mj_ana' && alir[0].jumlah === 800 && alir[0].bersama >= 1, 'penjaga: aliran mahjong ' + JSON.stringify(alir));
  const per = (await H.sql(PJ.Q.mjkapten, [24])).find(x => x.username === 'mj_ana');
  ok(per.suap_u === 'mj_budi' && per.suap_n >= 1 && per.aksi === 10 && per.cepat === 7, 'penjaga: data per kapten ' + JSON.stringify(per));
  const kosong = { pemain: [], akt: [], aliran: [], transfer: [], dadu: [], bursa: [], kekayaan: new Map(), jendela: 24 };
  const kode = (ctx) => PJ.nilai({ ...kosong, ...ctx }).temuan.map(f => f.tanda[0].kode).join(',');
  ok(kode({ mj: [{ ...alir[0], jumlah: 300000, bersama: 20 }] }) === 'mj_alir,mj_alir', 'ditandai: aliran satu arah');
  ok(kode({ mj: [{ ...alir[0], jumlah: 300000, balik: 200000, bersama: 20 }] }) === '', 'aliran dua arah wajar');
  ok(kode({ mjkapten: [{ ...per, suap_n: 7, menang_buangan: 8, aksi: 0, cepat: 0 }] }) === 'mj_suap,mj_suap', 'ditandai: disuapi');
  ok(kode({ mjkapten: [{ ...per, suap_n: 1, aksi: 200, cepat: 150 }] }) === 'mj_mesin', 'ditandai: reaksi mesin');
  ok(kode({ mjkapten: [{ ...per, suap_n: 1, aksi: 0, cepat: 0, tangan: 48, menang: 35 }] }) === 'mj_menang', 'ditandai: menang tak wajar');

  // ---------- Peran mt_mj (setelan VPS): hanya fungsi meja, tanpa tabel ----------
  const fs = require('fs'), path = require('path');
  const sql = fs.readFileSync(path.join(__dirname, '..', 'deploy', 'selfhost', 'volumes', 'db', 'marantau.sql'), 'utf8');
  await H.db.exec(sql.slice(sql.indexOf('-- Server Mahjong (migrasi 0207)')));
  await H.db.exec('set role mt_mj');
  ok(Array.isArray((await one(`select game.ks_mj_heartbeat('s1', '{}'::bigint[]) h`)).h.mulai), 'mt_mj boleh heartbeat');
  ok((await one(`select game.ks_mj_ambil(999999, 's1') d`)).d === null, 'mt_mj boleh ambil');
  ok((await one(`select game.ks_mj_lepas(999999, 's1') d`)).d.ok === false, 'mt_mj boleh lepas');
  await H.expectError(() => H.sql('select gold from game.players limit 1'), /permission denied/);
  await H.expectError(() => H.sql(`select game.ks_mj_duduk(gen_random_uuid(), 'perunggu', 'pemula')`), /permission denied/);
  await H.db.exec('reset role');

  console.log('OK 0210-mahjong-meja');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
