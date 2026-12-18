/* Puntea dintre interfata DashDeck si Android.
   Inlocuieste preload.js din versiunea de Windows: ofera acelasi obiect `window.xmb`,
   dar setarile stau in browserul aplicatiei, iar lista de aplicatii vine de la partea nativa (Kotlin). */
(function () {
  'use strict';
  const N = window.DashDeckNative;      // obiectul din Kotlin (poate lipsi in teste)
  const L = window.__xlib;              // bibliotecile comune (setari, biblioteca, paleta, categorii)
  const KEY = 'dashdeck.android.settings.v1';

  // ---------- setari ----------
  let emu = false; try { emu = !!(N && N.isEmulator()); } catch (e) { /* nu e grav */ }
  // pe emulator (fara placa video reala) pornim cu efectele reduse; pe telefon/TV real raman complete
  let data = Object.assign({}, L.settings.DEFAULTS, emu ? { waves: false, animations: 'reduced' } : {});
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw) data = Object.assign(data, L.settings.sanitize(raw));
  } catch (e) { /* prima pornire */ }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* nu e grav */ } }
  function setSetting(key, value) {
    if (typeof key !== 'string') return false;
    const s = L.settings.sanitize({ [key]: value });
    if (!Object.prototype.hasOwnProperty.call(s, key)) return false;
    data[key] = s[key];
    save();
    return true;
  }

  // ---------- aplicatii ----------
  let apps = [];
  function readApps() {
    try { apps = JSON.parse(N ? N.apps() : '[]') || []; } catch (e) { apps = []; }
  }
  function catOf(a) {
    if (a.hint === 'games') return 'games';
    if (a.hint === 'media') return 'media';
    const c = L.categorize.categorize(a.name, a.pkg);
    return c;
  }
  const BROWSER_ITEM = { id: 'builtin:browser', name: 'Browser', cat: 'web', kind: 'browser' };
  function items() {
    return apps.map(a => ({ id: 'android:' + a.pkg, name: a.name, cat: catOf(a), kind: 'android', pkg: a.pkg, icon: a.icon || null })).concat([BROWSER_ITEM]);
  }
  function publicLibrary() {
    const r = L.library.applyOverrides(items(), data);
    return { items: L.library.withRecent(r.items, data.recent), hiddenCount: r.hiddenCount };
  }
  let libCbs = [];
  function pushLibrary() { const lib = publicLibrary(); libCbs.forEach(cb => { try { cb(lib); } catch (e) { /* nu e grav */ } }); }
  function touchRecent(id) {
    const rec = Object.assign({}, data.recent, { [id]: Date.now() });
    const keep = Object.keys(rec).sort((a, b) => rec[b] - rec[a]).slice(0, 40);
    const out = {}; keep.forEach(k => { out[k] = rec[k]; });
    data.recent = out; save();
  }

  // Cand se instaleaza sau se sterge o aplicatie, Kotlin ne anunta.
  window.__xmbAppsChanged = function () { setTimeout(() => { readApps(); pushLibrary(); }, 300); };
  // Butonul Inapoi din Android = tasta Escape in interfata.
  window.__xmbBack = function () {
    ['keydown', 'keyup'].forEach(t => document.dispatchEvent(new KeyboardEvent(t, { key: 'Escape', code: 'Escape', bubbles: true })));
  };
  window.__xmbHome = function () {
    // Home: ca la Escape de cateva ori, ajungem la randul principal
    window.__xmbBack();
  };
  window.__xmbResume = function () { window.dispatchEvent(new Event('focus')); };

  // Bateria: telefonul are, televizorul nu. Dam getBattery daca browserul nu il are.
  function battery() { try { return JSON.parse(N.battery()); } catch (e) { return { has: false }; } }
  const b0 = battery();
  if (b0.has) {
    const listeners = {};
    const bat = {
      level: b0.level, charging: !!b0.charging,
      addEventListener(t, cb) { (listeners[t] = listeners[t] || []).push(cb); },
      removeEventListener() { /* nu e nevoie */ }
    };
    setInterval(() => {
      const b = battery();
      const lc = b.level !== bat.level, cc = !!b.charging !== bat.charging;
      bat.level = b.level; bat.charging = !!b.charging;
      if (lc) (listeners.levelchange || []).forEach(f => f());
      if (cc) (listeners.chargingchange || []).forEach(f => f());
    }, 30000);
    navigator.getBattery = () => Promise.resolve(bat);
  }

  // ---------- imagine de fundal ----------
  const BG_KEY = 'dashdeck.android.bg.v1';
  function bgUrl() { try { return data.background ? (localStorage.getItem(BG_KEY) || null) : null; } catch (e) { return null; } }
  function pickFile() {
    return new Promise(resolve => {
      const i = document.createElement('input');
      i.type = 'file'; i.accept = 'image/*'; i.style.display = 'none';
      i.addEventListener('change', () => { resolve(i.files && i.files[0] ? i.files[0] : null); i.remove(); });
      i.addEventListener('cancel', () => { resolve(null); i.remove(); });
      document.body.appendChild(i);
      i.click();
    });
  }
  // Micsoram poza (ca sa incapa si sa mearga fluid) si calculam culoarea medie pentru tema automata.
  // createImageBitmap citeste direct fisierul (fara adrese blob:, pe care CSP-ul aplicatiei nu le permite).
  async function shrinkImage(file) {
    const bmp = await createImageBitmap(file);
    const max = 1600, k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(bmp, 0, 0, w, h);
    const s = document.createElement('canvas'); s.width = 24; s.height = 24;
    const sg = s.getContext('2d'); sg.drawImage(bmp, 0, 0, 24, 24);
    const px = sg.getImageData(0, 0, 24, 24).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let p = 0; p < px.length; p += 4) { r += px[p]; g += px[p + 1]; b += px[p + 2]; n++; }
    if (bmp.close) bmp.close();
    return { url: c.toDataURL('image/jpeg', 0.8), seed: [Math.round(r / n), Math.round(g / n), Math.round(b / n)] };
  }

  readApps();

  const impl = {
    getState: async () => ({
      settings: L.settings.publicSettings(data),
      isLaptop: !!b0.has, platform: 'android', demo: false,
      library: publicLibrary(), backgroundUrl: bgUrl(), scanning: false,
      version: N ? N.version() : ''
    }),
    rescan: async () => { readApps(); pushLibrary(); return publicLibrary(); },
    launch: async id => {
      const it = items().find(i => i.id === id);
      if (!it) return { ok: false, error: 'Aplicația nu mai există. Rescanează lista din Setări.' };
      const ok = N ? (it.kind === 'browser' ? N.openBrowser(data.language || 'ro') : N.launch(it.pkg)) : false;
      if (!ok) return { ok: false, error: 'Nu am putut porni aplicația.' };
      touchRecent(id);
      pushLibrary();
      return { ok: true };
    },
    setSetting: async (k, v) => setSetting(k, v),
    hideItem: async id => { if (!data.hidden.includes(id)) { data.hidden = data.hidden.concat([id]); save(); } pushLibrary(); return true; },
    moveItem: async (id, cat) => { if (L.library.CATS.includes(cat)) { data.moved = Object.assign({}, data.moved, { [id]: cat }); save(); pushLibrary(); return true; } return false; },
    unhideAll: async () => { data.hidden = []; save(); pushLibrary(); return true; },
    buildTheme: async (seed, mode) => {
      const ok = Array.isArray(seed) && seed.length === 3 && seed.every(v => Number.isInteger(v) && v >= 0 && v <= 255);
      return L.palette.buildPalette(ok ? seed : [110, 160, 255], mode, null);
    },
    pickBackground: async () => {
      const f = await pickFile();
      if (!f) return null;
      try {
        const r = await shrinkImage(f);
        localStorage.setItem(BG_KEY, r.url);
        data.background = 'background.jpg'; data.seed = r.seed; save();
        return { url: r.url, seed: r.seed };
      } catch (e) { try { localStorage.removeItem(BG_KEY); } catch (e2) { /* nu e grav */ } return null; }
    },
    clearBackground: async () => { try { localStorage.removeItem(BG_KEY); } catch (e) { /* nu e grav */ } data.background = null; data.seed = null; save(); return true; },
    listMedia: async kind => {
      let ok = false; try { ok = !!N.hasMedia(); } catch (e) { /* fara acces */ }
      if (!ok) return { ok: true, dir: '', noPerm: true, items: [] };
      let arr = []; try { arr = JSON.parse(N.listMedia(kind)) || []; } catch (e) { arr = []; }
      const base = 'https://appassets.androidplatform.net/media/' + kind + '/';
      return { ok: true, dir: '', items: arr.map(o => ({ name: o.name, sub: o.sub || '', url: base + o.id, thumb: kind === 'photos' ? base + o.id + '?t=1' : undefined })) };
    },
    mediaAccess: async () => { try { return !!N.hasMedia(); } catch (e) { return false; } },
    // Cere permisiunea: raspunsul vine cand omul alege in fereastra Android (sau imediat, daca nu se mai afiseaza).
    requestMedia: () => new Promise(resolve => {
      let done = false;
      const fin = () => { if (done) return; done = true; window.__xmbPerm = null; let g = false; try { g = !!N.hasMedia(); } catch (e) { /* nu e grav */ } resolve(g); };
      try {
        if (N.hasMedia()) { fin(); return; }
        window.__xmbPerm = fin;
        if (!N.requestMedia()) { setTimeout(fin, 50); return; }
        setTimeout(fin, 120000);
      } catch (e) { fin(); }
    }),
    netStatus: async () => {
      let t = 'none'; try { t = JSON.parse(N.net()).type; } catch (e) { /* ramane none */ }
      if (t === 'none') return { type: 'none', ssid: null, signal: null, internet: false };
      if (t === 'ethernet') return { type: 'lan', ssid: null, signal: null, internet: true };
      return { type: 'wifi', ssid: t === 'cellular' ? 'date mobile' : 'conectat', signal: null, internet: true };
    },
    systemKey: async action => ({ ok: !!(N && N.key(String(action))) }),
    openSystem: async kind => { if (N) N.openSystem(String(kind)); return true; },
    debugInfo: async () => ({ platform: 'android', device: N ? N.device() : '', version: N ? N.version() : '' }),
    debugLog: async () => true, debugSave: async () => ({ ok: false }), debugReport: async () => ({ ok: false }),
    gameCurrent: async () => null, gameClose: async () => ({ ok: false }),
    onLibrary: cb => { libCbs.push(cb); }
  };

  // Orice alta functie din versiunea de Windows (Steam, WiFi, oprirea PC-ului...) nu face nimic pe Android.
  window.xmb = new Proxy(impl, {
    get(t, name) {
      if (name in t) return t[name];
      if (typeof name === 'string' && /^on[A-Z]/.test(name)) return () => {};
      return async () => null;
    }
  });
})();
