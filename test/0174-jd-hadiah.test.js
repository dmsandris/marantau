// Murka Jhonpeace dandy · Fase F2 · hadiah kolam, Dinding Nama, tamat (0174).
// Tidak bergantung pada acak, jam asli, atau urutan tes lain: keadaan dunia (Jhonpeace terusir, kontribusi beku, step) disiapkan lewat SQL;
// nilai yang diharapkan dihitung ulang di sini dengan BigInt (pembagian bulat) dan dibandingkan dengan angka server.
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const sql = (q, p) => H.sql(q, p);
  const q1 = async (q, p) => (await sql(q, p))[0];
  const cfg = (k, v) => sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const WIB = (s) => Date.parse(s + '+07:00');
  const at = (s) => sql(`update game.config set value = $1 where key = 'DtClockOffset'`, [String(WIB(s) - Date.now())]);
  const KAPAN = /hadiah|gold|keping|juta|panji|lentera|imbalan|upah|peti|bagian/i;      // kata yang tak boleh bocor sebelum kartu penutup
  const kapten = async (nm, step, nmKapal) => {
    const u = await H.user(nm); await u.call('api_createCharacter', ['Kapten ' + nm, 'merchant']);
    await sql(`update game.ships set ship_name = $2 where player_id = $1`, [u.id, nmKapal || ('Layar ' + nm)]);
    await sql('update game.players set gold = 1000, keping = 50 where player_id = $1', [u.id]);
    if (step !== null) await sql(`insert into game.player_quests(player_id, quest_id, step, data, started_at, updated_at) values ($1, 'jd', $2, '{}'::jsonb, now(), now())
      on conflict (player_id, quest_id) do update set step = excluded.step`, [u.id, step]);
    return u;
  };
  const peserta = (u, o) => sql(`insert into game.jd_peserta(player_id, dmg_lumbung, dmg_col, kontribusi_beku, umpan_hadir, laga_n) values ($1, $2, $3, $4, $5, $6)
    on conflict (player_id) do update set dmg_lumbung = excluded.dmg_lumbung, dmg_col = excluded.dmg_col, kontribusi_beku = excluded.kontribusi_beku, umpan_hadir = excluded.umpan_hadir, laga_n = excluded.laga_n`,
    [u.id, o.lum || 0, o.col || 0, o.kb || 0, !!o.umpan, o.laga || 0]);
  const step = async (u) => Number((await q1('select game.jd_step($1) s', [u.id])).s);
  const saldo = (u) => q1('select gold::float8 g, keping::float8 k from game.players where player_id = $1', [u.id]);
  const view = async (u) => (await q1('select game.jd_view($1) j', [u.id])).j;
  const akhir = (u, ...a) => u.call('api_jdAkhir', a);

  const gm = await kapten('abuy', null);
  // kontribusi beku (bulat) dan kapal: sengaja tak berurutan abjad, ada huruf besar/kecil
  const DAFTAR = [['bima', 333, 'Zafira'], ['cora', 667, 'bintang Timur'], ['dani', 1000, 'Alap-alap'], ['eka', 1500, 'merpati'], ['fani', 2501, 'Cakrawala']];
  const K = []; for (const [nm, kb, kp] of DAFTAR) { const u = await kapten(nm, 10, kp); u.kb = kb; u.kp = kp; K.push(u); }
  const sejarah = await kapten('gita', 11, 'Dwiwarna');        // step 11 (sudah melihat Kalah/Dinding sebagian) tetapi tidak menyerbu Colosseum: kontribusi 0
  const luar = await kapten('hari', 8, 'Layar Hari');          // belum menarik gerbang
  const nonp = await kapten('indra', null, 'Layar Indra');     // bukan peserta
  await cfg('JdOn', '1');
  await cfg('JdGmAuto', '0');   // tes ini menguji sakelar manual; otomatisnya di 0243-gm-otomatis.test.js
  await at('2027-01-02T12:00:00');                 // di dalam jendela event (JdMulai .. JdAkhir)

  // =========================================================================
  // 1. Config bawaan dan kolom
  // =========================================================================
  const c = async (k) => (await q1('select value from game.config where key = $1', [k])).value;
  for (const [k, v] of [['JdHadiahOn', '0'], ['JdHadiahGold', '30000000'], ['JdHadiahKeping', '10000'], ['JdHadiahBobot', '1']]) assert(await c(k) === v, k + ' bawaan');
  const kol = await sql(`select column_name from information_schema.columns where table_schema = 'game' and table_name = 'jd_peserta' and column_name in ('hadiah_at','hadiah_gold','hadiah_keping')`);
  assert(kol.length === 3, 'kolom hadiah ada: ' + JSON.stringify(kol));

  // =========================================================================
  // 2. Sebelum Jhonpeace terusir: semua aksi akhir ditolak, tak ada jejak hadiah di state
  // =========================================================================
  await sql(`update game.jd_global set umpan_at = now(), lumbung_putus_at = now(), col_hp = 0, col_nol_at = now(), gerbang_at = now(), jhon_hp = 5000`);
  assert((await q1('select game.jd_fase() f')).f === 'gelanggang', 'fase gelanggang (belum selesai)');
  for (const a of ['dinding', 'tamat', 'kartu', 'terima']) await H.expectError(() => akhir(K[0], a), /Belum ada kabar/);
  let j = await view(K[0]);
  assert(j && j.cine && j.cine.selesai === undefined && j.kartuAkhir === undefined, 'jd_view sebelum selesai: tanpa cine.selesai dan kartuAkhir');
  assert((await q1('select count(*)::int n from game.jd_dinding')).n === 0, 'Dinding Nama kosong sebelum selesai');

  // =========================================================================
  // 3. Pratinjau GM: sebelum beku memakai dmg_col (perkiraan)
  // =========================================================================
  for (const u of K) await peserta(u, { lum: 0, col: u.kb + 1, umpan: true });          // dmg_col sengaja beda dari kb supaya terbedakan
  await sql(`update game.jd_global set col_nol_at = null`);
  let pr = await gm.call('api_gmJd', ['hadiah_pratinjau']);
  assert(pr.hadiah && pr.hadiah.beku === false && pr.hadiah.penerima === 5 && pr.hadiah.totalKontribusi === DAFTAR.reduce((a, d) => a + d[1] + 1, 0), 'pratinjau sebelum beku: ' + JSON.stringify(pr.hadiah));
  await H.expectError(() => K[0].call('api_gmJd', ['hadiah_pratinjau']), /khusus GM/);
  await sql(`update game.jd_global set col_nol_at = now()`);
  for (const u of K) await peserta(u, { lum: 0, col: u.kb + 1, kb: u.kb, umpan: true });
  await peserta(sejarah, { lum: 0, col: 0, kb: 0, umpan: true });                                       // ikut, tetapi tak menyerbu Colosseum
  const SW = BigInt(DAFTAR.reduce((a, d) => a + d[1], 0));
  const bagian = (kb, pool) => (BigInt(pool) * BigInt(kb)) / SW;                           // lantai (semua positif)

  // =========================================================================
  // 4. Jhonpeace terusir: Dinding Nama, kartuAkhir, tak ada kata hadiah di state
  // =========================================================================
  await sql(`update game.jd_global set jhon_hp = 0, selesai_at = now()`);
  assert((await q1('select game.jd_fase() f')).f === 'selesai', 'fase selesai');
  for (const u of [...K, sejarah, luar, nonp]) {
    const v = await view(u);
    assert(v && v.fase === 'selesai' && v.cine && Number(v.cine.selesai) > 0, 'cine.selesai ada: ' + JSON.stringify(v && v.cine));
    assert(v.kartuAkhir === false, 'JdHadiahOn=0: kartuAkhir false');
    assert(!KAPAN.test(JSON.stringify(v)), 'tak ada kata hadiah di jd_view (JdHadiahOn=0): ' + (JSON.stringify(v).match(KAPAN) || [''])[0]);
  }
  // Dinding Nama: terbekukan sekali (dari jd_view di atas), abjad tanpa peringkat, tanpa angka
  const din = await akhir(K[2], 'dinding');
  const harap = ['Alap-alap', 'bintang Timur', 'Cakrawala', 'Dwiwarna', 'merpati', 'Zafira'];
  assert(JSON.stringify(Object.keys(din).sort()) === JSON.stringify(['n', 'nama', 'saya']), 'Dinding hanya n, nama, saya: ' + JSON.stringify(Object.keys(din)));
  assert(JSON.stringify(din.nama) === JSON.stringify(harap) && din.n === 6 && din.saya === 'Alap-alap', 'Dinding abjad tanpa peringkat: ' + JSON.stringify(din));
  assert(!/\d/.test(JSON.stringify(din.nama)), 'nama tanpa angka');
  assert((await akhir(luar, 'dinding')).saya === null && (await akhir(nonp, 'dinding')).saya === null, 'bukan peserta Colosseum: saya null');
  assert((await akhir(luar, 'dinding')).n === 6, 'peserta lain melihat Dinding yang sama');
  // dibekukan: pendatang telat tidak menambah dinding
  await peserta(luar, { lum: 0, col: 99, kb: 99 });
  assert((await akhir(K[0], 'dinding')).n === 6, 'Dinding beku, tak berubah oleh pendatang telat');
  await sql(`delete from game.jd_peserta where player_id = $1`, [luar.id]);

  // Titik peta: Panggung Agung -> Gelanggang Valodoom (permanen), versi kota naik; nonpeserta boleh merapat sesudah selesai
  assert((await q1(`select name from game.cities where city_id = 'jd_colosseum'`)).name === 'Gelanggang Valodoom', 'titik peta berganti nama');
  assert((await c('CitiesVersion')) === '15-gelanggang-valodoom', 'versi kota naik: ' + await c('CitiesVersion'));
  assert((await q1('select game.jd_izin_col($1) i', [nonp.id])).i === true && (await q1('select game.jd_izin_col($1) i', [luar.id])).i === true, 'sesudah selesai semua boleh merapat (Dinding Nama terbuka)');
  assert((await q1('select game.jd_col_terbuka() b')).b === true, 'titik tetap terbuka');
  // sesudah JdAkhir (10 Jan): fase 'off' seperti 0161 (KONSEP §3); nama titik peta tetap Gelanggang Valodoom; api_jdAkhir menolak
  await at('2027-02-01T12:00:00');
  assert((await q1('select game.jd_fase() f')).f === 'off', 'sesudah JdAkhir fase off (perilaku 0161 tidak berubah)');
  assert((await q1('select game.jd_berjalan() b')).b === false, 'jd_berjalan false sesudah JdAkhir');
  assert((await q1(`select name from game.cities where city_id = 'jd_colosseum'`)).name === 'Gelanggang Valodoom', 'nama titik tetap sesudah JdAkhir');
  let ditolak = ''; try { await akhir(K[2], 'dinding'); } catch (e) { ditolak = String(e.message || e); }
  assert(/Belum ada kabar/.test(ditolak), 'api_jdAkhir menolak sesudah JdAkhir: ' + ditolak);
  await at('2027-01-02T12:00:00');

  // =========================================================================
  // 5. Kartu dan klaim: JdHadiahOn = 0 menolak dengan kalimat tokoh
  // =========================================================================
  const sebelum = await Promise.all(K.map(saldo));
  await H.expectError(() => akhir(K[0], 'kartu'), /belum membuka petinya/);
  await H.expectError(() => akhir(K[0], 'terima'), /belum membuka petinya/);
  assert((await Promise.all(K.map(saldo))).every((s, i) => s.g === sebelum[i].g && s.k === sebelum[i].k), 'tak ada kredit saat JdHadiahOn=0');

  // =========================================================================
  // 6. Pratinjau GM sesudah beku: Σ <= kolam, sisa pembulatan, penanda ganjil
  // =========================================================================
  pr = (await gm.call('api_gmJd', ['hadiah_pratinjau'])).hadiah;
  const gMaks = K.reduce((a, u) => a + bagian(u.kb, 30000000), 0n), kMaks = K.reduce((a, u) => a + bagian(u.kb, 10000), 0n);
  assert(pr.beku === true && pr.penerima === 5 && pr.totalKontribusi === Number(SW), 'pratinjau beku: ' + JSON.stringify(pr));
  assert(BigInt(pr.sumGold) === gMaks && BigInt(pr.sumKeping) === kMaks, 'Σ pratinjau = Σ lantai: ' + pr.sumGold + ' vs ' + gMaks);
  assert(pr.sumGold <= pr.kolamGold && pr.sumKeping <= pr.kolamKeping && pr.sisaGold === pr.kolamGold - pr.sumGold && pr.sisaKeping === pr.kolamKeping - pr.sumKeping, 'Σ tak melebihi kolam; sisa dilaporkan');
  assert(pr.sisaGold >= 0 && pr.sisaGold < 5 && pr.sisaKeping >= 0 && pr.sisaKeping < 5, 'sisa pembulatan lebih kecil dari jumlah penerima');
  assert(pr.top.length === 5 && pr.top[0].kapal === 'Cakrawala' && pr.top[0].gold === Number(bagian(2501, 30000000)) && pr.top.every((x) => x.ganjil === false), 'top urut bagian terbesar, tanpa tanda ganjil: ' + JSON.stringify(pr.top[0]));
  assert(pr.on === false, 'pratinjau menunjukkan sakelar mati');
  // bobot lain: Σ tetap <= kolam
  await cfg('JdHadiahBobot', '2'); let p2 = (await gm.call('api_gmJd', ['hadiah_pratinjau'])).hadiah;
  assert(p2.bobot === 2 && p2.sumGold <= p2.kolamGold && p2.sumKeping <= p2.kolamKeping && p2.sisaGold >= 0, 'bobot 2: Σ <= kolam: ' + JSON.stringify([p2.sumGold, p2.sisaGold]));
  assert(p2.top[0].gold > pr.top[0].gold, 'bobot 2 menaikkan bagian terbesar');
  await cfg('JdHadiahBobot', '0.5'); p2 = (await gm.call('api_gmJd', ['hadiah_pratinjau'])).hadiah;
  assert(p2.sumGold <= p2.kolamGold && p2.sisaGold >= 0 && p2.top[0].gold < pr.top[0].gold, 'bobot 0,5: Σ <= kolam, bagian terbesar turun');
  await cfg('JdHadiahBobot', '1');
  // penanda ganjil: satu kapten jauh di atas 3x median
  const raksasa = await kapten('jaka', 10, 'Raksasa');
  await peserta(raksasa, { lum: 0, col: 1000000, kb: 1000000 });
  p2 = (await gm.call('api_gmJd', ['hadiah_pratinjau'])).hadiah;
  assert(p2.penerima === 6 && p2.top[0].kapal === 'Raksasa' && p2.top[0].ganjil === true && p2.top.slice(1).every((x) => x.ganjil === false), 'penanda ganjil pada kapten > 3x median: ' + JSON.stringify(p2.top.map((x) => [x.kapal, x.ganjil])));
  await sql(`delete from game.jd_peserta where player_id = $1`, [raksasa.id]);

  // =========================================================================
  // 7. GM menyalakan sakelar; kartu penutup; klaim sekali
  // =========================================================================
  await H.expectError(() => K[0].call('api_gmJd', ['hadiah_on', '1']), /khusus GM/);
  const st = await gm.call('api_gmJd', ['hadiah_on', '1']); assert(st.hadiahOn === true && await c('JdHadiahOn') === '1', 'GM menyalakan JdHadiahOn');
  for (const u of K) {
    const v = await view(u);
    assert(v.kartuAkhir === true, 'kartuAkhir true untuk penyerbu Colosseum');
    assert(!KAPAN.test(JSON.stringify(v)), 'kartuAkhir tidak membawa kata atau angka hadiah: ' + (JSON.stringify(v).match(KAPAN) || [''])[0]);
  }
  assert((await view(sejarah)).kartuAkhir === false && (await view(nonp)).kartuAkhir === false, 'tanpa kontribusi Colosseum: tak ada kartu penutup');
  await H.expectError(() => akhir(sejarah, 'kartu'), /Tidak ada bagian/);
  await H.expectError(() => akhir(nonp, 'kartu'), /Tidak ada bagian/);
  await H.expectError(() => akhir(nonp, 'terima'), /Tidak ada bagian/);
  await H.expectError(() => akhir(K[0], 'ngawur'), /Aksi tidak dikenal/);

  let totG = 0n, totK = 0n;
  for (let i = 0; i < K.length; i++) {
    const u = K[i], eg = bagian(u.kb, 30000000), ek = bagian(u.kb, 10000), s0 = sebelum[i];
    const kt = await akhir(u, 'kartu');
    assert(BigInt(kt.gold) === eg && BigInt(kt.keping) === ek && kt.sudah === false, `kartu ${u.kp}: ${JSON.stringify(kt)} harap ${eg}/${ek}`);
    assert((await saldo(u)).g === s0.g, 'melihat kartu tidak mengkredit');
    const r = await akhir(u, 'terima');
    assert(r.ok === true && r.sudah === false && BigInt(r.gold) === eg && BigInt(r.keping) === ek, 'terima: ' + JSON.stringify(r));
    const s1 = await saldo(u);
    assert(BigInt(s1.g) - BigInt(s0.g) === eg && BigInt(s1.k) - BigInt(s0.k) === ek, `saldo ${u.kp}: +${eg} gold +${ek} keping`);
    const r2 = await akhir(u, 'terima');
    assert(r2.sudah === true && BigInt(r2.gold) === eg, 'klaim kedua tidak mengkredit lagi: ' + JSON.stringify(r2));
    const s2 = await saldo(u); assert(s2.g === s1.g && s2.k === s1.k, 'saldo tak berubah pada klaim kedua');
    assert((await akhir(u, 'kartu')).sudah === true, 'kartu mencatat sudah diambil');
    assert((await view(u)).kartuAkhir === false, 'kartuAkhir hilang setelah diambil');
    totG += eg; totK += ek;
  }
  assert(totG <= 30000000n && totK <= 10000n && 30000000n - totG < 5n && 10000n - totK < 5n, `Σ dibayar ${totG}/${totK} <= kolam, sisa < jumlah penerima`);
  const baris = await q1(`select count(*)::int n, coalesce(sum(hadiah_gold), 0)::float8 g, coalesce(sum(hadiah_keping), 0)::float8 k from game.jd_peserta where hadiah_at is not null`);
  assert(baris.n === 5 && BigInt(baris.g) === totG && BigInt(baris.k) === totK, 'jd_peserta mencatat bagian yang dibayar');
  const logn = await q1(`select count(*)::int n from game.player_log where player_id = $1 and message ilike '%Syahbandar menyerahkan bagianmu%'`, [K[0].id]);
  assert(logn.n === 1, 'satu catatan log pribadi setelah klaim (klaim kedua tidak menambah): ' + logn.n);

  // Bukti tidak bocor ke dunia: tak ada obrolan dunia tentang hadiah
  const bocor = await q1(`select count(*)::int n from game.mp_chat where msg ->> 'tx' ~* 'hadiah|gold|keping|juta|panji|lentera|imbalan|upah|peti|bagian'`);
  assert(bocor.n === 0, 'obrolan dunia tidak menyebut hadiah');

  // =========================================================================
  // 8. Tamat: step 10 atau 11 -> 12, idempoten; yang belum sampai ditolak
  // =========================================================================
  await H.expectError(() => akhir(luar, 'tamat'), /Belum waktunya/);
  await H.expectError(() => akhir(nonp, 'tamat'), /Belum waktunya/);
  let t = await akhir(K[0], 'tamat'); assert(t.ok === true && await step(K[0]) === 12, 'step 10 -> 12: ' + JSON.stringify(t).slice(0, 120));
  t = await akhir(sejarah, 'tamat'); assert(await step(sejarah) === 12, 'step 11 -> 12');
  await akhir(K[0], 'tamat'); assert(await step(K[0]) === 12, 'tamat idempoten, step tetap 12');
  assert((await view(K[0])).q && (await view(K[0])).q.step === 12, 'jd_view tetap sehat pada step 12');
  assert(await step(luar) === 8 && await step(K[1]) === 10, 'step lain tak tersentuh');

  // =========================================================================
  // 8b. cfg laga membawa nama kapal (sapaan S6)
  // =========================================================================
  const cf = (await q1('select game.jd_war_cfg($1) c', [K[0].id])).c;
  assert(cf.kapal === 'Zafira' && typeof cf.hp === 'number', 'jd_war_cfg membawa nama kapal dan stat tetap ada: ' + JSON.stringify(cf).slice(0, 160));

  // =========================================================================
  // 9. Hak akses fungsi
  // =========================================================================
  for (const f of ['game.jd_hadiah_terima(uuid)', 'game.jd_hadiah_bagian(uuid)', 'game.jd_kartu_akhir(uuid)', 'game.jd_tamat(uuid)', 'game.jd_dinding_isi()', 'game.jd_dinding_view(uuid)', 'game.jd_hadiah_pratinjau()', 'game.jd_hadiah_w(numeric)', 'game.jd_war_cfg(uuid)']) {
    const r = await q1(`select has_function_privilege('anon', $1, 'execute') a, has_function_privilege('authenticated', $1, 'execute') b`, [f]);
    assert(r.a === false && r.b === false, 'tertutup untuk anon dan authenticated: ' + f);
  }
  const rp = await q1(`select has_function_privilege('authenticated', 'public.api_jdakhir(jsonb)', 'execute') b`);
  assert(rp.b === true, 'api_jdAkhir terbuka untuk pemain masuk');

  console.log('0174 hadiah kolam, Dinding Nama, tamat: semua pemeriksaan lulus');
  process.exit(0);
})().catch((e) => { console.error('GAGAL:', e && e.stack || e); process.exit(1); });
