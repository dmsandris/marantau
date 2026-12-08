// 0139 · Quest sekali seumur server "Raja Minyak" (Jhonpeace dandy)
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  const mk = async (name, arch) => { const u = await H.user(name); await u.call('api_createCharacter', ['Kapten ' + name, arch || 'explorer']); return u; };
  const go = (p, c) => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, depart_at = null, arrive_at = null where player_id = $1`, [p, c]);
  const online = (p) => H.sql(`insert into game.mp_presence(player_id, pub, n, ts) values ($1::uuid, substr(md5($1::text), 1, 10), 'x', now())
                               on conflict (player_id) do update set ts = now()`, [p]);
  const badges = (p, n) => H.sql(`update game.players set meta = jsonb_build_object('u', (select jsonb_object_agg('b' || i, 1) from generate_series(1, $2::int) i)) where player_id = $1`, [p, n]);
  const st = async (P) => (await P.call('api_getGameState', [])).rm;
  const sail = async (P, from, to) => { await go(P.id, from); await H.sql(`select game.quest_on_sail($1, $2, $3)`, [P.id, from, to]); await go(P.id, to); };

  // Uji: Marie Regal, Zentul, Sowtour dianggap terbuka (prasyarat quest lama tidak diuji di sini)
  await H.sql(`create or replace function game.city_open_rm(p_pid uuid, p_city text) returns boolean language sql stable as $$
    select p_city in ('marie_regal', 'zentul', 'sowtour', 'toogood', 'sunda_empire', 'freeyork') or p_city = any(array['joungjava','bjorneo','skitraw','ikn']) $$`);

  const gm = await mk('abuy');
  await H.sql(`select game.cfg_set('GmUsernames', 'abuy')`);
  const A = await mk('alfa'), B = await mk('bravo');
  const ikut = [];
  for (let i = 0; i < 8; i++) { const u = await mk('ikut' + i); await badges(u.id, 20); await online(u.id); ikut.push(u); }
  for (const P of [A, B]) { await online(P.id); await badges(P.id, 25); }

  // ---- gerbang: tertutup / oli belum dihentikan / jejak salah ----
  await sail(A, 'zentul', 'marie_regal');
  assert((await st(A)) === undefined, 'RmOpen 0: tanpa key rm');
  await H.sql(`select game.cfg_set('RmOpen', '1')`);
  assert((await st(A)) === undefined, 'oli belum dihentikan: tanpa key rm');
  await gm.call('api_gmLangka', ['set', ['oli_hitam']]);
  let s = await st(A);
  assert(s && s.peran === 'calon' && s.d.n === 1 && s.d.c === 'marie_regal', 'calon terlihat setelah Zentul -> Marie Regal');
  assert(!s.armada && !s.hasil, 'calon tidak melihat armada');
  await sail(B, 'sunda_empire', 'marie_regal');
  assert((await st(B)) === undefined, 'jejak bukan dari Zentul: tidak ada apa pun');
  assert((await st(ikut[0])) === undefined, 'pemain lain tidak melihat apa pun');

  // ---- balapan pemicu: hanya satu ----
  await sail(B, 'zentul', 'marie_regal');
  let r = await A.call('api_rm', ['maju', 1]);
  assert(r.maju && r.rm.peran === 'utama' && r.rm.step === 1, 'A menjadi Kapten Utama');
  await H.expectError(() => B.call('api_rm', ['maju', 1]), /K-11 sedang menyeduh kopi/);
  assert((await st(B)) === undefined, 'B tidak melihat apa pun setelah A memegang quest');
  assert((await one(`select status from game.rm_global`)).status === 'dipegang', 'global dipegang');
  assert(typeof (await st(A)).tenggatMs === 'number', 'tenggat terlihat');

  // ---- langkah 2..6 ----
  await H.expectError(() => A.call('api_rm', ['maju', 3]), /bergeser/);
  await H.expectError(() => A.call('api_rm', ['maju', 2]), /Tidak ada yang perlu dibicarakan/);
  await go(A.id, 'sunda_empire'); await A.call('api_rm', ['maju', 2]);
  await go(A.id, 'freeyork'); await A.call('api_rm', ['maju', 3]);
  await H.expectError(() => A.call('api_rm', ['maju', 4]), /Dua puluh botol/);
  await H.sql(`select game.adjust_inventory($1, 'jackdaniels', 20)`, [A.id]);
  await A.call('api_rm', ['maju', 4]);
  assert((await one(`select game.item_qty($1, 'jackdaniels') q`, [A.id])).q === 0, '20 JackDaniels dipotong');
  await go(A.id, 'toogood'); await A.call('api_rm', ['maju', 5]);
  await go(A.id, 'marie_regal'); r = await A.call('api_rm', ['maju', 6]);
  assert(r.rm.armada && r.rm.armada.status === 'lobi' && r.rm.armada.akuUtama, 'langkah 6 membuka armada');
  const chat = await one(`select msg from game.mp_chat where channel = 'g' order by id desc limit 1`);
  assert(/Otoland/.test(chat.msg.tx) && !/Jhonpeace|gold|Oli|keping/i.test(chat.msg.tx), 'chat Genderang tanpa nama musuh/hadiah');
  const armada = r.rm.armada.id;

  // ---- kabut & syarat pengikut ----
  const kabutOpen = async (P) => (await one(`select game.city_open($1, 'rm_kabut') o`, [P.id])).o;
  assert(await kabutOpen(A), 'kabut terbuka untuk Kapten Utama');
  assert(await kabutOpen(ikut[0]), 'kabut terbuka untuk pengikut layak');
  const kecil = await mk('kecil'); await badges(kecil.id, 5);
  assert(!(await kabutOpen(kecil)), 'kabut tertutup untuk kapten < 20 TJ');
  assert((await one(`select game.spot_city('rm_kabut') s`)).s, 'kabut adalah titik laut');

  await H.expectError(() => ikut[0].call('api_rm', ['gabung', armada]), /Kabut Genderang/);
  for (const P of [A, ...ikut.slice(0, 5)]) await go(P.id, 'rm_kabut');
  for (const P of ikut.slice(0, 5)) await P.call('api_rm', ['gabung', armada]);
  s = await st(ikut[0]);
  assert(s.armada.aku && s.armada.anggota.length === 6 && s.armada.utama === 'Kapten alfa', 'lobi terisi 6 (utama + 5)');
  assert(!JSON.stringify(s).match(/Jhonpeace|oli|keping/i), 'pengikut tidak melihat cerita/hadiah');
  await H.expectError(() => ikut[0].call('api_rm', ['serbu', armada]), /pemimpin/);
  await H.expectError(() => A.call('api_rm', ['serbu', armada]), /Tekan Siap|minimal 6|Belum semua/);
  await A.call('api_rm', ['siap', armada, 'true']);
  await H.expectError(() => A.call('api_rm', ['serbu', armada]), /minimal 6|Belum semua/);   // 6 anggota tapi belum siap
  for (const P of ikut.slice(0, 5)) await P.call('api_rm', ['siap', armada, 'true']);
  // pengikut ke-6 bergabung lalu berlayar pergi = keluar otomatis
  await go(ikut[5].id, 'rm_kabut'); await ikut[5].call('api_rm', ['gabung', armada]);
  await H.sql(`select game.th_sail_guard($1)`, [ikut[5].id]);
  assert(!(await one(`select exists(select 1 from game.rm_anggota where armada = $1 and player_id = $2) e`, [armada, ikut[5].id])).e, 'berlayar = keluar lobi');
  await H.expectError(() => A.call('api_rm', ['genderang', armada]), /masih terbang/);

  // ---- SERBU ----
  r = await A.call('api_rm', ['serbu', armada]);
  assert((await one(`select string_agg(value, ',' order by key) v from game.config where key in ('RmDmgAdmiral','RmDmgPasukan','RmDmgUtama')`)).v === '64,40,70', '0140: serangan diperkuat');
  const ar = r.arena;
  assert(ar && ar.n === 6 && ar.potret.length === 6 && ar.musuh.u === 90000 && ar.musuh.a1 === 15000 && ar.musuh.p10 === 800, 'arena: 6 kapten, HP musuh sesuai keputusan');
  assert(ar.cfg.dmgMusuh.u === Math.round(70 * 2 * 0.85 * 10) / 10, 'kapal utama damage x2 (skala 6 kapten)');
  assert((await one(`select status from game.rm_global`)).status === 'tempur', 'global tempur');
  await H.expectError(() => H.sql(`select game.th_sail_guard($1)`, [ikut[0].id]), /bertempur di Jalur Utara/);
  // realtime hanya anggota
  await H.sql(`select set_config('request.jwt.claim.sub', $1, false)`, [ikut[0].id]);
  assert((await one(`select public.mt_rt_can_read('rm:' || $1) ok`, [armada])).ok, 'anggota boleh membaca kanal rm');
  await H.sql(`select set_config('request.jwt.claim.sub', $1, false)`, [ikut[7].id]);
  assert(!(await one(`select public.mt_rt_can_read('rm:' || $1) ok`, [armada])).ok, 'bukan anggota ditolak');

  // majukan jam ke awal tempur
  const shiftArm = (ms) => H.sql(`update game.rm_armada set t_sinema = t_sinema - $2, t_tempur = t_tempur - $2, t_akhir = t_akhir - $2 where id = $1`, [armada, ms]);
  await shiftArm(20000);
  // pagar DPS: laporan 1 juta damage dipangkas
  r = await A.call('api_rm', ['hit', armada, { h: { u: 1000000 }, hp: 1800, pos: { x: 1, y: 2, h: 0 } }]);
  const dmgKu = ar.cfg.dmgKu;
  assert(r.snap.musuh.u > 90000 - dmgKu * 2.2 * 0.5 - 1 - 30 * 25, 'damage dipagari (cap + Tembok Admiral x0,5): ' + r.snap.musuh.u);
  // hp tidak bisa naik
  r = await A.call('api_rm', ['hit', armada, { h: {}, hp: 1500 }]);
  r = await A.call('api_rm', ['hit', armada, { h: {}, hp: 3000 }]);
  assert(r.snap.kapten.find(k => k.pub === ar.aku).hp === 1500, 'HP kapten tidak bisa naik');

  // 0144 'pos': simpan posisi tanpa menyentuh damage/kena_ms/HP; bukan anggota ditolak
  const sblm = await one(`select kena_ms::text k, dmg::text d, hp::text h from game.rm_anggota where armada = $1 and player_id = $2`, [armada, A.id]);
  r = await A.call('api_rm', ['pos', armada, { x: 777, y: 888, h: 1.5, v: 40, s: 1, hp: 9999 }]);
  assert(r.snap && r.snap.kapten.find(k => k.pub === ar.aku).pos.x === 777, 'pos: posisi tersimpan & snap dikembalikan');
  const ssdh = await one(`select kena_ms::text k, dmg::text d, hp::text h from game.rm_anggota where armada = $1 and player_id = $2`, [armada, A.id]);
  assert(ssdh.k === sblm.k && ssdh.d === sblm.d && ssdh.h === sblm.h, 'pos: damage, kena_ms, HP tidak berubah');
  let tolak = false; try { await B.call('api_rm', ['pos', armada, { x: 1, y: 1 }]); } catch (e) { tolak = true; }
  assert(tolak, 'pos: bukan anggota ditolak');

  // ---- MENANG ----
  await H.sql(`update game.rm_armada set musuh = (select jsonb_object_agg(key, case when key = 'p3' then 5 else 0 end) from jsonb_each(musuh)) where id = $1`, [armada]);
  await H.sql(`update game.rm_anggota set kena_ms = null where armada = $1`, [armada]);
  r = await ikut[1].call('api_rm', ['hit', armada, { h: { p3: 50 }, hp: 1700 }]);
  assert(r.snap.status === 'menang' && r.snap.sisa === 0, 'menang setelah semua musuh tenggelam');
  for (const P of [A, ...ikut.slice(0, 5)]) {
    const loc = await one(`select city_id, destination_city_id from game.player_location where player_id = $1`, [P.id]);
    assert(loc.city_id === 'toogood' && loc.destination_city_id === null, 'semua peserta pindah ke TooGood');
  }
  const g = await one(`select * from game.rm_global`);
  assert(g.status === 'selesai' && g.pemenang === A.id, 'global selesai, pemenang = Kapten Utama');
  s = await st(A);
  assert(s.hasil && s.hasil.hasil === 'menang' && s.hasil.peran === 'utama' && !s.hasil.terima && s.hasil.hadiah.oli === 20, 'kartu hadiah utama');
  assert(s.raja && s.raja.lotMax === 10 && s.raja.lotUsed === 0, 'Raja Minyak: lot 10');
  assert((await one(`select done_at is not null d, (data->>'raja')::boolean raja from game.player_quests where player_id = $1 and quest_id = 'rm'`, [A.id])).raja, 'raja di server (tanda jasa)');

  // terima hadiah
  const gold0 = (await one(`select gold, keping from game.players where player_id = $1`, [ikut[1].id]));
  await go(ikut[1].id, 'sowtour');
  await H.expectError(() => ikut[1].call('api_rm', ['terima']), /dermaga TooGood/);
  await go(ikut[1].id, 'toogood');
  r = await ikut[1].call('api_rm', ['terima']);
  const gold1 = (await one(`select gold, keping from game.players where player_id = $1`, [ikut[1].id]));
  assert(Number(gold1.gold) - Number(gold0.gold) === 250000 && Number(gold1.keping) - Number(gold0.keping) === 250, 'pengikut: 250.000 gold + 250 keping');
  assert((await one(`select game.item_qty($1, 'oli_hitam') q`, [ikut[1].id])).q === 10, 'pengikut: 10 Oli');
  await H.expectError(() => ikut[1].call('api_rm', ['terima']), /Tidak ada peti/);
  // utama dengan palka penuh: titipan
  await H.sql(`update game.ships set cargo = 5 where player_id = $1`, [A.id]);
  r = await A.call('api_rm', ['terima']);
  assert(r.hadiah.oliMasuk + r.hadiah.titip === 20, 'oli utama dibagi masuk/titip: ' + JSON.stringify(r.hadiah));
  // lot Raja Minyak (tetap jalan walau Oli dihentikan)
  await H.sql(`update game.ships set cargo = 400 where player_id = $1`, [A.id]);
  await H.sql(`update game.players set gold = 10000000 where player_id = $1`, [A.id]);
  await H.expectError(() => A.call('api_rm', ['lot', 3]), /hanya ada di Zentul/);
  await go(A.id, 'zentul');
  r = await A.call('api_rm', ['lot', 7]);
  assert(r.lots === 7 && r.rm.raja.lotUsed === 7, 'lot 7');
  await H.expectError(() => A.call('api_rm', ['lot', 4]), /tinggal 3 lot/);
  await H.expectError(() => ikut[2].call('api_rm', ['lot', 1]), /tidak dikenal/);
  // setelah selesai, quest tidak bisa dipicu lagi
  await sail(B, 'zentul', 'marie_regal');
  assert((await st(B)) === undefined, 'setelah ada pemenang: tidak terpicu lagi');

  // ---- KALAH & TENGGAT (reset global untuk uji) ----
  await H.sql(`select game.admin_rm('reset')`);
  r = await B.call('api_rm', ['maju', 1]);
  assert(r.rm.peran === 'utama', 'B Kapten Utama baru setelah reset');
  // tenggat 48 jam
  await H.sql(`update game.rm_global set mulai_at = now() - interval '49 hours'`);
  s = await st(B);
  assert(!s || !s.peran, 'tenggat lewat: B dilepas');
  g.status = (await one(`select status, tercoret from game.rm_global`));
  assert(g.status.status === 'terbuka' && g.status.tercoret.includes(B.id), 'terbuka lagi, B tercoret');
  await sail(B, 'zentul', 'marie_regal');
  assert((await st(B)) === undefined, 'B yang tercoret tidak bisa memicu lagi');

  // C memicu, langsung ke lobi (lewat SQL), tempur, kalah karena waktu habis
  const C = await mk('charlie'); await online(C.id); await badges(C.id, 30);
  await sail(C, 'zentul', 'marie_regal');
  await C.call('api_rm', ['maju', 1]);
  await H.sql(`update game.player_quests set step = 5 where player_id = $1 and quest_id = 'rm'`, [C.id]);
  r = await C.call('api_rm', ['maju', 6]);
  const arm2 = r.rm.armada.id;
  const tim = [C, ...ikut.slice(0, 6)];
  for (const P of tim) await go(P.id, 'rm_kabut');
  for (const P of tim.slice(1)) { await P.call('api_rm', ['gabung', arm2]); await P.call('api_rm', ['siap', arm2, 'true']); }
  await C.call('api_rm', ['siap', arm2, 'true']);
  // B (mantan utama tercoret) boleh ikut sebagai pengikut (K10) — kursi ke-8
  await go(B.id, 'rm_kabut'); await B.call('api_rm', ['gabung', arm2]); await B.call('api_rm', ['siap', arm2, 'true']);
  r = await C.call('api_rm', ['serbu', arm2]);
  assert(r.arena.n === 8, 'armada 8 kapten');
  await H.sql(`update game.rm_armada set t_akhir = $2 where id = $1`, [arm2, Date.now() - 10000]);
  s = await st(ikut[3]);
  assert(s.hasil && s.hasil.hasil === 'kalah', 'kalah karena waktu habis');
  for (const P of [...tim, B]) {
    const x = await one(`select l.city_id, sh.condition, game.voy_max_cond($1) mx from game.player_location l join game.ships sh on sh.player_id = l.player_id where l.player_id = $1`, [P.id]);
    assert(x.city_id === 'sowtour' && Number(x.condition) === Math.max(1, Math.round(Number(x.mx) * 0.05)), 'kalah: Sowtour, kondisi 5%: ' + JSON.stringify(x));
  }
  const g2 = await one(`select status, tercoret from game.rm_global`);
  assert(g2.status === 'terbuka' && g2.tercoret.includes(C.id), 'kalah: terbuka lagi, C tercoret');
  assert((await one(`select done_at is not null d from game.player_quests where player_id = $1 and quest_id = 'rm'`, [C.id])).d, 'side quest C ditutup');

  // ---- GLADI GM: tidak menyentuh global ----
  await gm.call('api_rm', ['gm_gladi', '1']);
  await gm.call('api_rm', ['gm_langkah', 7]);
  s = await st(gm);
  assert(s.armada && s.armada.gladi && s.armada.min === 1, 'gladi: armada uji dengan minimal 1');
  await go(gm.id, 'rm_kabut'); await online(gm.id);
  await gm.call('api_rm', ['siap', s.armada.id, 'true']);
  r = await gm.call('api_rm', ['serbu', s.armada.id]);
  assert(r.arena.gladi && r.arena.cfg.bayangan === 5, 'gladi: 5 kapten bayangan');
  assert((await one(`select status from game.rm_global`)).status === 'terbuka', 'gladi tidak mengubah global');
  await H.sql(`update game.rm_armada set musuh = (select jsonb_object_agg(key, 0) from jsonb_each(musuh)) where id = $1`, [s.armada.id]);
  r = await gm.call('api_rm', ['hit', s.armada.id, { h: {}, hp: 1800 }]);
  assert(r.snap.status === 'menang', 'gladi menang');
  s = await st(gm);
  assert(s.hasil && s.hasil.gladi && s.hasil.hadiah === null, 'gladi tanpa hadiah');
  await H.expectError(() => gm.call('api_rm', ['terima']), /Tidak ada peti|dermaga TooGood/);
  await H.expectError(() => ikut[0].call('api_rm', ['gm_status']), /tidak dikenal/);

  console.log('0139 raja minyak: semua lulus');
})().catch(e => { console.error(e); process.exit(1); });
