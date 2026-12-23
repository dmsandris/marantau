/* Penjaga akses database Server Mahjong (salinan war/dbpantau.js; tiap image dibangun dari foldernya sendiri).
 *   - Tiap panggilan db.* diberi batas waktu keras: panggilan yang tak kunjung dijawab (soket mati diam-diam, DB beku) ditolak,
 *     sehingga heartbeat tidak bisa tertahan selamanya (dulu satu panggilan menggantung = tidak ada laga baru yang pernah dimulai).
 *   - Mencatat kesehatan sambungan: dipakai /mj/healthz dan /mj/stat supaya "server hidup tapi tak bisa bicara ke database"
 *     terlihat dari luar. Murni: timer disuntikkan (opsi.set / opsi.clear / opsi.now), supaya bisa diuji tanpa menunggu.
 */
'use strict';

function bungkus(db, opsi) {
  opsi = opsi || {};
  const batas = opsi.batasMs || 6000, now = opsi.now || Date.now, set = opsi.set || setTimeout, clear = opsi.clear || clearTimeout;
  const st = { ok: null, terakhirOk: 0, terakhirGagal: 0, galat: '', beruntun: 0, sukses: 0, gagal: 0, mulai: now() };
  const sukses = () => { st.ok = true; st.terakhirOk = now(); st.beruntun = 0; st.sukses += 1; };
  const gagal = (e) => { st.ok = false; st.terakhirGagal = now(); st.galat = String((e && e.message) || e).slice(0, 160); st.beruntun += 1; st.gagal += 1; };
  const jaga = (nama) => (...args) => new Promise((selesai, tolak) => {
    let usai = false;
    const t = set(() => { if (usai) return; usai = true; const e = new Error(nama + ' tidak dijawab dalam ' + batas + ' ms'); gagal(e); tolak(e); }, batas);
    let p;
    try { p = Promise.resolve(db[nama](...args)); } catch (e) { p = Promise.reject(e); }
    p.then((r) => { if (usai) return; usai = true; clear(t); sukses(); selesai(r); },
      (e) => { if (usai) return; usai = true; clear(t); gagal(e); tolak(e); });
  });
  const hasil = Object.assign({}, db);
  for (const k of Object.keys(db)) if (typeof db[k] === 'function' && !['tutup', 'tambah'].includes(k)) hasil[k] = jaga(k);
  hasil.kesehatan = () => {
    const n = now();
    return {
      ok: st.ok, terakhirOkDetik: st.terakhirOk ? Math.round((n - st.terakhirOk) / 1000) : null,
      gagalBeruntun: st.beruntun, galat: st.ok === false ? st.galat : '', sukses: st.sukses, gagal: st.gagal,
      sehat: !(st.ok === false && st.beruntun >= (opsi.sakitSetelah || 10))   // 10 kegagalan beruntun (>= 20 dtk) = tak sehat
    };
  };
  return hasil;
}

module.exports = { bungkus };
