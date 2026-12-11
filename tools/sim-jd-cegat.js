// Kalibrasi cegatan perwira Murka Jhonpeace dandy (0163). Pola sim-tony-cegat.js: pemain uji dengan upgrade nyata,
// memanggil fungsi SQL asli (jd_enc lewat voy_roll_encounter, api_resolveCombat).
// Pemakaian: node tools/sim-jd-cegat.js [jumlahPerSel=60] [combat=30] ["Kunci=nilai;Kunci=nilai" (timpa config untuk coba angka)]
// Target (KONSEP §7.6), per kapal terhadap perwira yang paling sering muncul / campuran menurut bobot tier:
//   Tier 1 vs Gagak Sorak        menang >= 70% dalam <= 5 ronde, kondisi hilang <= 20% kondisi maks
//   Tier 3 vs campuran           menang >= 60%, kondisi hilang 20-35%
//   Tier 5 (x2) vs campuran      menang >= 55%, kondisi hilang 25-40% (pagar harian menahan)
//   Warlord lengkap vs campuran  menang >= 75%, kondisi hilang 10-25%
// Taktik bot: tembak selama ada amunisi, isi ulang bila kosong. Kapal berangkat dengan kondisi penuh tiap pertempuran.
// Pagar harian dimatikan selama simulasi (kerugian mentah); kolom "dgn pagar" = rata-rata min(kerugian, pagar tier).
const path = require('path');
const N = Number(process.argv[2] || 60), COMBAT = Number(process.argv[3] || 30), TIMPA = process.argv[4] || '';
const mentok = `jsonb_build_object('level', 5, 'tier', 4, 'accumulated', 0)`;
// level L (tier L-1, pola "mentok" = level 5 tier 4); kondisi: accumulated menyetel kondisi maks (KONSEP §7.5: tier 1 = 225, tier 3 = 933)
const lv = (L, acc) => `jsonb_build_object('level', ${L}, 'tier', ${L - 1}, 'accumulated', ${acc || 0})`;
const SCEN = [
  { nama: 'Tier 1 (x1)', up: `jsonb_build_object('speed', ${lv(1)}, 'cargo', ${lv(1)}, 'condition', ${lv(1, 125)}, 'cannons', ${lv(1)})`, wl: [], target: 'GS menang>=70% <=5 ronde, hilang<=20%' },
  { nama: 'Tier 3', up: `jsonb_build_object('speed', ${lv(3)}, 'cargo', ${lv(3)}, 'condition', ${lv(3, 833)}, 'cannons', ${lv(3)})`, wl: [], target: 'campuran menang>=60%, hilang 20-35%' },
  { nama: 'Tier 5 mentok (x2)', up: `jsonb_build_object('speed', ${mentok}, 'cargo', ${mentok}, 'condition', jsonb_build_object('level', 5, 'tier', 4, 'accumulated', 1996), 'cannons', ${mentok})`, wl: [], target: 'campuran menang>=55%, hilang 25-40%' },
  { nama: 'Tier 5 + Meriam Warlord', up: `jsonb_build_object('speed', ${mentok}, 'cargo', ${mentok}, 'condition', jsonb_build_object('level', 5, 'tier', 4, 'accumulated', 1996), 'cannons', ${mentok})`, wl: ['cannons'], target: '(acuan)' },
  { nama: 'Warlord lengkap', up: `jsonb_build_object('speed', ${mentok}, 'cargo', ${mentok}, 'condition', jsonb_build_object('level', 5, 'tier', 4, 'accumulated', 1996), 'cannons', ${mentok})`, wl: ['speed', 'cargo', 'condition', 'cannons'], target: 'campuran menang>=75%, hilang 10-25%' }
];
const PERWIRA = ['gs', 'mr', 'tr'];
(async () => {
  const H = await require(path.join(__dirname, '..', 'test', 'harness')).create();
  const cfg = (k, v) => H.sql(`insert into game.config(key, value) values ($1, $2) on conflict (key) do update set value = excluded.value`, [k, v]);
  const q1 = async (sql, p) => (await H.sql(sql, p))[0];
  await cfg('JdOn', '1'); await cfg('JdSalt', 'sim');
  await H.sql(`update game.config set value = $1 where key = 'DtClockOffset'`, [String(Date.parse('2026-12-21T12:00:00+07:00') - Date.now())]);
  await cfg('JdCegatTinggi', '100'); await cfg('JdCegatTier', '0:1,1:1,2:1,3:1,4:1,5:1,6:1');
  await cfg('JdBatasKondisi', '0:1000,1:1000,2:1000,3:1000,4:1000,5:1000,6:1000');     // pagar mati: kerugian mentah
  for (const kv of TIMPA.split(';').filter(Boolean)) { const i = kv.indexOf('='); await cfg(kv.slice(0, i), kv.slice(i + 1)); console.log('timpa', kv); }
  let uid = 0;
  for (const sc of SCEN) {
    const name = 'jsim' + (++uid);
    const c = await H.user(name); await c.call('api_createCharacter', [name, 'merchant']);
    await H.sql(`update game.players set ship_upgrades = ${sc.up}, gold = 1000000 where player_id = $1`, [c.id]);
    await H.sql(`update game.character_stats set combat = $2 where player_id = $1`, [c.id, COMBAT]);
    for (const g of sc.wl) await H.sql(`insert into game.mk_warlord(player_id, grup) values ($1, $2)`, [c.id, g]);
    const sh = (await q1(`select game.ship_json($1) j`, [c.id])).j;
    const tier = (await q1(`select game.jd_tier($1) t`, [c.id])).t;
    const mx = Number(sh.EffectiveMaxCondition);
    const pagarPct = Number((await q1(`select game.jd_peta('JdBatasKondisi', '', $1) p`, [tier])).p);   // 1000 sekarang; pagar asli di bawah
    const pagarAsli = { 0: 15, 1: 25, 2: 35, 3: 50, 4: 50, 5: 50, 6: 50 }[tier];
    const bobot = {};
    for (const [id, key, def] of [['gs', 'JdBobotGs', '0:100,1:100,2:70,3:40,4:20,5:20,6:10'], ['mr', 'JdBobotMr', '0:0,1:0,2:30,3:45,4:45,5:45,6:35'], ['tr', 'JdBobotTr', '0:0,1:0,2:0,3:15,4:35,5:35,6:55']])
      bobot[id] = Number((await q1(`select game.jd_peta($1, $2, $3) b`, [key, def, tier])).b);
    const tot = Object.values(bobot).reduce((a, b) => a + b, 0);
    console.log(`\n${sc.nama}: tier ${tier}, damage x${sh.CannonDmgMul}, kondisi maks ${mx}, amunisi ${sh.MaxCannonAmmo}, Combat ${COMBAT}, bobot ${PERWIRA.map(p => p + ' ' + bobot[p]).join(' / ')}  [target ${sc.target}]`);
    const agg = { w: 0, menang: 0, ronde: 0, hilang: 0, hilangPagar: 0, n: 0 };
    for (const pw of PERWIRA) {
      if (!bobot[pw]) continue;
      await cfg('JdPerwiraPaksa', pw);
      let menang = 0, ronde = 0, hilang = 0, hilangPagar = 0, kalah = 0, lain = 0, selesai = 0;
      for (let i = 0; i < N; i++) {
        await H.sql(`delete from game.jd_cegat_hari where player_id = $1`, [c.id]);
        await H.sql(`update game.ships set condition = $2 where player_id = $1`, [c.id, mx]);
        await H.sql(`update game.player_location set city_id = 'sunda_empire', destination_city_id = 'joungjava', depart_at = now() - interval '2 minutes',
                     arrive_at = now() - interval '1 second', pending_encounter = null where player_id = $1`, [c.id]);
        const v = (await c.call('api_pollVoyage', [])).voyage;
        if (!v || !v.encounter || !v.encounter.jd) { lain++; continue; }
        let ammo = Number(v.encounter.ammoRemaining), r, rr = 0;
        for (let k = 0; k < 80; k++) {
          r = await c.call('api_resolveCombat', [ammo > 0 ? 'fire' : 'reload']);
          rr++;
          if (!r.ongoing) break;
          ammo = Number(r.encounter.ammoRemaining);
        }
        const h = Number((await q1(`select coalesce(sum(kondisi_hilang), 0) h from game.jd_cegat_hari where player_id = $1`, [c.id])).h);
        selesai++; ronde += rr; hilang += h / mx * 100; hilangPagar += Math.min(h / mx * 100, pagarAsli);
        if (r.result === 'won') menang++; else if (r.result === 'sunk') kalah++;
      }
      const pct = (n, d) => (d ? (n / d * 100).toFixed(1) : '-') + '%';
      console.log(`  vs ${pw.toUpperCase()}: menang ${pct(menang, selesai)} (${menang}/${selesai}), kalah ${kalah}, ronde rata-rata ${selesai ? (ronde / selesai).toFixed(1) : '-'}, ` +
        `kondisi hilang ${selesai ? (hilang / selesai).toFixed(1) : '-'}% (dgn pagar ${pagarAsli}%: ${selesai ? (hilangPagar / selesai).toFixed(1) : '-'}%)${lain ? ', tidak dicegat ' + lain : ''}`);
      const w = bobot[pw] / tot;
      agg.w += w; agg.menang += w * (selesai ? menang / selesai : 0); agg.ronde += w * (selesai ? ronde / selesai : 0);
      agg.hilang += w * (selesai ? hilang / selesai : 0); agg.hilangPagar += w * (selesai ? hilangPagar / selesai : 0);
    }
    console.log(`  CAMPURAN (bobot tier): menang ${(agg.menang * 100).toFixed(1)}%, ronde ${agg.ronde.toFixed(1)}, kondisi hilang ${agg.hilang.toFixed(1)}% (dgn pagar ${agg.hilangPagar.toFixed(1)}%)`);
  }
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
