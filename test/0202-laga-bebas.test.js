// War of Captains tahap 2 (0202): antrean Laga Bebas, ruang Pilih Peran, ongkos, pengembalian, hadiah, rating, larangan.
// Tanpa acak dan tanpa jam nyata: "tidak kembali" dan "waktu habis" ditiru dengan menulis kolom waktu secara eksplisit.
const path = require('path');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const Wb = require(path.join(__dirname, '..', 'deploy', 'selfhost', 'war', 'core', 'wb'));
(async () => {
  const H = await require('./harness').create();
  const sql = (q, p) => H.sql(q, p);
  const q1 = async (q, p) => (await sql(q, p))[0];
  const cfg = (k, v) => sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const api = (u, ...a) => u.call('api_laga', a);
  const gold = async (u) => Number((await q1('select gold from game.players where player_id = $1', [u.id])).gold);
  const keping = async (u) => Number((await q1('select keping from game.players where player_id = $1', [u.id])).keping);
  const rating = async (u) => (await q1('select coalesce((select rating from game.wb_stat where player_id = $1), 1000) r', [u.id])).r;
  await sql(`select set_config('app.war_tiket_secret', 'rahasia-tes', false)`);

  const kapten = async (nm) => { const u = await H.user(nm); await u.call('api_createCharacter', ['Kapten ' + nm, 'merchant']); return u; };
  const gm = await kapten('abuy');
  const P = [];
  for (let i = 0; i < 10; i++) P.push(await kapten('pl' + i));
  const siapkan = async () => {
    for (const u of P) {
      await sql('update game.players set gold = 20000 where player_id = $1', [u.id]);
      await sql(`update game.player_location set city_id = 'jd_colosseum', destination_city_id = null where player_id = $1`, [u.id]);
    }
  };

  // ---- bawaan dan pagar ----
  assert((await q1(`select value from game.config where key = 'LagaBebasOn'`)).value === '0', 'LagaBebasOn bawaan 0');
  for (const t of ['wb_antre', 'wb_ruang', 'wb_anggota', 'wb_stat']) assert((await q1(`select relrowsecurity r from pg_class where oid = ('game.' || $1)::regclass`, [t])).r, t + ' RLS');
  for (const f of ['game.wb_cocok()', 'game.wb_bereskan(bigint,text,jsonb)', 'game.wb_kembalikan(bigint)', 'game.wb_mulai(bigint)'])
    for (const role of ['authenticated', 'anon']) assert(!(await q1(`select has_function_privilege($1, $2, 'execute') x`, [role, f])).x, `${f} tertutup untuk ${role}`);
  assert((await q1(`select has_function_privilege('authenticated', 'public.api_laga(jsonb)', 'execute') x`)).x, 'api_laga terbuka');
  await siapkan();
  let v = await api(P[0], 'status');
  assert(v.on === false && v.boleh === false && v.alasan === 'tutup' && v.ongkos === 15000, 'tertutup: ' + JSON.stringify(v));
  await H.expectError(() => api(P[0], 'antre'), /belum dibuka/);
  await H.expectError(() => api(P[0], 'uji'), /khusus GM/);
  await H.expectError(() => api(P[0], 'on', 1), /khusus GM/);

  // ---- laga uji GM: 1 manusia + 9 bot, tanpa gold / Keping / rating, walau sakelar mati dan cerita belum selesai ----
  const gmSebelum = [await gold(gm), await keping(gm)];
  v = await api(gm, 'uji', 300);
  assert(v.ruang && v.ruang.uji && v.ruang.anggota.length === 10 && v.ruang.anggota.filter((a) => a.bot).length === 9
    && v.ruang.anggota.filter((a) => a.tim === 0).length === 5, 'ruang uji: ' + JSON.stringify(v.ruang));
  // tanpa Peran: 'peran' hanya tombol "Siap!"; layar ruang memuat kekuatan kapal asli tiap kapten
  v = await api(gm, 'peran', '-', '0');
  const aku = v.ruang && v.ruang.anggota.find((a) => a.me);
  const kapal = (await q1('select game.jd_war_cfg($1) j', [gm.id])).j;
  assert(aku && aku.kunci === false && aku.hp === kapal.hp && aku.dmg === kapal.dmg && aku.vmax === kapal.vmax && aku.kapal === kapal.kapal && !v.ruang.stat, 'kapal sendiri di ruang: ' + JSON.stringify(aku));
  assert(v.ruang.anggota.filter((a) => a.bot).every((a) => a.kunci && a.hp === null), 'bot selalu siap');
  v = await api(gm, 'peran', '-', '1');
  assert(!v.ruang && v.laga && v.laga.peserta.length === 10, 'semua siap: laga dibuat ' + JSON.stringify(v));
  const ujiId = v.laga.id;
  const semua = await sql('select bot, peran, cfg, player_id from game.war_peserta where laga = $1 order by slot', [ujiId]);
  const saya = semua.find((p) => p.player_id === gm.id);
  assert(saya.peran === '' && saya.cfg.hp === kapal.hp && saya.cfg.dmg === kapal.dmg && saya.cfg.vmax === kapal.vmax && saya.cfg.jk === 1 && saya.cfg.look && saya.cfg.wb.skOn === 1, 'kapal asli dibekukan: ' + JSON.stringify(saya.cfg));
  assert(semua.filter((p) => p.bot).every((p) => p.peran === '' && p.cfg.hp === kapal.hp && p.cfg.dmg === kapal.dmg), 'bot uji setara kapal kapten');
  const tk = await api(gm, 'tiket');
  assert(tk.laga === ujiId && tk.tiket.startsWith(gm.id) && tk.ws === '/war/ws', 'tiket: ' + JSON.stringify(tk));
  await H.expectError(() => api(gm, 'uji'), /sedang berada/);
  await H.expectError(() => gm.call('api_war', ['antre']), /sedang berada/);

  // data yang dikirim ke Server Gelanggang langsung bisa dijalankan core/wb.js
  await sql(`select game.war_heartbeat('s1', '{}')`);
  const data = (await q1('select game.war_laga_ambil($1) d', [ujiId])).d;
  const arena = Wb.buat(data.seed, data.peserta, data.durasi);
  assert(data.peserta.every((p) => p.cfg.wb) && arena.ships.length === 10 && arena.ships.every((sh) => sh.peran === ''), 'data laga untuk server, tanpa Peran');
  const hasil = (tim, lain) => ({ timMenang: tim, sebab: 'tenggelam', durasiMs: 200000, tick: 4000,
    peserta: Array.from({ length: 10 }, (_, i) => Object.assign({ slot: i + 1, dmg: 100 * (i + 1), ditahan: 50 * (10 - i), tenggelamkan: i === 3 ? 4 : 0, bantu: i === 5 ? 3 : 0, sembuh: 0, selamat: true, tenggelamMs: null, keluar: false }, (lain || {})[i + 1] || {})) });
  const selesai = (id, h) => q1('select game.war_selesai($1, $2::jsonb) r', [id, JSON.stringify(h)]);
  await selesai(ujiId, hasil(0));
  let h = await api(gm, 'hasil', ujiId);
  assert(h.siap && !h.batal && h.uji && h.peserta.length === 10 && h.keping === 0 && h.ratingBaru === null, 'hasil uji: ' + JSON.stringify(h).slice(0, 300));
  assert((await gold(gm)) === gmSebelum[0] && (await keping(gm)) === gmSebelum[1] && (await q1('select count(*)::int n from game.wb_stat')).n === 0, 'uji tidak mengubah apa pun');

  // ---- dibuka: syarat antre ----
  await sql('update game.jd_global set jhon_hp = 0, selesai_at = now()');
  await cfg('ValodoomOn', '1');
  await api(gm, 'on', 1);
  assert((await api(P[0], 'status')).boleh === true, 'kapten berlabuh dengan gold cukup boleh antre');
  await sql(`update game.player_location set city_id = 'bjorneo' where player_id = $1`, [P[0].id]);
  await H.expectError(() => api(P[0], 'antre'), /Merapatlah/);
  await siapkan();
  await sql('update game.players set gold = 14999 where player_id = $1', [P[0].id]);
  await H.expectError(() => api(P[0], 'antre'), /Gold-mu belum cukup/);
  await siapkan();

  // ---- antre: ruang baru terbentuk pada kapten ke-10, ongkos dipotong saat itu ----
  const antre9 = async (mulai) => { for (let i = mulai; i < 9; i++) v = await api(P[i], 'antre'); };
  await antre9(0);
  assert(v.antre && v.nAntre === 9 && !v.ruang && (await gold(P[0])) === 20000, 'sembilan kapten: menunggu, belum dipotong');
  v = await api(P[9], 'antre');
  assert(v.ruang && !v.ruang.uji && !v.antre && v.ruang.anggota.length === 10 && v.ruang.anggota.filter((a) => a.tim === 1).length === 5, 'ruang terbentuk: ' + JSON.stringify(v));
  for (const u of P) assert((await gold(u)) === 5000, 'ongkos 15.000 dipotong');

  // ---- satu kapten menghilang saat memilih: batal, ongkos kembali utuh, yang menunggu kembali antre ----
  await sql(`update game.wb_anggota set lihat_at = now() - interval '16 seconds' where player_id = $1`, [P[9].id]);
  v = await api(P[0], 'status');
  for (const u of P) assert((await gold(u)) === 20000, 'ongkos kembali');
  assert((await q1(`select count(*)::int n from game.wb_antre`)).n === 9 && !v.ruang, 'sembilan kembali ke antrean: ' + JSON.stringify(v));

  // ---- mundur saat memilih: batal, tercatat ----
  v = await api(P[9], 'antre');
  assert(v.ruang, 'ruang lagi');
  await api(P[9], 'keluar');
  assert((await gold(P[9])) === 20000 && (await gold(P[1])) === 20000, 'mundur: semua ongkos kembali');
  assert((await q1('select array_length(keluar_at, 1) n from game.wb_stat where player_id = $1', [P[9].id])).n === 1, 'mundur tercatat');

  // ---- laga penuh: semua terkunci -> laga; pemenang dapat Keping, rating bergerak, sekali saja ----
  const jadi = async () => {
    await siapkan();
    await sql(`update game.wb_antre set lihat_at = now()`);
    for (const u of P) v = await api(u, 'antre').catch((e) => { if (/sedang berada/.test(e.message)) return v; throw e; });
    for (const u of P) v = await api(u, 'peran', '-', '1').catch(() => v);
    const r = await q1(`select id, laga, status from game.wb_ruang order by id desc limit 1`);
    assert(r.status === 'laga' && r.laga, 'laga jadi: ' + JSON.stringify(r));
    const anggota = await sql('select slot, tim, player_id from game.wb_anggota where ruang = $1 order by slot', [r.id]);
    await sql(`select game.war_heartbeat('s1', '{}')`);
    const di = (slot) => P.find((u) => u.id === anggota[slot - 1].player_id);
    return { id: r.laga, ruang: r.id, anggota, di, tim: (t) => anggota.filter((a) => a.tim === t).map((a) => di(a.slot)) };
  };
  let L = await jadi();
  await selesai(L.id, hasil(0));
  for (const u of L.tim(0)) assert((await keping(u)) === 150 && (await gold(u)) === 5000 && (await rating(u)) === 1016, 'pemenang: ' + [await keping(u), await gold(u), await rating(u)]);
  for (const u of L.tim(1)) assert((await keping(u)) === 0 && (await gold(u)) === 5000 && (await rating(u)) === 984, 'kalah');
  await selesai(L.id, hasil(1));
  assert((await keping(L.tim(1)[0])) === 0 && (await keping(L.tim(0)[0])) === 150, 'laporan ganda diabaikan');
  h = await api(L.di(4), 'hasil', L.id);
  const hadiah = Object.fromEntries(h.penghargaan.map((p) => [p.kunci, p]));
  assert(hadiah.tenggelamkan.angka === 4 && hadiah.tenggelamkan.me && hadiah.dmg.angka === 1000 && hadiah.bantu.angka === 3 && hadiah.benteng.angka === 500 && !hadiah.rawat,
    'penghargaan: ' + JSON.stringify(h.penghargaan));
  assert(h.ongkos === 15000 && h.kembali === 0 && h.peserta.filter((p) => p.me).length === 1, 'ringkasan sendiri');
  await H.expectError(() => api(gm, 'hasil', L.id), /tidak ikut/);

  // ---- tim diseimbangkan menurut kekuatan kapal: dua kapal Warlord tidak sekubu ----
  for (const u of [P[2], P[7]]) await sql(`insert into game.mk_warlord(player_id, grup) values ($1, 'cannons')`, [u.id]);
  L = await jadi();
  const timDari = (u) => L.anggota.find((a) => a.player_id === u.id).tim;
  assert(timDari(P[2]) !== timDari(P[7]) && L.anggota.filter((a) => a.tim === 0).length === 5, 'tim seimbang: ' + JSON.stringify([timDari(P[2]), timDari(P[7])]));
  await selesai(L.id, hasil(-1));
  await sql('delete from game.mk_warlord where player_id = any($1)', [[P[2].id, P[7].id]]);

  // ---- batas Keping harian ----
  const w = L.tim(0)[0];
  await sql(`update game.wb_stat set keping_hari = 5, hari = (now() at time zone 'Asia/Jakarta')::date where player_id = $1`, [w.id]);
  L = await jadi();
  const timW = L.anggota.find((a) => a.player_id === w.id).tim, kw = await keping(w);
  await selesai(L.id, hasil(timW));
  assert((await keping(w)) === kw, 'batas 5 kemenangan berhadiah per hari');

  // ---- seri: ongkos kembali, rating tetap ----
  L = await jadi();
  const r0 = await rating(P[0]), k0 = await keping(P[0]);
  await selesai(L.id, hasil(-1));
  assert((await gold(P[0])) === 20000 && (await rating(P[0])) === r0 && (await keping(P[0])) === k0, 'seri: kembali tanpa hadiah');

  // ---- server mati / dibatalkan GM: ongkos kembali, sekali saja ----
  L = await jadi();
  await sql(`select game.war_heartbeat('server-baru', '{}')`);
  assert((await q1('select status from game.war_laga where id = $1', [L.id])).status === 'batal_server', 'batal_server');
  assert((await gold(P[0])) === 20000, 'server mati: ongkos kembali');
  h = await api(P[0], 'hasil', L.id);
  assert(h.batal && h.kembali === 15000, 'hasil batal: ' + JSON.stringify(h));
  await sql(`select game.war_heartbeat('server-baru', '{}')`);
  assert((await gold(P[0])) === 20000, 'tidak dikembalikan dua kali');
  L = await jadi();
  await sql('select game.war_batalkan($1)', [L.id]);
  assert((await gold(P[0])) === 20000, 'dibatalkan GM: ongkos kembali');

  // ---- ruang ditinggal semua orang: heartbeat Server Gelanggang menyapu dan mengembalikan ongkos ----
  await siapkan();
  for (const u of P) await api(u, 'antre');
  assert((await gold(P[3])) === 5000, 'terpotong');
  await sql(`update game.wb_anggota set lihat_at = now() - interval '1 hour' where ruang = (select max(id) from game.wb_ruang)`);
  await sql(`select game.war_heartbeat('server-baru', '{}')`);
  assert((await gold(P[3])) === 20000, 'disapu: ongkos kembali');
  assert((await q1(`select status from game.wb_ruang order by id desc limit 1`)).status === 'batal', 'ruang batal');

  // ---- waktu pilih habis: laga mulai dengan Peran yang ada ----
  await siapkan();
  await sql('delete from game.wb_antre');
  for (const u of P) await api(u, 'antre');
  await sql(`update game.wb_ruang set pilih_sampai = now() - interval '1 second' where status = 'pilih'`);
  v = await api(P[0], 'status');
  assert(v.laga && !v.ruang, 'waktu habis: mulai');
  // keluar sengaja saat laga: tidak dapat Keping walau timnya menang; tiga kali dalam seminggu = dilarang antre 24 jam
  const slotKu = (await q1('select slot, tim from game.wb_anggota a join game.wb_ruang r on r.id = a.ruang where r.laga = $1 and a.player_id = $2', [v.laga.id, P[9].id]));
  await sql(`select game.war_heartbeat('server-baru', '{}')`);
  await sql(`update game.wb_stat set keluar_at = array[now() - interval '1 day', now() - interval '2 days'], keping_hari = 0 where player_id = $1`, [P[9].id]);
  const k9 = await keping(P[9]);
  await selesai(v.laga.id, hasil(slotKu.tim, { [slotKu.slot]: { keluar: true } }));
  assert((await keping(P[9])) === k9, 'yang keluar tidak mendapat Keping');
  await siapkan();
  v = await api(P[9], 'status');
  assert(v.alasan === 'larang' && v.larangSampai > v.sekarang, 'dilarang antre: ' + JSON.stringify(v));
  await H.expectError(() => api(P[9], 'antre'), /Terlalu sering/);

  // ---- layar ----
  const fs = require('fs'), src = path.join(__dirname, '..', 'web', 'src');
  for (const f of ['Valodoom', 'Gelanggang']) {
    const html = fs.readFileSync(path.join(src, f + '.html'), 'utf8');
    new Function(html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>')));
  }
  console.log('OK 0202 laga bebas');
  process.exit(0);
})().catch((e) => { console.error('GAGAL:', e.message || e); process.exit(1); });
