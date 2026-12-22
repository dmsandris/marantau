// Rekap Pelayaran 2026 · server lengkap (0202): rekap_hitung_b (tempur, duel, pancing, quest, Pacu Selat, aktivitas),
// rekap_susun_global (Hall of Fame + peringkat), api_gmRekap (pembekuan bertahap), kait global di api_rekap.
// Dijaga: batas cutoff di tiap sumber data; quest di luar Saga 1 (termasuk JD) tidak bocor; GM, sanksi, dan pemain tanpa aktivitas
// tidak ikut peringkat; nama yang disembunyikan tetap diberi peringkat tetapi tidak tampil di Hall of Fame; pembekuan bertahap,
// tidak menimpa snapshot atau global; hanya GM; migrasi idempoten.
// Tanpa acak, jam asli, atau urutan tes lain: semua data berangka tahun 2020 dan cutoff diatur lewat config (selalu sudah lewat).
const fs = require('fs'), path = require('path');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const q1 = async (sql, p) => (await H.sql(sql, p))[0];
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const WIB = (s) => s + '+07';
  const CUT = WIB('2020-12-31 00:00:00');
  const ms = (s) => Date.parse(s.replace(' ', 'T') + ':00+07:00');
  const jam = {};   // id -> himpunan jam kalender WIB (sebelum cutoff) yang punya log
  const log = async (id, ts, msg) => {
    await H.sql('insert into game.player_log(player_id, game_day, ts, message) values ($1, 1, $2, $3)', [id, WIB(ts), msg]);
    if (ts < '2020-12-31') (jam[id] = jam[id] || new Set()).add(ts.slice(0, 13));
  };
  await cfg('RekapCutoff', CUT); await cfg('RekapOpen', '1'); await cfg('RekapTahun', '2020'); await cfg('GmUsernames', 'gm_rk');
  await cfg('RekapSembunyi', 'kap_e');

  const mk = async (u, nama) => { const x = await H.user(u); await x.call('api_createCharacter', [nama, 'merchant']); await H.sql('delete from game.player_log where player_id = $1', [x.id]); return x; };
  const A = await mk('kap_a', 'Kapten A'), B = await mk('kap_b', 'Kapten B'), C = await mk('kap_c', 'Kapten C kosong');
  const D = await mk('kap_d', 'Kapten D'), E = await mk('kap_e', 'Kapten E'), G = await mk('gm_rk', 'Kapten GM');
  const kA = await q1(`select name, city_id from game.cities where city_id = 'sunda_empire'`);
  const kB = await q1(`select name, city_id from game.cities where city_id = 'bjorneo'`);
  const sail = (id, ts) => log(id, ts, `Set sail from ${kA.name} toward ${kB.name}.`);

  // ---- A: data lengkap ----
  await sail(A.id, '2020-10-01 08:00');
  await log(A.id, '2020-10-01 20:00', `Made landfall at ${kB.name}. Kapal asing menyerang - kru menjarah 120 gold dari puing kapal sebelum berlayar lagi.`);
  await log(A.id, '2020-10-02 09:30', `Made landfall at ${kA.name}. Perompak tenggelam dan kru menjarah 80 gold dari puing kapal sebelum berlayar lagi.`);
  await log(A.id, '2020-12-30 23:59', `Made landfall at ${kA.name}. kru menjarah 500 gold dari puing kapal`);   // masih sebelum cutoff: masuk
  await H.sql(`insert into game.player_log(player_id, game_day, ts, message) values ($1, 1, $2, $3)`, [A.id, CUT, 'Made landfall at X. kru menjarah 9000 gold dari puing kapal']);   // tepat cutoff: tidak masuk
  const cl = (id, ts, res) => H.sql(`insert into game.combat_log(player_id, ts, enemy_level, action, result, loot) values ($1, $2, 3, 'tembak', $3, '')`, [id, WIB(ts), res]);
  for (const r of ['round', 'round', 'round', 'won', 'won', 'sunk', 'fled', 'robbed', 'bribed']) await cl(A.id, '2020-10-03 10:00', r);
  await cl(A.id, '2020-12-31 00:00', 'won');       // tepat di cutoff: tidak masuk
  await cl(A.id, '2021-01-02 10:00', 'won');       // sesudah cutoff
  const duel = (id, a, b, kind, stake, status, winner, ended) => H.sql(
    `insert into game.mp_duels(id, kind, stake, status, created, ended, a_id, b_id, fa, fb, winner) values ($1, $2, $3, $4, $5, $6, $7, $8, '{}'::jsonb, '{}'::jsonb, $9)`,
    [id, kind, stake, status, ms('2020-10-04 10:00'), ended, a, b, winner]);
  await duel('d1', A.id, B.id, 'dice', 1000, 'done', 'a', ms('2020-10-04 10:05'));      // A menang
  await duel('d2', B.id, A.id, 'lambung', 300, 'done', 'a', ms('2020-10-05 10:05'));    // B (penantang) menang, A kalah
  await duel('d3', A.id, B.id, 'naval', 50, 'done', 'draw', ms('2020-10-06 10:05'));    // seri
  await duel('d4', A.id, B.id, 'dice', 99999, 'done', 'a', ms('2020-12-31 00:00'));     // tepat di cutoff: tidak masuk
  await duel('d5', A.id, B.id, 'dice', 77777, 'cancelled', null, null);                 // batal: tidak masuk
  await H.sql(`insert into game.mp_fish_book(player_id, fish_id, n, best_kg, best_gold, first_at, best_at) values
    ($1, 'teri', 3, 0.1, 18, $2, $2), ($1, 'sepatu', 1, 0.5, 2, $2, $2), ($1, 'hiu', 1, 40, 620, $3, $3)`,
    [A.id, WIB('2020-10-07 10:00:00'), WIB('2021-01-05 10:00:00')]);                    // hiu sesudah cutoff: tidak masuk
  await H.sql(`insert into game.player_quests(player_id, quest_id, step, started_at, done_at) values
    ($1, 'gala', 9, $2, $2), ($1, 'toogood', 9, $2, $3), ($1, 'jd', 9, $2, $2), ($1, 'tigasilang', 9, $2, $2)`,
    [A.id, WIB('2020-10-08 10:00:00'), WIB('2021-01-06 10:00:00')]);                    // toogood selesai sesudah cutoff; jd dan tigasilang bukan Saga 1
  await H.sql(`insert into game.ps_rekor(player_id, jarak_mm, fin_ms, top_mm, kelas, parts_n, at) values
    ($1, 1000, 50000, 80, 'a', 2, $2), ($1, 2000, 40000, 80, 'a', 2, $3)`, [A.id, WIB('2020-10-09 10:00:00'), WIB('2021-01-07 10:00:00')]);

  const a = (await q1('select game.rekap_hitung($1, $2::timestamptz) r', [A.id, CUT])).r;
  assert(a.versi === 2 && a.profil.nama === 'Kapten A', 'A+B tergabung: ' + JSON.stringify(a.profil) + a.versi);
  const t = a.tempur;
  assert(t.pertemuan === 6 && t.menang === 2 && t.tenggelam === 1 && t.kabur === 1 && t.damai === 1 && t.dirampok === 1 && t.ronde === 3, 'tempur: ' + JSON.stringify(t));
  assert(t.jarahan === 700, 'jarahan 120+80+500 (9000 tepat di cutoff tidak): ' + t.jarahan);
  const d = a.duel;
  assert(d.n === 3 && d.menang === 1 && d.kalah === 1 && d.seri === 1, 'duel: ' + JSON.stringify(d));
  assert(d.emasMenang === 1000 && d.emasKalah === 300 && d.taruhanTerbesar === 1000, 'emas duel: ' + JSON.stringify(d));
  assert(d.dadu.n === 1 && d.dadu.menang === 1 && d.lambung.n === 1 && d.lambung.menang === 0 && d.kapal.n === 1 && d.kapal.menang === 0, 'duel per jenis: ' + JSON.stringify(d));
  const f = a.pancing;
  assert(f.spesies === 1 && f.tangkapan === 4, 'pancing: ' + JSON.stringify(f));
  assert(f.terberat && f.terberat.kg === 0.1 && /teri/i.test(f.terberat.ikan), 'ikan terberat: ' + JSON.stringify(f.terberat));
  assert(JSON.stringify(a.quest.saga1) === '["gala"]' && a.quest.saga1Total === 4, 'quest Saga 1: ' + JSON.stringify(a.quest));
  assert(!/jd|tigasilang|toogood/.test(JSON.stringify(a.quest)), 'tidak ada quest lain di rekap');
  assert(a.pacu.length === 1 && a.pacu[0].jarakMm === 1000 && a.pacu[0].finMs === 50000, 'pacu: ' + JSON.stringify(a.pacu));
  assert(a.aktivitas.jamAktif === jam[A.id].size, `jam aktif ${a.aktivitas.jamAktif} vs ${jam[A.id].size}`);
  const kosong = (await q1('select game.rekap_hitung($1, $2::timestamptz) r', [C.id, CUT])).r;
  assert(kosong.tempur.pertemuan === 0 && kosong.duel.n === 0 && kosong.pancing.tangkapan === 0 && kosong.quest.saga1.length === 0 && kosong.pacu.length === 0, 'pemain kosong: ' + JSON.stringify(kosong));
  assert((await q1(`select game.rekap_hitung('00000000-0000-0000-0000-000000000000'::uuid, $1::timestamptz) r`, [CUT])).r.kosong === true, 'pemain tidak ada');

  // ---- B, E, D, GM: bahan peringkat ----
  await sail(B.id, '2020-10-01 08:00'); await sail(B.id, '2020-10-02 08:00');                           // B: 2 pelayaran
  await sail(E.id, '2020-10-01 08:00'); await sail(E.id, '2020-10-02 08:00'); await sail(E.id, '2020-10-03 08:00');   // E (disembunyikan): 3 pelayaran
  await sail(D.id, '2020-10-01 08:00'); await sail(D.id, '2020-10-02 08:00'); await sail(D.id, '2020-10-03 08:00'); await sail(D.id, '2020-10-04 08:00');
  await sail(G.id, '2020-10-01 08:00'); await sail(G.id, '2020-10-02 08:00'); await sail(G.id, '2020-10-03 08:00'); await sail(G.id, '2020-10-04 08:00'); await sail(G.id, '2020-10-05 08:00');
  await H.sql(`insert into game.sanksi(player_id, jenis, kode, alasan) values ($1, 'banned', 'x', 'uji')`, [D.id]);
  await H.sql(`insert into game.ps_rekor(player_id, jarak_mm, fin_ms, top_mm, kelas, parts_n, at) values ($1, 1000, 60000, 80, 'a', 2, $2)`, [B.id, WIB('2020-10-09 10:00:00')]);
  await H.sql(`insert into game.sanksi(player_id, jenis, kode, alasan) values ($1, 'peringatan', 'x', 'uji')`, [B.id]);   // peringatan tidak menyingkirkan

  // ---- hanya GM; pembekuan bertahap ----
  await H.expectError(() => A.call('api_gmRekap', ['status']), /khusus GM/);
  await cfg('RekapCutoff', WIB('2099-01-01 00:00:00'));
  await H.expectError(() => G.call('api_gmRekap', ['bekukan', 2]), /Belum lewat cutoff/);
  await cfg('RekapCutoff', CUT);
  await H.expectError(() => G.call('api_gmRekap', ['ngawur']), /Aksi tidak dikenal/);
  const s0 = await G.call('api_gmRekap', ['status']);
  assert(s0.lewat === true && s0.pemain === 6 && s0.beku === 0 && s0.sisa === 6 && s0.global === false, 'status awal: ' + JSON.stringify(s0));
  const s1 = await G.call('api_gmRekap', ['bekukan', 4]);
  assert(s1.dibuat === 4 && s1.sisa === 2 && s1.global === false, 'tahap 1: ' + JSON.stringify(s1));
  await sail(A.id, '2020-12-30 12:00');                                  // data berubah sesudah satu snapshot dibuat: snapshot tidak ikut berubah
  const s2 = await G.call('api_gmRekap', ['bekukan', 10]);
  assert(s2.dibuat === 2 && s2.sisa === 0 && s2.global === true && s2.peserta === '3', 'tahap 2 dan global tersusun: ' + JSON.stringify(s2));   // peserta layak: A, B, E
  const s3 = await G.call('api_gmRekap', ['bekukan', 10]);
  assert(s3.dibuat === 0 && s3.sisa === 0 && s3.global === true, 'bekukan ulang tidak membuat apa-apa: ' + JSON.stringify(s3));
  const gl = (await q1('select data from game.rekap_global')).data;
  const nSnap = Number((await q1('select count(*) n from game.rekap_snapshot')).n);
  assert(nSnap === 6, 'enam snapshot: ' + nSnap);

  // ---- isi global ----
  assert(gl.peserta === 3, 'peserta layak 3 (GM, D kena banned, dan C tanpa aktivitas tersingkir): ' + gl.peserta);
  const hofJarak = gl.hof.jarak;
  assert(hofJarak.length === 2 && hofJarak[0].nama === 'Kapten B', 'Hall of Fame jarak: B pertama; E disembunyikan: ' + JSON.stringify(hofJarak));
  assert(!JSON.stringify(gl.hof).includes('Kapten E') && !JSON.stringify(gl.hof).includes('Kapten GM') && !JSON.stringify(gl.hof).includes('Kapten D'), 'E, GM, D tidak tampil di Hall of Fame');
  assert(gl.hof.nolife.length >= 1 && gl.hof.taruhan.length === 2 && gl.hof.taruhan[0].nama === 'Kapten A' && gl.hof.taruhan[1].nama === 'Kapten B' && gl.hof.taruhan.every((x) => x.no === 1 && x.nilai === 1000), 'no life dan taruhan (A dan B sama-sama 1000: seri, urut nama): ' + JSON.stringify(gl.hof));
  assert(gl.hof.tambat === undefined && gl.hof.kas === undefined, 'kategori tanpa data tidak muncul');
  const pr = gl.peringkat;
  assert(pr[E.id].jarak.no === 1 && pr[B.id].jarak.no === 2 && pr[A.id].jarak.no === 3 && pr[A.id].jarak.dari === 3, 'peringkat jarak (E yang disembunyikan tetap dihitung): ' + JSON.stringify(pr));
  assert(pr[A.id]['pacu:1000'].no === 1 && pr[A.id]['pacu:1000'].dari === 2 && pr[B.id]['pacu:1000'].no === 2, 'peringkat pacu 1000: ' + JSON.stringify(pr[A.id]));
  assert(!pr[D.id] && !pr[G.id] && !pr[C.id], 'D (banned), GM, C (tanpa aktivitas) tidak punya peringkat');
  assert(pr[A.id]['pacu:2000'] === undefined, 'rekor pacu sesudah cutoff tidak dihitung');
  // sebelum 'sail' tambahan A (12-30) dihitung? snapshot A dibuat di tahap 1 sebelum penambahan: jarak A tetap satu pelayaran
  const aSnap = (await q1('select data from game.rekap_snapshot where player_id = $1', [A.id])).data;
  assert(aSnap.pelayaran.berlayar === 1, 'snapshot A tidak ikut berubah: ' + aSnap.pelayaran.berlayar);

  // ---- klien: api_rekap membawa peringkat milik sendiri ----
  const mA = await A.call('api_rekap', ['muat']);
  assert(mA.pratinjau === false && mA.global && mA.global.peringkat.jarak.no === 3 && mA.global.hof.jarak[0].nama === 'Kapten B', 'muat A: ' + JSON.stringify(mA.global));
  assert(!mA.global.peringkat['pacu:2000'] && !JSON.stringify(mA).includes(B.id), 'tidak ada id pemain lain di jawaban');
  const mD = await D.call('api_rekap', ['muat']);
  assert(mD.global && !mD.global.peringkat, 'D tanpa peringkat, halaman peringkat disembunyikan klien: ' + JSON.stringify(mD.global));

  // ---- migrasi 0202 idempoten; tidak menimpa global atau snapshot ----
  const sql = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '0202-rekap-lengkap.sql'), 'utf8');
  await H.db.exec(sql); await H.db.exec(sql);
  assert((await q1('select data from game.rekap_global')).data.peserta === 3 && Number((await q1('select count(*) n from game.rekap_snapshot')).n) === 6, 'global dan snapshot utuh sesudah migrasi diulang');
  assert((await q1(`select value from game.config where key = 'RekapSaga1'`)).value === 'gala,toogood,warwerwor,barsati', 'config Saga 1 terisi');
  console.log('REKAP LENGKAP TESTS PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
