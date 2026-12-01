// Tab Kedai Rantau di Panel Ops (Tide v94).
// 1) Pengaturan rupa Seri Tribun: warna layar, logo (PNG), ukuran logo, saklar aktif/nonaktif.
//    Disimpan di folder VPS /opt/marantau/kedai (di container: KEDAI_DIR) sebagai tribun.json + <id>.png.
//    Caddy menyajikannya hanya-baca di https://<api>/kedai/ ; game membacanya saat dibuka.
//    Saklar utama "aktif" = false atau saklar per layar = false -> game kembali ke emblem orisinal + warna bawaan.
// 2) Query informasi Kedai (hanya SELECT, role baca-saja).
'use strict';
const fs = require('fs');
const path = require('path');

const ITEMS = {
  layar_tribun_persib:  { nama: 'Layar Tribun Biru Maung', a: '#1d4fa3', b: '#0e2e6b' },
  layar_tribun_persija: { nama: 'Layar Tribun Macan Kemayoran', a: '#f26a1b', b: '#c94e0a' },
  layar_tribun_celtics: { nama: 'Layar Tribun Semanggi Hijau', a: '#0f7a3d', b: '#0a4d27' },
  layar_tribun_bulls:   { nama: 'Layar Tribun Banteng Merah', a: '#d3122b', b: '#d3122b' },
  layar_tribun_lakers:  { nama: 'Layar Tribun Mahkota Ungu', a: '#4b2a8c', b: '#2e1a5e' },
};
const MAX_PNG = 300 * 1024;     // byte
const MAX_DIM = 1024;           // piksel sisi terpanjang
const HEX = /^#[0-9a-fA-F]{6}$/;

function pngInfo(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 33) return null;
  if (buf.readUInt32BE(0) !== 0x89504e47 || buf.readUInt32BE(4) !== 0x0d0a1a0a) return null;
  if (buf.toString('ascii', 12, 16) !== 'IHDR') return null;
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

function defaults() {
  const items = {};
  for (const [id, d] of Object.entries(ITEMS)) items[id] = { on: true, a: d.a, b: d.b, logo: '', size: 100, dx: 0, dy: 0 };
  return { aktif: true, v: 1, items };
}

function create(dir) {
  const FILE = path.join(dir, 'tribun.json');
  let cfg = defaults();
  function norm(raw) {
    const out = defaults();
    if (raw && typeof raw === 'object') {
      if (raw.aktif === false) out.aktif = false;
      out.v = Math.max(1, Math.round(+raw.v) || 1);
      for (const id of Object.keys(ITEMS)) {
        const r = (raw.items || {})[id]; if (!r) continue;
        const o = out.items[id];
        if (r.on === false) o.on = false;
        if (HEX.test(r.a || '')) o.a = r.a.toLowerCase();
        if (HEX.test(r.b || '')) o.b = r.b.toLowerCase();
        if (typeof r.logo === 'string' && /^[a-z_]+-\d{1,13}\.png$/.test(r.logo)) o.logo = r.logo;
        o.size = Math.min(160, Math.max(30, Math.round(+r.size) || 100));
        o.dx = Math.min(30, Math.max(-30, Math.round(+r.dx) || 0));
        o.dy = Math.min(30, Math.max(-30, Math.round(+r.dy) || 0));
      }
    }
    return out;
  }
  try { cfg = norm(JSON.parse(fs.readFileSync(FILE, 'utf8'))); } catch {}

  function save() {
    cfg.v = (cfg.v || 1) + 1;
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(FILE + '.tmp', JSON.stringify(cfg), { mode: 0o644 });
    fs.renameSync(FILE + '.tmp', FILE);
  }
  function bersih(id) {   // hapus PNG lama milik layar ini yang tidak dipakai lagi
    try { for (const f of fs.readdirSync(dir)) if (f.startsWith(id + '-') && f.endsWith('.png') && f !== cfg.items[id].logo) fs.unlinkSync(path.join(dir, f)); } catch {}
  }
  return {
    ITEMS, MAX_PNG, MAX_DIM,
    get: () => cfg,
    // b = { aktif?, items?: { id: { on, a, b, size, dx, dy } } }
    ubah(b) {
      const next = JSON.parse(JSON.stringify(cfg));
      if (typeof b.aktif === 'boolean') next.aktif = b.aktif;
      for (const [id, r] of Object.entries(b.items || {})) {
        if (!ITEMS[id] || !r) continue;
        const o = next.items[id];
        if (typeof r.on === 'boolean') o.on = r.on;
        if (r.a != null) { if (!HEX.test(r.a)) throw new Error('warna atas harus #rrggbb'); o.a = r.a.toLowerCase(); }
        if (r.b != null) { if (!HEX.test(r.b)) throw new Error('warna bawah harus #rrggbb'); o.b = r.b.toLowerCase(); }
        if (r.size != null) o.size = Math.min(160, Math.max(30, Math.round(+r.size) || 100));
        if (r.dx != null) o.dx = Math.min(30, Math.max(-30, Math.round(+r.dx) || 0));
        if (r.dy != null) o.dy = Math.min(30, Math.max(-30, Math.round(+r.dy) || 0));
        if (r.reset === true) Object.assign(o, { a: ITEMS[id].a, b: ITEMS[id].b, size: 100, dx: 0, dy: 0 });
      }
      cfg = norm(next); save();
      return cfg;
    },
    // b64 = isi berkas PNG (base64, tanpa awalan data:)
    unggah(id, b64) {
      if (!ITEMS[id]) throw new Error('layar tidak dikenal');
      const buf = Buffer.from(String(b64 || ''), 'base64');
      if (buf.length > MAX_PNG) throw new Error('PNG terlalu besar (maks ' + Math.round(MAX_PNG / 1024) + ' KB)');
      const inf = pngInfo(buf);
      if (!inf) throw new Error('bukan berkas PNG yang sah');
      if (!inf.w || !inf.h || Math.max(inf.w, inf.h) > MAX_DIM) throw new Error('sisi terpanjang maks ' + MAX_DIM + ' piksel (ini ' + inf.w + 'x' + inf.h + ')');
      fs.mkdirSync(dir, { recursive: true });
      const nama = id + '-' + Date.now() + '.png';
      fs.writeFileSync(path.join(dir, nama), buf, { mode: 0o644 });
      cfg.items[id].logo = nama; save(); bersih(id);
      return { logo: nama, w: inf.w, h: inf.h, bytes: buf.length };
    },
    hapusLogo(id) {
      if (!ITEMS[id]) throw new Error('layar tidak dikenal');
      cfg.items[id].logo = ''; save(); bersih(id);
    },
    // info berkas untuk tabel (ukuran nyata di disk)
    berkas() {
      const out = {};
      for (const [id, o] of Object.entries(cfg.items)) {
        if (!o.logo) continue;
        try { const buf = fs.readFileSync(path.join(dir, o.logo)); const i = pngInfo(buf) || {}; out[id] = { bytes: buf.length, w: i.w, h: i.h }; } catch { out[id] = { hilang: true }; }
      }
      return out;
    },
    pathLogo: nama => path.join(dir, path.basename(String(nama))),
  };
}

// ---------- Informasi Kedai (hanya baca) ----------
const Q = {
  ringkas: `
select (select count(*) from game.kd_items where active)::int as item_aktif,
  (select count(*) from game.kd_items where not active)::int as item_mati,
  (select count(*) from game.kd_items where rak = 'rupa' and active)::int as rupa,
  (select count(*) from game.kd_items where rak = 'jasa' and active)::int as jasa,
  (select count(*) from game.kd_items where exclusive and active)::int as hadiah,
  (select count(*) from game.kd_owned)::int as kepemilikan,
  (select count(distinct player_id) from game.kd_owned)::int as pembeli,
  (select count(*) from game.players where archetype <> '')::int as kapten,
  coalesce((select value from game.config where key = 'KedaiPriceMul'), '1') as pengali_harga`,
  keping: `
select s.label, coalesce(sum(-l.delta) filter (where l.delta < 0), 0)::float8 as keluar, count(*) filter (where l.delta < 0)::int as transaksi,
  count(distinct l.player_id) filter (where l.delta < 0)::int as kapten
from (values ('24 jam', interval '24 hours'), ('7 hari', interval '7 days'), ('30 hari', interval '30 days')) s(label, iv)
left join game.keping_log l on l.sumber = 'kedai' and l.ts > now() - s.iv
group by s.label, s.iv order by s.iv`,
  beredar: `select coalesce(sum(keping), 0)::float8 as total, count(*) filter (where keping > 0)::int as pemilik from game.players where archetype <> ''`,
  tribun: `
select i.id, i.name, i.price, coalesce(i.price_admin, i.price)::int as harga_kini, i.active,
  (select count(*) from game.kd_owned o where o.item_id = i.id)::int as pemilik,
  (select count(*) from game.kd_loadout d where d.equipped ->> 'layar' = i.id)::int as dipasang
from game.kd_items i where i.id like 'layar\\_tribun\\_%' order by i.sort, i.id`,
  populer: `
select i.id, i.name, i.rak, coalesce(i.slot, '') as slot, i.rarity, i.price, coalesce(i.price_admin, i.price)::int as harga_kini, i.active, i.exclusive,
  count(o.player_id)::int as pemilik, (count(o.player_id) filter (where o.acquired > now() - interval '7 days'))::int as baru_7h
from game.kd_items i left join game.kd_owned o on o.item_id = i.id
group by i.id order by pemilik desc, i.sort limit 40`,
  slot: `
select coalesce(i.slot, i.rak) as slot, count(*)::int as jumlah, count(*) filter (where i.active)::int as aktif, count(*) filter (where i.exclusive)::int as hadiah
from game.kd_items i group by 1 order by 2 desc`,
  harian: `
select to_char(l.ts at time zone 'Asia/Jakarta', 'YYYY-MM-DD') as hari, count(*)::int as transaksi, count(distinct l.player_id)::int as kapten, (-sum(l.delta))::float8 as keping
from game.keping_log l where l.sumber = 'kedai' and l.delta < 0 and l.ts > now() - interval '14 days' group by 1 order by 1 desc`,
};

module.exports = { create, Q, ITEMS, pngInfo, MAX_PNG, MAX_DIM };
