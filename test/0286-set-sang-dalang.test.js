// 0286: Set Sang Dalang (10 rupa) khusus GM: diberikan sendiri, tidak terlihat / terbeli / tampil di kapal pemain biasa, hilang saat bukan GM lagi, migrasi aman diulang; penanda GM terpasang di klien.
const fs = require('fs'), path = require('path'), vm = require('vm');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const akar = path.join(__dirname, '..'), baca = f => fs.readFileSync(path.join(akar, f), 'utf8');
(async () => {
  const H = await require('./harness').create(), one = async (q, p) => (await H.sql(q, p))[0];
  const SQL = baca('supabase/migrations/0286-set-sang-dalang.sql');
  await H.sql(`update game.config set value = '1' where key = 'KedaiOpen'`);
  const GM = await H.user('t_gm'); await GM.call('api_createCharacter', ['Kapten GM', 'merchant']);
  const P = await H.user('t_p'); await P.call('api_createCharacter', ['Kapten P', 'merchant']);
  await H.sql(`update game.config set value = 't_gm' where key = 'GmUsernames'`);
  await H.sql(`update game.players set keping = 50000`);
  const punya = async U => Number((await one(`select count(*) n from game.kd_owned o join game.kd_items i on i.id = o.item_id where i.set_id = 'sang_dalang' and o.player_id = $1`, [U.id])).n);
  for (let i = 0; i < 2; i++) await H.db.exec(SQL);
  ok(await punya(GM) === 10 && await punya(P) === 0, 'hanya GM yang diberi');
  ok(Number((await one(`select count(*) n from game.kd_loadout where player_id = $1 and equipped::text like '%gm\\_%'`, [GM.id])).n) === 0, 'tidak memasang apa pun sendiri');

  const daftar = async U => (await U.call('api_kedai', ['daftar'])).kedai.items.filter(i => i.set === 'sang_dalang');
  const it = await daftar(GM), SET = {}; it.forEach(x => { SET[x.slot] = x.id; });
  ok(it.length === 10 && Object.keys(SET).sort().join(',') === 'aura,haluan,jejak,kedatangan,lambang,lambung,layar,meriam,panji,penghuni', 'sepuluh rupa, satu per slot');
  for (const v of ['0', '1']) { await H.sql(`update game.config set value = $1 where key = 'KedaiTampilSemua'`, [v]); ok((await daftar(P)).length === 0, 'pemain biasa tidak melihatnya (KedaiTampilSemua ' + v + ')'); }
  await H.sql(`insert into game.config(key, value) values ('RupaGm', '1') on conflict (key) do update set value = '1'`);
  await H.sql(`update game.config set value = 't_p' where key = 'FiturPenguji'`);
  ok((await daftar(P)).length === 0 && !(await P.call('api_rupa', ['status'])).rupa.sets.some(z => z.id === 'sang_dalang'), 'gerbang uji pun tidak membukanya');
  await H.expectError(() => P.call('api_kedai', ['beli', 'gm_aura_dunia'])); await H.expectError(() => P.call('api_kedai', ['pasang', 'gm_aura_dunia']));

  const visual = async U => (await one(`select game.kd_visual($1) as v`, [U.id])).v || {};
  const r = await GM.call('api_kedaiSusun', [SET]); ok(r.changed === 10 && (r.shipVisual.kd.sakti || []).includes('sang_dalang'), 'satu panggilan memasang set lengkap');
  const s = await P.call('api_kedaiSusun', [SET]); ok(s.changed === 0, 'pemain biasa tidak bisa memasangnya');
  // dipaksa lewat data: tetap tidak tampil, rupa lain tidak ikut hilang
  await H.sql(`update game.kd_loadout set equipped = $2::jsonb where player_id = $1`, [P.id, JSON.stringify({ ...SET, layar: 'layar_parang' })]);
  const vp = await visual(P); ok(!/gm_|sang_dalang/.test(JSON.stringify(vp)) && vp.layar === 'layar_parang', 'bukan GM: rupa GM tidak tampil, rupa biasa tetap: ' + JSON.stringify(vp));
  await H.sql(`update game.config set value = '' where key = 'GmUsernames'`); ok(!/gm_|sang_dalang/.test(JSON.stringify(await visual(GM))), 'berhenti jadi GM: tandanya hilang');
  await H.sql(`update game.config set value = 't_gm' where key = 'GmUsernames'`); ok((await visual(GM)).sakti.includes('sang_dalang'), 'kembali jadi GM');
  const n = await one(`select game.kd_set_name('sang_dalang') a, game.kd_set_name('raja_samudra') b, game.kd_set_name('osiris') c, game.kd_set_info('sang_dalang') d`);
  ok(n.a === 'Set Sang Dalang' && n.b === 'Set Raja Samudra' && n.c === 'Set Osiris' && /gunungan/.test(n.d), 'nama set: ' + JSON.stringify(n));

  // klien: gambar, kait kedatangan, tanda GM
  const klien = baca('web/src/KedaiRupa.html'), adegan = baca('web/src/SceneEngine.html'), hadir = baca('web/src/GmHadir.html');
  for (const x of it) ok(klien.includes('.' + x.id + ' = function'), x.id + ' punya gambar');
  ok(/gm_datang_dalang: 8000/.test(klien) && klien.includes('SAKTI_U.sang_dalang = function') && klien.includes('H.dalang = {'), 'kedatangan dan kesaktian terdaftar');
  for (const b of ['gunungan', 'cakra', 'naga', 'tangan', 'makara', 'blencong', 'medali', 'abdi', 'dunia', 'semesta']) ok(fs.existsSync(path.join(akar, 'web/gambar/dalang', b + '.webp')), 'berkas gambar ' + b);
  for (const k of ["kabarGm('gong')", "kabarGm('tiba', g.name)", "kabarGm('ada', gm.n)"]) ok(adegan.includes(k), 'SceneEngine memanggil ' + k);
  ok(baca('web/src/Index.html').includes("include('GmHadir')"), 'GmHadir terpasang');
  const gudang = {}, sb = { document: { readyState: 'complete', querySelector: () => null, getElementById: () => null }, localStorage: { getItem: k => gudang[k] || null, setItem: (k, v) => { gudang[k] = v; } }, state: { shipVisual: { kd: { layar: 'layar_parang', bentuk: 'bentuk_jet' } } } }; sb.window = sb;
  vm.createContext(sb); vm.runInContext(hadir.match(/<script>([\s\S]*?)<\/script>/)[1], sb); const G = sb.MTGmHadir;
  ok(JSON.stringify(Object.entries(G.SET).sort()) === JSON.stringify(Object.entries(SET).sort()), 'tombol panel memakai sepuluh rupa yang sama dengan server');
  ok(!G._.dipakai(), 'belum dipakai'); G._.susunan(true); sb.state.shipVisual.kd = { ...SET, bentuk: 'bentuk_jet' }; ok(G._.dipakai(), 'dipakai');
  const balik = G._.susunan(false); ok(balik.layar === 'layar_parang' && balik.aura === null && !('bentuk' in balik), 'kembali: rupa lama pulih, slot kosong dilepas, Bentuk tidak disentuh');
  console.log('0286-set-sang-dalang: OK'); process.exit(0);
})().catch(e => { console.error('GAGAL:', e.message); process.exit(1); });
