// Gelanggang Valodoom = kapal terapung (0201). Keadaan cerita disiapkan lewat SQL; jam game digeser lewat DtClockOffset,
// jadi hasil tidak bergantung pada tanggal saat tes dijalankan.
// Yang dijaga: sakelar ValodoomOn bawaan '0' (pemain tak melihat apa pun); GM boleh uji sesudah cerita selesai; titik tetap bisa
// dituju sesudah JdAkhir hanya bila dibuka; Dinding Nama tak dibekukan sebelum cerita selesai; laga uji 5 vs 5 tak mengubah kapal/gold.
const fs = require('fs'), path = require('path');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const sql = (q, p) => H.sql(q, p);
  const q1 = async (q, p) => (await sql(q, p))[0];
  const cfg = (k, v) => sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const at = (s) => cfg('DtClockOffset', String(Date.parse(s + '+07:00') - Date.now()));
  const kapten = async (nm) => { const u = await H.user(nm); await u.call('api_createCharacter', ['Kapten ' + nm, 'merchant']); return u; };
  const val = (u, ...a) => u.call('api_valodoom', a);
  const terbuka = async () => (await q1('select game.jd_col_terbuka() t')).t;
  const izin = async (u) => (await q1('select game.jd_izin_col($1) t', [u.id])).t;
  const nDinding = async () => (await q1('select count(*)::int n from game.jd_dinding')).n;

  const gm = await kapten('abuy'), pemain = await kapten('bima');
  await cfg('JdOn', '1');

  // ---- sebelum cerita selesai ----
  await at('2027-01-02T12:00:00');
  assert((await q1(`select value from game.config where key = 'ValodoomOn'`)).value === '0', 'ValodoomOn bawaan 0');
  let s = await val(pemain, 'status');
  assert(s.aktif === false && s.on === false && s.selesai === false && s.gm === false, 'pemain: tidak aktif ' + JSON.stringify(s));
  assert((await val(gm, 'status')).aktif === false, 'GM pun tidak aktif sebelum cerita selesai (hanya pratinjau tampilan)');
  await H.expectError(() => val(pemain, 'on', 1), /khusus GM/);
  await H.expectError(() => val(pemain, 'dinding'), /belum dibuka/);
  let d = await val(gm, 'dinding');
  assert(d.n === 0 && d.nama.length === 0 && await nDinding() === 0, 'Dinding Nama tidak dibekukan sebelum cerita selesai');
  await val(gm, 'on', 1);
  assert((await val(pemain, 'status')).aktif === false && await izin(pemain) === false, 'sakelar nyala tetapi cerita belum selesai: tetap tertutup');
  await val(gm, 'on', 0);

  // ---- cerita selesai, sakelar mati: perilaku lama, GM boleh uji ----
  await sql('update game.jd_global set jhon_hp = 0, selesai_at = now()');
  assert((await val(pemain, 'status')).aktif === false, 'sakelar mati: pemain belum melihat kapal terapung');
  assert((await val(gm, 'status')).aktif === true, 'GM boleh menguji');
  await at('2027-02-01T12:00:00');                       // sesudah JdAkhir
  assert(await terbuka() === false && await izin(pemain) === false, 'sakelar mati sesudah JdAkhir: titik tertutup seperti dulu');

  // ---- cerita selesai + sakelar nyala ----
  await val(gm, 'on', 1);
  assert((await val(pemain, 'status')).aktif === true, 'pemain melihat kapal terapung');
  assert(await terbuka() === true && await izin(pemain) === true, 'titik tetap bisa dituju sesudah JdAkhir');
  assert((await q1(`select game.city_open($1, 'jd_colosseum') o`, [pemain.id])).o === true, 'city_open ikut terbuka');
  const u = (await q1('select game.player_unlocks($1) u', [pemain.id])).u;
  assert(u.includes('jd_colosseum'), 'tampil di peta pemain');
  d = await val(pemain, 'dinding');
  assert(d.n === d.nama.length, 'Dinding Nama tetap terbaca sesudah JdAkhir: ' + JSON.stringify(d));

  // ---- laga uji GM: 1 manusia + 9 bot, dua tim 5 kapal, kapal dan gold tidak berubah ----
  const potret = () => q1('select p.gold::text g, p.keping::text k, row_to_json(sh)::text kapal from game.players p join game.ships sh using (player_id) where p.player_id = $1', [gm.id]);
  const sebelum = await potret();
  await gm.call('api_war', ['antre']);
  const st = await gm.call('api_gmWar', ['status']);
  assert(st.antre.length === 1, 'GM saja di antrean');
  const laga = (await gm.call('api_gmWar', ['uji', { bot: 10 - st.antre.length, durasi: 300 }])).laga;
  const tim = await sql('select tim, count(*)::int n, count(*) filter (where bot)::int bot from game.war_peserta where laga = $1 group by tim order by tim', [laga]);
  assert(tim.length === 2 && tim[0].n === 5 && tim[1].n === 5 && tim[0].bot + tim[1].bot === 9, 'dua tim lima kapal: ' + JSON.stringify(tim));
  const sesudah = await potret();
  assert(sesudah.g === sebelum.g && sesudah.k === sebelum.k && sesudah.kapal === sebelum.kapal, 'laga uji tidak mengubah kapal/gold/keping');

  // ---- pemasangan klien ----
  const src = path.join(__dirname, '..', 'web', 'src');
  const inc = [...fs.readFileSync(path.join(src, 'Index.html'), 'utf8').matchAll(/include\('([^']+)'\)/g)].map((m) => m[1]);
  assert(inc.filter((n) => n === 'Valodoom').length === 1 && inc.indexOf('Valodoom') > inc.indexOf('JdAkhir') && inc.indexOf('Valodoom') > inc.indexOf('Gelanggang'), 'Index memuat Valodoom sekali, sesudah JdAkhir dan Gelanggang');
  assert(/MTValodoom\.aktif\(\)/.test(fs.readFileSync(path.join(src, 'JdBab3.html'), 'utf8')), 'panel Bab 3 mengalah pada kapal terapung');
  const html = fs.readFileSync(path.join(src, 'Valodoom.html'), 'utf8');
  new Function(html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>')));   // galat sintaks = gagal
  console.log('OK 0201 valodoom kapal terapung');
  process.exit(0);
})().catch((e) => { console.error('GAGAL:', e.message || e); process.exit(1); });
