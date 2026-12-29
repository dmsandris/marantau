// S6 dari langkah 1 sampai tamat, dua kapten, tanpa lompatan GM: setiap pindah kota lewat pelayaran sungguhan, setiap mini game dijawab dan dinilai server,
// setiap pertempuran sampai selesai. Yang dipercepat hanya jam (tiba, durasi) dan darah lawan. Menjaga supaya tidak ada langkah yang mengunci pemain di seberang.
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const kadetX = (x0, v, t) => { const f = (x0 + Math.floor(v * t / 1000)) % 1520; return 120 + (f < 760 ? f : 1520 - f); };
const BATU = (P) => { const n = P.batu.length; let h = null; (function cari(pakai, d, log) { if (h) return; if (log.length === n) { if (d === 0) h = log; return; } for (let b = 0; b < n; b++) if (!pakai[b]) for (const s of [-1, 1]) { const e = d + s * P.batu[b]; if (Math.abs(e) > P.batas) continue; pakai[b] = 1; cari(pakai, e, log.concat([[b, s]])); pakai[b] = 0; if (h) return; } })([], 0, []); return h; };
const TALI = (P) => {
  const n = P.n, U = P.ujung, g = Array(n * n).fill(-1), J = U.map(u => [u[0]]); U.forEach((u, i) => { g[u[0]] = i; g[u[1]] = i; });
  const nb = c => { const x = c % n, y = c / n | 0, o = []; if (x) o.push(c - 1); if (x < n - 1) o.push(c + 1); if (y) o.push(c - n); if (y < n - 1) o.push(c + n); return o; };
  const buntu = (cur, p) => { for (let c = 0; c < n * n; c++) if (g[c] < 0) { let q = 0; for (const d of nb(c)) { if (g[d] < 0 || d === cur) q++; else for (let j = p; j < U.length; j++) if (d === U[j][1] || (j > p && d === U[j][0])) { q++; break; } } if (q < 2) return true; } return false; };
  function jalan(p, c) { for (const d of nb(c)) {
    if (d === U[p][1]) { if (p === U.length - 1) { if (!g.includes(-1)) { J[p].push(d); return true; } } else if (!buntu(U[p + 1][0], p + 1)) { J[p].push(d); if (jalan(p + 1, U[p + 1][0])) return true; J[p].pop(); } }
    else if (g[d] < 0) { g[d] = p; J[p].push(d); if (!buntu(d, p) && jalan(p, d)) return true; J[p].pop(); g[d] = -1; } } return false; }
  return jalan(0, U[0][0]) ? J : null;
};
const PESTA = (P) => { const m = [-1, -1, -1], s = {}, aksi = []; for (let t = 100; t <= P.max_ms; t += 100) { for (let k = 0; k < 3; k++) { if (m[k] >= 0 && t > m[k] + P.masak[k] + P.gosong) { aksi.push([t, 'k', k]); m[k] = -1; } if (m[k] < 0) { aksi.push([t, 'k', k]); m[k] = t; } } P.tamu.forEach((c, i) => { if (!s[i] && t >= c.t && t <= c.t + P.sabar && m[c.h] >= 0 && t >= m[c.h] + P.masak[c.h]) { aksi.push([t, 'p', i]); s[i] = 1; m[c.h] = -1; } }); } return aksi; };
const JAWAB = {
  tupai: (p, r) => p.kata ? { coret: r } : { ulang: p.ronde.map(n => p.seq.slice(0, n)) }, batu: p => ({ taruh: BATU(p) }), tali: p => ({ jalur: TALI(p) }), pesta: p => ({ aksi: PESTA(p) }),
  kadet: p => ({ lempar: p.sasaran.map(s => { for (let t = 300; t < p.giliran_ms; t += 100) { const x = kadetX(s.x, s.v, t + p.terbang) - s.a * p.dorong; if (x >= 0 && x <= 1000) return [t, x, s.y]; } return null; }) }),
  listen: p => ({ dir_answers: [{ d: p.target, t_ms: 3000 }], t0_ms: 8000, taps: Array.from({ length: p.beats }, (_, k) => ({ t_ms: 8000 + k * p.interval_ms })) })
};
(async () => {
  const H = await require('./harness').create(), set = (k, v) => H.sql(`select game.cfg_set($1, $2)`, [k, v]);
  for (const [k, v] of [['S5aOpen', '1'], ['S5bOpen', '1'], ['S5cOpen', '1'], ['FiturPenguji', ''], ['S6aOpen', '1'], ['S6bOpen', '1'], ['S5MgJedaMs', '0'], ['S5MgPerJam', '100000'], ['S5MonsterChance', '0'], ['S6Patroli', '0'], ['S6PatroliKadet', '0'], ['S6SampanIntai', '0'], ['S6JedaHari', '0']]) await set(k, v);

  async function kisah(nama, akhir) {   // akhir: ambil pilihan bebas terakhir (true) atau pertama (false)
    const P = await H.user('s6e2e_' + nama.toLowerCase()); await P.call('api_createCharacter', ['Kapten ' + nama, 'merchant']); const satu = async (q, a) => (await H.sql(q, a || [P.id]))[0];
    await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, '{"tamat":true,"s70":1}') on conflict (player_id, quest_id) do update set step = 70, data = excluded.data`, [P.id]);
    for (const [n, c] of [[1, 'sowtour'], [2, 'bjorneo']]) { await H.sql(`select game.s5_pindah($1, 'mare', $2)`, [P.id, c]); await P.call('api_s6', ['prolog', n]); }
    await H.sql(`select game.s5_pindah($1, 'seberang', 's5_p1')`, [P.id]); const g0 = Number((await satu(`select gold g from game.players where player_id = $1`)).g);
    const loc = () => satu(`select city_id c, destination_city_id d, pending_encounter e from game.player_location where player_id = $1`), lihat = async () => (await P.call('api_s6', ['status'])).s6, jejak = [];
    const ubah = (o) => H.sql(`update game.player_location set pending_encounter = pending_encounter || $2::jsonb where player_id = $1`, [P.id, JSON.stringify(o)]);
    const tempur = async (n) => { for (let i = 0; i < 600; i++) { await H.sql(`select game.s6_kapal_pulih($1)`, [P.id]); await ubah({ enemyHp: 1, hpFloor: 0, ammoRemaining: 9, atkPct: 0.01, r3: 24 }); const r = await P.call('api_resolveCombat', ['fire']); if (!r.ongoing && !r.chained) return r; } ok(false, n + ': pertempuran tidak pernah selesai'); };
    const main = async (kind, ctx, preset, ref) => {
      const s = await P.call('api_mg_start', [kind, ctx, preset, ref]); let log = { taps: [] };
      if (kind === 'wave') await H.sql(`update game.mg_session set params = params || '{"course":[]}' where id = $1`, [s.session_id]); else { const rahasia = (await satu(`select params -> 'rahasia' r from game.mg_session where id = $1`, [s.session_id])).r; log = JAWAB[kind](s.params, rahasia); }
      await H.sql(`update game.mg_session set issued_ms = issued_ms - (case when $2::text = 'tali' then 60000 else 90000 end) where id = $1`, [s.session_id, kind]); const f = await P.call('api_mg_finish', [s.session_id, log]); ok(f.status === 'won', ref + ' ' + kind + '/' + preset + ' menang: ' + JSON.stringify(f.result || f)); return f;
    };
    const layar = async (tuju, n) => {   // satu pelayaran sungguhan sampai merapat
      await P.call('api_setSail', [tuju]);
      for (let i = 0; i < 6; i++) {
        await H.sql(`update game.player_location set depart_at = now() - interval '1 hour', arrive_at = now() - interval '1 second' where player_id = $1`, [P.id]);
        const c = (await satu(`select data -> 'cegat' c from game.s5_state where player_id = $1`)).c;
        if (c) { await H.sql(`update game.s5_state set data = jsonb_set(data, '{cegat,at}', '0') where player_id = $1`, [P.id]); await main('wave', 'encounter', c.preset, String(c.n)); }
        await P.call('api_pollVoyage', []); const l = await loc(); if (l.e) { await tempur(n); } const m = await loc(); if (!m.d && !m.e) { ok(m.c === tuju, n + ': tiba di ' + m.c + ', bukan ' + tuju); return; }
      } ok(false, n + ': tidak pernah tiba di ' + tuju);
    };
    for (let n = 1; n <= 75; n++) {
      let v = await lihat(); ok(v.d && v.d.n === n, 'langkah ' + n + ' aktif: ' + JSON.stringify([v.step, v.d])); const d = (await satu(`select game.s6_steps() -> ($1::int - 1) d`, [n])).d, l = await loc();
      if (d.laut) { if (l.c !== d.asal) await layar(d.asal, n); await layar(d.laut, n); jejak.push(n); continue; }
      if (l.c !== d.c) await layar(d.c, n);
      if (d.tempur) { await P.call('api_s6', ['tempur', n]); await tempur(n); ok((await lihat()).step === n, 'langkah ' + n + ' selesai lewat pertempuran'); continue; }
      if (d.mg && d.mg[0] === 'sumur') { await P.call('api_s6', ['sumur', d.mg[1]]); const w = (await satu(`select kata k from game.s6_sumur where player_id = $1 and kode = $2`, [P.id, d.mg[1]])).k; v = await P.call('api_s6', ['sumur_tebak', d.mg[1], w]); ok(v.benar, n + ': sumur'); }
      else if (d.mg) await main(d.mg[0], 'quest', d.mg[1], String(n));
      if (d.tabung) { const j = (await satu(`select jawab from game.s6_tabung where player_id = $1 and tabung = $2`, [P.id, d.tabung])).jawab, s = (await P.call('api_s6', ['tabung', d.tabung])); ok(!('jawab' in s), n + ': kombinasi tidak dikirim'); v = await P.call('api_s6', ['putar', d.tabung, j]); ok(v.benar === true, n + ': tabung ' + d.tabung); }
      const pil = d.pilih ? (d.benar || (n === 28 ? 'siap' : d.pilih[akhir ? d.pilih.length - 1 : 0])) : 'ok'; v = await P.call('api_s6', ['maju', n, pil]); ok(v.maju && v.s6.step === n, 'langkah ' + n + ' selesai: ' + JSON.stringify(v).slice(0, 300));
    }
    const l = await loc(), v = await lihat(), g = Number((await satu(`select gold g from game.players where player_id = $1`)).g); ok(l.c === 'bjorneo' && !l.d && !l.e, 'pulang ke Mare'); ok(v.step === 75 && v.d === null && !v.kunci && !v.sita, 'tamat, tanpa kunci dan tanpa sita: ' + JSON.stringify([v.step, v.kunci, v.sita]));
    ok(g - g0 >= 14000000, 'hadiah utuh, hanya dikurangi biaya berlayar: ' + (g - g0)); ok((await satu(`select count(*)::int n from game.kd_items i where i.set_id = 'asgardian_guard' and game.kd_qty($1, i.id) > 0`)).n === 5, 'set tamat dimiliki');
    ok(JSON.stringify(jejak) === '[11,24,43,62]', 'empat langkah laut: ' + jejak);
    await P.call('api_setSail', ['joungjava']); ok((await loc()).d, 'kapal asli berlayar lagi di Mare');
    return g - g0;
  }
  const a = await kisah('Awal', false), b = await kisah('Akhir', true);
  console.log('s6-ujung-ke-ujung lulus (gold ' + a + ', ' + b + ')'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
