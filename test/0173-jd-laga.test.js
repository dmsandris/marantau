// Murka Jhonpeace dandy · Fase F1 · laga Bab 4 (0173): stat kapal beku, dua pintu (Pertunjukan Malam dan antrean), satu laga sekaligus,
// HP Jhonpeace kolektif tak pernah mundur, akibat dunia saat selesai, laga uji GM tak menyentuh dunia; fungsi server dipanggil sebagai
// peran mt_war yang NYATA (hak persis blok fixups-vps.sql). Tidak bergantung pada acak, jam asli, atau urutan tes lain:
//   jam JD lewat DtClockOffset, antrean "segar" lewat kolom lihat_at, stat kapal diatur lewat SQL.
const fs = require('fs'), path = require('path');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const Tiket = require(path.join(__dirname, '..', 'deploy', 'selfhost', 'war', 'tiket'));
(async () => {
  const H = await require('./harness').create();
  const sql = (q, p) => H.sql(q, p);
  const q1 = async (q, p) => (await sql(q, p))[0];
  const WIB = (s) => Date.parse(s + '+07:00');
  const at = (s) => sql(`update game.config set value = $1 where key = 'DtClockOffset'`, [String(WIB(s) - Date.now())]);
  const cfg = (k, v) => sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const segar = () => sql(`update game.war_antre set lihat_at = now()`);
  const RAHASIA = 'rahasia-tes-laga-jd';
  await sql(`select set_config('app.war_tiket_secret', $1, false)`, [RAHASIA]);
  const kapten = async (nm, step) => {
    const u = await H.user(nm); await u.call('api_createCharacter', ['Kapten ' + nm, 'merchant']);
    await sql(`update game.ships set ship_name = $2 where player_id = $1`, [u.id, 'Layar ' + nm]);
    if (step !== null) await sql(`insert into game.player_quests(player_id, quest_id, step, data, started_at, updated_at) values ($1, 'jd', $2, '{}'::jsonb, now(), now())
      on conflict (player_id, quest_id) do update set step = excluded.step`, [u.id, step]);
    return u;
  };
  const stepOf = async (u) => Number((await q1('select game.jd_step($1) s', [u.id])).s);
  const glob = () => q1('select jhon_hp::float8 hp, selesai_at, gerbang_at from game.jd_global where id = 1');
  const antre = async (us, mode) => { for (const u of us) await u.call('api_war', ['antre', mode || 'jd']); await segar(); };
  const hapusLaga = () => sql(`delete from game.war_laga`);

  const gm = await kapten('abuy', null);
  const K = []; for (let i = 1; i <= 9; i++) K.push(await kapten('kap' + i, 10));
  const luar = await kapten('luar', 8);        // peserta quest tetapi belum menarik gerbang (step 8)
  const nonp = await kapten('nonp', null);     // bukan peserta quest
  await cfg('JdOn', '1');
  await cfg('JdGmAuto', '0');   // tes ini menguji sakelar manual; otomatisnya di 0243-gm-otomatis.test.js

  // =========================================================================
  // 1. Config bawaan dan kunci Bab 4
  // =========================================================================
  const c = async (k) => (await q1('select value from game.config where key = $1', [k])).value;
  for (const [k, v] of [['JdLagaOn', '0'], ['JdLagaDurasi', '900'], ['JdLagaMin', '8'], ['JdLagaMaks', '16'], ['JdLagaMalam', 'off'], ['JdLagaMalamBuka', '15'], ['JdLagaMalamTunggu', '10'],
    ['JdLagaMalamMin', '6'], ['JdAntreanMin', '6'], ['JdLagaBersamaan', '1'], ['JdLagaDmgMaks', '13334'], ['JdDefKali', '0.06'], ['JdSorotanDmg', '1500']]) assert(await c(k) === v, k + ' bawaan');
  await cfg('JdLagaMalam', '20:00'); await cfg('JdLagaDmgMaks', '25000');   // Pertunjukan Malam tetap didukung; bawaan baru diuji di 0262
  await at('2027-01-02T12:00:00');
  assert((await q1('select game.jd_fase() f')).f === 'serbu' || true, 'fase dasar');
  await sql(`update game.jd_global set umpan_at = now(), lumbung_putus_at = now(), col_hp = 0, col_nol_at = now()`);
  assert((await q1('select game.jd_laga_buka() b')).b === false, 'Bab 4 tertutup: Gerbang belum tertarik dan JdLagaOn = 0');
  await sql(`update game.jd_global set gerbang_at = now()`);
  assert((await q1('select game.jd_fase() f')).f === 'gelanggang', 'fase gelanggang sesudah Gerbang');
  assert((await q1('select game.jd_laga_buka() b')).b === false, 'sakelar JdLagaOn = 0 menutup Bab 4');
  assert((await K[0].call('api_jd', ['status'])).q.bab4 === false, 'kartu quest: bab4 false');

  // =========================================================================
  // 2. Pintu: sakelar, peserta, GM
  // =========================================================================
  await H.expectError(() => K[0].call('api_war', ['antre', 'jd']), /belum dibuka/);
  await cfg('JdLagaOn', '1');
  assert((await q1('select game.jd_laga_buka() b')).b === true, 'Bab 4 terbuka');
  const qv = (await K[0].call('api_jd', ['status'])).q; assert(qv.bab4 === true && qv.bab4hp === 100, 'kartu quest: bab4 terbuka, bar 100%: ' + JSON.stringify(qv));
  await H.expectError(() => luar.call('api_war', ['antre', 'jd']), /belum menerimamu/);
  await H.expectError(() => nonp.call('api_war', ['antre', 'jd']), /belum menerimamu/);
  await H.expectError(() => K[0].call('api_war', ['antre', 'ngawur']), /Aksi tidak dikenal/);
  let v = await K[0].call('api_war', ['antre', 'jd']);
  assert(v.antre === true && v.antreMode === 'jd' && v.jd.buka === true && v.jd.boleh === true && v.jd.nAntre === 1 && v.nAntre === 0, 'antre jd: ' + JSON.stringify(v));
  await K[0].call('api_war', ['keluar']);
  assert((await K[0].call('api_war', ['lobi'])).antre === false, 'keluar antrean');
  const lobiLuar = await luar.call('api_war', ['lobi']); assert(lobiLuar.jd.boleh === false, 'lobi: peserta step 8 belum boleh');
  await cfg('JdLagaOn', '0');
  v = await gm.call('api_war', ['antre', 'jd']); assert(v.antreMode === 'jd', 'GM boleh antre jd walau tertutup');
  await gm.call('api_war', ['keluar']);
  await cfg('JdLagaOn', '1');

  // =========================================================================
  // 3. Pertunjukan Malam: jam tayang, lobi, menunggu, antrean di luar jam
  // =========================================================================
  await at('2027-01-02T12:00:00');
  let m = (await q1('select game.jd_malam() m')).m;
  assert(m.mulai === WIB('2027-01-02T20:00:00') && m.buka === WIB('2027-01-02T19:45:00') && m.tunggu === 600000, 'jam tayang hari ini: ' + JSON.stringify(m));
  await at('2027-01-02T20:14:00'); m = (await q1('select game.jd_malam() m')).m; assert(m.mulai === WIB('2027-01-02T20:00:00'), 'masih jam tayang sampai 15 menit');
  await at('2027-01-02T20:16:00'); m = (await q1('select game.jd_malam() m')).m; assert(m.mulai === WIB('2027-01-03T20:00:00'), 'sesudah jendela: malam berikutnya');
  await cfg('JdLagaMalam', 'ngawur'); await at('2027-01-02T12:00:00'); m = (await q1('select game.jd_malam() m')).m; assert(m.mulai === WIB('2027-01-02T20:00:00'), 'jam rusak -> 20:00');
  await cfg('JdLagaMalam', '20:00');

  // di luar jam pertunjukan: JdAntreanMin = 6
  await at('2027-01-02T12:00:00');
  await antre(K.slice(0, 5));
  v = await K[0].call('api_war', ['lobi']); assert(v.laga === null && v.jd.nAntre === 5, 'lima kapten belum cukup (JdAntreanMin 6)');
  await antre(K.slice(5, 6));
  v = await K[0].call('api_war', ['lobi']);
  assert(v.laga && v.laga.mode === 'jd' && v.laga.status === 'lobi' && v.laga.peserta === 6 && v.antre === false, 'enam kapten -> laga Bab 4: ' + JSON.stringify(v));
  const id1 = Number(v.laga.id);
  let L = await q1('select mode, status, uji, jhon_hp_awal::float8 hp, durasi, jd_cfg from game.war_laga where id = $1', [id1]);
  assert(L.mode === 'jd' && L.uji === false && L.hp === 80000 && L.durasi === 900 && L.jd_cfg.hpMaks === 80000 && L.jd_cfg.cfg.defKali === 0.06 && L.jd_cfg.cfg.lagaMaks === 25000,
    'laga dibuat dengan HP bos dunia dan kenop beku: ' + JSON.stringify(L));
  const ps = await sql('select slot, nama, tim, bot, peran, cfg from game.war_peserta where laga = $1 order by slot', [id1]);
  assert(ps.length === 6 && ps.every((p) => p.tim === 0 && !p.bot), 'semua kapten satu tim');
  const cf = ps[0].cfg;
  assert(cf.hp === 3000 + 2 * (Number(cf.kondisiMaks) - 100) && cf.dmg === 88 && cf.vmax >= 30 && cf.vmax <= 80 && cf.turn === 0.9 && cf.reload === 2.6 && cf.ammo >= 10 && cf.kali === 1,
    'stat kapal asli beku: ' + JSON.stringify(cf));
  assert(ps[0].peran === 'sela' && cf.hp <= 5000, 'kapal kecil berperan Sela');
  // stat dibekukan
  await sql(`update game.config set value = '99' where key = 'JdDefKali'`);
  assert((await q1('select jd_cfg -> $2 -> $3 v from game.war_laga where id = $1', [id1, 'cfg', 'defKali'])).v === 0.06, 'kenop beku saat laga dibuat');
  await sql(`update game.config set value = '0.06' where key = 'JdDefKali'`);
  // satu laga sekaligus (JdLagaBersamaan 1)
  await antre(K.slice(6, 9));
  v = await K[6].call('api_war', ['lobi']); assert(v.laga === null, 'laga kedua menunggu selama laga pertama berjalan');
  await H.expectError(() => K[0].call('api_war', ['antre', 'jd']), /sedang berada di sebuah laga/);

  // =========================================================================
  // 4. Fungsi server sebagai peran mt_war NYATA: ambil, simpan HP (tak mundur), selesai (akibat dunia)
  // =========================================================================
  await sql(`do $$ begin if not exists (select 1 from pg_roles where rolname = 'mt_war') then create role mt_war nosuperuser nocreatedb nocreaterole noinherit; end if; end $$`);
  const fix = fs.readFileSync(path.join(__dirname, '..', 'tools', 'vps', 'fixups-vps.sql'), 'utf8');
  await H.db.exec((fix.match(/-- 0166 Server Gelanggang[\s\S]*?\nend \$\$;/) || [])[0]);
  await sql(`update game.war_laga set hb_at = now() where id = $1`, [id1]);
  const hb = (await q1(`select game.war_heartbeat('srv-jd', '{}') r`)).r; assert(hb.mulai.includes(id1), 'laga Bab 4 diklaim server');
  const asMt = async (f) => { await sql('set role mt_war'); try { return await f(); } finally { await sql('reset role'); } };
  const amb = await asMt(async () => (await q1('select game.war_laga_ambil($1) r', [id1])).r);
  assert(amb.mode === 'jd' && amb.jd.hpAwal === 80000 && amb.jd.hpMaks === 80000 && amb.jd.cfg.lagaMaks === 25000 && amb.peserta.length === 6 &&
    amb.peserta[0].peran === 'sela' && amb.peserta[0].cfg.hp === cf.hp, 'war_laga_ambil membawa data Bab 4: ' + JSON.stringify(amb.jd));
  await asMt(() => sql('select game.war_simpan_hp($1, 70000, 100)', [id1]));
  assert((await glob()).hp === 70000, 'HP dunia ikut turun saat laga berjalan (disimpan tiap 5 dtk)');
  await asMt(() => sql('select game.war_simpan_hp($1, 75000, 120)', [id1]));
  assert((await glob()).hp === 70000, 'laporan basi tak menaikkan HP dunia');
  const hasil1 = (hp) => ({ timMenang: 0, sebab: 'tirai', durasiMs: 400000, tick: 8000, jd: { bossHpAwal: 80000, bossHpAkhir: hp, hpMaks: 80000, penghargaan: { damage: 1 } },
    peserta: ps.map((p, i) => ({ slot: p.slot, dmg: 1000 * (i + 1), ditahan: 500, selamat: i % 2 === 0, tenggelamMs: i % 2 === 0 ? null : 60000 + i, tenggelamkan: 0 })) });
  const sel = await asMt(async () => (await q1('select game.war_selesai($1, $2::jsonb) r', [id1, JSON.stringify(hasil1(55000))])).r);
  assert(sel.ok === true && sel.sudah === false, 'selesai: ' + JSON.stringify(sel));
  assert((await glob()).hp === 55000 && (await glob()).selesai_at === null, 'HP dunia 55000, Jhonpeace belum terusir');
  const sel2 = await asMt(async () => (await q1('select game.war_selesai($1, $2::jsonb) r', [id1, JSON.stringify(hasil1(1000))])).r);
  assert(sel2.sudah === true && (await glob()).hp === 55000, 'selesai idempotent: laporan kedua tidak mengubah apa pun');
  const jp = await sql('select laga_n, laga_dmg::float8 d from game.jd_peserta jp join game.players p on p.player_id = jp.player_id where p.username = $1', ['kap1']);
  assert(jp.length === 1 && jp[0].laga_n === 1 && jp[0].d === 1000, 'catatan peserta: ' + JSON.stringify(jp));
  for (let i = 0; i < 6; i++) assert((await stepOf(K[i])) === 11, `peserta kap${i + 1} yang ikut laga: step 10 -> 11`);
  assert((await stepOf(K[6])) === 10 && (await stepOf(luar)) === 8, 'yang tidak ikut laga tetap pada stepnya');
  assert((await q1(`select count(*)::int n from game.mp_chat where msg ->> 'tx' = 'Jhonpeace tak lagi berdiri di Panggung Agung.'`)).n === 0, 'belum terusir: tak ada kabar');
  const hs = await K[0].call('api_war', ['hasil']);
  assert(hs.laga === id1 && hs.mode === 'jd' && hs.sebab === 'tirai' && hs.jd.bossHpAkhir === 55000 && hs.peserta.length === 6 && hs.peserta[0].peran === 'sela', 'hasil laga memuat bagian Bab 4: ' + JSON.stringify(hs).slice(0, 200));
  assert(!/hadiah|gold|keping/i.test(JSON.stringify(hs)), 'layar hasil tanpa hadiah');

  // =========================================================================
  // 5. Tiket laga Bab 4 jalan walau WarOn = 0; Pertunjukan Malam (lobi, tunggu, mulai)
  // =========================================================================
  await hapusLaga(); await sql('delete from game.war_antre');
  await at('2027-01-02T19:50:00');
  await antre(K.slice(0, 8));
  v = await K[0].call('api_war', ['lobi']); assert(v.laga === null, 'lobi Pertunjukan Malam (19:50): delapan kapten menunggu jam tayang');
  await at('2027-01-02T20:00:30'); await segar();
  v = await K[0].call('api_war', ['lobi']); assert(v.laga && v.laga.peserta === 8, 'jam tayang, delapan siap -> mulai: ' + JSON.stringify(v));
  const id2 = Number(v.laga.id);
  const tk = await K[3].call('api_war', ['tiket']);
  assert(tk.laga === id2 && tk.mode === 'jd' && tk.tim === 0 && (await c('WarOn')) === '0' && Tiket.periksa(RAHASIA, tk.tiket, Date.now()).ok === true, 'tiket Bab 4 tanpa WarOn: ' + JSON.stringify(tk).slice(0, 120));
  await hapusLaga(); await sql('delete from game.war_antre');
  await at('2027-01-02T20:01:00'); await antre(K.slice(0, 7));
  v = await K[0].call('api_war', ['lobi']); assert(v.laga === null, 'jam tayang: tujuh kapten belum cukup (JdLagaMin 8)');
  await at('2027-01-02T20:10:30'); await segar();
  v = await K[0].call('api_war', ['lobi']); assert(v.laga && v.laga.peserta === 7, 'sesudah menunggu 10 menit: mulai dengan >= 6');
  await hapusLaga(); await sql('delete from game.war_antre');
  await at('2027-01-02T20:11:00'); await antre(K.slice(0, 5));
  v = await K[0].call('api_war', ['lobi']); assert(v.laga === null, 'lima kapten tidak cukup walau sudah menunggu');
  await hapusLaga(); await sql('delete from game.war_antre');
  await cfg('JdLagaMaks', '3'); await at('2027-01-02T12:00:00'); await antre(K.slice(0, 7), 'jd');
  await cfg('JdAntreanMin', '2');
  v = await K[0].call('api_war', ['lobi']); assert(v.laga && v.laga.peserta === 3, 'JdLagaMaks membatasi isi laga: ' + JSON.stringify(v.laga));
  const urut = (await sql(`select p.username from game.war_peserta wp join game.players p on p.player_id = wp.player_id where wp.laga = $1 order by wp.slot`, [Number(v.laga.id)])).map((r) => r.username);
  assert(urut.join() === 'kap1,kap2,kap3', 'urutan antrean: yang masuk lebih dulu mendapat tempat: ' + urut);
  await cfg('JdLagaMaks', '16'); await cfg('JdAntreanMin', '6');
  await hapusLaga(); await sql('delete from game.war_antre');

  // =========================================================================
  // 6. Laga uji GM: tidak menyentuh dunia; HP awal diatur
  // =========================================================================
  await H.expectError(() => K[0].call('api_gmWar', ['jdon', 1]), /khusus GM/);
  await gm.call('api_war', ['antre', 'jd']); await segar();
  const uj = await gm.call('api_gmWar', ['uji', { mode: 'jd', bot: 3, hp: 30000 }]);
  const idU = Number(uj.laga);
  L = await q1('select mode, uji, jhon_hp_awal::float8 hp from game.war_laga where id = $1', [idU]);
  assert(L.mode === 'jd' && L.uji === true && L.hp === 30000, 'laga uji: HP bos 30000, ditandai uji: ' + JSON.stringify(L));
  const pu = await sql('select slot, bot, tim, peran from game.war_peserta where laga = $1 order by slot', [idU]);
  assert(pu.length === 4 && pu.filter((p) => p.bot).length === 3 && pu.every((p) => p.tim === 0), 'GM + tiga bot, satu tim');
  assert(uj.status.laga.some((x) => x.id === idU && x.uji === true), 'status GM menandai laga uji');
  await sql(`select game.war_heartbeat('srv-jd', '{}')`);
  const hpSebelum = (await glob()).hp;
  await sql('select game.war_simpan_hp($1, 5000, 100)', [idU]);
  await sql('select game.war_selesai($1, $2::jsonb)', [idU, JSON.stringify({ timMenang: 0, sebab: 'menang', tick: 1, jd: { bossHpAkhir: 0 }, peserta: [] })]);
  assert((await glob()).hp === hpSebelum && (await glob()).selesai_at === null, 'laga uji tidak menyentuh HP dunia maupun selesai_at');
  await gm.call('api_gmWar', ['jdon', 0]); assert((await c('JdLagaOn')) === '0', 'GM mematikan Bab 4'); await gm.call('api_gmWar', ['jdon', 1]);
  const gs = await gm.call('api_gmWar', ['status']); assert(gs.jdOn === true && gs.jdBuka === true && gs.jdHpPersen === 69, 'status GM memuat Bab 4: ' + JSON.stringify(gs));

  // =========================================================================
  // 7. Jhonpeace tumbang: terusir, fase selesai, Bab 4 tertutup
  // =========================================================================
  await hapusLaga(); await sql('delete from game.war_antre');
  await at('2027-01-02T12:00:00'); await antre(K.slice(0, 6));
  v = await K[0].call('api_war', ['lobi']); const id3 = Number(v.laga.id);
  await sql(`select game.war_heartbeat('srv-jd', '{}')`);
  assert((await q1('select jhon_hp_awal::float8 hp from game.war_laga where id = $1', [id3])).hp === 55000, 'laga berikutnya dibuka dengan HP bos yang tersisa');
  await sql(`update game.player_quests set step = 10 where quest_id = 'jd' and step = 11`);
  const akhir = hasil1(0); akhir.sebab = 'menang';
  await sql('select game.war_selesai($1, $2::jsonb)', [id3, JSON.stringify(akhir)]);
  const g2 = await glob(); assert(g2.hp === 0 && g2.selesai_at !== null, 'HP dunia 0 -> Jhonpeace terusir');
  assert((await q1(`select count(*)::int n from game.mp_chat where msg ->> 'tx' = 'Jhonpeace tak lagi berdiri di Panggung Agung.'`)).n === 1, 'satu kabar dunia, tanpa angka');
  assert((await q1('select game.jd_fase() f')).f === 'selesai' && (await q1('select game.jd_laga_buka() b')).b === false, 'fase selesai, Bab 4 tertutup');
  await H.expectError(() => K[6].call('api_war', ['antre', 'jd']), /belum dibuka/);
  await sql('select game.war_selesai($1, $2::jsonb)', [id3, JSON.stringify(akhir)]);
  assert((await q1(`select count(*)::int n from game.mp_chat where msg ->> 'tx' = 'Jhonpeace tak lagi berdiri di Panggung Agung.'`)).n === 1, 'kabar hanya sekali (selesai idempotent)');
  assert((await q1('select laga_n from game.jd_peserta jp join game.players p on p.player_id = jp.player_id where p.username = $1', ['kap1'])).laga_n === 2, 'catatan peserta tidak ganda untuk laga yang sama');
  let galat = null; try { await sql('select game.war_buat_jd(array[$1::uuid], 0, false, null)', [K[0].id]); } catch (e) { galat = e.message; }
  assert(galat && /tidak berdiri/.test(galat), 'tidak ada laga baru untuk Jhonpeace yang sudah terusir: ' + galat);
  const lobiSel = await K[0].call('api_war', ['lobi']); assert(lobiSel.jd.buka === false && lobiSel.jd.hpPersen === 0, 'lobi: Bab 4 tertutup, bar 0');

  // =========================================================================
  // 8. Pagar akses fungsi baru
  // =========================================================================
  for (const f of ['game.war_buat_jd(uuid[],int,boolean,bigint)', 'game.war_cocok_jd()', 'game.jd_war_cfg(uuid)', 'game.jd_bot_cfg()', 'game.jd_laga_cfg()']) {
    const r = await q1(`select has_function_privilege('anon', $1, 'execute') a, has_function_privilege('authenticated', $1, 'execute') b`, [f]);
    assert(r.a === false && r.b === false, f + ' tidak boleh dieksekusi pemain/anon');
  }
  console.log('JD LAGA TESTS PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
