'use strict';
const { app, BrowserWindow, WebContentsView, session, ipcMain, dialog, shell, Menu, nativeImage, safeStorage, net, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { spawn, execFile } = require('child_process');
const crypto = require('crypto');
const { createSettings, SAVER_OPTIONS, publicSettings } = require('./src/lib/settings');
const { applyOverrides, CATS, manualToItems, withRecent } = require('./src/lib/library');
const steamlib = require('./src/lib/steamlib');
const i18n = require('./src/lib/i18n');
const { friendlyLaunchError } = require('./src/lib/errors');
const { createLog, formatReport } = require('./src/lib/debug');
const os = require('os');
const sys = require('./src/lib/system');
const { keyCommand, parseWlan } = sys;
const { scanMedia, KINDS: MEDIA_KINDS } = require('./src/lib/media');
const { buildPalette } = require('./src/lib/palette');
const { dominantSeed } = require('./src/lib/color');
const scanner = require('./src/scanner');
const blib = require('./src/lib/browserlib');
// Linux: implementarile proprii (aplicatii .desktop, nmcli, wpctl, wmctrl, systemctl).
const IS_LINUX = process.platform === 'linux';
const linux = IS_LINUX ? require('./src/linux') : null;
const linuxsys = require('./src/lib/linuxsys');

// --demo: porneste cu date inventate (merge si pe Mac). --laptop: simuleaza un laptop.
const DEMO = process.argv.includes('--demo') || !['win32', 'linux'].includes(process.platform);
const FAKE_LAPTOP = process.argv.includes('--laptop');

// Folderul cu setari ramane cel vechi (xmb-launcher), ca sa nu pierzi nimic la schimbarea numelui.
app.setPath('userData', path.join(app.getPath('appData'), 'xmb-launcher'));

if (!app.requestSingleInstanceLock()) {
  app.quit();
}

const debugLog = createLog();
// Texte pentru ferestrele din Windows (alegere fisier etc.), in limba aleasa
const tr = text => i18n.translate(text, settings && settings.get && settings.get().language === 'en' ? 'en' : 'ro');
let lastScan = { when: null, ms: null, count: null, error: null };
process.on('uncaughtException', e => debugLog.add('main', 'Eroare neprinsa: ' + (e && e.stack || e)));
process.on('unhandledRejection', e => debugLog.add('main', 'Promisiune respinsa: ' + (e && e.stack || e)));

let win = null;
let settings = null;
let userData = '';
let rawItems = [];
let currentGame = null;   // ultimul joc/program pornit din DashDeck
let manualIcons = {};   // id -> icon (data URL) pentru jocurile adaugate manual
let scanning = false;
let isLaptopPromise = Promise.resolve(false);

const send = (channel, ...args) => {
  if (win && !win.isDestroyed()) win.webContents.send(channel, ...args);
};

// ---------- biblioteca ----------

const cacheFile = () => path.join(userData, 'library-cache.json');

function loadCache() {
  try {
    const j = JSON.parse(fs.readFileSync(cacheFile(), 'utf8'));
    return Array.isArray(j.items) ? j.items : [];
  } catch (e) { return []; }
}

function saveCache() {
  try {
    fs.writeFileSync(cacheFile() + '.tmp', JSON.stringify({ items: rawItems }));
    fs.renameSync(cacheFile() + '.tmp', cacheFile());
  } catch (e) { console.error('Nu am putut salva cache-ul:', e.message); }
}

// ---------- biblioteca Steam completa (jocurile din cont, neinstalate) ----------

let steamOwned = [];
const steamFile = () => path.join(userData, 'steam-library.json');

function loadSteamCache() {
  try {
    const j = JSON.parse(fs.readFileSync(steamFile(), 'utf8'));
    if (Array.isArray(j.games)) steamOwned = j.games.filter(g => g && Number.isInteger(g.appid) && typeof g.name === 'string').slice(0, 3000);
  } catch (e) { /* prima pornire */ }
}

const gameclose = require('./src/lib/gameclose');
function psCount(mode, dir) {
  return new Promise(resolve => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', gameclose.psScript(mode)],
      { env: Object.assign({}, process.env, { GD_DIR: dir }), windowsHide: true, timeout: 20000 },
      (err, out) => {
        if (err) { debugLog.add('joc curent', String(err.message || err)); resolve(null); return; }
        const n = parseInt(String(out).trim(), 10);
        resolve(Number.isFinite(n) ? n : null);
      });
  });
}
// Linux: ce urmarim dupa pornire. 'dir' = procesele din folderul jocului (Steam, Proton, programe proprii);
// 'win' = ferestrele noi aparute dupa pornire (aplicatiile din meniu, care pot rula din /usr/bin).
// 'sid' = programele adaugate manual (AppImage, .sh, binar): procesele din sesiunea pornita de noi.
function rememberGameLinux(it, before, pid) {
  let dir = null;
  if ((it.kind === 'steam' || it.kind === 'desktop') && it.dir) dir = linuxsys.linuxSafeDir(it.dir, os.homedir());
  let lx = null;
  if (dir) lx = { mode: 'dir', dir };
  else if (it.kind === 'manual' && pid) lx = { mode: 'sid', sid: pid };
  else if (before) lx = { mode: 'win', before, xids: [], track: new Set() };
  currentGame = { id: it.id, name: it.name, startedAt: Date.now(), dir: null, lx };
  watchGame(currentGame);
}

// Cate procese/ferestre ale jocului mai sunt deschise (null = nu putem verifica).
async function linuxCount(g) {
  if (!g.lx) return null;
  if (g.lx.mode === 'dir') { const l = await linux.procsInDir(g.lx.dir); return l ? l.length : null; }
  if (g.lx.mode === 'sid') { const l = await linux.procsInSession(g.lx.sid); return l ? l.length : null; }
  const now = await linux.listWindows();
  if (!now) return null;
  const mine = linuxsys.trackedWindows(g.lx.track, g.lx.before, now, [process.pid], Date.now() - g.startedAt, linux.procComm);
  g.lx.xids = mine.map(w => w.xid);
  return mine.length;
}

function rememberGame(it, before, pid) {
  if (IS_LINUX) { rememberGameLinux(it, before, pid); return; }
  let dir = it.dir || null;
  try {
    if (!dir && it.kind === 'manual' && !/\.lnk$/i.test(it.target)) dir = path.dirname(it.target);
    else if (!dir && (it.kind === 'lnk' || (it.kind === 'manual' && /\.lnk$/i.test(it.target)))) {
      const t = shell.readShortcutLink(it.kind === 'lnk' ? it.lnk : it.target).target;
      if (t) dir = path.dirname(t);
    }
  } catch (e) { dir = null; }
  currentGame = { id: it.id, name: it.name, startedAt: Date.now(), dir: gameclose.safeDir(dir, process.env) };
  watchGame(currentGame);
}

// Cand jocul/aplicatia pornita din launcher se inchide, aducem launcherul inapoi in fata.
// Verificam din 3 in 3 secunde; "s-a inchis" = nu mai e niciun proces din folderul lui de ~9 secunde
// (unele jocuri pornesc prin mici lansatoare care se inchid si lasa jocul sa continue).
function watchGame(g) {
  if (DEMO) return;
  if (IS_LINUX ? !g.lx : (!g.dir || process.platform !== 'win32')) return;
  const count = IS_LINUX ? () => linuxCount(g) : () => psCount('count', g.dir);
  let seen = false, gone = 0;
  const started = Date.now();
  const tick = async () => {
    if (currentGame !== g) return;                       // alt joc sau inchis din panou
    if (settings.get().returnAfterGame === false) { setTimeout(tick, 3000); return; }
    const n = await count();
    if (currentGame !== g) return;
    if (n === null) { setTimeout(tick, 3000); return; }
    if (n > 0) { seen = true; gone = 0; }
    else if (seen) gone++;
    if (seen && gone >= 3) {
      debugLog.add('joc curent', 's-a inchis: ' + g.name);
      currentGame = null;
      returnToLauncher(g.name);
      return;
    }
    if (!seen && Date.now() - started > 150000) { debugLog.add('joc curent', 'nu am vazut procesul lui ' + g.name + ' - nu il mai urmaresc'); return; }
    setTimeout(tick, 3000);
  };
  setTimeout(tick, 5000);
}

function returnToLauncher(name) {
  if (!win || win.isDestroyed()) return;
  hideOverlay();
  if (win.isMinimized()) win.restore();
  win.show();
  focusWindowByTitle(win.getTitle());
  setTimeout(() => { if (win && !win.isDestroyed()) { win.focus(); send('game:ended', name); } }, 150);
}

// ---------- panou in joc (overlay) ----------
const padwatch = require('./src/lib/padwatch');
const OVERLAY_TITLE = 'DashDeck Overlay';
const FAILSAFE_KEY = 'Control+Shift+D';
let padProc = null;
let overlayWin = null;
let lastCombo = 0;
let sigFile = '';

function focusWindowByTitle(title) {
  if (IS_LINUX) {
    // Cinnamon poate refuza win.focus(); wmctrl aduce fereastra in fata sigur.
    const w = BrowserWindow.getAllWindows().find(x => !x.isDestroyed() && x.getTitle() === title);
    if (w) linux.focusXid(xidOf(w)); else linux.focusTitle(title);
    return;
  }
  try { fs.writeFileSync(sigFile, title, 'utf8'); } catch (e) { /* nu e grav */ }
}

// Linux (X11): identificatorul ferestrei, pentru wmctrl.
function xidOf(w) {
  try {
    const h = w.getNativeWindowHandle();
    const n = h.length >= 8 ? Number(h.readBigUInt64LE(0)) : h.readUInt32LE(0);
    return n ? '0x' + n.toString(16) : null;
  } catch (e) { return null; }
}

function startPadWatch() {
  if (DEMO || process.platform !== 'win32' || padProc || !settings || settings.get().overlayEnabled === false) return;
  try {
    const ps1 = path.join(userData, 'padwatch.ps1');
    fs.writeFileSync(ps1, '\uFEFF' + padwatch.PS_SCRIPT, 'utf8');
    sigFile = path.join(os.tmpdir(), 'dashdeck-focus-' + process.pid + '.sig');
    const w = padwatch.createWatcher(() => onPadCombo(), p => {
      if (settings.get().debug) debugLog.add('panou', p.kind + p.slot + ' = ' + p.mask.toString(16));
    });
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', ps1, sigFile],
      { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    padProc = child;
    let buf = '';
    child.stdout.on('data', d => {
      buf += d.toString('utf8');
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (line.startsWith('F:')) { debugLog.add('panou', 'focus fereastra: ' + line.slice(2)); continue; }
        w.feed(line);
      }
    });
    child.stderr.on('data', d => debugLog.add('panou', String(d).slice(0, 300)));
    child.on('error', e => { padProc = null; debugLog.add('panou', 'nu pot porni citirea controlerului: ' + e.message); });
    child.on('exit', () => { if (padProc === child) padProc = null; });
  } catch (e) { padProc = null; debugLog.add('panou', String(e.message || e)); }
}

function stopPadWatch() {
  if (padProc) { try { padProc.kill(); } catch (e) { /* deja oprit */ } padProc = null; }
}

function onPadCombo() {
  if (Date.now() - lastCombo < 900) return;
  lastCombo = Date.now();
  if (browserWin && !browserWin.isDestroyed()) return;   // in browser, PS/Guide nu deschide panoul
  toggleOverlay();
}

function toggleOverlay() {
  if (overlayWin && !overlayWin.isDestroyed() && overlayWin.isVisible()) { hideOverlay(); return; }
  if (win && win.isVisible() && !win.isMinimized() && win.isFocused()) return;   // esti deja in launcher
  if (settings.get().overlayMode === 'launcher') {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.show();
      focusWindowByTitle(win.getTitle());
      setTimeout(() => { if (win) { win.focus(); send('panel:open'); } }, 150);
    }
    return;
  }
  showOverlay();
}

function showOverlay() {
  const { screen } = require('electron');
  const disp = win && !win.isDestroyed() ? screen.getDisplayMatching(win.getBounds()) : screen.getPrimaryDisplay();
  if (!overlayWin || overlayWin.isDestroyed()) {
    overlayWin = new BrowserWindow({
      show: false, frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false,
      resizable: false, skipTaskbar: true, alwaysOnTop: true, fullscreenable: false, title: OVERLAY_TITLE,
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
    });
    overlayWin.on('page-title-updated', e => e.preventDefault());
    overlayWin.setMenuBarVisibility(false);
    overlayWin.loadFile(path.join(__dirname, 'src', 'renderer', 'index.html'), { query: { overlay: '1' } });
    overlayWin.on('closed', () => { overlayWin = null; });
  }
  const go = () => {
    overlayWin.setBounds(disp.bounds);
    overlayWin.setAlwaysOnTop(true, 'screen-saver');
    overlayWin.show();
    focusWindowByTitle(OVERLAY_TITLE);
    setTimeout(() => { if (overlayWin && !overlayWin.isDestroyed()) { overlayWin.focus(); overlayWin.webContents.focus(); overlayWin.webContents.send('overlay:show'); } }, 120);
  };
  if (overlayWin.webContents.isLoading()) overlayWin.webContents.once('did-finish-load', go); else go();
}

function hideOverlay() {
  if (overlayWin && !overlayWin.isDestroyed()) {
    overlayWin.webContents.send('overlay:hidden');
    overlayWin.hide();
  }
}

function steamActive() {
  const d = settings.get();
  return !!(d.steamEnabled && (d.steamKeyEnc || d.steamApiKey) && d.steamId);
}

function steamItems() {
  if (!steamActive()) return [];
  return steamlib.toItems(steamOwned, rawItems.filter(i => i.kind === 'steam').map(i => i.appid));
}

let steamBusy = false;
async function refreshSteamLibrary() {
  if (!steamActive()) return { ok: false, reason: 'config', error: steamlib.reasonText('config') };
  if (steamBusy) return { ok: false, reason: 'busy', error: 'Se actualizează deja.' };
  steamBusy = true;
  try {
    const r = await steamlib.fetchOwned(url => net.fetch(url, { signal: AbortSignal.timeout(15000) }), getSteamKey(), settings.get().steamId);
    if (r.ok) {
      steamOwned = r.games;
      try { fs.writeFileSync(steamFile(), JSON.stringify({ games: steamOwned, at: Date.now() })); } catch (e) { /* nu e grav */ }
      send('library:updated', publicLibrary());
      return { ok: true, count: r.games.length };
    }
    debugLog.add('steam', 'Biblioteca Steam: ' + r.reason + (r.status ? ' (HTTP ' + r.status + ')' : ''));
    return { ok: false, reason: r.reason, error: steamlib.reasonText(r.reason) };
  } finally {
    steamBusy = false;
  }
}

// Elementele scanate + cele adaugate de utilizator + jocurile Steam neinstalate.
const BROWSER_ITEM = { id: 'builtin:browser', name: 'Browser', cat: 'web', kind: 'browser' };
const allItems = () => rawItems.concat(manualToItems(settings.get().manual, manualIcons), steamItems(), [BROWSER_ITEM]);
// Coperta aleasa de utilizator (fisier copiat in userData/covers) inlocuieste iconita.
function withCovers(items) {
  const covers = settings.get().covers || {};
  return items.map(i => {
    const f = covers[i.id];
    if (!f) return i;
    const file = path.join(userData, 'covers', f);
    if (!fs.existsSync(file)) return i;
    return Object.assign({}, i, { icon: require('url').pathToFileURL(file).href, cover: true });
  });
}

const publicLibrary = () => {
  const r = applyOverrides(withCovers(allItems()), settings.get());
  return { items: withRecent(r.items, settings.get().recent), hiddenCount: r.hiddenCount };
};

// Tine minte ultimele 40 de elemente pornite din launcher (pentru categoria Recente).
function touchRecent(id) {
  const rec = Object.assign({}, settings.get().recent, { [id]: Date.now() });
  const keep = Object.keys(rec).sort((a, b) => rec[b] - rec[a]).slice(0, 40);
  const out = {};
  keep.forEach(k => { out[k] = rec[k]; });
  settings.set({ recent: out });
}

async function loadManualIcons() {
  for (const m of settings.get().manual) {
    if (!manualIcons[m.id]) manualIcons[m.id] = await deps.getIcon(m.path);
  }
  send('library:updated', publicLibrary());
}

const deps = {
  platform: DEMO ? 'demo' : process.platform,
  readShortcutLink: p => shell.readShortcutLink(p),
  getIcon: async p => {
    if (IS_LINUX && /\.desktop$/i.test(p)) return linux.iconForDesktopFile(p);
    try {
      const img = await app.getFileIcon(p, { size: 'large' });
      return img.isEmpty() ? null : img.toDataURL();
    } catch (e) { return null; }
  }
};

async function rescan() {
  if (scanning) return publicLibrary();
  scanning = true;
  send('scan:state', true);
  const t0 = Date.now();
  try {
    rawItems = await scanner.scanAll(deps, { selfExe: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath });
    saveCache();
    lastScan = { when: Date.now(), ms: Date.now() - t0, count: rawItems.length, error: null };
  } catch (e) {
    console.error('Scanare esuata:', e);
    debugLog.add('scanare', 'Scanare esuata: ' + (e && e.message || e));
    lastScan = { when: Date.now(), ms: Date.now() - t0, count: rawItems.length, error: String(e && e.message || e) };
  } finally {
    scanning = false;
    send('scan:state', false);
  }
  const lib = publicLibrary();
  send('library:updated', lib);
  refreshSteamLibrary();   // in fundal; nu intarzie pornirea
  return lib;
}

// ---------- fundal si culori ----------

function backgroundUrl() {
  const name = settings.get().background;
  if (!name) return null;
  const p = path.join(userData, name);
  try {
    const st = fs.statSync(p);
    return pathToFileURL(p).href + '?v=' + Math.round(st.mtimeMs);
  } catch (e) { return null; }
}

function seedFromImage(file) {
  try {
    const img = nativeImage.createFromPath(file);
    if (img.isEmpty()) return null;
    return dominantSeed(img.resize({ width: 48, height: 48 }).toBitmap(), 'bgra');
  } catch (e) { return null; }
}

function removeBackgroundFiles() {
  try {
    for (const f of fs.readdirSync(userData)) {
      if (/^background\./.test(f)) fs.unlinkSync(path.join(userData, f));
    }
  } catch (e) { /* nu e grav */ }
}

const loadMcu = () => import('@material/material-color-utilities');

// ---------- cheia Steam: pastrata criptat cu Windows (DPAPI), daca se poate ----------

function encryptionOk() {
  try { return !DEMO && safeStorage.isEncryptionAvailable(); } catch (e) { return false; }
}

function storeSteamKey(v) {
  if (!v) { settings.set({ steamApiKey: '', steamKeyEnc: '', steamKeyHint: '' }); return; }
  if (encryptionOk()) {
    settings.set({ steamKeyEnc: safeStorage.encryptString(v).toString('base64'), steamKeyHint: v.slice(-4), steamApiKey: '' });
  } else {
    settings.set({ steamApiKey: v, steamKeyEnc: '', steamKeyHint: v.slice(-4) });
  }
}

// Cheia in clar, doar pentru uz in procesul principal (apeluri catre Steam, mai tarziu).
function getSteamKey() {
  const d = settings.get();
  if (d.steamKeyEnc && encryptionOk()) {
    try { return safeStorage.decryptString(Buffer.from(d.steamKeyEnc, 'base64')); } catch (e) { return ''; }
  }
  return d.steamApiKey || '';
}

// O cheie salvata in clar de o versiune mai veche se cripteaza la prima pornire.
function migrateSteamKey() {
  const d = settings.get();
  if (d.steamApiKey && encryptionOk()) storeSteamKey(d.steamApiKey);
}

// Dupa o schimbare la setarile Steam: actualizam lista si, daca se poate, biblioteca din cont.
function steamChanged() {
  send('library:updated', publicLibrary());
  if (steamActive()) refreshSteamLibrary();
}

// Ce porneste Windows la autostart. Pachetat: chiar exe-ul (la varianta portabila, exe-ul
// original, nu copia dezarhivata temporar). In dezvoltare: electron + folderul aplicatiei.
function loginTarget() {
  if (IS_LINUX && process.env.APPIMAGE) return { path: process.env.APPIMAGE, args: [] };
  if (!app.isPackaged) return { path: process.execPath, args: [app.getAppPath()] };
  return { path: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath, args: [] };
}

// ---------- IPC ----------

function registerIpc() {
  ipcMain.handle('state:get', async () => ({
    settings: publicSettings(settings.get()),
    isLaptop: FAKE_LAPTOP || await isLaptopPromise,
    platform: process.platform,
    demo: DEMO,
    library: publicLibrary(),
    backgroundUrl: backgroundUrl(),
    scanning,
    version: app.getVersion()
  }));

  ipcMain.handle('library:scan', () => rescan());

  ipcMain.handle('item:launch', async (_e, id) => {
    const it = allItems().find(i => i.id === id);
    if (!it) return { ok: false, error: 'Elementul nu mai există. Rescanează lista din Setări.' };
    if (it.kind === 'browser') { openBrowser(); touchRecent(id); send('library:updated', publicLibrary()); return { ok: true }; }
    // Linux: ferestrele deschise inainte de pornire, ca sa le recunoastem pe cele noi.
    const before = IS_LINUX && !DEMO && (it.kind === 'desktop' || it.kind === 'manual') ? await linux.listWindows() : null;
    let pid = null;
    try {
      switch (IS_LINUX && it.kind === 'manual' ? 'manual-linux' : it.kind) {
        case 'desktop':
          if (!fs.existsSync(it.file)) throw new Error('Fișierul nu mai există: ' + it.file);
          await linux.launchDesktopFile(it.file);
          break;
        case 'manual-linux':
          if (!fs.existsSync(it.target)) throw new Error('Fișierul nu mai există: ' + it.target);
          pid = await linux.launchFile(it.target);   // null pentru fisiere .desktop
          break;
        case 'steam':
          await shell.openExternal('steam://rungameid/' + encodeURIComponent(it.appid));
          break;
        case 'epic':
          await shell.openExternal(it.uri);
          break;
        case 'lnk': {
          const err = await shell.openPath(it.lnk);
          if (err) throw new Error(err);
          break;
        }
        case 'uwp':
          spawn('explorer.exe', ['shell:AppsFolder\\' + it.appId], { detached: true, stdio: 'ignore' }).unref();
          break;
        case 'manual': {
          if (!fs.existsSync(it.target)) throw new Error('Fișierul nu mai există: ' + it.target);
          if (/\.lnk$/i.test(it.target)) {
            const err = await shell.openPath(it.target);
            if (err) throw new Error(err);
          } else {
            // Pornim din folderul jocului (multe jocuri au nevoie de el). Daca Windows cere
            // drepturi de administrator, trecem pe shell.openPath, care afiseaza fereastra UAC.
            try {
              await new Promise((resolve, reject) => {
                const c = spawn(it.target, [], { cwd: path.dirname(it.target), detached: true, stdio: 'ignore' });
                c.once('error', reject);
                c.once('spawn', () => { c.unref(); resolve(); });
              });
            } catch (e) {
              const err = await shell.openPath(it.target);
              if (err) throw new Error(err);
            }
          }
          break;
        }
        case 'demo':
          return { ok: true, demo: true };
        default:
          throw new Error('Tip necunoscut: ' + it.kind);
      }
      rememberGame(it, before, pid);
      touchRecent(id);
      send('library:updated', publicLibrary());
      // In ecran complet, micsoram launcherul ca sa se vada jocul/programul pornit.
      if (win && settings.get().fullscreen) win.minimize();
      return { ok: true };
    } catch (e) {
      debugLog.add('lansare', (it.name || id) + ' (' + it.kind + '): ' + String(e.message || e));
      return { ok: false, error: friendlyLaunchError(it.kind, e, process.platform) };
    }
  });

  ipcMain.handle('overlay:close', () => { hideOverlay(); return true; });

  ipcMain.handle('game:current', async () => {
    if (!currentGame) return null;
    const g = currentGame;
    let running = null;   // null = nu putem verifica
    if (IS_LINUX && g.lx && !DEMO) {
      const n = await linuxCount(g);
      if (n !== null) { running = n > 0; if (!running && Date.now() - g.startedAt > 20000) { currentGame = null; if (settings.get().returnAfterGame !== false) returnToLauncher(g.name); return null; } }
      return { name: g.name, startedAt: g.startedAt, canClose: true, running };
    }
    if (g.dir && !DEMO && process.platform === 'win32') {
      const n = await psCount('count', g.dir);
      if (n !== null) { running = n > 0; if (!running && Date.now() - g.startedAt > 20000) { currentGame = null; if (settings.get().returnAfterGame !== false) returnToLauncher(g.name); return null; } }
    }
    return { name: g.name, startedAt: g.startedAt, canClose: !!g.dir, running };
  });

  ipcMain.handle('game:close', async () => {
    const g = currentGame;
    if (IS_LINUX && g && g.lx && !DEMO) {
      let n = 0;
      if (g.lx.mode === 'dir' || g.lx.mode === 'sid') { n = await linux.killProcs(g.lx.mode === 'dir' ? { dir: g.lx.dir } : { sid: g.lx.sid }); if (n === null) return { ok: false }; }
      else { await linuxCount(g); n = g.lx.xids.length; linux.closeXids(g.lx.xids); }
      currentGame = null;
      if (settings.get().returnAfterGame !== false) setTimeout(() => returnToLauncher(g.name), 800);
      return { ok: true, closed: n };
    }
    if (!g || !g.dir) return { ok: false };
    if (DEMO || process.platform !== 'win32') { currentGame = null; return { ok: true, demo: true }; }
    const n = await psCount('kill', g.dir);
    if (n === null) return { ok: false };
    currentGame = null;
    if (settings.get().returnAfterGame !== false) setTimeout(() => returnToLauncher(g.name), 600);
    return { ok: true, closed: n };
  });

  ipcMain.handle('item:hide', (_e, id) => {
    if (typeof id !== 'string') return publicLibrary();
    const hidden = new Set(settings.get().hidden);
    hidden.add(id);
    settings.set({ hidden: Array.from(hidden) });
    return publicLibrary();
  });

  ipcMain.handle('item:move', (_e, id, cat) => {
    if (typeof id !== 'string' || !CATS.includes(cat)) return publicLibrary();
    settings.set({ moved: Object.assign({}, settings.get().moved, { [id]: cat }) });
    return publicLibrary();
  });

  ipcMain.handle('steam:refresh', () => refreshSteamLibrary());

  ipcMain.handle('steam:install', (_e, appid) => {
    if (typeof appid !== 'string' || !/^\d{1,10}$/.test(appid)) return { ok: false };
    if (DEMO) return { ok: true, demo: true };
    shell.openExternal('steam://install/' + appid).catch(() => {});
    if (win && settings.get().fullscreen) win.minimize();
    return { ok: true };
  });

  ipcMain.handle('items:unhide', () => {
    settings.set({ hidden: [] });
    return publicLibrary();
  });

  const validators = {
    fullscreen: v => typeof v === 'boolean',
    sound: v => typeof v === 'boolean',
    autostart: v => typeof v === 'boolean',
    firstRunDone: v => typeof v === 'boolean',
    waves: v => typeof v === 'boolean',
    debug: v => typeof v === 'boolean',
    last: v => v && typeof v === 'object' && typeof v.cat === 'string' && v.cat.length <= 40 && typeof v.key === 'string' && v.key.length <= 300,
    fps: v => typeof v === 'boolean',
    welcomeScreen: v => typeof v === 'boolean',
    saverSecs: v => SAVER_OPTIONS.includes(v),
    padStyle: v => ['auto', 'ps', 'xbox'].includes(v),
    animations: v => ['full', 'reduced', 'off'].includes(v),
    returnAfterGame: v => typeof v === 'boolean',
    overlayEnabled: v => typeof v === 'boolean',
    overlayMode: v => ['overlay', 'launcher'].includes(v),
    notes: v => Array.isArray(v) && v.length <= 50,
    uiScale: v => [0.85, 1, 1.15, 1.3, 1.5].includes(v),
    safeMargin: v => [0, 2, 4, 6].includes(v),
    theme: v => ['v3', 'v4', 'v5', 'material', 'glass'].includes(v),
    language: v => v === 'ro' || v === 'en',
    themeColor: v => v === 'auto' || (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v)),
    steamEnabled: v => typeof v === 'boolean',
    steamApiKey: v => typeof v === 'string' && /^([0-9a-fA-F]{32})?$/.test(v),
    steamId: v => typeof v === 'string' && /^(\d{17})?$/.test(v),
    mode: v => v === 'dark' || v === 'light'
  };
  ipcMain.handle('settings:set', (_e, key, value) => {
    if (!validators[key] || !validators[key](value)) return false;
    if (key === 'steamApiKey') { storeSteamKey(value); steamChanged(); return true; }
    settings.set({ [key]: value });
    if (key === 'steamEnabled' || key === 'steamId') steamChanged();
    if (key === 'fullscreen' && win) win.setFullScreen(value);
    if (key === 'overlayEnabled') { if (value) startPadWatch(); else stopPadWatch(); }
    if (key === 'autostart' && !DEMO) {
      if (IS_LINUX) {
        // Linux: ~/.config/autostart/dashdeck.desktop (Electron nu stie singur pe Linux).
        try { const t = loginTarget(); linux.setAutostart(value, [t.path].concat(t.args)); } catch (e) { debugLog.add('autostart', String(e.message || e)); return false; }
      } else {
        // Pornire odata cu Windows. `args` ii spune lui Electron ce aplicatie sa deschida.
        try { app.setLoginItemSettings(Object.assign({ openAtLogin: value }, loginTarget())); } catch (e) { /* nu e grav */ }
      }
    }
    return true;
  });

  ipcMain.handle('theme:build', (_e, seed, mode) => {
    const ok = Array.isArray(seed) && seed.length === 3 && seed.every(v => Number.isInteger(v) && v >= 0 && v <= 255);
    return buildPalette(ok ? seed : [110, 160, 255], mode, loadMcu);
  });

  ipcMain.handle('bg:pick', async () => {
    const r = await dialog.showOpenDialog(win, {
      title: tr('Alege o imagine de fundal'),
      properties: ['openFile'],
      filters: [{ name: tr('Imagini (JPG, PNG)'), extensions: ['jpg', 'jpeg', 'png'] }]
    });
    if (r.canceled || !r.filePaths[0]) return null;
    const src = r.filePaths[0];
    const ext = path.extname(src).toLowerCase();
    if (!['.jpg', '.jpeg', '.png'].includes(ext)) return null;
    removeBackgroundFiles();
    const name = 'background' + ext;
    fs.copyFileSync(src, path.join(userData, name));
    const seed = seedFromImage(path.join(userData, name));
    settings.set({ background: name, seed });
    return { url: backgroundUrl(), seed };
  });

  ipcMain.handle('bg:clear', () => {
    removeBackgroundFiles();
    settings.set({ background: null, seed: null });
    return true;
  });

  // ---- jocuri adaugate manual ----
  ipcMain.handle('manual:add', async () => {
    const r = await dialog.showOpenDialog(win, {
      title: tr('Alege jocul sau programul'),
      properties: ['openFile'],
      filters: IS_LINUX
        ? [{ name: tr('Toate fișierele'), extensions: ['*'] }, { name: tr('Programe (AppImage, .sh, .desktop)'), extensions: ['AppImage', 'appimage', 'sh', 'desktop', 'x86_64'] }]
        : [{ name: tr('Programe (.exe, .lnk)'), extensions: ['exe', 'lnk'] }]
    });
    if (r.canceled || !r.filePaths[0]) return null;
    const p = r.filePaths[0];
    if (IS_LINUX ? !path.isAbsolute(p) : !/\.(exe|lnk)$/i.test(p)) return null;
    const id = 'manual:' + crypto.createHash('sha1').update(IS_LINUX ? p : p.toLowerCase()).digest('hex').slice(0, 12);
    const list = settings.get().manual.slice();
    const existed = list.some(m => m.id === id);
    const name = path.basename(p).replace(/\.(exe|lnk|appimage|sh|desktop|x86_64)$/i, '').replace(/[_]/g, ' ').trim() || 'Joc';
    if (!existed) list.push({ id, name, path: p, cat: 'games' });
    settings.set({
      manual: list,
      hidden: settings.get().hidden.filter(h => h !== id)   // daca fusese ascuns, reapare
    });
    manualIcons[id] = await deps.getIcon(p);
    const shown = list.find(m => m.id === id);
    return { id, name: shown.name, existed, library: publicLibrary() };
  });

  ipcMain.handle('manual:remove', (_e, id) => {
    if (typeof id === 'string') {
      settings.set({ manual: settings.get().manual.filter(m => m.id !== id) });
      delete manualIcons[id];
    }
    return publicLibrary();
  });

  // ---- coperti personalizate ----
  function removeCoverFile(id) {
    const old = (settings.get().covers || {})[id];
    if (old) { try { fs.unlinkSync(path.join(userData, 'covers', old)); } catch (e) { /* nu e grav */ } }
  }

  ipcMain.handle('cover:set', async (_e, id) => {
    if (typeof id !== 'string' || id.length > 200) return null;
    const r = await dialog.showOpenDialog(win, {
      title: tr('Alege coperta'),
      properties: ['openFile'],
      filters: [{ name: tr('Imagini (JPG, PNG, WebP)'), extensions: ['jpg', 'jpeg', 'png', 'webp'] }]
    });
    if (r.canceled || !r.filePaths[0]) return null;
    const src = r.filePaths[0];
    const ext = path.extname(src).toLowerCase();
    if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) return null;
    try {
      if (fs.statSync(src).size > 15 * 1024 * 1024) return { ok: false, error: 'Imaginea e prea mare (maxim 15 MB).' };
      fs.mkdirSync(path.join(userData, 'covers'), { recursive: true });
      const name = 'cover-' + crypto.createHash('sha1').update(id).digest('hex').slice(0, 12) + '-' + Date.now() + ext;
      fs.copyFileSync(src, path.join(userData, 'covers', name));
      removeCoverFile(id);
      settings.set({ covers: Object.assign({}, settings.get().covers, { [id]: name }) });
    } catch (e) {
      debugLog.add('coperta', 'Nu am putut salva coperta: ' + (e && e.message || e));
      return { ok: false, error: 'Nu am putut salva coperta.' };
    }
    return { ok: true, library: publicLibrary() };
  });

  ipcMain.handle('cover:clear', (_e, id) => {
    if (typeof id === 'string') {
      removeCoverFile(id);
      const covers = Object.assign({}, settings.get().covers);
      delete covers[id];
      settings.set({ covers });
    }
    return publicLibrary();
  });

  // ---- mod desktop: minimizeaza in bara de activitati ----
  ipcMain.handle('app:minimize', () => {
    if (win) win.minimize();
    return true;
  });

  // ---- repaus / repornire / oprire ----
  // In modul demo (si pe alt sistem decat Windows) nu se executa nimic.
  ipcMain.handle('power:do', (_e, action) => {
    if (!['sleep', 'restart', 'shutdown'].includes(action)) return { ok: false, error: 'Acțiune necunoscută' };
    if (DEMO) return { ok: true, demo: true };
    if (IS_LINUX) return { ok: linux.power(action) };
    const go = (cmd, args) => {
      const c = spawn(cmd, args, { detached: true, stdio: 'ignore', windowsHide: true });
      c.on('error', () => {});
      c.unref();
    };
    if (action === 'shutdown') go('shutdown.exe', ['/s', '/t', '0']);
    else if (action === 'restart') go('shutdown.exe', ['/r', '/t', '0']);
    else {
      go('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
        'Add-Type -AssemblyName System.Windows.Forms; ' +
        '[System.Windows.Forms.Application]::SetSuspendState([System.Windows.Forms.PowerState]::Suspend, $false, $false)']);
    }
    return { ok: true };
  });

  // ---- debug ----
  ipcMain.handle('debug:info', async () => {
    let gpu = {};
    try { gpu = app.getGPUFeatureStatus(); } catch (e) { /* nu e grav */ }
    let gpuInfo = '';
    try {
      const gi = await app.getGPUInfo('basic');
      const d = gi && gi.gpuDevice && gi.gpuDevice[0];
      gpuInfo = d ? 'vendor ' + d.vendorId + ', device ' + d.deviceId + (gi.auxAttributes && gi.auxAttributes.glRenderer ? ', ' + gi.auxAttributes.glRenderer : '') : '';
    } catch (e) { /* nu e grav */ }
    const cpus = os.cpus() || [];
    return {
      app: {
        versiune: app.getVersion(), electron: process.versions.electron, chromium: process.versions.chrome,
        node: process.versions.node, mod_demo: DEMO, laptop_fortat: FAKE_LAPTOP,
        folder_setari: userData, uptime_aplicatie_s: Math.round(process.uptime())
      },
      system: {
        platforma: process.platform + ' ' + os.release() + ' ' + process.arch,
        procesor: cpus[0] ? cpus[0].model.trim() + ' x' + cpus.length : '-',
        memorie_totala_mb: Math.round(os.totalmem() / 1048576),
        memorie_libera_mb: Math.round(os.freemem() / 1048576),
        placa_video: gpuInfo,
        accelerare_video: Object.keys(gpu).map(k => k + '=' + gpu[k]).join(', '),
        laptop: FAKE_LAPTOP || await isLaptopPromise
      },
      scan: {
        ultima_scanare: lastScan.when ? new Date(lastScan.when).toISOString() : 'inca nu',
        durata_ms: lastScan.ms, elemente_gasite: lastScan.count, eroare: lastScan.error
      },
      settings: publicSettings(settings.get()),
      log: debugLog.all()
    };
  });

  ipcMain.handle('debug:report', (_e, info) => {
    if (!info || typeof info !== 'object') return '';
    return formatReport(Object.assign({}, info, { now: Date.now() }));
  });

  ipcMain.handle('debug:log', (_e, source, message) => {
    if (typeof source === 'string' && typeof message === 'string') debugLog.add(source.slice(0, 30), message);
    return true;
  });

  ipcMain.handle('debug:save', (_e, info) => {
    try {
      if (!info || typeof info !== 'object') return { ok: false, error: 'Date lipsa' };
      const text = formatReport(Object.assign({}, info, { now: Date.now() }));
      const d = new Date();
      const p2 = n => String(n).padStart(2, '0');
      const name = 'DashDeck-debug-' + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + '-' + p2(d.getHours()) + p2(d.getMinutes()) + p2(d.getSeconds()) + '.txt';
      let dir;
      try { dir = app.getPath('desktop'); } catch (e) { dir = os.tmpdir(); }
      if (!fs.existsSync(dir)) dir = os.tmpdir();
      const file = path.join(dir, name);
      fs.writeFileSync(file, text, 'utf8');
      return { ok: true, file };
    } catch (e) {
      return { ok: false, error: String(e.message || e) };
    }
  });

  // ---- meniul rapid: volum, media, retea ----
  ipcMain.handle('system:key', (_e, action) => {
    const cmd = keyCommand(action);
    if (!cmd) return { ok: false };
    if (DEMO) return { ok: true, demo: true };
    if (IS_LINUX) return { ok: linux.systemKey(action) };
    if (process.platform !== 'win32') return { ok: true, demo: true };
    const c = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], { stdio: 'ignore', windowsHide: true });
    c.on('error', () => {});
    return { ok: true };
  });

  // ---- retea: stare, lista WiFi, conectare ----
  const runNetsh = args => new Promise(resolve => {
    execFile('netsh', args, { timeout: 8000, windowsHide: true, maxBuffer: 1 << 20 }, (err, out, errOut) => {
      resolve({ ok: !err, out: String(out || ''), err: String(errOut || '') + (err && !out ? String(err.message || '') : '') });
    });
  });

  const hasInternet = () => new Promise(resolve => {
    let done = false;
    const finish = v => { if (!done) { done = true; resolve(v); } };
    try {
      const req = net.request({ url: 'http://www.msftconnecttest.com/connecttest.txt', useSessionCookies: false });
      const t = setTimeout(() => { try { req.abort(); } catch (e) { /* nu e grav */ } finish(false); }, 4000);
      req.on('response', res => {
        let body = '';
        res.on('data', c => { body += c; if (body.length > 200) { try { req.abort(); } catch (e) { /* nu e grav */ } } });
        res.on('end', () => { clearTimeout(t); finish(res.statusCode === 200 && /^Microsoft Connect Test/.test(body)); });
        res.on('error', () => { clearTimeout(t); finish(false); });
      });
      req.on('error', () => { clearTimeout(t); finish(false); });
      req.end();
    } catch (e) { finish(false); }
  });

  ipcMain.handle('system:netstatus', async () => {
    if (DEMO) return { type: 'wifi', ssid: 'Rețea demo', signal: 80, internet: true };
    if (IS_LINUX) {
      const st = await linux.netStatus();
      const base = st || sys.classifyNetwork(os.networkInterfaces(), null, false);
      if (base.type === 'none') return Object.assign(base, { internet: false });
      return Object.assign(base, { internet: await hasInternet() });
    }
    if (process.platform !== 'win32') return { type: 'none', ssid: null, signal: null, internet: false };
    const w = await runNetsh(['wlan', 'show', 'interfaces']);
    const wlan = w.ok ? parseWlan(w.out) : { ok: false };
    const wired = sys.classifyNetwork(os.networkInterfaces(), wlan, false);
    if (wired.type === 'none') return wired;
    return Object.assign(wired, { internet: await hasInternet() });
  });

  ipcMain.handle('system:openLocation', () => {
    if (DEMO || IS_LINUX) return false;
    shell.openExternal('ms-settings:privacy-location').catch(() => {});
    if (win && settings.get().fullscreen) win.minimize();
    return true;
  });

  ipcMain.handle('wifi:list', async () => {
    if (DEMO) {
      return { ok: true, networks: [
        { ssid: 'Rețea demo', signal: 80, auth: 'WPA2-Personal', known: true, connected: true, open: false, unsupported: false },
        { ssid: 'Vecinul', signal: 55, auth: 'WPA2-Personal', known: false, connected: false, open: false, unsupported: false },
        { ssid: 'Cafenea', signal: 35, auth: 'Open', known: false, connected: false, open: true, unsupported: false },
        { ssid: 'Birou-Firma', signal: 60, auth: 'WPA2-Enterprise', known: false, connected: false, open: false, unsupported: true }
      ] };
    }
    if (IS_LINUX) {
      const r = await linux.wifiList();
      if (r.ok && !r.networks.length) debugLog.add('wifi', 'Lista goala (nmcli).');
      return r;
    }
    const [nets, prof, cur] = await Promise.all([
      runNetsh(['wlan', 'show', 'networks', 'mode=bssid']),
      runNetsh(['wlan', 'show', 'profiles']),
      runNetsh(['wlan', 'show', 'interfaces'])
    ]);
    const list = sys.parseNetworks(nets.out);
    if (!list.length) {
      const text = nets.out + ' ' + nets.err;
      debugLog.add('wifi', 'Lista goala. netsh a spus: ' + text.replace(/\s+/g, ' ').slice(0, 300));
      if (sys.isLocationError(text)) return { ok: false, reason: 'location' };
      if (/powered down|radio|turned off|disabled|dezactivat|oprit/i.test(text)) return { ok: false, reason: 'wifioff' };
      if (!nets.ok && /not running|nu rulează|no wireless|nicio interfa/i.test(text)) return { ok: false, reason: 'nowifi' };
      return { ok: true, networks: [] };
    }
    const known = new Set(sys.parseProfiles(prof.out));
    const connected = (parseWlan(cur.out) || {}).ssid || null;
    return { ok: true, networks: list.map(n => Object.assign({}, n, sys.wifiKind(n.auth), { known: known.has(n.ssid), connected: n.ssid === connected })) };
  });

  ipcMain.handle('wifi:connect', async (_e, req) => {
    const ssid = req && req.ssid, auth = req && req.auth;
    const password = req && typeof req.password === 'string' ? req.password : null;
    const bad = sys.validateWifi(ssid, password);
    if (bad) return { ok: false, error: bad };
    if (DEMO) return { ok: true, demo: true };
    if (IS_LINUX) {
      try { return await linux.wifiConnect(ssid, password, m => debugLog.add('wifi', m)); }
      catch (e) { debugLog.add('wifi', 'Eroare: ' + (e && e.message || e)); return { ok: false, error: 'Conectarea a eșuat.' }; }
    }
    let created = false;
    try {
      if (password !== null || (req && req.open)) {
        const kind = sys.wifiKind(auth);
        const tries = password === null ? 1 : (kind.variants || [0]).length;
        let added = false;
        for (let v = 0; v < tries && !added; v++) {
          const file = path.join(app.getPath('temp'), 'dd-wlan-' + Date.now() + '-' + Math.random().toString(36).slice(2) + '.xml');
          fs.writeFileSync(file, sys.buildProfileXml(ssid, password, auth, v), { encoding: 'utf8', mode: 0o600 });
          try {
            const r = await runNetsh(['wlan', 'add', 'profile', 'filename=' + file, 'user=current']);
            if (r.ok) added = true;
            else debugLog.add('wifi', 'add profile (autentificare "' + auth + '", varianta ' + (v + 1) + ' din ' + tries + '): ' + (r.out + r.err).replace(/\s+/g, ' ').slice(0, 300));
          } finally {
            try { fs.unlinkSync(file); } catch (e) { /* nu e grav */ }
          }
        }
        if (!added) return { ok: false, error: 'Windows nu a acceptat profilul rețelei. Încearcă din setările Windows și trimite-mi raportul de debug.' };
        created = true;
      }
      const c = await runNetsh(['wlan', 'connect', 'name=' + ssid, 'ssid=' + ssid]);
      if (!c.ok) {
        debugLog.add('wifi', 'connect: ' + (c.out + c.err).replace(/\s+/g, ' ').slice(0, 300));
        if (created) await runNetsh(['wlan', 'delete', 'profile', 'name=' + ssid]);
        return { ok: false, error: 'Nu m-am putut conecta la „' + ssid + '”.' };
      }
      // asteptam pana apare conexiunea (pana la ~14 secunde)
      for (let i = 0; i < 14; i++) {
        await new Promise(r => setTimeout(r, 1000));
        const cur = await runNetsh(['wlan', 'show', 'interfaces']);
        const w = parseWlan(cur.out);
        if (w.ok && w.ssid === ssid) return { ok: true };
      }
      if (created) await runNetsh(['wlan', 'delete', 'profile', 'name=' + ssid]);
      debugLog.add('wifi', 'Conectare expirata la ' + ssid);
      return { ok: false, error: 'Nu m-am putut conecta la „' + ssid + '”. Verifică parola și încearcă din nou.' };
    } catch (e) {
      debugLog.add('wifi', 'Eroare: ' + (e && e.message || e));
      return { ok: false, error: 'Conectarea a eșuat.' };
    }
  });

  // ---- poze, muzica, video: folderele standard din Windows ----
  ipcMain.handle('media:list', async (_e, kind) => {
    if (!MEDIA_KINDS.includes(kind)) return { dir: '', items: [] };
    const custom = (settings.get().mediaDirs || {})[kind];
    let dir = '';
    try { dir = app.getPath({ photos: 'pictures', music: 'music', videos: 'videos' }[kind]); } catch (e) { /* fara folder */ }
    if (custom) dir = custom;
    return { dir, custom: !!custom, items: await scanMedia(kind, dir) };
  });

  // Folderul de unde se iau pozele / muzica / video-urile (sau cel implicit din Windows).
  ipcMain.handle('media:pickDir', async (_e, kind) => {
    if (!MEDIA_KINDS.includes(kind)) return null;
    const r = await dialog.showOpenDialog(win, { title: tr('Alege folderul'), properties: ['openDirectory'] });
    if (r.canceled || !r.filePaths[0]) return null;
    settings.set({ mediaDirs: Object.assign({}, settings.get().mediaDirs, { [kind]: r.filePaths[0] }) });
    return { ok: true, dir: r.filePaths[0] };
  });

  ipcMain.handle('media:resetDir', (_e, kind) => {
    if (!MEDIA_KINDS.includes(kind)) return { ok: false };
    const dirs = Object.assign({}, settings.get().mediaDirs);
    delete dirs[kind];
    settings.set({ mediaDirs: dirs });
    return { ok: true };
  });

  ipcMain.handle('app:quit', () => app.quit());
}


// ---------- browser integrat ----------
// O fereastra separata: pagina web (WebContentsView) + deasupra o bara transparenta (cursor, tastatura).
// Focusul ramane pe bara, ca sa mearga controlerul (Gamepad API); pagina primeste intrarea prin sendInputEvent.

const BROWSER_TITLE = 'DashDeck Browser';
const BROWSER_BAR = 64;
const HOME_FILE = path.join(__dirname, 'src', 'browser', 'home.html');
let browserWin = null, browserPage = null, browserChrome = null, browserFs = false;

const browserLang = () => (settings.get().language === 'en' ? 'en' : 'ro');
const homeUrl = () => pathToFileURL(HOME_FILE).href + (browserLang() === 'en' ? '?lang=en' : '');
const fromChrome = e => !!(browserChrome && !browserChrome.webContents.isDestroyed() && e.sender === browserChrome.webContents);

function layoutBrowser() {
  if (!browserWin || browserWin.isDestroyed()) return;
  const [w, h] = browserWin.getContentSize();
  const top = browserFs ? 0 : BROWSER_BAR;
  browserPage.setBounds({ x: 0, y: top, width: w, height: Math.max(0, h - top) });
  browserChrome.setBounds({ x: 0, y: 0, width: w, height: h });
}

function browserState(extra) {
  const wc = browserPage && !browserPage.webContents.isDestroyed() ? browserPage.webContents : null;
  if (!wc) return null;
  const nh = wc.navigationHistory;
  let url = wc.getURL();
  if (url.startsWith('file:')) url = '';
  return Object.assign({
    url, title: wc.getTitle(), loading: wc.isLoading(),
    canBack: nh ? nh.canGoBack() : wc.canGoBack(), canFwd: nh ? nh.canGoForward() : wc.canGoForward(), fs: browserFs
  }, extra || {});
}
function pushBrowserState(extra) {
  const st = browserState(extra);
  if (st && browserChrome && !browserChrome.webContents.isDestroyed()) browserChrome.webContents.send('browser:state', st);
}

function openBrowser() {
  if (browserWin && !browserWin.isDestroyed()) {
    browserWin.show(); browserWin.focus(); browserChrome.webContents.focus();
    return;
  }
  const ses = session.fromPartition('persist:dashdeck-browser');
  ses.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  ses.on('will-download', e => e.preventDefault());

  browserFs = false;
  browserWin = new BrowserWindow({
    title: BROWSER_TITLE, frame: false, fullscreen: true, backgroundColor: '#000000', autoHideMenuBar: true, show: false,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
  });
  browserWin.on('page-title-updated', e => e.preventDefault());

  browserPage = new WebContentsView({ webPreferences: { session: ses, sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false, autoplayPolicy: 'no-user-gesture-required' } });
  browserChrome = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'preload-browser.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false } });
  browserChrome.setBackgroundColor('#00000000');
  browserWin.contentView.addChildView(browserPage);
  browserWin.contentView.addChildView(browserChrome);
  layoutBrowser();
  browserWin.on('resize', layoutBrowser);
  browserWin.on('enter-full-screen', layoutBrowser);

  const wc = browserPage.webContents;
  const allowed = u => blib.isAllowedUrl(u, HOME_FILE);
  wc.setWindowOpenHandler(({ url }) => { if (allowed(url)) wc.loadURL(url); return { action: 'deny' }; });
  wc.on('will-navigate', (e, url) => { if (!allowed(url)) e.preventDefault(); });
  wc.on('will-redirect', (e, url) => { if (!allowed(url)) e.preventDefault(); });
  ['did-start-loading', 'did-stop-loading', 'did-navigate', 'did-navigate-in-page', 'page-title-updated', 'did-fail-load'].forEach(ev => wc.on(ev, () => pushBrowserState()));
  wc.on('enter-html-full-screen', () => { browserFs = true; layoutBrowser(); pushBrowserState(); });
  wc.on('leave-html-full-screen', () => { browserFs = false; layoutBrowser(); pushBrowserState(); });

  wc.loadURL(homeUrl());
  browserChrome.webContents.loadFile(path.join(__dirname, 'src', 'browser', 'browser.html'));
  browserWin.once('ready-to-show', () => {
    browserWin.show(); browserWin.focus();
    focusWindowByTitle(BROWSER_TITLE);
    setTimeout(() => { if (browserChrome && !browserChrome.webContents.isDestroyed()) browserChrome.webContents.focus(); }, 150);
  });
  browserWin.on('closed', () => {
    browserWin = null; browserPage = null; browserChrome = null; browserFs = false;
    if (win && !win.isDestroyed()) {
      if (win.isMinimized()) win.restore();
      win.show(); win.focus(); focusWindowByTitle(win.getTitle());
    }
  });
}

function closeBrowser() {
  if (!browserWin || browserWin.isDestroyed()) return;
  try { browserPage.webContents.close(); } catch (e) { /* nu e grav */ }
  try { browserChrome.webContents.close(); } catch (e) { /* nu e grav */ }
  browserWin.destroy();
}

function registerBrowserIpc() {
  ipcMain.on('browser:ready', e => {
    if (!fromChrome(e)) return;
    pushBrowserState({ lang: browserLang() });
    browserChrome.webContents.focus();
  });
  ipcMain.on('browser:nav', (e, action, value) => {
    if (!fromChrome(e) || !browserPage) return;
    const wc = browserPage.webContents;
    const nh = wc.navigationHistory;
    switch (action) {
      case 'go': { const u = blib.normalizeInput(value); if (u) wc.loadURL(u); break; }
      case 'back': if (nh ? nh.canGoBack() : wc.canGoBack()) { nh ? nh.goBack() : wc.goBack(); } break;
      case 'forward': if (nh ? nh.canGoForward() : wc.canGoForward()) { nh ? nh.goForward() : wc.goForward(); } break;
      case 'reload': wc.reload(); break;
      case 'stop': wc.stop(); break;
      case 'home': wc.loadURL(homeUrl()); break;
      case 'zoom': if (Number.isFinite(value)) wc.setZoomFactor(Math.max(0.5, Math.min(2.5, value))); break;
      case 'close': closeBrowser(); break;
    }
  });
  ipcMain.on('browser:input', (e, ev) => {
    if (!fromChrome(e) || !browserPage || !ev || !Number.isFinite(ev.x) || !Number.isFinite(ev.y)) return;
    const top = browserFs ? 0 : BROWSER_BAR;
    const x = Math.round(ev.x), y = Math.round(ev.y - top);
    const wc = browserPage.webContents;
    if (ev.type === 'move') wc.sendInputEvent({ type: 'mouseMove', x, y });
    else if (ev.type === 'down') { wc.sendInputEvent({ type: 'mouseMove', x, y }); wc.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 }); }
    else if (ev.type === 'up') wc.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 });
    else if (ev.type === 'wheel' && Number.isFinite(ev.dy)) {
      wc.sendInputEvent({ type: 'mouseWheel', x, y, deltaX: Number.isFinite(ev.dx) ? ev.dx : 0, deltaY: ev.dy, hasPreciseScrollingDeltas: true, canScroll: true });
    }
  });
  ipcMain.on('browser:text', (e, text) => {
    if (!fromChrome(e) || !browserPage || typeof text !== 'string' || !text || text.length > 200) return;
    browserPage.webContents.insertText(text);
  });
  ipcMain.on('browser:key', (e, key) => {
    if (!fromChrome(e) || !browserPage || typeof key !== 'string') return;
    const kc = blib.mapKey(key);
    if (!kc) return;
    const wc = browserPage.webContents;
    wc.sendInputEvent({ type: 'keyDown', keyCode: kc });
    if (kc === 'Return') wc.sendInputEvent({ type: 'char', keyCode: '\r' });
    wc.sendInputEvent({ type: 'keyUp', keyCode: kc });
  });
}

// ---------- fereastra ----------

function createWindow() {
  win = new BrowserWindow({
    title: 'DashDeck',
    width: 1280,
    height: 720,
    minWidth: 800,
    minHeight: 480,
    fullscreen: settings.get().fullscreen,
    backgroundColor: '#0f1218',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      autoplayPolicy: 'no-user-gesture-required'
    }
  });

  win.once('ready-to-show', () => win.show());
  win.loadFile(path.join(__dirname, 'src', 'renderer', 'index.html'));

  // Launcherul nu trebuie sa deschida alte pagini.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());

  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11' || (input.alt && input.key === 'Enter')) {
      const next = !win.isFullScreen();
      win.setFullScreen(next);
      settings.set({ fullscreen: next });
      event.preventDefault();
    }
    if (process.argv.includes('--dev') && input.control && input.shift && input.key.toLowerCase() === 'i') {
      win.webContents.toggleDevTools();
    }
  });

  win.on('closed', () => { win = null; });
}

app.on('second-instance', () => {
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});

app.whenReady().then(() => {
  userData = app.getPath('userData');
  settings = createSettings(userData);
  migrateSteamKey();
  rawItems = loadCache();
  loadSteamCache();
  loadManualIcons();
  Menu.setApplicationMenu(null);

  isLaptopPromise = DEMO ? Promise.resolve(false) : (IS_LINUX ? linux.detectLaptop() : scanner.detectLaptop());
  registerIpc();
  registerBrowserIpc();
  createWindow();
  startPadWatch();
  if (!DEMO && process.platform === 'win32') { try { globalShortcut.register(FAILSAFE_KEY, onPadCombo); } catch (e) { debugLog.add('panou', 'scurtatura de rezerva: ' + e.message); } }

  // Arata imediat lista salvata, iar scanarea ruleaza in fundal.
  win.webContents.once('did-finish-load', () => { rescan(); });
});

app.on('will-quit', () => { try { globalShortcut.unregisterAll(); } catch (e) { /* nu e grav */ } stopPadWatch(); try { fs.unlinkSync(sigFile); } catch (e) { /* nu exista */ } });
app.on('window-all-closed', () => app.quit());
