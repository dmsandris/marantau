/* Tiket masuk laga: HMAC-SHA256 atas "pid|laga|exp" (exp = detik epoch). Dibuat oleh game.war_tiket (SQL),
 * diperiksa di sini dengan rahasia yang sama (WAR_TIKET_SECRET). JWT GoTrue sengaja tidak dibagi ke kontainer ini. */
'use strict';
const crypto = require('crypto');

function tanda(rahasia, pid, laga, exp) {
  return crypto.createHmac('sha256', rahasia).update(`${pid}|${laga}|${exp}`).digest('hex');
}
function buat(rahasia, pid, laga, exp) { return `${pid}.${laga}.${exp}.${tanda(rahasia, pid, laga, exp)}`; }

// -> { ok: true, pid, laga } | { ok: false, alasan }
function periksa(rahasia, tiket, nowMs) {
  if (!rahasia) return { ok: false, alasan: 'rahasia' };
  if (typeof tiket !== 'string' || tiket.length > 200) return { ok: false, alasan: 'bentuk' };
  const p = tiket.split('.');
  if (p.length !== 4) return { ok: false, alasan: 'bentuk' };
  const [pid, laga, exp, sig] = p;
  if (!/^[0-9a-f-]{36}$/.test(pid) || !/^\d{1,18}$/.test(laga) || !/^\d{1,12}$/.test(exp) || !/^[0-9a-f]{64}$/.test(sig)) return { ok: false, alasan: 'bentuk' };
  const harap = Buffer.from(tanda(rahasia, pid, laga, exp), 'hex'), ada = Buffer.from(sig, 'hex');
  if (harap.length !== ada.length || !crypto.timingSafeEqual(harap, ada)) return { ok: false, alasan: 'tanda' };
  if (Number(exp) * 1000 < nowMs) return { ok: false, alasan: 'kedaluwarsa' };
  return { ok: true, pid, laga: Number(laga) };
}
module.exports = { tanda, buat, periksa };
