// Server uji lokal: menyajikan dist/ + meniru Supabase (Auth + RPC) di atas PGlite.
// Pemakaian: node tools/devserver.js [port]   lalu buka http://localhost:8787/
// HANYA untuk uji di komputer pengembang - bukan untuk produksi.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const PORT = Number(process.argv[2] || 8787);
const DIST = path.join(__dirname, '..', 'dist');

(async () => {
  const H = await require('../test/harness').create();
  const db = H.db;
  const tokens = {}; // token -> {id,email}  (sandi disimpan bcrypt di auth.users.encrypted_password, seperti Supabase)
  const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  function session(u) {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const access = b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub: u.id, email: u.email, role: 'authenticated', aud: 'authenticated', exp }) + '.' + crypto.randomBytes(16).toString('base64url');
    const refresh = crypto.randomBytes(16).toString('hex');
    tokens[access] = u; tokens['r:' + refresh] = u;
    return { access_token: access, refresh_token: refresh, token_type: 'bearer', expires_in: 3600, expires_at: exp,
      user: { id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() } };
  }
  const setPw = (email, p) => H.sql(`update auth.users set encrypted_password = extensions.crypt($2, extensions.gen_salt('bf', 4)), updated_at = now() where email = $1`, [email, p]);
  const pwOk = async (email, p) => { const r = await H.sql(`select id from auth.users where email = $1 and encrypted_password = extensions.crypt($2, encrypted_password)`, [email, String(p || '')]); return r.length ? r[0].id : null; };
  async function body(req) { let s = ''; for await (const c of req) s += c; try { return JSON.parse(s || '{}'); } catch (e) { return {}; } }
  function send(res, code, obj, type) {
    res.writeHead(code, { 'content-type': type || 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' });
    res.end(type ? obj : JSON.stringify(obj));
  }
  // Server Mahjong di proses yang sama (butuh `npm ci` di deploy/selfhost/mj); /mj/ws diteruskan ke sana seperti Caddy.
  let mjPort = 0;
  try {
    const { buatServer } = require('../deploy/selfhost/mj/server');
    const q = async (sql, args) => (await H.sql(sql, args))[0].r;
    const rahasia = 'rahasia-lokal';
    await H.sql(`select set_config('app.mj_tiket_secret', $1, false)`, [rahasia]);
    const mj = buatServer({ MJ_TIKET_SECRET: rahasia }, { db: {
      heartbeat: (sid, aktif) => q('select game.ks_mj_heartbeat($1, $2::bigint[]) r', [sid, aktif]),
      ambil: (id, sid) => q('select game.ks_mj_ambil($1, $2) r', [id, sid]),
      lepas: (id, sid) => q('select game.ks_mj_lepas($1, $2) r', [id, sid]),
      simpan: (id, sid, no, isi) => q('select game.ks_mj_simpan($1, $2, $3, $4::jsonb) r', [id, sid, no, JSON.stringify(isi)]),
      tutupMeja: (id, sid, alasan) => q('select game.ks_mj_tutup($1, $2, $3) r', [id, sid, alasan]),
      tutup: async () => {}
    } });
    mjPort = await mj.mulai(0);
  } catch (e) { console.log('Server Mahjong tidak dijalankan: ' + e.message.split('\n')[0]); }
  // Penghitung nilai BroomBack Island (layanan marantau-pm) di proses yang sama.
  try {
    const { buatServer } = require('../deploy/selfhost/pm/server');
    buatServer({}, { db: {
      ambil: async v => (await H.sql('select game.pm_ambil($1, 10) r', [v]))[0].r,
      nilai: async (id, h) => (await H.sql('select game.pm_nilai($1, $2::jsonb) r', [id, JSON.stringify(h)]))[0].r, tutup: async () => {}
    } }).putaran();
  } catch (e) { console.log('Penghitung nilai pulau tidak dijalankan: ' + e.message.split('\n')[0]); }
  const ANON_OK = new Set();
  const grants = await H.sql(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'api_%' and has_function_privilege('anon', p.oid, 'execute')`);
  grants.forEach(r => ANON_OK.add(r.proname));

  const web = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'OPTIONS') return send(res, 204, '', 'text/plain');
    try {
      const auth = (req.headers.authorization || '').replace(/^Bearer /, '');
      const user = tokens[auth] || null;
      if (url.pathname === '/auth/v1/signup') {
        const b = await body(req);
        const ex = await H.sql('select id from auth.users where email = $1', [b.email]);
        if (ex.length) return send(res, 422, { code: 422, error_code: 'user_already_exists', msg: 'User already registered' });
        const id = crypto.randomUUID();
        await H.sql('insert into auth.users(id, email) values ($1, $2)', [id, b.email]);
        await setPw(b.email, b.password);
        return send(res, 200, session({ id, email: b.email }));
      }
      if (url.pathname === '/auth/v1/token') {
        const b = await body(req);
        if (url.searchParams.get('grant_type') === 'refresh_token') {
          const u = tokens['r:' + b.refresh_token]; if (!u) return send(res, 400, { error: 'invalid_grant', error_description: 'Invalid Refresh Token' });
          return send(res, 200, session(u));
        }
        const id = await pwOk(b.email, b.password);
        if (!id) return send(res, 400, { error: 'invalid_grant', error_description: 'Invalid login credentials', code: 'invalid_credentials', msg: 'Invalid login credentials' });
        return send(res, 200, session({ id, email: b.email }));
      }
      if (url.pathname === '/auth/v1/user') {
        if (!user) return send(res, 401, { msg: 'invalid JWT' });
        if (req.method === 'PUT') { const b = await body(req); if (b.password) await setPw(user.email, b.password); }
        return send(res, 200, session(user).user);
      }
      if (url.pathname === '/auth/v1/logout') { delete tokens[auth]; return send(res, 204, '', 'text/plain'); }
      const m = url.pathname.match(/^\/rest\/v1\/rpc\/([a-z0-9_]+)$/);
      if (m) {
        const fn = m[1], b = await body(req);
        if (!user && !ANON_OK.has(fn)) return send(res, 401, { code: '42501', message: `permission denied for function ${fn}` });
        await db.query(`select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claim.email', $2, false)`, [user ? user.id : '', user ? user.email : '']);
        try {
          // Tiru gerbang pre-request PostgREST (0036 mode pemeliharaan)
          try {
            await db.query(`select set_config('request.path', $1, false)`, ['/rpc/' + fn]);
            await db.query('select public.mt_pre_request()');
          } catch (e) {
            if (/MT_MAINT/.test(e.message)) { const j = JSON.parse(e.message); return send(res, 503, j); }
            if (/MT_PWCHANGE/.test(e.message)) { const j = JSON.parse(e.message); return send(res, 403, j); }
            if (/MT_SANKSI/.test(e.message)) { const j = JSON.parse(e.message); return send(res, 403, j); }
            throw e;   // penolakan lain (Pasir, pagar seberang) diteruskan seperti PostgREST
          }
          const r = await db.query(`select public.${fn}($1::jsonb) as r`, [JSON.stringify(b.a || [])]);
          if (process.env.SLOW) await new Promise(r => setTimeout(r, Number(process.env.SLOW)));
          return send(res, 200, r.rows[0].r);
        } catch (e) { return send(res, 400, { code: 'P0001', message: e.message }); }
      }
      if (url.pathname.startsWith('/__sql') && process.env.DEVSQL) { const b = await body(req); if (b.exec) { await db.exec(b.exec); return send(res, 200, { ok: true }); } return send(res, 200, await H.sql(b.q, b.p)); }
      // statis
      let p = url.pathname === '/' ? '/index.html' : url.pathname;
      if (p === '/config.js') return send(res, 200, `window.MT_CONFIG={supabaseUrl:'http://localhost:${PORT}',supabaseKey:'sb_publishable_local',emailDomain:'marantau.game'};`, 'application/javascript');
      const f = path.join(DIST, path.normalize(p));
      if (!f.startsWith(DIST) || !fs.existsSync(f)) return send(res, 404, 'not found', 'text/plain');
      const type = f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'application/javascript' : f.endsWith('.woff2') ? 'font/woff2' : 'application/octet-stream';
      return send(res, 200, fs.readFileSync(f), type);
    } catch (e) { console.error(e); return send(res, 500, { message: e.message }); }
  });
  web.on('upgrade', (req, sock, head) => {
    if (!mjPort || !req.url.startsWith('/mj/ws')) return sock.destroy();
    const hulu = require('net').connect(mjPort, '127.0.0.1', () => {
      let k = `${req.method} ${req.url} HTTP/1.1\r\n`;
      for (let i = 0; i < req.rawHeaders.length; i += 2) k += `${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}\r\n`;
      hulu.write(k + '\r\n'); if (head.length) hulu.write(head);
      sock.pipe(hulu).pipe(sock);
    });
    hulu.on('error', () => sock.destroy()); sock.on('error', () => hulu.destroy());
  });
  web.listen(PORT, () => console.log('devserver http://localhost:' + PORT));
})();
