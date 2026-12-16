// Server Gelanggang · izin database peran mt_war (16 Des 2026: heartbeat ditolak "permission denied for table war_laga").
// Tes lain berjalan sebagai admin sehingga tidak melihat masalah ini. Di sini kita BENAR-BENAR berganti peran ke mt_war
// dengan hak persis seperti di VPS (blok 0166 pada tools/vps/fixups-vps.sql), lalu memanggil keempat fungsi yang dipakai server.
// Tanpa acak dan tanpa jam nyata.
const fs = require('fs'), path = require('path');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const sql = (q, p) => H.sql(q, p);

  // ---- peran mt_war seperti di VPS: login terbatas, tanpa hak tabel; hak diberikan oleh blok fixups yang NYATA ----
  await sql(`do $$ begin if not exists (select 1 from pg_roles where rolname = 'mt_war') then create role mt_war nosuperuser nocreatedb nocreaterole noinherit; end if; end $$`);
  const fix = fs.readFileSync(path.join(__dirname, '..', 'tools', 'vps', 'fixups-vps.sql'), 'utf8');
  const blok = (fix.match(/-- 0166 Server Gelanggang[\s\S]*?\nend \$\$;/) || [])[0];
  assert(blok, 'blok 0166 tidak ditemukan di fixups-vps.sql');
  await H.db.exec(blok);
  assert((await sql(`select has_table_privilege('mt_war', 'game.war_laga', 'select') or has_table_privilege('mt_war', 'game.war_laga', 'update') x`))[0].x === false,
    'mt_war tidak boleh punya hak langsung atas tabel war_laga');

  // ---- keempat fungsi: security definer dengan search_path terkunci, EXECUTE hanya mt_war ----
  const fns = ['war_heartbeat', 'war_laga_ambil', 'war_simpan_hp', 'war_selesai'];
  const meta = await sql(`select p.proname, p.prosecdef, coalesce(p.proconfig::text, '') cfg, has_function_privilege('mt_war', p.oid, 'execute') mt,
      has_function_privilege('anon', p.oid, 'execute') an, has_function_privilege('authenticated', p.oid, 'execute') au
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'game' and p.proname = any($1) order by 1`, [fns]);
  assert(meta.length === 4, 'empat fungsi ditemukan: ' + meta.length);
  for (const m of meta) {
    assert(m.prosecdef === true, m.proname + ' harus security definer');
    assert(/search_path=game, public/.test(m.cfg), m.proname + ' harus mengunci search_path: ' + m.cfg);
    assert(m.mt === true && m.an === false && m.au === false, `${m.proname}: EXECUTE hanya mt_war (${m.mt}/${m.an}/${m.au})`);
  }

  // ---- data: satu laga di lobi dan satu laga milik server lain yang sudah mati ----
  const lobi = (await sql(`insert into game.war_laga(mode, status) values ('bebas', 'lobi') returning id`))[0].id;
  const yatim = (await sql(`insert into game.war_laga(mode, status, server_id, hb_at) values ('bebas', 'jalan', 'server-lama', now()) returning id`))[0].id;

  // ---- semua panggilan di bawah dilakukan SEBAGAI mt_war ----
  await sql(`set role mt_war`);
  try {
    const hb = (await sql(`select game.war_heartbeat('server-uji', '{}'::bigint[]) r`))[0].r;
    assert(JSON.stringify(hb.mulai) === JSON.stringify([Number(lobi)]) && hb.batal.length === 0, 'heartbeat mengklaim laga lobi: ' + JSON.stringify(hb));

    const laga = (await sql(`select game.war_laga_ambil($1) r`, [lobi]))[0].r;
    assert(laga && Number(laga.id) === Number(lobi) && laga.mode === 'bebas' && Array.isArray(laga.peserta), 'war_laga_ambil: ' + JSON.stringify(laga));
    assert((await sql(`select game.war_laga_ambil($1) r`, [yatim]))[0].r === null, 'laga bukan milik server ini (status batal) tidak diambil');

    const hp = (await sql(`select game.war_simpan_hp($1, 5000, 40) r`, [lobi]))[0].r;
    assert(hp.ok === true, 'war_simpan_hp: ' + JSON.stringify(hp));

    const sel = (await sql(`select game.war_selesai($1, '{"peserta": [], "tick": 120}'::jsonb) r`, [lobi]))[0].r;
    assert(sel.ok === true && sel.sudah === false, 'war_selesai: ' + JSON.stringify(sel));
    const sel2 = (await sql(`select game.war_selesai($1, '{}'::jsonb) r`, [lobi]))[0].r;
    assert(sel2.ok === true && sel2.sudah === true, 'war_selesai idempotent: ' + JSON.stringify(sel2));

    // ---- hak mt_war tetap sempit ----
    const tolak = async (q, label) => {
      let galat = null;
      try { await sql(q); } catch (e) { galat = e.message; }
      assert(galat && /permission denied/i.test(galat), label + ' harus ditolak, dapat: ' + galat);
    };
    await tolak(`select * from game.war_laga`, 'baca tabel war_laga langsung');
    await tolak(`update game.war_laga set status = 'selesai'`, 'ubah tabel war_laga langsung');
    await tolak(`select count(*) from game.players`, 'baca tabel pemain');
    await tolak(`select game.war_batalkan(1)`, 'war_batalkan');
    await tolak(`select game.war_buat('bebas', '{}'::uuid[], 0, null)`, 'war_buat');
  } finally {
    await sql(`reset role`);
  }

  // laga milik server lain yang sudah mati tercatat batal_server oleh heartbeat tadi
  const st = (await sql(`select status, hasil ->> 'sebab' sebab from game.war_laga where id = $1`, [yatim]))[0];
  assert(st.status === 'batal_server' && st.sebab === 'server_mati', 'laga server lama dibatalkan: ' + JSON.stringify(st));
  const akhir = (await sql(`select status, tick from game.war_laga where id = $1`, [lobi]))[0];
  assert(akhir.status === 'selesai' && akhir.tick === 120, 'laga lobi selesai: ' + JSON.stringify(akhir));

  console.log('WAR IZIN MT_WAR TESTS PASSED');
})().catch(e => { console.error(e); process.exit(1); });
