// 0228: tabung kuno S6 — kombinasi per kapten, jeda setiap gagal, tidak bocor, alat GM.
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const tolak = async (p, m) => { try { await p; } catch (e) { return String(e.message); } ok(false, 'harus ditolak: ' + m); };
(async () => {
  const H = await require('./harness').create();
  const G = await H.user('abuy'); await G.call('api_createCharacter', ['Kapten Abuy', 'merchant']);
  const P = await H.user('s6_ana'); await P.call('api_createCharacter', ['Kapten Ana', 'merchant']);
  ok((await H.sql(`select game.is_gm($1) v`, [G.id]))[0].v === true, 'akun uji adalah GM');
  const jawab = async (pid, k) => (await H.sql(`select jawab from game.s6_tabung where player_id = $1 and tabung = $2`, [pid, k]))[0].jawab;
  const lewat = () => H.sql(`update game.s6_jeda set sampai = now() - interval '1 second'`);

  // bukan GM: seolah tidak ada, dan kombinasinya tidak ikut terbuat
  for (const x of [['tabung', 'timur'], ['putar', 'timur', [0, 0, 0]], ['gm_status'], ['gm_gerbang', 'a', '1']])
    ok(/Aksi tidak dikenal/.test(await tolak(P.call('api_s6', x), 'pemain ' + x[0])), 'pesan netral ' + x[0]);
  ok((await H.sql(`select count(*)::int n from game.s6_tabung where player_id = $1`, [P.id]))[0].n === 0, 'pemain tidak punya baris');

  // bentuk tabung: 3 cincin, tiap cincin 8 lambang lengkap; jawaban tidak dikirim
  let v = await G.call('api_s6', ['tabung', 'timur']);
  ok(v.susun.length === 3 && v.susun.every(r => r.slice().sort().join() === '0,1,2,3,4,5,6,7'), 'susunan lambang');
  ok(!/jawab/.test(JSON.stringify(v)), 'jawaban tidak bocor di tampilan');
  ok(v.terbuka === false && v.jeda === 0, 'awal: tertutup, tanpa jeda');
  await tolak(G.call('api_s6', ['tabung', 'tengah']), 'tabung tak dikenal');

  // masukan tidak sah tidak menghukum
  for (const b of [null, [1, 2], [1, 2, 8], [1, 2, -1], [1, 2, 1.5], [1, 2, '3'], [1, 2, 3, 4]]) await tolak(G.call('api_s6', ['putar', 'timur', b]), JSON.stringify(b));
  ok((await G.call('api_s6', ['tabung', 'timur'])).jeda === 0, 'masukan tidak sah: tanpa jeda');

  // satu kali salah = jeda 8 menit (0263); jawaban benar pun ditolak selama jeda; hanya tabung itu yang terkunci
  let j = await jawab(G.id, 'timur'); const salah = [(j[0] + 1) % 8, j[1], j[2]];
  v = await G.call('api_s6', ['putar', 'timur', salah]);
  ok(v.benar === false && v.jeda > 470 && v.jeda <= 480, 'jeda 8 menit sesudah sekali gagal: ' + v.jeda);
  ok(!/jawab|cocok/.test(JSON.stringify(v)), 'gagal tidak memberi tahu apa yang benar');
  v = await G.call('api_s6', ['putar', 'timur', j]);
  ok(v.benar === false && v.ditolak === true && v.terbuka === false, 'selama jeda tidak dinilai');
  ok((await H.sql(`select gagal from game.s6_tabung where player_id = $1 and tabung = 'timur'`, [G.id]))[0].gagal === 1, 'percobaan saat jeda tidak dihitung');
  ok((await G.call('api_s6', ['tabung', 'barat'])).jeda === 0, 'tabung lain tidak ikut terkunci');

  // setelah jeda: benar = terbuka, permanen
  await lewat();
  v = await G.call('api_s6', ['putar', 'timur', j]);
  ok(v.benar === true && v.terbuka === true, 'kombinasi benar membuka');
  v = await G.call('api_s6', ['putar', 'timur', salah]);
  ok(v.terbuka === true && v.ulang === true && v.jeda === 0, 'yang sudah terbuka tidak terkunci lagi');

  // kombinasi: tetap untuk kapten yang sama, posisi awal tidak pernah langsung benar
  const b1 = await jawab(G.id, 'barat'); await G.call('api_s6', ['tabung', 'barat']);
  ok(String(b1) === String(await jawab(G.id, 'barat')), 'kombinasi tidak berubah saat dibuka ulang');
  await H.sql(`do $$ begin for i in 1..60 loop delete from game.s6_tabung; perform game.s6_tabung_buat('${G.id}'::uuid); perform game.s6_tabung_buat('${P.id}'::uuid);
    if exists (select 1 from game.s6_tabung where (susun -> 0 ->> 0)::int = jawab[1] and (susun -> 1 ->> 0)::int = jawab[2] and (susun -> 2 ->> 0)::int = jawab[3]) then raise exception 'posisi awal langsung benar'; end if; end loop; end $$`);

  // alat GM
  let g = (await G.call('api_s6', ['gm_gerbang', 'a', '1'])).gm; ok(g.gerbang.a === '1' && g.gerbang.b === '0', 'gerbang a');
  await tolak(G.call('api_s6', ['gm_gerbang', 'c', '1']), 'gerbang c');
  g = (await G.call('api_s6', ['gm_jeda_menit', '3'])).gm; ok(Number(g.jedaMenit) === 3, 'jeda bisa disetel');
  await tolak(G.call('api_s6', ['gm_jeda_menit', '999']), 'jeda terlalu lama');
  j = await jawab(G.id, 'utara'); v = await G.call('api_s6', ['putar', 'utara', [(j[0] + 1) % 8, j[1], j[2]]]);
  ok(v.jeda > 170 && v.jeda <= 180, 'jeda mengikuti setelan');
  g = (await G.call('api_s6', ['gm_jeda_hapus'])).gm; ok(g.tabung.utara.jeda === 0 && String(g.tabung.utara.jawab) === String(j), 'GM melihat kombinasi miliknya');
  g = (await G.call('api_s6', ['gm_tabung_ulang'])).gm; ok(Object.keys(g.tabung).length === 4 && !g.tabung.utara.gagal, 'acak ulang');
  ok((await H.sql(`select game.s5_rpc_izin('api_s6') a, game.s5_rpc_izin('api_buy') b, game.s5_rpc_izin('api_asgard') c`))[0], 'pagar');
  const z = (await H.sql(`select game.s5_rpc_izin('api_s6') a, game.s5_rpc_izin('api_buy') b, game.s5_rpc_izin('api_asgard') c`))[0];
  ok(z.a === true && z.b === false && z.c === true, 'pagar seberang: hanya api_s6 yang bertambah');

  console.log('OK 0228-s6-dasar');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
