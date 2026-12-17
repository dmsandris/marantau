// Panggung Terakhir · G5a (0180): akun penguji (config FiturPenguji) boleh masuk antrean Bab 4 dan ikut laga uji GM selama Bab 4 belum dibuka untuk umum.
// Yang dijaga: daftar penguji kosong = persis seperti sebelumnya (semua ditolak); hanya nama terdaftar yang boleh (huruf besar/kecil dan spasi diabaikan);
// pemain biasa tetap ditolak walau sudah step 8; antrean mode lain tidak ikut terbuka; GM memulai laga uji dan penguji ikut, mendapat tiket;
// laga uji tidak menyentuh HP Jhonpeace dunia; begitu Bab 4 dibuka untuk umum aturan normal (step 10) berlaku lagi untuk penguji;
// fungsi bantu tertutup bagi pemain. Tanpa acak dan tanpa jam asli (fase Bab 4 lewat DtClockOffset dan tabel jd_global), tanpa urutan antar tes.
const path = require('path');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const sql = (q, p) => H.sql(q, p);
  const q1 = async (q, p) => (await sql(q, p))[0];
  const WIB = (s) => Date.parse(s + '+07:00');
  const cfg = (k, v) => sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const segar = () => sql(`update game.war_antre set lihat_at = now()`);
  await sql(`select set_config('app.war_tiket_secret', $1, false)`, ['rahasia-tes-penguji']);
  const kapten = async (nm, step) => {
    const u = await H.user(nm); await u.call('api_createCharacter', ['Kapten ' + nm, 'merchant']);
    if (step !== null) await sql(`insert into game.player_quests(player_id, quest_id, step, data, started_at, updated_at) values ($1, 'jd', $2, '{}'::jsonb, now(), now())
      on conflict (player_id, quest_id) do update set step = excluded.step`, [u.id, step]);
    return u;
  };
  const glob = () => q1('select jhon_hp::float8 hp, selesai_at, gerbang_at from game.jd_global where id = 1');
  const lobi = async (u) => (await u.call('api_war', ['lobi']));

  await sql(`select game.cfg_set('GmUsernames', 'abuy')`);
  const gm = await kapten('abuy', null);
  const u1 = await kapten('uji1', null), u2 = await kapten('uji2', null), u3 = await kapten('uji3', 8);   // penguji (u3: peserta quest tetapi belum step 10)
  const luar = await kapten('luar', 8), tamu = await kapten('tamu', null);                                   // bukan penguji
  await cfg('JdOn', '1'); await cfg('JdLagaOn', '0');

  // ---- 1. daftar penguji kosong: semua ditolak, tak ada yang berubah ----
  await cfg('FiturPenguji', '');
  for (const u of [u1, u2, u3, luar, tamu]) {
    await H.expectError(() => u.call('api_war', ['antre', 'jd']), /belum dibuka/);
    assert((await lobi(u)).jd.uji === false, 'daftar kosong: jd.uji false');
  }
  assert((await lobi(gm)).jd.uji === false, 'GM bukan penguji: jd.uji false (GM punya jalur sendiri)');

  // ---- 2. penguji terdaftar (huruf besar/kecil dan spasi diabaikan) ----
  await cfg('FiturPenguji', ' Uji1 , UJI2,uji3 ');
  for (const u of [u1, u2, u3]) assert((await lobi(u)).jd.uji === true, 'penguji: jd.uji true');
  for (const u of [luar, tamu, gm]) assert((await lobi(u)).jd.uji === false, 'bukan penguji: jd.uji false');
  await H.expectError(() => tamu.call('api_war', ['antre', 'jd']), /belum dibuka/);
  await H.expectError(() => luar.call('api_war', ['antre', 'jd']), /belum dibuka/);       // sudah step 8 pun tetap ditolak
  await H.expectError(() => u1.call('api_war', ['antre', 'bebas']), /Gelanggang belum dibuka/);   // antrean mode lain tidak ikut terbuka
  for (const u of [u1, u2]) { const v = await u.call('api_war', ['antre', 'jd']); assert(v.antre === true && v.antreMode === 'jd', 'penguji masuk antrean Bab 4'); }
  await segar();
  assert((await lobi(u1)).jd.nAntre === 2, 'antrean memuat dua penguji');
  assert((await u1.call('api_war', ['keluar'])).antre === false, 'penguji boleh keluar antrean');
  await u1.call('api_war', ['antre', 'jd']); await segar();

  // ---- 3. GM memulai laga uji; penguji ikut; dunia tak tersentuh ----
  const hp0 = (await glob()).hp;
  const uj = await gm.call('api_gmWar', ['uji', { mode: 'jd', bot: 2, hp: 30000 }]);
  const id = Number(uj.laga);
  const L = await q1('select mode, uji, jhon_hp_awal::float8 hp from game.war_laga where id = $1', [id]);
  assert(L.mode === 'jd' && L.uji === true && L.hp === 30000, 'laga uji: ditandai uji, HP bos 30000: ' + JSON.stringify(L));
  const ps = await sql('select player_id, bot, tim from game.war_peserta where laga = $1 order by slot', [id]);
  const manusia = ps.filter((p) => !p.bot).map((p) => p.player_id).sort();
  assert(ps.length === 4 && ps.filter((p) => p.bot).length === 2 && JSON.stringify(manusia) === JSON.stringify([u1.id, u2.id].sort()), 'peserta: dua penguji dan dua bot');
  assert(ps.every((p) => p.tim === 0), 'semua satu tim melawan Jhonpeace');
  for (const u of [u1, u2]) {
    const tk = await u.call('api_war', ['tiket']);
    assert(Number(tk.laga) === id && tk.mode === 'jd' && typeof tk.tiket === 'string' && tk.tiket.length > 20, 'penguji mendapat tiket laga uji');
    assert((await lobi(u)).laga.id === id, 'lobi penguji memuat laga uji');
  }
  await H.expectError(() => tamu.call('api_war', ['tiket']), /Gelanggang belum dibuka/);      // bukan peserta: tak ada tiket
  assert((await sql('select 1 from game.war_antre where player_id = any($1)', [[u1.id, u2.id]])).length === 0, 'antrean penguji terpakai habis');
  await sql(`select game.war_heartbeat('srv-uji', '{}')`);
  await sql('select game.war_simpan_hp($1, 5000, 100)', [id]);
  await sql('select game.war_selesai($1, $2::jsonb)', [id, JSON.stringify({ timMenang: 0, sebab: 'menang', tick: 1, jd: { bossHpAkhir: 0 }, peserta: [] })]);
  const g1 = await glob();
  assert(g1.hp === hp0 && g1.selesai_at === null, 'laga uji penguji tidak menyentuh HP dunia maupun selesai_at');

  // ---- 4. Bab 4 dibuka untuk umum: aturan normal berlaku lagi, penguji pun butuh step 10 ----
  await sql(`update game.config set value = $1 where key = 'DtClockOffset'`, [String(WIB('2027-01-02T12:00:00') - Date.now())]);
  await sql(`update game.jd_global set umpan_at = now(), lumbung_putus_at = now(), col_hp = 0, col_nol_at = now(), gerbang_at = now()`);
  await cfg('JdLagaOn', '1');
  assert((await q1('select game.jd_laga_buka() b')).b === true, 'Bab 4 terbuka untuk umum');
  assert((await lobi(u3)).jd.uji === false, 'Bab 4 terbuka: jd.uji false (bukan lagi jalur uji)');
  await H.expectError(() => u3.call('api_war', ['antre', 'jd']), /belum menerimamu/);      // penguji step 8 tidak mendapat jalan pintas
  await H.expectError(() => tamu.call('api_war', ['antre', 'jd']), /belum menerimamu/);
  await sql(`insert into game.player_quests(player_id, quest_id, step, data, started_at, updated_at) values ($1, 'jd', 10, '{}'::jsonb, now(), now())
    on conflict (player_id, quest_id) do update set step = 10`, [u3.id]);
  assert((await u3.call('api_war', ['antre', 'jd'])).antreMode === 'jd', 'step 10: boleh antre lewat aturan normal');

  // ---- 5. fungsi bantu tertutup bagi pemain ----
  for (const role of ['authenticated', 'anon']) {
    assert((await q1(`select has_function_privilege($1, 'game.jd_penguji_uji(uuid)', 'execute') x`, [role])).x === false, 'jd_penguji_uji tertutup bagi ' + role);
  }

  // ---- 6. lobi klien: penguji melihat panel dan tombol antrean uji; pemain biasa tetap melihat pesan "belum dibuka" ----
  const src = require('fs').readFileSync(path.join(__dirname, '..', 'web', 'src', 'Gelanggang.html'), 'utf8');
  assert(/tampilJd = !!\(j && \(j\.buka \|\| sedangGM === true \|\| j\.uji\)\)/.test(src), 'klien: panel Panggung tampil untuk penguji (j.uji)');
  assert(/if \(!j\.buka && j\.uji\) \{[\s\S]*?id="gelAntreJd"[\s\S]*?Naik ke antrean uji[\s\S]*?\} else if \(!j\.buka\) h \+= '<p>Panggung belum dibuka untuk umum/.test(src), 'klien: tombol antrean uji hanya saat Bab 4 belum buka dan j.uji; selain itu pesan lama');
  assert(/Laga uji: menunggu GM memulai[\s\S]*?id="gelKeluar"/.test(src), 'klien: penguji yang sudah antre melihat tombol keluar');

  console.log('0183 jd-penguji: semua pemeriksaan lulus');
  process.exit(0);
})().catch((e) => { console.error('GAGAL:', e && e.stack || e); process.exit(1); });
