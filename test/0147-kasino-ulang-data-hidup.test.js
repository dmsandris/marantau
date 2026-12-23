// Deploy mengulang semua migrasi di atas data hidup. Constraint game_type kasino tidak boleh menyempit
// kembali saat ulang (0141/0142 pernah menolak karena sudah ada ronde 'poker' di server).
const fs = require('fs'), path = require('path');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
(async () => {
  const H = await require('./harness').create();
  const u = await H.user('kasinoulang'); await u.call('api_createCharacter', ['Kasino Ulang', 'merchant']);
  const tipe = ['dadu', 'roulette', 'blackjack', 'slot', 'kerang', 'terjun', 'turtle', 'poker', 'mahjong'];
  for (const t of tipe) {
    await H.sql(`insert into game.kasino_round(player_id, ks_day, game_day, game_type, gold_before, bet_amount, edge_applied, client_nonce)
      values ($1, current_date, 1, $2, 1000, 100, 0.02, $3)`, [u.id, t, 'n-' + t]);
  }
  const dir = path.join(__dirname, '..', 'supabase', 'migrations');
  for (const f of fs.readdirSync(dir).filter(f => /^01(0[4-9]|[1-4])/.test(f) && f.endsWith('.sql')).sort()) {
    try { await H.db.exec(fs.readFileSync(path.join(dir, f), 'utf8')); }
    catch (e) { console.error('GAGAL ulang', f, e.message); process.exit(1); }
  }
  const n = (await H.sql('select count(*)::int n from game.kasino_round'))[0].n;
  assert(n === tipe.length, 'ronde utuh setelah ulang: ' + n);
  console.log('KASINO ULANG DATA HIDUP PASSED');
})().catch(e => { console.error(e); process.exit(1); });
