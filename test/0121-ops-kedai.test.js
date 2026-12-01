'use strict';
// Tab Kedai Rantau di Panel Ops: simpan warna/ukuran/saklar, unggah PNG, tolak berkas buruk (tanpa DB).
const assert = require('assert');
const fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib');
const K = require('../deploy/selfhost/ops/kedai');

function png(w, h) {   // PNG sah minimal (IHDR + IDAT + IEND), CRC tidak diperiksa modul
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const ch = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); return Buffer.concat([l, Buffer.from(t), d, Buffer.alloc(4)]); };
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), ch('IHDR', ihdr), ch('IDAT', zlib.deflateSync(Buffer.alloc(8))), ch('IEND', Buffer.alloc(0))]);
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kedai-'));
const k = K.create(dir);
const id = 'layar_tribun_persib';

assert.strictEqual(k.get().aktif, true);
assert.strictEqual(k.get().items[id].a, '#1d4fa3');

k.ubah({ items: { [id]: { a: '#112233', b: '#445566', size: 500, dx: -99, on: false } } });
let o = k.get().items[id];
assert.deepStrictEqual([o.a, o.b, o.size, o.dx, o.on], ['#112233', '#445566', 160, -30, false], 'nilai dibatasi');
assert.throws(() => k.ubah({ items: { [id]: { a: 'merah' } } }), /warna/);
k.ubah({ items: { [id]: { reset: true, on: true } } });
assert.strictEqual(k.get().items[id].a, '#1d4fa3');

const r1 = k.unggah(id, png(200, 100).toString('base64'));
assert.ok(/^layar_tribun_persib-\d+\.png$/.test(r1.logo) && r1.w === 200);
assert.ok(fs.existsSync(path.join(dir, r1.logo)));
const r2 = k.unggah(id, png(64, 64).toString('base64'));
assert.ok(!fs.existsSync(path.join(dir, r1.logo)) || r1.logo === r2.logo, 'PNG lama dibersihkan');
assert.throws(() => k.unggah(id, Buffer.from('bukan png ........................................').toString('base64')), /PNG/);
assert.throws(() => k.unggah(id, png(2000, 10).toString('base64')), /sisi/);
assert.throws(() => k.unggah(id, Buffer.alloc(K.MAX_PNG + 10).toString('base64')), /besar/);
assert.throws(() => k.unggah('layar_apa', png(8, 8).toString('base64')), /tidak dikenal/);

k.ubah({ aktif: false });
const disk = JSON.parse(fs.readFileSync(path.join(dir, 'tribun.json'), 'utf8'));
assert.strictEqual(disk.aktif, false);
assert.strictEqual(disk.items[id].logo, r2.logo);
assert.strictEqual(K.create(dir).get().items[id].logo, r2.logo, 'tahan restart');
assert.deepStrictEqual(Object.keys(k.berkas()), [id]);

k.hapusLogo(id);
assert.strictEqual(k.get().items[id].logo, '');
assert.ok(!fs.readdirSync(dir).some(f => f.endsWith('.png')), 'semua PNG terhapus');
console.log('0121-ops-kedai: OK');
