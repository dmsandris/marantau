/* Tiket masuk meja: HMAC-SHA256 atas "pid|meja|exp" (exp = detik epoch). Dibuat game.ks_mj_tiket (SQL, lewat api_mahjong),
 * diperiksa di sini dengan rahasia yang sama (MJ_TIKET_SECRET). JWT GoTrue sengaja tidak dibagi ke kontainer ini. */
'use strict';
const crypto = require('crypto');

const tanda = (rahasia, pid, meja, exp) => crypto.createHmac('sha256', rahasia).update(`${pid}|${meja}|${exp}`).digest('hex');
const buat = (rahasia, pid, meja, exp) => `${pid}.${meja}.${exp}.${tanda(rahasia, pid, meja, exp)}`;

// -> { ok: true, pid, meja } | { ok: false, alasan }
function periksa(rahasia, tiket, nowMs) {
  if (!rahasia) return { ok: false, alasan: 'rahasia' };
  if (typeof tiket !== 'string' || tiket.length > 200) return { ok: false, alasan: 'bentuk' };
  const p = tiket.split('.');
  if (p.length !== 4) return { ok: false, alasan: 'bentuk' };
  const [pid, meja, exp, sig] = p;
  if (!/^[0-9a-f-]{36}$/.test(pid) || !/^\d{1,18}$/.test(meja) || !/^\d{1,12}$/.test(exp) || !/^[0-9a-f]{64}$/.test(sig)) return { ok: false, alasan: 'bentuk' };
  const harap = Buffer.from(tanda(rahasia, pid, meja, exp), 'hex'), ada = Buffer.from(sig, 'hex');
  if (harap.length !== ada.length || !crypto.timingSafeEqual(harap, ada)) return { ok: false, alasan: 'tanda' };
  if (Number(exp) * 1000 < nowMs) return { ok: false, alasan: 'kedaluwarsa' };
  return { ok: true, pid, meja: Number(meja) };
}
module.exports = { tanda, buat, periksa };
