// Murka JD · sesudah quest usai, sisa quest tidak tampil lagi: blok lumbung, gosip quest, S2 dan sinematik bagi yang tidak ikut.
const { dunia, assert, src } = require('./jd-dunia');

const sinema = (w) => w.sb.MTCine.plays.map((p) => p.kind);

// 1. blok "Lumbung terapung" di panel Misi: tampil selagi quest berjalan, hilang sesudah usai
{
  const w = dunia({ judul: false });
  let isi = '', dibuang = 0;
  const wadah = { className: '', insertAdjacentHTML: (p, h) => { isi += h; }, querySelectorAll: () => [], querySelector: () => null, remove: () => { dibuang++; } };
  const konten = { querySelector: () => null, insertBefore: () => { }, firstChild: null };
  const asliId = w.doc.getElementById;
  w.doc.getElementById = (id) => (id === 'modalContent' ? konten : asliId(id));
  w.doc.createElement = () => wadah;
  w.sb.setModal_ = () => { }; w.sb.currentPanel = 'tasks';
  w.run('JdSerbu');
  const isiUntuk = (fase) => {
    isi = ''; dibuang = 0;
    w.sb.state.jd = { fase, now: 1, lumbung: { barat: 0, tengah: 0, timur: 0 }, putus: true, q: { peserta: true, step: 10 } };
    w.sb.JDSerbu.dekor();
    return isi;
  };
  for (const fase of ['cegat2', 'serbu', 'gelanggang']) assert(isiUntuk(fase).includes('Lumbung terapung'), fase + ': blok lumbung masih tampil');
  for (const fase of ['selesai', 'off']) assert(isiUntuk(fase) === '' && dibuang === 1, fase + ': blok lumbung dibuang');
}

// 2. sinematik: sesudah usai, yang tidak ikut tidak disuguhi S1/S2/S3; peserta tetap menonton yang terlewat, tanpa S2
{
  const jd = (w, fase, peserta) => ({ fase, now: w.T.now, usirAt: 5, cukup: true, q: { peserta }, cine: { muncul: 1, umpan: { at: 2, nama: [] } } });
  const putar = (fase, peserta, dilihat) => {
    const w = dunia({ judul: false }); w.run('JhonpeaceDandy');
    let toast = 0; w.sb.showToast = () => { toast++; };
    for (const k of dilihat || []) w.simpan['mt_seen_jd_' + k + ':abuy'] = '1';
    w.sb.applyFreshState_({ jd: jd(w, fase, peserta) });
    return { sinema: sinema(w), toast, simpan: w.simpan };
  };
  assert(putar('cegat2', false).sinema[0] === 'jd_muncul', 'selagi quest berjalan S1 tayang untuk siapa pun');
  const luar = putar('selesai', false);
  assert(luar.sinema.length === 0 && luar.toast === 0, 'usai, bukan peserta: tanpa sinematik lama dan tanpa pemberitahuan');
  assert(!luar.simpan['mt_seen_jd_muncul:abuy'], 'adegan tidak ditandai sudah dilihat');
  assert(putar('selesai', true).sinema[0] === 'jd_muncul', 'usai, peserta yang belum menonton S1 tetap mendapatnya');
  assert(putar('selesai', true, ['muncul']).sinema[0] === 'jd_umpan', 'usai, peserta yang belum menonton S3 tetap mendapatnya');
  const sudah = putar('selesai', true, ['muncul', 'umpan']);
  assert(sudah.sinema.length === 0 && sudah.toast === 0, 'usai: pengusiran (S2) tidak tayang lagi');
}

// 3. gosip quest berhenti sesudah usai
{
  const gosip = (fase) => {
    const w = dunia({ judul: false });
    w.sb.MTGosip = { lines: () => ['biasa1', 'biasa2', 'biasa3'] };
    w.run('JhonpeaceDandy');
    w.sb.state.jd = { fase, now: Date.UTC(2027, 0, 3), gosip: 0, mbGugur: true, bobby: true };
    return Array.from(w.sb.MTGosip.lines('sunda_empire'));
  };
  assert(gosip('serbu')[0].includes('Bobby'), 'selagi berjalan gosip quest di depan');
  for (const fase of ['selesai', 'off']) assert(gosip(fase).join('|') === 'biasa1|biasa2|biasa3', fase + ': gosip biasa saja');
}

// 4. lobi Gelanggang: kotak Panggung Agung tidak dibangun sesudah usai
assert(/if \(usai\) tampilJd = false;/.test(src('Gelanggang')), 'kotak Panggung Agung dipagari keadaan usai');

console.log('0257 jd-usai-bersih: semua pemeriksaan lulus');
