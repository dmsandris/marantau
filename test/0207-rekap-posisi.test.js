// Rekap Pelayaran 2026 · 0204 + 0215: posisi kisah utama dan jumlah sidequest (rekap_hitung_c).
// Dijaga: posisi = quest utama terjauh yang dimulai sebelum cutoff; JD/event tidak dihitung; sidequest dan bab Kisah Lapau sebelum
// cutoff saja; pembagi dari config dan tidak pernah lebih kecil dari yang ditemukan; aman diulang. Semua waktu eksplisit.
const fs = require('fs'), path = require('path');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const q1 = async (sql, p) => (await H.sql(sql, p))[0];
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const CUT = '2020-12-31 00:00:00+07';
  const mk = async (u, nama) => { const x = await H.user(u); await x.call('api_createCharacter', [nama, 'merchant']); return x; };
  const A = await mk('kap_p', 'Kapten P'), B = await mk('kap_q', 'Kapten Q');
  const quest = (id, q, mulai, tamat) => H.sql('insert into game.player_quests(player_id, quest_id, step, started_at, done_at) values ($1, $2, 1, $3, $4)', [id, q, mulai, tamat]);
  const bab = (id, k, beli) => H.sql('insert into game.ks_progress(player_id, kisah, bought_at) values ($1, $2, $3)', [id, k, beli]);
  const hitung = async (id) => (await q1('select game.rekap_hitung_c($1, $2::timestamptz) r', [id, CUT])).r.posisi;
  const LAMA = '2020-10-01 10:00+07', NANTI = '2021-01-05 10:00+07';

  let p = await hitung(B.id);
  assert(p.utama === null && Number(p.samping) === 0 && Number(p.sampingTotal) === 27, 'belum apa-apa: ' + JSON.stringify(p));

  await quest(A.id, 'gala', LAMA, LAMA);
  await quest(A.id, 'tigasilang', LAMA, NANTI);       // tamat sesudah cutoff: masih dijalani
  await quest(A.id, 'ps10', NANTI, null);             // dimulai sesudah cutoff: tidak dihitung
  await quest(A.id, 'jd', LAMA, LAMA);                // event: bukan posisi, bukan sidequest
  await quest(A.id, 'perantau', LAMA, null);          // panduan awal: bukan sidequest
  await quest(A.id, 'peregrin', LAMA, null);
  await quest(A.id, 'sv1', LAMA, LAMA);
  await quest(A.id, 'rm', NANTI, null);
  await bab(A.id, 'kapal_tanpa_awak', LAMA);
  await bab(A.id, 'kedai_kopi', NANTI);
  p = await hitung(A.id);
  assert(p.utama.saga === 2 && p.utama.sub === 'Quest 7' && p.utama.tamat === false, 'posisi terjauh: ' + JSON.stringify(p.utama));
  assert(Number(p.samping) === 3, 'peregrin + sv1 + 1 bab: ' + p.samping);
  assert(!/tigasilang|peregrin|jd|ps10/.test(JSON.stringify(p)), 'id quest tidak dikirim');

  await quest(A.id, 'marlya', LAMA, null);            // Panggilan Ratu Marlya (0215): ditemukan walau belum tamat
  await quest(B.id, 'marlya', NANTI, null);
  assert(Number((await hitung(A.id)).samping) === 4, 'marlya ikut dihitung');
  assert(Number((await hitung(B.id)).samping) === 0, 'marlya sesudah cutoff tidak dihitung');

  await cfg('RekapSideKisah', '0'); assert(Number((await hitung(A.id)).samping) === 3, 'bab Kisah bisa dimatikan');
  await cfg('RekapSideTotal', '1'); assert(Number((await hitung(A.id)).sampingTotal) === 3, 'pembagi tidak lebih kecil dari yang ditemukan');
  const semua = (await q1('select game.rekap_hitung($1, $2::timestamptz) r', [A.id, CUT])).r;
  assert(semua.posisi && semua.tempur && semua.profil, 'rekap_hitung memuat A, B, dan posisi');

  const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0204-rekap-posisi.sql'), 'utf8');
  await H.db.exec(sql); await H.db.exec(sql);
  assert((await q1(`select value from game.config where key = 'RekapSideTotal'`)).value === '1', 'migrasi diulang tidak menimpa config');
  // 0215: daftar + pembagi 24 diterapkan sekali
  const sql215 = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0215-rekap-sidequest-24.sql'), 'utf8');
  await cfg('RekapSideTotal', '34'); await cfg('RekapSideIds', 'peregrin,sv1');
  await H.db.exec(sql215); await H.db.exec(sql215);
  assert((await q1(`select value from game.config where key = 'RekapSideIds'`)).value === 'peregrin,sv1,marlya,klaas_2026', 'marlya dan klaas ditambahkan sekali');
  assert((await q1(`select value from game.config where key = 'RekapSideTotal'`)).value === '24', 'pembagi 24');
  await cfg('RekapSideTotal', '30'); await H.db.exec(sql215);
  assert((await q1(`select value from game.config where key = 'RekapSideTotal'`)).value === '30', 'setelan sesudahnya tidak ditimpa');

  // Sumbangan Restorasi IKN: satu, tidak peduli berapa kali menyumbang; sesudah cutoff tidak dihitung
  const C = await mk('kap_r', 'Kapten R'), D = await mk('kap_s', 'Kapten S');
  const sumbang = (id, total, waktu) => H.sql(`insert into game.gr_donations(project_id, player_id, total, n, last_at) values ('ikn', $1, $2, 3, $3)`, [id, total, waktu]);
  await H.sql(`update game.gr_projects set done_at = null where id = 'ikn'`);
  await sumbang(C.id, 5000, LAMA); await sumbang(D.id, 5000, NANTI);
  assert(Number((await hitung(C.id)).samping) === 1, 'sumbangan IKN dihitung satu');
  assert(Number((await hitung(D.id)).samping) === 0, 'sumbangan sesudah cutoff tidak dihitung');
  await quest(C.id, 'klaas_2026', LAMA, null);
  assert(Number((await hitung(C.id)).samping) === 2, 'Mr. Klaas dihitung');

  // Catatan server lama: dihitung per baris, tidak dobel bila migrasi diulang
  await H.sql(`insert into game.rekap_lama(player_id, quest) values ($1, 'hari_baru'), ($1, 'maaf_jt')`, [C.id]);
  await H.db.exec(sql215);
  assert(Number((await hitung(C.id)).samping) === 4, 'dua quest server lama ikut dihitung');

  // 0225: Saga 5 tamat terbaca dari data (done_at tidak pernah diisi); quest singkat 24 Des ikut dihitung
  const sql225 = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0225-rekap-saga5-dan-mini-quest.sql'), 'utf8');
  await cfg('RekapSideIds', 'peregrin,sv1'); await cfg('RekapSideTotal', '24');
  await H.db.exec(sql225); await H.db.exec(sql225);
  assert((await q1(`select value from game.config where key = 'RekapSideIds'`)).value === 'peregrin,sv1,matamata,perintah_darurat', 'dua quest ditambahkan sekali');
  assert((await q1(`select value from game.config where key = 'RekapSideTotal'`)).value === '26', 'pembagi 26');
  const E = await mk('kap_t', 'Kapten T'), F = await mk('kap_u', 'Kapten U'), G = await mk('kap_v', 'Kapten V');
  const s5 = (id, data) => H.sql(`insert into game.player_quests(player_id, quest_id, step, data, started_at) values ($1, 's5', 70, $2::jsonb, $3)`, [id, JSON.stringify(data), LAMA]);
  await s5(E.id, { tamat: true, s70: Date.parse('2020-11-01T00:00:00Z') });
  await s5(F.id, { tamat: true, s70: Date.parse('2021-01-05T00:00:00Z') });
  await s5(G.id, {});
  const u = (await hitung(E.id)).utama;
  assert(u.saga === 5 && u.sub === 'Jantung Bjorneo' && u.tamat === true, 'Saga 5 tamat: ' + JSON.stringify(u));
  assert((await hitung(F.id)).utama.tamat === false, 'tamat sesudah cutoff: masih dijalani');
  assert((await hitung(G.id)).utama.tamat === false, 'belum tamat: masih dijalani');

  await quest(E.id, 'matamata', LAMA, null);
  const pesanan = (no, mulai) => H.sql(`insert into game.pd_pesanan(no, barang, jumlah, tujuan, mulai) values ($1, 'x', 1, 'x', $2)`, [no, mulai]);
  const dengar = (id, no) => H.sql('insert into game.pd_tahu(player_id, no) values ($1, $2)', [id, no]);
  await H.sql('delete from game.pd_pesanan');
  await pesanan(0, LAMA); await pesanan(1, LAMA); await pesanan(2, LAMA); await pesanan(3, NANTI);
  await dengar(E.id, 1); await dengar(E.id, 2); await dengar(F.id, 0); await dengar(G.id, 3);
  assert(Number((await hitung(E.id)).samping) === 2, 'mata-mata + perintah darurat (sekali walau dua pesanan)');
  assert(Number((await hitung(F.id)).samping) === 0, 'pesanan uji tidak dihitung');
  assert(Number((await hitung(G.id)).samping) === 0, 'pesanan sesudah cutoff tidak dihitung');

  // 0247: Saga 6 terbaca sesudah langkah pertama; baris langkah 0 (Cari Sendiri) dan progres sesudah cutoff tidak dihitung
  const sql247 = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0247-rekap-saga6.sql'), 'utf8');
  await H.db.exec(sql247); await H.db.exec(sql247);
  const dulu = Date.parse('2020-11-01T00:00:00Z'), nanti = Date.parse('2021-01-05T00:00:00Z');
  const s6 = async (u, nama, step, data) => {
    const x = await mk(u, nama);
    await H.sql(`insert into game.player_quests(player_id, quest_id, step, data, started_at) values ($1, 's5', 70, $2::jsonb, $3)`, [x.id, JSON.stringify({ tamat: true, s70: dulu }), LAMA]);
    await H.sql(`insert into game.player_quests(player_id, quest_id, step, data, started_at) values ($1, 's6', $2, $3::jsonb, $4)`, [x.id, step, JSON.stringify(data), LAMA]);
    return (await hitung(x.id)).utama;
  };
  let v = await s6('kap_w', 'Kapten W', 0, { cari: { n: 1 } });
  assert(v.saga === 5 && v.tamat === true, 'langkah 0 belum Saga 6: ' + JSON.stringify(v));
  v = await s6('kap_x', 'Kapten X', 21, { s1: dulu });
  assert(v.saga === 6 && v.sub === 'Empat Penjuru' && v.tamat === false, 'sedang di Saga 6: ' + JSON.stringify(v));
  v = await s6('kap_y', 'Kapten Y', 75, { s1: dulu, s75: dulu, tamat: true });
  assert(v.saga === 6 && v.tamat === true, 'Saga 6 tamat: ' + JSON.stringify(v));
  v = await s6('kap_z', 'Kapten Z', 75, { s1: dulu, s75: nanti, tamat: true });
  assert(v.saga === 6 && v.tamat === false, 'tamat sesudah cutoff: ' + JSON.stringify(v));
  v = await s6('kap_o', 'Kapten O', 5, { s1: nanti });
  assert(v.saga === 5, 'mulai sesudah cutoff: ' + JSON.stringify(v));
  console.log('REKAP POSISI TESTS PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
