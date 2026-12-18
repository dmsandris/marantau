// Dunia tiruan bersama untuk tes klien JD (0189, 0190): DOM, jam maya, google.script.run, MTCine.play (perekam). Bukan tes; tidak dijalankan sendiri.
const fs = require('fs'), path = require('path'), vm = require('vm');
const assert = (c, m) => { if (!c) { console.error('GAGAL:', m); process.exit(1); } };
const src = (n) => fs.readFileSync(path.join(__dirname, '..', 'web', 'src', n + '.html'), 'utf8');
const skrip = (n) => { const m = src(n).match(/<script>([\s\S]*)<\/script>/); assert(m, n + ' punya blok script'); return m[1]; };

/* ---------- dunia tiruan ---------- */
function dunia(o) {
  o = o || {};
  const T = { now: 1700000000000, seq: 0, tim: [] };
  const sim = {};                                                     // localStorage
  const dom = { cine: [], arena: false, modalOpen: false, gel: false, observers: [] };
  class Cls {
    constructor(el, awal) { this.el = el; this.s = new Set(awal || []); }
    add(c) { const ada = this.s.has(c); this.s.add(c); if (!ada) this.el._ubah(); }
    remove(c) { const ada = this.s.delete(c); if (ada) this.el._ubah(); }
    contains(c) { return this.s.has(c); }
  }
  class El {
    constructor(tag, kelas) { this.tag = tag; this.classList = new Cls(this, kelas); this.style = {}; this.children = {}; this._innerHTML = ''; this.textContent = ''; this.onclick = null; this.dihapus = false; this.offsetWidth = 1; }
    _ubah() { dom.observers.forEach((ob) => { if (ob.target === this) T.set(0, ob.cb); }); }
    set className(v) { this.classList.s = new Set(String(v).split(/\s+/).filter(Boolean)); }
    get className() { return [...this.classList.s].join(' '); }
    set innerHTML(v) {
      this._innerHTML = v;
      if (this.classList.contains('qt-cine')) {
        this.children = { canvas: new El('canvas'), '.cb-skip': new El('button', ['cb-skip']), '.qt-cap': new El('div', ['qt-cap']), '.qt-captext': new El('div', ['qt-captext']) };
        this.children['.cb-skip'].textContent = 'Lewati';
      }
    }
    get innerHTML() { return this._innerHTML; }
    querySelector(sel) { return this.children[sel] || (sel === 'canvas' ? this.children.canvas : null); }
    appendChild(e) { dom.cine.push(e); return e; }
    remove() { this.dihapus = true; dom.cine = dom.cine.filter((x) => x !== this); }
  }
  T.set = (ms, fn, ulang) => { const t = { id: ++T.seq, at: T.now + ms, fn, ulang: ulang ? ms : 0 }; T.tim.push(t); return t.id; };
  T.advance = (ms) => {
    const akhir = T.now + ms;
    for (;;) {
      T.tim.sort((a, b) => a.at - b.at || a.id - b.id);
      const t = T.tim[0]; if (!t || t.at > akhir) break;
      T.tim.shift(); T.now = Math.max(T.now, t.at);
      if (t.ulang) { t.at = T.now + Math.max(1, t.ulang); T.tim.push(t); }
      t.fn();
    }
    T.now = akhir;
  };
  const judul = new El('div', o.judul === false ? ['hidden'] : []); judul.id = 'titleScreen';
  const modal = new El('div'); modal.id = 'modalOverlay';
  const doc = {
    hidden: false, readyState: 'complete', body: { appendChild: (e) => { dom.cine.push(e); return e; } },
    getElementById: (id) => (id === 'titleScreen' ? judul : id === 'modalOverlay' ? modal : id === 'gelOv' && dom.gel ? Object.assign(new El('div', ['on'])) : null),
    createElement: (tag) => new El(tag), addEventListener: (n, f) => { (doc._l[n] = doc._l[n] || []).push(f); }, removeEventListener: (n, f) => { doc._l[n] = (doc._l[n] || []).filter((x) => x !== f); }, _l: {},
    querySelector: (sel) => (sel === '.qt-cine' ? dom.cine.find((e) => e.classList.contains('qt-cine') && !e.dihapus) || null : sel === '.jd-arena' ? (dom.arena ? {} : null) : null),
    querySelectorAll: () => [],
  };
  const sb = {
    console, Math, JSON, Object, Array, Number, String, Date: { now: () => T.now, UTC: Date.UTC }, parseInt, parseFloat, isNaN, isFinite, Set, Error, Promise,
    document: doc, localStorage: { getItem: (k) => (k in sim ? sim[k] : null), setItem: (k, v) => { sim[k] = String(v); } },
    setTimeout: (fn, ms) => T.set(ms || 0, fn), clearTimeout: (id) => { T.tim = T.tim.filter((t) => t.id !== id); },
    setInterval: (fn, ms) => T.set(ms || 1, fn, true), clearInterval: (id) => { T.tim = T.tim.filter((t) => t.id !== id); },
    requestAnimationFrame: (fn) => T.set(16, () => fn(T.now)), CustomEvent: function () { },
    MutationObserver: function (cb) { this.observe = (target) => { dom.observers.push({ target, cb }); }; },
    state: { username: 'abuy', jd: null, pasir: null, voyage: {}, s5: null, city: { CityId: 'x' } },
    showToast: () => { }, closeModal: () => { modal.classList.remove('open'); },
    MTCine: { plays: [], play(canvas, kind, opts) { this.plays.push({ kind, opts }); return () => { }; } },
    S5Kartu: { aktif: () => null, buka: () => { } }, MTFace: { npc: () => ({}), svg: () => '' }, bukaModal: () => null, au_: () => { },
  };
  sb.window = sb; sb.El = El;
  sb.wrap_ = (name, after) => { const orig = sb[name]; if (typeof orig !== 'function') return; sb[name] = function () { const r = orig.apply(this, arguments); if (after) after.call(this, arguments, undefined, r); return r; }; };
  // jam server = jam maya + selisih (server lebih maju); 'loadState' menjawab setelah `lat` ms dengan state.jd baru
  const srv = { selisih: o.selisih === undefined ? 37000 : o.selisih, lat: o.lat === undefined ? 400 : o.lat, jd: null, muat: 0, status: 0 };
  sb.applyFreshState_ = function (s) { sb.state.jd = s.jd; };
  sb.loadState = function () { srv.muat++; T.set(srv.lat, () => sb.applyFreshState_({ jd: Object.assign({}, srv.jd, { now: T.now + srv.selisih }) })); };
  // server mengukur jamnya saat permintaan tiba (di tengah perjalanan pulang-pergi), jawaban sampai `lat` ms kemudian.
  // srv.rpc[nama] = function(args) -> jawaban (atau lempar galat); tanpa pengendali: api_jd 'status' menjawab jam server saja.
  srv.rpc = {}; srv.log = [];
  const builder = (ok, gagal) => new Proxy({}, {
    get: (t, k) => {
      if (k === 'withFailureHandler') return (f) => builder(ok, f);
      if (k === 'withSuccessHandler') return (f) => builder(f, gagal);
      return (...a) => {
        srv.log.push([String(k), a]); if (k === 'api_jd' && a[0] === 'status') srv.status++;
        const rn = T.now + srv.lat / 2 + srv.selisih;
        T.set(srv.lat, () => {
          try {
            const h = srv.rpc[k]; const r = h ? h(a, rn) : (k === 'api_jd' && a[0] === 'status' ? { now: rn } : {});
            ok(r);
          } catch (e) { if (gagal) gagal(e); }
        });
      };
    },
  });
  sb.google = { script: { run: { withSuccessHandler: (ok) => builder(ok) } } };
  vm.createContext(sb);
  return { sb, T, dom, srv, judul, modal, doc, run: (n) => vm.runInContext(skrip(n), sb), simpan: sim, El };
}

module.exports = { dunia, src, skrip, assert };
