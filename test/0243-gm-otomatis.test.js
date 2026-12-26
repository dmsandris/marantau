// GM Otomatis, aturan beku Rekap, halaman Panggung Agung, Besi masuk Rekap (0243).
// Keadaan quest dipaksa langsung di jd_global; jam dipaksa lewat DtClockOffset. Tidak ada acak.
const fs = require('fs'), path = require('path');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const WIB = (s) => Date.parse(s + '+07:00');
  const at = (s) => H.sql(`update game.config set value = $1 where key = 'DtClockOffset'`, [String(WIB(s) - Date.now())]);
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const q1 = async (sql, p) => (await H.sql(sql, p))[0];
  const c = async (k) => ((await q1('select value from game.config where key = $1', [k])) || {}).value;
  const oto = () => H.sql('select game.jd_cek()');
  const chat = async (cari) => Number((await q1(`select count(*) n from game.mp_chat where channel = 'g' and msg ->> 'tx' like $1`, ['%' + cari + '%'])).n);

  const GM = await H.user('abuy'); await GM.call('api_createCharacter', ['Kapten Abuy', 'merchant']);
  const A = await H.user('satu'); await A.call('api_createCharacter', ['Kapten Satu', 'merchant']);
  const B = await H.user('dua'); await B.call('api_createCharacter', ['Kapten Dua', 'merchant']);

  assert(await c('JdGmAuto') === '1' && await c('RekapTahan') === '0', 'bawaan');
  assert(await c('RekapTanggalTutup') === '15 Januari 2027', 'tanggal tutup tetap 15 Januari');
  assert((await c('RekapSideIds')).split(',').includes('besi') && await c('RekapSideTotal') === '27', 'Besi ikut Sidequest');

  // ---- lumbung jatuh: kabar sekali ----
  await cfg('JdOn', '1'); await cfg('JdTenang', '2026-12-25');
  await at('2026-12-28T12:00:00');
  await oto();
  assert(await chat('zafachmie menunggu') === 0, 'belum ada kabar');
  await H.sql(`update game.jd_global set umpan_at = now(), lumbung_putus_at = now() where id = 1`);
  await oto(); await oto();
  assert(await chat('zafachmie menunggu') === 1, 'kabar lapor sekali');

  // ---- Colosseum jatuh: jam Tarik Gerbang, lalu pengingat ----
  await H.sql(`update game.jd_global set col_hp = 0, col_nol_at = now(), gerbang_jadwal_at = '2026-12-29T20:00:00+07' where id = 1`);
  await oto(); await oto();
  assert(await chat('Tarik Gerbang: 29/12 pukul 20.00 WIB') === 1 && await chat('Kurang dari satu jam') === 0, 'jadwal diumumkan sekali');
  await at('2026-12-29T19:30:00');
  await oto(); await oto();
  assert(await chat('Kurang dari satu jam') === 1, 'pengingat sekali');
  assert(await c('JdLagaOn') === '0', 'laga belum dibuka sebelum Gerbang');

  // ---- Gerbang terbuka: laga dibuka; dimatikan GM tidak dinyalakan lagi ----
  await H.sql(`update game.jd_global set gerbang_at = now() where id = 1`);
  await oto();
  assert(await c('JdLagaOn') === '1' && await c('JdHadiahOn') === '0' && await c('RekapOpen') === '0', 'hanya laga');
  await cfg('JdLagaOn', '0'); await oto();
  assert(await c('JdLagaOn') === '0', 'keputusan GM tidak ditimpa');

  // ---- 8 Jan belum tumbang: akhir event 14 Jan ----
  await at('2027-01-07T12:00:00'); await oto();
  assert(await c('JdAkhir') === '2027-01-10', 'belum diperpanjang');
  await at('2027-01-08T12:00:00'); await oto();
  assert(await c('JdAkhir') === '2027-01-14' && await chat('sampai 14/01') === 1, 'diperpanjang');

  // ---- sakelar mati: tidak ada yang berubah ----
  await at('2026-12-30T21:00:00');
  await H.sql(`update game.jd_global set selesai_at = '2026-12-30T20:00:00+07' where id = 1`);
  await cfg('JdGmAuto', '0'); await oto();
  assert(await c('JdHadiahOn') === '0' && await c('RekapOpen') === '0', 'otomatis mati');

  // ---- tumbang: hadiah, Valodoom, Laga Bebas; Rekap bisa ditahan ----
  await cfg('JdGmAuto', '1'); await cfg('RekapTahan', '1'); await oto();
  assert(await c('JdHadiahOn') === '1' && await c('ValodoomOn') === '1' && await c('LagaBebasOn') === '1', 'penutup dibuka');
  assert(await c('RekapOpen') === '0', 'Rekap ditahan');
  let r = await GM.call('api_gmJd', ['tahan', '0']);
  assert(r.otomatis.rekap === true && r.otomatis.tahan === false && await c('RekapOpen') === '1', 'dilepas: dibuka ' + JSON.stringify(r.otomatis));
  r = await GM.call('api_gmJd', ['tahan', '1']);
  assert(await c('RekapOpen') === '0', 'ditahan lagi: ditutup');
  await GM.call('api_gmJd', ['tahan', '0']);
  await H.expectError(() => A.call('api_gmJd', ['otomatis', '0']), /khusus GM/);

  // ---- batas data: saat tumbang bila lebih dulu dari RekapCutoff ----
  const cut = async () => Date.parse((await q1('select game.rekap_cutoff() t')).t);
  assert(await cut() === WIB('2026-12-30T20:00:00'), 'beku saat tumbang');
  await H.sql(`update game.jd_global set selesai_at = '2027-01-05T20:00:00+07' where id = 1`);
  assert(await cut() === WIB('2026-12-31T00:00:00'), 'tumbang sesudah 31 Des: tetap 31 Des');

  // ---- status Rekap membekukan semua pemain dan menyusun Hall of Fame sebelum mengundang ----
  await cfg('RekapCutoff', '2000-01-01T00:00:00+07:00');
  await H.sql(`insert into game.jd_peserta(player_id, umpan_hadir, dmg_lumbung, laga_n) values ($1, true, 30, 2), ($2, false, 70, 0)
               on conflict (player_id) do update set umpan_hadir = excluded.umpan_hadir, dmg_lumbung = excluded.dmg_lumbung, laga_n = excluded.laga_n`, [A.id, B.id]);
  let st;
  for (let i = 0; i < 5; i++) { st = await A.call('api_rekap', ['status']); if (st.auto) break; }
  assert(st.buka === true && st.auto === true, 'diundang: ' + JSON.stringify(st));
  assert(Number((await q1('select count(*) n from game.rekap_snapshot')).n) === Number((await q1('select count(*) n from game.players')).n), 'semua beku');
  assert(Number((await q1('select count(*) n from game.rekap_global')).n) === 1, 'Hall of Fame tersusun');

  // ---- halaman Panggung Agung ----
  let m = await A.call('api_rekap', ['muat']);
  const p = m.data.panggung;
  assert(p && p.tumbang === true && p.umpan === true && p.laga === 2 && Number(p.lumbung.persen) === 30 && p.lumbung.no === 2 && p.lumbung.dari === 2 && p.col === null, 'panggung: ' + JSON.stringify(p));
  m = await GM.call('api_rekap', ['muat']);
  assert(!m.data.panggung, 'tidak ikut quest: tanpa halaman');

  // ---- event berakhir tanpa tumbang: Rekap tetap dibuka ----
  await H.sql('update game.jd_global set selesai_at = null where id = 1');
  await H.sql(`delete from game.config where key = 'GmOto_rekap'`); await cfg('RekapOpen', '0'); await cfg('JdAkhir', '2027-01-14');
  await at('2027-01-14T12:00:00'); await oto();
  assert(await c('RekapOpen') === '0', 'hari terakhir belum selesai');
  await at('2027-01-15T01:00:00'); await oto();
  assert(await c('RekapOpen') === '1', 'usai tanpa tumbang: dibuka');
  st = await B.call('api_rekap', ['status']);
  assert(st.auto === true, 'usai tanpa tumbang: diundang ' + JSON.stringify(st));

  // ---- Besi dihitung sekali; tempa uji tidak ----
  const samping = async (id) => Number((await q1(`select game.rekap_hitung_c($1, '2027-01-01T00:00:00+07') h`, [id])).h.posisi.samping);
  const a0 = await samping(A.id), b0 = await samping(B.id), g0 = await samping(GM.id);
  await H.sql(`insert into game.bd_tempa(player_id, ke, mulai) values ($1, 1, '2026-12-25T11:00:00+07'), ($1, 2, '2026-12-25T11:05:00+07'), ($2, 0, '2026-12-25T06:00:00+07')`, [A.id, GM.id]);
  await H.sql(`insert into game.bd_setor(player_id, at) values ($1, '2026-12-25T11:00:00+07')`, [B.id]);
  assert(await samping(A.id) === a0 + 1 && await samping(B.id) === b0 + 1 && await samping(GM.id) === g0, 'Besi: satu per kapten');

  // ---- migrasi diulang: tidak menimpa setelan ----
  await cfg('JdGmAuto', '0'); await cfg('RekapTanggalTutup', '1 Februari 2027');
  const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0243-gm-otomatis-rekap-panggung.sql'), 'utf8');
  await H.db.exec(sql); await H.db.exec(sql);
  assert(await c('JdGmAuto') === '0' && await c('RekapTanggalTutup') === '1 Februari 2027' && await c('RekapSideTotal') === '27', 'setelan utuh');

  // 0248: 31 Januari dibetulkan sekali; sesudahnya ubahan GM tidak tertimpa
  const sql248 = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0248-rekap-tanggal-tutup.sql'), 'utf8');
  await H.sql(`delete from game.config where key = 'RekapTutup15Jan'`); await cfg('RekapTanggalTutup', '31 Januari 2027');
  await H.db.exec(sql248);
  assert(await c('RekapTanggalTutup') === '15 Januari 2027', 'dibetulkan ke 15 Januari');
  await cfg('RekapTanggalTutup', '31 Januari 2027'); await H.db.exec(sql248);
  assert(await c('RekapTanggalTutup') === '31 Januari 2027', 'jalan kedua tidak menimpa');
  console.log('0243-gm-otomatis: LULUS');
})().catch((e) => { console.error(e); process.exit(1); });
