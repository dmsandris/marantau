// 0229: enam mini game S6 — soal bisa diselesaikan, server menilai ulang, gagal = jeda, rahasia tidak bocor.
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const tolak = async (p, m) => { try { await p; } catch (e) { return String(e.message); } ok(false, 'harus ditolak: ' + m); };
const kadetX = (x0, v, t) => { const f = (x0 + Math.floor(v * t / 1000)) % 1520; return 120 + (f < 760 ? f : 1520 - f); };
function selesaiBatu(P) {   // cari urutan taruh yang sah (semua batu, selisih akhir 0)
  const n = P.batu.length; let hasil = null;
  (function cari(pakai, d, log) { if (hasil) return; if (log.length === n) { if (d === 0) hasil = log; return; }
    for (let b = 0; b < n; b++) if (!pakai[b]) for (const s of [-1, 1]) { const e = d + s * P.batu[b]; if (Math.abs(e) > P.batas) continue; pakai[b] = 1; cari(pakai, e, log.concat([[b, s]])); pakai[b] = 0; if (hasil) return; } })([], 0, []);
  return hasil;
}
function selesaiTali(P) {
  const n = P.n, U = P.ujung, g = Array(n * n).fill(-1), J = U.map(u => [u[0]]); U.forEach((u, i) => { g[u[0]] = i; g[u[1]] = i; });
  const nb = c => { const x = c % n, y = c / n | 0, o = []; if (x) o.push(c - 1); if (x < n - 1) o.push(c + 1); if (y) o.push(c - n); if (y < n - 1) o.push(c + n); return o; };
  const buntu = (cur, p) => { for (let c = 0; c < n * n; c++) if (g[c] < 0) { let q = 0; for (const d of nb(c)) { if (g[d] < 0 || d === cur) q++; else for (let j = p; j < U.length; j++) if (d === U[j][1] || (j > p && d === U[j][0])) { q++; break; } } if (q < 2) return true; } return false; };
  function jalan(p, c) { for (const d of nb(c)) {
    if (d === U[p][1]) { if (p === U.length - 1) { if (!g.includes(-1)) { J[p].push(d); return true; } } else if (!buntu(U[p + 1][0], p + 1)) { J[p].push(d); if (jalan(p + 1, U[p + 1][0])) return true; J[p].pop(); } }
    else if (g[d] < 0) { g[d] = p; J[p].push(d); if (!buntu(d, p) && jalan(p, d)) return true; J[p].pop(); g[d] = -1; } } return false; }
  return jalan(0, U[0][0]) ? J : null;
}
function selesaiPesta(P) {   // pemain rajin: tungku selalu menyala, sajikan begitu bisa
  const m = [-1, -1, -1], s = {}, aksi = [];
  for (let t = 100; t <= P.max_ms; t += 100) {
    for (let k = 0; k < 3; k++) { if (m[k] >= 0 && t > m[k] + P.masak[k] + P.gosong) { aksi.push([t, 'k', k]); m[k] = -1; } if (m[k] < 0) { aksi.push([t, 'k', k]); m[k] = t; } }
    P.tamu.forEach((c, i) => { if (!s[i] && t >= c.t && t <= c.t + P.sabar && m[c.h] >= 0 && t >= m[c.h] + P.masak[c.h]) { aksi.push([t, 'p', i]); s[i] = 1; m[c.h] = -1; } });
  }
  return { aksi, n: Object.keys(s).length };
}
(async () => {
  const H = await require('./harness').create();
  const G = await H.user('abuy'); await G.call('api_createCharacter', ['Kapten Abuy', 'merchant']);
  const P = await H.user('s6_budi'); await P.call('api_createCharacter', ['Kapten Budi', 'merchant']);
  await H.sql(`select game.cfg_set('S5aOpen', '1'), game.cfg_set('S5MgJedaMs', '0'), game.cfg_set('S5MgPerJam', '100000')`);
  const lewat = () => H.sql(`delete from game.s6_jeda`);
  const mulai = async (k, p) => { const r = await G.call('api_mg_start', [k, 'trial', p, '']); await H.sql(`update game.mg_session set issued_ms = issued_ms - 60000 where id = $1`, [r.session_id]); return r; };
  const main = async (k, p, log) => { const r = await mulai(k, p); const L = log(r.params); return { P: r.params, h: await G.call('api_mg_finish', [r.session_id, L]) }; };

  for (const k of ['tupai', 'batu', 'tali', 'kadet', 'pesta']) {
    await tolak(P.call('api_mg_start', [k, 'trial', 'biasa', '']), 'pemain uji ' + k);
    await tolak(P.call('api_mg_start', [k, 'quest', 'biasa', '1']), 'pemain quest ' + k);
  }
  await tolak(P.call('api_s6', ['sumur', 'uji']), 'pemain sumur');

  const menang = {
    tupai: p => ({ ulang: p.ronde.map(n => p.seq.slice(0, n)) }),
    batu: p => { const t = selesaiBatu(p); ok(t, 'batu bisa diselesaikan ' + JSON.stringify(p)); return { taruh: t }; },
    tali: p => { const j = selesaiTali(p); ok(j, 'tali bisa diselesaikan ' + JSON.stringify(p)); return { jalur: j }; },
    kadet: p => ({ lempar: p.sasaran.map(s => { for (let t = 300; t < p.giliran_ms; t += 100) { const x = kadetX(s.x, s.v, t + p.terbang) - s.a * p.dorong; if (x >= 0 && x <= 1000) return [t, x, s.y]; } return null; }) }),
    pesta: p => { const r = selesaiPesta(p); ok(r.n >= p.perlu + 2, 'pesta: pemain rajin punya kelonggaran (' + r.n + '/' + p.perlu + ')'); return { aksi: r.aksi }; }
  };
  for (const [k, p] of [['tupai', 'deret'], ['tupai', 'deret_sulit'], ['batu', 'biasa'], ['tali', 'mudah'], ['tali', 'biasa'], ['tali', 'sulit'], ['kadet', 'biasa'], ['kadet', 'sel'], ['pesta', 'biasa']])
    for (let i = 0; i < 6; i++) { const r = await main(k, p, menang[k]); ok(r.h.status === 'won', k + '/' + p + ' menang: ' + JSON.stringify(r.h.result)); }

  // semua tingkat bantuan tetap bisa diselesaikan; semua papan tali & delapan putarannya ber-solusi
  for (const as of [0, 15, 30]) for (const k of ['tupai', 'batu', 'tali', 'kadet', 'pesta']) for (let i = 0; i < 5; i++) {
    const q = (await H.sql(`select game.mg_${k}_build($1, 'trial', 'biasa', $2) p`, [G.id, as]))[0].p;
    const v = (await H.sql(`select game.mg_${k}_judge($1::jsonb, $2::jsonb, 60000) v`, [JSON.stringify(q), JSON.stringify(menang[k](q))]))[0].v; ok(v.won, 'bantuan ' + as + ' ' + k);
  }

  // gagal = jeda 8 menit (0263), hanya permainan itu
  const kalah = { tupai: p => ({ ulang: [p.seq.slice(0, p.ronde[0]).map(x => (x + 1) % 6)] }), batu: () => ({ taruh: [[0, 1]] }), tali: () => ({ jalur: [] }), kadet: p => ({ lempar: p.sasaran.map(() => null) }), pesta: () => ({ aksi: [] }) };
  for (const k of Object.keys(kalah)) {
    const pre = k === 'tupai' ? 'deret' : 'biasa', r = await main(k, pre, kalah[k]);
    ok(r.h.status === 'lost' && r.h.efek.jeda > 470 && r.h.efek.jeda <= 480, k + ' gagal kena jeda');
    ok(/8 menit lagi/.test(await tolak(G.call('api_mg_start', [k, 'trial', pre, '']), k + ' saat jeda')), 'pesan jeda ' + k);
    ok((await G.call('api_s6', ['mg_jeda', k, pre])).jeda > 470, 'sisa jeda terbaca');
  }
  ok((await main('tupai', 'deret_sulit', menang.tupai)).h.status === 'won', 'preset lain tidak ikut terkunci');
  await lewat();

  // kecurangan
  let r = await main('batu', 'biasa', p => ({ taruh: p.batu.map((w, i) => [i, 1]) })); ok(r.h.status === 'lost' && r.h.result.tumpah, 'batu tumpah'); await lewat();
  let s = await mulai('batu', 'biasa'); await tolak(G.call('api_mg_finish', [s.session_id, { taruh: [[99, 1]] }]), 'batu asing');
  r = await main('tali', 'mudah', p => { const j = selesaiTali(p); j[0] = [j[0][0], j[0][j[0].length - 1]]; return { jalur: j }; }); ok(r.h.status === 'lost', 'tali melompat'); await lewat();
  r = await main('pesta', 'biasa', p => ({ aksi: p.tamu.map((c, i) => [c.t, 'p', i]) })); ok(r.h.result.tersaji === 0, 'menyajikan tanpa memasak'); await lewat();
  s = await mulai('kadet', 'biasa'); await tolak(G.call('api_mg_finish', [s.session_id, { lempar: [[99999, 5, 5]] }]), 'waktu lemparan');

  // bumbu: kata tambahan tidak bocor
  s = await mulai('tupai', 'bumbu_uji'); ok(s.params.kata.length === 14 && s.params.banyak === 8 && !('rahasia' in s.params) && !/rahasia/.test(JSON.stringify(s)), 'bumbu tidak bocor');
  let h = await G.call('api_mg_finish', [s.session_id, { coret: [13, 12, 9, 8, 6 - 1, 4, 2, 1] }]); ok(h.status === 'won' && !/rahasia/.test(JSON.stringify(h)), 'bumbu benar');
  r = await main('tupai', 'bumbu_uji', () => ({ coret: [1, 2] })); ok(r.h.status === 'lost', 'bumbu salah'); await lewat();

  // sumur
  const nilai = async (k, t) => (await H.sql(`select game.s6_sumur_nilai($1, $2) v`, [k, t]))[0].v.join('');
  ok(await nilai('LAYAR', 'RALAT') === '12120', 'sumur huruf kembar: ' + await nilai('LAYAR', 'RALAT'));
  ok(await nilai('OMBAK', 'KAKAK') === '00022', 'sumur kembar berlebih: ' + await nilai('OMBAK', 'KAKAK'));
  let v = await G.call('api_s6', ['sumur', 'uji']); ok(v.tebakan.length === 0 && !('kata' in v), 'sumur baru tanpa kata');
  const kata = (await H.sql(`select kata from game.s6_sumur where player_id = $1`, [G.id]))[0].kata; ok(/^[A-Z]{5}$/.test(kata), 'kata lima huruf');
  await tolak(G.call('api_s6', ['sumur_tebak', 'uji', 'ABC']), 'bukan lima huruf');
  for (let i = 0; i < 6; i++) { v = await G.call('api_s6', ['sumur_tebak', 'uji', 'QQQQQ']); ok(!JSON.stringify(v).includes(kata), 'kata tidak bocor'); }
  ok(v.gagal && v.jeda > 470, 'enam salah = jeda'); v = await G.call('api_s6', ['sumur_tebak', 'uji', kata]); ok(!v.benar && !v.selesai, 'selama jeda tidak dinilai');
  await lewat(); v = await G.call('api_s6', ['sumur_tebak', 'uji', kata.toLowerCase()]); ok(v.benar && v.kata === kata, 'tebakan benar');
  ok((await H.sql(`select count(*)::int n from unnest(game.s6_sumur_bank()) k where length(k) = 5`))[0].n >= 40, 'bank kata cukup');
  ok((await G.call('api_s6', ['gm_status'])).gm.gerbang.a === '0', 'api_s6 lama tetap jalan');

  console.log('OK 0229-s6-mini-game');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
