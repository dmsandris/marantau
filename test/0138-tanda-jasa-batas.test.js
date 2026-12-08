// Tanda Jasa: semua medali & penghitung harus tersimpan, dan dua perangkat bertemu di data yang sama
const assert = require('assert');
(async () => {
  const H = await require('./harness').create({ only: f => /^(0001|0002|0138)/.test(f) });
  const a = await H.user('alice');
  await a.call('api_createCharacter', ['Alice', 'merchant', null]);
  const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const hp = { u: {}, c: {}, v: range(70, i => 'kota' + i) }, pc = { u: {}, c: {}, v: [] };
  range(125, i => { hp.u['medali_' + i] = 800 + i; });
  range(110, i => { hp.c['hitung' + i] = i + 1; });
  pc.u.mk_banjirsutra = 783; pc.u.medali_0 = 700; pc.c.mhtembus = 3;
  await a.call('api_saveMeta', [hp]);
  const m = await a.call('api_saveMeta', [pc]);
  assert.strictEqual(Object.keys(m.u).length, 126);
  assert.strictEqual(Object.keys(m.c).length, 111);
  assert.strictEqual(m.v.length, 70);
  assert.strictEqual(m.u.medali_0, 700);
  const again = await a.call('api_saveMeta', [{}]);
  assert.deepStrictEqual(again, m);
  console.log('0138 tanda jasa ok');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
