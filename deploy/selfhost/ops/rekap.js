// Query dan ekspor tab Rekap (Rekap Pelayaran 2026). HANYA BACA, role mt_ops_ro (izin select ada di migrasi 0202).
// Sumber: game.rekap_snapshot (satu baris per kapten, dibekukan GM sesudah cutoff) dan game.rekap_global (Hall of Fame + peringkat).
// Bagian murni (tanpa DB) di bawah: pembentuk CSV, nama berkas, dan perakit berkas ekspor; diuji di test/0205-ops-rekap.test.js.
'use strict';

const WIB = c => `to_char(${c} at time zone 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI:SS')`;
const NAMA = `coalesce(nullif(p.character_name, ''), p.username)`;
// Tahun rekap = config RekapTahun (bawaan 2026), sama seperti api_gmrekap.
const TAHUN = `coalesce(nullif((select value from game.config where key = 'RekapTahun'), '')::int, 2026)`;
const ANGKA = (path, tipe) => `nullif(s.data #>> '{${path}}', '')::${tipe}`;

const Q = {
  ringkas: `
select ${TAHUN} as tahun,
  (select count(*)::int from game.players) as pemain,
  (select count(*)::int from game.rekap_snapshot s where s.tahun = ${TAHUN}) as beku,
  (select count(*)::int from game.players p where not exists (select 1 from game.rekap_snapshot s where s.player_id = p.player_id and s.tahun = ${TAHUN})) as sisa,
  (select count(*)::int from game.rekap_snapshot s where s.tahun = ${TAHUN} and s.dilihat_at is not null) as dilihat,
  (select count(*)::int from game.rekap_snapshot s where s.tahun = ${TAHUN} and s.lengkap_at is not null) as lengkap,
  (select ${WIB('min(s.dihitung_at)')} from game.rekap_snapshot s where s.tahun = ${TAHUN}) as beku_awal,
  (select ${WIB('max(s.dihitung_at)')} from game.rekap_snapshot s where s.tahun = ${TAHUN}) as beku_akhir,
  (select ${WIB('g.cutoff')} from game.rekap_global g where g.tahun = ${TAHUN}) as cutoff,
  (select ${WIB('g.dihitung_at')} from game.rekap_global g where g.tahun = ${TAHUN}) as global_dihitung,
  (select g.data ->> 'peserta' from game.rekap_global g where g.tahun = ${TAHUN})::int as peserta,
  exists (select 1 from game.rekap_global g where g.tahun = ${TAHUN}) as global_ada`,

  config: `select key, value from game.config where key like 'Rekap%' order by key`,

  hof: `
select h.k as kategori, (e.v ->> 'no')::int as no, e.v ->> 'nama' as nama, (e.v ->> 'nilai')::float8 as nilai
from game.rekap_global g, jsonb_each(g.data -> 'hof') h(k, tops), jsonb_array_elements(h.tops) e(v)
where g.tahun = ${TAHUN}
order by h.k, (e.v ->> 'no')::int, e.v ->> 'nama'`,

  // Satu baris per kapten yang sudah beku. Peringkat dibaca dari rekap_global (kunci = player_id).
  daftar: `
select ${NAMA} as kapten, p.username, s.versi,
  ${ANGKA('profil,hariAktif', 'int')} as hari_aktif,
  ${ANGKA('pelayaran,berlayar', 'int')} as berlayar,
  ${ANGKA('pelayaran,mendarat', 'int')} as mendarat,
  ${ANGKA('pelayaran,kotaUnik', 'int')} as kota_unik,
  ${ANGKA('pelayaran,jarak', 'float8')} as jarak,
  ${ANGKA('aktivitas,jamAktif', 'int')} as jam_aktif,
  ${ANGKA('dagang,selisihKas', 'float8')} as selisih_kas,
  ${ANGKA('perbaikan,n', 'int')} as perbaikan,
  ${ANGKA('tempur,menang', 'int')} as tempur_menang,
  ${ANGKA('duel,n', 'int')} as duel,
  ${ANGKA('pancing,tangkapan', 'int')} as tangkapan,
  ${ANGKA('quest,saga1', 'text')} is not null as ada_saga1,
  (g.data -> 'peringkat' -> s.player_id::text -> 'jarak' ->> 'no')::int as no_jarak,
  (g.data -> 'peringkat' -> s.player_id::text -> 'nolife' ->> 'no')::int as no_nolife,
  (g.data -> 'peringkat' -> s.player_id::text -> 'kas' ->> 'no')::int as no_kas,
  (g.data -> 'peringkat' -> s.player_id::text -> 'tambat' ->> 'no')::int as no_tambat,
  (g.data -> 'peringkat' -> s.player_id::text -> 'taruhan' ->> 'no')::int as no_taruhan,
  ${WIB('s.dihitung_at')} as dibekukan, ${WIB('s.dilihat_at')} as dilihat, ${WIB('s.lengkap_at')} as lengkap
from game.rekap_snapshot s
join game.players p on p.player_id = s.player_id
left join game.rekap_global g on g.tahun = s.tahun
where s.tahun = ${TAHUN}
order by ${ANGKA('aktivitas,jamAktif', 'int')} desc nulls last, ${NAMA}`,

  // Arsip lengkap (isi tiap halaman rekap per kapten). Dipakai hanya oleh ekspor JSON.
  arsip: `
select s.player_id::text as player_id, p.username, p.character_name, s.tahun, s.versi,
  ${WIB('s.cutoff')} as cutoff, ${WIB('s.dihitung_at')} as dibekukan, ${WIB('s.dilihat_at')} as dilihat, ${WIB('s.lengkap_at')} as lengkap, s.data
from game.rekap_snapshot s join game.players p on p.player_id = s.player_id
where s.tahun = ${TAHUN}
order by p.created_at, s.player_id`,

  arsipGlobal: `select tahun, versi, ${WIB('cutoff')} as cutoff, ${WIB('dihitung_at')} as dibekukan, data from game.rekap_global where tahun = ${TAHUN}`,
};

// ---------------------------------------------------------------------
// Bagian murni
// ---------------------------------------------------------------------
const JENIS = {
  kapten: { ext: 'csv', slug: 'semua-kapten', type: 'text/csv; charset=utf-8' },
  hof: { ext: 'csv', slug: 'hall-of-fame', type: 'text/csv; charset=utf-8' },
  arsip: { ext: 'json', slug: 'arsip-lengkap', type: 'application/json; charset=utf-8' },
};

const KOLOM_KAPTEN = [
  ['kapten', 'Kapten'], ['username', 'Username'], ['hari_aktif', 'Hari aktif'], ['berlayar', 'Kali berlayar'], ['mendarat', 'Kali merapat'],
  ['kota_unik', 'Dermaga berbeda'], ['jarak', 'Jarak (mil)'], ['jam_aktif', 'Jam aktif'], ['selisih_kas', 'Selisih kas dagang'], ['perbaikan', 'Ke galangan'],
  ['tempur_menang', 'Tempur menang'], ['duel', 'Duel'], ['tangkapan', 'Tangkapan ikan'], ['no_jarak', 'No. Pelaut Terjauh'], ['no_nolife', 'No. No Life'],
  ['no_kas', 'No. Selisih Kas'], ['no_tambat', 'No. Paling Rajin Tambat'], ['no_taruhan', 'No. Paling Berani Bertaruh'],
  ['dibekukan', 'Dibekukan (WIB)'], ['dilihat', 'Dilihat (WIB)'], ['lengkap', 'Sampai halaman akhir (WIB)'],
];
const KOLOM_HOF = [['kategori', 'Kategori'], ['no', 'No.'], ['nama', 'Nama'], ['nilai', 'Nilai']];

// Sel CSV: kutip bila perlu; teks yang diawali = + - @ (atau tab/CR) diberi ' di depan supaya tidak dibaca sebagai rumus oleh Excel/Sheets
// (nama kapten diisi pemain). Angka tidak disentuh, jadi angka negatif tetap angka.
function sel(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function csv(kolom, baris) {
  const out = [kolom.map(k => sel(k[1])).join(',')];
  for (const r of baris || []) out.push(kolom.map(k => sel(r[k[0]])).join(','));
  return '\ufeff' + out.join('\r\n') + '\r\n';          // BOM supaya Excel membaca UTF-8; CRLF standar CSV
}
// rekap-pelayaran-2026-semua-kapten.csv: huruf kecil, hanya tanda hubung (bukan garis bawah)
function namaBerkas(jenis, tahun) {
  const j = JENIS[jenis]; if (!j) throw new Error('Jenis ekspor tidak dikenal.');
  const t = Number(tahun) > 2000 && Number(tahun) < 3000 ? Math.floor(Number(tahun)) : 2026;
  return `rekap-pelayaran-${t}-${j.slug}.${j.ext}`;
}
// data: { daftar, hof, arsip, arsipGlobal, tahun, dibuat }. Hasil: { nama, type, body, baris }
function ekspor(jenis, data) {
  data = data || {};
  const j = JENIS[jenis]; if (!j) throw new Error('Jenis ekspor tidak dikenal.');
  const tahun = data.tahun || 2026, nama = namaBerkas(jenis, tahun);
  if (jenis === 'kapten') return { nama, type: j.type, body: csv(KOLOM_KAPTEN, data.daftar), baris: (data.daftar || []).length };
  if (jenis === 'hof') return { nama, type: j.type, body: csv(KOLOM_HOF, data.hof), baris: (data.hof || []).length };
  const kapten = data.arsip || [], g = (data.arsipGlobal || [])[0] || null;
  const body = JSON.stringify({ jenis: 'rekap-pelayaran', tahun, dibuat: data.dibuat || null, jumlahKapten: kapten.length, global: g, kapten }, null, 1);
  return { nama, type: j.type, body, baris: kapten.length };
}

module.exports = { Q, JENIS, KOLOM_KAPTEN, KOLOM_HOF, sel, csv, namaBerkas, ekspor };
