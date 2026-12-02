'use strict';
// Tab Kedai Rantau: rupa Seri Tribun (warna, logo PNG, ukuran, saklar) + informasi Kedai. Helper dari app.js lewat window.OPS.
(() => {
  const { $, esc, n0, idr, api, toast, board, table, load, empty, showErr, loaders } = window.OPS;
  let D = null;
  const q1 = (sel, root) => root.querySelector(sel);   // $ dari app.js tidak menerima akar

  const kb = b => (b / 1024).toFixed(b < 10240 ? 1 : 0) + ' KB';
  function paint(card, a, b, size, dx, dy, logoUrl) {
    const pv = q1('.kd-prev', card);
    pv.style.backgroundImage = `linear-gradient(to bottom, ${a.value}, ${b.value})`;   // lewat CSSOM, aman untuk CSP
    const im = q1('img', pv);
    if (logoUrl) { im.hidden = false; if (im.dataset.u !== logoUrl) { im.dataset.u = logoUrl; im.src = logoUrl; } const k = (+size.value || 100) / 100; im.style.transform = `translate(${(+dx.value || 0) * 1.6}px, ${(+dy.value || 0) * 1.6}px) scale(${k})`; }
    else im.hidden = true;
    q1('.kd-sz', card).textContent = (size.value || 100) + '%';
  }

  function renderTribun() {
    const T = D.tribun, cfg = T.cfg, el = $('#kdTribun');
    $('#kdMaks').textContent = kb(T.maks.bytes) + ', sisi terpanjang ' + T.maks.sisi + ' px';
    $('#kdAktif').checked = cfg.aktif; $('#kdAktifTxt').textContent = cfg.aktif ? 'AKTIF: logo & warna kustom tampil di game' : 'NONAKTIF: game memakai emblem orisinal';
    el.innerHTML = '<div class="kd-grid">' + T.item.map(it => {
      const o = cfg.items[it.id], f = T.berkas[it.id];
      return `<div class="kd-card" data-id="${esc(it.id)}" data-off="${o.on ? 0 : 1}">
        <div class="kd-top"><b>${esc(it.nama)}</b><label class="field field--inline"><span>Aktif</span><input class="kd-on" type="checkbox" name="on-${esc(it.id)}"${o.on ? ' checked' : ''}></label></div>
        <div class="kd-prev"><img alt="Pratinjau logo" hidden><small>pratinjau kasar</small></div>
        <div class="kd-row">
          <label>Warna atas<input class="kd-a" type="color" name="a-${esc(it.id)}" value="${esc(o.a)}"></label>
          <label>Warna bawah<input class="kd-b" type="color" name="b-${esc(it.id)}" value="${esc(o.b)}"></label>
          <button type="button" class="btn btn--small kd-reset">Warna &amp; ukuran bawaan</button>
        </div>
        <div class="kd-row">
          <label>Ukuran logo <span class="kd-sz"></span><input class="kd-size" type="range" min="30" max="160" step="5" name="size-${esc(it.id)}" value="${o.size}"></label>
          <label>Geser X<input class="kd-dx" type="number" min="-30" max="30" name="dx-${esc(it.id)}" value="${o.dx}"></label>
          <label>Geser Y<input class="kd-dy" type="number" min="-30" max="30" name="dy-${esc(it.id)}" value="${o.dy}"></label>
        </div>
        <div class="kd-row"><label>Logo (PNG)<input class="kd-file" type="file" accept="image/png" name="file-${esc(it.id)}"></label></div>
        <div class="kd-meta">${o.logo ? (f && f.hilang ? 'Berkas logo HILANG di server.' : `Logo di server: ${esc(o.logo)} · ${f ? f.w + '×' + f.h + ' px · ' + kb(f.bytes) : ''}`) : 'Belum ada logo: game memakai emblem orisinal.'}</div>
        <div class="kd-row"><button type="button" class="btn btn--primary btn--small kd-save">Simpan</button>${o.logo ? '<button type="button" class="btn btn--small kd-del">Hapus logo</button>' : ''}</div>
      </div>`;
    }).join('') + '</div>';
    el.querySelectorAll('.kd-card').forEach(card => {
      const id = card.dataset.id, o = cfg.items[id];
      const a = q1('.kd-a', card), b = q1('.kd-b', card), size = q1('.kd-size', card), dx = q1('.kd-dx', card), dy = q1('.kd-dy', card);
      const url = () => o.logo ? '/api/kedai/logo?id=' + encodeURIComponent(id) + '&v=' + encodeURIComponent(o.logo) : '';
      let pendingUrl = '';
      const go = () => paint(card, a, b, size, dx, dy, pendingUrl || url());
      [a, b, size, dx, dy].forEach(x => x.addEventListener('input', go)); go();
      q1('.kd-file', card).addEventListener('change', e => {
        const f = e.target.files[0]; if (!f) { pendingUrl = ''; go(); return; }
        if (f.type !== 'image/png') { toast('Hanya berkas PNG.'); e.target.value = ''; return; }
        if (f.size > T.maks.bytes) { toast('PNG terlalu besar (maks ' + kb(T.maks.bytes) + ').'); e.target.value = ''; return; }
        const rd = new FileReader(); rd.onload = () => { pendingUrl = String(rd.result); go(); }; rd.readAsDataURL(f);   // data: diizinkan CSP (blob: tidak)
      });
      q1('.kd-reset', card).addEventListener('click', () => {
        const d = T.item.find(x => x.id === id); a.value = d.a; b.value = d.b; size.value = 100; dx.value = 0; dy.value = 0; go();
      });
      q1('.kd-save', card).addEventListener('click', async ev => {
        const btn = ev.currentTarget; btn.disabled = true;
        try {
          const file = q1('.kd-file', card).files[0];
          if (file) {
            const b64 = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(new Error('gagal membaca berkas')); r.readAsDataURL(file); });
            D.tribun = await api('/api/kedai/logo', { method: 'POST', body: JSON.stringify({ id, png: b64 }) });
          }
          D.tribun = await api('/api/kedai/tribun', { method: 'POST', body: JSON.stringify({ items: { [id]: { on: q1('.kd-on', card).checked, a: a.value, b: b.value, size: +size.value, dx: +dx.value, dy: +dy.value } } }) });
          toast('Tersimpan. Game memakai ini setelah dimuat ulang.'); renderTribun();
        } catch (e) { toast(e.message); btn.disabled = false; }
      });
      const del = q1('.kd-del', card);
      if (del) del.addEventListener('click', async () => {
        if (!confirm('Hapus logo ' + id + ' dari server? Game kembali ke emblem orisinal untuk layar ini.')) return;
        try { D.tribun = await api('/api/kedai/logo/hapus', { method: 'POST', body: JSON.stringify({ id }) }); toast('Logo dihapus.'); renderTribun(); } catch (e) { toast(e.message); }
      });
      q1('.kd-on', card).addEventListener('change', e => { card.dataset.off = e.target.checked ? 0 : 1; });
    });
  }

  function section(el, key, fn) {
    if (D[key] == null) { showErr(el, (D.errors && D.errors[key]) || 'tidak ada data', () => refreshKd(true)); return; }
    el.removeAttribute('aria-busy'); fn(D[key]);
  }
  function renderInfo() {
    const r = D.ringkas, el = $('#kdBoard');
    if (!r) showErr(el, (D.errors && D.errors.ringkas) || 'tidak ada data', () => refreshKd(true));
    else el.innerHTML = board([
      { k: 'Item aktif', v: n0(r.item_aktif), s: `${n0(r.rupa)} rupa · ${n0(r.jasa)} jasa · ${n0(r.hadiah)} hadiah · ${n0(r.item_mati)} nonaktif` },
      { k: 'Kepemilikan', v: n0(r.kepemilikan), s: `${n0(r.pembeli)} dari ${n0(r.kapten)} kapten punya item` },
      { k: 'Keping beredar', v: D.beredar ? idr(D.beredar.total) : '-', s: D.beredar ? n0(D.beredar.pemilik) + ' kapten memegang Keping' : '' },
      { k: 'Pengali harga', v: '×' + r.pengali_harga, s: 'config KedaiPriceMul' },
    ], 4);
    section($('#kdKeping'), 'keping', rows => { $('#kdKeping').innerHTML = table([
      { h: 'Rentang', k: 'label', cls: () => 'name' }, { h: 'Keping keluar', k: 'keluar', num: 1, f: x => n0(x.keluar) },
      { h: 'Transaksi', k: 'transaksi', num: 1, f: x => n0(x.transaksi) }, { h: 'Kapten', k: 'kapten', num: 1, f: x => n0(x.kapten) }], rows); });
    section($('#kdHarian'), 'harian', rows => { $('#kdHarian').innerHTML = rows.length ? table([
      { h: 'Hari', k: 'hari' }, { h: 'Transaksi', k: 'transaksi', num: 1, f: x => n0(x.transaksi) }, { h: 'Kapten', k: 'kapten', num: 1, f: x => n0(x.kapten) }, { h: 'Keping', k: 'keping', num: 1, f: x => n0(x.keping) }], rows) : '<div class="empty">Belum ada pembelian di Kedai.</div>'; });
    section($('#kdTribunInfo'), 'tribun', rows => { $('#kdTribunInfo').innerHTML = rows.length ? table([
      { h: 'Layar', k: 'name', cls: () => 'name' }, { h: 'Harga kini', k: 'harga_kini', num: 1, f: x => n0(x.harga_kini) }, { h: 'Pemilik', k: 'pemilik', num: 1, f: x => n0(x.pemilik) },
      { h: 'Sedang dipasang', k: 'dipasang', num: 1, f: x => n0(x.dipasang) }, { h: 'Dijual', k: 'active', f: x => x.active ? 'ya' : 'tidak' }], rows) : '<div class="empty">Migrasi 0120 belum dijalankan.</div>'; });
    section($('#kdSlot'), 'slot', rows => { $('#kdSlot').innerHTML = table([
      { h: 'Slot / rak', k: 'slot', cls: () => 'name' }, { h: 'Item', k: 'jumlah', num: 1, f: x => n0(x.jumlah) }, { h: 'Aktif', k: 'aktif', num: 1, f: x => n0(x.aktif) }, { h: 'Hadiah (tidak dijual)', k: 'hadiah', num: 1, f: x => n0(x.hadiah) }], rows); });
    section($('#kdPopuler'), 'populer', rows => { $('#kdPopuler').innerHTML = table([
      { h: 'Item', k: 'name', cls: () => 'name' }, { h: 'Rak/slot', k: 'rak', f: x => x.rak + (x.slot ? ' / ' + x.slot : '') }, { h: 'Langka', k: 'rarity' },
      { h: 'Harga kini', k: 'harga_kini', num: 1, f: x => x.exclusive ? 'hadiah' : n0(x.harga_kini) }, { h: 'Pemilik', k: 'pemilik', num: 1, f: x => n0(x.pemilik) },
      { h: '+7 hari', k: 'baru_7h', num: 1, f: x => n0(x.baru_7h) }, { h: 'Aktif', k: 'active', f: x => x.active ? 'ya' : 'nonaktif' }], rows, { tall: true }); });
  }

  async function refreshKd(force) {
    D = await api('/api/kedai' + (force ? '?fresh=1' : ''));
    $('#kdStamp').textContent = 'Diambil ' + new Date(D.at).toLocaleTimeString('id-ID');
    // jangan timpa isian yang sedang diedit saat muat ulang otomatis: kartu hanya digambar ulang bila belum ada
    if (!$('#kdTribun .kd-card') || force === true) renderTribun();
    renderInfo();
  }
  $('#kdRefresh').addEventListener('click', () => load(['#kdBoard'], () => refreshKd(true)).catch(() => {}));
  $('#kdAktif').addEventListener('change', async e => {
    try { D.tribun = await api('/api/kedai/tribun', { method: 'POST', body: JSON.stringify({ aktif: e.target.checked }) }); toast(e.target.checked ? 'Logo & warna kustom AKTIF.' : 'Dinonaktifkan: game memakai emblem orisinal.'); renderTribun(); }
    catch (err) { toast(err.message); e.target.checked = !e.target.checked; }
  });
  loaders.kedai = () => load(['#kdBoard', '#kdTribun', '#kdKeping', '#kdHarian', '#kdTribunInfo', '#kdSlot', '#kdPopuler'], () => refreshKd(!$('#kdTribun .kd-card')));
})();
