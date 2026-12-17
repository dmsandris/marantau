// Panel Ops: query tab Ekonomi dan Audit harus jalan sebagai role baca-saja mt_ops_ro.
'use strict';
const fs = require('fs');
const path = require('path');
const EKO = require('../deploy/selfhost/ops/eko').Q;
const AUD = require('../deploy/selfhost/ops/audit');
const ok = (v, m) => { if (!v) throw new Error('assert: ' + m); };

(async () => {
  const H = await require('./harness').create();
  const A = await H.user('ob_ana'); await A.call('api_createCharacter', ['Kapten Ana', 'merchant']);
  // Sorotan Pulau dimatikan harness, padahal menyala di server: lewat jalur inilah stok memanggil spot_city().
  await H.sql(`update game.config set value = '1' where key = 'SorotanAktif'`);
  // Setelan role seperti deploy/selfhost/volumes/db/marantau.sql, lalu migrasi 0181 (di server, role sudah ada).
  await H.db.exec(`create role mt_ops_ro bypassrls;
    grant usage on schema game, extensions to mt_ops_ro;
    grant select on all tables in schema game to mt_ops_ro;`);
    await H.db.exec(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0181-ops-izin-spot-city.sql'), 'utf8'));
  await H.db.exec('set role mt_ops_ro');

  // Parameter dipotong sama seperti parts() di ops/server.js
  const gagal = [];
  const coba = async (nama, sql, params) => {
    const n = (sql.match(/\$(\d+)/g) || []).reduce((m, x) => Math.max(m, +x.slice(1)), 0);
    try { await H.db.query(sql, params.slice(0, n)); } catch (e) { gagal.push(nama + ': ' + e.message); }
  };
  for (const [k, sql] of Object.entries(EKO)) await coba('ekonomi ' + k, sql, []);
  for (const [k, sql] of Object.entries(AUD.Q)) await coba('audit ' + k, sql, [168]);
  for (const [k, sql] of Object.entries(AUD.J)) await coba('jejak ' + k, sql, [168, 'Kapten Ana']);
  await H.db.exec('reset role');
  ok(!gagal.length, gagal.join(' | '));
  console.log('OK 0181 ops baca-saja');
  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
