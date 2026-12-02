// Sv.html (T) harus punya mini game 'g' yang sama dengan sv_steps di server, per quest dan urutan langkah.
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'supabase', 'migrations')).filter(f => f.endsWith('.sql')).sort()) await H.db.exec(fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', f), 'utf8'));
  const src = fs.readFileSync(path.join(__dirname, '..', 'web', 'src', 'Sv.html'), 'utf8');
  const a = src.indexOf('var T = {'), b = src.indexOf('\n  };', a);
  const blok = src.slice(a, b);
  // pecah per quest: kunci "1: [", "2: [", "3: ["
  const bag = {}; const idx = [1, 2, 3].map(q => [q, blok.search(new RegExp('\\n\\s{4}' + q + ': \\['))]);
  idx.forEach(([q, i], k) => { bag[q] = blok.slice(i, k + 1 < idx.length ? idx[k + 1][1] : blok.length); });
  for (const q of [1, 2, 3]) {
    const langkah = bag[q].split(/\n\s{6}\{ main:/).slice(1);   // satu elemen per langkah
    const srv = (await H.sql(`select e.value ->> 'g' g, e.value ->> 'n' n from jsonb_array_elements(game.sv_steps($1)) e`, [q]));
    ok(langkah.length === srv.length, `sv${q}: jumlah langkah klien ${langkah.length} = server ${srv.length}`);
    langkah.forEach((l, i) => {
      const m = l.match(/\bg: '(\w+)'/);
      ok((m ? m[1] : null) === (srv[i].g || null), `sv${q} langkah ${i + 1}: g klien ${m && m[1]} = server ${srv[i].g}`);
    });
  }
  console.log('OK sv-klien-sinkron');
  process.exit(0);
})().catch(e => { console.error('GAGAL', e); process.exit(1); });
