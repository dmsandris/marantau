#!/usr/bin/env node
// Simulasi Skill Dewa (Breaker's Strike) melawan monster Asgard, memakai rumus mesin ronde
// (0003 voy_resolve_round, 0087 pengali meriam, 0114 monster, 0147 Lapis Rune / Asah Tombak).
// Jam Tempur: Tembak +2 dtk, Isi Ulang +3, Skill +3. Cooldown dihitung pada jam ini.
// Pakai: node tools/sim-skill.js [jumlah=20000]
'use strict';
const N = +process.argv[2] || 20000;

const MON = [
  { id: 'Sea Serpent', hp: 600, lvl: 2, atk: 6 },
  { id: 'Megalodon', hp: 1500, lvl: 3, atk: 9 },
  { id: 'Kraken', hp: 3000, lvl: 4, atk: 12 },
  { id: 'Scylla', hp: 4500, lvl: 5, atk: 18 },
  { id: 'Leviathan', hp: 6000, lvl: 6, atk: 19 },
];
const DBASE = 140;
const SHIPS = {
  // meriam penuh (langkah 20): +52% kena, amunisi 15, damage x2
  'Meriam x2': { mul: 2, bonus: 52, ammo: 15, hitMax: 92 },
  // Warlord: x5, +5% kena maks, +1 amunisi
  'Warlord x5': { mul: 5, bonus: 57, ammo: 16, hitMax: 97 },
};
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function fight(m, ship, o) {
  const asah = o.buff ? 1.25 : 1, lapis = o.buff ? 0.75 : 1;
  let hp = m.hp, cond = 100, ammo = ship.ammo, jam = 0, siap = 0, aksi = 0, skill = 0;
  const hit = clamp(50 + 10 * 2 + ship.bonus - m.lvl * 5, 10, ship.hitMax) / 100;
  const shot = () => DBASE * ship.mul * asah * (0.72 + Math.random() * 0.56);
  const balas = (p) => { if (Math.random() < p) cond -= m.atk * lapis * (0.7 + Math.random() * 0.6); };
  while (hp > 0 && cond > 0 && aksi < 200) {
    aksi++;
    if (o.skill && jam >= siap) {
      skill++;
      for (let i = 0; i < 3; i++) if (Math.random() < o.kena) hp -= shot() * o.kali;
      jam += 3; siap = jam + o.cd;
      if (hp > 0 && o.balasSkill) balas(0.55);
    } else if (ammo <= 0) {
      ammo = ship.ammo; jam += 3; balas(0.75);
    } else {
      ammo--; jam += 2;
      if (Math.random() < hit) hp -= shot();
      if (hp > 0) balas(0.55);
    }
  }
  return { menang: hp <= 0 && cond > 0, cond: Math.max(0, cond), aksi, skill };
}

function run(m, ship, o) {
  let w = 0, c = 0, a = 0, s = 0;
  for (let i = 0; i < N; i++) { const r = fight(m, ship, o); if (r.menang) { w++; c += 100 - r.cond; } a += r.aksi; s += r.skill; }
  return { win: (100 * w / N).toFixed(0) + '%', rusak: w ? (c / w).toFixed(0) + '%' : '-', aksi: (a / N).toFixed(1), skill: (s / N).toFixed(1) };
}

const SKEMA = [
  { nama: 'Tanpa skill', skill: false },
  { nama: 'Kali 0,6 · CD 18', skill: true, kali: 0.6, kena: 0.85, cd: 18, balasSkill: true },
  { nama: 'Kali 0,8 · CD 18', skill: true, kali: 0.8, kena: 0.85, cd: 18, balasSkill: true },
  { nama: 'Kali 0,8 · CD 10', skill: true, kali: 0.8, kena: 0.85, cd: 10, balasSkill: true },
  { nama: 'Kali 1,0 · CD 10', skill: true, kali: 1.0, kena: 0.85, cd: 10, balasSkill: true },
  { nama: 'Kali 1,6 · CD 18 (rilis)', skill: true, kali: 1.6, kena: 0.85, cd: 18, balasSkill: true },
  { nama: 'Kali 1,6 · CD 10 (rilis)', skill: true, kali: 1.6, kena: 0.85, cd: 10, balasSkill: true },
  { nama: 'Kali 0,8 · CD 10 · tanpa balasan', skill: true, kali: 0.8, kena: 0.85, cd: 10, balasSkill: false },
];

for (const buff of [false, true]) {
  console.log('\n=== ' + (buff ? 'Lapis Rune + Asah Tombak' : 'Tanpa buff') + ' ===');
  for (const [sn, ship] of Object.entries(SHIPS)) {
    console.log('\n-- ' + sn + ' --  (menang | rusak kapal rata-rata bila menang | tindakan | skill dipakai)');
    for (const m of MON) {
      const row = SKEMA.map(k => { const r = run(m, ship, { ...k, buff }); return `${r.win.padStart(4)} ${r.rusak.padStart(4)} ${r.aksi.padStart(4)} s${r.skill}`; });
      console.log(m.id.padEnd(12), row.join(' | '));
    }
  }
}
console.log('\nKolom: ' + SKEMA.map(k => k.nama).join(' | '));
