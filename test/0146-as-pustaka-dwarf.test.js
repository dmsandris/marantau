// Asgard Hidup (0146 Pustaka, 0147 Dwarf): 33 buku Demi GOD, tiga Mpu, Dotty Kelana, Lapis Rune, Asah Tombak.
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const gagal = async (fn, re, m) => {
  let err = null; try { await fn(); } catch (x) { err = x.message; }
  ok(err && re.test(err), m + ' (pesan: ' + err + ')');
};

(async () => {
  const H = await require('./harness').create();
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  await H.sql(`select game.cfg_set('GmUsernames', 'as_gm'), game.cfg_set('S5aOpen', '1'), game.cfg_set('S5cOpen', '1'), game.cfg_set('S5MonsterChance', '100'), game.cfg_set('FiturPenguji', '')`);
  const G = await H.user('as_gm'); await G.call('api_createCharacter', ['Juru Asgard', 'merchant']);
  const B = await H.user('as_budi'); await B.call('api_createCharacter', ['Kapten Budi', 'merchant']);
  const gold = async u => Number((await one(`select gold from game.players where player_id = $1`, [u.id])).gold);
  const setGold = (u, n) => H.sql(`update game.players set gold = $2 where player_id = $1`, [u.id, n]);
  const kota = c => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [G.id, c]);
  const stat = async k => Number((await one(`select ${k} v from game.character_stats where player_id = $1`, [G.id])).v);
  const cond = async () => Number((await one(`select condition c from game.ships where player_id = $1`, [G.id])).c);
  const maks = async () => Number((await one(`select game.voy_max_cond($1) m`, [G.id])).m);

  // ================= 1. Katalog: 33 buku DG, stat saja, 6 pulau =================
  const dg = await H.sql(`select * from game.book_catalog where tier = 'DG' order by sort`);
  ok(dg.length === 33, '33 buku DG: ' + dg.length);
  ok(dg.reduce((s, b) => s + Number(b.price), 0) === 28700000, 'total harga 28.700.000');
  ok(dg.every(b => b.special_effect === ''), 'tanpa efek khusus');
  ok(new Set(dg.map(b => b.name)).size === 33 && new Set(dg.map(b => b.book_id)).size === 33, 'nama & id unik');
  const per = {}; dg.forEach(b => { per[b.source] = (per[b.source] || 0) + 1; });
  ok(['s5_p1', 's5_p2', 's5_p3', 's5_p4', 's5_p5', 's5_p6'].map(c => per[c]).join() === '6,6,5,6,5,5', 'sebaran per pulau: ' + JSON.stringify(per));
  const total = {}; dg.forEach(b => { const e = JSON.parse(b.stat_effects); Object.keys(e).forEach(k => { total[k] = (total[k] || 0) + e[k]; }); });
  ok(total.Navigation === 140 && total.Sailing === 120 && total.Knowledge === 175 && total.Trading === 105 && total.Negotiation === 110 && total.Combat === 135 && total.Luck === 110,
    'jumlah stat semua buku: ' + JSON.stringify(total));
  const bukuMare = await H.sql(`select 1 from game.book_catalog where tier = 'DG' and source not like 's5\\_p%'`);
  ok(bukuMare.length === 0, 'DG eksklusif Asgard');

  // ================= 2. Pustaka: gerbang, tamat, hanya DG di Asgard =================
  await H.sql(`select game.cfg_set('AsPustakaOpen', '1'), game.cfg_set('AsDwarfOpen', '1')`);
  await G.call('api_s5', ['gm_dunia', 'seberang']);
  await kota('s5_p1'); await setGold(G, 50000000);
  await gagal(() => G.call('api_getLibrary', []), /Tak ada yang melayani/, 'belum tamat: Library tertutup');
  await gagal(() => G.call('api_buyBook', ['bk_as_h1']), /Tak ada yang melayani|Saga Kelima/, 'belum tamat: tak bisa beli');

  await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, '{"tamat":true}'::jsonb)
               on conflict (player_id, quest_id) do update set step = 70, data = '{"tamat":true}'::jsonb`, [G.id]);
  const lib = await G.call('api_getLibrary', []);
  ok(lib.available.length === 6 && lib.available.every(b => b.Tier === 'DG' && /^bk_as_h/.test(b.BookId)), 'Himinbujang menjual 6 buku DG saja: ' + lib.available.map(b => b.BookId));
  ok(!lib.available.some(b => b.Locked), 'buku DG tanpa Rak Dalam');
  const nav0 = await stat('navigation'), g0 = await gold(G);
  const r = await G.call('api_buyBook', ['bk_as_h1']);
  ok(await stat('navigation') === nav0 + 20 && await gold(G) === g0 - 450000 && Number(r.newGold) === g0 - 450000, 'beli: Navigation +20, gold -450.000');
  await gagal(() => G.call('api_buyBook', ['bk_as_h1']), /sudah punya/, 'tidak bisa beli dua kali');
  await gagal(() => G.call('api_buyBook', ['bk_as_j1']), /tidak dijual di kota ini/, 'buku pulau lain tidak dijual di sini');
  await gagal(() => G.call('api_buyBook', ['bk_luck_1']), /Tak ada yang melayani/, 'buku Mare tidak dijual di Asgard');
  const lib2 = await G.call('api_getLibrary', []);
  ok(lib2.owned.some(b => b.BookId === 'bk_as_h1') && lib2.available.length === 5, 'buku yang dibeli pindah ke rak pribadi');

  // gerbang tertutup menutup Pustaka untuk semua, termasuk yang tamat
  await H.sql(`select game.cfg_set('AsPustakaOpen', '0')`);
  await gagal(() => G.call('api_getLibrary', []), /Tak ada yang melayani/, 'gerbang AsPustakaOpen tertutup');
  await gagal(() => G.call('api_buyBook', ['bk_as_h2']), /belum dibuka/, 'beli ditolak saat gerbang tertutup');
  await H.sql(`select game.cfg_set('AsPustakaOpen', '1')`);

  // Mare: buku DG tidak tampil dan tidak bisa dibeli
  const libB = await B.call('api_getLibrary', []);
  ok(!libB.available.some(b => b.Tier === 'DG'), 'Mare tidak menjual DG');
  await gagal(() => B.call('api_buyBook', ['bk_as_h1']), /tidak dijual di kota ini|Pustaka/, 'Mare tak bisa beli DG');

  // tamat memberi klien penanda
  const v = (await G.call('api_s5', ['status'])).s5;
  ok(v.as && v.as.pustaka === true && v.as.dwarf === true && /^s5_p[234]$/.test(v.as.dotty), 'state.s5.as: ' + JSON.stringify(v.as));

  // ================= 3. Reparasi 3x tidak bisa ditekan =================
  await H.sql(`insert into game.player_books(player_id, book_id, date_acquired) values ($1, 'bk_gd_ramuan', 1), ($1, 'bk_pa_insinyur', 1) on conflict do nothing`, [G.id]);
  const mx = await maks();
  await H.sql(`update game.ships set condition = $2 where player_id = $1`, [G.id, mx - 40]);
  const base = Number((await one(`select value from game.config where key = 'ShipRepairBaseCostPerPoint'`))?.value || 15);
  for (const c of ['s5_p1', 's5_p5', 's5_p6']) {
    const q = (await one(`select game.voy_repair_quote($1, $2) q`, [G.id, c])).q;
    ok(Number(q.cost) === 40 * base * 3, c + ': tarif 3x walau punya buku diskon: ' + q.cost + ' (harap ' + 40 * base * 3 + ')');
  }
  const gR = await gold(G);
  await G.call('api_repairShip', ['s5_p1']);
  ok(await cond() === mx && await gold(G) === gR - 40 * base * 3, 'reparasi penuh di Mpu Eitri 3x');
  // buku diskon tetap bekerja di Mare (hanya Asgard yang dikecualikan)
  const mxB = Number((await one(`select game.voy_max_cond($1) m`, [B.id])).m);
  await H.sql(`update game.ships set condition = $2 where player_id = $1`, [B.id, mxB - 40]);
  await H.sql(`update game.ships set condition = $2 where player_id = $1`, [G.id, mx - 40]);
  const qG = Number((await one(`select game.voy_repair_quote($1, 'sunda_empire') q`, [G.id])).q.cost);
  const qB = Number((await one(`select game.voy_repair_quote($1, 'sunda_empire') q`, [B.id])).q.cost);
  ok(mx === mxB && qB > 0 && Math.abs(qG - qB * 0.75 * 0.9) <= 1, 'Mare: diskon buku tetap berlaku: ' + qG + ' vs ' + qB);
  await H.sql(`update game.ships set condition = $2 where player_id = $1`, [G.id, mx]);

  // ================= 4. Lapis Rune & Asah Tombak =================
  await H.sql(`update game.character_stats set combat = combat where player_id = $1`, [G.id]);
  await kota('s5_p2');
  await gagal(() => G.call('api_asgard', ['lapis']), /hanya ada di Mpu/, 'Lapis Rune hanya di tiga Mpu');
  await kota('s5_p1'); await setGold(G, 10000000);
  const rl = await G.call('api_asgard', ['lapis']);
  ok(await gold(G) === 10000000 - 250000 && rl.as.lapis === true && rl.as.asah === false, 'Lapis Rune 250.000');
  await gagal(() => G.call('api_asgard', ['lapis']), /masih berlaku/, 'Lapis tidak bisa dibeli dua kali sehari');
  await kota('s5_p6');
  const ra = await G.call('api_asgard', ['asah']);
  ok(await gold(G) === 10000000 - 500000 && ra.as.lapis === true && ra.as.asah === true, 'Asah Tombak 250.000, boleh bersamaan');

  // dipasang pada monster; uji lewat pencegatan
  await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, '{"tamat":true}'::jsonb)
               on conflict (player_id, quest_id) do update set step = 70`, [G.id]);
  const mon = {}; (await H.sql(`select * from game.s5_monsters`)).forEach(m => { mon[m.id] = m; });
  let uji = 0;
  for (let i = 0; i < 60 && uji < 6; i++) {
    const e = (await one(`select game.voy_roll_encounter($1, 's5_p2') e`, [G.id])).e;
    ok(e && e.monster, 'monster muncul (peluang 100)');
    const dasar = (await one(`select game.s5_monster_enc($1, $2) e`, [G.id, e.monster])).e;
    ok(e.lapis === true && e.asah === true, 'penanda buff di pencegatan');
    ok(Math.abs(Number(e.atkPct) - Number(mon[e.monster].atk) * 0.75) < 0.001, 'serangan monster -25%: ' + e.atkPct + ' vs ' + mon[e.monster].atk);
    ok(Math.abs(Number(e.dmgTaken) - Number(dasar.dmgTaken) * 1.25) < 0.0001, 'damage ke monster +25%: ' + e.dmgTaken + ' vs ' + dasar.dmgTaken);
    uji++;
  }
  // hanya satu buff aktif
  await H.sql(`delete from game.as_buff where player_id = $1 and kode = 'asah'`, [G.id]);
  const e1 = (await one(`select game.voy_roll_encounter($1, 's5_p2') e`, [G.id])).e;
  ok(e1.lapis === true && e1.asah === undefined && Math.abs(Number(e1.atkPct) - Number(mon[e1.monster].atk) * 0.75) < 0.001, 'Lapis saja');
  const d1 = (await one(`select game.s5_monster_enc($1, $2) e`, [G.id, e1.monster])).e;
  ok(Math.abs(Number(e1.dmgTaken) - Number(d1.dmgTaken)) < 0.000001, 'tanpa Asah: damage dasar');
  // kedaluwarsa pada hari game berikutnya
  await H.sql(`update game.as_buff set hari = game.game_day() - 1 where player_id = $1`, [G.id]);
  const e2 = (await one(`select game.voy_roll_encounter($1, 's5_p2') e`, [G.id])).e;
  ok(e2.lapis === undefined && e2.asah === undefined && Math.abs(Number(e2.atkPct) - Number(mon[e2.monster].atk)) < 0.001, 'buff kedaluwarsa di hari berikutnya');
  await H.sql(`delete from game.as_buff where player_id = $1`, [G.id]);
  // buff boleh dibeli lagi di hari berikutnya
  await kota('s5_p5'); await G.call('api_asgard', ['lapis']);

  // kabar HUD: penanda buff + sisa menit sampai akhir hari game
  await H.sql(`delete from game.as_buff where player_id = $1`, [G.id]);
  const h0 = (await G.call('api_s5', ['status'])).s5.as.buff;
  ok(h0.lapis === false && h0.asah === false && h0.menit >= 1 && h0.menit <= 60, 'HUD tanpa buff: ' + JSON.stringify(h0));
  await kota('s5_p1'); await G.call('api_asgard', ['asah']);
  const h1 = (await G.call('api_s5', ['status'])).s5.as.buff;
  ok(h1.asah === true && h1.lapis === false && h1.menit === (await one(`select game.minutes_to_next_day() m`)).m, 'HUD: Asah aktif + sisa menit sama dengan server: ' + JSON.stringify(h1));
  await H.sql(`delete from game.as_buff where player_id = $1`, [G.id]);

  // ================= 5. Dotty Kelana: Tambal Darurat =================
  const dotty = (await one(`select game.as_dotty_kota() k, game.game_day() d`));
  ok(dotty.k === ['s5_p2', 's5_p3', 's5_p4'][Number(dotty.d) % 3], 'Dotty bergilir menurut hari game: ' + dotty.k);
  const lain = ['s5_p2', 's5_p3', 's5_p4'].find(c => c !== dotty.k);
  const mxD = await maks(), tgt = Math.round(mxD * 0.5);

  await kota(lain);
  await H.sql(`update game.ships set condition = $2 where player_id = $1`, [G.id, Math.round(mxD * 0.2)]);
  await gagal(() => G.call('api_asgard', ['tambal']), /tidak berlabuh di sini/, 'Dotty tidak di pulau ini hari ini');
  await kota('s5_p1');
  await gagal(() => G.call('api_asgard', ['tambal']), /tidak berlabuh di sini/, 'Mpu tidak menambal');

  await kota(dotty.k);
  const st = (await G.call('api_asgard', ['layanan'])).as;
  ok(st.dotty === true && st.mpu === false && st.tambal.target === tgt && st.tambal.biaya > 0, 'status Dotty: ' + JSON.stringify(st.tambal));
  const cur = await cond(), kurang = mxD - cur;
  const perkiraan = Math.round(kurang * base * 3 * (tgt - cur) / kurang);
  ok(Math.abs(Number(st.tambal.biaya) - perkiraan) <= 1, 'biaya = 3x untuk bagian yang ditambal: ' + st.tambal.biaya + ' vs ' + perkiraan);
  ok(Number(st.tambal.biaya) < kurang * base * 3, 'lebih murah dari reparasi penuh');
  await gagal(() => G.call('api_asgard', ['lapis']), /hanya ada di Mpu/, 'Dotty tidak menjual Lapis Rune');
  const gT = await gold(G);
  const rt = await G.call('api_asgard', ['tambal']);
  ok(await cond() === tgt && await gold(G) === gT - Number(st.tambal.biaya) && rt.newCondition === tgt, 'kondisi naik sampai 50%');
  await H.sql(`update game.ships set condition = $2 where player_id = $1`, [G.id, Math.round(mxD * 0.1)]);
  await gagal(() => G.call('api_asgard', ['tambal']), /sudah menambal kapalmu hari ini/, '1x per hari game');
  // hari berikutnya boleh lagi
  await H.sql(`update game.as_harian set hari = game.game_day() - 1 where player_id = $1`, [G.id]);
  await G.call('api_asgard', ['tambal']);
  ok(await cond() === tgt, 'tambal lagi di hari berikutnya');
  // sudah >= 50%: tombol mati
  await H.sql(`update game.as_harian set hari = game.game_day() - 1 where player_id = $1`, [G.id]);
  await H.sql(`update game.ships set condition = $2 where player_id = $1`, [G.id, tgt + 5]);
  await gagal(() => G.call('api_asgard', ['tambal']), /di atas batas/, 'kondisi >= 50% tidak ditambal');
  // Dotty tidak memperbaiki penuh, dan reparasi biasa tetap tidak ada di pulau tanpa Dwarfsmith
  await gagal(() => G.call('api_repairShip', [dotty.k]), /Tak ada Dwarfsmith/, 'Dotty bukan Dwarfsmith');

  // ================= 6. Pagar: tamat, Asgard, gerbang =================
  await H.sql(`select game.cfg_set('AsDwarfOpen', '0')`);
  await gagal(() => G.call('api_asgard', ['layanan']), /Aksi tidak dikenal/, 'gerbang AsDwarfOpen tertutup');
  await H.sql(`select game.cfg_set('AsDwarfOpen', '1')`);
  await gagal(() => B.call('api_asgard', ['layanan']), /Aksi tidak dikenal/, 'Mare tidak bisa memanggil api_asgard');
  await gagal(() => G.call('api_asgard', ['hermeezz']), /Aksi tidak dikenal/, 'aksi lain tidak dikenal');
  await H.sql(`update game.player_quests set data = '{}'::jsonb where player_id = $1 and quest_id = 's5'`, [G.id]);
  await gagal(() => G.call('api_asgard', ['layanan']), /Aksi tidak dikenal/, 'belum tamat: layanan tertutup');
  const v2 = (await G.call('api_s5', ['status'])).s5;
  ok(v2.as === undefined, 'belum tamat: state.s5 tanpa penanda as');

  console.log('ASGARD HIDUP (PUSTAKA + DWARF) TESTS PASSED');
})().catch(e => { console.error(e); process.exit(1); });
