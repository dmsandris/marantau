// Pemain buatan untuk 30 permainan BroomBack Island. Dipakai tes: membuat catatan yang jujur dari soalnya.
//   main(kode, bibit) -> { log, lewat }   (lewat = lama menurut jam server, ms)
const I = require('../deploy/selfhost/pm/inti');
const L = I.lama, T = 20000;
const gerak = {
  pusaran(C) { let t = I.pus.C(C.s + (C.v || 34) * 0.35); const l0 = t;
    for (const o of C.deb) if (!o.hit && o.s > C.s - 3 && o.s < C.s + 26) { const d = o.off - t; if (Math.abs(d) < 3.3 + o.r * 0.6) t = o.off + (d > 0 ? -1 : 1) * (3.8 + o.r * 0.6); }
    for (const b of C.bolts) if (!b.struck && Math.abs(b.d - t) < b.r + 1) t = b.d + (b.d > l0 ? -1 : 1) * (b.r + 1);
    const e = t - C.d, v = e > 1 ? 1 : e < -1 ? -1 : 0; return v !== C.in ? [['k', v]] : []; },
  angin(C) { const e = I.selisih(C.sa, C.wa); if (C.k === 5) return [['g', 40]]; const v = e > 0.08 ? 1 : e < -0.08 ? -1 : 0; return v !== C.in ? [['k', v]] : []; },
  gasing(C) { if (C.phase === 'wind') return !C.holding ? [['t']] : C.power > 0.74 && C.pdir > 0 ? [['l']] : []; if (C.phase === 'aim' && Math.abs(C.aimOff) < 0.05) return [['t']];
    if (C.phase === 'duel') { const P = C.tops[0], O = C.tops[1]; if (C.ring.on && C.ring.t / 0.9 >= 0.72) return [['s']]; if (C.hcd <= 0 && P.alive && O.alive && I.hyp(O.x - P.x, O.y - P.y) < 0.44) return [['h']]; } return []; },
  selam(D) { const q = []; let t = { x: 450, y: 50 }; if (D.breath > 26 && D.t < 45) { let b = 1e9; for (const p of D.pearls) if (!p.got) { const d = I.hyp(p.x - D.x, p.y - D.y); if (d < b) { b = d; t = p; } } }
    let dv = t.y > D.y + 6 ? 1 : 0; if (t.y === 50 && D.wasDeep && !D.bandOk && D.y < 320) dv = D.vy < -45 ? 1 : 0; if (!!dv !== D.dive) q.push(['d', dv]); const s = t.x > D.x + 12 ? 1 : t.x < D.x - 12 ? -1 : 0; if (s !== D.steer) q.push(['k', s]); return q; },
  sembunyi(G) { const v = G.fase === 'aman' && G.sisa > 0.05 ? 1 : 0; return !!v !== G.tekan ? [['k', v]] : []; },
  buntuti(C) { const v = C.st === 'jalan' && C.fz - C.pl > 9 && C.t < 90 ? 1 : 0; return !!v !== C.hold ? [['k', v]] : []; }
};
function ronde(seq, awal, n) { const u = []; for (let i = 0; i < n; i++) u.push(seq.slice(0, awal + i)); const akhir = seq.slice(0, awal + n); akhir[akhir.length - 1] = (akhir[akhir.length - 1] + 1) % 4; u.push(akhir); return u; }
const goyang = (i, n) => ((i * 7919) % (2 * n + 1)) - n;   // selisih tetap tapi tidak rata, seperti tangan manusia
const bot = {
  ombak(P) { const S = new L.OMBAK.Sim(P), taps = []; let r = 0;
    for (let t = 0; t < P.dur && !S.selesai; t += 20) { while (r < P.course.length && P.course[r].t + P.course[r].len <= t) r++; const w = P.course[r]; if (w && t > w.t - 420 && (w.m >> S.lane) & 1) { const a = [0, 1, 2].filter(x => !((w.m >> x) & 1)).sort((x, y) => Math.abs(x - S.lane) - Math.abs(y - S.lane))[0], d = a > S.lane ? 1 : -1; if (S.terima(t, d)) { S.ketuk(t, d); taps.push({ t_ms: t, dir: d }); } } S.maju(t); if (t > 60000) break; }
    return { log: { taps, v: P.v } }; },
  tombak(P) { return { log: { taps: P.schedule.map((q, i) => ({ t_ms: q.t + goyang(i, 45), x: q.x, y: q.y })) } }; },
  lempar(P) { return { log: { lempar: P.sasaran.map((q, i) => { const t = 900 + i * 37; return [t, I.jepit(I.lemparX(q, t + P.terbang) - q.a * P.dorong + goyang(i, 15), 0, 1000), q.y]; }) } }; },
  dapur(P) { const a = [], m = [-1, -1, -1], sj = {}; for (let t = 0; t < P.max_ms; t += 100) for (let k = 0; k < 3; k++) { if (m[k] < 0) { a.push([t, 'k', k]); m[k] = t; } else if (t >= m[k] + P.masak[k]) { const i = P.tamu.findIndex((c, n) => c.h === k && !sj[n] && t >= c.t && t <= c.t + P.sabar); if (i >= 0) { a.push([t, 'p', i]); sj[i] = 1; m[k] = -1; } else if (t > m[k] + P.masak[k] + P.gosong) { a.push([t, 'k', k]); m[k] = -1; } } } return { log: { aksi: a } }; },
  batu(P) { return { log: { t: T, soal: P.soal.map(q => { const n = q.batu.length; let h = null; (function cari(l, s, d) { if (h) return; if (l.length === n) { if (d === 0) h = l; return; } for (let i = 0; i < n; i++) if (!s[i]) for (const z of [-1, 1]) { const e = d + z * q.batu[i]; if (Math.abs(e) <= q.batas) { s[i] = z; cari(l.concat([[i, z]]), s, e); s[i] = 0; if (h) return; } } })([], [], 0); return h; }) } }; },
  tali(P, b) { return { log: { t: T, jalur: jawabTali(P, b) } }; },
  tupai(P) { const u = ronde(P.seq, 3, 4); return { log: { ulang: u, t: 60000 } }; },
  mercusuar(P) { return { log: { ulang: ronde(P.seq, 3, 4), t: 60000 } }; },
  dengar(P) { const t = []; for (let i = 0; i < P.beats; i++) t.push({ t_ms: 3000 + i * P.interval_ms + 60 + goyang(i, 30) }); return { log: { t0_ms: 3000, taps: t } }; },
  tempa() { const s = L.TEMPA.baru(), log = []; let bell = false; const th = b => { if (b !== bell) { log.push([s.t, b ? 1 : 0]); bell = b; } }; th(true);
    while (!s.usai) { L.TEMPA.langkah(s, bell); if (s.usai) break; const p = Math.abs(Math.sin(2 * Math.PI * (s.sw % 145) / 145)); if (s.ph < 3) th(s.h < 8500); else th(false); if (s.ph === 1 ? s.h >= 8000 : s.ph === 2 ? p < 0.05 : s.h <= 7000) if (L.TEMPA.ketuk(s)) log.push([s.t, 2]); } return { log: { log } }; },
  trek(P) { const S = L.TREK, b = S.create(P.kapal), log = [], ai = S.aiCreate({ react: 260, rsd: 10, aim: -10, sd: 12, boost: 1 }, P.seed), asli = S.input; const tk = (s, a, t) => { log.push([t, a === 'd' ? 1 : 0]); };
    for (let k = 1; k <= 3600 && b.fin == null; k++) { const t = S.q(k * 25, 3); if (!b.launched) { if (t >= 260) { tk(b, 'd', t); asli(b, 'd', t); tk(b, 'u', t); asli(b, 'u', t); } } else if (b.gear < 5 && b.shiftLeft <= 0 && t - b.launchAt >= 250 && b.rpm >= 915) { tk(b, 'd', t); asli(b, 'd', t); tk(b, 'u', t); asli(b, 'u', t); } S.step(b, k); } return { log: { log } }; },
  peti(P) { return { log: { t: T, layout: P.jawab } }; },
  manifest(P) { const s = P.crates.find(c => !P.beda.includes(c.id)).id; return { log: { t: T, pilih: [s].concat(P.beda) } }; },
  koin(P) { const w = [], odd = 'c7'; let calon = Array.from({ length: P.n }, (_, i) => 'c' + (i + 1)); while (calon.length > 1) { const n = Math.ceil(calon.length / 3), l = calon.slice(0, n), r = calon.slice(n, 2 * n); if (l.length !== r.length) { const x = calon.length === 2 ? null : null; } w.push({ l, r }); calon = l.includes(odd) ? l : r.includes(odd) ? r : calon.slice(2 * n); } return { log: { odd, w, pick: [odd] } }; },
  kas(P) { return { log: { t: T, rounds: P.rounds.map(R => { const st = { ...R.stock }, v = P.kinds; let h = null; (function isi(b, a, s) { if (h) return; if (b === R.trays.length) { h = a; return; } (function k(i, sisa, o, s2) { if (h) return; if (i < 0) { if (!sisa) isi(b + 1, a.concat([o]), s2); return; } for (let n = Math.min(s2[v[i].id], Math.floor(sisa / v[i].val)); n >= 0; n--) k(i - 1, sisa - n * v[i].val, { ...o, [v[i].id]: n }, { ...s2, [v[i].id]: s2[v[i].id] - n }); })(v.length - 1, R.trays[b], {}, s); })(0, [], st); return h; }) } }; },
  cap() { return { log: { t: T, ketuk: ['c0', 'c1', 'c5', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7'] } }; },
  sumur() { return { log: { kata: 'LAYAR', tebakan: ['OMBAK', 'KAPAL', 'LAYAR'] } }; },
  pantun(P) { return { log: { t: T, pilih: P.ronde.map((q, i) => i === 3 ? (q.letak.indexOf('ok') + 1) % 3 : q.letak.indexOf('ok')) } }; },
  syahbandar(P) { return { log: { t: T, tuduh: [(P.ronde[0].spy + 1) % 5].concat(P.ronde.map(q => q.spy)) } }; },
  pesta() { return { log: { t: T, pilih: [0, 3, 0, 0, 0, 0] } }; },
  jarum(P) { const jalan = []; P.tahap.forEach((a0, t) => { const c = t ? 1 : 0, kunci = a => a.join(), lihat = new Map([[kunci(a0), null]]); let q = [a0]; for (;;) { const n = []; let h = null; for (const a of q) { for (let i = 0; i < (c ? 3 : 2) && !h; i++) for (const d of [1, -1]) { const b = a.slice(); I.jarumPutar(b, c, i, d); if (lihat.has(kunci(b))) continue; lihat.set(kunci(b), [a, i, d]); if (I.jarumPas(b, c)) { h = b; break; } n.push(b); } if (h) break; } if (h) { const l = []; let x = h; while (lihat.get(kunci(x))) { const [p, i, d] = lihat.get(kunci(x)); l.unshift([i, d]); x = p; } jalan.push(...l); break; } q = n; } }); return { log: { t: T, putar: jalan } }; },
  sandi(P) { return { log: { t: T, tebak: ['EB'].concat([...new Set(P.baris.join('').replace(/[ A]/g, ''))].map(c => c + c)) } }; },
  jejak(P) { return { log: { t: T, ketuk: [[5, 5]].concat(P.jejak.map(q => [q.x + 3, q.y - 4])) } }; },
  genderang(P) { return { log: { ritme: P.ritme.map((N, k) => N.map((q, i) => [q.t + 25 + goyang(i + k, 28), q.d]).sort((a, b) => a[0] - b[0])) } }; }
};
// jawaban Jalin Tali: ulangi pembuatannya dengan bibit yang sama, simpan jalannya
function jawabTali(P, bibit) {
  const n = 7, N = 49, u = P.ujung, tetangga = c => [c % n ? c - 1 : -1, c % n < n - 1 ? c + 1 : -1, c - n, c + n < N ? c + n : -1].filter(x => x >= 0);
  const r = I.acak(bibit); let p = []; for (let i = 0; i < N; i++) { const y = Math.floor(i / n), x = i % n; p.push(y * n + (y % 2 ? n - 1 - x : x)); }
  for (let k = 0; k < 900; k++) { if (r() < 0.5) p.reverse(); const c = p[0], x = c % n, y = Math.floor(c / n), t = []; if (x > 0) t.push(c - 1); if (x < n - 1) t.push(c + 1); if (y > 0) t.push(c - n); if (y < n - 1) t.push(c + n); const q = r.pilih(t.filter(v => v !== p[1])), j = p.indexOf(q); p = p.slice(0, j).reverse().concat(p.slice(j)); }
  return u.map(([a, b]) => { const i = p.indexOf(a), j = p.indexOf(b); return i < j ? p.slice(i, j + 1) : p.slice(j, i + 1).reverse(); });
}
function main(kode, bibit) {
  const g = I.G[kode], P = I.soal(kode, bibit); let o;
  if (gerak[kode]) { const C = g.baru(P), log = []; while (!C.usai && C.k < 60 * 890) { for (const q of gerak[kode](C)) { log.push([C.k, ...q]); g.masuk(C, ...q); } C.ev.length = 0; g.langkah(C); C.k++; } o = { log: { log } }; } else o = bot[kode](P, bibit);
  const h = g.nilai(I.soal(kode, bibit), o.log); return { log: o.log, lewat: Math.round((h.lama || 0) + 1500), hasil: h };
}
module.exports = { main, I };
