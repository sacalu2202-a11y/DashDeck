(function () {
  'use strict';

  const api = window.xmb;
  if (!api) {
    document.body.textContent = 'Pagina trebuie pornită prin aplicația Electron (npm start).';
    return;
  }

  // Numele proiectului: il schimbi aici (si in <title> din index.html).
  const APP_NAME = 'DashDeck';

  // ---------- date fixe ----------

  const CAT_DEFS = [
    { id: 'settings', label: 'Setări', icon: 'settings' },
    { id: 'recent', label: 'Recente', icon: 'recent' },
    { id: 'photos', label: 'Poze', icon: 'photos' },
    { id: 'music', label: 'Muzică', icon: 'music' },
    { id: 'videos', label: 'Video', icon: 'videos' },
    { id: 'apps', label: 'Programe', icon: 'apps' },
    { id: 'media', label: 'Media', icon: 'media' },
    { id: 'web', label: 'Internet', icon: 'web' },
    { id: 'games', label: 'Jocuri', icon: 'games' },
    { id: 'steamlib', label: 'Steam', icon: 'steam' },
    { id: 'launchers', label: 'Launchere', icon: 'launchers' }
  ];

  const ICONS = {
    settings: '<circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="6.4"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
    apps: '<rect x="4" y="4" width="7" height="7" rx="1.6"/><rect x="13" y="4" width="7" height="7" rx="1.6"/><rect x="4" y="13" width="7" height="7" rx="1.6"/><rect x="13" y="13" width="7" height="7" rx="1.6"/>',
    media: '<circle cx="12" cy="12" r="8.5"/><path d="M10 8.6l5.4 3.4-5.4 3.4z"/>',
    web: '<circle cx="12" cy="12" r="8.5"/><ellipse cx="12" cy="12" rx="3.6" ry="8.5"/><path d="M3.5 12h17"/>',
    games: '<path d="M7.5 7.5h9a4.5 4.5 0 0 1 4.4 3.6l.9 4.2a2.4 2.4 0 0 1-4.1 2.1l-1.6-2.1H8l-1.6 2.1a2.4 2.4 0 0 1-4.1-2.1l.9-4.2a4.5 4.5 0 0 1 4.3-3.6z"/><path d="M8 10.6v3M6.5 12.1h3"/><circle cx="15.6" cy="11.3" r=".6"/><circle cx="17.6" cy="13" r=".6"/>',
    launchers: '<rect x="3" y="5" width="4" height="14" rx="1"/><rect x="9" y="4" width="4" height="15" rx="1"/><path d="M15.3 6.4l3.4-1 3 12.2-3.4 1z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    back: '<path d="M14.5 6l-6 6 6 6"/>',
    steam: '<circle cx="14.6" cy="9.4" r="5.9"/><circle cx="14.6" cy="9.4" r="2.3"/><circle cx="6.6" cy="16.6" r="2.9"/><path d="M8.7 14.7l3.5-2.5"/>',
    palette: '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 2-.9 2-1.8 0-1.2-1-1.5-1-2.6 0-.9.7-1.6 1.6-1.6H17a3.5 3.5 0 0 0 3.5-3.5C20.5 6.7 16.7 3.5 12 3.5z"/><circle cx="8" cy="11" r=".9"/><circle cx="11" cy="7.6" r=".9"/><circle cx="15.2" cy="8.2" r=".9"/>',
    folder: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2v7.8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
    desktop: '<rect x="3" y="4" width="18" height="12" rx="1.6"/><path d="M8 20h8M12 16v4"/>',
    power: '<path d="M12 3.5v8M6.6 7.2a7.5 7.5 0 1 0 10.8 0"/>',
    recent: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.4 2"/>',
    photos: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4.5 3.5 3 3-2.5 4.5 4"/>',
    music: '<path d="M9 18V6.5l10-2V16"/><circle cx="6.8" cy="18" r="2.2"/><circle cx="16.8" cy="16" r="2.2"/>',
    videos: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9.4v5.2l4.4-2.6z"/>'
  };
  const svg = name => '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[name] + '</svg>';

  const KIND_LABEL = { steam: 'Steam', epic: 'Epic Games', lnk: 'Program', desktop: 'Aplicație', uwp: 'Aplicație Windows', manual: 'Adăugat de tine', steamlib: 'Steam · neinstalat', demo: 'Demo' };

  // Culori implicite cand nu exista imagine de fundal: una pe luna, ca la consolele clasice.
  const MONTH_SEEDS = [
    [120, 150, 200], [190, 120, 170], [120, 190, 130], [240, 160, 190],
    [100, 200, 150], [90, 190, 220], [240, 170, 70], [240, 130, 80],
    [200, 170, 90], [220, 120, 60], [150, 110, 190], [200, 70, 80]
  ];
  const monthSeed = () => MONTH_SEEDS[new Date().getMonth()];

  // ---------- stare ----------

  const state = {
    lang: 'ro',
    settings: {}, isLaptop: false, demo: false,
    library: { items: [], hiddenCount: 0 },
    backgroundUrl: null,
    cats: [], ci: 0,
    items: [], ii: 0,
    memo: {},
    menu: null,
    padConnected: false,
    media: {},                                 // poze/muzica/video: { photos: {dir, items}, ... }
    viewer: null,                              // poza sau video deschis pe tot ecranul
    player: { list: [], i: -1, url: null }     // muzica care se reda
  };

  const $ = id => document.getElementById(id);
  const catsEl = $('cats'), itemsEl = $('items'), toastEl = $('toast');
  const M = { cw: 150, cx: 300, isz: 80, row: 90, base: 400, H: 800 };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // plăcile pentru temele cu doua niveluri (V4, V5): mici, mari, spatiu, pozitie, ridicare
  const TILE = {
    v4: { s: 0.2, l: 0.3, g: 0.022, x: 0.1, y: 0.27, lift: 0 },
    v5: { s: 0.2, l: 0.25, g: 0.024, x: 0.06, y: 0.58, lift: 0.03 },
    material: { s: 0.24, l: 0.3, g: 0.02, x: 0.05, y: 0.3, lift: 0 },
    glass: { s: 0.24, l: 0.3, g: 0.028, x: 0.08, y: 0.34, lift: 0.02 }
  };
  const isTwo = () => curTheme() !== 'v3';

  function measure() {
    const H = window.innerHeight, W = window.innerWidth;
    M.H = H;
    const u = (state.settings && state.settings.uiScale) || 1;
    const ut = Math.sqrt(u);
    M.cw = Math.round(H * 0.15 * u);
    M.cx = Math.round(W * 0.25);
    M.isz = Math.round(H * 0.085 * u);
    M.row = Math.round(H * 0.095 * u);
    M.base = Math.round(H * 0.4);
    const T = TILE[curTheme()] || TILE.v4;
    M.t4s = Math.round(H * T.s * ut);
    M.t4l = Math.round(H * T.l * ut);
    M.t4g = Math.round(H * T.g);
    M.t4x = Math.round(W * T.x);
    M.t4y = Math.round(H * T.y);
    M.t4u = Math.round(H * T.lift);
    const s = document.documentElement.style;
    s.setProperty('--cw', M.cw + 'px');
    s.setProperty('--csz', Math.round(H * 0.075 * u) + 'px');
    s.setProperty('--ui', String(u));
    const sm = (state.settings && state.settings.safeMargin) || 0;
    s.setProperty('--ov', String(1 - 2 * sm / 100));
    document.body.classList.toggle('safe', sm > 0);
    s.setProperty('--isz', M.isz + 'px');
    s.setProperty('--t4l', M.t4l + 'px');
  }

  // ---------- sunete (generate, fara fisiere) ----------

  let audio = null;
  function beep(kind) {
    if (state.settings.sound === false) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      const o = audio.createOscillator(), g = audio.createGain();
      const f = { move: 880, ok: 520, back: 330 }[kind] || 700;
      const d = kind === 'ok' ? 0.09 : 0.035;
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.05, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + d);
      o.connect(g); g.connect(audio.destination);
      o.start(); o.stop(audio.currentTime + d);
    } catch (e) { /* fara sunet */ }
  }

  // ---------- mesaje ----------

  let toastTimer = null;
  function toast(msg, sticky) {
    toastEl.textContent = G(msg);
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    if (!sticky) toastTimer = setTimeout(() => { toastEl.hidden = true; }, 3200);
  }
  function hideToast() { clearTimeout(toastTimer); toastEl.hidden = true; }

  // ---------- teme ----------

  const rootStyle = document.documentElement.style;
  let waveRGB = [158, 202, 255];

  async function applyTheme(override) {
    const seed = override || themeSeed();
    let pal = null;
    try { pal = await api.buildTheme(seed, state.settings.mode); } catch (e) { /* ramane tema curenta */ }
    if (!pal) return;
    const map = {
      '--pri': pal.pri, '--on-pri': pal.onPri, '--pc': pal.pc, '--on-pc': pal.onPc,
      '--sec': pal.sec, '--ter': pal.ter, '--surf': pal.surf, '--on': pal.on,
      '--surf-var': pal.surfVar, '--on-var': pal.onVar, '--outline': pal.outline
    };
    for (const k of Object.keys(map)) rootStyle.setProperty(k, map[k]);
    const h = pal.pri.replace('#', '');
    waveRGB = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }

  // Culoarea de baza: aleasa de utilizator (#rrggbb), altfel din poza de fundal, altfel culoarea lunii.
  function themeSeed() {
    const tc = state.settings.themeColor;
    if (typeof tc === 'string' && /^#[0-9a-f]{6}$/i.test(tc)) return hexToRgb(tc);
    return state.settings.seed || monthSeed();
  }
  const hexToRgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  function hslToHex(h, sat, l) {
    const a = sat * Math.min(l, 1 - l);
    const f = n => { const k = (n + h / 30) % 12; const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(c * 255).toString(16).padStart(2, '0'); };
    return '#' + f(0) + f(8) + f(4);
  }
  const THEME_PRESETS = [
    { name: 'Albastru', hex: '#4f8cff' }, { name: 'Turcoaz', hex: '#1fb8c9' }, { name: 'Verde', hex: '#43a047' },
    { name: 'Lime', hex: '#9ccc3c' }, { name: 'Galben', hex: '#f2b705' }, { name: 'Portocaliu', hex: '#fb8c00' },
    { name: 'Roșu', hex: '#e53935' }, { name: 'Roz', hex: '#ec407a' }, { name: 'Violet', hex: '#8e5cf0' },
    { name: 'Gri-albăstrui', hex: '#78909c' }
  ];

  let themeBusy = false, themePending = null;
  async function previewTheme(rgb) {
    if (themeBusy) { themePending = rgb; return; }
    themeBusy = true;
    try { await applyTheme(rgb); } finally { themeBusy = false; }
    if (themePending) { const n = themePending; themePending = null; previewTheme(n); }
  }

  async function setThemeColor(value) {
    if (!(await api.setSetting('themeColor', value))) { toast('Nu am putut schimba culoarea.'); return false; }
    state.settings.themeColor = value;
    await applyTheme();
    refreshCurrent();
    return true;
  }

  function openThemeColor() {
    const cur = state.settings.themeColor || 'auto';
    const mark = on => on ? ' ✓' : '';
    const list = [{ label: 'Automat (' + (state.backgroundUrl ? 'din poza de fundal' : 'culoarea lunii') + ')' + mark(cur === 'auto'), run: async () => { if (await setThemeColor('auto')) toast('Culoarea temei: automat.'); } }];
    THEME_PRESETS.forEach(p => list.push({ label: p.name + mark(cur.toLowerCase() === p.hex), color: p.hex, run: async () => { if (await setThemeColor(p.hex)) toast('Culoarea temei: ' + p.name.toLowerCase() + '.'); } }));
    list.push({ label: 'Culoare liberă…' + mark(cur !== 'auto' && !THEME_PRESETS.some(p => p.hex === cur.toLowerCase())), run: openCustomColor });
    const idx = Math.max(0, list.findIndex(o => o.label.endsWith('✓')));
    openMenu('Culoarea temei', list, idx, { text: 'Culoarea pentru accente, valuri și fundal.' });
  }

  // Culoare liberă: nuanța și intensitatea se schimbă cu ← →, iar tema se vede imediat.
  function openCustomColor() {
    const cur = state.settings.themeColor;
    const before = state.settings.themeColor || 'auto';
    let hue = 215, sat = 70;
    if (/^#[0-9a-f]{6}$/i.test(cur || '')) {
      const [r, g, b] = hexToRgb(cur).map(v => v / 255);
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
      if (d > 0) {
        hue = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
        hue = Math.round(((hue * 60) + 360) % 360);
        const l = (mx + mn) / 2;
        sat = Math.round((d / (1 - Math.abs(2 * l - 1))) * 100);
      }
    }
    sat = clamp(sat, 20, 100);
    const hex = () => hslToHex(hue, sat / 100, 0.5);
    const rows = [
      { label: '', keep: true, run: () => {}, adjust: dir => { hue = (hue + dir * 6 + 360) % 360; upd(); } },
      { label: '', keep: true, run: () => {}, adjust: dir => { sat = clamp(sat + dir * 5, 20, 100); upd(); } },
      { label: 'Gata', color: hex(), run: async () => { await setThemeColor(hex()); toast('Culoarea temei a fost schimbată.'); } },
      { label: 'Anulează', run: () => { cancel(); } }
    ];
    function upd() {
      rows[0].label = '◀  Nuanță: ' + hue + '°  ▶';
      rows[1].label = '◀  Intensitate: ' + sat + '%  ▶';
      rows[2].color = hex();
      previewTheme(hexToRgb(hex()));
    }
    function cancel() { previewTheme(before === 'auto' ? (state.settings.seed || monthSeed()) : hexToRgb(before)); }
    rows[0].label = '◀  Nuanță: ' + hue + '°  ▶';
    rows[1].label = '◀  Intensitate: ' + sat + '%  ▶';
    openMenu('Culoare liberă', rows, 0, { text: '← → schimbă valoarea, ↑ ↓ trece între rânduri. Alege „Gata” ca să păstrezi culoarea.', onCancel: cancel });
    previewTheme(hexToRgb(hex()));
  }

  function applyBackground() {
    const bg = $('bg');
    if (state.backgroundUrl) {
      bg.style.backgroundImage = 'url("' + state.backgroundUrl + '")';
      document.body.classList.add('has-bg');
    } else {
      bg.style.backgroundImage = 'none';
      document.body.classList.remove('has-bg');
    }
  }

  // ---------- continut ----------

  function libItem(it) {
    return {
      key: it.id, name: it.name, sub: it.kind === 'steamlib' ? 'Neinstalat · ' + playtimeText(it.minutes) : (KIND_LABEL[it.kind] || ''),
      icon: it.icon || null, iconIsApp: !it.cover && (it.kind === 'lnk' || it.kind === 'uwp' || it.kind === 'epic' || it.kind === 'manual' || it.kind === 'android'),
      lib: it, dim: it.kind === 'steamlib',
      run: () => it.kind === 'steamlib' ? steamGameMenu(it) : launch(it)
    };
  }

  // Setari: o lista scurta de grupuri; fiecare grup se deschide ca o lista proprie (○ = inapoi).
  const colorName = c => c === 'auto' || !c ? 'Automat' : ((THEME_PRESETS.find(p => p.hex.toLowerCase() === c.toLowerCase()) || {}).name || 'Culoare proprie');

  function settingsItems() {
    const s = state.settings;
    const R = {
      addgame: { key: 'addgame', name: 'Adaugă joc sau program', sub: state.linux ? 'Alege un program, AppImage sau fișier .desktop' : 'Alege un fișier .exe de pe calculator', glyph: 'plus', run: addManual },
      wifi: { key: 'wifi', name: 'Rețea WiFi', sub: netLabel(state.net), glyph: 'web', run: () => (state.android ? api.openSystem('wifi') : openWifi()) },
      desktop: { key: 'desktop', name: 'Mod desktop', sub: 'Minimizează launcherul în bara de activități', glyph: 'desktop', run: () => api.minimize() },
      sleep: { key: 'sleep', name: 'Repaus', sub: 'Pune calculatorul în repaus', glyph: 'power', run: () => powerAction('sleep', 'Repaus') },
      restart: { key: 'restart', name: 'Repornește calculatorul', sub: state.linux ? 'Repornire Linux' : 'Repornire Windows', glyph: 'power', run: () => powerAction('restart', 'Repornire') },
      shutdown: { key: 'shutdown', name: 'Oprește calculatorul', sub: state.linux ? 'Oprire Linux' : 'Oprire Windows', glyph: 'power', run: () => powerAction('shutdown', 'Oprire') },
      quit: { key: 'quit', name: 'Ieșire din launcher', sub: 'Închide aplicația', glyph: 'power', run: () => api.quit() },
      auto: { key: 'auto', name: state.linux ? 'Pornește odată cu calculatorul' : 'Pornește odată cu Windows', sub: s.autostart ? 'Activat' : 'Dezactivat', glyph: 'power', run: toggleAutostart },
      bg: { key: 'bg', name: 'Imagine de fundal', sub: s.background ? 'Schimbă imaginea' : 'Alege o imagine (JPG sau PNG)', glyph: 'photos', run: pickBackground },
      bgclear: { key: 'bgclear', name: 'Șterge imaginea de fundal', sub: 'Revino la culoarea temei', glyph: 'photos', run: clearBackground },
      themecolor: { key: 'themecolor', name: 'Culoarea temei', sub: colorName(s.themeColor) + (!s.themeColor || s.themeColor === 'auto' ? (state.backgroundUrl ? ' · din poza de fundal' : ' · culoarea lunii') : ''), glyph: 'palette', run: openThemeColor },
      uiscale: { key: 'uiscale', name: 'Mărimea interfeței', sub: UI_SCALE_LABEL[s.uiScale || 1], glyph: 'palette', run: cycleUiScale },
      safemargin: { key: 'safemargin', name: 'Margine de siguranță (TV)', sub: (s.safeMargin || 0) ? s.safeMargin + '% de la margini' : 'Fără margine', glyph: 'desktop', run: cycleSafeMargin },
      anim: { key: 'anim', name: 'Animații', sub: ANIM_LABEL[s.animations || 'full'], glyph: 'palette', run: cycleAnim },
      retgame: { key: 'retgame', name: 'Revino la launcher după joc', sub: s.returnAfterGame === false ? 'Oprit' : 'Pornit · când închizi jocul sau aplicația', glyph: 'power', run: toggleReturn },
      ovon: { key: 'ovon', name: 'Panou în joc', sub: (s.overlayEnabled === false ? 'Oprit' : 'Pornit') + ' · ' + OVERLAY_COMBO(), glyph: 'games', run: toggleOverlayOn },
      ovmode: { key: 'ovmode', name: 'Cum apare panoul în joc', sub: s.overlayMode === 'launcher' ? 'Aduce launcherul în față' : 'Suprapus peste joc', glyph: 'games', run: cycleOverlayMode },
      layout: { key: 'layout', name: 'Aspect meniu', sub: THEME_LABEL[curTheme()], glyph: 'palette', run: cycleLayoutTheme },
      mode: { key: 'mode', name: 'Aspect', sub: s.mode === 'light' ? 'Deschis (apasă pentru închis)' : 'Închis (apasă pentru deschis)', glyph: 'palette', run: toggleMode },
      waves: { key: 'waves', name: 'Valuri animate', sub: s.waves === false ? 'Oprite (ajută dacă merge greu)' : 'Pornite', glyph: 'settings', run: toggleWaves },
      fs: { key: 'fs', name: 'Ecran complet', sub: s.fullscreen ? 'Activat' : 'Dezactivat', glyph: 'desktop', run: toggleFullscreen },
      welcome: { key: 'welcome', name: 'Ecran de bun venit', sub: s.welcomeScreen === false ? 'Dezactivat' : 'Activat la fiecare pornire', glyph: 'desktop', run: toggleWelcome },
      saver: { key: 'saver', name: 'Ecran de repaus', sub: saverLabel(s.saverSecs === undefined ? 300 : s.saverSecs), glyph: 'recent', run: cycleSaver },
      snd: { key: 'snd', name: 'Sunete', sub: s.sound === false ? 'Dezactivate' : 'Activate', glyph: 'music', run: toggleSound },
      padstyle: { key: 'padstyle', name: 'Simboluri butoane', sub: padStyleLabel(), glyph: 'games', run: cyclePadStyle },
      mediaperm: { key: 'mediaperm', name: 'Acces la fișiere', sub: state.mediaPerm ? 'Permis · poze, muzică și video' : 'Nepermis · apasă ca să permiți', glyph: 'folder', run: askMedia },
      sethome: { key: 'sethome', name: 'Ecran principal', sub: 'Alege ' + APP_NAME + ' ca ecran de start', glyph: 'desktop', run: () => api.openSystem('home') },
      mediadirs: { key: 'mediadirs', name: 'Foldere media', sub: 'Poze, muzică și video: alege folderele', glyph: 'folder', run: openMediaDirs },
      scan: { key: 'scan', name: 'Rescanează programele', sub: 'Caută din nou jocuri și aplicații', glyph: 'settings', run: rescan },
      unhide: { key: 'unhide', name: 'Arată elementele ascunse', sub: state.library.hiddenCount ? state.library.hiddenCount + ' ascunse' : 'Nimic ascuns', glyph: 'settings', run: unhideAll },
      steam: { key: 'steam', name: 'Integrare Steam', sub: s.steamEnabled ? 'Activată' + (steamReady() ? '' : ' · completează cheia și ID-ul') : 'Dezactivată', glyph: 'steam', run: toggleSteam },
      steamkey: { key: 'steamkey', name: 'Cheie API Steam', sub: s.steamKeySet ? 'Setată (••••' + (s.steamKeyHint || '') + ')' + (s.steamKeyEncrypted ? ' · criptată' : '') : 'Nesetată', glyph: 'steam', run: editSteamKey },
      steamid: { key: 'steamid', name: 'ID Steam', sub: s.steamId || 'Nesetat', glyph: 'steam', run: editSteamId },
      steamrefresh: { key: 'steamrefresh', name: 'Actualizează biblioteca Steam', sub: 'Jocurile din cont apar la categoria Steam', glyph: 'steam', run: refreshSteam },
      lang: { key: 'lang', name: 'Limbă / Language', sub: LANG_NAME[state.lang], glyph: 'settings', run: cycleLanguage },
      wizard: { key: 'wizard', name: 'Asistent de configurare', sub: 'Reia pașii de la prima pornire', glyph: 'settings', run: startWizard },
      debug: { key: 'debug', name: 'Debug', sub: s.debug ? 'Activat' : 'Dezactivat (FPS, test de intrare, raport)', glyph: 'settings', run: toggleDebug },
      dbgfps: { key: 'dbgfps', name: 'Contor FPS', sub: s.fps ? 'Pornit' : 'Oprit', glyph: 'settings', run: toggleFps },
      dbginput: { key: 'dbginput', name: 'Test de intrare', sub: 'Vezi ce butoane și axe primește launcherul', glyph: 'settings', run: () => openDbg('input') },
      dbginfo: { key: 'dbginfo', name: 'Informații sistem', sub: 'Versiuni, placă video, scanare, controler', glyph: 'settings', run: () => openDbg('info') },
      dbglog: { key: 'dbglog', name: 'Jurnal de erori', sub: 'Ultimele erori ale aplicației', glyph: 'settings', run: () => openDbg('log') },
      dbgsave: { key: 'dbgsave', name: 'Salvează raport pe Desktop', sub: 'Un fișier text pe care mi-l poți trimite', glyph: 'settings', run: saveReport },
      aboutapp: { key: 'aboutapp', name: APP_NAME + ' ' + (state.version || ''), sub: state.android ? 'Launcher în stil consolă pentru Android' : state.linux ? 'Launcher în stil consolă pentru Linux' : 'Launcher în stil consolă pentru Windows', glyph: 'games', run: () => aboutText('Despre ' + APP_NAME, (state.android ? ABOUT_APP_ANDROID : state.linux ? ABOUT_APP_LINUX : ABOUT_APP) + '\n\nVersiunea ' + (state.version || '') + ' · ' + (state.isLaptop ? 'Laptop detectat' : 'Calculator desktop') + (state.demo ? ' · mod demo' : '')) },
      aboutwhy: { key: 'aboutwhy', name: 'De ce există', sub: 'Povestea proiectului', glyph: 'settings', run: () => aboutText('De ce există', ABOUT_WHY) },
      aboutby: { key: 'aboutby', name: 'Cine l-a făcut', sub: 'Scris de Claude, idei de la cimi', glyph: 'settings', run: () => aboutText('Cine l-a făcut', ABOUT_BY) },
      info: { key: 'info', name: 'Despre', sub: APP_NAME + ' ' + (state.version || '') + ' · ' + (state.isLaptop ? 'Laptop detectat' : 'Calculator desktop') + (state.demo ? ' · mod demo' : ''), glyph: 'settings', run: null }
    };
    const steamRows = [R.steam].concat(s.steamEnabled ? [R.steamkey, R.steamid].concat(steamReady() ? [R.steamrefresh] : []) : []);
    const PAGES = {
      power: { name: 'Pornire și ieșire', sub: state.linux ? 'Mod desktop, repaus, oprire, ieșire, pornire automată' : 'Mod desktop, repaus, oprire, ieșire, pornire cu Windows', glyph: 'power',
        rows: [R.desktop, R.sleep, R.restart, R.shutdown, R.quit, R.auto, R.retgame] },
      look: { name: 'Aspect', sub: (s.mode === 'light' ? 'Deschis' : 'Închis') + ' · ' + colorName(s.themeColor).toLowerCase() + (s.waves === false ? '' : ' · valuri'), glyph: 'palette',
        rows: [R.layout, R.anim, R.uiscale, R.safemargin, R.bg].concat(state.backgroundUrl ? [R.bgclear] : [], [R.themecolor, R.mode, R.waves, R.fs]) },
      screens: { name: 'Ecrane', sub: 'Bun venit: ' + (s.welcomeScreen === false ? 'nu' : 'da') + ' · Repaus: ' + saverLabel(s.saverSecs === undefined ? 300 : s.saverSecs).toLowerCase(), glyph: 'desktop',
        rows: [R.welcome, R.saver] },
      audio: { name: 'Sunet și controler', sub: 'Sunete: ' + (s.sound === false ? 'nu' : 'da') + ' · Butoane: ' + (PAD_STYLE_SHORT[s.padStyle || 'ps']), glyph: 'games',
        rows: state.android || state.linux ? [R.snd, R.padstyle] : [R.snd, R.padstyle, R.ovon, R.ovmode] },
      library: { name: 'Bibliotecă', sub: 'Foldere media, rescanare, elemente ascunse', glyph: 'folder',
        rows: state.android ? [R.mediaperm, R.scan, R.unhide] : [R.mediadirs, R.scan, R.unhide] },
      steam: { name: 'Steam', sub: s.steamEnabled ? 'Activată' : 'Dezactivată', glyph: 'steam', rows: steamRows },
      system: { name: 'Sistem', sub: 'Asistent, debug, despre', glyph: 'settings',
        rows: (state.android ? [R.lang, R.sethome, R.wizard, R.debug] : [R.lang, R.wizard, R.debug]).concat(s.debug ? [R.dbgfps, R.dbginput, R.dbginfo, R.dbglog, R.dbgsave] : []) },
      about: { name: 'Despre', sub: APP_NAME + ' ' + (state.version || '') + ' · scris de Claude, idei de cimi', glyph: 'games',
        rows: [R.aboutapp, R.aboutwhy, R.aboutby] }
    };
    const ORDER = state.android ? ['look', 'screens', 'audio', 'library', 'system', 'about'] : ['power', 'look', 'screens', 'audio', 'library', 'steam', 'system', 'about'];
    const page = state.settingsPage && PAGES[state.settingsPage];
    if (page) {
      return [{ key: 'back', name: 'Înapoi', sub: page.name, glyph: 'back', run: closeSettingsPage }].concat(page.rows);
    }
    const group = id => ({ key: 'grp:' + id, name: PAGES[id].name, sub: PAGES[id].sub, glyph: PAGES[id].glyph, run: () => openSettingsPage(id) });
    return (state.android ? [R.wifi] : [R.addgame, R.wifi]).concat(ORDER.map(group));
  }

  const ABOUT_APP = 'DashDeck este un launcher pentru Windows, făcut ca să navighezi ușor cu controlerul. E gândit pentru oricine vrea să-și transforme PC-ul într-o consolă, fără mouse și tastatură: jocurile, programele, pozele, muzica și videoclipurile sunt într-un meniu simplu, ca pe un televizor.';
  const ABOUT_APP_LINUX = 'DashDeck este un launcher pentru Linux, făcut ca să navighezi ușor cu controlerul. E gândit pentru un laptop sau PC folosit ca TV box sau consolă: jocurile, aplicațiile, pozele, muzica și videoclipurile sunt într-un meniu simplu, ca pe un televizor.';
  const ABOUT_APP_ANDROID = 'DashDeck este un launcher pentru Android, făcut ca să navighezi ușor cu controlerul. E gândit pentru televizoare și telefoane folosite ca o consolă: aplicațiile și jocurile sunt într-un meniu simplu, ca pe un televizor.';
  const ABOUT_WHY = 'Proiectul a pornit din curiozitatea lui cimi de a vedea cât de bine poate programa Claude, după ce a văzut multe aplicații reușite făcute cu el. Cu timpul a devenit o idee prea faină ca să rămână o simplă probă, așa că a fost dus până la capăt și șlefuit.';
  const ABOUT_BY = 'Programul a fost scris de Claude (Anthropic), pe baza ideilor, a testelor și a părerilor lui cimi.';
  function aboutText(title, text) {
    openMenu(G(title), [{ label: G('Închide'), run: () => {} }], 0, { text: G(text) });
  }

  function openSettingsPage(id) {
    state.settingsParent = state.items[state.ii] ? state.items[state.ii].key : null;
    state.settingsPage = id;
    setItems();
    state.ii = Math.min(1, state.items.length - 1);
    placeItems();
    animItems(46);
    beep('ok');
  }

  function closeSettingsPage() {
    const id = state.settingsPage;
    if (!id) return;
    state.settingsPage = null;
    setItems();
    const idx = state.items.findIndex(x => x.key === 'grp:' + id);
    state.ii = idx < 0 ? 0 : idx;
    placeItems();
    animItems(-46);
    beep('back');
  }

  function itemsFor(catId) {
    if (catId === 'settings') return settingsItems();
    if (catId === 'recent') {
      return state.library.items.filter(i => i.last).sort((a, b) => b.last - a.last).slice(0, 12).map(libItem);
    }
    if (MEDIA_KINDS.includes(catId)) return mediaItems(catId);
    return state.library.items.filter(i => i.cat === catId).map(libItem);
  }

  // ---------- aspect (V3 / V4) ----------

  const THEME_LABEL = { v3: 'V3 · clasic, ca pe PS3', v4: 'V4 · plăci orizontale, ca pe PS4', v5: 'V5 · plăci mari și titlu, ca pe PS5', material: 'Material · carduri colorate, stil Android', glass: 'Glass · sticlă lichidă, translucid' };
  const curTheme = () => (state.settings && state.settings.theme) || 'v3';
  function applyLayoutTheme() {
    document.body.dataset.theme = curTheme();
    document.body.classList.toggle('two', isTwo());
    const hero = $('hero');
    if (hero && !isTwo()) hero.hidden = true;   // V3 nu are zona de titlu: ramasese vizibila dupa schimbarea temei
    measure();
    const h = $('navHint');
    if (h) h.textContent = G(isTwo() ? '↑ secțiuni · ↓ conținut · ← → mută · L1/R1 secțiune' : '← → categorii · ↑ ↓ elemente · L1/R1 salt');
  }
  const OVERLAY_COMBO = () => (state.padKind === 'xbox' ? 'Guide + A sau Y' : 'PS + ✕ sau △') + ' · Ctrl+Shift+D';
  const ANIM_LABEL = { full: 'Complete', reduced: 'Reduse', off: 'Oprite' };
  async function cycleAnim() {
    const list = ['full', 'reduced', 'off'];
    const next = list[(list.indexOf(animMode()) + 1) % list.length];
    if (!(await api.setSetting('animations', next))) { toast('Nu am putut schimba setarea.'); return; }
    state.settings.animations = next;
    applyAnim();
    refreshCurrent();
    toast('Animații: ' + G(ANIM_LABEL[next]).toLowerCase() + '.');
  }
  async function toggleReturn() {
    const next = state.settings.returnAfterGame === false;
    if (!(await api.setSetting('returnAfterGame', next))) { toast('Nu am putut schimba setarea.'); return; }
    state.settings.returnAfterGame = next;
    refreshCurrent();
    toast(next ? 'Launcherul revine după ce închizi jocul.' : 'Launcherul nu mai revine singur.');
  }
  async function toggleOverlayOn() {
    const next = state.settings.overlayEnabled === false;
    if (!(await api.setSetting('overlayEnabled', next))) { toast('Nu am putut schimba setarea.'); return; }
    state.settings.overlayEnabled = next;
    refreshCurrent();
    toast(next ? 'Panou în joc pornit.' : 'Panou în joc oprit.');
  }
  async function cycleOverlayMode() {
    const next = state.settings.overlayMode === 'launcher' ? 'overlay' : 'launcher';
    if (!(await api.setSetting('overlayMode', next))) { toast('Nu am putut schimba setarea.'); return; }
    state.settings.overlayMode = next;
    refreshCurrent();
    toast(next === 'launcher' ? 'Panoul aduce launcherul în față.' : 'Panoul apare peste joc.');
  }
  const UI_SCALE_LABEL = { 0.85: 'Mică', 1: 'Normală', 1.15: 'Mare', 1.3: 'Foarte mare', 1.5: 'Uriașă' };
  async function cycleUiScale() {
    const list = [0.85, 1, 1.15, 1.3, 1.5];
    const cur = state.settings.uiScale || 1;
    const next = list[(list.indexOf(cur) + 1) % list.length];
    if (!(await api.setSetting('uiScale', next))) { toast('Nu am putut schimba setarea.'); return; }
    state.settings.uiScale = next;
    measure(); placeCats(); placeItems(); refreshCurrent();
    toast('Mărimea interfeței: ' + G(UI_SCALE_LABEL[next]).toLowerCase() + '.');
  }
  async function cycleSafeMargin() {
    const list = [0, 2, 4, 6];
    const cur = state.settings.safeMargin || 0;
    const next = list[(list.indexOf(cur) + 1) % list.length];
    if (!(await api.setSetting('safeMargin', next))) { toast('Nu am putut schimba setarea.'); return; }
    state.settings.safeMargin = next;
    measure(); refreshCurrent();
    toast(next ? 'Margine de siguranță: ' + next + '%.' : 'Fără margine de siguranță.');
  }

  // V4 are doua niveluri: bara de sectiuni ('bar') si continutul sectiunii ('content').
  function setFocus(f) {
    state.focus = f;
    document.body.classList.toggle('fbar', isTwo() && f === 'bar');
    placeItems();
  }
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function cycleLayoutTheme() {
    const list = ['v3', 'v4', 'v5', 'material', 'glass'];
    const next = list[(list.indexOf(curTheme()) + 1) % list.length];
    if (!(await api.setSetting('theme', next))) { toast('Nu am putut schimba aspectul.'); return; }
    // tranzitie simpla: se estompeaza, se schimba aspectul, reapare
    document.body.classList.add('swap');
    await wait(230);
    state.settings.theme = next;
    state.focus = 'content';
    document.body.classList.remove('fbar');
    applyLayoutTheme();
    placeCats(); placeItems();
    refreshCurrent();
    await wait(30);
    document.body.classList.remove('swap');
    toast('Aspect: ' + THEME_LABEL[next] + '.');
  }

  // ---------- categorii ----------

  function renderCats() {
    catsEl.innerHTML = '';
    state.cats.forEach((c, i) => {
      const d = document.createElement('div');
      d.className = 'cat';
      d.dataset.i = String(i);
      d.innerHTML = svg(c.icon) + '<div class="cl">' + G(c.label) + '</div>';
      catsEl.appendChild(d);
    });
  }

  function placeCats() {
    catsEl.style.transform = isTwo() ? 'none' : 'translateX(' + (M.cx - (state.ci * M.cw + M.cw / 2)) + 'px)';
    Array.prototype.forEach.call(catsEl.children, (d, i) => d.classList.toggle('sel', i === state.ci));
  }

  // ---------- elemente ----------

  function buildItemEl(item, i) {
    const d = document.createElement('div');
    d.className = 'it' + (item.dim ? ' dim' : '');
    d.dataset.i = String(i);

    const ic = document.createElement('div');
    ic.className = 'ic';
    const letter = () => {
      ic.innerHTML = '';
      const l = document.createElement('span');
      l.className = 'letter';
      l.textContent = (item.name || '?').trim().charAt(0).toUpperCase();
      ic.appendChild(l);
    };
    if (item.icon) {
      const img = document.createElement('img');
      if (item.iconIsApp) img.className = 'app';
      img.alt = '';
      img.onerror = letter;
      if (item.lazy) img.dataset.src = item.icon; else img.src = item.icon;
      ic.appendChild(img);
    } else if (item.glyph) {
      ic.innerHTML = svg(item.glyph);
    } else {
      letter();
    }

    const tx = document.createElement('div');
    tx.className = 'tx';
    const nm = document.createElement('div');
    nm.className = 'nm';
    nm.textContent = (item.lib || item.media) ? item.name : G(item.name);
    const sb = document.createElement('div');
    sb.className = 'sb';
    sb.textContent = item.media ? (['În pauză', 'Se redă acum'].includes(item.sub) ? G(item.sub) : (item.sub || '')) : G(item.sub || '');
    tx.appendChild(nm);
    tx.appendChild(sb);

    d.appendChild(ic);
    d.appendChild(tx);
    return d;
  }

  function setItems() {
    const cat = state.cats[state.ci];
    let list = cat ? itemsFor(cat.id) : [];
    if (!list.length) list = [{ key: 'empty', name: 'Nimic aici încă', sub: 'Rescanează din Setări', glyph: 'settings', run: null }];
    state.items = list;
    itemsEl.innerHTML = '';
    list.forEach((it, i) => itemsEl.appendChild(buildItemEl(it, i)));
  }

  function placeItems4() {
    const x0 = M.t4x, top = M.t4y;
    const k = M.t4s / M.t4l, step = M.t4s + M.t4g;
    Array.prototype.forEach.call(itemsEl.children, (d, i) => {
      const dy = i - state.ii;
      let x, sc = k, op;
      if (dy === 0) { x = x0; sc = 1; op = 1; }
      else if (dy > 0) { x = x0 + M.t4l + M.t4g + (dy - 1) * step; op = 0.9; }
      else { x = x0 + dy * step; op = dy === -1 ? 0.55 : 0.3; }
      const gone = x > window.innerWidth + 10 || x + M.t4s < -10;
      d.style.transform = 'translate(' + x + 'px,' + (dy === 0 ? top - M.t4u : top) + 'px) scale(' + sc + ')';
      d.style.opacity = gone ? '0' : String(op);
      d.classList.toggle('sel', dy === 0);
      d.classList.toggle('gone', gone);
      if (dy > -8 && dy < 9) {
        const im = d.querySelector('img[data-src]');
        if (im) { im.src = im.dataset.src; im.removeAttribute('data-src'); }
      }
    });
    updateHero();
  }

  function updateHero() {
    const h = $('hero');
    const on = curTheme() !== 'v3';
    h.hidden = !on;
    if (!on) return;
    const it = state.items[state.ii];
    if (!it) return;
    $('heroName').textContent = (it.lib || it.media) ? it.name : G(it.name);
    $('heroSub').textContent = it.media ? (['În pauză', 'Se redă acum'].includes(it.sub) ? G(it.sub) : (it.sub || '')) : G(it.sub || '');
    const b = $('heroBtn');
    b.hidden = !it.run;
    b.textContent = G(it.lib ? 'Pornește' : it.media ? 'Redă' : 'Selectează');
  }

  function placeItems() {
    if (isTwo()) { placeItems4(); return; }
    const gap = M.row * 0.25;
    Array.prototype.forEach.call(itemsEl.children, (d, i) => {
      const dy = i - state.ii;
      let y = M.base + dy * M.row + (dy > 0 ? gap : dy < 0 ? -gap : 0);
      let op;
      if (dy === 0) op = 1;
      else if (dy === -1) op = 0.3;
      else if (dy < -1) op = 0;
      else op = Math.max(0, 0.85 - (dy - 1) * 0.12);
      const gone = op <= 0.01 || y > M.H * 0.86;
      d.style.transform = 'translate(' + Math.round(M.cx - M.isz / 2) + 'px,' + Math.round(y - M.isz / 2) + 'px)';
      d.style.opacity = gone ? '0' : String(op);
      d.classList.toggle('sel', dy === 0);
      d.classList.toggle('gone', gone);
      if (dy > -8 && dy < 9) {
        const im = d.querySelector('img[data-src]');
        if (im) { im.src = im.dataset.src; im.removeAttribute('data-src'); }
      }
    });
  }

  // ---------- navigare ----------

  const curCatId = () => (state.cats[state.ci] ? state.cats[state.ci].id : null);

  // Tine minte unde ai ramas, ca sa revii acolo la urmatoarea pornire.
  let lastTimer = null;
  function saveLast() {
    clearTimeout(lastTimer);
    lastTimer = setTimeout(() => {
      const cat = curCatId(), it = state.items[state.ii];
      if (!cat || !it || !it.key || it.key === 'empty') return;
      const v = { cat, key: String(it.key).slice(0, 300) };
      const old = state.settings.last;
      if (old && old.cat === v.cat && old.key === v.key) return;
      state.settings.last = v;
      try { api.setSetting('last', v).catch(() => {}); } catch (e) { /* nu e grav */ }
    }, 1500);
  }

  function selectCat(i, withSound) {
    i = clamp(i, 0, Math.max(0, state.cats.length - 1));
    const changed = i !== state.ci;
    const prev = curCatId();
    if (prev) state.memo[prev] = state.ii;
    if (prev === 'settings' && changed && state.settingsPage) {
      // la intoarcere, Setari reapar ca lista de grupuri, cu grupul vizitat selectat
      const gi = state.settingsPage;
      state.settingsPage = null;
      state.memo.settings = Math.max(0, settingsItems().findIndex(x => x.key === 'grp:' + gi));
    }
    state.ci = i;
    state.ii = state.memo[curCatId()] || 0;
    setItems();
    state.ii = clamp(state.ii, 0, state.items.length - 1);
    placeCats();
    placeItems();
    saveLast();
    if (changed) animItems(0);
    if (changed && withSound !== false) beep('move');
  }

  function selectItem(i) {
    i = clamp(i, 0, state.items.length - 1);
    if (i === state.ii) return;
    state.ii = i;
    placeItems();
    saveLast();
    beep('move');
  }

  function rebuild(keepCat, keepKey) {
    const defs = CAT_DEFS.filter(c =>
      ALWAYS_CATS.includes(c.id) ||
      (c.id === 'recent' ? state.library.items.some(i => i.last) : state.library.items.some(i => i.cat === c.id)));
    state.cats = defs;
    let idx = defs.findIndex(c => c.id === keepCat);
    if (idx < 0) idx = Math.max(0, defs.findIndex(c => c.id === 'games'));
    renderCats();
    state.ci = idx;
    setItems();
    let ii = keepKey ? state.items.findIndex(it => it.key === keepKey) : -1;
    if (ii < 0) ii = clamp(state.memo[curCatId()] || 0, 0, state.items.length - 1);
    state.ii = ii;
    placeCats();
    placeItems();
  }

  function setLibrary(lib) {
    const it = state.items[state.ii];
    state.library = lib;
    rebuild(curCatId(), it && it.key);
  }

  function refreshCurrent() {
    const it = state.items[state.ii];
    setItems();
    const idx = it ? state.items.findIndex(x => x.key === it.key) : 0;
    state.ii = clamp(idx < 0 ? state.ii : idx, 0, state.items.length - 1);
    placeItems();
  }

  // ---------- actiuni ----------

  function playtimeText(m) {
    if (!m) return 'Nejucat';
    if (m < 60) return m + ' min jucate';
    const h = m / 60;
    return (h < 10 ? h.toFixed(1).replace(/\.0$/, '') : Math.round(h)) + ' h jucate';
  }

  function steamGameMenu(it) {
    openMenu(it.name, [
      { label: 'Instalează în Steam', run: () => installSteam(it) },
      { label: 'Anulează', run: () => {} }
    ], 0, { text: playtimeText(it.minutes) + '. Steam deschide fereastra de instalare; alegi acolo unde se pune jocul.' });
  }

  async function installSteam(it) {
    const r = await api.steamInstall(it.appid);
    if (!r || !r.ok) toast('Nu am putut deschide Steam.');
    else if (r.demo) toast('Mod demo: ' + it.name + ' nu se instalează cu adevărat.');
    else toast('Steam: instalare ' + it.name + '.');
  }

  async function refreshSteam() {
    toast('Se actualizează biblioteca Steam…', true);
    let r = null;
    try { r = await api.steamRefresh(); } catch (e) { r = null; }
    if (r && r.ok) toast('Biblioteca Steam: ' + r.count + ' jocuri în cont.');
    else toast((r && r.error) || 'Nu am putut actualiza biblioteca Steam.');
  }

  // ---------- animatii: pornire, lansare, revenire, tranzitii ----------

  const animMode = () => (state.settings && state.settings.animations) || 'full';
  const animMs = ms => (animMode() === 'off' ? 0 : animMode() === 'reduced' ? Math.round(ms * 0.4) : ms);
  function applyAnim() { document.body.dataset.anim = animMode(); }
  const curtainEl = () => $('curtain');
  let curtainHeld = false;
  const mainEl = () => document.querySelector('main');
  function holdCurtain() { curtainHeld = true; curtainEl().classList.add('hold'); }
  function releaseCurtain() {
    curtainHeld = false;
    // anulam mereu animatia de pornire, ca interfata sa nu ramana semi-transparenta la intoarcere
    try { mainEl().getAnimations().forEach(a => a.cancel()); } catch (e) { /* nu e grav */ }
    curtainEl().classList.remove('hold');
  }
  // interfata apare din negru, dupa ce totul e gata
  function bootReveal() {
    document.body.classList.add('ready');
    requestAnimationFrame(() => requestAnimationFrame(() => curtainEl().classList.add('open')));
  }
  // lista de elemente intra lin (la schimbarea sectiunii sau a paginii de Setari)
  function animItems(dx) {
    if (animMode() === 'off' || !itemsEl.animate) return;
    const full = animMode() === 'full' && dx;
    itemsEl.animate([{ opacity: dx ? 0 : 0.5, transform: full ? 'translateX(' + dx + 'px)' : 'none' }, { opacity: 1, transform: 'none' }],
      { duration: animMs(dx ? 260 : 170), easing: 'ease-out' });
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(releaseCurtain, 120); });
  window.addEventListener('focus', () => setTimeout(releaseCurtain, 150));

  async function launch(it) {
    beep('ok');
    const d = animMs(380);
    if (d && !IS_OVERLAY) {
      try { mainEl().animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.07)', opacity: 0.15 }], { duration: d, easing: 'ease-in', fill: 'forwards' }); } catch (e) { /* nu e grav */ }
      holdCurtain();
      await new Promise(r => setTimeout(r, d));
    } else toast('Se pornește ' + it.name + '…', true);
    const r = await api.launch(it.id);
    if (!r || !r.ok) { releaseCurtain(); toast(it.name + ': ' + ((r && r.error) || 'Nu am putut porni elementul.')); }
    else if (r.demo) { releaseCurtain(); toast('Mod demo: ' + it.name + ' nu se pornește cu adevărat.'); }
    else {
      hideToast();
      // daca launcherul ramane vizibil (nu s-a minimizat), nu-l lasam in negru
      setTimeout(() => { if (document.visibilityState === 'visible') releaseCurtain(); }, 2200);
      setTimeout(releaseCurtain, 5000);
    }
  }

  async function addManual() {
    const r = await api.addManual();
    if (!r) return;
    state.library = r.library;
    rebuild('games', r.id);
    toast(r.existed
      ? r.name + ' era deja adăugat.'
      : 'Adăugat: ' + r.name + ' (la Jocuri). Îl poți muta din △.');
  }

  // ---------- meniul rapid (Select pe controler sau Tab) ----------

  const batt = { level: null, charging: false };

  async function sysKey(action, label) {
    const r = await api.systemKey(action);
    if (r && r.demo) toast('Mod demo: ' + label + ' nu se execută.');
    else if (!r || !r.ok) toast('Nu am putut face asta: ' + label);
  }

  function mediaKey(action, label) {
    // daca launcherul cânta ceva, comenzile merg direct la player-ul lui
    if (state.player.url) {
      if (action === 'playpause') { togglePlay(); return; }
      if (action === 'next') { nextTrack(1); return; }
      if (action === 'prev') { nextTrack(-1); return; }
    }
    sysKey(action, label);
  }

  // ---------- retea: iconita, stare, conectare WiFi ----------

  const netChip = $('netchip');

  function netLabel(st) {
    if (!st) return 'Se verifică…';
    if (st.type === 'wifi') return 'WiFi · ' + st.ssid + (st.signal !== null ? ' · semnal ' + st.signal + '%' : '') + (st.internet ? '' : ' · fără internet');
    if (st.type === 'lan') return 'Cablu (LAN)' + (st.internet ? '' : ' · fără internet');
    return 'Fără conexiune';
  }

  function setNet(st) {
    state.net = st;
    netChip.hidden = false;
    netChip.dataset.type = st.type;
    netChip.classList.toggle('off', st.type === 'none');
    netChip.classList.toggle('warn', st.type !== 'none' && !st.internet);
    const lvl = st.signal === null || st.signal === undefined ? 3 : st.signal >= 75 ? 3 : st.signal >= 50 ? 2 : st.signal >= 25 ? 1 : 0;
    ['a1', 'a2', 'a3'].forEach((c, i) => { netChip.querySelector('.' + c).style.opacity = st.type === 'wifi' && i >= Math.max(1, lvl) ? '.25' : '1'; });
    const label = G(netLabel(st));
    netChip.title = label;
    netChip.setAttribute('aria-label', label);
  }

  async function refreshNet() {
    if (document.hidden) return;
    try { const st = await api.netStatus(); if (st && st.type) setNet(st); } catch (e) { /* nu e grav */ }
  }
  setInterval(refreshNet, 20000);
  window.addEventListener('focus', refreshNet);

  async function openWifi() {
    toast('Caut rețele WiFi…', true);
    let r = null;
    try { r = await api.wifiList(); } catch (e) { r = null; }
    hideToast();
    if (!r || !r.ok) {
      if (r && r.reason === 'location') {
        openMenu('Locația e oprită', [
          { label: 'Deschide setările Windows de locație', run: () => api.openLocationSettings() },
          { label: 'Anulează', run: () => {} }
        ], 0, { text: 'Windows cere serviciile de localizare pornite ca să poată căuta rețele WiFi. Pornește „Servicii de localizare” și „Permite aplicațiilor desktop să îți acceseze locația”, apoi revino aici.' });
      } else if (r && r.reason === 'wifioff') toast(state.linux ? 'WiFi-ul este oprit. Pornește-l din pictograma de rețea din bara sistemului, apoi caută din nou.' : 'WiFi-ul este oprit. Pornește-l din Windows (Setări rapide → WiFi), apoi caută din nou.');
      else if (r && r.reason === 'nowifi') toast('Acest calculator nu are WiFi activ.');
      else toast('Nu am putut căuta rețele.');
      return;
    }
    if (!r.networks.length) { toast('Nu am găsit nicio rețea WiFi.'); return; }
    const list = r.networks.slice(0, 14).map(n => ({
      label: (n.connected ? '✓ ' : '') + n.ssid + '  ·  ' + n.signal + '%' + (n.known ? '  ·  salvată' : '') + (n.open ? '  ·  deschisă' : '') + (n.unsupported ? '  ·  nesuportată' : ''),
      run: () => wifiChoose(n)
    }));
    list.push({ label: 'Caută din nou', run: openWifi });
    openMenu('Rețele WiFi', list, Math.max(0, r.networks.findIndex(n => !n.connected)));
  }

  async function wifiChoose(n) {
    if (n.connected) { toast('Ești deja conectat la ' + n.ssid + '.'); return; }
    if (n.unsupported) { toast('Rețelele de firmă (Enterprise) nu se pot conecta din launcher. Folosește setările Windows.'); return; }
    let password = null;
    if (!n.known && !n.open) {
      password = await askText('Parola rețelei „' + n.ssid + '”', 'Scrie parola WiFi (între 8 și 63 de caractere). „?123” pentru cifre și simboluri, „Arată” ca să o verifici.', '',
        t => (t.length >= 8 && t.length <= 63) ? '' : 'Parola trebuie să aibă între 8 și 63 de caractere.', { secret: true, max: 63 });
      if (password === null) return;
    }
    toast('Se conectează la ' + n.ssid + '…', true);
    let r = null;
    try { r = await api.wifiConnect({ ssid: n.ssid, password, auth: n.auth, open: n.open && !n.known }); } catch (e) { r = null; }
    toast(r && r.ok ? (r.demo ? 'Mod demo: nu mă conectez cu adevărat.' : 'Conectat la ' + n.ssid + '.') : ((r && r.error) || 'Nu m-am putut conecta.'));
    refreshNet();
    setTimeout(refreshNet, 3000);
  }

  async function openQuickMenu() {
    if (state.menu || state.wizard || state.viewer || state.prompt) return;
    const netLabelOld = 'Rețea: ' + netLabel(state.net);
    const battLabel = batt.level === null ? null
      : 'Baterie: ' + Math.round(batt.level * 100) + '%' + (batt.charging ? ' · se încarcă' : '');
    const none = () => {};
    const list = [];
    list.push({ label: netLabelOld, run: none, keep: true });
    if (battLabel) list.push({ label: battLabel, run: none, keep: true });
    const first = list.length;
    list.push(
      { label: 'Volum +', run: () => sysKey('volup', 'Volum'), keep: true },
      { label: 'Volum −', run: () => sysKey('voldown', 'Volum'), keep: true },
      { label: 'Fără sunet / cu sunet', run: () => sysKey('mute', 'Sunet'), keep: true },
      { label: 'Redare / pauză', run: () => mediaKey('playpause', 'Redare'), keep: true },
      { label: 'Piesa următoare', run: () => mediaKey('next', 'Piesa următoare'), keep: true },
      { label: 'Piesa anterioară', run: () => mediaKey('prev', 'Piesa anterioară'), keep: true },
      { label: 'Rețele WiFi…', run: () => (state.android ? api.openSystem('wifi') : openWifi()) }
    );
    if (!state.android) list.push({ label: 'Pornire și ieșire…', run: openPowerMenu });
    openMenu('Meniu rapid', list, first, { quick: true, tab: 'rapid' });
  }

  // ---------- panou rapid cu taburi: Rapid · Notițe · Joc curent ----------

  const QTABS = ['rapid', 'notes', 'game'];
  const QTAB_LABEL = { rapid: 'Rapid', notes: 'Notițe', game: 'Joc curent' };
  function renderQTabs() {
    const el = $('qTabs'), m = state.menu;
    if (!m || !m.tab) { el.hidden = true; return; }
    el.innerHTML = '';
    QTABS.forEach(t => {
      const s = document.createElement('span');
      s.textContent = G(QTAB_LABEL[t]);
      if (t === m.tab) s.className = 'on';
      el.appendChild(s);
    });
    el.hidden = false;
  }
  function openQuickTab(t) {
    state.menu = null;
    if (t === 'notes') openNotes(0);
    else if (t === 'game') openGameTab();
    else openQuickMenu();
    beep('move');
  }

  const newNoteId = () => 'n' + Date.now().toString(36).slice(-6) + Math.floor(Math.random() * 36).toString(36);
  const noteTitle = n => n.text.replace(/\s+/g, ' ').slice(0, 60);
  function openNotes(idx) {
    const notes = state.settings.notes || [];
    const list = [{ label: 'Notiță nouă…', run: addNote }].concat(notes.map(n => ({ label: noteTitle(n), raw: true, run: () => openNote(n.id) })));
    state.menu = null;
    openMenu('Notițe', list, Math.min(idx || 0, list.length - 1), { quick: true, tab: 'notes', text: notes.length ? '' : 'Nu ai nicio notiță încă. Notițele sunt doar text și rămân pe acest calculator.' });
  }
  async function saveNotes(arr) {
    if (!(await api.setSetting('notes', arr))) { toast('Nu am putut salva notița.'); return false; }
    state.settings.notes = arr;
    return true;
  }
  async function addNote() {
    const cur = state.settings.notes || [];
    if (cur.length >= 50) { toast('Prea multe notițe (maximum 50).'); openNotes(0); return; }
    const t = await askText('Notiță nouă', 'Scrie notița (cel mult 400 de caractere).', '', v => (v.trim() ? '' : 'Notița e goală.'), { max: 400 });
    if (t !== null && t !== undefined && String(t).trim()) {
      if (await saveNotes([{ id: newNoteId(), text: String(t).trim(), ts: Date.now() }].concat(cur))) toast('Notiță salvată.');
    }
    openNotes(0);
  }
  function openNote(id) {
    const n = (state.settings.notes || []).find(x => x.id === id);
    if (!n) { openNotes(0); return; }
    state.menu = null;
    openMenu('Notiță', [
      { label: 'Înapoi', run: () => openNotes(1) },
      { label: 'Editează…', run: async () => {
          const t = await askText('Editează notița', 'Schimbă textul (cel mult 400 de caractere).', n.text, v => (v.trim() ? '' : 'Notița e goală.'), { max: 400 });
          if (t !== null && t !== undefined && String(t).trim()) {
            await saveNotes((state.settings.notes || []).map(x => (x.id === id ? { id, text: String(t).trim(), ts: x.ts } : x)));
          }
          openNote(id);
        } },
      { label: 'Șterge', run: async () => {
          if (await saveNotes((state.settings.notes || []).filter(x => x.id !== id))) toast('Notiță ștearsă.');
          openNotes(0);
        } }
    ], 0, { text: n.text, rawText: true, quick: true });
  }

  const durLabel = ms => { const m = Math.floor(ms / 60000); return m < 1 ? '< 1 min' : m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; };
  async function openGameTab() {
    if (state.menu && !state.menu.tab) return;
    let g = null;
    try { g = await api.gameCurrent(); } catch (e) { g = null; }
    const now = new Date();
    const lines = [now.toLocaleTimeString(state.lang === 'en' ? 'en-GB' : 'ro-RO', { hour: '2-digit', minute: '2-digit' })];
    lines.push(G('Rețea: ') + G(netLabel(state.net)));
    if (batt.level !== null) lines.push(G('Baterie: ') + Math.round(batt.level * 100) + '%' + (batt.charging ? ' · ' + G('se încarcă') : ''));
    lines.push('');
    if (g) {
      lines.push(G('Joc pornit: ') + g.name);
      lines.push(G('Pornit de ') + durLabel(Date.now() - g.startedAt) + (g.running === null ? ' · ' + G('nu pot verifica dacă încă rulează') : ''));
    } else lines.push(G('Niciun joc pornit din DashDeck.'));
    const list = [];
    if (g && g.canClose) list.push({ label: 'Închide jocul…', run: () => confirmCloseGame(g.name) });
    list.push({ label: 'Mod desktop', run: () => api.minimize() }, { label: 'Închide panoul', run: () => {} });
    state.menu = null;
    openMenu('Joc curent', list, 0, { quick: true, tab: 'game', text: lines.join('\n'), rawText: true });
  }
  function confirmCloseGame(name) {
    openMenu('Închide forțat jocul?', [
      { label: 'Anulează', run: () => openGameTab() },
      { label: 'Închide forțat', run: async () => {
          const r = await api.gameClose();
          if (r && r.demo) toast('Mod demo: jocul nu se închide.');
          else if (r && r.ok) toast('Jocul a fost închis.');
          else toast('Nu am putut închide jocul.');
        } }
    ], 0, { text: G('Se oprește imediat „') + name + G('”. Progresul nesalvat se pierde.'), rawText: true });
  }

  async function powerAction(action, label) {
    const r = await api.power(action);
    if (r && r.demo) toast('Mod demo: ' + label + ' nu se execută.');
    else if (!r || !r.ok) toast('Nu am putut face asta: ' + label);
    else toast(label + '…', true);
  }

  // Meniul „Pornire și ieșire” (si din Meniul rapid): Anulează e primul, ca sa nu apesi din greseala.
  function openPowerMenu() {
    openMenu('Pornire și ieșire', [
      { label: 'Anulează', run: () => {} },
      { label: 'Mod desktop', run: () => api.minimize() },
      { label: 'Repaus', run: () => powerAction('sleep', 'Repaus') },
      { label: 'Repornește calculatorul', run: () => powerAction('restart', 'Repornire') },
      { label: 'Oprește calculatorul', run: () => powerAction('shutdown', 'Oprire') },
      { label: 'Ieșire din launcher', run: () => api.quit() }
    ]);
  }

  async function pickBackground() {
    const r = await api.pickBackground();
    if (!r) return;
    state.backgroundUrl = r.url;
    state.settings.background = 'set';
    state.settings.seed = r.seed || null;
    applyBackground();
    await applyTheme();
    refreshCurrent();
    toast(r.seed ? 'Imagine setată. Culorile s-au adaptat.' : 'Imagine setată.');
  }

  async function clearBackground() {
    await api.clearBackground();
    state.backgroundUrl = null;
    state.settings.background = null;
    state.settings.seed = null;
    applyBackground();
    await applyTheme();
    refreshCurrent();
    toast('Fundal șters.');
  }

  async function toggleMode() {
    state.settings.mode = state.settings.mode === 'light' ? 'dark' : 'light';
    await api.setSetting('mode', state.settings.mode);
    await applyTheme();
    refreshCurrent();
  }

  async function toggleFullscreen() {
    state.settings.fullscreen = !state.settings.fullscreen;
    await api.setSetting('fullscreen', state.settings.fullscreen);
    refreshCurrent();
  }

  let wavesClear = null;
  function applyWaves() {
    const off = state.settings.waves === false;
    document.body.classList.toggle('nowaves', off);
    clearTimeout(wavesClear);
    // dupa ce s-au estompat, stergem desenul ca sa nu ramana nimic pe ecran
    if (off) wavesClear = setTimeout(() => { try { wctx.clearRect(0, 0, wavesCv.width, wavesCv.height); } catch (e) { /* nu e grav */ } }, 600);
  }
  async function toggleWaves() {
    const next = state.settings.waves === false;
    if (!(await api.setSetting('waves', next))) { toast('Nu am putut schimba setarea.'); return; }
    state.settings.waves = next;
    applyWaves();
    refreshCurrent();
    toast(next ? 'Valurile animate sunt pornite.' : 'Valurile animate sunt oprite.');
  }

  async function toggleSound() {
    state.settings.sound = state.settings.sound === false;
    await api.setSetting('sound', state.settings.sound);
    refreshCurrent();
  }

  async function toggleAutostart() {
    const next = !state.settings.autostart;
    const ok = await api.setSetting('autostart', next);
    if (!ok) { toast('Nu am putut schimba setarea.'); return; }
    state.settings.autostart = next;
    refreshCurrent();
    toast(next ? (state.linux ? 'Launcherul va porni odată cu calculatorul.' : 'Launcherul va porni odată cu Windows.') : 'Pornirea automată a fost oprită.');
  }

  // ---------- ecran de bun venit si ecran de repaus ----------

  const SAVER_OPTIONS = [0, 15, 30, 60, 300, 600];
  const saverLabel = n => n === 0 ? 'Oprit' : n < 60 ? n + ' secunde' : n === 60 ? '1 minut' : (n / 60) + ' minute';
  const splashEl = $('splash'), saverEl = $('saver');
  let lastActive = performance.now();
  let saverTimer = null;

  async function toggleWelcome() {
    const next = state.settings.welcomeScreen === false;
    if (!(await api.setSetting('welcomeScreen', next))) { toast('Nu am putut schimba setarea.'); return; }
    state.settings.welcomeScreen = next;
    refreshCurrent();
    toast(next ? 'Ecranul de bun venit apare la fiecare pornire.' : 'Ecranul de bun venit a fost oprit.');
  }

  // ---------- simboluri butoane (PlayStation / Xbox) ----------

  const PAD_STYLE_SHORT = { auto: 'automat', ps: 'PlayStation', xbox: 'Xbox' };
  const PAD_STYLE_LABEL = { auto: 'Automat (după controler)', ps: 'PlayStation (✕ ○ □ △)', xbox: 'Xbox (A B X Y)' };
  const padStyleLabel = () => PAD_STYLE_LABEL[state.settings.padStyle || 'ps'];
  let lastPadId = '';

  // Scrie un text cu simbolurile controlerului curent.
  function G(text) { return PadKind.glyphs(I18n.translate(text, state.lang), state.padKind); }

  // Elementele fixe din pagina isi pastreaza textul original (cu simboluri PlayStation).
  function translateStatic() {
    document.documentElement.lang = state.lang === 'en' ? 'en' : 'ro';
    document.querySelectorAll('#wKeys span, #spHint, #spSub, #pKeys, #hints span').forEach(el => {
      if (el.dataset.orig === undefined) el.dataset.orig = el.textContent;
      el.textContent = G(el.dataset.orig);
    });
  }

  function applyPadKind() {
    const kind = PadKind.effectiveKind(state.settings.padStyle || 'ps', lastPadId);
    if (kind === state.padKind && state.padKindReady) return;
    state.padKind = kind;
    state.padKindReady = true;
    document.body.dataset.pad = kind;
    translateStatic();
    if (state.wizard) renderWizard();
    if (state.dbg && state.dbg.kind === 'input') openDbg('input');
    if (state.viewer) updateViewerInfo();
  }

  // ---------- limba ----------

  const LANG_NAME = { ro: 'Română', en: 'English' };

  async function cycleLanguage() {
    const next = state.lang === 'ro' ? 'en' : 'ro';
    if (!(await api.setSetting('language', next))) { toast('Nu am putut schimba setarea.'); return; }
    state.settings.language = next;
    state.lang = next;
    translateStatic();
    applyLayoutTheme();
    renderCats();
    placeCats();
    refreshCurrent();
    if (state.wizard) renderWizard();
    tick();
    refreshNet();
    toast(next === 'en' ? 'Language: English.' : 'Limba: română.');
  }

  async function cyclePadStyle() {
    const cur = state.settings.padStyle || 'ps';
    const next = PadKind.STYLES[(PadKind.STYLES.indexOf(cur) + 1) % PadKind.STYLES.length];
    if (!(await api.setSetting('padStyle', next))) { toast('Nu am putut schimba setarea.'); return; }
    state.settings.padStyle = next;
    applyPadKind();
    refreshCurrent();
    if (state.wizard) renderWizard();
    toast('Simboluri butoane: ' + padStyleLabel() + '.');
  }

  async function cycleSaver() {
    const cur = state.settings.saverSecs === undefined ? 300 : state.settings.saverSecs;
    const next = SAVER_OPTIONS[(SAVER_OPTIONS.indexOf(cur) + 1) % SAVER_OPTIONS.length];
    if (!(await api.setSetting('saverSecs', next))) { toast('Nu am putut schimba setarea.'); return; }
    state.settings.saverSecs = next;
    lastActive = performance.now();
    refreshCurrent();
    toast('Ecran de repaus: ' + saverLabel(next).toLowerCase() + '.');
  }

  function clockTexts() {
    const d = new Date();
    return {
      time: d.toLocaleTimeString(I18n.locale(state.lang), { hour: '2-digit', minute: '2-digit', hour12: false }),
      date: d.toLocaleDateString(I18n.locale(state.lang), { weekday: 'long', day: 'numeric', month: 'long' })
    };
  }

  function showSplash() {
    const c = clockTexts();
    $('spName').textContent = APP_NAME;
    $('spClock').textContent = c.time;
    $('spDate').textContent = c.date;
    splashEl.hidden = false;
    state.overlay = 'splash';
    document.body.classList.add('saver-on');
    const setPad = k => { $('spPad').classList.toggle('xb', k === 'xbox'); };
    setPad(state.padKindReady ? state.padKind : 'ps');
    // fara controler conectat, aratam pe rand ambele aranjamente
    if (!state.padKindReady) { let alt = false; splashTimer = setInterval(() => { alt = !alt; setPad(state.padKindReady ? state.padKind : (alt ? 'xbox' : 'ps')); }, 3200); }
    requestAnimationFrame(() => requestAnimationFrame(() => splashEl.classList.add('show')));
  }
  let splashTimer = null;

  // Ecran de repaus: interfata se stinge, raman fundalul, valurile si ceasul. Ceasul (mare) apare lin,
  // sta cateva secunde, se stinge si reapare in alt loc (si protejeaza ecranul de imagini fixe).
  const SAVER_T = () => window.__ddSaverTiming || { fadeUI: 1400, fadeClock: 2200, hold: 24000 };
  let saverTimers = [];
  let svLast = null;

  function svPlace() {
    const box = $('svBox');
    let x, y, tries = 0;
    do {
      x = svLast ? 30 + Math.random() * 40 : 50;     // prima data: la mijloc
      y = svLast ? 32 + Math.random() * 36 : 50;
      tries++;
    } while (svLast && tries < 8 && Math.hypot(x - svLast.x, y - svLast.y) < 18);
    svLast = { x, y };
    box.style.left = x + '%';
    box.style.top = y + '%';
  }

  function svCycle() {
    if (state.overlay !== 'saver') return;
    const T = SAVER_T(), box = $('svBox');
    box.classList.remove('show');
    svPlace();
    void box.offsetWidth;                 // porneste invizibil, fara salt
    box.style.transitionDuration = T.fadeClock + 'ms';
    box.classList.add('show');
    saverTimers.push(setTimeout(() => {
      box.classList.remove('show');       // fade out
      saverTimers.push(setTimeout(svCycle, T.fadeClock + 500));
    }, T.hold));
  }

  function showSaver() {
    if (IS_OVERLAY) return;
    if (state.menu) { state.menu = null; renderMenu(); }
    const upd = () => { const c = clockTexts(); $('svClock').textContent = c.time; $('svDate').textContent = c.date; };
    upd();
    saverTimer = setInterval(upd, 10000);
    svLast = null;
    state.overlay = 'saver';
    document.body.style.setProperty('--ui-fade', SAVER_T().fadeUI + 'ms');
    document.body.classList.add('saver-on');
    saverEl.hidden = false;
    saverTimers.push(setTimeout(svCycle, 600));   // ceasul apare dupa ce interfata s-a stins pe jumatate
  }

  function dismissOverlay() {
    if (!state.overlay) return;
    if (state.overlay === 'splash') {
      // bun venit se stinge lin, iar interfata reapare (body.saver-on se scoate mai jos)
      clearInterval(splashTimer); splashTimer = null;
      splashEl.classList.remove('show');
      setTimeout(() => { if (state.overlay !== 'splash') splashEl.hidden = true; }, animMs(700) + 80);
    } else splashEl.hidden = true;
    saverEl.hidden = true;
    document.body.classList.remove('saver-on');
    saverTimers.forEach(clearTimeout); saverTimers = [];
    $('svBox').classList.remove('show');
    if (saverTimer) { clearInterval(saverTimer); saverTimer = null; }
    state.overlay = null;
    // butonul de controler care a trezit ecranul nu face si altceva, pana e eliberat
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    state.padLock = Array.prototype.some.call(pads, g => g && g.connected &&
      (Array.prototype.some.call(g.buttons, x => x && x.pressed) || (g.axes || []).some(a => Math.abs(a) > 0.6)));
    lastActive = performance.now();
    beep('ok');
  }

  function noteActivity() { lastActive = performance.now(); }

  setInterval(() => {
    const secs = state.settings.saverSecs === undefined ? 300 : state.settings.saverSecs;
    if (!secs || IS_OVERLAY || state.overlay || state.wizard || state.viewer || state.prompt) return;
    if (performance.now() - lastActive >= secs * 1000) showSaver();
  }, 1000);

  // ---------- debug ----------

  const perf = { frames: 0, t0: 0, last: 0, worst: 0, fps: 0, worstShown: 0, minFps: null, sum: 0, samples: 0 };
  const fpsEl = $('fps');
  const dbgEl = $('dbg');
  const dlog = (source, message) => { try { api.debugLog(source, String(message)).catch(() => {}); } catch (e) { /* nu e grav */ } };

  window.addEventListener('error', e => dlog('interfata', (e.message || 'eroare') + ' @' + String(e.filename || '').split('/').pop() + ':' + (e.lineno || 0)));
  window.addEventListener('unhandledrejection', e => dlog('interfata', 'Promisiune respinsa: ' + (e.reason && e.reason.message || e.reason)));

  function perfTick(now) {
    if (!perf.t0) { perf.t0 = now; perf.last = now; return; }
    const dt = now - perf.last;
    perf.last = now;
    if (dt < 1000 && dt > perf.worst) perf.worst = dt;
    perf.frames++;
    if (now - perf.t0 >= 1000) {
      perf.fps = Math.round(perf.frames * 1000 / (now - perf.t0));
      perf.worstShown = Math.round(perf.worst);
      if (!document.hidden) {
        perf.sum += perf.fps; perf.samples++;
        perf.minFps = perf.minFps === null ? perf.fps : Math.min(perf.minFps, perf.fps);
      }
      perf.frames = 0; perf.worst = 0; perf.t0 = now;
      if (state.settings.fps) {
        fpsEl.hidden = false;
        fpsEl.textContent = perf.fps + ' FPS · cadru max ' + perf.worstShown + ' ms';
      } else fpsEl.hidden = true;
    }
  }

  async function toggleDebug() {
    const next = !state.settings.debug;
    if (!(await api.setSetting('debug', next))) { toast('Nu am putut schimba setarea.'); return; }
    state.settings.debug = next;
    refreshCurrent();
    toast(next ? 'Debug activat. Opțiunile apar sub el.' : 'Debug dezactivat.');
  }

  async function toggleFps() {
    const next = !state.settings.fps;
    if (!(await api.setSetting('fps', next))) { toast('Nu am putut schimba setarea.'); return; }
    state.settings.fps = next;
    if (!next) fpsEl.hidden = true;
    refreshCurrent();
  }

  function padList() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const out = [];
    for (let i = 0; i < pads.length; i++) {
      const g = pads[i];
      if (g && g.connected) out.push({ index: g.index, id: g.id, mapping: g.mapping, buttons: g.buttons.length, axes: g.axes.length });
    }
    return out;
  }

  async function collectInfo() {
    let info = {};
    try { info = (await api.debugInfo()) || {}; } catch (e) { info = {}; }
    if (!info.settings) info.settings = state.settings;
    info.perf = {
      fps_acum: perf.fps, fps_minim: perf.minFps, fps_mediu: perf.samples ? Math.round(perf.sum / perf.samples) : null,
      cadru_maxim_ms: perf.worstShown, rezolutie: window.innerWidth + 'x' + window.innerHeight + ' @' + window.devicePixelRatio + 'x',
      valuri: state.settings.waves === false ? 'oprite' : (document.body.classList.contains('eco') ? 'pornite (eco)' : 'pornite'),
      mod_eco: document.body.classList.contains('eco'), baterie: batt.level === null ? '-' : Math.round(batt.level * 100) + '%' + (batt.charging ? ' (se incarca)' : '')
    };
    info.pads = padList();
    const kinds = {}, cats = {};
    state.library.items.forEach(i => { kinds[i.kind] = (kinds[i.kind] || 0) + 1; cats[i.cat] = (cats[i.cat] || 0) + 1; });
    info.library = {
      elemente: state.library.items.length, ascunse: state.library.hiddenCount,
      dupa_tip: Object.keys(kinds).map(k => k + '=' + kinds[k]).join(', '),
      dupa_categorie: Object.keys(cats).map(k => k + '=' + cats[k]).join(', ')
    };
    return info;
  }

  async function saveReport() {
    toast('Se face raportul…', true);
    const r = await api.debugSave(await collectInfo());
    if (r && r.ok) toast('Raport salvat: ' + String(r.file).split(/[\\/]/).pop());
    else toast('Nu am putut salva raportul' + (r && r.error ? ': ' + r.error : '.'));
  }


  async function openDbg(kind) {
    const titles = { input: 'Test de intrare', info: 'Informații sistem', log: 'Jurnal de erori' };
    state.dbg = { kind, holdBack: 0, lastKey: '' };
    $('dbgTitle').textContent = G(titles[kind]);
    const body = $('dbgBody');
    body.scrollTop = 0;
    dbgEl.hidden = false;
    if (kind === 'input') {
      $('dbgKeys').textContent = G('Apasă orice buton sau tastă. Ieși ținând ○ apăsat 1 secundă sau cu Esc.');
      body.innerHTML = '<div id="dbgPadId"></div><div class="dbgPads"></div><div id="dbgAxes"></div><div id="dbgKey"></div>';
      const grid = body.querySelector('.dbgPads');
      PadKind.padNames(state.padKind).forEach((n, i) => { const d = document.createElement('div'); d.className = 'dbgBtn'; d.innerHTML = '<b>' + n + '</b>buton ' + i; grid.appendChild(d); });
      inputTestDraw();
    } else {
      $('dbgKeys').textContent = G('↑ ↓ derulare · ○ Închide');
      body.textContent = 'Se încarcă…';
      const info = await collectInfo();
      if (!state.dbg || state.dbg.kind !== kind) return;
      if (kind === 'info') body.textContent = await api.debugReport(info);
      else {
        const log = info.log || [];
        body.textContent = log.length
          ? log.slice().reverse().map(e => new Date(e.t).toLocaleTimeString('ro-RO') + ' [' + e.source + '] ' + e.message).join('\n\n')
          : 'Nicio eroare înregistrată. Dacă ceva nu merge, va apărea aici.';
      }
    }
  }

  function closeDbg() {
    state.dbg = null;
    dbgEl.hidden = true;
    beep('back');
  }

  function dbgAct(a) {
    const body = $('dbgBody');
    if (a === 'back') closeDbg();
    else if (a === 'up') body.scrollTop -= 80;
    else if (a === 'down') body.scrollTop += 80;
    else if (a === 'pgup') body.scrollTop -= 400;
    else if (a === 'pgdn') body.scrollTop += 400;
  }

  function inputTestDraw() {
    const pads = padList();
    const p = pads.length ? navigator.getGamepads()[pads[0].index] : null;
    $('dbgPadId').textContent = p ? 'Controler: ' + p.id + ' · mapare: ' + (p.mapping || 'necunoscută') : 'Niciun controler detectat. Apasă un buton de pe controler ca să fie văzut.';
    const cells = dbgEl.querySelectorAll('.dbgBtn');
    cells.forEach((c, i) => c.classList.toggle('on', !!(p && p.buttons[i] && p.buttons[i].pressed)));
    const ax = $('dbgAxes');
    const n = p ? p.axes.length : 0;
    if (ax.childElementCount !== n) {
      ax.innerHTML = '';
      for (let i = 0; i < n; i++) { const r = document.createElement('div'); r.className = 'dbgAx'; r.innerHTML = '<span>axa ' + i + '</span><i><u></u></i><span></span>'; ax.appendChild(r); }
    }
    for (let i = 0; i < n; i++) {
      const r = ax.children[i];
      const v = p.axes[i];
      r.querySelector('u').style.left = 'calc(' + Math.round((v + 1) * 50) + '% - 2px)';
      r.lastChild.textContent = v.toFixed(2);
    }
    $('dbgKey').textContent = 'Ultima tastă: ' + (state.dbg.lastKey || '-');
    return p;
  }

  function inputTestPoll(now) {
    const p = inputTestDraw();
    const hold = !!(p && p.buttons[1] && p.buttons[1].pressed);
    if (hold) { if (!state.dbg.holdBack) state.dbg.holdBack = now; else if (now - state.dbg.holdBack > 1000) { closeDbg(); state.padLock = true; } }
    else state.dbg.holdBack = 0;
  }

  // ---------- introducere text ----------

  const promptEl = document.getElementById('prompt');
  const pInput = document.getElementById('pInput');
  let promptDone = null;

  // Tastatura de pe ecran: se foloseste cu controlerul (tastatura fizica merge in continuare).
  const kbEl = document.getElementById('pKb');
  const K = (k, t, w) => ({ k, t, w: w || 1 });
  const chars = str => str.split('').map(c => K('char', c));
  const KB_LAYOUTS = {
    abc: [
      chars('1234567890'),
      chars('qwertyuiop'),
      chars('asdfghjkl').concat([K('back', '⌫', 1.5)]),
      [K('shift', '⇧', 1.5)].concat(chars('zxcvbnm.-')),
      [K('sym', '?123', 1.6)].concat(chars('ăâîșț'), [K('space', 'Spațiu', 3.4), K('left', '←'), K('right', '→'), K('ok', 'OK', 1.6)])
    ],
    sym: [
      chars('1234567890'),
      chars('!@#$%^&*()'),
      chars('-_=+[]{};:').concat([K('back', '⌫', 1.5)]),
      chars('\'",.?/\\|~`'),
      [K('sym', 'ABC', 1.6)].concat(chars('<>'), [K('space', 'Spațiu', 4.2), K('left', '←'), K('right', '→'), K('ok', 'OK', 1.6)])
    ]
  };
  const kb = { layout: 'abc', shift: 0, r: 1, c: 0, rows: [], secret: false };

  function kbRender() {
    const lay = KB_LAYOUTS[kb.layout].map(r => r.filter(k => !(state.lang === 'en' && k.k === 'char' && 'ăâîșț'.includes(k.t))));
    if (kb.secret) lay[lay.length - 1].splice(lay[lay.length - 1].length - 1, 0, K('eye', pInput.type === 'password' ? 'Arată' : 'Ascunde', 1.6));
    kbEl.innerHTML = '';
    kb.rows = lay.map((row, ri) => {
      const rd = document.createElement('div');
      rd.className = 'kbRow';
      const els = row.map((key, ci) => {
        const d = document.createElement('div');
        d.className = 'kbKey' + (key.k !== 'char' ? ' fn' : '') + (key.k === 'shift' && kb.shift ? ' on' : '') + (key.k === 'shift' && kb.shift === 2 ? ' lock' : '');
        d.style.flexGrow = String(key.w);
        d.textContent = key.k === 'char' ? (kb.shift ? key.t.toLocaleUpperCase('ro-RO') : key.t) : G(key.t);
        d._key = key;
        d.addEventListener('mousedown', e => { e.preventDefault(); kb.r = ri; kb.c = ci; kbMark(); kbPress(); });
        rd.appendChild(d);
        return d;
      });
      kbEl.appendChild(rd);
      return els;
    });
    kb.r = clamp(kb.r, 0, kb.rows.length - 1);
    kb.c = clamp(kb.c, 0, kb.rows[kb.r].length - 1);
    kbMark();
  }

  function kbMark() {
    kb.rows.forEach((row, ri) => row.forEach((d, ci) => d.classList.toggle('sel', ri === kb.r && ci === kb.c)));
  }

  function kbMove(dr, dc) {
    if (dc) kb.c = clamp(kb.c + dc, 0, kb.rows[kb.r].length - 1);
    if (dr) {
      const nr = clamp(kb.r + dr, 0, kb.rows.length - 1);
      if (nr !== kb.r) {
        // in randul nou alegem tasta cea mai apropiata pe orizontala
        const cur = kb.rows[kb.r][kb.c].getBoundingClientRect();
        const cx = cur.left + cur.width / 2;
        let best = 0, bd = Infinity;
        kb.rows[nr].forEach((d, i) => { const b = d.getBoundingClientRect(); const dd = Math.abs(b.left + b.width / 2 - cx); if (dd < bd) { bd = dd; best = i; } });
        kb.r = nr; kb.c = best;
      }
    }
    kbMark();
    beep('move');
  }

  function kbInsert(txt) {
    const max = Number(pInput.maxLength) > 0 ? Number(pInput.maxLength) : 200;
    const a = pInput.selectionStart === null ? pInput.value.length : pInput.selectionStart;
    const b = pInput.selectionEnd === null ? a : pInput.selectionEnd;
    if (pInput.value.length - (b - a) + txt.length > max) { beep('back'); return; }
    pInput.setRangeText(txt, a, b, 'end');
    pInput.dispatchEvent(new Event('input'));
  }

  function kbBackspace() {
    const a = pInput.selectionStart, b = pInput.selectionEnd;
    if (a === null) return;
    if (a !== b) pInput.setRangeText('', a, b, 'end');
    else if (a > 0) pInput.setRangeText('', a - 1, a, 'end');
    pInput.dispatchEvent(new Event('input'));
  }

  function kbCaret(d) {
    const p = clamp((pInput.selectionStart || 0) + d, 0, pInput.value.length);
    pInput.setSelectionRange(p, p);
  }

  function kbPress() {
    const key = kb.rows[kb.r][kb.c]._key;
    document.getElementById('pErr').textContent = '';
    switch (key.k) {
      case 'char':
        kbInsert(kb.shift ? key.t.toLocaleUpperCase('ro-RO') : key.t);
        if (kb.shift === 1) { kb.shift = 0; kbRender(); }
        break;
      case 'back': kbBackspace(); break;
      case 'space': kbInsert(' '); break;
      case 'left': kbCaret(-1); break;
      case 'right': kbCaret(1); break;
      case 'shift': kb.shift = (kb.shift + 1) % 3; kbRender(); break;
      case 'sym': kb.layout = kb.layout === 'abc' ? 'sym' : 'abc'; kb.shift = 0; kbRender(); break;
      case 'eye': pInput.type = pInput.type === 'password' ? 'text' : 'password'; kbRender(); break;
      case 'ok': submitPrompt(); return;
    }
    beep('ok');
  }

  function promptAct(a) {
    switch (a) {
      case 'back': if (promptDone) promptDone(null); break;
      case 'up': kbMove(-1, 0); break;
      case 'down': kbMove(1, 0); break;
      case 'left': kbMove(0, -1); break;
      case 'right': kbMove(0, 1); break;
      case 'ok': kbPress(); break;
      case 'alt': kbBackspace(); beep('back'); break;
      case 'options': kbInsert(' '); break;
      case 'pgup': kbCaret(-1); break;
      case 'pgdn': kbCaret(1); break;
      case 'start': submitPrompt(); break;
    }
  }

  // opts: { secret: parola (ascunsa, fara trim), max: lungime maxima }
  function askText(title, text, initial, validate, opts) {
    opts = opts || {};
    return new Promise(resolve => {
      document.getElementById('pTitle').textContent = G(title);
      document.getElementById('pText').textContent = G(text);
      document.getElementById('pErr').textContent = '';
      pInput.type = opts.secret ? 'password' : 'text';
      pInput.maxLength = opts.max || 200;
      pInput.value = initial || '';
      kb.layout = 'abc'; kb.shift = 0; kb.r = 1; kb.c = 0; kb.secret = !!opts.secret;
      promptEl.hidden = false;
      state.prompt = true;
      kbRender();
      pInput.focus();
      pInput.select();
      promptDone = v => {
        promptEl.hidden = true;
        state.prompt = false;
        promptDone = null;
        pInput.blur();
        pInput.type = 'text';
        resolve(v);
      };
      promptEl._validate = validate;
      promptEl._secret = !!opts.secret;
    });
  }

  function submitPrompt() {
    const v = promptEl._secret ? pInput.value : pInput.value.trim();
    const err = promptEl._validate ? promptEl._validate(v) : '';
    if (err) { document.getElementById('pErr').textContent = G(err); beep('back'); return; }
    beep('ok');
    if (promptDone) promptDone(v);
  }

  pInput.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (promptDone) promptDone(null); }
    else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); submitPrompt(); }
    else e.stopPropagation();
  });
  // tasta Esc/Enter cand campul nu are focus (de exemplu dupa un click pe fundal)
  promptEl.addEventListener('mousedown', e => { if (e.target === promptEl || e.target.id === 'pCard') { e.preventDefault(); pInput.focus(); } });

  // ---------- cautare ----------

  const fold = str => String(str).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const catLabel = id => G((CAT_DEFS.find(c => c.id === id) || {}).label || id);

  function searchLibrary(q) {
    const f = fold(q).trim();
    if (!f) return [];
    return state.library.items
      .filter(i => fold(i.name).includes(f))
      .sort((a, b) => {
        const as = fold(a.name).startsWith(f) ? 0 : 1, bs = fold(b.name).startsWith(f) ? 0 : 1;
        return as - bs || a.name.localeCompare(b.name, 'ro');
      });
  }

  function goToItem(it) {
    rebuild(it.cat, it.id);
    saveLast();
    toast('Găsit: ' + it.name + ' (' + catLabel(it.cat) + '). Apasă ✕ ca să-l pornești.');
  }

  async function openSearch() {
    const q = await askText('Căutare', 'Scrie o parte din numele jocului sau programului. Nu contează diacriticele sau literele mari.', '', null, { max: 60 });
    if (!q) return;
    const res = searchLibrary(q);
    if (!res.length) { toast('Nu am găsit nimic pentru „' + q + '”.'); return; }
    if (res.length === 1) { goToItem(res[0]); return; }
    const MAX = 12;
    const list = res.slice(0, MAX).map(it => ({ label: it.name + '  ·  ' + catLabel(it.cat), run: () => goToItem(it) }));
    openMenu('Rezultate pentru „' + q + '”' + (res.length > MAX ? ' (primele ' + MAX + ' din ' + res.length + ')' : ''), list);
  }

  function steamReady() {
    return !!(state.settings.steamKeySet && state.settings.steamId);
  }

  async function toggleSteam() {
    if (!state.settings.steamEnabled) {
      openMenu('Funcție experimentală', [
        { label: 'Anulează', run: () => {} },
        { label: 'Am înțeles riscul, activează', run: () => setSteamEnabled(true) }
      ], 0, {
        text: 'Cheia API Steam e ca o parolă: cine o găsește poate face cereri către Steam în numele contului tău, iar tu poți pierde date sau poți fi abuzat. ' +
          'Nu o da nimănui și nu o posta nicăieri. Dacă o pierzi, o ștergi și faci alta pe steamcommunity.com/dev/apikey. ' +
          (state.demo ? '' : state.linux ? 'Pe acest PC cheia se păstrează criptat, în portofelul de parole al sistemului (dacă există).' : 'Pe acest PC cheia se păstrează criptat, legată de contul tău de Windows.')
      });
      return;
    }
    setSteamEnabled(false);
  }

  async function setSteamEnabled(next) {
    const ok = await api.setSetting('steamEnabled', next);
    if (!ok) { toast('Nu am putut schimba setarea.'); return; }
    state.settings.steamEnabled = next;
    refreshCurrent();
    toast(next ? 'Integrarea Steam e activată. Adaugă cheia API și ID-ul.' : 'Integrarea Steam a fost oprită.');
  }

  async function editSteamKey() {
    const v = await askText('Cheie API Steam',
      'Cheia are 32 de caractere (cifre și litere a–f). O obții gratuit de pe steamcommunity.com/dev/apikey. Lasă gol și apasă Enter ca să o ștergi.',
      '',
      t => /^([0-9a-fA-F]{32})?$/.test(t) ? '' : 'Cheia trebuie să aibă exact 32 de caractere (0-9, a-f).');
    if (v === null) return;
    if (await api.setSetting('steamApiKey', v)) { state.settings.steamKeySet = !!v; state.settings.steamKeyHint = v.slice(-4); state.settings.steamKeyEncrypted = !!v && !state.demo; toast(v ? 'Cheia a fost salvată.' : 'Cheia a fost ștearsă.'); }
    refreshCurrent();
  }

  async function editSteamId() {
    const v = await askText('ID Steam (SteamID64)',
      'Numărul din 17 cifre al contului tău (începe de obicei cu 7656119…). Îl găsești pe steamid.io, lipind adresa profilului tău. Lasă gol și apasă Enter ca să îl ștergi.',
      state.settings.steamId,
      t => /^(\d{17})?$/.test(t) ? '' : 'ID-ul trebuie să aibă exact 17 cifre.');
    if (v === null) return;
    if (await api.setSetting('steamId', v)) { state.settings.steamId = v; toast(v ? 'ID-ul a fost salvat.' : 'ID-ul a fost șters.'); }
    refreshCurrent();
  }

  async function rescan() {
    toast('Se caută programe…', true);
    state.media = {};
    setLibrary(await api.rescan());
    toast('Gata. ' + state.library.items.length + ' elemente.');
  }

  async function unhideAll() {
    if (!state.library.hiddenCount) { toast('Nu e nimic ascuns.'); return; }
    setLibrary(await api.unhideAll());
    toast('Elementele ascunse au fost readuse.');
  }

  function runItem() {
    const it = state.items[state.ii];
    if (it && it.run) it.run();
  }

  // ---------- meniu de optiuni ----------

  function fmtDate(ms) {
    try { return new Date(ms).toLocaleString(I18n.locale(state.lang), { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return ''; }
  }

  // Panou cu informatii despre element (tip, locatie, ultima pornire, ore Steam).
  function showDetails(it) {
    const lines = ['Tip: ' + (KIND_LABEL[it.kind] || it.kind), 'Categorie: ' + catLabel(it.cat)];
    if (it.target) lines.push('Fișier: ' + it.target);
    if (it.appid) lines.push('Steam: ' + it.appid);
    if (it.minutes !== undefined) lines.push('Timp jucat: ' + playtimeText(it.minutes));
    lines.push(it.last ? 'Ultima pornire din launcher: ' + fmtDate(it.last) : 'Nu a fost pornit din launcher.');
    if (it.cover) lines.push('Are copertă personalizată.');
    openMenu(it.name, [{ label: 'Închide', run: () => {} }], 0, { text: lines.join('\n') });
  }

  async function chooseCover(it) {
    const r = await api.setCover(it.id);
    if (!r) return;
    if (!r.ok) { toast(r.error || 'Nu am putut seta coperta.'); return; }
    setLibrary(r.library);
    toast('Coperta a fost schimbată.');
  }

  // Foldere proprii pentru Poze / Muzică / Video.
  const MEDIA_NAMES = { photos: 'Poze', music: 'Muzică', videos: 'Video' };
  function openMediaDirs() {
    const rows = MEDIA_KINDS.map(k => {
      const m = state.media[k];
      const custom = (state.settings.mediaDirs || {})[k];
      return { label: MEDIA_NAMES[k] + ': ' + (custom || (state.linux ? 'folderul standard' : 'folderul din Windows')), run: () => mediaDirMenu(k) };
    });
    openMenu('Foldere media', rows, 0, { text: 'Alege de unde ia launcherul pozele, muzica și filmele.' });
  }

  function mediaDirMenu(kind) {
    const custom = (state.settings.mediaDirs || {})[kind];
    const list = [{ label: 'Alege alt folder…', run: async () => {
      const r = await api.pickMediaDir(kind);
      if (!r || !r.ok) return;
      state.settings.mediaDirs = Object.assign({}, state.settings.mediaDirs, { [kind]: r.dir });
      delete state.media[kind];
      toast(MEDIA_NAMES[kind] + ': ' + r.dir);
    } }];
    if (custom) list.push({ label: state.linux ? 'Folderul standard' : 'Folderul din Windows', run: async () => {
      await api.resetMediaDir(kind);
      const d = Object.assign({}, state.settings.mediaDirs); delete d[kind]; state.settings.mediaDirs = d;
      delete state.media[kind];
      toast(MEDIA_NAMES[kind] + (state.linux ? ': folderul standard.' : ': folderul din Windows.'));
    } });
    openMenu(MEDIA_NAMES[kind], list, 0, { text: custom || (state.linux ? 'Folderul standard al sistemului (Imagini, Muzică, Video).' : 'Folderul standard din Windows.') });
  }

  function openOptions() {
    const item = state.items[state.ii];
    if (item && item.media) {
      if (item.media.kind === 'music') openMusicMenu(item.media.i);
      else openMenu(item.name, [{ label: 'Deschide', run: item.run }]);
      return;
    }
    if (!item || !item.lib) return;
    const it = item.lib;
    const list = [
      { label: 'Pornește', run: () => launch(it) },
      { label: 'Ascunde din listă', run: async () => { setLibrary(await api.hideItem(it.id)); toast('Ascuns. Îl poți readuce din Setări.'); } }
    ];
    CAT_DEFS.filter(c => LIB_CATS.includes(c.id) && c.id !== it.cat).forEach(c => {
      list.push({ label: 'Mută în ' + G(c.label), run: async () => { setLibrary(await api.moveItem(it.id, c.id)); toast('Mutat în ' + G(c.label) + '.'); } });
    });
    list.push({ label: 'Detalii', run: () => showDetails(it) });
    list.push({ label: it.cover ? 'Schimbă coperta…' : 'Alege o copertă…', run: () => chooseCover(it) });
    if (it.cover) list.push({ label: 'Șterge coperta', run: async () => { setLibrary(await api.clearCover(it.id)); toast('Coperta a fost ștearsă.'); } });
    if (it.kind === 'manual') {
      list.push({ label: 'Elimină din launcher', run: async () => { setLibrary(await api.removeManual(it.id)); toast('Eliminat din launcher.'); } });
    }
    openMenu(it.name, list);
  }

  function openMenu(title, list, idx, extra) {
    state.menu = Object.assign({ title, list, idx: idx || 0 }, extra);
    renderMenu();
    beep('ok');
  }

  function renderMenu() {
    const m = state.menu;
    const box = $('options');
    if (!m) {
      box.hidden = true; renderQTabs();
      // in panoul de peste joc: cand nu mai e niciun meniu deschis, il inchidem
      if (IS_OVERLAY) setTimeout(() => { if (state.ovShown && !state.menu && !state.prompt) { state.ovShown = false; api.overlayClose(); } }, 200);
      return;
    }
    renderQTabs();
    $('optTitle').textContent = m.raw ? m.title : G(m.title);
    const ot = $('optText');
    ot.hidden = !m.text;
    ot.textContent = m.rawText ? (m.text || '') : G(m.text || '');
    const ul = $('optList');
    ul.innerHTML = '';
    m.list.forEach((o, i) => {
      const li = document.createElement('li');
      li.textContent = o.raw ? o.label : G(o.label);
      if (o.color && /^#[0-9a-f]{6}$/i.test(o.color)) {
        const sw = document.createElement('i');
        sw.className = 'sw';
        sw.style.background = o.color;
        li.insertBefore(sw, li.firstChild);
      }
      if (i === m.idx) li.className = 'sel';
      li.dataset.i = String(i);
      ul.appendChild(li);
    });
    box.hidden = false;
    const selLi = ul.querySelector('li.sel');
    if (selLi && selLi.scrollIntoView) selLi.scrollIntoView({ block: 'nearest' });
  }

  function menuAct(a) {
    const m = state.menu;
    if (a === 'up') { m.idx = clamp(m.idx - 1, 0, m.list.length - 1); beep('move'); renderMenu(); }
    else if (a === 'down') { m.idx = clamp(m.idx + 1, 0, m.list.length - 1); beep('move'); renderMenu(); }
    else if (a === 'ok') {
      const o = m.list[m.idx];
      if (o.keep) { o.run(); beep('ok'); return; }
      state.menu = null; renderMenu(); o.run();
    }
    else if (m.tab && (a === 'pgup' || a === 'pgdn' || ((a === 'left' || a === 'right') && !(m.list[m.idx] && m.list[m.idx].adjust)))) {
      openQuickTab(QTABS[(QTABS.indexOf(m.tab) + (a === 'pgup' || a === 'left' ? -1 : 1) + QTABS.length) % QTABS.length]);
    }
    else if ((a === 'left' || a === 'right') && m.list[m.idx].adjust) { m.list[m.idx].adjust(a === 'left' ? -1 : 1); beep('move'); renderMenu(); }
    else if (a === 'back' || a === 'options') { state.menu = null; renderMenu(); beep('back'); if (m.onCancel) m.onCancel(); }
  }

  // ---------- poze, muzica, video (se deschid direct in launcher) ----------

  const MEDIA_KINDS = ['photos', 'music', 'videos'];
  const LIB_CATS = ['apps', 'media', 'web', 'games', 'launchers'];
  const ALWAYS_CATS = ['settings', 'photos', 'music', 'videos'];
  const mediaLoading = {};
  const player = new Audio();
  player.preload = 'auto';
  let resumeAfterVideo = false;
  const vImg = $('vImg'), vVid = $('vVid');

  async function loadMedia(kind) {
    if (mediaLoading[kind]) return;
    mediaLoading[kind] = true;
    let r;
    try { r = await api.listMedia(kind); } catch (e) { r = null; }
    mediaLoading[kind] = false;
    state.media[kind] = r || { dir: '', items: [] };
    if (curCatId() === kind) refreshCurrent();
  }

  // Android: cere acces la poze, muzica si video (o singura data; daca a fost refuzat, se deschid setarile aplicatiei).
  async function askMedia() {
    let ok = false;
    try { ok = !!(await api.requestMedia()); } catch (e) { ok = false; }
    state.mediaPerm = ok;
    state.media = {};
    refreshCurrent();
    toast(ok ? 'Acces permis.' : 'Accesul nu a fost permis. Îl poți activa din setările aplicației.');
    return ok;
  }
  async function refreshMediaAccess() {
    if (!state.android) return;
    let ok = false;
    try { ok = !!(await api.mediaAccess()); } catch (e) { ok = false; }
    if (ok !== state.mediaPerm) { state.mediaPerm = ok; state.media = {}; if (MEDIA_KINDS.includes(curCatId())) refreshCurrent(); }
  }
  window.addEventListener('focus', refreshMediaAccess);

  function mediaItems(kind) {
    const m = state.media[kind];
    const glyph = kind;
    if (!m) {
      loadMedia(kind);
      return [{ key: 'loading', name: 'Se încarcă…', sub: '', glyph, run: null }];
    }
    if (m.noPerm) {
      return [{ key: 'noperm', name: 'Permite accesul la fișiere', sub: 'Apasă ✕ ca să apară pozele, muzica și filmele', glyph, run: askMedia }];
    }
    if (!m.items.length) {
      return [{ key: 'empty', name: 'Nu am găsit fișiere', sub: m.dir ? 'Folder: ' + m.dir : (state.android ? '' : 'Folderul nu există'), glyph, run: null }];
    }
    return m.items.map((f, i) => {
      let sub = f.sub;
      if (kind === 'music' && f.url === state.player.url) sub = player.paused ? 'În pauză' : 'Se redă acum';
      return {
        key: kind + ':' + f.url, name: f.name, sub,
        icon: kind === 'photos' ? (f.thumb || f.url) : null, lazy: kind === 'photos',
        glyph: kind === 'photos' ? null : glyph,
        media: { kind, i }, run: () => openMedia(kind, i)
      };
    });
  }

  function openMedia(kind, i) {
    const list = state.media[kind].items;
    if (kind === 'music') {
      if (state.player.url === list[i].url) togglePlay(); else playTrack(list, i);
      return;
    }
    beep('ok');
    state.viewer = { kind, list, i };
    resumeAfterVideo = kind === 'videos' && state.player.url && !player.paused;
    if (resumeAfterVideo) player.pause();
    showViewer();
  }

  // --- muzica: continua sa cante cat timp navighezi prin launcher ---

  function playTrack(list, i) {
    state.player = { list, i, url: list[i].url };
    player.src = list[i].url;
    player.play().catch(() => {});
    updateNow();
  }

  function togglePlay() {
    if (!state.player.url) return;
    if (player.paused) player.play().catch(() => {}); else player.pause();
  }

  function stopMusic() {
    state.player = { list: [], i: -1, url: null };
    player.pause();
    player.removeAttribute('src');
    player.load();
    updateNow();
    if (curCatId() === 'music') refreshCurrent();
  }

  function nextTrack(d) {
    const p = state.player;
    if (!p.list.length) return;
    const i = p.i + d;
    if (i < 0) { player.currentTime = 0; return; }
    if (i >= p.list.length) { stopMusic(); return; }
    playTrack(p.list, i);
  }

  function updateNow() {
    const p = state.player, box = $('nowplaying');
    if (!p.url) { box.hidden = true; return; }
    box.hidden = false;
    box.classList.toggle('paused', player.paused);
    $('npTitle').textContent = G(player.paused ? 'Pauză · ' : 'Se redă · ') + p.list[p.i].name;
    const d = player.duration;
    $('npFill').style.width = (d > 0 ? Math.min(100, player.currentTime / d * 100) : 0) + '%';
  }

  function openMusicMenu(i) {
    const list = state.media.music.items, f = list[i];
    const m = [];
    if (state.player.url === f.url) m.push({ label: player.paused ? 'Reia' : 'Pauză', run: togglePlay });
    else m.push({ label: 'Redă această piesă', run: () => playTrack(list, i) });
    if (state.player.url) {
      m.push({ label: 'Piesa următoare', run: () => nextTrack(1) });
      m.push({ label: 'Piesa anterioară', run: () => nextTrack(-1) });
      m.push({ label: 'Oprește muzica', run: stopMusic });
    }
    openMenu(f.name, m);
  }

  player.addEventListener('timeupdate', updateNow);
  player.addEventListener('play', () => { updateNow(); if (curCatId() === 'music') refreshCurrent(); });
  player.addEventListener('pause', () => { updateNow(); if (curCatId() === 'music') refreshCurrent(); });
  player.addEventListener('ended', () => nextTrack(1));
  player.addEventListener('error', () => { if (state.player.url) toast('Nu pot reda această piesă.'); });

  // --- poze si video pe tot ecranul ---

  const fmtTime = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); };

  // Controalele se vad cand apesi ceva si dispar dupa 3 secunde (raman daca filmul e pe pauza).
  let vIdleTimer = null;
  function bumpViewer() {
    const el = $('viewer');
    el.classList.add('show');
    clearTimeout(vIdleTimer);
    vIdleTimer = setTimeout(() => {
      const v = state.viewer;
      if (v && v.kind === 'videos' && vVid.paused) return;
      el.classList.remove('show');
    }, 3200);
  }

  function keyHint(parent, key, label) {
    const span = document.createElement('span');
    const b = document.createElement('b');
    b.textContent = G(key);
    span.appendChild(b);
    span.appendChild(document.createTextNode(G(label)));
    parent.appendChild(span);
  }

  // Indicator mare in mijloc (play / pauza), apare scurt.
  let bigTimer = null;
  function flashBig(kind) {
    const el = $('vBig');
    el.innerHTML = kind === 'play'
      ? '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>'
      : '<svg viewBox="0 0 24 24"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>';
    el.hidden = false;
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
    clearTimeout(bigTimer);
    bigTimer = setTimeout(() => { el.hidden = true; }, 700);
  }

  function showViewer(quiet) {
    const v = state.viewer, f = v.list[v.i];
    $('viewer').hidden = false;
    if (v.kind === 'photos') {
      vVid.hidden = true;
      vImg.hidden = false;
      vImg.src = f.url;
      const nx = v.list[v.i + 1];
      if (nx) new Image().src = nx.url;
    } else {
      vImg.hidden = true;
      vVid.hidden = false;
      vVid.src = f.url;
      vVid.play().catch(() => {});
    }
    updateViewerInfo();
    if (!quiet) bumpViewer();
  }

  function updateViewerInfo() {
    const v = state.viewer;
    if (!v) return;
    const f = v.list[v.i];
    $('vTitle').textContent = f.name;
    $('vCount').textContent = v.list.length > 1 ? (v.i + 1) + ' / ' + v.list.length : '';
    const keys = $('vKeys');
    keys.innerHTML = '';
    if (v.kind === 'photos') {
      $('vProg').hidden = true;
      keyHint(keys, '◀ ▶', 'Schimbă poza');
      keyHint(keys, '△', v.slide ? 'Oprește slideshow' : 'Slideshow');
      keyHint(keys, '○', 'Închide');
    } else {
      $('vProg').hidden = false;
      $('vCur').textContent = fmtTime(vVid.currentTime);
      $('vDur').textContent = fmtTime(vVid.duration);
      $('vFill').style.width = (vVid.duration > 0 ? vVid.currentTime / vVid.duration * 100 : 0) + '%';
      keyHint(keys, '✕', vVid.paused ? 'Redă' : 'Pauză');
      keyHint(keys, '◀ ▶', 'Derulează 10 s');
      keyHint(keys, '▲ ▼', 'Volum ' + Math.round(vVid.volume * 100) + '%');
      keyHint(keys, '○', 'Închide');
    }
  }

  function toggleSlideshow() {
    const v = state.viewer;
    if (v.slide) {
      clearInterval(v.slide);
      v.slide = null;
      toast('Slideshow oprit.');
    } else {
      v.slide = setInterval(() => { v.i = (v.i + 1) % v.list.length; showViewer(true); }, 4000);
      toast('Slideshow pornit.');
    }
    updateViewerInfo();
    bumpViewer();
  }

  function closeViewer() {
    const v = state.viewer;
    if (v && v.slide) clearInterval(v.slide);
    state.viewer = null;
    clearTimeout(vIdleTimer);
    $('viewer').classList.remove('show');
    vVid.pause();
    vVid.removeAttribute('src');
    vVid.load();
    vImg.removeAttribute('src');
    $('viewer').hidden = true;
    if (resumeAfterVideo) { resumeAfterVideo = false; player.play().catch(() => {}); }
    beep('back');
  }

  function viewerAct(a) {
    const v = state.viewer;
    bumpViewer();
    if (a === 'back') { closeViewer(); return; }
    if (v.kind === 'photos') {
      if (a === 'options') { toggleSlideshow(); return; }
      const d = { left: -1, up: -1, right: 1, down: 1, pgup: -10, pgdn: 10 }[a];
      if (d) {
        const i = clamp(v.i + d, 0, v.list.length - 1);
        if (i !== v.i) { v.i = i; showViewer(); beep('move'); }
      }
      return;
    }
    if (a === 'ok') { if (vVid.paused) vVid.play().catch(() => {}); else vVid.pause(); }
    else if (a === 'left') vVid.currentTime -= 10;
    else if (a === 'right') vVid.currentTime += 10;
    else if (a === 'pgup') vVid.currentTime -= 60;
    else if (a === 'pgdn') vVid.currentTime += 60;
    else if (a === 'up' || a === 'down') {
      vVid.volume = clamp(Math.round((vVid.volume + (a === 'up' ? 0.1 : -0.1)) * 10) / 10, 0, 1);
    }
    updateViewerInfo();
  }

  vVid.addEventListener('timeupdate', updateViewerInfo);
  vVid.addEventListener('play', () => { updateViewerInfo(); if (state.viewer) flashBig('play'); });
  vVid.addEventListener('pause', () => {
    updateViewerInfo();
    if (state.viewer && !vVid.ended) { flashBig('pause'); bumpViewer(); }
  });
  vVid.addEventListener('ended', () => {
    const v = state.viewer;
    if (!v) return;
    if (v.i + 1 < v.list.length) { v.i++; showViewer(); } else closeViewer();
  });
  vVid.addEventListener('error', () => {
    if (!state.viewer) return;
    toast('Acest fișier video nu poate fi redat aici.');
    closeViewer();
  });
  vImg.addEventListener('error', () => { if (state.viewer) toast('Nu pot afișa această imagine.'); });
  $('viewer').addEventListener('click', () => { if (state.viewer) closeViewer(); });

  // ---------- asistent de prima pornire ----------

  let wizScanText = '';
  const wizNext = () => wizGo(state.wizard.step + 1);
  let WIZ = [
    {
      id: 'welcome',
      title: () => 'Bine ai venit la ' + APP_NAME,
      text: () => 'Un launcher pentru jocuri și programe, cu meniu în stil consolă, pe care îl poți controla cu controlerul. Hai să-l pregătim în câțiva pași.',
      rows: () => [{ label: 'Începe', run: wizNext }, { label: 'Limbă / Language: ' + LANG_NAME[state.lang], run: cycleLanguage }]
    },
    {
      id: 'pad',
      title: () => 'Controlerul tău',
      text: () => state.android
        ? (state.padConnected
          ? 'Controler găsit. Încearcă D-pad-ul sau stick-ul, apoi apasă ✕ ca să continui.'
          : 'Nu am găsit niciun controler. Conectează-l din setările Bluetooth ale dispozitivului și apasă orice buton. Poți continua și prin atingere.')
        : (state.padConnected
          ? 'Controler găsit. Încearcă D-pad-ul sau stick-ul, apoi apasă ✕ ca să continui.'
          : state.linux
            ? 'Nu am găsit niciun controler. Conectează-l prin Bluetooth sau USB și apasă orice buton. Poți continua și cu tastatura (Enter).'
            : 'Nu am găsit niciun controler. Pornește DS4Windows, conectează controlerul și apasă orice buton. Poți continua și cu tastatura (Enter).'),
      rows: () => [{ label: 'Continuă', run: wizNext }, { label: 'Simboluri butoane: ' + padStyleLabel(), run: cyclePadStyle }]
    },
    {
      id: 'look',
      title: () => 'Aspect',
      text: () => 'Alege cum arată. Le poți schimba oricând din Setări.',
      rows: () => [
        { label: 'Aspect: ' + (state.settings.mode === 'light' ? 'deschis' : 'închis'), run: async () => { await toggleMode(); renderWizard(); } },
        { label: state.backgroundUrl ? 'Schimbă imaginea de fundal…' : 'Alege o imagine de fundal…', run: async () => { await pickBackground(); renderWizard(); } },
        { label: 'Meniu: ' + THEME_LABEL[curTheme()], run: async () => { await cycleLayoutTheme(); renderWizard(); } },
        { label: 'Continuă', run: wizNext }
      ]
    },
    {
      id: 'scan',
      title: () => state.android ? 'Aplicații și jocuri' : 'Jocuri și programe',
      text: () => wizScanText,
      rows: () => [{ label: 'Continuă', run: wizNext }]
    },
    {
      id: 'autostart',
      title: () => state.linux ? 'Pornire automată' : 'Pornire cu Windows',
      text: () => 'Vrei ca launcherul să se deschidă singur când pornești calculatorul?',
      rows: () => [
        { label: (state.linux ? 'Pornește odată cu calculatorul: ' : 'Pornește odată cu Windows: ') + (state.settings.autostart ? 'da' : 'nu'), run: async () => { await toggleAutostart(); renderWizard(); } },
        { label: 'Continuă', run: wizNext }
      ]
    },
    {
      id: 'files',
      title: () => 'Poze, muzică și video',
      text: () => 'Ca să le poți răsfoi și reda aici, ' + APP_NAME + ' are nevoie de acces la fișierele de pe dispozitiv. ' + (state.mediaPerm ? 'Accesul e permis.' : 'Poți sări peste acest pas și le permiți mai târziu din Setări.'),
      rows: () => [
        { label: state.mediaPerm ? 'Acces permis ✓' : 'Permite accesul la fișiere', run: async () => { if (!state.mediaPerm) { await askMedia(); } renderWizard(); } },
        { label: state.mediaPerm ? 'Continuă' : 'Sari peste', run: wizNext }
      ]
    },
    {
      id: 'home',
      title: () => 'Ecranul principal',
      text: () => APP_NAME + ' se deschide la butonul Home dacă îl alegi ca aplicație pentru ecranul de start. Poți face asta și mai târziu din Setări › Sistem.',
      rows: () => [
        { label: 'Alege ' + APP_NAME + ' ca ecran principal', run: () => api.openSystem('home') },
        { label: 'Continuă', run: wizNext }
      ]
    },
    {
      id: 'done',
      title: () => 'Totul e gata',
      text: () => 'Navighezi cu D-pad sau stick, ✕ selectează, ○ înapoi, △ opțiuni. Asistentul poate fi reluat oricând din Setări.',
      rows: () => [{ label: 'Începe să folosești ' + APP_NAME, run: () => wizFinish() }]
    }
  ];

  function startWizard() {
    state.wizard = { step: 0, row: 0 };
    renderWizard();
  }

  function renderWizard() {
    const W = state.wizard, box = $('welcome');
    if (!W) { box.hidden = true; return; }
    const st = WIZ[W.step], rows = st.rows();
    W.row = clamp(W.row, 0, rows.length - 1);
    $('wTitle').textContent = G(st.title());
    $('wText').textContent = G(st.text());
    const ul = $('wRows');
    ul.innerHTML = '';
    rows.forEach((r, i) => {
      const li = document.createElement('li');
      li.textContent = G(r.label);
      li.dataset.i = String(i);
      if (i === W.row) li.className = 'sel';
      ul.appendChild(li);
    });
    const dots = $('wDots');
    dots.innerHTML = '';
    WIZ.forEach((_, i) => { const d = document.createElement('i'); if (i === W.step) d.className = 'on'; dots.appendChild(d); });
    box.hidden = false;
  }

  function wizGo(step) {
    const W = state.wizard;
    if (!W) return;
    W.step = clamp(step, 0, WIZ.length - 1);
    W.row = 0;
    renderWizard();
    if (WIZ[W.step].id === 'scan') wizScan();
  }

  async function wizScan() {
    wizScanText = 'Caut jocuri și programe… Poate dura câteva secunde.';
    renderWizard();
    try {
      state.media = {};
      setLibrary(await api.rescan());
    } catch (e) { /* continua oricum */ }
    const items = state.library.items;
    const games = items.filter(i => i.cat === 'games').length;
    wizScanText = 'Am găsit ' + games + ' jocuri și ' + (items.length - games) + ' programe. ' +
      (state.android ? 'Ce nu vrei să apară poți ascunde din △.' : state.linux ? 'Pozele, muzica și filmele se iau automat din folderele Imagini, Muzică și Video. Ce lipsește poți adăuga din Setări.' : 'Pozele, muzica și filmele se iau automat din folderele Windows. Ce lipsește poți adăuga din Setări.');
    if (state.wizard) renderWizard();
  }

  function wizFinish() {
    state.wizard = null;
    renderWizard();
    state.settings.firstRunDone = true;
    api.setSetting('firstRunDone', true);
    toast('Gata! Tot ce ai ales se poate schimba din Setări.');
  }

  function wizardAct(a) {
    const W = state.wizard, rows = WIZ[W.step].rows();
    if (a === 'up') W.row = clamp(W.row - 1, 0, rows.length - 1);
    else if (a === 'down') W.row = clamp(W.row + 1, 0, rows.length - 1);
    else if (a === 'ok') { beep('ok'); rows[W.row].run(); return; }
    else if (a === 'back') { if (W.step > 0) { beep('back'); wizGo(W.step - 1); } return; }
    else if (a === 'options') { wizFinish(); return; }
    else return;
    beep('move');
    renderWizard();
  }

  $('wRows').addEventListener('click', e => {
    const li = e.target.closest('li');
    if (!li || !state.wizard) return;
    state.wizard.row = Number(li.dataset.i);
    wizardAct('ok');
  });

  // ---------- intrari (tastatura, mouse, controler) ----------

  function act(a) {
    if (state.prompt) { promptAct(a); return; }
    if (state.dbg) { dbgAct(a); return; }
    if (a === 'quick') {
      if (state.menu && state.menu.quick) { state.menu = null; renderMenu(); beep('back'); }
      else if (!state.menu && !state.wizard && !state.viewer) openQuickMenu();
      return;
    }
    if (state.wizard) { wizardAct(a); return; }
    if (state.viewer && !state.menu) { viewerAct(a); return; }
    if (state.menu) { menuAct(a); return; }
    const v4 = isTwo();
    if (v4 && state.focus === 'bar' && (a === 'ok' || a === 'alt')) { setFocus('content'); beep('move'); return; }
    switch (a) {
      case 'left': if (v4) { if (state.focus === 'bar') selectCat(state.ci - 1); else selectItem(state.ii - 1); } else selectCat(state.ci - 1); break;
      case 'right': if (v4) { if (state.focus === 'bar') selectCat(state.ci + 1); else selectItem(state.ii + 1); } else selectCat(state.ci + 1); break;
      case 'up': if (v4) { if (state.focus !== 'bar') { setFocus('bar'); beep('move'); } } else selectItem(state.ii - 1); break;
      case 'down': if (v4) { if (state.focus === 'bar') { setFocus('content'); beep('move'); } } else selectItem(state.ii + 1); break;
      case 'pgup': if (v4) selectCat(state.ci - 1); else selectItem(state.ii - 5); break;
      case 'pgdn': if (v4) selectCat(state.ci + 1); else selectItem(state.ii + 5); break;
      case 'home': selectItem(0); break;
      case 'end': selectItem(state.items.length - 1); break;
      case 'ok': runItem(); break;
      case 'back':
        if (curCatId() === 'settings' && state.settingsPage) closeSettingsPage();
        else if (v4) { if (state.focus !== 'bar') { setFocus('bar'); beep('back'); } }
        else if (state.ii > 0) { selectItem(0); beep('back'); }
        break;
      case 'options': openOptions(); break;
      case 'start': openSearch(); break;
    }
  }

  function jumpToLetter(ch) {
    const n = state.items.length;
    for (let k = 1; k <= n; k++) {
      const i = (state.ii + k) % n;
      if (state.items[i].name.toLowerCase().startsWith(ch)) { selectItem(i); return; }
    }
  }

  const KEYMAP = {
    ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
    Enter: 'ok', ' ': 'ok', Escape: 'back', Backspace: 'back', ContextMenu: 'options', F2: 'options',
    Tab: 'quick', F1: 'quick', PageUp: 'pgup', PageDown: 'pgdn', Home: 'home', End: 'end'
  };

  document.addEventListener('keydown', e => {
    noteActivity();
    if (state.overlay) {
      e.preventDefault();
      if (state.overlay === 'saver' || e.key === 'Enter' || e.key === ' ') dismissOverlay();
      return;
    }
    if (state.prompt) return;
    if (state.dbg && state.dbg.kind === 'input') {
      e.preventDefault();
      if (e.key === 'Escape') closeDbg(); else state.dbg.lastKey = e.key + (e.code ? ' (' + e.code + ')' : '');
      return;
    }
    if ((e.ctrlKey && e.key.toLowerCase() === 'f') || e.key === '/') { e.preventDefault(); act('start'); return; }
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    document.body.classList.add('hide-cursor');
    const a = KEYMAP[e.key];
    if (a) { e.preventDefault(); act(a); return; }
    if (e.key.length === 1 && /\S/.test(e.key) && !state.menu && !state.viewer && !state.wizard) jumpToLetter(e.key.toLowerCase());
  });

  document.addEventListener('mousemove', () => {
    document.body.classList.remove('hide-cursor');
    noteActivity();
    if (state.overlay === 'saver') dismissOverlay();
  });
  document.addEventListener('mousedown', () => { noteActivity(); if (state.overlay) dismissOverlay(); });

  let wheelAt = 0;
  document.addEventListener('wheel', e => {
    noteActivity();
    if (state.overlay) { dismissOverlay(); return; }
    const now = performance.now();
    if (now - wheelAt < 90) return;
    wheelAt = now;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) act(e.deltaX > 0 ? 'right' : 'left');
    else act(e.deltaY > 0 ? 'down' : 'up');
  }, { passive: true });

  catsEl.addEventListener('click', e => {
    const d = e.target.closest('.cat');
    if (d && !state.menu) { selectCat(Number(d.dataset.i)); if (isTwo()) setFocus('bar'); }
  });

  itemsEl.addEventListener('click', e => {
    const d = e.target.closest('.it');
    if (!d || state.menu) return;
    const i = Number(d.dataset.i);
    if (isTwo() && state.focus === 'bar') setFocus('content');
    if (i === state.ii) runItem(); else selectItem(i);
  });

  $('optList').addEventListener('click', e => {
    const li = e.target.closest('li');
    if (!li || !state.menu) return;
    state.menu.idx = Number(li.dataset.i);
    menuAct('ok');
  });

  // Controler: Gamepad API. DS4Windows face ca DS4/DS3 sa apara ca Xbox 360,
  // cu mapare standard: 0=✕, 1=○, 2=□, 3=△, 4=L1, 5=R1, 12-15=sageti.
  const held = {};
  const heldAt = {};
  const prevBtn = {};

  function pollPad(now) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    // Daca sunt mai multe controlere, il folosim pe cel care primeste intrare chiar acum.
    let p = null, first = null;
    for (let i = 0; i < pads.length; i++) {
      const g = pads[i];
      if (!g || !g.connected) continue;
      if (!first) first = g;
      if (Array.prototype.some.call(g.buttons, x => x && x.pressed) || (g.axes || []).some(a => Math.abs(a) > 0.6)) { p = g; break; }
    }
    if (!p) p = first;
    if (p && p.id !== lastPadId && (Array.prototype.some.call(p.buttons, x => x && x.pressed))) { lastPadId = p.id; applyPadKind(); }
    if (state.dbg && state.dbg.kind === 'input') { inputTestPoll(now); return; }
    if (!p) return;
    const b = i => !!(p.buttons[i] && p.buttons[i].pressed);
    const ax = p.axes || [];
    const anyIn = Array.prototype.some.call(p.buttons, x => x && x.pressed) || ax.some(a => Math.abs(a) > 0.6);
    if (anyIn) noteActivity();
    if (state.padLock) { if (!anyIn) state.padLock = false; return; }
    if (state.overlay) {
      if (state.overlay === 'saver' ? anyIn : (b(16) || b(0) || b(9))) dismissOverlay();
      return;
    }
    const dirs = {
      left: b(14) || ax[0] < -0.55, right: b(15) || ax[0] > 0.55,
      up: b(12) || ax[1] < -0.55, down: b(13) || ax[1] > 0.55,
      pgup: b(4), pgdn: b(5)
    };
    let used = false;
    for (const d of Object.keys(dirs)) {
      if (dirs[d]) {
        used = true;
        if (held[d] === undefined) { held[d] = now + 380; heldAt[d] = now; act(d); }
        else if (now >= held[d]) { held[d] = now + (now - heldAt[d] > 1300 ? 55 : 95); act(d); }
      } else {
        delete held[d]; delete heldAt[d];
      }
    }
    const btns = { ok: b(0), back: b(1), alt: b(2), options: b(3), start: b(9), quick: b(8) || b(16) };
    for (const k of Object.keys(btns)) {
      if (btns[k] && !prevBtn[k]) { used = true; act(k); }
      prevBtn[k] = btns[k];
    }
    if (used) document.body.classList.add('hide-cursor');
  }

  function padChip(connected, id) {
    state.padConnected = connected;
    const chip = $('padchip');
    const label = G(connected ? 'Controler conectat' + (id ? ' · ' + id.replace(/\s*\(.*$/, '') : '') : 'Controler neconectat');
    chip.classList.toggle('off', !connected);
    chip.title = label;
    chip.setAttribute('aria-label', label);
    if (connected) toast('Controler conectat');
    if (state.wizard) renderWizard();
  }
  window.addEventListener('gamepadconnected', e => padChip(true, e.gamepad.id));
  window.addEventListener('gamepaddisconnected', () => {
    const any = Array.prototype.some.call(navigator.getGamepads ? navigator.getGamepads() : [], g => g && g.connected);
    padChip(any);
  });

  // ---------- valuri animate ----------

  const wavesCv = $('waves');
  const wctx = wavesCv.getContext('2d');
  const LAYERS = [
    { y: 0.62, a: 0.035, f: 1.1, s: 0.00012, al: 0.10 },
    { y: 0.70, a: 0.045, f: 0.8, s: -0.00009, al: 0.12 },
    { y: 0.80, a: 0.030, f: 1.6, s: 0.00015, al: 0.15 }
  ];
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastWave = 0;

  function drawWaves(t) {
    const w = wavesCv.width, h = wavesCv.height;
    if (w === 0) return;
    wctx.clearRect(0, 0, w, h);
    for (const L of LAYERS) {
      wctx.beginPath();
      wctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) {
        const y = h * (L.y + L.a * Math.sin((x / w) * Math.PI * 2 * L.f + t * L.s * 6));
        wctx.lineTo(x, y);
      }
      wctx.lineTo(w, h);
      wctx.closePath();
      wctx.fillStyle = 'rgba(' + waveRGB[0] + ',' + waveRGB[1] + ',' + waveRGB[2] + ',' + L.al + ')';
      wctx.fill();
    }
  }

  function sizeCanvas() {
    // valurile sunt line si fara detalii: le desenam la jumatate de rezolutie (de 4 ori mai putine puncte de umplut)
    wavesCv.width = Math.max(1, Math.round(window.innerWidth / 2));
    wavesCv.height = Math.max(1, Math.round(window.innerHeight / 2));
    drawWaves(performance.now());
  }

  function frame(now) {
    perfTick(now);
    pollPad(now);
    // Pe laptop, la baterie, valurile se misca mai rar ca sa consume mai putin.
    const interval = document.body.classList.contains('eco') ? 100 : 33;
    if (!reduceMotion && state.settings.waves !== false && now - lastWave >= interval) { lastWave = now; drawWaves(now); }
    requestAnimationFrame(frame);
  }

  // ---------- ceas si baterie ----------

  function tick() {
    const d = new Date();
    $('clock').textContent =
      d.toLocaleDateString(I18n.locale(state.lang), { weekday: 'short', day: 'numeric', month: 'short' }) + '  ' +
      d.toLocaleTimeString(I18n.locale(state.lang), { hour: '2-digit', minute: '2-digit', hour12: false });
  }

  // Pe Android nu exista Steam, panoul peste joc sau meniul de oprire al PC-ului.
  function adaptAndroid() {
    state.android = true;
    WIZ = WIZ.filter(w => w.id !== 'autostart');
    ['steamlib'].forEach(id => {
      const i = CAT_DEFS.findIndex(c => c.id === id);
      if (i >= 0) CAT_DEFS.splice(i, 1);
    });
  }

  // Pe Linux nu exista (inca) panoul peste joc; restul merge ca pe Windows.
  function adaptLinux() {
    state.linux = true;
  }

  async function initBattery() {
    if (!state.isLaptop || !navigator.getBattery) return;
    try {
      const b = await navigator.getBattery();
      const el = $('battery');
      const upd = () => {
        batt.level = b.level; batt.charging = b.charging;
        const pct = Math.round(b.level * 100);
        $('battPct').textContent = pct + '%';
        $('battFill').setAttribute('width', String(Math.max(1, Math.round(20 * b.level))));
        $('battBolt').toggleAttribute('hidden', !b.charging);
        el.classList.toggle('low', pct <= 20 && !b.charging);
        el.title = 'Baterie ' + pct + '%' + (b.charging ? ' (se încarcă)' : '');
        el.hidden = false;
        document.body.classList.toggle('eco', !b.charging);
      };
      b.addEventListener('levelchange', upd);
      b.addEventListener('chargingchange', upd);
      upd();
    } catch (e) { /* fara indicator de baterie */ }
  }

  // ---------- pornire ----------

  const IS_OVERLAY = /[?&]overlay=1/.test(location.search);
  function safeOn(name, cb) {
    try { const r = api[name](cb); if (r && r.catch) r.catch(() => {}); } catch (e) { /* in teste nu exista */ }
  }
  // Panoul peste joc: se deschide pe "Joc curent" daca ruleaza ceva, altfel pe "Rapid".
  async function openOverlayPanel() {
    state.ovShown = true;
    try { const st = await api.getState(); if (st && st.settings) state.settings = st.settings; } catch (e) { /* ramanem cu ce avem */ }
    if (state.prompt) return;
    state.menu = null; hideToast();
    let g = null;
    try { g = await api.gameCurrent(); } catch (e) { g = null; }
    if (g) openGameTab(); else openQuickMenu();
  }

  async function init() {
    const st = await api.getState();
    state.settings = st.settings;
    // limba: cea aleasa; la prima pornire, dupa limba sistemului (altfel romana, ca pana acum)
    state.lang = st.settings.language || (st.settings.firstRunDone ? 'ro' : (/^ro/i.test(navigator.language || '') ? 'ro' : 'en'));
    if (!st.settings.language && !st.settings.firstRunDone) { st.settings.language = state.lang; api.setSetting('language', state.lang); }
    applyPadKind();
    translateStatic();
    state.isLaptop = st.isLaptop;
    state.demo = st.demo;
    state.version = st.version || '';
    if (st.platform === 'linux') adaptLinux();
    if (st.platform === 'android') { adaptAndroid(); try { state.mediaPerm = !!(await api.mediaAccess()); } catch (e) { state.mediaPerm = false; } }
    state.library = st.library;
    state.backgroundUrl = st.backgroundUrl;

    measure();
    sizeCanvas();
    window.addEventListener('resize', () => {
      measure(); sizeCanvas(); placeCats(); placeItems();
    });

    applyAnim();
    applyLayoutTheme();
    applyWaves();
    await applyTheme();
    applyBackground();
    const last = state.settings.last;
    rebuild(last ? last.cat : 'games', last ? last.key : undefined);
    if (IS_OVERLAY) { document.body.classList.add('overlay'); document.body.classList.add('ready'); }
    else if (!state.settings.firstRunDone) startWizard();
    else if (state.settings.welcomeScreen !== false) showSplash();
    if (!IS_OVERLAY) bootReveal();
    refreshNet();
    tick();
    setInterval(tick, 20000);
    initBattery();

    if (IS_OVERLAY) { safeOn('onOverlayShow', openOverlayPanel); safeOn('onOverlayHidden', () => { state.ovShown = false; state.menu = null; state.prompt = false; $('prompt').hidden = true; renderMenu(); }); }
    if (!IS_OVERLAY) safeOn('onGameEnded', name => { releaseCurtain(); toast(G('S-a închis „') + name + G('”. Bine ai revenit.')); });
    if (IS_OVERLAY) { /* panoul nu primeste mesaje despre joc */ }
    else safeOn('onPanelOpen', () => { if (!state.menu && !state.wizard && !state.viewer && !state.prompt) openGameTab(); });
    api.onLibrary(lib => setLibrary(lib));
    api.onScanState(on => { if (on) toast('Se caută programe…', true); else hideToast(); });
    if (st.scanning) toast('Se caută programe…', true);

    requestAnimationFrame(frame);
  }

  init().catch(e => {
    document.body.textContent = 'Eroare la pornire: ' + (e && e.message ? e.message : e);
  });
})();
