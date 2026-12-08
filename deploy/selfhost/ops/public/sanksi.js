'use strict';
// Sanksi kapten (Guardian, migrasi 0132) di tab Penjaga: beri peringatan / bekukan / suspend / banned, dan cabut.
(() => {
  const { $, $$, esc, api, toast, table, empty, loaders, st } = window.OPS;
  const JN = { peringatan: 'Peringatan', bekukan: 'Bekukan dagang', suspend: 'Suspend', banned: 'Banned' };
  // tanda Penjaga -> alasan bawaan
  const DARI_TANDA = { ledakan: 'skrip', mesin: 'skrip', repetisi: 'skrip', nonstop: 'skrip', loop: 'peta_harta', sumber: 'peta_harta',
    lonjakan: 'eksploit', transfer: 'pindah_gold', akunbaru: 'pindah_gold', pingpong: 'pindah_gold', bursa: 'bursa', dadu: 'dadu', duel_alir: 'pindah_gold' };
  let D = null;
  const jenis = () => ($$('#skForm input[name="skJenis"]').find(r => r.checked) || {}).value || 'peringatan';
  const msg = (t, lv) => { const e = $('#skMsg'); e.textContent = t || ''; e.dataset.level = lv || ''; };

  function preview() {
    const j = jenis(), a = D && D.alasan.find(x => x.kode === $('#skKode').value);
    const durasi = j === 'bekukan' || j === 'suspend';
    $('#skJamL').classList.toggle('hidden', !durasi);
    $('#skGo').textContent = 'Beri ' + JN[j].toLowerCase();
    const lama = durasi ? ` selama ${$('#skJam').selectedOptions[0].textContent}` : j === 'banned' ? ' secara permanen' : '';
    $('#skPrev').innerHTML = a ? `Pemain membaca: <b>${esc(a.kalimat)}</b>${j === 'peringatan' ? ' Kartu peringatan muncul sekali saat login.' : j === 'bekukan' ? ` Dagang, Bursa, transfer, PM, Kasino dan Kongsi ditolak${esc(lama)}.` : ` Akun tidak bisa dipakai${esc(lama)}, obrolan tertutup.`}` : '';
  }
  function renderList() {
    const el = $('#skList'); el.removeAttribute('aria-busy');
    const L = (D.list || []).filter(x => x.aktif);
    if (!L.length) { empty(el, 'Tidak ada sanksi aktif.'); return; }
    el.innerHTML = table([
      { h: 'Kapten', k: 'kapten', html: 1, f: r => `<a class="lnk" href="#/audit?b=jejak&k=${encodeURIComponent(r.kapten)}">${esc(r.kapten)}</a> <span class="dim">${esc(r.username)}</span>` },
      { h: 'Jenis', k: 'jenis', html: 1, f: r => st(r.jenis === 'banned' || r.jenis === 'suspend' ? 'bad' : r.jenis === 'bekukan' ? 'warn' : '', JN[r.jenis] || r.jenis) },
      { h: 'Sampai', k: 'sampaiTx', f: r => r.sampaiTx || (r.jenis === 'banned' ? 'permanen' : r.jenis === 'peringatan' ? 'belum dibaca' : '-') },
      { h: 'Alasan', k: 'alasan', cls: () => 'wrap' }, { h: 'Oleh', k: 'oleh', cls: () => 'dim' }, { h: 'Catatan', k: 'catatan', cls: () => 'wrap dim' },
      { h: '', k: 'x', html: 1, f: r => `<button type="button" class="btn btn--small" data-cabut="${r.id}">Cabut</button>` },
    ], L);
  }
  async function load() {
    D = await api('/api/sanksi');
    const off = !D.aktif;
    $('#skOff').classList.toggle('hidden', !off);
    $('#skForm').classList.toggle('hidden', off);
    if (off) { $('#skOff').textContent = 'Sanksi belum aktif di server: jalankan workflow VPS deploy supaya role mt_ops_sanksi terpasang.'; empty($('#skList'), 'Belum tersedia.'); return; }
    const cur = $('#skKode').value;
    $('#skKode').innerHTML = D.alasan.map(a => `<option value="${esc(a.kode)}">${esc(a.judul)}</option>`).join('');
    if (cur) $('#skKode').value = cur;
    renderList(); preview();
  }
  function isiDari(username, tanda) {
    $('#skUser').value = username;
    const k = DARI_TANDA[tanda]; if (k && D && D.alasan.some(a => a.kode === k)) $('#skKode').value = k;
    preview(); $('#skBlok').scrollIntoView({ block: 'start' }); $('#skUser').focus();
  }

  $('#skForm').addEventListener('change', preview);
  $('#skForm').addEventListener('submit', async e => {
    e.preventDefault();
    const j = jenis(), u = $('#skUser').value.trim();
    if (!u) { msg('Isi username kapten.', 'bad'); return; }
    const durasi = j === 'bekukan' || j === 'suspend';
    if (!confirm(`Beri ${JN[j].toLowerCase()} untuk ${u}${durasi ? ' selama ' + $('#skJam').selectedOptions[0].textContent : j === 'banned' ? ' secara permanen' : ''}?`)) return;
    $('#skGo').disabled = true; msg('Mengirim…');
    try {
      const r = await api('/api/sanksi/beri', { method: 'POST', body: JSON.stringify({ username: u, jenis: j, kode: $('#skKode').value, jam: durasi ? +$('#skJam').value : null, catatan: $('#skCatatan').value.trim() }) });
      msg(`${JN[j]} untuk ${u} berlaku${r.sampai ? ' sampai ' + r.sampai : ''}.`, 'ok');
      $('#skUser').value = ''; $('#skCatatan').value = '';
      await load();
    } catch (err) { msg('Gagal: ' + err.message, 'bad'); }
    $('#skGo').disabled = false;
  });
  $('section[data-panel="penjaga"]').addEventListener('click', async e => {
    const s = e.target.closest('[data-sanksi]'); if (s) { isiDari(s.dataset.sanksi, s.dataset.tanda); return; }
    const c = e.target.closest('[data-cabut]'); if (!c) return;
    const r = D && D.list.find(x => String(x.id) === c.dataset.cabut);
    if (!confirm(`Cabut ${r ? JN[r.jenis].toLowerCase() + ' untuk ' + r.username : 'sanksi ini'}? Pembekuan kapal, bunga, dan Kongsi dikembalikan.`)) return;
    c.disabled = true;
    try { await api('/api/sanksi/cabut', { method: 'POST', body: JSON.stringify({ id: Number(c.dataset.cabut) }) }); toast('Sanksi dicabut.'); await load(); }
    catch (err) { toast(err.message); c.disabled = false; }
  });

  // dimuat bersama tab Penjaga
  const prev = loaders.penjaga;
  loaders.penjaga = async () => {
    const p = prev ? prev() : null;
    try { await load(); } catch (err) { msg(err.message, 'bad'); }
    // daftar username untuk isian, dari data kapten
    if (!$('#skUsers').options.length) api('/api/kapten').then(k => { $('#skUsers').innerHTML = (k.pemain || []).map(r => `<option value="${esc(r.username)}">${esc(r.pemain)}</option>`).join(''); }).catch(() => {});
    return p;
  };
})();
