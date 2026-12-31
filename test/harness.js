// Harness uji lokal: Postgres asli (PGlite, WASM) + tiruan kecil Supabase Auth.
// Pemakaian:
//   const H = await require('./harness').create();
//   const alice = await H.user('alice');            // login sebagai username
//   await alice.call('api_createCharacter', ['Alice', 'merchant', null]);
//   await H.expectError(() => alice.call('api_buy', [...]), /Gold tidak cukup/);
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { PGlite } = require('@electric-sql/pglite');
const { pgcrypto } = require('@electric-sql/pglite/contrib/pgcrypto');

const MIG_DIR = path.join(__dirname, '..', 'supabase', 'migrations');

// Meniru bagian Supabase yang dipakai migrasi kita: role anon/authenticated,
// schema auth dengan uid()/email()/jwt(), dan schema realtime.send() (no-op).
const SUPABASE_STUB = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
end $$;
-- Seperti Supabase asli: fungsi baru di schema public otomatis bisa dieksekusi anon/authenticated
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key, email text unique, encrypted_password text, created_at timestamptz default now(), updated_at timestamptz default now());
create table if not exists auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid not null, created_at timestamptz default now());
create table if not exists auth.refresh_tokens (id bigserial primary key, user_id text, token text, revoked boolean default false);
-- Seperti Supabase: pgcrypto (crypt / gen_salt bcrypt) di schema extensions
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create or replace function auth.uid() returns uuid language sql stable as $f$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $f$;
create or replace function auth.email() returns text language sql stable as $f$
  select nullif(current_setting('request.jwt.claim.email', true), '') $f$;
create or replace function auth.jwt() returns jsonb language sql stable as $f$
  select jsonb_build_object('sub', auth.uid(), 'email', auth.email()) $f$;
create schema if not exists realtime;
create table if not exists realtime.sent (id bigserial primary key, topic text, event text, payload jsonb, private boolean, at timestamptz default now());
create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void
language sql as $f$ insert into realtime.sent(topic, event, payload, private) values (topic, event, payload, private) $f$;
`;

const LANTAI = 'chance := game.voy_clamp(chance, 1, 60);';
async function matikanLantaiBajak(db) {
  const { rows } = await db.query(`select pg_get_functiondef(p.oid) d from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'game' and p.prokind = 'f' and strpos(p.prosrc, $1) > 0`, [LANTAI]);
  if (!rows.length) {
    const ada = await db.query(`select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and p.proname like 'voy_roll_encounter%'`);
    if (ada.rows.length) throw new Error('harness: baris voy_clamp bajak laut berubah - perbarui LANTAI di test/harness.js');
    return;
  }
  for (const r of rows) await db.exec(r.d.replace(LANTAI, LANTAI + " if game.cfg_num('PirateEncounterBaseChance', 12) <= 0 then chance := 0; end if;"));
}

async function create(opts = {}) {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(SUPABASE_STUB);
  const files = fs.readdirSync(MIG_DIR).filter(f => f.endsWith('.sql')).sort();
  for (const f of files) {
    if (opts.only && !opts.only(f)) continue;
    try { await db.exec(fs.readFileSync(path.join(MIG_DIR, f), 'utf8')); }
    catch (e) { e.message = `[migrasi ${f}] ${e.message}`; throw e; }
  }
  // Sorotan Pulau (0090) mati selama tes supaya harga & stok pasar tidak ikut bergeser menurut tanggal;
  // tes 0090 menyalakannya sendiri.
  await db.exec("update game.config set value = '0' where key = 'SorotanAktif'").catch(() => { });
  // Murka Jhonpeace dandy (0161): Tony beku, cegatan, dan gosip JD mengikuti tanggal nyata (mulai 20 Des 2026).
  // Dimatikan secara baku supaya tes lain tidak bergantung pada jam/tanggal; tes JD menyalakannya sendiri (JdOn = 1).
  await db.exec("update game.config set value = '0' where key = 'JdOn'").catch(() => { });
  // Panggilan Ratu Marlya (0213) berjadwal tanggal nyata: dimatikan secara baku, tesnya menyalakan sendiri (MrOn = 1).
  await db.exec("update game.config set value = '0' where key = 'MrOn'").catch(() => { });
  // Buru Mata-mata (0217) juga berjadwal tanggal nyata: tesnya menyalakan sendiri (MmOn = 1).
  await db.exec("update game.config set value = '0' where key = 'MmOn'").catch(() => { });
  // Perintah Darurat (0218): sama, tesnya menyalakan sendiri (PdOn = 1).
  await db.exec("update game.config set value = '0' where key = 'PdOn'").catch(() => { });
  // Besi yang Belum Dingin (0230): sama, tesnya menyalakan sendiri (BdOn = 1).
  await db.exec("update game.config set value = '0' where key = 'BdOn'").catch(() => { });
  // Mencari Dua Belas Bulan (0279): sama, tesnya menyalakan sendiri (BlOn = 1).
  await db.exec("update game.config set value = '0' where key = 'BlOn'").catch(() => { });
  // First Dawn of 2027 (0253): tanggal nyata, tesnya menyalakan sendiri (Fajar27On = 1).
  await db.exec("update game.config set value = '0' where key = 'Fajar27On'").catch(() => { });
  // [FLAKY-01] Bajak laut & patroli acak dimatikan secara baku; tes yang menguji pelayaran acak
  // memakai create({ bajakAcak: true }). Server membatasi peluang minimal 1% walau config 0, jadi
  // di database TES SAJA batas bawah itu dilepas bila PirateEncounterBaseChance <= 0.
  await matikanLantaiBajak(db);
  if (!opts.bajakAcak) await db.exec(`insert into game.config(key, value) values ('PirateEncounterBaseChance', '0'), ('BarsatiPatrolChance', '0')
    on conflict (key) do update set value = excluded.value`);
  const H = {
    db,
    users: {},
    async sql(q, params) { return (await db.query(q, params || [])).rows; },
    async anon() { return mkClient(null, null); },
    async user(username) {
      if (H.users[username]) return H.users[username];
      const id = crypto.randomUUID(), email = `${username}@marantau.game`;
      await db.query('insert into auth.users(id, email) values ($1, $2)', [id, email]);
      return (H.users[username] = mkClient(id, email));
    },
    async expectError(fn, re) {
      try { await fn(); } catch (e) {
        if (re && !re.test(e.message)) throw new Error(`error salah: "${e.message}" (diharapkan ${re})`);
        return e.message;
      }
      throw new Error('seharusnya error ' + re);
    },
    // Majukan jam dunia (menggeser WorldStartTimestamp & semua timestamp voyage) untuk tes waktu
    async shiftTime(ms) {
      await db.query(`update game.config set value = (value::bigint - $1)::text where key = 'WorldStartTimestamp'`, [ms]);
      await db.query(`update game.player_location set depart_at = depart_at - ($1 || ' milliseconds')::interval, arrive_at = arrive_at - ($1 || ' milliseconds')::interval where depart_at is not null`, [String(ms)]);
    }
  };
  function mkClient(id, email) {
    return {
      id, email,
      async call(name, args) {
        const fn = name.toLowerCase();
        if (!/^api_[a-z0-9_]+$/.test(fn)) throw new Error('nama fungsi tidak valid ' + name);
        await db.query(`select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claim.email', $2, false)`, [id || '', email || '']);
        try {
          const r = await db.query(`select public.${fn}($1::jsonb) as r`, [JSON.stringify(args || [])]);
          return r.rows[0].r;
        } catch (e) {
          const err = new Error(e.message); err.pg = e; throw err;
        }
      }
    };
  }
  return H;
}

module.exports = { create, MIG_DIR };
