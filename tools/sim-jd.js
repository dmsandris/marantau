// Kalibrasi Bab 4 (laga Jhonpeace, Fase F1) memakai inti server SUNGGUHAN (deploy/selfhost/war/core/jd.js), tanpa jaringan dan tanpa jam.
// Pemakaian: node tools/sim-jd.js [ulang=6] [hpAwal=80000]     env: CFG (JSON kenop core/jd.js, mis. '{"defKali":0.1}'), GRAND=1 / SKILL=1 (G2 / G3), atau DEF (JdDefKali), SOROT (JdSorotanDmg), BOSS (damage tembakan Jhonpeace), TIRAI (JdTiraiDps)
// Kapten dikemudikan AI bot (menembak sasaran terdekat, tanpa strategi pilar atau Sorotan selain oper setelah 3 dtk) -> hasilnya perkiraan KASAR
// untuk pemain sungguhan (yang membidik lebih baik dan memakai pilar); ukuran yang dicari: damage efektif per laga (sasaran ±20.000 pada 12 kapten),
// lama kapal tier 1 bertahan (sasaran >= 4 menit), dan berapa Sorotan yang ditahan Warlord. JdDefKali bisa dipindah GM tanpa deploy.
'use strict';
const path = require('path');
const war = path.join(__dirname, '..', 'deploy', 'selfhost', 'war', 'core');
const Core = require(path.join(war, 'sim')), Jd = require(path.join(war, 'jd'));
const N = +(process.argv[2] || 6), HP = +(process.argv[3] || 80000);
const cfgJd = process.env.CFG ? JSON.parse(process.env.CFG) : {};
if (process.env.DEF) cfgJd.defKali = +process.env.DEF;
if (process.env.SOROT) cfgJd.sorotanDmg = +process.env.SOROT;
if (process.env.BOSS) cfgJd.bossDmg = +process.env.BOSS;
if (process.env.TIRAI) cfgJd.tiraiDps = +process.env.TIRAI;
if (process.env.GRAND || process.env.SKILL || process.env.ARMADA) cfgJd.grandOn = 1;                    // GRAND=1: laga dengan jenis peluru (G2); SKILL=1: ditambah skill kitab untuk SEMUA kapten bot (G3, batas atas)
if (process.env.SKILL) cfgJd.skillOn = 1;
if (process.env.ARMADA) cfgJd.armadaOn = 1;                                       // ARMADA=1: armada 20 kapal (G4): 3 laksamana + pengawal 9 -> 16
const SK_UJI = [{ i: 1, v: 'v1', cd: 12 }, { i: 2, v: 'v2', cd: 22 }, { i: 3, v: 'v3', cd: 0 }];

// stat kapal (rumus 0165 jd_cfg_kapal): HP 3000 + (kondisi maks - 100) x 2 (maks 9000), damage 88 x pengali meriam; amunisi = 10 x MaxCannonAmmo
const KAPAL = {
  t1: { hp: 3250, dmg: 88, vmax: 55, turn: 0.9, reload: 2.6, ammo: 40 },
  t5: { hp: 7000, dmg: 176, vmax: 60, turn: 0.9, reload: 2.6, ammo: 70 },
  wl: { hp: 9000, dmg: 440, vmax: 55, turn: 0.9, reload: 2.6, ammo: 70 }
};
const KOMPOSISI = [
  ['8 kapten: 8 tier 1', { t1: 8 }], ['12 kapten: 6 tier 1 + 4 tier 5 + 2 Warlord', { t1: 6, t5: 4, wl: 2 }],
  ['12 kapten: 12 tier 1', { t1: 12 }], ['16 kapten: 6 tier 1 + 7 tier 5 + 3 Warlord', { t1: 6, t5: 7, wl: 3 }]
];

function satuLaga(komp, seed) {
  const kap = []; let slot = 0;
  for (const j of ['t1', 't5', 'wl']) for (let i = 0; i < (komp[j] || 0); i++) { slot++; kap.push({ slot, nama: j + '-' + slot, bot: true, cfg: process.env.SKILL ? Object.assign({}, KAPAL[j], { sk: SK_UJI }) : KAPAL[j], jenis: j }); }
  const S = Jd.buat(seed, kap, 900, { hpAwal: HP, hpMaks: 80000, cfg: cfgJd });
  let sorotanWl = 0, armadaPuncak = 0;
  const kejadian = { so: 0, ta: 0 };
  const jendela = { biasa: 0, sorotan: 0, rentan: 0, serentak: 0 };
  while (!S.over && S.tick < 20 * 910) {
    const inp = {};
    for (const sh of S.ships) if (sh.tim === 0 && sh.hidup) inp[sh.slot] = Jd.aiKapten(sh, S);
    const J = S.jd, h0 = J.boss.hp, jn = J.tant && J.tant.st === 2 ? 'rentan' : J.sorot ? 'sorotan' : J.serentak > S.tick ? 'serentak' : 'biasa';
    Core.step(S, inp, Core.C.DT);
    if (S.tick % 20 === 0) armadaPuncak = Math.max(armadaPuncak, S.ships.filter((x) => x.tim === 1 && x.hidup && (x.boss || x.laks || x.kroco)).length);
    jendela[jn] += h0 - J.boss.hp;
    for (const e of S.ev) if (e[0] === 'j') { if (e[1] === 'so') { kejadian.so++; const k = kap.find((x) => x.slot === e[2]); if (k && k.jenis === 'wl') sorotanWl++; } if (e[1] === 'ta') kejadian.ta++; }
  }
  const hidup1 = kap.filter((k) => k.jenis === 't1').map((k) => { const s = Core.bySlot(S, k.slot); return s.hidup ? S.tick * Core.C.DT : s.tenggelamTick * Core.C.DT; });
  const dmgTim = S.ships.filter((s) => s.tim === 0).reduce((a, s) => a + s.dmg, 0);
  return { menang: S.over && S.over.why === 'menang', detik: S.tick * Core.C.DT, dmg: HP - S.jd.boss.hp, dmgTim, jendela, bossAkhir: S.jd.boss.hp, hidup1: hidup1.length ? Math.min(...hidup1) : null,
    selamat: S.ships.filter((s) => s.tim === 0 && s.hidup).length, kejadian, sorotanWl,
    laksTenggelam: Object.keys(S.jd.laksKill).reduce((a, k) => a + S.jd.laksKill[k], 0), pengawalMasuk: S.jd.krocoNo, armadaPuncak };
}

console.log(`Kalibrasi Bab 4 · HP awal ${HP} · ${N} bibit/komposisi · cfg ${JSON.stringify(cfgJd)}`);
for (const [nama, komp] of KOMPOSISI) {
  const r = []; for (let i = 0; i < N; i++) r.push(satuLaga(komp, 1000 + i * 7919));
  const rata = (f) => Math.round(r.reduce((a, x) => a + f(x), 0) / N);
  const t1 = r.map((x) => x.hidup1).filter((x) => x !== null);
  console.log(nama.padEnd(46), 'dmg bos/laga', String(rata((x) => x.dmg)).padStart(6), '| menang', String(r.filter((x) => x.menang).length) + '/' + N,
    '| durasi', rata((x) => x.detik) + ' dtk', '| selamat', rata((x) => x.selamat), '| tier 1 bertahan (terpendek)', t1.length ? Math.round(Math.min(...t1)) + ' dtk' : '-',
    '| jendela %', ['biasa', 'sorotan', 'rentan', 'serentak'].map((j) => j[0] + rata((x) => 100 * x.jendela[j] / Math.max(1, x.dmg))).join(' '), '| Sorotan', rata((x) => x.kejadian.so), '(ke Warlord ' + rata((x) => x.sorotanWl) + ')', '| tantrum', rata((x) => x.kejadian.ta),
    ...(cfgJd.armadaOn ? ['| armada puncak', rata((x) => x.armadaPuncak), '| laksamana tenggelam', rata((x) => x.laksTenggelam) + '/' + (cfgJd.laksN === undefined ? 3 : cfgJd.laksN), '| pengawal masuk', rata((x) => x.pengawalMasuk)] : []));
}
