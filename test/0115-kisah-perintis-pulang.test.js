// Kisah Lapau Bab II-V + Set Perintis Pulang (migrasi 0115).
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  await H.sql(`update game.config set value = '0' where key = 'KedaiTampilSemua'`);   // aturan sembunyi lama (gerbang 0216 mati); tampil semua diuji di 0216
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  await H.sql(`update game.config set value = '0' where key = 'PirateEncounterBaseChance'`);
  await H.sql(`update game.config set value = '0' where key = 'EtalaseJumlah'`);
  const mk = async (u, name) => { const c = await H.user(u); await c.call('api_createCharacter', [name, 'merchant']); return c; };
  const A = await mk('kp_alfa', 'Kapten Alfa Pulang'), B = await mk('kp_bravo', 'Kapten Bravo Pulang');
  await H.sql(`update game.config set value = 'kp_alfa,kp_bravo' where key = 'FiturPenguji'`);
  await H.sql(`update game.players set keping = 50000 where player_id in ($1, $2)`, [A.id, B.id]);
  const keping = async u => Number((await one('select keping from game.players where player_id = $1', [u.id])).keping);
  const at = (u, city) => H.sql(`update game.player_location set city_id = $2, destination_city_id = null, arrive_at = null, depart_at = null where player_id = $1`, [u.id, city]);
  const sail = (u, dest) => H.sql(`update game.player_location set destination_city_id = $2, depart_at = now(), arrive_at = now() + interval '1 hour' where player_id = $1`, [u.id, dest]);
  const jam = async h => { // set jam dunia ke jam h (0-24)
    const len = Number((await one(`select game.cfg_num('GameDayLengthRealMinutes', 60) v`)).v) * 60000;
    const now = Number((await one(`select game.now_ms() v`)).v);
    await H.sql(`insert into game.config(key, value) values ('WorldStartTimestamp', $1) on conflict (key) do update set value = excluded.value`, [String(Math.round(now - (h / 24) * len))]);
  };
  const quest = (u, q) => H.sql(`insert into game.player_quests(player_id, quest_id, step, data, done_at) values ($1, $2, 99, '{}'::jsonb, now()) on conflict (player_id, quest_id) do update set done_at = now()`, [u.id, q]);
  const arrive = async (u, city) => { await H.sql(`update game.player_location set city_id = $2, destination_city_id = null, arrive_at = null, depart_at = null where player_id = $1`, [u.id, city]); await H.sql(`select game.hr_hook($1, 'arrive', 1, jsonb_build_object('city', $2::text))`, [u.id, city]); };
  const prog = async (u, k) => one(`select * from game.ks_progress where player_id = $1 and kisah = $2`, [u.id, k]);
  const chap = async (u, id) => (await u.call('api_kisah', ['status'])).kisah.chapters.find(c => c.id === id);
  const wait0 = (u, k) => H.sql(`update game.ks_progress set wait_until = now() - interval '1 second' where player_id = $1 and kisah = $2`, [u.id, k]);

  // --- katalog & spoiler -------------------------------------------------------------------
  let c = await chap(A, 'malam_chafik');
  ok(c.hidden && c.title === 'Bab ? - terkunci' && c.blurb === '' && !c.open, 'bab 2 terkunci & judul disembunyikan: ' + JSON.stringify(c));
  const items = (await one(`select coalesce(jsonb_agg(i), '[]') j from game.kd_items i`)).j;
  ok(items.filter(i => i.set_id === 'perintis_pulang').length === 4 && items.filter(i => i.set_id === 'perintis_pulang').every(i => i.exclusive), '4 barang inti, tidak dijual');
  ok(['jejak_itiak', 'datang_senja', 'lambang_segel', 'panji_delapan'].every(id => { const i = items.find(x => x.id === id); return i && !i.exclusive && i.req && i.set_id === null; }), '4 pelengkap khusus pembaca');
  ok(items.find(i => i.id === 'kisah_malam_chafik').price === 1250 && items.find(i => i.id === 'kisah_tujuh_pulau').price === 1500 && items.find(i => i.id === 'panji_delapan').price === 1800, 'harga sesuai usulan');
  let kd = (await A.call('api_kedai', ['daftar'])).kedai;
  ok(!kd.items.some(i => ['kisah_malam_chafik', 'lunas_itiak', 'jejak_itiak'].includes(i.id)), 'Kedai tidak membocorkan barang bab terkunci');
  await H.expectError(() => A.call('api_kisah', ['beli', 'malam_chafik']), /belum terbit/);

  // --- terbit & gerbang ----------------------------------------------------------------------
  await H.sql(`insert into game.config(key, value) values ('KisahBabTerbit', '5') on conflict (key) do update set value = '5'`);
  await H.expectError(() => A.call('api_kisah', ['beli', 'malam_chafik']), /belum bisa kamu buka/);
  c = await chap(A, 'malam_chafik');
  ok(c.hidden, 'terbit tapi gerbang Q1 belum: judul tetap tersembunyi');
  await quest(A, 'gala');
  c = await chap(A, 'malam_chafik');
  ok(!c.hidden && c.open && c.title === 'Malam Sebelum Chafik Lahir', 'Q1 tamat: Bab II terbuka');
  ok((await chap(A, 'kedai_kopi')).hidden && (await chap(A, 'surat_andry')).hidden && (await chap(A, 'tujuh_pulau')).hidden, 'bab lain tetap tersembunyi');

  // --- Bab II --------------------------------------------------------------------------------
  const k0 = await keping(A);
  let r = await A.call('api_kisah', ['beli', 'malam_chafik']);
  ok(await keping(A) === k0 - 1250 && r.kisah.chapters[1].owned && r.kisah.chapters[1].step === 1, 'beli Bab II 1.250');
  await H.expectError(() => A.call('api_kisah', ['beli', 'malam_chafik']), /sudah kamu miliki/);
  await H.expectError(() => A.call('api_kedai', ['beli', 'lunas_itiak']), /tidak dijual/);
  await H.expectError(() => A.call('api_kedai', ['beli', 'jejak_itiak']), /Malam Sebelum Chafik Lahir/);
  await at(A, 'joungjava'); await jam(12);
  await H.expectError(() => A.call('api_kisah', ['dengar', 'malam_chafik']), /malam/);
  await jam(21);
  await at(A, 'skitraw');
  await H.expectError(() => A.call('api_kisah', ['dengar', 'malam_chafik']), /Joungjava/);
  await at(A, 'joungjava');
  r = await A.call('api_kisah', ['dengar', 'malam_chafik']);
  ok(r.scene === 'cerita' && (await prog(A, 'malam_chafik')).step === 2, 'Karto bercerita');
  // langkah 2: kapal hitam di selat
  await sail(A, 'skitraw');
  await jam(12);
  await H.expectError(() => A.call('api_kisah', ['aksi', 'malam_chafik', 'lewat']), /malam/);
  await jam(22);
  await H.sql(`update game.ks_progress set data = data || '{"last":"bjorneo"}' where player_id = $1 and kisah = 'malam_chafik'`, [A.id]);
  await H.expectError(() => A.call('api_kisah', ['aksi', 'malam_chafik', 'lewat']), /Joungjava dan Skitraw/);
  await H.sql(`update game.ks_progress set data = data || '{"last":"joungjava"}' where player_id = $1 and kisah = 'malam_chafik'`, [A.id]);
  r = await A.call('api_kisah', ['aksi', 'malam_chafik', 'kejar']);
  ok(r.scene === 'kejar' && (await one(`select city_id, destination_city_id d from game.player_location where player_id = $1`, [A.id])).city_id === 'joungjava', 'Kejar: kembali ke Joungjava tanpa denda');
  await sail(A, 'skitraw');
  r = await A.call('api_kisah', ['aksi', 'malam_chafik', 'lewat']);
  ok(r.scene === 'lewat' && r.kisah.chapters[1].lewat === true, 'Biarkan Lewat');
  await jam(12);                                     // tiba siang: gagal, 'lewat' dihapus
  await arrive(A, 'skitraw');
  ok((await prog(A, 'malam_chafik')).step === 2 && !(await prog(A, 'malam_chafik')).data.lewat, 'tiba siang: belum lolos');
  await jam(22); await arrive(A, 'joungjava'); await sail(A, 'skitraw');
  await A.call('api_kisah', ['aksi', 'malam_chafik', 'lewat']);
  await arrive(A, 'skitraw');
  ok((await prog(A, 'malam_chafik')).step === 3, 'tiba malam setelah Biarkan Lewat: langkah 3');
  // langkah 3: teka-teki Uni Ros
  await at(A, 'bjorneo');
  await H.expectError(() => A.call('api_kisah', ['jawab', 'malam_chafik', 'gelang']), /Skitraw/);
  await at(A, 'skitraw');
  r = await A.call('api_kisah', ['jawab', 'malam_chafik', 'Cincin']);
  ok(r.benar === false && r.waitMs === 20000, 'jawaban salah: tunggu 20 detik');
  await H.expectError(() => A.call('api_kisah', ['jawab', 'malam_chafik', 'gelang']), /Tunggu/);
  await wait0(A, 'malam_chafik');
  r = await A.call('api_kisah', ['jawab', 'malam_chafik', ' Gelang! ']);
  ok(r.benar === true && (await prog(A, 'malam_chafik')).step === 4, 'gelang benar');
  // langkah 4: Sambut Fajar
  await jam(12);
  await H.expectError(() => A.call('api_kisah', ['aksi', 'malam_chafik', 'fajar']), /fajar/);
  await jam(5);
  await H.sql(`delete from game.inventory where player_id = $1`, [A.id]);
  r = await A.call('api_kisah', ['aksi', 'malam_chafik', 'fajar']);
  ok(r.scene === 'tamat' && r.reward === 'lunas_itiak' && r.kosong === true && r.kisah.chapters[1].done, 'Bab II tamat, palka kosong -> baris tambahan');
  ok(r.kedai.items.find(i => i.id === 'lunas_itiak').qty === 1 && !r.kedai.items.find(i => i.id === 'jejak_itiak').locked, 'Lunas Itiak Pulang gratis, Barisan Itiak Pulang terbuka');
  await H.expectError(() => A.call('api_kisah', ['aksi', 'malam_chafik', 'fajar']), /tamat/);
  await H.expectError(() => B.call('api_kedai', ['beli', 'jejak_itiak']), /Malam Sebelum Chafik Lahir/);
  r = await A.call('api_kedai', ['beli', 'jejak_itiak']);

  // --- Bab III -------------------------------------------------------------------------------
  await H.expectError(() => A.call('api_kisah', ['beli', 'kedai_kopi']), /belum bisa/);
  await quest(A, 'cocoepan');
  await A.call('api_kisah', ['beli', 'kedai_kopi']);
  await at(A, 'joungjava'); await jam(10);
  await H.expectError(() => A.call('api_kisah', ['dengar', 'kedai_kopi']), /sore/);
  await jam(17);
  r = await A.call('api_kisah', ['dengar', 'kedai_kopi']);
  ok(r.scene === 'cerita' && (await prog(A, 'kedai_kopi')).step === 2, 'coco epan bercerita');
  await jam(12); await arrive(A, 'gading_island');
  ok((await prog(A, 'kedai_kopi')).step === 2, 'Gading siang: belum');
  await jam(5); await arrive(A, 'gading_island');
  ok((await prog(A, 'kedai_kopi')).step === 3, 'Gading saat fajar: Tatakan Nansy');
  await at(A, 'bjorneo');
  await H.expectError(() => A.call('api_kisah', ['jawab', 'kedai_kopi', 'nama']), /Joungjava/);
  await at(A, 'joungjava');
  r = await A.call('api_kisah', ['jawab', 'kedai_kopi', 'kopi']);
  ok(r.benar === false, 'salah');
  await wait0(A, 'kedai_kopi');
  r = await A.call('api_kisah', ['jawab', 'kedai_kopi', 'Nama']);
  ok(r.benar === true && (await prog(A, 'kedai_kopi')).step === 4, 'nama benar');
  await at(A, 'joungjava'); await jam(8);
  await H.expectError(() => A.call('api_kisah', ['aksi', 'kedai_kopi', 'cangkir']), /laut lepas/);
  await H.sql(`update game.ks_progress set data = data || '{"last":"joungjava"}' where player_id = $1 and kisah = 'kedai_kopi'`, [A.id]);
  await sail(A, 'gading_island');
  await H.expectError(() => A.call('api_kisah', ['aksi', 'kedai_kopi', 'cangkir']), /senja/);
  await jam(18);
  r = await A.call('api_kisah', ['aksi', 'kedai_kopi', 'cangkir']);
  ok(r.reward === 'layar_karung' && r.kedai.items.find(i => i.id === 'layar_karung').qty === 1 && !r.kedai.items.find(i => i.id === 'datang_senja').locked, 'Bab III tamat: Layar Karung Kopi + Aroma Kedai Senja');

  // --- Bab IV --------------------------------------------------------------------------------
  await quest(A, 'tigasilang');
  await A.call('api_kisah', ['beli', 'surat_andry']);
  await at(A, 'toogood'); await jam(22);
  await A.call('api_kisah', ['dengar', 'surat_andry']);
  await at(A, 'marie_regal'); await jam(12);
  await H.expectError(() => A.call('api_kisah', ['aksi', 'surat_andry', 'kirim']), /fajar/);
  await jam(5);
  await A.call('api_kisah', ['aksi', 'surat_andry', 'kirim']);
  ok((await prog(A, 'surat_andry')).step === 3, 'pelikan berangkat dan pulang');
  await at(A, 'toogood'); await jam(22);
  await H.expectError(() => A.call('api_kisah', ['sandi', 'surat_andry', 'gagal']), /belum terbaca/);
  await A.call('api_kisah', ['sandi', 'surat_andry', 'ok']);
  ok((await prog(A, 'surat_andry')).step === 4, 'Sandi Pelikan terbaca');
  // Titik Buta terbuka hanya malam & hanya langkah 4
  ok((await one(`select game.city_open($1, 'titik_buta') o`, [A.id])).o === true && (await one(`select game.player_unlocks($1) u`, [A.id])).u.includes('titik_buta'), 'Titik Buta terbuka malam langkah 4');
  await jam(12);
  ok((await one(`select game.city_open($1, 'titik_buta') o`, [A.id])).o === false, 'Titik Buta tertutup siang');
  await jam(23); await at(A, 'bjorneo');
  await H.expectError(() => A.call('api_kisah', ['aksi', 'surat_andry', 'lentera']), /Titik Buta/);
  await at(A, 'titik_buta');
  r = await A.call('api_kisah', ['aksi', 'surat_andry', 'lentera']);
  ok(r.reward === 'haluan_pelikan' && !r.kedai.items.find(i => i.id === 'lambang_segel').locked, 'Bab IV tamat: Lentera Pelikan + Segel Lilin Pelikan');
  ok((await one(`select game.city_open($1, 'titik_buta') o`, [A.id])).o === false, 'Titik Buta tertutup lagi setelah tamat');

  // --- Bab V ---------------------------------------------------------------------------------
  await H.expectError(() => A.call('api_kisah', ['beli', 'tujuh_pulau']), /belum bisa/);
  await quest(A, 'duatangan');
  await H.sql(`delete from game.ks_progress where player_id = $1 and kisah = 'kapal_tanpa_awak'`, [A.id]);
  await A.call('api_kisah', ['beli', 'tujuh_pulau']);
  await at(A, 'sunda_empire'); await jam(12);
  await H.expectError(() => A.call('api_kisah', ['dengar', 'tujuh_pulau']), /malam/);
  await jam(21);
  await A.call('api_kisah', ['dengar', 'tujuh_pulau']);
  await at(A, 'toogood');
  await H.expectError(() => A.call('api_kisah', ['aksi', 'tujuh_pulau', 'singgah']), /pustaka/);
  for (const city of ['joungjava', 'bjorneo']) { await at(A, city); r = await A.call('api_kisah', ['aksi', 'tujuh_pulau', 'singgah']); }
  await H.expectError(() => A.call('api_kisah', ['aksi', 'tujuh_pulau', 'singgah']), /sudah kau lihat/);
  ok((await prog(A, 'tujuh_pulau')).step === 2 && r.pulau.length === 2, 'dua pustaka');
  await at(A, 'ikn'); await A.call('api_kisah', ['aksi', 'tujuh_pulau', 'singgah']);
  ok((await prog(A, 'tujuh_pulau')).step === 3, 'tiga pustaka -> langkah 3');
  await at(A, 'toogood');
  r = await A.call('api_kisah', ['jawab', 'tujuh_pulau', 'peta']);
  ok(r.benar === false, 'salah');
  await wait0(A, 'tujuh_pulau');
  r = await A.call('api_kisah', ['jawab', 'tujuh_pulau', 'Kampung Halaman']);
  ok(r.benar === true && (await prog(A, 'tujuh_pulau')).step === 4, 'kampung halaman diterima');
  await jam(12); await sail(A, 'ikn');
  await H.expectError(() => A.call('api_kisah', ['aksi', 'tujuh_pulau', 'hitung']), /fajar/);
  await jam(6);
  await at(A, 'ikn');
  await H.expectError(() => A.call('api_kisah', ['aksi', 'tujuh_pulau', 'hitung']), /laut lepas/);
  await sail(A, 'ikn');
  r = await A.call('api_kisah', ['aksi', 'tujuh_pulau', 'hitung']);
  ok(r.reward === 'aura_tujuh_pulau' && r.kedai.items.find(i => i.id === 'aura_tujuh_pulau').qty === 1 && !r.kedai.items.find(i => i.id === 'panji_delapan').locked, 'Bab V tamat');

  // --- Set & Kesaktian Penuh -----------------------------------------------------------------
  await A.call('api_kedai', ['beli', 'datang_senja']); await A.call('api_kedai', ['beli', 'lambang_segel']); await A.call('api_kedai', ['beli', 'panji_delapan']);
  for (const id of ['lunas_itiak', 'layar_karung', 'haluan_pelikan', 'aura_tujuh_pulau']) await A.call('api_kedai', ['pasang', id]);
  let v = (await one(`select game.kd_visual($1) v`, [A.id])).v;
  ok(v.sakti.includes('perintis_pulang') && !v.sakti.includes('perintis_penuh'), '4 inti: Kesaktian Set, belum Penuh');
  for (const id of ['jejak_itiak', 'datang_senja', 'lambang_segel']) await A.call('api_kedai', ['pasang', id]);
  v = (await one(`select game.kd_visual($1) v`, [A.id])).v;
  ok(!v.sakti.includes('perintis_penuh'), '7 dari 8: belum Penuh');
  await A.call('api_kedai', ['pasang', 'panji_delapan']);
  v = (await one(`select game.kd_visual($1) v`, [A.id])).v;
  ok(v.sakti.includes('perintis_penuh') && v.sakti.includes('perintis_pulang'), '8 dari 8: Nama di Air');
  await A.call('api_kedai', ['pasang', 'jejak_itiak']);
  ok((await H.sql(`select 1`)).length === 1, 'sanity');
  ok((await one(`select game.kd_set_name('perintis_pulang') n`)).n === 'Set Perintis Pulang' && (await one(`select game.kd_set_name('badai_petir') n`)).n === 'Set Badai Petir', 'nama set (bungkus aman)');
  ok(!((await B.call('api_kisah', ['status'])).kisah.chapters.find(c => c.id === 'tujuh_pulau')).owned, 'pemain lain tetap terkunci');

  console.log('0115-kisah-perintis-pulang OK');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
