// Build: web/src/Index.html (+ include) -> dist/index.html untuk GitHub Pages.
// Pemakaian: node tools/build.js
// Server lain (Biznet): MT_API_URL=https://api.marantau.web.id MT_API_KEY=<anon> node tools/build.js
//   -> config.js memakai alamat & kunci itu (dipakai deploy-web bila DB_TARGET=vps).
// Versi uji: tambah MT_UJI=1 MT_OUT=dist-uji -> pita "VERSI UJI", noindex, halaman uji kecepatan.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), SRC = path.join(ROOT, 'web', 'src');
const OUT = path.join(ROOT, process.env.MT_OUT || 'dist');
const API = process.env.MT_API_URL ? process.env.MT_API_URL.replace(/\/+$/, '') : '';
const UJI = process.env.MT_UJI === '1';
if (UJI && !API) { console.error('MT_UJI butuh MT_API_URL'); process.exit(1); }
if (API && !process.env.MT_API_KEY) { console.error('MT_API_KEY wajib diisi bersama MT_API_URL'); process.exit(1); }
function inc(name, depth) {
  let t = fs.readFileSync(path.join(SRC, name + '.html'), 'utf8');
  return t.replace(/<\?!=\s*include\('([^']+)'\);?\s*\?>/g, (m, n) => depth > 2 ? '' : inc(n, depth + 1));
}
let html = inc('Index', 0);
html = html.replace(/<base target="_top">\s*/i, '');
const version = Date.now().toString(36);
// Saga 8: paket yang dimuat belakangan. Tiap folder web/src/s8/<nama>/ menjadi dist/s8/<nama>.js (berkasnya digabung menurut nama), tidak ikut index.html.
const S8 = path.join(SRC, 's8'), paketS8 = {};
for (const n of fs.existsSync(S8) ? fs.readdirSync(S8).sort() : []) {
  const isi = fs.readdirSync(path.join(S8, n)).filter(f => f.endsWith('.js')).sort().map(f => fs.readFileSync(path.join(S8, n, f), 'utf8'));
  if (!isi.length) continue;
  paketS8[n] = isi.join('\n;\n') + `\n;S8Inti.siap('${n}', '${version}');\n`;
  new (require('vm').Script)(paketS8[n], { filename: 's8/' + n + '.js' });   // salah ketik di paket = build gagal, bukan layar kosong di HP pemain
}
const head = '<title>Marantau</title>\n  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22%3E%3Ctext y=%22.9em%22 font-size=%2290%22%3E%E2%9A%93%3C/text%3E%3C/svg%3E">\n' +
  `  <script>window.MT_BUILD = '${version}'; window.MT_S8 = ${JSON.stringify({ v: version, paket: Object.keys(paketS8) })};</script>\n` +
  `  <script src="vendor/supabase.js?v=${version}"></script>\n  <script src="config.js?v=${version}"></script>\n  <script src="mt-supabase.js?v=${version}"></script>\n`;
html = html.replace(/<meta charset="utf-8">/i, m => m + '\n  ' + head);
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'vendor'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'index.html'), html);
for (const f of ['config.js', 'mt-supabase.js']) fs.copyFileSync(path.join(ROOT, 'web', f), path.join(OUT, f));
if (API) {
  fs.writeFileSync(path.join(OUT, 'config.js'), '// Server Biznet (dibuat tools/build.js dari MT_API_URL/MT_API_KEY - kunci anon, aman publik).\n' +
    'window.MT_CONFIG = ' + JSON.stringify(Object.assign({ supabaseUrl: API, supabaseKey: process.env.MT_API_KEY,
      emailDomain: 'marantau.game' }, UJI ? { uji: true } : {}), null, 2) + ';\n' + (UJI ?
    "document.addEventListener('DOMContentLoaded', function () { var d = document.createElement('div');" +
    " d.textContent = 'VERSI UJI \\u00b7 server Biznet';" +
    " d.style.cssText = 'position:fixed;top:0;left:50%;transform:translateX(-50%);z-index:2147483647;background:#b3261e;color:#fff;" +
    "font:600 11px/1 system-ui,sans-serif;padding:4px 10px;border-radius:0 0 6px 6px;pointer-events:none;opacity:.85';" +
    " document.body.appendChild(d); });\n" : ''));
}
if (UJI) {
  html = html.replace('<title>Marantau</title>', '<title>Marantau (UJI)</title>\n  <meta name="robots" content="noindex,nofollow">');
  fs.writeFileSync(path.join(OUT, 'index.html'), html);
  // Fase 2.5: halaman uji kecepatan server lama vs baru (butuh alamat cloud juga).
  fs.copyFileSync(path.join(ROOT, 'web', 'uji', 'kecepatan.html'), path.join(OUT, 'kecepatan.html'));
  fs.writeFileSync(path.join(OUT, 'cloud-config.js'),
    fs.readFileSync(path.join(ROOT, 'web', 'config.js'), 'utf8').replace('window.MT_CONFIG =', 'window.MT_CONFIG_CLOUD ='));
}
fs.copyFileSync(path.join(ROOT, 'web', 'vendor', 'supabase.js'), path.join(OUT, 'vendor', 'supabase.js'));
// Tide v103: font di-host sendiri (tanpa Google Fonts)
fs.cpSync(path.join(ROOT, 'web', 'fonts'), path.join(OUT, 'fonts'), { recursive: true });
// gambar rupa kapal (diunduh hanya bila ada kapal yang memakainya)
fs.cpSync(path.join(ROOT, 'web', 'gambar'), path.join(OUT, 'gambar'), { recursive: true });
// musik Rekap Pelayaran (diunduh hanya saat rekap dibuka)
fs.cpSync(path.join(ROOT, 'web', 'musik'), path.join(OUT, 'musik'), { recursive: true });
if (Object.keys(paketS8).length) fs.mkdirSync(path.join(OUT, 's8'), { recursive: true });
for (const n in paketS8) fs.writeFileSync(path.join(OUT, 's8', n + '.js'), paketS8[n]);
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
// Tide v38: klien membandingkan MT_BUILD miliknya dengan file ini -> tahu ada versi baru
fs.writeFileSync(path.join(OUT, 'version.json'), JSON.stringify({ v: version, at: new Date().toISOString() }));
console.log(path.relative(ROOT, OUT) + '/index.html' + (UJI ? ' (UJI)' : API ? ' (server ' + API + ')' : ''), (html.length / 1024).toFixed(0) + ' KB');
