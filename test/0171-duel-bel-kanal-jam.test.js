// Duel Lambung: bel server langsung menarik keadaan terbaru, kanal realtime dibuka sebelum Pertarungan Terakhir,
// dan selisih jam klien-server tidak ikut bergeser oleh jawaban yang tertahan.
// Menjalankan fungsi asli dari web/src/DuelLambung.html dengan jam dan jaringan tiruan (tanpa acak, tanpa jam sungguhan).
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const dir = path.join(__dirname, '..', 'web', 'src');
const src = fs.readFileSync(path.join(dir, 'DuelLambung.html'), 'utf8');
const js = fs.readFileSync(path.join(dir, 'JavaScript.html'), 'utf8');

function ambilFungsi(nama) {
  const awal = src.indexOf('\n  function ' + nama + '(');
  assert.ok(awal >= 0, 'fungsi ' + nama + ' tidak ditemukan');
  const akhir = src.indexOf('\n  }\n', awal);
  assert.ok(akhir > awal, 'akhir fungsi ' + nama + ' tidak ditemukan');
  return src.slice(awal, akhir + 5);
}

function dunia(opsi) {
  opsi = opsi || {};
  const jam = { t: 100000 }, panggilan = [], dipakai = [], kanal = [], dilepas = [], diterima = [];
  const MTSB = {
    channel: nama => {
      const k = { nama, handlers: {}, status: null, kirim: [] };
      k.on = (tipe, f, cb) => { k.handlers[f.event] = cb; return k; };
      k.subscribe = cb => { k.cb = cb; return k; };
      k.send = m => k.kirim.push(m);
      kanal.push(k); return k;
    },
    removeChannel: k => dilepas.push(k)
  };
  if (opsi.auth) MTSB.realtime = { setAuth: () => Promise.resolve() };
  const ctx = {
    L: { open: true, v: { id: 'd1', status: 'active', round: 1, lb: { locked: false } }, F: null, ch: null, sk: [], skew: null, bellAt: 0, endShown: false },
    window: { MTSB }, MTSB,
    Date: { now: () => jam.t },
    rpc: (nama, args, ok, gagal) => panggilan.push({ nama, args, ok, gagal }),
    apply: x => dipakai.push(x), recv: m => diterima.push(m), console,
    $: () => ({ classList: { add() {} } }), measure() {}, flashBanner() {}, sfx() {}
  };
  vm.createContext(ctx);
  vm.runInContext('var pollAt = 0, pollNo = 0, pollLast = 0;' +
    ['poll', 'bell', 'syncSkew', 'warmChannel', 'dropChannel', 'startFinal'].map(ambilFungsi).join(''), ctx);
  return { ctx, MTSB, panggilan, dipakai, kanal, dilepas, diterima, maju: ms => { jam.t += ms; } };
}

// 1. bel duel: tanya sekarang juga, walau putaran 1,2 detik belum tiba dan ada permintaan yang masih jalan
{
  const d = dunia();
  d.ctx.poll();
  assert.strictEqual(d.panggilan.length, 1);
  d.maju(300); d.ctx.poll();
  assert.strictEqual(d.panggilan.length, 1, 'tanpa bel, permintaan yang sedang jalan ditunggu');
  d.ctx.bell({ duelId: 'd1', status: 'active', round: 1 });
  assert.strictEqual(d.panggilan.length, 2, 'bel: tanya lagi sekarang (yang lama mungkin dibaca sebelum perubahan)');
  assert.strictEqual(d.panggilan[1].nama, 'api_mpDuelState');
  d.maju(100); d.ctx.bell({ duelId: 'd1' });
  assert.strictEqual(d.panggilan.length, 2, 'dua bel dalam 250 ms cukup satu pertanyaan');
  d.maju(300); d.ctx.bell({ duelId: 'd1' });
  assert.strictEqual(d.panggilan.length, 3, 'bel sesudah jeda ditanggapi lagi');
  // jawaban lama yang menyusul tidak melepas permintaan terbaru, jawaban terbaru dipakai
  d.panggilan[1].ok({ id: 'd1', t: 1 });
  d.ctx.poll();
  assert.strictEqual(d.panggilan.length, 3, 'permintaan terbaru masih jalan');
  d.panggilan[2].ok({ id: 'd1', t: 2 });
  assert.strictEqual(d.dipakai.length, 2);
  d.ctx.poll();
  assert.strictEqual(d.panggilan.length, 4, 'sesudah jawaban terbaru, poll biasa jalan lagi');
}

// 2. bel yang tidak berlaku: duel lain, duel tertutup/selesai
{
  let d = dunia();
  d.ctx.bell({ duelId: 'duel-lain' });
  assert.strictEqual(d.panggilan.length, 0, 'bel duel lain diabaikan');
  d.ctx.L.open = false; d.ctx.bell({ duelId: 'd1' });
  assert.strictEqual(d.panggilan.length, 0, 'layar duel tertutup: tidak bertanya');
  d = dunia(); d.ctx.L.v.status = 'done'; d.ctx.bell({ duelId: 'd1' });
  assert.strictEqual(d.panggilan.length, 0, 'duel selesai: tidak bertanya');
  d = dunia(); d.ctx.L.v.status = 'invited'; d.ctx.bell();
  assert.strictEqual(d.panggilan.length, 1, 'undangan: bel mempercepat jawaban lawan (tanpa payload pun tetap tanya)');
}

// 3. saat Pertarungan Terakhir jalan: poll biasa jarang (tetap, bukan acak), bel tetap langsung
{
  const d = dunia();
  d.ctx.L.F = { started: true };
  d.ctx.poll(); d.panggilan[0].ok({ id: 'd1' });
  d.maju(1200); d.ctx.poll();
  assert.strictEqual(d.panggilan.length, 1, 'fase realtime: tidak tanya tiap 1,2 detik');
  d.maju(2300); d.ctx.poll();
  assert.strictEqual(d.panggilan.length, 1, 'masih di bawah 3,6 detik');
  d.maju(200); d.ctx.poll();
  assert.strictEqual(d.panggilan.length, 2, 'lewat 3,6 detik: tanya lagi, pasti, tanpa undian');
  d.panggilan[1].ok({ id: 'd1' });
  d.maju(100); d.ctx.bell({ duelId: 'd1' });
  assert.strictEqual(d.panggilan.length, 3, 'bel tetap langsung di fase realtime');
}

// 4. selisih jam: jawaban tertahan tidak menggeser, sampel terkecil dipakai, geser pelan
{
  const d = dunia();
  const s = x => { d.ctx.syncSkew(x); return d.ctx.L.skew; };
  assert.strictEqual(s(300), 300, 'sampel pertama dipakai apa adanya');
  assert.strictEqual(s(80), 220, 'sampel lebih kecil menarik turun, maks 80 ms per jawaban');
  assert.strictEqual(s(5000), 140, 'jawaban tertahan 5 detik tidak mendorong naik');
  assert.strictEqual(s(4000), 80);
  assert.strictEqual(s(6000), 80, 'tetap di sampel terkecil');
  for (let i = 0; i < 4; i++) s(2000);
  assert.strictEqual(d.ctx.L.skew, 80, 'sampel terkecil masih ada di 8 jawaban terakhir');
  assert.strictEqual(s(2000), 160, 'sampel kecil sudah keluar dari 8 terakhir: naik pelan, 80 ms per jawaban');
  assert.strictEqual(s(2000), 240);
  assert.strictEqual(s(2000), 320);
  for (let i = 0; i < 30; i++) s(2000);
  assert.strictEqual(d.ctx.L.skew, 2000, 'akhirnya mengikuti selisih sebenarnya');
}

// 5. kanal realtime dibuka sejak duel aktif, satu per duel, dipakai ulang saat fase akhir
{
  const d = dunia();
  d.ctx.warmChannel();
  assert.strictEqual(d.kanal.length, 1, 'kanal dibuka begitu duel aktif');
  assert.strictEqual(d.kanal[0].nama, 'duel:d1');
  d.ctx.warmChannel(); d.ctx.warmChannel();
  assert.strictEqual(d.kanal.length, 1, 'tidak dibuka dobel');
  assert.ok(d.kanal[0].cb, 'sudah berlangganan');
  assert.strictEqual(d.ctx.L.ch.live, false, 'belum tersambung sampai SUBSCRIBED');
  d.kanal[0].handlers.m({ payload: { k: 'st', from: 'b' } });
  assert.strictEqual(d.diterima.length, 0, 'sebelum fase akhir, pesan kanal diabaikan');

  d.kanal[0].cb('SUBSCRIBED');
  assert.strictEqual(d.ctx.L.ch.live, true);
  // fase akhir mulai: memakai kanal yang sama, tidak membuka baru
  d.ctx.L.v = { id: 'd1', status: 'active', lb: { st: { a: { hull: 10 }, b: { hull: 10 }, w: 0 }, finalTs: 1, finalEnd: 2 } };
  d.ctx.L.me = 'a'; d.ctx.L.fo = 'b'; d.ctx.L.show = {};
  d.ctx.startFinal();
  assert.strictEqual(d.kanal.length, 1, 'fase akhir tidak membuka kanal baru');
  assert.strictEqual(d.ctx.L.F.chan, d.kanal[0]);
  assert.strictEqual(d.ctx.L.F.live, true, 'langsung live karena kanal sudah hangat');
  d.kanal[0].handlers.m({ payload: { k: 'st', from: 'b' } });
  assert.strictEqual(d.diterima.length, 1, 'sesudah fase akhir mulai, pesan diteruskan');
  d.kanal[0].cb('CHANNEL_ERROR');
  assert.strictEqual(d.ctx.L.F.live, false, 'kanal putus: kembali ke relay RPC');
  d.kanal[0].cb('SUBSCRIBED');
  assert.strictEqual(d.ctx.L.F.live, true);

  d.ctx.dropChannel();
  assert.deepStrictEqual(d.dilepas, [d.kanal[0]], 'ditutup saat duel ditutup');
  assert.strictEqual(d.ctx.L.ch, null);
}

// 6. kanal: hanya saat duel aktif; duel lain mengganti kanal lama; dengan setAuth asinkron tetap berlangganan
const tick = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };
(async () => {
  let d = dunia();
  d.ctx.L.v.status = 'invited'; d.ctx.warmChannel();
  assert.strictEqual(d.kanal.length, 0, 'undangan belum aktif: belum ada izin kanal');

  d = dunia();
  d.ctx.warmChannel();
  d.ctx.L.v = { id: 'd2', status: 'active' };
  d.ctx.warmChannel();
  assert.strictEqual(d.kanal.length, 2);
  assert.deepStrictEqual(d.dilepas, [d.kanal[0]], 'kanal duel lama dilepas');
  assert.strictEqual(d.kanal[1].nama, 'duel:d2');

  d = dunia({ auth: true });
  d.ctx.warmChannel();
  assert.strictEqual(d.kanal.length, 1);
  assert.ok(!d.kanal[0].cb, 'menunggu setAuth dulu');
  await tick();
  assert.ok(d.kanal[0].cb, 'sesudah setAuth: berlangganan');
  d.ctx.dropChannel();
  assert.strictEqual(d.dilepas.length, 1);

  d = dunia({ auth: true });
  d.ctx.warmChannel(); d.ctx.dropChannel();
  await tick();
  assert.ok(!d.kanal[0].cb, 'ditutup sebelum setAuth selesai: tidak berlangganan sama sekali');

  // 7. bel dari server benar-benar disambungkan ke layar duel di JavaScript.html
  assert.ok(/event === 'duel'[^;]*MTLB\.isOpen\(\)\) MTLB\.bell\(m\.payload\)/.test(js), 'handler bel memanggil MTLB.bell untuk event duel');
  assert.ok(/ch\.on\('broadcast', \{ event: '\*' \}, function \(m\) \{\s*rtBell_\(\);/.test(js), 'bel pulse tetap dipanggil');
  assert.ok(/window\.MTLB = \{[^}]*\bbell: bell\b/.test(src), 'MTLB mengekspor bell');

  console.log('0171 duel: bel, kanal dini, selisih jam: semua pemeriksaan lulus');
})().catch(e => { console.error(e); process.exit(1); });
