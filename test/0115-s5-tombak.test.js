// S5 Tombak Laut (0115): pembangkit jadwal, penilaian JS = SQL, bot sempurna/acak, bantuan, izin & efek.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const src = fs.readFileSync(path.join(__dirname, '..', 'web', 'src', 'S5Tombak.html'), 'utf8');
const blok = src.slice(src.indexOf('/*NILAI-MULAI*/'), src.indexOf('/*NILAI-SELESAI*/'));
const N = new Function(blok + '; return S5TombakNilai;')();
const PRESET = ['kraken_muda', 'ujian_valkyrie'];

(async () => {
  const H = await require('./harness').create();
  await H.sql(`select game.cfg_set('GmUsernames', 's5t_gm'), game.cfg_set('S5MgJedaMs', '0'), game.cfg_set('S5MgPerJam', '999'), game.cfg_set('S5aOpen', '1')`);
  const G = await H.user('s5t_gm'); await G.call('api_createCharacter', ['Juru Uji', 'merchant']);
  const A = await H.user('s5t_ana'); await A.call('api_createCharacter', ['Kapten Ana', 'merchant']);
  await H.sql(`create or replace function public.t_spear(p jsonb, l jsonb, e bigint) returns jsonb language plpgsql as $$
    begin return game.mg_spear_judge(p, l, e); exception when others then return jsonb_build_object('err', sqlerrm); end $$`);
  const builds = async (preset, assist, n) => (await H.sql(`select game.mg_spear_build(null, 'trial', $1, $2) v from generate_series(1, $3)`, [preset, assist, n])).map(r => r.v);
  const sj = async (p, taps, e) => (await H.sql(`select public.t_spear($1::jsonb, $2::jsonb, $3) v`, [JSON.stringify(p), JSON.stringify(taps), e]))[0].v;

  // 1. Invarian jadwal
  for (const preset of PRESET) for (const assist of [0, 15, 30]) for (const p of await builds(preset, assist, 300)) {
    const S = p.schedule, rhm = Math.floor(N.BASE[preset].rh * 130 / 100);
    ok(S.length === N.BASE[preset].n, 'jumlah target');
    S.forEach((q, i) => {
      ok(!i || q.t - S[i - 1].t >= 2 * N.wgMaks(N.BASE[preset]) + 400, 'gap');
      ok(q.x - rhm >= 0 && q.x + rhm <= 1000 && q.y - rhm >= 0 && q.y + rhm <= 1000, 'margin');
      if (q.path) q.path.forEach(w => ok(w[1] - rhm >= 0 && w[1] + rhm <= 1000 && w[2] - rhm >= 0 && w[2] + rhm <= 1000, 'margin lintasan'));
    });
    ok(N.periksaJadwal(N.BASE[preset], S) === null, 'periksaJadwal ' + preset);
  }
  // bantuan
  const b0 = (await builds('kraken_muda', 0, 1))[0], b1 = (await builds('kraken_muda', 15, 1))[0], b2 = (await builds('kraken_muda', 30, 1))[0];
  ok(b0.wg === 240 && b0.rh === 120 && b0.hits === 4, 'bantuan 0');
  ok(b1.wg === 276 && b1.rh === 138 && b1.hits === 4, 'bantuan 1');
  ok(b2.wg === 312 && b2.rh === 156 && b2.hits === 3, 'bantuan 2');

  // 2. Kesetaraan JS = SQL pada log acak dan hampir-benar
  let n = 0;
  for (const preset of PRESET) for (const assist of [0, 15, 30]) for (const p of await builds(preset, assist, 60)) {
    for (let r = 0; r < 6; r++) {
      const taps = []; let t = 0;
      const jumlah = Math.floor(Math.random() * (p.spears + 1));
      for (let i = 0; i < jumlah; i++) {
        const q = p.schedule[Math.floor(Math.random() * p.schedule.length)];
        if (Math.random() < .6) { const pos = N.pos(q, q.t); t = Math.max(t + 400, q.t + Math.floor(Math.random() * 2 * p.wg - p.wg)); taps.push({ t_ms: t, x: Math.max(0, Math.min(1000, pos[0] + Math.floor(Math.random() * 2 * p.rh - p.rh))), y: Math.max(0, Math.min(1000, pos[1] + Math.floor(Math.random() * 2 * p.rh - p.rh))) }); }
        else { t += 400 + Math.floor(Math.random() * 3000); taps.push({ t_ms: t, x: Math.floor(Math.random() * 1001), y: Math.floor(Math.random() * 1001) }); }
      }
      const js = N.judge(p, p.schedule, taps), s = await sj(p, taps, 60000);
      if (!js.ok) ok(s.err, 'JS tolak => SQL tolak ' + JSON.stringify(taps));
      else { ok(!s.err, 'SQL terima ' + s.err); ok(s.won === js.won && s.kena === js.kena && s.pas === js.pas, `JS=SQL ${preset}: ${JSON.stringify(s)} vs ${JSON.stringify(js)}`); }
      n++;
    }
  }
  // 3. Bot sempurna menang, bot acak kalah, validasi
  for (const preset of PRESET) {
    let menang = 0, kalah = 0; const T = 100;
    for (const p of await builds(preset, 0, T)) {
      const taps = p.schedule.map(q => { const pos = N.pos(q, q.t); return { t_ms: q.t, x: pos[0], y: pos[1] }; });
      if ((await sj(p, taps, 60000)).won) menang++;
      const ac = []; let t = 0; for (let i = 0; i < p.spears; i++) { t += 400 + Math.floor(Math.random() * 3000); ac.push({ t_ms: t, x: Math.floor(Math.random() * 1001), y: Math.floor(Math.random() * 1001) }); }
      if (!(await sj(p, ac, 60000)).won) kalah++;
    }
    ok(menang === T, 'bot sempurna ' + preset + ' ' + menang); ok(kalah >= 97, 'bot acak kalah ' + preset + ' ' + kalah);
  }
  const p0 = (await builds('kraken_muda', 0, 1))[0], q0 = p0.schedule[0];
  ok((await sj(p0, [{ t_ms: 2000, x: 1, y: 1 }, { t_ms: 1000, x: 1, y: 1 }], 60000)).err, 'waktu mundur ditolak');
  ok((await sj(p0, [{ t_ms: 2000, x: 1, y: 1 }, { t_ms: 2399, x: 1, y: 1 }], 60000)).err, 'selisih < 400 ditolak');
  ok((await sj(p0, new Array(9).fill(0).map((_, i) => ({ t_ms: 1000 + i * 500, x: 1, y: 1 })), 60000)).err, 'lebih dari jumlah tombak ditolak');
  ok((await sj(p0, [{ t_ms: 1000, x: 1.5, y: 1 }], 60000)).err, 'koordinat pecahan ditolak');
  ok((await sj(p0, [{ t_ms: 1000, x: 1001, y: 1 }], 60000)).err, 'koordinat di luar grid ditolak');
  ok((await sj(p0, [{ t_ms: 20000, x: 1, y: 1 }], 1000)).err, 'ketukan melampaui waktu nyata ditolak');
  const dua = await sj(p0, [{ t_ms: q0.t, x: q0.x, y: q0.y }, { t_ms: q0.t + 450, x: q0.x, y: q0.y }], 60000);
  ok(dua.kena === 1, 'dua ketukan satu target = satu');

  // 4. Alur sesi: izin
  const err = async (u, fn, a) => { try { await u.call(fn, a); return null; } catch (e) { return String(e.message || e); } };
  ok(await err(A, 'api_mg_start', ['spear', 'trial', 'kraken_muda', '']), 'pemain biasa tak bisa trial');
  ok(await err(A, 'api_mg_start', ['spear', 'quest', 'kraken_muda', '32']), 'pemain biasa tak bisa quest di luar S5');
  const r = await G.call('api_mg_start', ['spear', 'trial', 'kraken_muda', '']);
  ok(r.session_id && r.params.schedule.length === 8, 'GM trial mulai');
  const taps = r.params.schedule.map(q => ({ t_ms: q.t, x: q.x, y: q.y }));
  await new Promise(res => setTimeout(res, 50));
  const fin = await err(G, 'api_mg_finish', [r.session_id, { taps }]);
  ok(fin && /tidak sah/.test(fin), 'selesai terlalu cepat ditolak: ' + fin);
  console.log('OK: Tombak Laut — ' + n + ' log kesetaraan JS=SQL');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
