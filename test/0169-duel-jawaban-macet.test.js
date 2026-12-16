// Duel Lambung: satu jawaban server yang macet tidak boleh membekukan layar duel.
// Menjalankan poll(), kirimPerintah() dan relay() asli dari web/src/DuelLambung.html dengan jam dan jaringan tiruan.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'web', 'src', 'DuelLambung.html'), 'utf8');

function ambilFungsi(nama) {
  const awal = src.indexOf('\n  function ' + nama + '(');
  assert.ok(awal >= 0, 'fungsi ' + nama + ' tidak ditemukan');
  const akhir = src.indexOf('\n  }\n', awal);
  assert.ok(akhir > awal, 'akhir fungsi ' + nama + ' tidak ditemukan');
  return src.slice(awal, akhir + 5);
}

function dunia() {
  const jam = { t: 100000 }, panggilan = [], tunda = [], dipakai = [];
  const ctx = {
    L: { open: true, v: { id: 'd1', status: 'active', round: 1, lb: { locked: false } }, F: null, locking: false },
    Date: { now: () => jam.t },
    rpc: (nama, args, ok, gagal) => panggilan.push({ nama, args, ok, gagal }),
    setTimeout: (f, ms) => tunda.push({ f, pada: jam.t + ms }),
    apply: x => dipakai.push(x), buttons: () => {}, toast: () => {},
    stateMsg: () => ({ k: 'st' }), recvState: s => dipakai.push(s), recv: () => {}, console
  };
  vm.createContext(ctx);
  vm.runInContext('var pollAt = 0, pollNo = 0;' + ['poll', 'kirimPerintah', 'relay'].map(ambilFungsi).join(''), ctx);
  const maju = ms => {
    jam.t += ms;
    for (let i = 0; i < tunda.length; i++) if (tunda[i].pada <= jam.t) { const x = tunda.splice(i--, 1)[0]; x.f(); }
  };
  return { ctx, panggilan, dipakai, maju };
}

// 1. tanya keadaan: yang macet ditinggal setelah 4 detik; jawaban duel lain tidak dipakai
{
  const d = dunia();
  d.ctx.poll(); d.maju(1200); d.ctx.poll();
  assert.strictEqual(d.panggilan.length, 1, 'selama masih wajar, tidak bertanya dobel');
  d.maju(2800); d.ctx.poll();
  assert.strictEqual(d.panggilan.length, 2, 'lewat 4 detik tanpa jawaban, bertanya lagi');
  d.panggilan[0].ok({ id: 'd1' });
  d.maju(100); d.ctx.poll();
  assert.strictEqual(d.panggilan.length, 2, 'jawaban lama yang menyusul tidak melepas permintaan baru');
  d.panggilan[1].ok({ id: 'd1' }); d.ctx.poll();
  assert.strictEqual(d.panggilan.length, 3);
  d.ctx.L.v = { id: 'd2', status: 'active', round: 1, lb: {} };
  const n = d.dipakai.length;
  d.panggilan[2].ok({ id: 'd1' });
  assert.strictEqual(d.dipakai.length, n, 'jawaban duel sebelumnya diabaikan');
}

// 2. perintah: dikirim ulang bila belum dijawab, berhenti bila sudah dijawab / giliran berganti, maks. 3 kali
{
  const kirim = () => { const d = dunia(); d.ctx.L.locking = true; d.ctx.kirimPerintah('d1', 1, { rud: 1 }, 1); return d; };
  let d = kirim();
  d.maju(2500);
  assert.strictEqual(d.panggilan.length, 2);
  assert.deepStrictEqual(d.panggilan[1].args, d.panggilan[0].args, 'kirim ulang memakai giliran dan perintah yang sama');
  d.panggilan[1].ok({ id: 'd1' }); d.maju(10000);
  assert.strictEqual(d.panggilan.length, 2, 'sesudah dijawab tidak dikirim lagi');
  assert.strictEqual(d.ctx.L.locking, false);

  d = kirim(); d.ctx.L.v.round = 2; d.maju(2500);
  assert.strictEqual(d.panggilan.length, 1, 'giliran sudah berganti: tidak dikirim ulang');

  d = kirim(); d.ctx.L.v.lb.locked = true; d.maju(2500);
  assert.strictEqual(d.panggilan.length, 1, 'server sudah menyatakan terkunci: tidak dikirim ulang');

  d = kirim(); d.maju(2500); d.maju(2500); d.maju(2500); d.maju(2500);
  assert.strictEqual(d.panggilan.length, 3, 'paling banyak 3 kali');
}

// 3. relay realtime: permintaan macet diulang bersama kejadiannya; jawaban lama tidak memundurkan urutan
{
  const d = dunia();
  const F = d.ctx.L.F = { outbox: [{ k: 'shot', id: 'a1' }], seq: 0, relayAt: 0, relayNo: 0, relayGot: 0, relayOut: [] };
  d.ctx.relay(); d.maju(1000); d.ctx.relay();
  assert.strictEqual(d.panggilan.length, 1);
  d.maju(1500); d.ctx.relay();
  assert.strictEqual(d.panggilan.length, 2);
  assert.deepStrictEqual(Array.from(d.panggilan[1].args[2], e => e.id), ['a1'], 'tembakan ikut dikirim ulang');
  d.panggilan[1].ok({ status: 'active', phase: 'final', seq: 9, foe: { baru: 1 } });
  d.panggilan[0].ok({ status: 'active', phase: 'final', seq: 4, foe: { lama: 1 } });
  assert.strictEqual(F.seq, 9);
  assert.strictEqual(d.dipakai.length, 1, 'posisi lawan yang lama tidak dipakai');
  assert.strictEqual(F.outbox.length, 0);
}

console.log('0169 duel dengan jawaban macet: semua pemeriksaan lulus');
