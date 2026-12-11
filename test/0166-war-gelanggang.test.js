// Server Gelanggang · Fase B' · tabel laga generik, tiket HMAC, game.war_*, api_war, api_gmWar.
// Tanpa acak dan tanpa jam: waktu tidak diuji lewat jam nyata, tetapi dengan menulis kolom waktu (hb_at, lihat_at) secara eksplisit.
const path = require('path');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const Tiket = require(path.join(__dirname, '..', 'deploy', 'selfhost', 'war', 'tiket'));
(async () => {
  const H = await require('./harness').create();
  const sql = (q, p) => H.sql(q, p);
  const cfg = (k, v) => sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const mk = async (n, nama) => { const u = await H.user(n); await u.call('api_createCharacter', [nama, 'navigator']); return u; };
  const a = await mk('kapa', 'Kapten A'), b = await mk('kapb', 'Kapten B'), c = await mk('kapc', 'Kapten C'), gm = await mk('abuy', 'Abuy GM');
  const RAHASIA = 'rahasia-tes-gelanggang';
  await sql(`select set_config('app.war_tiket_secret', $1, false)`, [RAHASIA]);
  const segar = () => sql(`update game.war_antre set lihat_at = now()`);

  // ---- bawaan ----
  const k = Object.fromEntries((await sql(`select key, value from game.config where key like 'War%'`)).map(r => [r.key, r.value]));
  assert(k.WarOn === '0' && k.WarLagaBersamaan === '4' && k.WarTiketDetik === '120' && k.WarAntreMin === '2' && k.WarHbMati === '30', 'config bawaan: ' + JSON.stringify(k));
  for (const t of ['war_laga', 'war_peserta', 'war_antre']) {
    const r = (await sql(`select relrowsecurity r from pg_class where oid = ('game.' || $1)::regclass`, [t]))[0];
    assert(r.r === true, t + ' memakai RLS');
    assert((await sql(`select count(*)::int n from pg_policies where schemaname = 'game' and tablename = $1`, [t]))[0].n === 0, t + ' tanpa kebijakan');
  }

  // ---- pagar akses: fungsi server tidak bisa dipanggil pemain; api_* bisa ----
  for (const f of ['game.war_selesai(bigint,jsonb)', 'game.war_heartbeat(text,bigint[])', 'game.war_tiket(uuid,bigint,bigint)', 'game.war_laga_ambil(bigint)',
    'game.war_simpan_hp(bigint,bigint,int)', 'game.war_buat(text,uuid[],int,int)']) {
    for (const role of ['authenticated', 'anon', 'public']) {
      const ok = role === 'public' ? (await sql(`select has_function_privilege('anon', $1, 'execute') and has_function_privilege('authenticated', $1, 'execute') x`, [f]))[0].x
        : (await sql(`select has_function_privilege($1, $2, 'execute') x`, [role, f]))[0].x;
      assert(ok === false, `${f} tidak boleh dieksekusi ${role}`);
    }
  }
  assert((await sql(`select has_function_privilege('authenticated', 'public.api_war(jsonb)', 'execute') x`))[0].x === true, 'api_war terbuka untuk pemain');

  // ---- WarOn = 0: lobi boleh dilihat, antre ditolak; GM boleh ----
  let v = await a.call('api_war', ['lobi']);
  assert(v.on === false && v.antre === false && v.laga === null, 'lobi saat mati: ' + JSON.stringify(v));
  await H.expectError(() => a.call('api_war', ['antre']), /belum dibuka/);
  await H.expectError(() => a.call('api_gmWar', ['status']), /khusus GM/);

  // ---- antrean dan pencocokan ----
  await cfg('WarOn', '1');
  v = await a.call('api_war', ['antre']);
  assert(v.antre === true && v.nAntre === 1, 'antre: ' + JSON.stringify(v));
  v = await a.call('api_war', ['antre']);                       // dua kali = sekali
  assert((await sql('select count(*)::int n from game.war_antre'))[0].n === 1, 'antre idempoten');
  v = await a.call('api_war', ['lobi']);
  assert(v.laga === null, 'satu pemain belum cukup (WarAntreMin 2)');
  await b.call('api_war', ['antre']);
  await segar();
  await cfg('WarHp', '3333');
  v = await b.call('api_war', ['lobi']);
  assert(v.laga && v.laga.status === 'lobi' && v.laga.mode === 'bebas' && v.laga.peserta === 2 && v.antre === false, 'laga terbentuk: ' + JSON.stringify(v));
  const id = Number(v.laga.id);
  const ps = await sql('select slot, player_id, nama, tim, bot, cfg from game.war_peserta where laga = $1 order by slot', [id]);
  assert(ps.length === 2 && ps[0].tim === 0 && ps[1].tim === 1 && !ps[0].bot && ps[0].nama === 'Kapten A' && ps[1].nama === 'Kapten B', 'peserta dua tim: ' + JSON.stringify(ps));
  assert(ps[0].cfg.hp === 3333 && ps[0].cfg.dmg === 88 && ps[0].cfg.reload === 2.6, 'stat dibekukan: ' + JSON.stringify(ps[0].cfg));
  await cfg('WarHp', '100');
  assert((await sql('select cfg from game.war_peserta where laga = $1 and slot = 1', [id]))[0].cfg.hp === 3333, 'stat beku tidak berubah saat config berubah');
  assert((await sql('select count(*)::int n from game.war_antre'))[0].n === 0, 'antrean dikosongkan');
  await cfg('WarHp', '3000');
  await H.expectError(() => a.call('api_war', ['antre']), /sedang berada di sebuah laga/);

  // jumlah ganjil: satu bot menyeimbangkan
  await cfg('WarLagaBersamaan', '1');
  await c.call('api_war', ['antre']); await gm.call('api_war', ['antre']); await segar();
  v = await c.call('api_war', ['lobi']);
  assert(v.laga === null, 'batas WarLagaBersamaan = 1: laga ke-2 menunggu');
  await cfg('WarLagaBersamaan', '4'); await segar();
  v = await c.call('api_war', ['lobi']);
  assert(v.laga && v.laga.peserta === 2, 'laga kedua terbentuk setelah batas naik: ' + JSON.stringify(v));
  const id2 = Number(v.laga.id);
  // antrean yang tidak melihat lobi gugur
  await sql(`insert into game.war_antre(player_id, lihat_at) select player_id, now() - interval '70 seconds' from game.players where username = 'kapa'`);
  await gm.call('api_war', ['lobi']);                              // pemanggil lain menjalankan pencocokan -> antrean basi dibuang
  await sql(`delete from game.war_laga where id = $1`, [id2]);   // bersihkan laga kedua untuk uji berikutnya
  assert((await sql(`select count(*)::int n from game.war_antre a join game.players p on p.player_id = a.player_id where p.username = 'kapa'`))[0].n === 0, 'antrean tanpa polling gugur (>60 dtk)');

  // ---- tiket ----
  const t = await b.call('api_war', ['tiket']);
  assert(t.laga === id && t.slot === 2 && t.tim === 1 && t.ws === '/war/ws' && /^[0-9a-f-]{36}\.\d+\.\d+\.[0-9a-f]{64}$/.test(t.tiket), 'tiket: ' + JSON.stringify(t));
  const pidB = (await sql(`select player_id from game.players where username = 'kapb'`))[0].player_id;
  const nowS = Math.floor(Date.now() / 1000);
  let ck = (await sql('select game.war_tiket_cek($1) r', [t.tiket]))[0].r;
  assert(ck.ok === true && ck.pid === pidB && Number(ck.laga) === id, 'tiket valid di SQL: ' + JSON.stringify(ck));
  let nk = Tiket.periksa(RAHASIA, t.tiket, Date.now());
  assert(nk.ok === true && nk.pid === pidB && nk.laga === id, 'tiket SQL diterima pemeriksa Node: ' + JSON.stringify(nk));
  assert(Tiket.periksa('rahasia-lain', t.tiket, Date.now()).alasan === 'tanda', 'rahasia lain ditolak');
  const palsu = t.tiket.replace(/\.(\d+)\.(\d+)\./, (m, l, e) => `.${Number(l) + 1}.${e}.`);
  assert(Tiket.periksa(RAHASIA, palsu, Date.now()).alasan === 'tanda', 'laga diubah -> tanda salah (Node)');
  assert((await sql('select game.war_tiket_cek($1) r', [palsu]))[0].r.alasan === 'tanda', 'laga diubah -> tanda salah (SQL)');
  const lama = (await sql('select game.war_tiket($1, $2, $3) t', [pidB, id, nowS - 5]))[0].t;
  assert((await sql('select game.war_tiket_cek($1) r', [lama]))[0].r.alasan === 'kedaluwarsa', 'kedaluwarsa (SQL)');
  assert(Tiket.periksa(RAHASIA, lama, Date.now()).alasan === 'kedaluwarsa', 'kedaluwarsa (Node)');
  const buatanNode = Tiket.buat(RAHASIA, pidB, id, nowS + 60);
  assert((await sql('select game.war_tiket_cek($1) r', [buatanNode]))[0].r.ok === true, 'tiket buatan Node diterima SQL (HMAC identik)');
  assert(Tiket.periksa(RAHASIA, 'sampah', Date.now()).alasan === 'bentuk', 'bentuk rusak ditolak');
  assert(Tiket.periksa('', t.tiket, Date.now()).ok === false, 'tanpa rahasia ditolak');
  await H.expectError(() => gm.call('api_war', ['tiket']).then(() => null), /tidak sedang berada di sebuah laga/);   // GM juga: bukan peserta -> tanpa tiket
  await sql(`select set_config('app.war_tiket_secret', '', false)`);
  await H.expectError(() => b.call('api_war', ['tiket']), /rahasia tiket belum dipasang/);
  await sql(`select set_config('app.war_tiket_secret', $1, false)`, [RAHASIA]);

  // ---- heartbeat: klaim, ambil, mati ----
  let hb = (await sql(`select game.war_heartbeat('srv1', '{}') r`))[0].r;
  assert(JSON.stringify(hb.mulai) === JSON.stringify([id]) && hb.batal.length === 0, 'klaim laga lobi: ' + JSON.stringify(hb));
  let l = (await sql('select status, server_id from game.war_laga where id = $1', [id]))[0];
  assert(l.status === 'jalan' && l.server_id === 'srv1', 'status jalan, dipegang srv1');
  hb = (await sql(`select game.war_heartbeat('srv1', $1::bigint[]) r`, [[id]]))[0].r;
  assert(hb.mulai.length === 0 && hb.batal.length === 0, 'klaim sekali saja');
  const ambil = (await sql('select game.war_laga_ambil($1) r', [id]))[0].r;
  assert(ambil.id === id && ambil.mode === 'bebas' && ambil.peserta.length === 2 && ambil.peserta[0].cfg.hp === 3333 && ambil.peserta[1].pid === pidB &&
    ambil.peserta[0].bot === false && Number.isInteger(ambil.seed) && ambil.durasi === 300 && ambil.mulaiMs > 1e12, 'laga_ambil: ' + JSON.stringify(ambil));
  assert((await sql('select game.war_laga_ambil(999999) r'))[0].r === null, 'laga tak ada -> null');
  // server lain (kontainer diganti) -> laga jalan dianggap mati
  hb = (await sql(`select game.war_heartbeat('srv2', '{}') r`))[0].r;
  l = (await sql('select status, hasil from game.war_laga where id = $1', [id]))[0];
  assert(l.status === 'batal_server' && l.hasil.sebab === 'server_mati', 'pergantian server -> batal_server: ' + JSON.stringify(l));
  assert((await sql('select game.war_selesai($1, $2) r', [id, JSON.stringify({ peserta: [] })]))[0].r.ok === false, 'laga batal tak bisa diselesaikan');
  // hb_at kedaluwarsa pada server yang sama
  const idT = Number((await sql(`select game.war_buat('bebas', array(select player_id from game.players where username in ('kapa','kapb') order by username), 0, 60) id`))[0].id);
  await sql(`select game.war_heartbeat('srv2', '{}')`);
  await sql(`update game.war_laga set hb_at = now() - interval '31 seconds' where id = $1`, [idT]);
  await sql(`select game.war_heartbeat('srv2', $1::bigint[])`, [[]]);
  assert((await sql('select status from game.war_laga where id = $1', [idT]))[0].status === 'batal_server', 'tanpa heartbeat 31 dtk -> batal_server');
  // laga lobi yang tak pernah diklaim
  const idU = Number((await sql(`select game.war_buat('bebas', array(select player_id from game.players where username in ('kapa','kapb') order by username), 0, 60) id`))[0].id);
  await sql(`update game.war_laga set dibuat_at = now() - interval '6 minutes' where id = $1`, [idU]);
  hb = (await sql(`select game.war_heartbeat('srv2', '{}') r`))[0].r;
  assert(!hb.mulai.includes(idU) && (await sql('select status, hasil from game.war_laga where id = $1', [idU]))[0].hasil.sebab === 'tak_diklaim', 'lobi tak diklaim 5 menit -> batal_server');

  // ---- simpan_hp tidak mundur ----
  const idH = Number((await sql(`select game.war_buat('jd', array(select player_id from game.players where username in ('kapa','kapb') order by username), 0, 60) id`))[0].id);
  await sql(`select game.war_heartbeat('srv2', '{}')`);
  await sql(`select game.war_simpan_hp($1, 80000, 10)`, [idH]);
  await sql(`select game.war_simpan_hp($1, 70000, 100)`, [idH]);
  await sql(`select game.war_simpan_hp($1, 75000, 50)`, [idH]);       // laporan lama/basi: HP tidak boleh naik, tick tidak mundur
  let h = (await sql('select jhon_hp_awal a, jhon_hp_akhir z, tick from game.war_laga where id = $1', [idH]))[0];
  assert(Number(h.a) === 80000 && Number(h.z) === 70000 && h.tick === 100, 'HP global tidak mundur: ' + JSON.stringify(h));
  await sql(`select game.war_simpan_hp($1, null, 120)`, [idH]);
  h = (await sql('select jhon_hp_awal a, jhon_hp_akhir z, tick from game.war_laga where id = $1', [idH]))[0];
  assert(Number(h.z) === 70000 && h.tick === 120, 'simpan tanpa HP hanya memajukan tick');
  await sql(`select game.war_batalkan($1)`, [idH]);

  // ---- laga baru untuk hasil: B dan A masuk lagi lewat antrean ----
  await a.call('api_war', ['antre']); await b.call('api_war', ['antre']); await segar();
  v = await a.call('api_war', ['lobi']);
  const id3 = Number(v.laga.id);
  hb = (await sql(`select game.war_heartbeat('srv2', '{}') r`))[0].r;
  assert(hb.mulai.includes(id3), 'laga baru diklaim');
  const slotA = Number((await sql(`select slot from game.war_peserta where laga = $1 and nama = 'Kapten A'`, [id3]))[0].slot);
  const slotB = 3 - slotA;
  const hasil = { durasiMs: 61200, timMenang: 1, sebab: 'tenggelam', tick: 1224, peserta: [
    { slot: slotA, dmg: 2500, ditahan: 3000, selamat: false, tenggelamMs: 61000, tenggelamkan: 0 },
    { slot: slotB, dmg: 3100, ditahan: 900, selamat: true, tenggelamMs: null, tenggelamkan: 1 },
    { slot: 99, dmg: 5, ditahan: 5, selamat: true, tenggelamMs: null, tenggelamkan: 0 }] };
  let r = (await sql('select game.war_selesai($1, $2::jsonb) r', [id3, JSON.stringify(hasil)]))[0].r;
  assert(r.ok === true && r.sudah === false, 'selesai pertama: ' + JSON.stringify(r));
  const ubah = JSON.parse(JSON.stringify(hasil)); ubah.peserta[0].dmg = 999999; ubah.timMenang = 0;
  r = (await sql('select game.war_selesai($1, $2::jsonb) r', [id3, JSON.stringify(ubah)]))[0].r;
  assert(r.ok === true && r.sudah === true, 'selesai kedua idempoten: ' + JSON.stringify(r));
  const ps3 = await sql('select slot, dmg, ditahan, tenggelamkan, selamat, tenggelam_ms from game.war_peserta where laga = $1 order by slot', [id3]);
  const pa = ps3.find(x => x.slot === slotA), pb = ps3.find(x => x.slot === slotB);
  assert(Number(pa.dmg) === 2500 && Number(pa.ditahan) === 3000 && pa.selamat === false && pa.tenggelam_ms === 61000 && Number(pb.dmg) === 3100 && pb.tenggelamkan === 1 && pb.selamat === true, 'statistik peserta tersimpan: ' + JSON.stringify(ps3));
  l = (await sql('select status, akhir_at, tick, hasil from game.war_laga where id = $1', [id3]))[0];
  assert(l.status === 'selesai' && l.akhir_at && l.tick === 1224 && l.hasil.timMenang === 1, 'laga selesai');
  hb = (await sql(`select game.war_heartbeat('srv2', $1::bigint[]) r`, [[id3]]))[0].r;
  assert(hb.batal.includes(id3), 'server diberi tahu laga selesai ada di daftar batal/akhir');
  const hs = await a.call('api_war', ['hasil']);
  assert(hs.laga === id3 && hs.saya === slotA && hs.timMenang === 1 && hs.peserta.length === 2 && hs.peserta.find(x => x.slot === slotB).tenggelamkan === 1, 'api_war hasil: ' + JSON.stringify(hs));
  assert(!JSON.stringify(hs).match(/gold|keping|hadiah/i), 'tanpa hadiah di hasil');
  assert((await c.call('api_war', ['hasil'])) === null, 'pemain di luar laga tidak melihat hasil');
  v = await a.call('api_war', ['lobi']);
  assert(v.laga === null, 'setelah selesai pemain bebas lagi');
  await H.expectError(() => a.call('api_war', ['ngawur']), /tidak dikenal/);

  // ---- GM: uji dengan bot, batal ----
  await a.call('api_war', ['antre']); await c.call('api_war', ['antre']);
  let st = await gm.call('api_gmWar', ['status']);
  assert(st.on === true && st.rahasia === true && st.antre.length === 2 && st.antre[0] === 'Kapten A', 'status GM: ' + JSON.stringify(st));
  const u = await gm.call('api_gmWar', ['uji', { bot: 3, durasi: 120 }]);
  const lg = u.status.laga.find(x => x.id === u.laga);
  assert(lg && lg.status === 'lobi' && lg.peserta === 5 && lg.manusia === 2 && lg.durasi === 120, 'laga uji: ' + JSON.stringify(u));
  const tim = await sql('select tim, count(*)::int n, sum(bot::int)::int bot from game.war_peserta where laga = $1 group by tim order by tim', [u.laga]);
  assert(tim.length === 2 && Math.abs(tim[0].n - tim[1].n) <= 1 && tim[0].bot + tim[1].bot === 3, 'tim seimbang dengan bot: ' + JSON.stringify(tim));
  const botRow = (await sql(`select player_id, cfg from game.war_peserta where laga = $1 and bot limit 1`, [u.laga]))[0];
  assert(botRow.player_id === null && botRow.cfg.hp === 3000, 'bot tanpa player_id, stat beku');
  assert((await sql('select count(*)::int n from game.war_antre'))[0].n === 0, 'antrean terpakai');
  st = await gm.call('api_gmWar', ['batal', u.laga]);
  assert(st.laga.every(x => x.id !== u.laga), 'laga dibatalkan GM');
  assert((await sql('select status from game.war_laga where id = $1', [u.laga]))[0].status === 'batal', 'status batal');
  hb = (await sql(`select game.war_heartbeat('srv2', $1::bigint[]) r`, [[u.laga]]))[0].r;
  assert(hb.batal.includes(u.laga) && !hb.mulai.includes(u.laga), 'server menerima pembatalan lewat heartbeat');
  await H.expectError(() => gm.call('api_gmWar', ['uji', {}]).then(() => null), /minimal dua kapal/);
  st = await gm.call('api_gmWar', ['on', 0]);
  assert(st.on === false, 'GM mematikan WarOn');
  await H.expectError(() => a.call('api_war', ['antre']), /belum dibuka/);
  // GM tetap boleh antre saat WarOn = 0
  await gm.call('api_war', ['antre']);
  assert((await sql('select count(*)::int n from game.war_antre'))[0].n === 1, 'GM boleh antre walau WarOn = 0');

  console.log('0166-war-gelanggang OK');
})().catch(e => { console.error(e); process.exit(1); });
