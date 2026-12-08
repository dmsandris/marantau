// Panel Ops: Aliran dana (angka bertitik, jarahan pelayaran, Pacu Selat), Penjaga taruhan duel, dan indikator quest.
'use strict';
const ALIRAN = require('../deploy/selfhost/ops/aliran');
const EKO = require('../deploy/selfhost/ops/eko').Q;
const PJ = require('../deploy/selfhost/ops/penjaga');
const ok = (v, m) => { if (!v) throw new Error('assert: ' + m); };

(async () => {
  const H = await require('./harness').create();
  const A = await H.user('oi_ana'); await A.call('api_createCharacter', ['Kapten Ana', 'merchant']);
  const B = await H.user('oi_budi'); await B.call('api_createCharacter', ['Kapten Budi', 'merchant']);
  await H.sql(`delete from game.player_log`);

  // [pesan, kategori yang diharapkan, arah, gold]
  const KASUS = [
    ['Bengkel Zentul: reparasi blok mesin (100.000 gold).', null],
    ['Membayar jaminan 50.000 gold. Jendral Tedsky meletakkan kuasnya.', 'Setoran quest', -1, 50000],
    ['Pemerintah Moramora menghadiahkan 150.000 gold. Jaminan 50.000 gold di IKN hangus.', 'Hadiah quest dan lainnya', 1, 150000],
    ['SAGA PERTAMA SELESAI. Andry mengembalikan 150.000 gold; para gubernur menghadiahkan 500.000 gold.', 'Hadiah quest dan lainnya', 1, 650000],
    ['Made landfall at TooGood. Kapal musuh tenggelam dan kru menjarah 432 gold dari puing kapal.', 'Jarahan pertempuran laut', 1, 432],
    ['Made landfall at TooGood. Diterjang badai kecil (-75 gold untuk perbaikan darurat).', 'Perbaikan darurat badai', -1, 75],
    ['Made landfall at TooGood. Separuh muatan dan 983 gold hilang ke laut.', 'Hilang saat kapal tenggelam', -1, 983],
    ['Made landfall at TooGood. Kru sempat memancing di sela pelayaran dan menjual hasilnya (+10 gold).', 'Pancing di pelayaran', 1, 10],
    ['Made landfall at TooGood. Di kabinnya kau menemukan 30.000 gold milik galangan.', 'Hadiah di pelayaran', 1, 30000],
    ['"Dendam Gaul-Wash" lumpuh di gerbang benteng. Hadiah 30.000 gold.', null],
    ['Laksamana Tua Brandt membayar 120000 gold untuk perbekalan.', 'Hadiah quest dan lainnya', 1, 120000],
    ['felyx menimbang 2 karung Flores Bajawa untukmu (3200 gold).', 'Beli kopi felyx', -1, 3200],
    ['Lot Raja Minyak: 3 Oli Hitam for 9000 gold.', 'Beli lot Raja Minyak', -1, 9000],
    ['Membeli Pusaka Kompas (2500000 gold, emas ditimbang).', 'Pusaka dan buku langka', -1, 2500000],
    ['Jejak gunung: bab 24 selesai (+300000 gold).', 'Saga 5 Jejak Gunung', 1, 300000],
    ['Stored 5 Rempah at the warehouse (fee: 12.5 gold).', 'Biaya titip gudang', -1, 12.5],
  ];
  for (const [pesan] of KASUS) await H.sql(`insert into game.player_log(player_id, game_day, message) values ($1, 1, $2)`, [A.id, pesan]);
  await H.sql(`insert into game.ps_kas(player_id, delta, jenis) values ($1, -100000, 'reparasi'), ($1, 40000, 'adu_pot')`, [A.id]);

  const kat = await H.sql(ALIRAN.Q.kategori, [null]);
  const harap = new Map();
  for (const [, k, arah, g] of KASUS) if (k) { const e = harap.get(k) || { arah, g: 0 }; e.g += g; harap.set(k, e); }
  harap.set('Bengkel Pacu', { arah: -1, g: 100000 });
  harap.set('Pot Adu Pacu', { arah: 1, g: 40000 });
  for (const [k, e] of harap) {
    const r = kat.find(x => x.kat === k);
    ok(r && r.arah === e.arah && r.gold === e.g, `aliran ${k}: harap ${e.arah}/${e.g}, dapat ${r ? r.arah + '/' + r.gold : 'tidak ada'}`);
  }
  ok(kat.length === harap.size, 'aliran: tidak ada kategori tambahan (ringkasan ganda & log Zentul dilewati): ' + kat.map(r => r.kat).join(', '));
  for (const q of ['kapten', 'matriks', 'harian']) ok((await H.sql(ALIRAN.Q[q], [24])).length > 0, 'aliran ' + q);

  // Penjaga: taruhan duel
  const duel = (stake, winner, st) => H.sql(
    `insert into game.mp_duels(id, kind, stake, status, a_id, b_id, winner, stake_done, st, ended, created, fa, fb)
     values (gen_random_uuid()::text, 'lambung', $1, 'done', $2, $3, $4, true, $5::jsonb, (extract(epoch from now()) * 1000)::bigint, 0, '{}', '{}')`,
    [stake, A.id, B.id, winner, st]);
  await duel(1000000, 'b', '{}');
  await duel(1000000, 'a', '{"stakeWin":"b"}'); // taruhan diputus lebih dulu untuk b
  await duel(500000, 'a', '{"stakeWin":"draw"}'); // taruhan kembali, tidak dihitung
  const alir = await H.sql(PJ.Q.duel, [24]);
  ok(alir.length === 1 && alir[0].dari_u === 'oi_ana' && alir[0].ke_u === 'oi_budi' && alir[0].jumlah === 2000000 && alir[0].balik === 0, 'penjaga: aliran duel ' + JSON.stringify(alir));
  const kosong = { pemain: [], akt: [], aliran: [], transfer: [], dadu: [], bursa: [], kekayaan: new Map(), jendela: 24 };
  const t = PJ.nilai({ ...kosong, duel: alir }).temuan;
  ok(t.length === 2 && t.every(f => f.tanda[0].kode === 'duel_alir' && f.skor === 3), 'penjaga: dua kapten ditandai');
  ok(PJ.nilai({ ...kosong, duel: [{ ...alir[0], balik: 500000 }] }).temuan.length === 0, 'penjaga: aliran dua arah tidak ditandai');

  // Indikator quest: Nansy & Raja Minyak
  await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 'nansy', 6, '{}'), ($1, 'rm', 2, '{}')`, [A.id]);
  const ringkas = await H.sql(EKO.questRingkas);
  ok(ringkas.find(r => r.no === 97).tamat === 1 && ringkas.find(r => r.no === 98).berjalan === 1, 'quest ringkas nansy & rm');
  const orang = (await H.sql(EKO.questPemain)).find(r => r.pemain === 'Kapten Ana');
  ok(/Peti Nansy tamat/.test(orang.sampingan) && /Raja Minyak 2\/6/.test(orang.sampingan), 'quest pemain: ' + orang.sampingan);
  ok(Array.isArray(await H.sql(EKO.arus)), 'ekonomi arus jalan');

  console.log('0146 ops indikator: semua lulus');
  process.exit(0);
})().catch((e) => { console.error('GAGAL:', e && e.message || e); process.exit(1); });
