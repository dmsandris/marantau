/* =====================================================================
 * Paket s8/dasar - panggung dan kartu Saga 8. Dimuat S8Inti saat tombol Marantau ditekan.
 *   Naskah didaftarkan paket bab lewat S8.tambah({ quest: { n: {...} }, tokoh: { id: fn }, mesin: { nama: fn } }).
 *   Quest: { judul, kota, jam, alur: [langkah...], next }. kota = city_id, jam = 0..1 (waktu di langit). next = petunjuk sesudah selesai.
 *   Langkah di alur (dikerjakan berurutan; kemajuan di dalam quest diingat di perangkat ini):
 *     ['kata', tokoh, [halaman], [jawaban]?]        satu pembicara per kartu, paling banyak 4 halaman; jawaban hanya gaya, tidak mengubah alur
 *     ['pilih', tokoh, [halaman], { kode: label }]  pilihan yang dikirim ke server sebagai pilihan quest ini
 *     ['cari', { di, tokoh, samar, jelas, salah }]  pemain mencari orangnya di antara bangunan (di = id bangunan kota)
 *     ['jawab', { bagian, tokoh, tanya, barang?, hampir, salah, bantu }]  teka-teki yang dinilai server; barang = [[kode, label]...] bila dijawab dengan mengetuk
 *     ['layar', { ke, teks }]                       pelayaran cerita singkat, lalu kotanya berganti
 *     ['kota', { kota, jam }]                       berganti tempat tanpa pelayaran
 *     ['cine', { kind, slides, intro }]             sinematik MTCine, sekali tayang
 *     ['main', mesin, opsi]                         permainan; diulang di tempat sampai berhasil, makin sering gagal makin longgar (o.gagal)
 *     ['pundi', jumlah atau fungsi]                 uang cerita, bukan gold
 *     ['keliling', { tanya, orang: { bangunan: [tokoh, ucapan] }, perlu }]  tanya orang satu per satu, urutannya bebas
 *     ['jalan', fungsi(ctx, lanjut)]                bebas
 *   Halaman dan jawaban boleh berupa fungsi(ctx) yang mengembalikan teks (untuk angka asli pemain).
 * ===================================================================== */
var S8 = window.S8 = (function () {
  'use strict';
  var Q = {}, TOKOH = {}, MESIN = {}, TK = {};
  var BAB = ['Angin Mati', 'Angin Darat', 'Angin Laut', 'Angin Haluan', 'Angin Buritan', 'Angin Nakal', 'Angin Tinggi', 'Angin Teduh', 'Angin Malam', 'Angin Barat', 'Angin Badai', 'Angin Pulang'];
  var ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  function tambah(o) { var k; for (k in o.quest || {}) Q[k] = o.quest[k]; for (k in o.tokoh || {}) { TOKOH[k] = o.tokoh[k]; delete TK[k]; } for (k in o.mesin || {}) MESIN[k] = o.mesin[k]; }
  function uname() { try { return String(state.username || 'x'); } catch (e) { return 'x'; } }
  function baca(k) { try { return localStorage.getItem(k + ':' + uname()); } catch (e) { return null; } }
  function tulis(k, v) { try { if (v == null) localStorage.removeItem(k + ':' + uname()); else localStorage.setItem(k + ':' + uname(), v); } catch (e) { } }
  function au(k, o) { try { if (window.MTAudio) MTAudio.sfx(k, o); } catch (e) { } }
  function tenang() { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function kota(id) { var c = null; try { c = cityById_(id); } catch (e) { } return c || { CityId: id, Name: LUAR[id] || id, Type: 'TradeHub' }; }
  // tempat yang hanya ada di cerita
  var LUAR = { laut: 'Laut Mare' };

  /* ---------- tokoh ---------- */
  function ap(benih, peran, fem, ubah) { var a = MTFace.npc(benih, peran, fem), k; for (k in ubah || {}) a[k] = ubah[k]; return a; }
  function wajah(a, latar) { return MTFace.svg(a, { bgColors: latar || ['#3a4a5a', '#0e141a'] }); }
  function wajahKapten(ubah, latar, raut) { var a = MTFace.sanitize(JSON.parse(JSON.stringify(playerAppearance_()))), k; for (k in ubah || {}) a[k] = ubah[k]; return MTFace.svg(a, { arch: state.player.archetype, bgColors: latar || ['#3a5a7a', '#14202c'], raut: raut || null }); }
  function namaKapten() { try { return state.player.characterName; } catch (e) { return 'Kapten'; } }
  TOKOH.aku = function () { return ['Kapten ' + namaKapten().replace(/^kapten\s+/i, ''), 'Kau', wajahKapten()]; };
  TOKOH.syahbandar = function () { return ['Syahbandar', 'Pelabuhan Sunda', wajah(ap('sunda_empire|syahbandar|perantau', 'syahbandar', 0, { fem: 0, skin: 2, hair: 6, hairStyle: 1, facial: 2, brows: 1, age: 0.72, seed: 440044, role: 'syahbandar', head: 'peci', outfit: 'seragam', eye: 'none', item: 'spyglass' }), ['#2f5a7a', '#0f1f2c'])]; };
  // urutan: naskah Saga 8, tokoh Saga 7, lalu tokoh Mare Saga 5. null = narasi tanpa wajah
  function tokoh(id) {
    if (!id) return null; if (TK[id]) return TK[id]; var t = null;
    try { if (TOKOH[id]) { var x = typeof TOKOH[id] === 'function' ? TOKOH[id]() : TOKOH[id]; t = { nama: x[0], gelar: x[1], wajah: x[2] }; } } catch (e) { console.warn('[S8] tokoh', id, e); }
    if (!t) try { t = window.S7Cerita && S7Cerita.tokoh ? S7Cerita.tokoh(id) : null; } catch (e) { }
    if (!t) try { t = window.S5M && S5M.alat.tokohMare ? S5M.alat.tokohMare(id) : null; } catch (e) { }
    t = t || { nama: id, gelar: '', wajah: '' }; if (id !== 'aku') TK[id] = t; return t;
  }
  function fem() { try { return !!playerAppearance_().fem; } catch (e) { return false; } }
  // {nama} nama kapten · {Om} {om} sapaan anak kecil · {Uda} {uda} sapaan orang Skitraw
  function kata(t) { var f = fem(); return String(t).replace(/\{nama\}/g, S8Inti.esc(namaKapten())).replace(/\{Om\}/g, f ? 'Tante' : 'Om').replace(/\{om\}/g, f ? 'tante' : 'om').replace(/\{Uda\}/g, f ? 'Uni' : 'Uda').replace(/\{uda\}/g, f ? 'uni' : 'uda'); }
  /** Jejak asli kapten dalam bentuk kalimat. Tanpa jejak (GM menguji, atau server lama) semua isinya tetap masuk akal. */
  var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  function jejak() {
    var j = (S8Inti.V && S8Inti.V.jejak) || {}, d = /^(\d{4})-(\d\d)-(\d\d)$/.exec(j.mulai || '') || [0, '2026', '09', '17'], n = Number(j.n) || 0; function nama(id) { var k = id ? kota(id) : null; return k ? S8Inti.esc(k.Name) : ''; }
    return { tgl: +d[3] + ' ' + BLN[+d[2] - 1] + ' ' + d[1], dari: nama(j.dari || 'sunda_empire'), ke: nama(j.ke || 'bjorneo'), n: n, nTeks: n.toLocaleString('id-ID'), hari: Number(j.hari) || 1, sering: nama(j.sering || 'sunda_empire'), seringN: (Number(j.seringN) || 0).toLocaleString('id-ID'), menang: (Number(j.menang) || 0).toLocaleString('id-ID'), menangN: Number(j.menang) || 0 };
  }

  return { Q: Q, TOKOH: TOKOH, BAB: BAB, ROMAWI: ROMAWI, MESIN: MESIN, LUAR: LUAR, tambah: tambah, tokoh: tokoh, kata: kata, jejak: jejak,
    alat: { baca: baca, tulis: tulis, au: au, tenang: tenang, kota: kota, ap: ap, wajah: wajah, wajahKapten: wajahKapten, namaKapten: namaKapten, esc: S8Inti.esc } };
})();
