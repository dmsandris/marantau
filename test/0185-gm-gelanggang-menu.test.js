// Panggung Terakhir G5b: menu GM "Panggung Agung" di Panel GM dalam game.
// Masalah awal: lobi Gelanggang (tempat saklar JdGrandOn/JdSkillOn/JdArmadaOn dan tombol laga uji) hanya punya pintu lewat Jurnal quest langkah 10 saat Bab 4 terbuka untuk umum,
// jadi akun GM tanpa quest tidak punya jalan masuk selama JdLagaOn=0.
// Yang dijaga: menu terpasang di Index; mengisi status dari api_gmWar; tiga saklar memanggil aksi yang benar dengan nilai kebalikan;
// TIDAK ada saklar JdLagaOn (supaya tak sengaja membuka Bab 4 untuk umum); tombol "Buka lobi" menutup modal lalu memanggil MTGel.buka;
// bukan GM tidak memanggil server; galat server tampil di pesan. DOM tiruan kecil, tanpa jam dan tanpa acak.
const fs = require('fs'), path = require('path'), vm = require('vm');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const SRC = path.join(__dirname, '..', 'web', 'src');
const html = fs.readFileSync(path.join(SRC, 'GmGelanggang.html'), 'utf8');
const index = fs.readFileSync(path.join(SRC, 'Index.html'), 'utf8');

// ---- pemasangan di Index (setelah panel GM dasar) ----
const inc = [...index.matchAll(/include\('([^']+)'\)/g)].map((m) => m[1]);
assert(inc.filter((n) => n === 'GmGelanggang').length === 1, 'Index memuat GmGelanggang tepat sekali');
assert(inc.indexOf('GmGelanggang') > inc.indexOf('GmMaint'), 'GmGelanggang dimuat sesudah GmMaint (wadah panel GM sudah ada)');

// ---- DOM tiruan ----
const reg = {};
function el(id) {
  const e = { id: '', textContent: '', _html: '', children: [], handlers: {}, attrs: {}, onclick: null, cls: new Set(),
    classList: { toggle: (c, on) => { if (on) e.cls.add(c); else e.cls.delete(c); }, contains: (c) => e.cls.has(c) },
    setAttribute: (k, v) => { e.attrs[k] = v; }, getAttribute: (k) => e.attrs[k],
    addEventListener: (t, f) => { (e.handlers[t] = e.handlers[t] || []).push(f); },
    querySelector: () => null, appendChild: (c) => { e.children.push(c); return c; }, insertBefore: (c) => { e.children.push(c); return c; } };
  Object.defineProperty(e, 'innerHTML', { get: () => e._html, set: (h) => { e._html = h; for (const m of String(h).matchAll(/id="([^"]+)"/g)) if (!reg[m[1]]) reg[m[1]] = el(m[1]); } });
  Object.defineProperty(e, 'id', { get: () => e._id || '', set: (v) => { e._id = v; reg[v] = e; } });
  if (id) { e._id = id; reg[id] = e; }
  return e;
}
const box = el(null);
const btnGm = el('mtGmBtn');
const document = {
  readyState: 'complete',
  getElementById: (id) => reg[id] || null,
  querySelector: (s) => (s === '#mtGmPanel .mtp-box' ? box : null),
  createElement: () => el(null),
  addEventListener: () => {},
};

// ---- server tiruan ----
const S = { jdOn: false, jdBuka: false, jdGrand: false, jdSkill: false, jdArmada: false, jdSkTerdekat: true, jdHpPersen: 73, galat: null };
const panggilan = [];
const google = { script: { run: { withSuccessHandler: (ok) => ({ withFailureHandler: (fail) => ({
  api_gmWar: (...a) => {
    panggilan.push(a);
    Promise.resolve().then(() => {
      if (S.galat) return fail({ message: S.galat });
      if (a[0] === 'jdgrand') S.jdGrand = !!a[1];
      if (a[0] === 'jdskill') S.jdSkill = !!a[1];
      if (a[0] === 'jdarmada') S.jdArmada = !!a[1];
      if (a[0] === 'jdskterdekat') S.jdSkTerdekat = !!a[1];
      if (a[0] === 'jdon') { S.jdOn = !!a[1]; S.jdBuka = !!a[1]; }
      ok(Object.assign({}, S));
    });
  } }) }) } } };
const urutan = [];
const MTGel = { buka: () => urutan.push('buka') };
let gm = true;
const MTGM = { isGm: () => gm };
const ctx = { document, google, MTGel, MTGM, closeModal: () => urutan.push('tutup'), console };
ctx.window = ctx;
vm.createContext(ctx);
const skrip = /<script>([\s\S]*)<\/script>/.exec(html)[1];
vm.runInContext(skrip, ctx);
const tick = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r)); };

(async () => {
  // ---- terpasang di wadah panel GM ----
  const sec = box.children[0];
  assert(sec && sec.id === 'gmgGm' && sec.getAttribute('data-k') === 'panggung', 'bagian Panggung Agung terpasang di panel GM');
  assert(/<h4>Panggung Agung/.test(sec.innerHTML), 'bagian berjudul Panggung Agung (h4 pertama, agar bisa dilipat)');
  for (const id of ['gmgBuka', 'gmgGrand', 'gmgSkill', 'gmgArmada', 'gmgSkDekat', 'gmgRef', 'gmgSt', 'gmgSum', 'gmgMsg']) assert(reg[id], 'elemen ' + id + ' ada');
  assert(!/jdon|JdLagaOn<\/button>|id="gmgLaga/i.test(sec.innerHTML.replace(/<dt>JdLagaOn<\/dt>/, '')), 'tidak ada tombol untuk JdLagaOn');
  assert(!/'jdon'/.test(skrip), 'skrip tidak pernah memanggil aksi jdon');

  // ---- bukan GM: tidak memanggil server ----
  gm = false; btnGm.handlers.click.forEach((f) => f()); await tick();
  assert(panggilan.length === 0, 'bukan GM: tidak ada panggilan ke server');

  // ---- GM: status terisi ----
  gm = true; btnGm.handlers.click.forEach((f) => f()); await tick();
  assert(panggilan.length === 1 && panggilan[0].length === 1 && panggilan[0][0] === 'status', 'GM: memanggil status');
  assert(reg.gmgSum.textContent === 'uji saja' && !reg.gmgSum.cls.has('on'), 'ringkasan: belum untuk umum');
  assert(/JdLagaOn<\/dt><dd>0 \(mati\) · Bab 4 belum untuk umum/.test(reg.gmgSt.innerHTML) && /HP Jhonpeace<\/dt><dd>73%/.test(reg.gmgSt.innerHTML), 'status menampilkan JdLagaOn mati dan HP 73%');
  assert(reg.gmgGrand.textContent === 'Nyalakan JdGrandOn' && reg.gmgSkill.textContent === 'Nyalakan JdSkillOn' && reg.gmgArmada.textContent === 'Nyalakan JdArmadaOn', 'tiga tombol berlabel Nyalakan');

  // ---- saklar: aksi benar, nilai kebalikan, label berubah ----
  reg.gmgGrand.onclick(); await tick();
  assert(JSON.stringify(panggilan[1]) === '["jdgrand",1]' && reg.gmgGrand.textContent === 'Matikan JdGrandOn' && S.jdGrand === true, 'JdGrandOn dinyalakan');
  reg.gmgSkill.onclick(); await tick();
  assert(JSON.stringify(panggilan[2]) === '["jdskill",1]' && reg.gmgSkill.textContent === 'Matikan JdSkillOn' && S.jdSkill === true && S.jdGrand === true, 'JdSkillOn dinyalakan, JdGrandOn tidak berubah');
  reg.gmgArmada.onclick(); await tick();
  assert(JSON.stringify(panggilan[3]) === '["jdarmada",1]' && reg.gmgArmada.textContent === 'Matikan JdArmadaOn' && S.jdArmada === true, 'JdArmadaOn dinyalakan');
  assert(/JdGrandOn<\/dt><dd>1 \(nyala\)/.test(reg.gmgSt.innerHTML) && /JdSkillOn<\/dt><dd>1 \(nyala\)/.test(reg.gmgSt.innerHTML) && /JdArmadaOn<\/dt><dd>1 \(nyala\)/.test(reg.gmgSt.innerHTML), 'status menampilkan tiga gerbang nyala');
  assert(/dinyalakan/.test(reg.gmgMsg.textContent), 'pesan konfirmasi');
  reg.gmgGrand.onclick(); await tick();
  assert(JSON.stringify(panggilan[4]) === '["jdgrand",0]' && S.jdGrand === false && reg.gmgGrand.textContent === 'Nyalakan JdGrandOn', 'JdGrandOn dimatikan lagi');
  assert(S.jdOn === false && panggilan.every((a) => a[0] !== 'jdon'), 'JdLagaOn tidak pernah disentuh');

  // ---- G6: saklar skill ke kapal terdekat (bawaan menyala): menekan mematikan, menekan lagi menyalakan; saklar lain tak ikut berubah ----
  assert(reg.gmgSkDekat.textContent === 'Matikan JdSkTerdekat' && /JdSkTerdekat<\/dt><dd>1 \(nyala\) · skill ke kapal musuh terdekat/.test(reg.gmgSt.innerHTML), 'JdSkTerdekat menyala bawaan: tombol berlabel Matikan, status menjelaskan artinya');
  reg.gmgSkDekat.onclick(); await tick();
  assert(JSON.stringify(panggilan[5]) === '["jdskterdekat",0]' && S.jdSkTerdekat === false && reg.gmgSkDekat.textContent === 'Nyalakan JdSkTerdekat' && /JdSkTerdekat<\/dt><dd>0 \(mati\) · skill hanya ke Jhonpeace/.test(reg.gmgSt.innerHTML), 'JdSkTerdekat dimatikan: kembali ke hanya Jhonpeace');
  assert(S.jdSkill === true && S.jdArmada === true && S.jdGrand === false, 'saklar lain tidak ikut berubah');
  reg.gmgSkDekat.onclick(); await tick();
  assert(JSON.stringify(panggilan[6]) === '["jdskterdekat",1]' && S.jdSkTerdekat === true && reg.gmgSkDekat.textContent === 'Matikan JdSkTerdekat', 'JdSkTerdekat dinyalakan lagi');
  assert(/#gelanggang/.test(html) && /masuk lewat alamat game/.test(html), 'catatan menyebut pintu penguji: alamat game + #gelanggang');

  // ---- buka lobi: modal ditutup dulu, lalu lobi dibuka ----
  reg.gmgBuka.onclick();
  assert(JSON.stringify(urutan) === '["tutup","buka"]', 'tutup modal lalu buka lobi: ' + JSON.stringify(urutan));

  // ---- galat server tampil ----
  S.galat = 'Bukan GM.'; const n = panggilan.length;
  reg.gmgRef.onclick(); await tick();
  assert(panggilan.length === n + 1 && reg.gmgMsg.textContent === 'Bukan GM.' && reg.gmgMsg.cls.has('err'), 'galat server tampil di pesan');
  S.galat = null; reg.gmgRef.onclick(); await tick();
  assert(reg.gmgMsg.textContent === '' && !reg.gmgMsg.cls.has('err'), 'muat ulang berhasil membersihkan pesan galat');

  // ---- bila Bab 4 sudah terbuka untuk umum, ringkasan memperingatkan ----
  S.jdOn = true; S.jdBuka = true; reg.gmgRef.onclick(); await tick();
  assert(reg.gmgSum.textContent === 'BUKA UMUM' && reg.gmgSum.cls.has('on'), 'ringkasan memperingatkan saat Bab 4 terbuka untuk umum');

  // ---- kerahasiaan Kitab Dewa: repo publik, tak boleh ada nama skill ----
  assert(!/sk_|bk_god|kitab dewa/i.test(html), 'tidak ada nama atau penanda skill di berkas');

  console.log('0185 gm-gelanggang-menu: semua pemeriksaan lulus');
  process.exit(0);
})().catch((e) => { console.error('GAGAL:', e && e.stack || e); process.exit(1); });
