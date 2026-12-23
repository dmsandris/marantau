// Server Mahjong (deploy/selfhost/mj/ruang.js) dirangkai dengan database asli: satu ronde penuh dengan jam tiruan dan
// benih tetap, lalu kasus jendela klaim, salah panggil, pesan basi, gagal simpan. Tanpa jaringan, tanpa acak, tanpa menunggu.
const path = require('path');
const MJ = path.join(__dirname, '..', 'deploy', 'selfhost', 'mj');
const { Ruang, dekDari, segelDari, TENGGANG } = require(path.join(MJ, 'ruang'));
const Bot = require(path.join(MJ, 'core', 'bot'));
const T = require(path.join(MJ, 'core', 'tangan'));
const Tiket = require(path.join(MJ, 'tiket'));
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const soket = () => { const s = { pesan: [], tutup: null, send(x) { s.pesan.push(JSON.parse(x)); }, close(k) { s.tutup = k; },
  akhir() { return s.pesan.filter((m) => m.t === 's').pop(); } }; return s; };

(async () => {
  const H = await require('./harness').create();
  const one = async (q, p) => (await H.sql(q, p || []))[0];
  await H.sql(`select game.cfg_set('KasinoJedaMs', '0'), game.cfg_set('KasinoOpen', '1'), game.cfg_set('KasinoOpenMahjong', '1'), game.cfg_set('KasinoMjTangan', '5')`);
  await H.sql(`select set_config('app.mj_tiket_secret', 'rahasia-uji', false)`);
  const mk = async (u, n) => { const x = await H.user(u); await x.call('api_createCharacter', [n, 'merchant']);
    await H.sql(`update game.player_location set city_id = 'paradiso', destination_city_id = null, depart_at = null, arrive_at = null, pending_encounter = null where player_id = $1`, [x.id]);
    await H.sql(`update game.players set gold = 1000000, bank_balance = 0, debt_balance = 0 where player_id = $1`, [x.id]); return x; };
  const A = await mk('sv_ana', 'Kapten Ana'), B = await mk('sv_budi', 'Kapten Budi');
  const gold = async (u) => Number((await one(`select gold from game.players where player_id = $1`, [u.id])).gold);

  const meja = (await A.call('api_mahjong', ['duduk', 'perunggu', 'pemula'])).mj.saya.meja;
  await B.call('api_mahjong', ['duduk', 'perunggu', 'pemula']);
  await H.sql(`update game.kasino_mj_meja set mulai_pada = now() - interval '1 second' where id = $1`, [meja]);
  const hb = async (aktif) => (await one(`select game.ks_mj_heartbeat('s1', $1::bigint[]) h`, [aktif])).h;
  ok((await hb([])).mulai[0] === meja, 'meja dijemput');

  let nomor = 0, gagalSekali = true;
  const db = {
    simpan: async (id, no, isi) => {
      if (gagalSekali) { gagalSekali = false; throw new Error('database putus sebentar'); }
      return (await one(`select game.ks_mj_simpan($1, 's1', $2, $3::jsonb) r`, [id, no, JSON.stringify(isi)])).r;
    },
    lepas: async (id) => (await one(`select game.ks_mj_lepas($1, 's1') r`, [id])).r,
    tutup: async () => {}
  };
  const data = (await one(`select game.ks_mj_ambil($1, 's1') d`, [meja])).d;
  const r = new Ruang(data, { db, benih: () => 'uji-' + (++nomor) });

  // Ana bermain lewat pesan seperti klien sungguhan; Budi tidak pernah menekan apa pun.
  const tk = (await A.call('api_mahjong', ['tiket'])).tiket;
  const cek = Tiket.periksa('rahasia-uji', tk, Date.now());
  ok(cek.ok && cek.meja === meja && r.kursiDariPid(cek.pid) === 0, 'tiket dari database diterima server');
  const wa = soket(), wb = soket();
  let now = 1000000;
  r.sambung(0, wa, now); r.sambung(1, wb, now);

  let dibaca = 0, bocor = 0, langkah = 0, budiKeluarPada = null;
  while (!r.selesai) {
    now += 250;
    r.tick(now);
    if (r.janji) { await r.janji; r.janji = null; }
    // privasi: keadaan untuk Ana tidak pernah memuat ubin lawan
    for (; dibaca < wa.pesan.length; dibaca++) {
      const m = wa.pesan[dibaca];
      if (m.t !== 's' || !m.v) continue;
      if (m.v.kursi !== 0 || m.v.tembok !== undefined || (m.v.terbuka && m.v.fase !== 'selesai')) bocor++;
      if (m.v.meld.some((ms, k) => k !== 0 && m.v.fase !== 'selesai' && ms.some((x) => x.tutup && x.u !== undefined))) bocor++;
      if (m.benih && m.v.fase !== 'selesai') bocor++;
    }
    const s = wa.akhir();
    if (s && s.fase === 'main' && s.n === r.n && s.v.pilihan.length) {
      const x = Bot.pilih(s.v, 'cermat');
      if (x) r.aksi(0, s.n, x, now);
    }
    if (budiKeluarPada === null && r.kursi[1].bandar) budiKeluarPada = r.no;
    ok(++langkah < 40000, 'ronde tidak selesai');
  }
  ok(!bocor, 'ubin lawan bocor ke klien');
  ok(r.alasan === 'ronde selesai', 'ronde habis: ' + r.alasan);
  const tangan = await H.sql(`select * from game.kasino_mj_tangan where meja = $1 order by no`, [meja]);
  ok(tangan.length === 5 && !gagalSekali, 'lima tangan tersimpan walau sekali gagal simpan');
  ok(budiKeluarPada === 3 && wb.tutup === 4005, 'kapten diam tiga tangan dikeluarkan: ' + budiKeluarPada);
  for (const t of tangan) ok(segelDari(t.benih, dekDari(t.benih)) === t.segel, 'segel cocok dengan benih tangan ' + t.no);
  ok(wa.pesan.some((m) => m.t === 's' && m.ev.some((e) => e.e === 'buang')) && wa.pesan.some((m) => m.t === 'tutup'), 'kejadian dan penutup terkirim');

  // uang: perubahan gold tiap kapten sama dengan jumlah perubahan kursinya
  const delta = (u, k) => tangan.filter((t) => t.pids[k] === u.id).reduce((s, t) => s + Number(t.delta[k]), 0);
  ok(await gold(A) === 1000000 + delta(A, 0), 'gold Ana = awal + hasil kursinya');
  ok(await gold(B) === 1000000 + delta(B, 1), 'gold Budi = awal + hasil kursinya');
  for (const t of tangan) ok(t.delta.reduce((s, x) => s + Number(x), 0) + Number(t.rake) === 0, 'gold kekal pada tangan ' + t.no);
  ok((await one(`select count(*)::int c from game.kasino_round where game_type = 'mahjong' and status = 'pending'`)).c === 0, 'tidak ada uang menggantung');

  // ---------- jendela klaim, salah panggil, pesan basi (meja Mahir, tanpa database) ----------
  const isi = (jenis) => ({ id: 9, level: 'perunggu', jenis, setor: 10000, nilai: 10, rake: 0.03, tangan: 0, jumlah: 8, detik: 5, jeda: 1, gaya: 'cermat',
    kursi: [0, 1, 2, 3].map((k) => ({ k, pid: 'p' + k, bandar: false, nama: 'K' + k, tumpuk: 10000, pergi: false })) });
  const dbUji = { lepas: async () => ({ ok: true, selesai: false, kursi: isi('mahir').kursi }) };
  const m = new Ruang(isi('mahir'), { db: dbUji, benih: () => 'mahir-1' });
  const w = [soket(), soket(), soket(), soket()];
  let t = 5000;
  w.forEach((s, k) => m.sambung(k, s, t));
  m.tick(t); t += 3000; m.tick(t); await m.janji;
  ok(m.fase === 'main' && m.S.fase === 'giliran' && m.S.giliran === 0, 'tangan mulai, giliran bandar ronde');
  const n0 = m.n;
  ok(m.aksi(1, n0, { a: 'buang', u: m.S.tutup[1][0] }, t) === false, 'bukan gilirannya');
  ok(m.aksi(0, n0 - 1, { a: 'buang', u: m.S.tutup[0][0] }, t) === false, 'pesan untuk jendela lama diabaikan');
  const u = m.S.tutup[0].find((x) => x !== 34);
  ok(m.aksi(0, n0, { a: 'buang', u }, t) === true && m.S.fase === 'klaim', 'buangan membuka jendela klaim');
  ok(w[2].akhir().sisaMs === 5000, 'semua melihat hitung mundur yang sama');
  m.tick(t + 900);
  ok(m.S.fase === 'klaim', 'jeda seragam: belum lanjut sebelum 1 detik walau tak ada yang bisa klaim');
  const tak = [1, 2, 3].find((k) => !T.pilihan(m.S, k).length);
  ok(tak !== undefined, 'ada kursi yang tidak bisa klaim');
  const sebelum = m.S.tumpuk[tak];
  ok(m.aksi(tak, m.n, { a: 'hu' }, t + 500) === true, 'salah panggil diterima sebagai aksi');
  ok(m.S.tumpuk[tak] === sebelum - 150 && m.kursi[tak].salah === 1, 'salah panggil membayar 5 poin ke tiap lawan');
  ok(w[0].akhir().ev.some((e) => e.e === 'salah' && e.k === tak), 'semua diberi tahu');
  ok(m.aksi(tak, m.n, { a: 'pung' }, t + 600) === false, 'sekali per jendela');
  t += 5000 + TENGGANG + 100; m.tick(t);
  ok(m.S.fase === 'giliran' && m.S.giliran === 1, 'jendela ditutup, giliran berikutnya');
  // kapten berdiri: kursinya dimainkan otomatis dan tombolnya tidak berlaku
  m.pergi([1]);
  ok(m.aksi(1, m.n, { a: 'buang', u: m.S.tutup[1][0] }, t) === false, 'kursi yang pergi tidak bisa digerakkan lagi');
  t += 1200; m.tick(t);
  ok(m.S.buangan.length === 2, 'dimainkan otomatis');
  // ucapan cepat dibatasi
  ok(m.ucap(2, 1, t) === true && m.ucap(2, 1, t + 500) === false && m.ucap(2, 99, t + 9000) === false, 'ucapan cepat dibatasi');
  console.log('OK 0211-mahjong-server');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
