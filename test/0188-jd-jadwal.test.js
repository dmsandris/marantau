// Murka Jhonpeace dandy · jadwal pemicu waktu (0188): jd_view memuat 'tunggu' = jam server pemicu berikutnya.
// Sifat yang dijaga: (1) tunggu selalu pemicu waktu terdekat di depan jam JD; (2) tepat sesudah jam itu, tampilan
// jd_view benar-benar berubah (jadi pemuatan ulang di jam itu tidak sia-sia dan tidak berulang); (3) GM yang menggeser
// config ikut menggeser jadwal; (4) config rusak tidak merusak jd_view. Jam diatur lewat DtClockOffset; tanpa acak.
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const WIB = (s) => Date.parse(s + '+07:00');
  const at = (s) => H.sql(`update game.config set value = $1 where key = 'DtClockOffset'`, [String(WIB(s) - Date.now())]);
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const tunggu = async () => { const r = (await H.sql('select game.jd_tunggu() t'))[0].t; return r == null ? null : Number(r); };
  const view = async () => (await H.sql('select game.jd_view(null) v'))[0].v;
  const bersih = (v) => { const o = JSON.parse(JSON.stringify(v)); delete o.now; delete o.tunggu; return JSON.stringify(o); };

  await cfg('JdOn', '1');

  // ---- 1. urutan pemicu dengan config bawaan ----
  const urutan = [
    ['2026-12-11T12:00:00', '2026-12-12T00:00:00', 'sebelum JdGosipA'],
    ['2026-12-13T12:00:00', '2026-12-16T00:00:00', 'gosip A menuju B'],
    ['2026-12-18T12:00:00', '2026-12-20T10:00:00', 'menuju JdMulai'],
    ['2026-12-20T09:59:58', '2026-12-20T10:00:00', '2 dtk sebelum JdMulai'],
    ['2026-12-20T10:00:02', '2026-12-20T12:00:00', '2 dtk sesudah JdMulai: Bab 1 berikutnya'],
    ['2026-12-20T12:00:02', '2026-12-25T00:00:00', 'sesudah Bab 1: Bab 2 dan hari tenang'],
    ['2026-12-25T00:00:02', '2026-12-26T00:00:00', 'hari tenang berakhir tengah malam'],
    ['2026-12-26T00:00:02', '2026-12-26T20:00:00', 'menuju Malam Umpan'],
    ['2026-12-26T20:00:02', '2026-12-27T00:00:00', 'menuju Bobby'],
    ['2026-12-27T00:00:02', '2027-01-11T00:00:00', 'menuju akhir JdAkhir (hari sesudah 10 Jan)'],
  ];
  for (const [kini, harap, ket] of urutan) {
    await at(kini); const t = await tunggu();
    assert(t === WIB(harap), `${ket}: tunggu ${t == null ? null : new Date(t).toISOString()}, diharapkan ${new Date(WIB(harap)).toISOString()}`);
  }
  await at('2027-01-11T00:00:05');
  assert((await tunggu()) === null, 'sesudah semua pemicu: tunggu null');

  // ---- 2. tepat sesudah pemicu, tampilan berubah (dan tunggu di tampilan = tunggu fungsi) ----
  const batas = [
    ['2026-12-16T00:00:00', 'gosip A ke B'],
    ['2026-12-20T10:00:00', 'JdMulai: fase dan cine.muncul'],
    ['2026-12-25T00:00:00', 'Bab 2 dibuka dan hari tenang'],
    ['2026-12-26T00:00:00', 'hari tenang berakhir'],
    ['2026-12-26T20:00:00', 'Malam Umpan'],
  ];
  for (const [b, ket] of batas) {
    await H.sql(`update game.jd_global set umpan_at = null, lumbung_putus_at = null, col_nol_at = null, gerbang_at = null, selesai_at = null where id = 1`);
    const jam = Date.parse(b + '+07:00');
    const lalu = new Date(jam - 3000).toISOString(), nanti = new Date(jam + 3000).toISOString();
    const jt = (iso) => H.sql(`update game.config set value = $1 where key = 'DtClockOffset'`, [String(Date.parse(iso) - Date.now())]);
    await jt(lalu); const v1 = await view(); const t1 = await tunggu();
    assert(v1.tunggu === t1 && t1 !== null, `${ket}: tunggu di jd_view sama dengan jd_tunggu`);
    assert(t1 <= jam, `${ket}: pemicu berikutnya paling lambat jam batas (${new Date(t1).toISOString()})`);
    await jt(nanti); const v2 = await view();
    assert(bersih(v1) !== bersih(v2), `${ket}: tampilan berubah tepat sesudah ${b} WIB`);
  }

  // ---- 3. Bobby berubah hanya bila Mas Bhims sudah gugur; pemicu tetap tercatat ----
  await H.sql(`update game.jd_global set umpan_at = to_timestamp(${WIB('2026-12-26T20:00:00') / 1000}) where id = 1`);
  await at('2026-12-26T23:59:58'); const sebelum = await view();
  await at('2026-12-27T00:00:02'); const sesudah = await view();
  assert(sebelum.bobby === false && sesudah.bobby === true, 'Bobby muncul tepat 27 Des 00.00 WIB sesudah Mas Bhims gugur');
  assert(sebelum.tunggu === WIB('2026-12-27T00:00:00'), 'tunggu sebelum Bobby = 27 Des 00.00');

  // ---- 4. GM menggeser config: jadwal ikut ----
  await H.sql(`update game.jd_global set umpan_at = null where id = 1`);
  await at('2026-12-20T13:00:00');                                           // sesudah Bab 1 (12.00): tersisa JdMulai yang digeser
  await cfg('JdMulai', '2026-12-21T09:30:00+07:00');
  assert((await tunggu()) === WIB('2026-12-21T09:30:00'), 'JdMulai digeser: tunggu ikut');
  await cfg('JdMulai', '2026-12-20T10:00:00+07:00');
  await cfg('JdTenang', '2026-12-24, 2026-12-25');
  await at('2026-12-23T12:00:00');
  assert((await tunggu()) === WIB('2026-12-24T00:00:00'), 'dua tanggal tenang: yang pertama dahulu');
  await at('2026-12-24T12:00:00');
  assert((await tunggu()) === WIB('2026-12-25T00:00:00'), 'pergantian antar-tanggal tenang tetap dicatat (hari berikutnya)');
  await cfg('JdTenang', '2026-12-25');

  // ---- 5. config rusak tidak mematahkan jd_view ----
  await cfg('JdMulai', 'bukan-tanggal'); await cfg('JdUmpan', ''); await cfg('JdTenang', 'x,,2026-12-25,y');
  await at('2026-12-19T12:00:00');
  const rusak = await view();
  assert(rusak && rusak.fase === 'gosipB' && Number(rusak.tunggu) === WIB('2026-12-20T10:00:00'), 'config rusak: pakai bawaan, jd_view tetap jalan');
  await cfg('JdMulai', '2026-12-20T10:00:00+07:00'); await cfg('JdUmpan', '2026-12-26T20:00:00+07:00'); await cfg('JdTenang', '2026-12-25');

  // ---- 6. off: tanpa kunci tunggu; ACL ----
  await cfg('JdOn', '0'); assert((await view()) === null, 'JdOn=0: jd_view null');
  await cfg('JdOn', '1');
  const acl = (await H.sql(`select has_function_privilege('anon', 'game.jd_tunggu()', 'execute') a, has_function_privilege('authenticated', 'game.jd_tunggu()', 'execute') b`))[0];
  assert(!acl.a && !acl.b, 'jd_tunggu tidak dapat dipanggil langsung dari luar');

  console.log('0188-jd-jadwal OK');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
