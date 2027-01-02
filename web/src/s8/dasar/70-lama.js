/* =====================================================================
 * Sambungan ke permainan yang sudah ada (pembuka milik BroomBack Island), dimainkan sebagai bagian cerita: tanpa papan peringkat, tanpa keping, tanpa server.
 *   ['main', 'lama', { kode, title, npc, intro, cukup, bibit, usai, kurang }]  cukup(s, h) -> lolos; makin sering gagal, syaratnya makin longgar lewat argumen ketiga.
 * ===================================================================== */
(function () {
  'use strict';
  S8.tambah({ mesin: { lama: function (o, cb) {
    if (!window.PulauMain || !PulauMain.siap() || !window.PmInti || !PulauMain._buka[o.kode]) { cb({ win: true }); return; }   // modulnya gagal dimuat: cerita tidak boleh macet
    var I = PmInti, bibit = (o.bibit || o.n * 1009 + 71) + (o.gagal || 0) * 13, P = I.soal(o.kode, bibit), t0 = performance.now(), tSiap = 0, usai = false, akar = document.getElementById('s8Akar'), t = S8.tokoh(o.npc || 'aku'), orang = { name: t.nama, title: t.gelar, svg: t.wajah };
    delete P.jawab;
    var c = { kode: o.kode, P: P, rupa: Object.assign({ kicker: 'Marantau', title: o.title, npc: orang, opponent: orang }, o.intro ? { intro: o.intro } : {}, o.rupa || {}), jam: function () { return Math.round(performance.now() - t0); }, siap: function () { if (!tSiap) tSiap = performance.now(); }, gerak: function () { return PulauMain._penggerak(o.kode, P, c.siap); } };
    window.MT_SCENE_HOLD = true;
    function beres(h) { window.MT_SCENE_HOLD = false; cb(h); }
    function kartu(m, judul, isi, h) { window.MT_SCENE_HOLD = false; if (!akar || !akar.isConnected) { return; } var K = S8.D.buka({ host: o.host }, cb); K.hasil(m, judul, isi, h); }
    try { PulauMain._buka[o.kode](c, function (h) {
      if (usai) return; usai = true; h = h || {}; if (!h.log) { if (h.cancelled || !h.gagal) beres({ cancelled: true }); else kartu(false, 'Belum', h.gagal || o.kurang, {}); return; }
      if (I.G[o.kode].j === 'waktu' && h.log.t == null) h.log.t = c.jam(); var r = { ok: false }; try { r = I.periksa(o.kode, bibit, JSON.parse(JSON.stringify(h.log)), performance.now() - (I.G[o.kode].j === 'aksi' && tSiap ? tSiap : t0)); } catch (e) { console.warn('[S8] lama', o.kode, e); }
      var m = r.ok && (!o.cukup || o.cukup(r.s, h, o.gagal || 0)) || (o.gagal || 0) >= 4; kartu(m, m ? o.judulUsai || 'Berhasil' : o.judulKurang || 'Sedikit lagi', m ? o.usai : o.kurang, {});
    }); } catch (e) { console.error('[S8] lama', o.kode, e); beres({ win: true }); }
  } } });
})();
