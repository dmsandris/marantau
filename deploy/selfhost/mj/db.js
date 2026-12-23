/* Akses database Server Mahjong. Hanya memanggil fungsi game.ks_mj_* (peran mt_mj tidak punya hak lain).
 *   heartbeat(serverId, aktif[]) -> { mulai: [id], batal: [id], pergi: { id: [kursi] }, tutup }
 *   ambil(id, serverId) -> data meja · lepas(id, serverId) sebelum membagikan · simpan(id, serverId, no, isi) -> { ok, selesai, kursi } · tutup(id, serverId, alasan) */
'use strict';

function pg(env) {
  const { Pool } = require('pg');
  const pool = new Pool({
    host: env.MJ_PG_HOST || 'db', port: Number(env.MJ_PG_PORT || 5432), user: env.MJ_PG_USER || 'mt_mj',
    password: env.MJ_PG_PASSWORD, database: env.MJ_PG_DB || 'postgres', max: 2, idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 4000, statement_timeout: 5000, query_timeout: 5500,
    keepAlive: true, keepAliveInitialDelayMillis: 10000
  });
  pool.on('error', (e) => console.error('pg pool:', e.message));
  const q = async (sql, args) => (await pool.query(sql, args)).rows[0].r;
  return {
    heartbeat: (sid, aktif) => q('select game.ks_mj_heartbeat($1, $2::bigint[]) r', [sid, aktif]),
    ambil: (id, sid) => q('select game.ks_mj_ambil($1, $2) r', [id, sid]),
    lepas: (id, sid) => q('select game.ks_mj_lepas($1, $2) r', [id, sid]),
    simpan: (id, sid, no, isi) => q('select game.ks_mj_simpan($1, $2, $3, $4::jsonb) r', [id, sid, no, JSON.stringify(isi)]),
    tutupMeja: (id, sid, alasan) => q('select game.ks_mj_tutup($1, $2, $3) r', [id, sid, alasan]),
    tutup: () => pool.end()
  };
}
module.exports = { pg };
