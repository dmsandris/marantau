/* Gaya panggung. Jarak antar kartu dan ke tepi layar selalu 12 px. */
(function () {
  if (document.getElementById('s8Gaya')) return; var s = document.createElement('style'); s.id = 's8Gaya';
  s.textContent = [
    '.s8-pgg{position:absolute;inset:0;background:#0b1118}',
    '.s8-pgg>canvas{position:absolute;inset:0;width:100%;height:100%;transition:opacity .5s ease}',
    '.s8-pgg.ganti>canvas{opacity:0}',
    '.s8-pgg::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(8,12,18,.62),rgba(8,12,18,0) 130px,rgba(8,12,18,0) 62%,rgba(8,12,18,.55))}',
    '.s8-atas{position:absolute;z-index:12;top:max(12px,env(safe-area-inset-top));left:12px;right:104px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;pointer-events:none}',
    '.s8-judul{min-width:0;max-width:100%;box-sizing:border-box;padding:6px 12px;border-radius:12px;background:rgba(14,18,24,.74);border:1px solid rgba(232,196,106,.45)}',
    '.s8-judul small{display:block;font:400 12.5px/1.3 Georgia,serif;color:#d9c795}',
    '.s8-judul b{display:block;font:700 15px/1.25 "Cinzel",Georgia,serif;color:#fff1cf;overflow-wrap:anywhere}',
    '.s8-pundi{padding:6px 12px;border-radius:999px;background:rgba(14,18,24,.74);border:1px solid rgba(232,196,106,.45);font:700 14px/1.3 Georgia,serif;color:#ffe3a0;font-variant-numeric:tabular-nums}',
    '.s8-pundi small{font-weight:400;font-size:12.5px;color:#d9c795;margin-right:6px}',
    '.s8-lembar{position:absolute;z-index:11;left:50%;transform:translateX(-50%);bottom:max(12px,env(safe-area-inset-bottom));width:min(620px,calc(100% - 24px));max-height:calc(100% - 150px);overflow-y:auto;overscroll-behavior:contain;display:grid;gap:12px}',
    '.s8-lembar>*{min-width:0;margin:0}.s8-lembar .s5k{margin:0;background:linear-gradient(180deg,rgba(255,250,238,.98),rgba(244,232,206,.98))}.s8-lembar .s5k-bd{min-height:3.2em}.s8-lembar:empty{display:none}',
    '.s8-aksi .btn.s8-tenang{background:rgba(255,255,255,.6);color:#3a2a18;border:1px solid rgba(120,90,50,.5);box-shadow:none;text-shadow:none}',
    '.s8-kotak{padding:14px;border-radius:14px;font:400 15.5px/1.5 Georgia,serif;color:#3a2a18;background:linear-gradient(180deg,rgba(255,250,238,.97),rgba(244,232,206,.97));border:1px solid rgba(120,90,50,.42);box-shadow:0 6px 18px rgba(20,12,4,.3);animation:s8naik .25s ease both}',
    '.s8-kotak h3{margin:0 0 6px;font:700 17px/1.3 "Cinzel",Georgia,serif;color:#3a2410}.s8-kotak p{margin:0 0 8px}.s8-kotak p:last-child{margin:0}.s8-kotak em{color:#6d5637}',
    '@keyframes s8naik{from{opacity:0;transform:translateY(12px)}}',
    '.s8-aksi{display:flex;flex-wrap:wrap;gap:12px;justify-content:flex-end;margin-top:12px}.s8-aksi .btn{min-height:44px;margin:0}',
    '.s8-hadiah{margin-top:10px;padding:10px 12px;border-radius:10px;background:rgba(207,155,52,.2);border:1px solid rgba(150,110,40,.5);font-weight:700;color:#5a3a0c;font-variant-numeric:tabular-nums}',
    '.s8-isian{display:flex;gap:12px;margin-top:12px}.s8-isian input{flex:1 1 auto;min-width:0;box-sizing:border-box;min-height:48px;padding:8px 12px;border-radius:10px;border:1px solid rgba(90,60,30,.5);background:#fffdf6;font:400 17px Georgia,serif;color:#2c1c0c}.s8-isian .btn{flex:none;min-height:48px;margin:0}',
    '.s8-tanya{font-size:18px;line-height:1.45;font-style:italic;color:#2c1c0c;padding-left:12px;border-left:3px solid #b98a2e}',
    '.s8-balas{min-height:1.5em;margin-top:10px;color:#7a2e1a}.s8-balas.baik{color:#2f5a2a}',
    '.s8-barang{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:12px;margin-top:12px}.s8-barang button{min-height:48px;padding:6px 8px;border-radius:10px;border:1px solid rgba(120,90,50,.45);background:rgba(255,255,255,.6);font:400 15px/1.25 Georgia,serif;color:#2c1c0c;cursor:pointer}.s8-barang button[disabled]{opacity:.35}',
    '.s8-plak{position:absolute;z-index:6;transform:translate(-50%,-100%);display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:4px 10px 4px 5px;box-sizing:border-box;border-radius:999px;border:1px solid rgba(232,196,106,.65);background:rgba(38,24,12,.88);color:#fff1cf;font:700 12.5px/1.1 Georgia,serif;white-space:nowrap;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.4)}',
    '.s8-plak .ico{width:24px;height:24px;padding:4px;box-sizing:border-box;border-radius:50%;background:rgba(232,196,106,.2);color:#ffe3a0}.s8-plak.sudah{opacity:.5}.s8-plak:focus-visible{outline:2px solid #ffe9ad;outline-offset:2px}',
    '.s8-bab{position:absolute;inset:0;z-index:16;display:grid;place-content:center;justify-items:center;gap:10px;padding:24px;text-align:center;background:#070b10;opacity:0;transition:opacity .5s ease;cursor:pointer}.s8-bab.ada{opacity:1}',
    '.s8-bab small{font:400 15px/1.3 Georgia,serif;letter-spacing:.18em;color:#d9c795}.s8-bab b{font:400 clamp(38px,12vw,68px)/1.05 var(--font-display,"Pirata One",serif);color:#ffe9ad}.s8-bab i{width:120px;height:1px;background:linear-gradient(90deg,transparent,#e8c46e,transparent)}',
    '.s8-peta{display:block;width:100%;height:auto;border-radius:10px;border:1px solid rgba(90,60,30,.4);background:#bcd0cf;margin-bottom:12px}',
    '.s8-layar{position:absolute;z-index:10;left:0;right:0;bottom:18%;padding:0 24px;text-align:center;font:400 18px/1.45 Georgia,serif;color:#fff3da;text-shadow:0 2px 10px rgba(5,8,24,.95);opacity:0;transition:opacity .5s}.s8-layar.ada{opacity:1}',
    '.s8-lewat{position:absolute;z-index:13;right:12px;bottom:max(12px,env(safe-area-inset-bottom));min-height:44px;padding:0 16px;border-radius:999px;border:1px solid rgba(232,196,106,.5);background:rgba(18,14,10,.75);color:#fff1cf;font:400 14px Georgia,serif;cursor:pointer;opacity:0;pointer-events:none;transition:opacity .3s}.s8-lewat.on{opacity:1;pointer-events:auto}',
    '@media (min-width:900px) and (min-height:521px){.s8-lembar{left:auto;right:24px;transform:none;width:440px;bottom:24px;max-height:calc(100% - 120px)}.s8-plak{font-size:14px}}',
    '@media (orientation:landscape) and (max-height:520px){.s8-lembar{left:auto;right:12px;transform:none;width:52%;max-height:calc(100% - 80px)}}',
    '@media (prefers-reduced-motion:reduce){.s8-pgg>canvas,.s8-bab,.s8-layar{transition:none}.s8-kotak{animation:none}}'
  ].join('\n'); document.head.appendChild(s);
})();
