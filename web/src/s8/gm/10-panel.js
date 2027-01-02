/* Panel GM: Saga 8. Dimuat hanya saat akun GM membuka panelnya. Gaya baris memakai kelas s6g dari GmS6. */
var S8Gm = window.S8Gm = (function () {
  'use strict';
  var D = null, sudah = false, aman = S8Inti.esc; function $(i) { return document.getElementById(i); }
  function msg(t, err) { var m = $('s8gMsg'); if (m) { m.textContent = t || ''; m.classList.toggle('err', !!err); } }
  function act(a, pesan) { msg('Memproses…'); return S8Inti.call(a).then(function (r) { D = r.gm; gambar(); S8Inti.segar(); msg(pesan || ''); return r; }, function (e) { msg(e.message, true); throw e; }); }
  function baris(j, k, t) { return '<div class="s6g-row"><span>' + j + (k ? '<small>' + k + '</small>' : '') + '</span>' + (t ? '<div class="mtp-acts">' + t + '</div>' : '') + '</div>'; }
  function tb(a, t, c) { return '<button type="button"' + (c ? ' class="' + c + '"' : '') + ' data-a="' + a + '">' + t + '</button>'; }
  function lama(m) { return m < 60 ? m + ' mnt' : m < 2880 ? Math.round(m / 60) + ' jam' : Math.round(m / 1440) + ' hari'; }
  function gambar() {
    if (!D || !$('s8gBody')) return; $('s8gSum').textContent = D.bukaA ? (D.bukaB ? 'Buka semua' : 'Bab 1-6 buka') : 'Tertutup'; $('s8gSum').classList.toggle('on', D.bukaA); var lw = D.lewati.join(','), naskah = [1, 2, 3, 4].filter(function (i) { return S8Inti.punya('bab-' + i); }).map(function (i) { return (i * 3 - 2) + '-' + i * 3; });
    $('s8gBody').innerHTML = baris('Gelombang 1, Bab 1-6', D.bukaA ? 'Terbuka untuk ' + D.berhak + ' kapten yang tamat Saga 6' : 'Tertutup, hanya penguji', tb('ga', D.bukaA ? 'Tutup' : 'Buka', D.bukaA ? 'red' : 'alt')) +
      baris('Gelombang 2, Bab 7-12', D.bukaB ? 'Terbuka' : 'Tertutup, hanya penguji', tb('gb', D.bukaB ? 'Tutup' : 'Buka', D.bukaB ? 'red' : 'alt')) + baris('Naskah terpasang', naskah.length ? 'Bab ' + naskah.join(', ') : 'Belum ada. Yang ada baru panggung dan aturannya') +
      '<div class="s6g-row"><label style="flex:1;min-width:0">Lewati bab<select id="s8gLw">' + [['', 'Tidak ada'], ['5', 'Bab 5'], ['6', 'Bab 6'], ['5,6', 'Bab 5 dan 6']].map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === lw ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label><div class="mtp-acts">' + tb('lewati', 'Simpan', 'alt') + '</div></div>' +
      baris('Rupa The Wandering Gull', D.rupa ? 'Aktif. Terlihat oleh yang sudah memilikinya' : 'Belum aktif. Menyala sendiri saat gelombang 2 dibuka', tb('rupa', D.rupa ? 'Matikan' : 'Nyalakan', 'alt')) +
      '<div class="s6g-sub">Cerita akun ini</div><div class="s6g-row" style="flex-wrap:wrap"><label for="s8gLk">Quest</label><input id="s8gLk" type="number" min="1" max="' + (D.ada + 1) + '" style="width:84px" value="' + D.langkah + '"><div class="mtp-acts">' + tb('lompat', 'Lompat') + tb('buka', 'Buka cerita', 'alt') + '</div></div>' + baris('Ulangi dari awal', 'Hanya akun ini. Gold bab yang pernah cair tidak cair lagi.', tb('ulang', 'Ulangi', 'alt')) +
      baris('Coba panggung', 'Adegan contoh: kartu, mencari orang, teka-teki, dan pelayaran. Tidak mengubah kemajuan.', tb('contoh', 'Coba', 'alt')) +
      '<div class="s6g-sub">Bantu kapten yang macet</div><div class="s6g-row" style="flex-wrap:wrap"><span>Selesaikan satu quest untuknya<small>Hadiah babnya tetap cair.</small></span><input id="s8gBt" type="text" maxlength="40" autocapitalize="off" autocomplete="off" placeholder="nama pengguna" aria-label="Nama pengguna kapten" style="flex:1;min-width:120px;min-height:44px"><div class="mtp-acts">' + tb('bantu', 'Bantu', 'alt') + '</div></div>' +
      '<div class="s6g-sub">Terima jawaban teka-teki</div><div class="s6g-row" style="flex-wrap:wrap"><label>Quest<input id="s8gJn" type="number" min="1" max="120" style="width:72px"></label><label>Bagian<input id="s8gJb" type="number" min="1" max="4" value="1" style="width:60px"></label><input id="s8gJt" type="text" maxlength="60" placeholder="jawaban yang juga benar" aria-label="Jawaban" style="flex:1;min-width:140px;min-height:44px"><div class="mtp-acts">' + tb('jawab', 'Terima', 'alt') + '</div></div>' +
      (D.salah.length ? D.salah.map(function (s) { return baris(aman(s.teks), 'Quest ' + s.n + (s.bagian > 1 ? ', bagian ' + s.bagian : '') + ' &middot; salah ' + s.kali + ' kali', '<button type="button" class="alt" data-a="terima" data-n="' + s.n + '" data-b="' + s.bagian + '" data-t="' + aman(s.teks) + '">Terima</button>'); }).join('') : baris('Belum ada jawaban salah')) +
      '<div class="s6g-sub">Kapten di cerita ini: ' + D.main + ', tamat ' + D.tamat + '</div>' + (D.kapten.map(function (k) { return '<div class="s6g-row"><span>' + aman(k.nama) + '<small>' + aman(k.u) + '</small></span><small>' + (k.langkah >= D.ada ? 'Tamat' : 'Quest ' + (k.langkah + 1) + ', diam ' + lama(k.diam)) + '</small></div>'; }).join('') || baris('Belum ada'));
  }
  function klik(e) {
    var b = e.target.closest && e.target.closest('[data-a]'); if (!b) return; var a = b.getAttribute('data-a'), v = function (i) { return $(i).value.trim(); }, diam = function () { };
    if (a === 'ga') { if (!D.bukaA && !confirm('Buka Saga 8 untuk SEMUA ' + D.berhak + ' kapten yang tamat Saga 6?' + (S8Inti.punya('bab-1') && S8Inti.punya('bab-2') ? '' : '\n\nNaskah Bab 1-6 belum lengkap terpasang. Sebaiknya jangan dibuka dulu.'))) return; act(['gm_gerbang', 'a', D.bukaA ? '0' : '1'], 'Disimpan.').then(segarkan, diam); }
    else if (a === 'gb') { if (!D.bukaB && !confirm('Buka Bab 7-12 untuk semua?' + (S8Inti.punya('bab-3') && S8Inti.punya('bab-4') ? '' : '\n\nNaskah Bab 7-12 belum lengkap terpasang. Sebaiknya jangan dibuka dulu.'))) return; act(['gm_gerbang', 'b', D.bukaB ? '0' : '1'], 'Disimpan.').catch(diam); }
    else if (a === 'lewati') act(['gm_lewati', $('s8gLw').value], 'Disimpan.').catch(diam);
    else if (a === 'rupa') act(['gm_rupa', D.rupa ? '0' : '1'], 'Disimpan.').catch(diam);
    else if (a === 'lompat' || a === 'ulang') { if (a === 'ulang' && !confirm('Ulangi Saga 8 akun ini dari Quest 1?')) return; act(['gm_langkah', a === 'ulang' ? '1' : v('s8gLk')], a === 'ulang' ? 'Kembali ke Quest 1.' : 'Siap di quest itu. Tekan Buka cerita.').then(function () { lupa(a === 'ulang'); segarkan(); }, diam); }
    else if (a === 'bantu') { if (v('s8gBt') && confirm('Selesaikan satu quest untuk ' + v('s8gBt') + '?')) act(['gm_bantu', v('s8gBt')], 'Sudah dibantu satu quest.').catch(diam); }
    else if (a === 'jawab') act(['gm_jawab', v('s8gJn'), v('s8gJb'), v('s8gJt')], 'Diterima. Berlaku sekarang juga.').catch(diam);
    else if (a === 'terima') act(['gm_jawab', b.getAttribute('data-n'), b.getAttribute('data-b'), b.getAttribute('data-t')], 'Diterima. Berlaku sekarang juga.').catch(diam);
    else if (a === 'buka') { if (!(window.state && state.s8)) { msg('Tekan Lompat ke Quest 1 dulu, supaya akun ini punya ceritanya.', true); return; } keluar(function () { S8Inti.buka(); }); }
    else if (a === 'contoh') keluar(contoh);
  }
  function segarkan() { try { loadState(); } catch (e) { } }
  function lupa(semua) { try { Object.keys(localStorage).forEach(function (k) { if (/^mt_seen_s5c_s8_/.test(k)) localStorage.removeItem(k); }); } catch (e) { }   // sinematiknya diputar lagi, supaya bisa diperiksa
    try { var u = String(state.username || 'x'); localStorage.removeItem('mt_s8_titik:' + u); if (semua) for (var i = 1; i <= 12; i++) localStorage.removeItem('mt_seen_s8_bab' + i + ':' + u); } catch (e) { } }
  function keluar(fn) { var t = $('titleScreen'); if (t && !t.classList.contains('hidden')) { msg('Tekan Play dulu, lalu buka lagi panel ini.', true); return; } var p = $('mtGmPanel'); if (p) p.classList.remove('open'); setTimeout(fn, 250); }

  // adegan contoh: panggung sungguhan, tanpa menyentuh server atau kemajuan
  function contoh() {
    S8Inti.buka({ contoh: [
      ['kata', 'syahbandar', ['<i>Ini adegan contoh. Kemajuanmu tidak berubah.</i>', '"Selamat datang, Tuan Kapten. Maaf, saya hanya sedang mencoba suara."'], ['Suaranya bagus', 'Coba lebih pelan']],
      ['cari', { di: 'tavern', samar: 'Cari orang yang selalu tahu siapa berlayar ke mana. Biasanya ia memegang gelas.', jelas: 'Lapau. Di mana lagi.', salah: { bank: 'Banknya sepi. Hanya ada buku utang, dan buku itu tertidur.' } }],
      ['layar', { ke: 'joungjava', teks: 'Pelayaran di dalam cerita. Kapalmu yang asli tetap di dermaga.', jam: 0.7 }],
      ['kata', 'aku', ['"Sampai."']]
    ] });
  }
  function segar() { if (!sudah) { sudah = true; $('s8gBody').addEventListener('click', klik); } return act(['gm_status']).catch(function () { }); }
  return { segar: segar, contoh: contoh };
})();
