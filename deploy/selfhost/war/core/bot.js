/* Server Gelanggang · AI sederhana (kapal bot server dan klien bot uji beban).
 * putuskan(me, ships) -> {t, s, l, r}. Deterministik: tanpa acak. Murni: tidak menyentuh jam atau I/O. */
(function (root, fac) {
  if (typeof module === 'object' && module.exports) module.exports = fac(require('./sim'));
  else root.WarBot = fac(root.WarCore);
})(typeof self !== 'undefined' ? self : this, function (Core) {
  'use strict';
  var PI2 = Math.PI / 2;
  function putuskan(me, ships) {
    var tgt = null, bd = 1e18, i, s;
    for (i = 0; i < ships.length; i++) {
      s = ships[i];
      if (!s.hidup || s.tim === me.tim) continue;
      var d2 = (s.x - me.x) * (s.x - me.x) + (s.y - me.y) * (s.y - me.y);
      if (d2 < bd) { bd = d2; tgt = s; }
    }
    if (!tgt) return { t: 0, s: 0.5, l: false, r: false };
    // bidik titik depan sasaran (waktu terbang peluru), supaya orbit tidak terus meleset
    var tf = Math.sqrt(bd) / Core.C.BALL_V;
    var px = tgt.x + Math.cos(tgt.h) * tgt.v * tf, py = tgt.y + Math.sin(tgt.h) * tgt.v * tf;
    var dx = px - me.x, dy = py - me.y, d = Math.sqrt(dx * dx + dy * dy), b = Math.atan2(dy, dx);
    var sisi = Math.abs(Core.ang(b, me.h - PI2)) < Math.abs(Core.ang(b, me.h + PI2)) ? 0 : 1;
    var campur = Core.clamp((d - 260) / 200, 0, 1);
    var want = b + (sisi === 0 ? PI2 : -PI2) * (1 - campur);
    if (Math.sqrt(me.x * me.x + me.y * me.y) > 740) want = Math.atan2(-me.y, -me.x);
    var t = Core.clamp(Core.ang(want, me.h) * 2.5, -1, 1);
    var aim = Core.ang(b, me.h + (sisi === 0 ? -PI2 : PI2));
    var ok = Math.abs(aim) < 0.3 && d < 330;
    return { t: t, s: d < 120 ? 0.5 : 1, l: ok && sisi === 0 && me.rl0 <= 0, r: ok && sisi === 1 && me.rl1 <= 0 };
  }
  return { putuskan: putuskan };
});
