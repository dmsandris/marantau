// Rekap Pelayaran 2026 · 0226: gelar pulau dan kawan seperjalanan (rekap_hitung_d).
// Dijaga: gelar tertinggi per pulau yang diraih sebelum cutoff; hanya serbuan selesai sebelum cutoff; kawan diurutkan menurut jumlah
// kebersamaan; nama di RekapSembunyi tidak tampil; ikut rekap_hitung; aman diulang. Semua waktu eksplisit.
const fs = require('fs'), path = require('path');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const q1 = async (sql, p) => (await H.sql(sql, p))[0];
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const CUT = '2020-12-31 00:00:00+07';
  const mk = async (u, nama) => { const x = await H.user(u); await x.call('api_createCharacter', [nama, 'merchant']); return x; };
  const A = await mk('kw_a', 'Kapten A'), B = await mk('kw_b', 'Kapten B'), C = await mk('kw_c', 'Kapten C'), D = await mk('kw_d', 'Kapten D');
  const hitung = async (id) => (await q1('select game.rekap_hitung_d($1, $2::timestamptz) r', [id, CUT])).r;
  const LAMA = '2020-10-01 10:00+07', NANTI = '2021-01-05 10:00+07';

  let r = await hitung(D.id);
  assert(Number(r.pulau.n) === 0 && r.pulau.daftar.length === 0 && Number(r.kawan.serbuan) === 0 && r.kawan.daftar.length === 0, 'belum apa-apa: ' + JSON.stringify(r));

  const gelar = (kota, tier, at) => H.sql('insert into game.honor_tier(player_id, city_id, tier, at) values ($1, $2, $3, $4)', [A.id, kota, tier, at]);
  await gelar('bjorneo', 1, LAMA); await gelar('bjorneo', 2, LAMA);
  await gelar('sunda_empire', 1, LAMA); await gelar('sunda_empire', 4, NANTI);    // naik sesudah cutoff: yang dipakai gelar lama
  await gelar('skitraw', 1, NANTI);                                              // diraih sesudah cutoff: tidak dihitung
  r = await hitung(A.id);
  assert(Number(r.pulau.n) === 2, 'dua pulau bergelar: ' + JSON.stringify(r.pulau));
  const nama = async (t) => (await q1('select game.honor_tier_name($1) n', [t])).n;
  assert(r.pulau.daftar[0].gelar === await nama(2) && r.pulau.daftar[1].gelar === await nama(1), 'gelar tertinggi dulu, sesuai cutoff: ' + JSON.stringify(r.pulau));

  const ms = (s) => Date.parse(s.replace(' ', 'T').replace('+07', ':00+07:00'));
  const serbu = async (id, status, waktu, anggota) => {
    await H.sql('insert into game.mp_raids(id, status, created, ended) values ($1, $2, $3, $3)', [id, status, ms(waktu)]);
    for (const x of anggota) await H.sql('insert into game.mp_raid_members(raid_id, player_id, pub) values ($1, $2, $3)', [id, x.id, x.id]);
  };
  await serbu('kw1', 'done', LAMA, [A, B, C]);
  await serbu('kw2', 'done', LAMA, [A, C]);
  await serbu('kw3', 'done', LAMA, [A]);
  await serbu('kw4', 'cancelled', LAMA, [A, B]);      // batal: tidak dihitung
  await serbu('kw5', 'done', NANTI, [A, B]);          // sesudah cutoff: tidak dihitung
  await serbu('kw6', 'done', LAMA, [B, C]);           // tanpa A: tidak dihitung
  r = await hitung(A.id);
  assert(Number(r.kawan.serbuan) === 3 && Number(r.kawan.kapten) === 2, 'serbuan dan kawan: ' + JSON.stringify(r.kawan));
  assert(r.kawan.daftar.map((x) => x.nama + ':' + x.n).join() === 'Kapten C:2,Kapten B:1', 'urutan kawan: ' + JSON.stringify(r.kawan.daftar));

  await cfg('RekapSembunyi', 'kw_c');
  r = await hitung(A.id);
  assert(r.kawan.daftar.map((x) => x.nama).join() === 'Kapten B' && Number(r.kawan.kapten) === 2, 'nama tersembunyi tidak tampil: ' + JSON.stringify(r.kawan));

  const semua = (await q1('select game.rekap_hitung($1, $2::timestamptz) r', [A.id, CUT])).r;
  assert(semua.pulau && semua.kawan && semua.posisi && semua.profil, 'rekap_hitung memuat semua bagian');
  const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0226-rekap-pulau-dan-kawan.sql'), 'utf8');
  await H.db.exec(sql); await H.db.exec(sql);
  assert(Number((await hitung(A.id)).kawan.serbuan) === 3, 'migrasi diulang: hasil sama');
  console.log('REKAP PULAU KAWAN TESTS PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
