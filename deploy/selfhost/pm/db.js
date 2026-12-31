/* Akses database penghitung nilai. Hanya dua fungsi: game.pm_ambil dan game.pm_nilai (peran mt_pm tidak punya hak lain). */
'use strict';
function pg(env) {
  const { Pool } = require('pg');
  const pool = new Pool({
    host: env.PM_PG_HOST || 'db', port: Number(env.PM_PG_PORT || 5432), user: env.PM_PG_USER || 'mt_pm', password: env.PM_PG_PASSWORD, database: env.PM_PG_DB || 'postgres',
    max: 1, idleTimeoutMillis: 30000, connectionTimeoutMillis: 4000, statement_timeout: 8000, query_timeout: 8500, keepAlive: true, keepAliveInitialDelayMillis: 10000
  });
  pool.on('error', (e) => console.error('pg pool:', e.message));
  const q = async (sql, args) => (await pool.query(sql, args)).rows[0].r;
  return {
    ambil: (versi) => q('select game.pm_ambil($1, 10) r', [versi]),
    nilai: (id, h) => q('select game.pm_nilai($1, $2::jsonb) r', [id, JSON.stringify(h)]),
    tutup: () => pool.end()
  };
}
module.exports = { pg };
