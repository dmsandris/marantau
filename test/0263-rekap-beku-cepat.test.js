// Rekap Pelayaran 2026 · 0263: bagian A dibaca lebih ringan supaya pembekuan tidak melewati batas waktu API.
// Dijaga: hasil rekap_hitung_a sama persis dengan versi asli (0200) pada data yang sama, termasuk nama barang yang mengandung
// " of " / " for " dan baris yang mirip tapi bukan format dagang; rekap_hitung tetap gabungan A+B+C+D; migrasi aman diulang.
// Tanpa acak dan jam asli: semua ts dan cutoff eksplisit.
const fs = require('fs'), path = require('path');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const sql = (f) => fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', f), 'utf8');
(async () => {
  const H = await require('./harness').create();
  const q1 = async (s, p) => (await H.sql(s, p))[0];
  const A = await H.user('abuy'); await A.call('api_createCharacter', ['Kapten Abuy', 'merchant']);
  await H.sql('delete from game.player_log where player_id = $1', [A.id]);

  // fungsi asli dari 0200 dengan nama lain, sebagai pembanding
  const s = sql('0200-rekap-dasar.sql');
  const i = s.indexOf('create or replace function game.rekap_hitung_a(');
  await H.db.exec(s.slice(i, s.indexOf('end $$;', i) + 7).replace('game.rekap_hitung_a(', 'game.rekap_hitung_a_asli('));

  const kA = await q1(`select name from game.cities where city_id = 'sunda_empire'`);
  const kB = await q1(`select name from game.cities where city_id = 'bjorneo'`);
  const baris = [
    `Set sail from ${kA.name} toward ${kB.name}.`,
    `Set sail from ${kB.name} toward ${kA.name}.`,
    'Set sail from Negeri Antah Berantah toward Pulau Fiktif.',
    `Made landfall at ${kB.name}. Angin baik.`,
    `Made landfall at ${kA.name}. Kuli mengangkut peti. Sunyi.`,
    'Bought 10 units of Sugar for 500 gold.',
    'Bought 1 unit of Sugar for 60 gold.',
    'Sold 6 units of Sugar for 420 gold.',
    'Sold 1 unit of Spice Mix for 90 gold.',
    'Sold 3 units of Oil of Cloves for 33 gold.',
    'Sold 2 units of Rope for Rigging for 44 gold.',
    'Sold 4 units of Cup of Tea for 12 gold for 80 gold.',
    'Bought "Peta Harta Karun" for 777 gold.',
    'Sold 2x "Pedang Tua" for 300 gold.',
    'Sold 5 units of Sugar for 250 gold. (dibatalkan)',
    'Bought units of Sugar for 1 gold.',
    `Repaired the ship at ${kA.name} for 450 gold (Condition restored to 130).`,
    `Repaired the ship at ${kB.name} for 100 gold (Condition restored to 95.5).`,
    'Kapal ini tidak dikenali parser mana pun.',
  ];
  for (let n = 0; n < baris.length; n++) {
    await H.sql(`insert into game.player_log(player_id, game_day, ts, message) values ($1, 1, $2::timestamptz, $3)`,
      [A.id, `2026-10-${String(n + 1).padStart(2, '0')} 08:00:00+07`, baris[n]]);
  }
  const CUT = '2026-12-31 00:00:00+07';
  const fn = async (f) => (await q1(`select game.${f}($1, $2::timestamptz) r`, [A.id, CUT])).r;
  const asli = await fn('rekap_hitung_a_asli'), baru = await fn('rekap_hitung_a');
  assert(JSON.stringify(baru) === JSON.stringify(asli), 'hasil sama dengan 0200:\n' + JSON.stringify(baru) + '\n' + JSON.stringify(asli));
  assert(baru.dagang.jual.n === 5 && baru.dagang.jual.emas === 420 + 90 + 33 + 44 + 80, 'dagang terbaca: ' + JSON.stringify(baru.dagang.jual));
  const nama = baru.dagang.barangTeratas.map((x) => x.barang);
  assert(nama.includes('Oil of Cloves') && nama.includes('Rope for Rigging') && nama.includes('Cup of Tea for 12 gold'), 'nama barang utuh: ' + nama.join(' | '));

  const semua = await fn('rekap_hitung');
  const gabung = (await q1(`select game.rekap_hitung_a($1,$2::timestamptz) || game.rekap_hitung_b($1,$2::timestamptz)
    || game.rekap_hitung_c($1,$2::timestamptz) || game.rekap_hitung_d($1,$2::timestamptz) r`, [A.id, CUT])).r;
  assert(JSON.stringify(semua) === JSON.stringify(gabung), 'rekap_hitung = A+B+C+D');
  const hilang = (await q1(`select game.rekap_hitung('00000000-0000-0000-0000-000000000000'::uuid, $1::timestamptz) r`, [CUT])).r;
  assert(hilang.kosong === true, 'kapten tak dikenal: kosong');

  await H.db.exec(sql('0263-rekap-beku-cepat.sql'));
  assert(JSON.stringify(await fn('rekap_hitung')) === JSON.stringify(semua), 'migrasi aman diulang');
  console.log('OK 0263 rekap beku cepat');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
