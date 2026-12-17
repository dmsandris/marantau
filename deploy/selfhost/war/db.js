/* Akses database Server Gelanggang. Hanya memanggil fungsi game.war_* (peran mt_war tidak punya hak lain).
 *   heartbeat(serverId, aktif[]) -> { mulai: [id...], batal: [id...] }
 *   ambil(id) -> { id, mode, seed, mulaiMs, durasi, peserta: [{ slot, pid, nama, tim, bot, cfg }] }
 *   simpanHp(id, hp|null, tick) · selesai(id, hasil) -> { ok, sudah }
 * Dua isi: pg (produksi) dan memori (uji dan uji beban; WAR_DB=memori). */
'use strict';

function pg(env) {
  const { Pool } = require('pg');
  const pool = new Pool({
    host: env.WAR_PG_HOST || 'db', port: Number(env.WAR_PG_PORT || 5432), user: env.WAR_PG_USER || 'mt_war',
    password: env.WAR_PG_PASSWORD, database: env.WAR_PG_DB || 'postgres', max: 2, idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 4000, statement_timeout: 5000, query_timeout: 5500,
    keepAlive: true, keepAliveInitialDelayMillis: 10000   // soket mati diam-diam (kontainer DB dibuat ulang) terdeteksi, bukan menggantung
  });
  pool.on('error', (e) => console.error('pg pool:', e.message));
  const q = async (sql, args) => (await pool.query(sql, args)).rows[0].r;
  return {
    heartbeat: (sid, aktif) => q('select game.war_heartbeat($1, $2::bigint[]) r', [sid, aktif]),
    ambil: (id) => q('select game.war_laga_ambil($1) r', [id]),
    simpanHp: (id, hp, tick) => q('select game.war_simpan_hp($1, $2, $3) r', [id, hp, tick]),
    selesai: (id, hasil) => q('select game.war_selesai($1, $2::jsonb) r', [id, JSON.stringify(hasil)]),
    tutup: () => pool.end()
  };
}

function memori() {
  const lobi = [], aktif = new Map(), hasil = new Map(), batalSet = new Set();
  return {
    // pembantu uji
    tambah(laga) { lobi.push(laga); },
    hasil, batalSet,
    async heartbeat(sid, ids) {
      const mulai = [];
      for (let i = lobi.length - 1; i >= 0; i--) { aktif.set(lobi[i].id, lobi[i]); mulai.push(lobi[i].id); lobi.splice(i, 1); }
      return { mulai, batal: ids.filter((id) => batalSet.has(id)) };
    },
    async ambil(id) { return aktif.get(id); },
    simpanan: [],
    async simpanHp(id, hp, tick) { this.simpanan.push([id, hp, tick]); return { ok: true }; },
    async selesai(id, h) { if (hasil.has(id)) return { ok: true, sudah: true }; hasil.set(id, h); return { ok: true, sudah: false }; },
    async tutup() {}
  };
}
module.exports = { pg, memori };
