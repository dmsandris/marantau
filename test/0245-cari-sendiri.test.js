// 0245: tiba, lalu mencari. Tingkat petunjuk dihitung server, yang jelas hanya lewat bertanya, langkah baru mulai dari nol, sakelar GM; tabel klien sama dengan server dan petunjuk samar tidak membocorkan nama.
const fs = require('fs'), path = require('path'), ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const tolak = async (p, m) => { try { await p; } catch (e) { return String(e.message); } ok(false, 'harus ditolak: ' + m); };
(async () => {
  const H = await require('./harness').create(), set = (k, v) => H.sql(`select game.cfg_set($1, $2)`, [k, v]);
  const P = await H.user('s6_cari'); await P.call('api_createCharacter', ['Kapten Cari', 'merchant']); const G = await H.user('s6_gmcari'); await G.call('api_createCharacter', ['Kapten GM', 'merchant']);
  for (const [k, v] of [['S5aOpen', '1'], ['S5bOpen', '1'], ['S5cOpen', '1'], ['FiturPenguji', ''], ['S6aOpen', '1'], ['S6bOpen', '1'], ['S5MonsterChance', '0'], ['S6JedaHari', '0'], ['GmUsernames', 's6_gmcari']]) await set(k, v);
  for (const u of [P, G]) await H.sql(`insert into game.player_quests(player_id, quest_id, step, data) values ($1, 's5', 70, '{"tamat":true,"s70":1}') on conflict (player_id, quest_id) do update set step = 70, data = excluded.data`, [u.id]);
  for (const u of [P, G]) await H.sql(`insert into game.player_quests(player_id, quest_id, step) values ($1, 's6p', 2) on conflict (player_id, quest_id) do nothing`, [u.id]);   // prolognya diuji di 0264
  const pindah = (c) => H.sql(`select game.s5_pindah($1, 'seberang', $2)`, [P.id, c]), lihat = async () => (await P.call('api_s6', ['status'])).s6, langkah = (n) => H.sql(`update game.player_quests set step = $2 where player_id = $1 and quest_id = 's6'`, [P.id, n - 1]);
  ok((await H.sql(`select game.cfg('CariSendiri') v`))[0].v === '1', 'bawaan nyala');

  // langkah 1: sudah dicari sendiri, bertanya sebelum cerita dimulai tidak memulai cerita
  await pindah('s5_p2'); let v = await lihat(); ok(v.cari.n === 1 && v.cari.tingkat === 1, 'langkah 1 dicari: ' + JSON.stringify(v.cari)); let r = await P.call('api_s6', ['tanya']); ok(r.s6.step === 0 && r.s6.cari.tingkat === 2 && !r.belum, 'bertanya sekali = sedang');
  await pindah('s5_p6'); await P.call('api_s6', ['maju', 1, 'ok']); v = await lihat(); ok(v.d.n === 2 && !v.cari, 'langkah 2 tetap terbuka sendiri');

  // langkah 8 di Jotunjumbo: tiga bangunan salah membuka tingkat sedang, tidak lebih
  await langkah(8); await pindah('s5_p1'); v = await lihat(); ok(v.cari.n === 8 && v.cari.tingkat === 1 && v.cari.salah === 0, 'langkah baru mulai dari nol: ' + JSON.stringify(v.cari));
  r = await P.call('api_s6', ['cari', 'dermaga']); ok(r.s6.cari.salah === 1, 'satu salah'); r = await P.call('api_s6', ['cari', 'dermaga']); ok(r.s6.cari.salah === 1, 'bangunan yang sama dihitung sekali');
  r = await P.call('api_s6', ['cari', 'library']); ok(r.s6.cari.salah === 2 && r.s6.cari.tingkat === 1, 'dua salah masih samar'); await pindah('s5_p2'); r = await P.call('api_s6', ['cari', 'balai']); ok(r.s6.cari.salah === 2, 'bangunan yang benar bukan salah');
  r = await P.call('api_s6', ['cari', 'dermaga']); ok(r.s6.cari.salah === 3 && r.s6.cari.tingkat === 2, 'tiga salah = sedang'); for (const p of ['library', 'aula']) r = await P.call('api_s6', ['cari', p]); ok(r.s6.cari.tingkat === 2, 'yang jelas tidak muncul tanpa bertanya');
  r = await P.call('api_s6', ['tanya']); ok(r.s6.cari.tingkat === 3 && !r.belum, 'bertanya sesudah tiga salah = jelas');
  // waktu tidak pernah membuka petunjuk
  await langkah(10); await H.sql(`update game.player_quests set updated_at = now() - interval '3 days', data = data || '{"s9":1}' where player_id = $1 and quest_id = 's6'`, [P.id]); v = await lihat(); ok(v.cari.n === 10 && v.cari.tingkat === 1, 'tiga hari kemudian tetap samar');
  // bertanya dua kali tanpa mencari
  r = await P.call('api_s6', ['tanya']); ok(r.s6.cari.tingkat === 2, 'tanya pertama'); r = await P.call('api_s6', ['tanya']); ok(r.belum === true && r.s6.cari.tingkat === 2, 'tanya kedua: cari dulu'); for (const p of ['dermaga', 'aula', 'balai']) r = await P.call('api_s6', ['cari', p]); r = await P.call('api_s6', ['tanya']); ok(r.s6.cari.tingkat === 3, 'sesudah mencari, dijawab jelas');
  ok(!('cari' in r.s6.data), 'catatan mentah tidak ikut terkirim'); await tolak(P.call('api_s6', ['cari', 'kasino']), 'bangunan asing'); await pindah('s5_t4'); await tolak(P.call('api_s6', ['tanya']), 'bertanya di tengah laut');
  await pindah('s5_p2'); await P.call('api_s6', ['maju', 10, 'ok']); v = await lihat(); ok(v.d.n === 11 && !v.cari, 'langkah laut tetap otomatis'); r = await P.call('api_s6', ['tanya']); ok(r.s6.step === 10 && !r.s6.cari, 'bertanya di langkah otomatis tidak berpengaruh');

  // sakelar
  await langkah(12); await tolak(P.call('api_s6', ['gm_cari', '0']), 'bukan GM'); let g = await G.call('api_s6', ['gm_status']); ok(g.gm.cari === true, 'status GM'); g = await G.call('api_s6', ['gm_cari', '0']); ok(g.gm.cari === false && !(await lihat()).cari, 'dimatikan: perilaku lama');
  ok((await P.call('api_s5', ['status'])).s5.cari === false, 'S5 ikut'); await G.call('api_s6', ['gm_cari', '1']); ok((await lihat()).cari.n === 12 && (await P.call('api_s5', ['status'])).s5.cari === true, 'dinyalakan lagi');

  // tabel klien = tabel server, dan kota langkahnya memang punya bangunan
  const dir = path.join(__dirname, '../web/src'), src = fs.readFileSync(path.join(dir, 'S6Jejak.html'), 'utf8'), ambil = (n) => Function('return ' + src.match(new RegExp('var ' + n + ' = (\\{[\\s\\S]*?\\n  \\});'))[1])(), J = ambil('P'), HUNI = ambil('HUNI'), DIAM = ambil('DIAM');
  const S = await H.sql(`select n, game.s6_cari_panel(n) p, game.s6_steps() -> (n - 1) d from generate_series(1, 75) n`), cari = S.filter(s => s.p); ok(cari.length === 32 && Object.keys(J).length === 32, '32 langkah dicari: ' + cari.length);
  const NAMA = /Himinbujang|Jotunjumbo|Kabutheim|Folkbarakk|Valhalalo|Glamorheim|Heimdall|Syrmida|Bragitha|Jotunia|Skrymin|Gerdana|baqaran|Snotrani|Eirawati|Gudrunita|Vorindah|Mimirto|Alvis|Sagawati|Andhrimudin|Fjalar|Odinsyah|Aula Madu|Balai|Dwarfsmith|Pustaka/i;
  for (const s of cari) { const q = J[s.n]; ok(q && q[0] === s.p, 'langkah ' + s.n + ' bangunan ' + s.p); ok(/^s5_p[1-6]$/.test(s.d.c) && !s.d.laut && !s.d.tempur, 'langkah ' + s.n + ' di pulau berpenghuni'); if (s.p === 'ship') ok(/^s5_p[156]$/.test(s.d.c), 'pandai besi ada di ' + s.d.c); ok(!NAMA.test(q[1]), 'petunjuk samar ' + s.n + ' menyebut nama: ' + q[1]); ok(q[1].length <= 130 && q[2].length <= 130 && q[1] !== q[2], 'panjang petunjuk ' + s.n); }
  for (const [k, h] of Object.entries(HUNI)) ok(/^s5_p[1-6]:(dermaga|aula|balai|library|ship)$/.test(k) && h.length === 3 && h[1] !== h[2], 'penghuni ' + k); for (const p of ['dermaga', 'aula', 'balai', 'library', 'ship']) ok(DIAM[p].length === 2, 'diam ' + p);
  console.log('0245 lulus'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
