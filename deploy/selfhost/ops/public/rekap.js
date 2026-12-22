'use strict';
// Tab Rekap: Rekap Pelayaran 2026. Status pembekuan, Hall of Fame, daftar kapten, dan ekspor (CSV / JSON). Hanya baca.
// Memakai helper dari app.js lewat window.OPS. Pembekuan dan RekapOpen diatur dari game (GM) dan game.config, bukan dari sini.
(() => {
  const { $, esc, n0, api, toast, board, table, load, empty, showErr, loaders, NF1 } = window.OPS;
  let D = null;
  const KAT = { jarak: 'Pelaut Terjauh (mil)', nolife: 'Si Paling No Life (jam aktif)', kas: 'Pedagang TooGood (selisih kas)', tambat: 'Paling Rajin Tambat (ke galangan)', taruhan: 'Paling Berani Bertaruh (taruhan duel)' };

  async function fetchMain(force) {
    D = await api('/api/rekap' + (force ? '?fresh=1' : ''));
    $('#rkStamp').textContent = 'Diambil ' + new Date(D.at).toLocaleTimeString('id-ID');
  }
  function renderBoard() {
    const el = $('#rkBoard'), r = D && D.ringkas;
    if (!r) { showErr(el, (D && D.errors && D.errors.ringkas) || 'tidak ada data', () => refreshRk(true)); return; }
    const buka = (D.config || []).find(c => c.key === 'RekapOpen');
    const utuh = r.sisa === 0 && r.pemain > 0;
    el.innerHTML = board([
      { k: 'Kapten beku', v: n0(r.beku) + ' / ' + n0(r.pemain), s: r.beku_akhir ? 'terakhir ' + r.beku_akhir + ' WIB' : 'belum ada yang dibekukan', level: r.beku === 0 ? '' : utuh ? 'ok' : 'warn', word: utuh ? 'LENGKAP' : r.beku ? 'SEBAGIAN' : '' },
      { k: 'Belum dibekukan', v: n0(r.sisa), s: utuh ? 'semua pemain sudah punya rekap' : 'tekan Bekukan Rekap di panel GM (game) sampai 0' },
      { k: 'Hall of Fame', v: r.global_ada ? 'Sudah disusun' : 'Belum', s: r.global_ada ? n0(r.peserta) + ' peserta · ' + r.global_dihitung + ' WIB' : 'disusun otomatis saat pembekuan selesai', level: r.global_ada ? 'ok' : (utuh ? 'warn' : '') },
      { k: 'Sudah dilihat pemain', v: n0(r.dilihat), s: n0(r.lengkap) + ' sampai halaman terakhir' },
      { k: 'Gerbang RekapOpen', v: buka && buka.value === '1' ? 'BUKA' : 'TUTUP', s: buka && buka.value === '1' ? 'pemain melihat undangan' : 'pemain belum melihat undangan', level: buka && buka.value === '1' ? 'ok' : '' },
    ], 5);
  }
  function renderConfig() {
    const el = $('#rkConfig');
    if (!D || !D.config) { showErr(el, (D && D.errors && D.errors.config) || 'tidak ada data', () => refreshRk(true)); return; }
    el.innerHTML = table([{ h: 'Kunci', k: 'key', cls: () => 'name' }, { h: 'Nilai', k: 'value' }], D.config.map(c => ({ key: c.key, value: c.value === '' ? '(kosong)' : c.value })));
  }
  function renderHof() {
    const el = $('#rkHof');
    if (!D || !D.hof) { showErr(el, (D && D.errors && D.errors.hof) || 'tidak ada data', () => refreshRk(true)); return; }
    if (!D.hof.length) { empty(el, '<b>Hall of Fame belum disusun.</b> Muncul otomatis setelah semua kapten dibekukan.'); return; }
    el.innerHTML = table([
      { h: 'Kategori', k: 'kategori', f: r => KAT[r.kategori] || r.kategori }, { h: 'No.', k: 'no', num: 1, f: r => n0(r.no) },
      { h: 'Nama', k: 'nama', cls: () => 'name' }, { h: 'Nilai', k: 'nilai', num: 1, f: r => NF1.format(r.nilai) },
    ], D.hof);
  }
  function renderDaftar() {
    const el = $('#rkDaftar');
    if (!D || !D.daftar) { showErr(el, (D && D.errors && D.errors.daftar) || 'tidak ada data', () => refreshRk(true)); return; }
    if (!D.daftar.length) { empty(el, '<b>Belum ada rekap.</b> Pembekuan dilakukan GM sesudah cutoff (lihat Rencana Coding Rekap).'); return; }
    const f = ($('#rkCari').value || '').trim().toLowerCase();
    const rows = f ? D.daftar.filter(r => (r.kapten + ' ' + r.username).toLowerCase().includes(f)) : D.daftar;
    if (!rows.length) { empty(el, 'Tidak ada kapten yang cocok.'); return; }
    el.innerHTML = table([
      { h: 'Kapten', k: 'kapten', html: 1, f: r => esc(r.kapten) + ` <span class="dim">${esc(r.username)}</span>`, cls: () => 'name' },
      { h: 'Hari', k: 'hari_aktif', num: 1, f: r => n0(r.hari_aktif) }, { h: 'Layar', k: 'berlayar', num: 1, f: r => n0(r.berlayar) },
      { h: 'Jarak (mil)', k: 'jarak', num: 1, f: r => r.jarak == null ? '-' : NF1.format(r.jarak) }, { h: 'Jam aktif', k: 'jam_aktif', num: 1, f: r => n0(r.jam_aktif) },
      { h: 'Selisih kas', k: 'selisih_kas', num: 1, f: r => n0(r.selisih_kas) }, { h: 'Tempur menang', k: 'tempur_menang', num: 1, f: r => n0(r.tempur_menang) },
      { h: 'No. Jarak', k: 'no_jarak', num: 1, f: r => r.no_jarak == null ? '-' : '#' + r.no_jarak }, { h: 'No. Jam', k: 'no_nolife', num: 1, f: r => r.no_nolife == null ? '-' : '#' + r.no_nolife },
      { h: 'Dilihat', k: 'dilihat', f: r => r.dilihat ? 'ya' : '-' }, { h: 'Tamat', k: 'lengkap', f: r => r.lengkap ? 'ya' : '-' },
    ], rows, { tall: true });
    $('#rkCount').textContent = rows.length + ' dari ' + D.daftar.length + ' kapten';
  }
  async function refreshRk(force) {
    const ids = ['#rkBoard', '#rkConfig', '#rkHof', '#rkDaftar'];
    if (force) ids.forEach(id => { const e = $(id); if (e) delete e.dataset.ready; });
    await load(ids, async () => { if (!D || force) await fetchMain(force); renderBoard(); renderConfig(); renderHof(); renderDaftar(); });
  }
  loaders.rekap = () => refreshRk(false);

  // Unduh lewat fetch supaya galat server tampil sebagai pesan (bukan berkas rusak) dan nama berkas diambil dari server.
  async function unduh(jenis, tombol) {
    tombol.disabled = true;
    try {
      const r = await fetch('/api/rekap/ekspor?jenis=' + encodeURIComponent(jenis), { credentials: 'same-origin' });
      if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || 'HTTP ' + r.status); }
      const m = /filename="([^"]+)"/.exec(r.headers.get('Content-Disposition') || ''), nama = m ? m[1] : 'rekap-pelayaran-' + jenis;
      const blob = await r.blob(), u = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = u; a.download = nama; document.body.appendChild(a); a.click();
      setTimeout(() => { a.remove(); URL.revokeObjectURL(u); }, 2000);
      toast('Diunduh: ' + nama);
    } catch (e) { toast(e.message); }
    tombol.disabled = false;
  }
  $('#rkRefresh').addEventListener('click', async () => { const b = $('#rkRefresh'); b.disabled = true; try { await refreshRk(true); toast('Rekap dimuat ulang.'); } catch (e) { toast(e.message); } b.disabled = false; });
  $('#rkEkspor').addEventListener('click', e => { const b = e.target.closest('button[data-jenis]'); if (b) unduh(b.dataset.jenis, b); });
  let t; $('#rkCari').addEventListener('input', () => { clearTimeout(t); t = setTimeout(renderDaftar, 250); });
})();
