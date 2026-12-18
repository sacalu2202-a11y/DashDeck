(function(){'use strict';
const mods={};
const stub={join:(...a)=>a.join('/'),basename:p=>String(p).split(/[\\/]/).pop(),dirname:p=>String(p).replace(/[\\/][^\\/]*$/,'')};
function req(n){const k=n.replace(/^.*\//,'').replace(/\.js$/,'');if(k==='fs'||k==='path')return stub;if(!mods[k])throw new Error('lipseste '+k);return mods[k];}
{const module={exports:{}};const exports=module.exports;(function(module,exports,require){
'use strict';

const CATS = ['games', 'apps', 'media', 'web', 'launchers'];

// Aplica alegerile utilizatorului (elemente ascunse sau mutate in alta categorie).
function applyOverrides(items, settings) {
  const hidden = new Set((settings && settings.hidden) || []);
  const moved = (settings && settings.moved) || {};
  const out = [];
  let hiddenCount = 0;
  for (const it of items || []) {
    if (hidden.has(it.id)) { hiddenCount++; continue; }
    const cat = CATS.includes(moved[it.id]) ? moved[it.id] : it.cat;
    out.push(cat === it.cat ? it : Object.assign({}, it, { cat }));
  }
  return { items: out, hiddenCount };
}

// Transforma lista salvata de utilizator in elemente ca cele din scanare.
// icons: { id: dataUrl } (optional), calculat separat de aplicatie.
function manualToItems(list, icons) {
  return (list || []).map(m => ({
    id: m.id, name: m.name, cat: m.cat, kind: 'manual', target: m.path,
    icon: (icons && icons[m.id]) || null
  }));
}

// Adauga campul `last` (momentul ultimei porniri) elementelor pornite din launcher.
function withRecent(items, recent) {
  if (!recent) return items;
  return items.map(i => (Number.isFinite(recent[i.id]) ? Object.assign({}, i, { last: recent[i.id] }) : i));
}

module.exports = { CATS, applyOverrides, manualToItems, withRecent };

})(module,exports,req);mods['library']=module.exports;}
{const module={exports:{}};const exports=module.exports;(function(module,exports,require){
'use strict';

// Liste de nume cunoscute. Potrivirea se face pe cuvinte intregi, fara diferenta
// intre litere mari si mici. Poti adauga aici programele tale preferate.
const LAUNCHERS = [
  'steam', 'epic games launcher', 'gog galaxy', 'ea app', 'ea desktop',
  'ubisoft connect', 'uplay', 'battle.net', 'rockstar games launcher',
  'playnite', 'heroic games launcher', 'amazon games', 'riot client', 'itch', 'xbox'
];
const WEB = [
  'chrome', 'firefox', 'microsoft edge', 'opera', 'brave', 'vivaldi',
  'tor browser', 'duckduckgo', 'zen browser', 'librewolf'
];
const MEDIA = [
  'spotify', 'vlc', 'foobar2000', 'aimp', 'winamp', 'musicbee', 'itunes',
  'groove music', 'windows media player', 'media player', 'tidal', 'deezer',
  'youtube music', 'mpv', 'kodi', 'plex', 'potplayer', 'mediamonkey', 'clementine'
];

const JUNK = [
  'uninstall', 'dezinstal', 'readme', 'read me', 'license', 'licenta',
  'release notes', 'documentation', 'documentatie', 'user guide', 'manual',
  'changelog', 'website', 'visit ', 'redistributable', 'vc_redist',
  'installer', 'setup', 'repair', 'crash reporter'
];

function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function makeRe(list) {
  return new RegExp('(^|[^a-z0-9])(' + list.map(esc).join('|') + ')([^a-z0-9]|$)', 'i');
}

const RE_LAUNCHERS = makeRe(LAUNCHERS);
const RE_WEB = makeRe(WEB);
const RE_MEDIA = makeRe(MEDIA);

function isJunk(name) {
  const n = String(name || '').toLowerCase();
  return JUNK.some(j => n.includes(j));
}

// Intoarce una dintre: 'launchers', 'web', 'media', 'apps'.
// Jocurile din Steam si Epic sunt puse direct in 'games' de scanner.
function categorize(name, target) {
  const text = String(name || '') + ' ' + String(target ? require('path').basename(String(target)) : '');
  if (RE_LAUNCHERS.test(text)) return 'launchers';
  if (RE_WEB.test(text)) return 'web';
  if (RE_MEDIA.test(text)) return 'media';
  return 'apps';
}

module.exports = { categorize, isJunk };

})(module,exports,req);mods['categorize']=module.exports;}
{const module={exports:{}};const exports=module.exports;(function(module,exports,require){
'use strict';

// Paleta de culori in stil Material You.
// Se foloseste biblioteca oficiala @material/material-color-utilities.
// Daca nu poate fi incarcata, se foloseste o paleta aproximativa calculata aici.

function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

function toHex(r, g, b) {
  return '#' + [r, g, b].map(v => ('0' + Math.round(clamp(v, 0, 255)).toString(16)).slice(-2)).join('');
}

function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const a = s * Math.min(l, 1 - l);
  const f = n => {
    const k = (n + h / 30) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)));
  };
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

function rgbToHue(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) {
    if (mx === r) h = ((g - b) / d) % 6;
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  h *= 60;
  return h < 0 ? h + 360 : h;
}

function hsl(h, s, l) {
  const c = hslToRgb(h, s, l);
  return toHex(c[0], c[1], c[2]);
}

function fallbackPalette(seed, mode) {
  const h = rgbToHue(seed[0], seed[1], seed[2]);
  if (mode === 'light') {
    return {
      engine: 'fallback',
      pri: hsl(h, .62, .38), onPri: '#ffffff',
      pc: hsl(h, .85, .90), onPc: hsl(h, .70, .15),
      sec: hsl(h + 18, .28, .38), ter: hsl(h + 60, .35, .38),
      surf: hsl(h, .30, .97), on: hsl(h, .12, .10),
      surfVar: hsl(h, .25, .90), onVar: hsl(h, .12, .28), outline: hsl(h, .08, .50)
    };
  }
  return {
    engine: 'fallback',
    pri: hsl(h, .88, .78), onPri: hsl(h, .70, .18),
    pc: hsl(h, .45, .30), onPc: hsl(h, .80, .90),
    sec: hsl(h + 18, .30, .76), ter: hsl(h + 60, .40, .78),
    surf: hsl(h, .16, .09), on: hsl(h, .08, .90),
    surfVar: hsl(h, .14, .22), onVar: hsl(h, .10, .78), outline: hsl(h, .08, .58)
  };
}

const KEYS = ['pri', 'onPri', 'pc', 'onPc', 'sec', 'ter', 'surf', 'on', 'surfVar', 'onVar', 'outline'];

// loadMcu: functie care intoarce (promisiune cu) modulul material-color-utilities.
async function buildPalette(seed, mode, loadMcu) {
  mode = mode === 'light' ? 'light' : 'dark';
  if (loadMcu) {
    try {
      const M = await loadMcu();
      const theme = M.themeFromSourceColor(M.argbFromRgb(seed[0], seed[1], seed[2]));
      const s = mode === 'light' ? theme.schemes.light : theme.schemes.dark;
      const f = M.hexFromArgb;
      const pal = {
        engine: 'material',
        pri: f(s.primary), onPri: f(s.onPrimary),
        pc: f(s.primaryContainer), onPc: f(s.onPrimaryContainer),
        sec: f(s.secondary), ter: f(s.tertiary),
        surf: f(s.surface), on: f(s.onSurface),
        surfVar: f(s.surfaceVariant), onVar: f(s.onSurfaceVariant), outline: f(s.outline)
      };
      if (KEYS.every(k => /^#[0-9a-f]{6}$/i.test(pal[k]))) return pal;
    } catch (e) { /* trecem la paleta de rezerva */ }
  }
  return fallbackPalette(seed, mode);
}

module.exports = { buildPalette, fallbackPalette, KEYS };

})(module,exports,req);mods['palette']=module.exports;}
{const module={exports:{}};const exports=module.exports;(function(module,exports,require){
'use strict';
const fs = require('fs');
const path = require('path');
const { CATS } = require('./library');

// Dupa cate secunde fara activitate porneste ecranul de repaus (0 = oprit).
const SAVER_OPTIONS = [0, 15, 30, 60, 300, 600];

const DEFAULTS = {
  fullscreen: true,
  sound: true,
  mode: 'dark',
  seed: null,        // [r, g, b] extras din imaginea de fundal
  background: null,  // numele fisierului copiat in folderul aplicatiei
  hidden: [],
  moved: {},
  manual: [],        // jocuri/programe adaugate de utilizator: { id, name, path, cat }
  recent: {},        // id -> momentul ultimei porniri (ms), maxim 40
  autostart: false,  // porneste odata cu Windows
  firstRunDone: false, // asistentul de prima pornire a fost parcurs
  waves: true,         // valuri animate in fundal
  last: null,          // ultima categorie si ultimul element deschise: { cat, key }
  debug: false,        // arata sectiunea de debug in Setari
  fps: false,          // contor FPS in colt
  welcomeScreen: true, // ecran de bun venit la fiecare pornire
  saverSecs: 300,      // ecran de repaus dupa atatea secunde (0 = oprit)
  covers: {},          // coperti personalizate: { idElement: 'cover-xxxx.jpg' }
  mediaDirs: {},       // foldere proprii pentru poze/muzica/video: { photos, music, videos }
  language: '',        // limba interfetei: 'ro' | 'en' (gol = se alege la prima pornire)
  themeColor: 'auto',  // culoarea temei: 'auto' (poza sau luna) sau '#rrggbb'
  animations: 'full',  // 'full' | 'reduced' | 'off'
  returnAfterGame: true, // cand se inchide jocul pornit din launcher, launcherul revine in fata
  overlayEnabled: true, // panou in joc (combinatie de butoane)
  overlayMode: 'overlay', // 'overlay' = suprapus peste joc | 'launcher' = aduce launcherul in fata
  notes: [],           // notite text: [{ id, text, ts }]
  uiScale: 1,          // marimea interfetei: 0.85 | 1 | 1.15 | 1.3 | 1.5
  safeMargin: 0,       // margine de siguranta pentru TV, in procente: 0 | 2 | 4 | 6
  theme: 'v3',         // aspect: 'v3' | 'v4' | 'v5'
  padStyle: 'ps',      // simboluri butoane: 'auto' | 'ps' | 'xbox'
  steamEnabled: false, // integrare Steam (biblioteca completa prin Web API)
  steamApiKey: '',     // cheia Steam Web API (32 caractere hex) sau gol
  steamId: '',         // SteamID64 (17 cifre) sau gol
  steamKeyEnc: '',     // cheia Steam criptata cu Windows (base64); cheia in clar nu se mai pastreaza
  steamKeyHint: ''     // ultimele 4 caractere ale cheii, doar pentru afisare
};

function sanitize(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  if (typeof raw.fullscreen === 'boolean') out.fullscreen = raw.fullscreen;
  if (typeof raw.sound === 'boolean') out.sound = raw.sound;
  if (raw.mode === 'dark' || raw.mode === 'light') out.mode = raw.mode;
  if (Array.isArray(raw.seed) && raw.seed.length === 3 && raw.seed.every(v => Number.isInteger(v) && v >= 0 && v <= 255)) {
    out.seed = raw.seed;
  }
  if (typeof raw.background === 'string' && /^background\.(jpg|jpeg|png)$/.test(raw.background)) {
    out.background = raw.background;
  }
  if (Array.isArray(raw.hidden)) out.hidden = raw.hidden.filter(x => typeof x === 'string');
  if (raw.moved && typeof raw.moved === 'object') {
    out.moved = {};
    for (const k of Object.keys(raw.moved)) {
      if (CATS.includes(raw.moved[k])) out.moved[k] = raw.moved[k];
    }
  }
  if (typeof raw.autostart === 'boolean') out.autostart = raw.autostart;
  if (typeof raw.firstRunDone === 'boolean') out.firstRunDone = raw.firstRunDone;
  if (typeof raw.waves === 'boolean') out.waves = raw.waves;
  if (raw.last && typeof raw.last === 'object' && typeof raw.last.cat === 'string' && raw.last.cat.length <= 40 && typeof raw.last.key === 'string' && raw.last.key.length <= 300) {
    out.last = { cat: raw.last.cat, key: raw.last.key };
  }
  if (typeof raw.debug === 'boolean') out.debug = raw.debug;
  if (typeof raw.fps === 'boolean') out.fps = raw.fps;
  if (typeof raw.welcomeScreen === 'boolean') out.welcomeScreen = raw.welcomeScreen;
  if (SAVER_OPTIONS.includes(raw.saverSecs)) out.saverSecs = raw.saverSecs;
  if (raw.covers && typeof raw.covers === 'object' && !Array.isArray(raw.covers)) {
    out.covers = {};
    for (const k of Object.keys(raw.covers).slice(0, 2000)) {
      if (typeof raw.covers[k] === 'string' && /^cover-[0-9a-f]{12}-\d+\.(jpg|jpeg|png|webp)$/.test(raw.covers[k])) out.covers[k] = raw.covers[k];
    }
  }
  if (raw.mediaDirs && typeof raw.mediaDirs === 'object' && !Array.isArray(raw.mediaDirs)) {
    out.mediaDirs = {};
    for (const k of ['photos', 'music', 'videos']) {
      const v = raw.mediaDirs[k];
      if (typeof v === 'string' && v.length > 0 && v.length < 400) out.mediaDirs[k] = v;
    }
  }
  if (raw.language === 'ro' || raw.language === 'en') out.language = raw.language;
  if (raw.themeColor === 'auto' || (typeof raw.themeColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.themeColor))) out.themeColor = raw.themeColor;
  if (['auto', 'ps', 'xbox'].includes(raw.padStyle)) out.padStyle = raw.padStyle;
  if (['full', 'reduced', 'off'].includes(raw.animations)) out.animations = raw.animations;
  if (typeof raw.returnAfterGame === 'boolean') out.returnAfterGame = raw.returnAfterGame;
  if (typeof raw.overlayEnabled === 'boolean') out.overlayEnabled = raw.overlayEnabled;
  if (['overlay', 'launcher'].includes(raw.overlayMode)) out.overlayMode = raw.overlayMode;
  if (Array.isArray(raw.notes)) {
    out.notes = raw.notes
      .filter(n => n && typeof n.text === 'string' && n.text.trim() && typeof n.id === 'string' && /^n[0-9a-z]{3,16}$/.test(n.id))
      .slice(0, 50)
      .map(n => ({ id: n.id, text: n.text.slice(0, 400), ts: Number.isFinite(n.ts) ? n.ts : 0 }));
  }
  if ([0.85, 1, 1.15, 1.3, 1.5].includes(raw.uiScale)) out.uiScale = raw.uiScale;
  if ([0, 2, 4, 6].includes(raw.safeMargin)) out.safeMargin = raw.safeMargin;
  if (['v3', 'v4', 'v5', 'material', 'glass'].includes(raw.theme)) out.theme = raw.theme;
  if (typeof raw.steamEnabled === 'boolean') out.steamEnabled = raw.steamEnabled;
  if (typeof raw.steamApiKey === 'string' && /^([0-9a-fA-F]{32})?$/.test(raw.steamApiKey)) out.steamApiKey = raw.steamApiKey;
  if (typeof raw.steamKeyEnc === 'string' && /^[A-Za-z0-9+/=]{0,1500}$/.test(raw.steamKeyEnc)) out.steamKeyEnc = raw.steamKeyEnc;
  if (typeof raw.steamKeyHint === 'string' && /^[0-9a-fA-F]{0,4}$/.test(raw.steamKeyHint)) out.steamKeyHint = raw.steamKeyHint;
  if (typeof raw.steamId === 'string' && /^(\d{17})?$/.test(raw.steamId)) out.steamId = raw.steamId;
  if (raw.recent && typeof raw.recent === 'object' && !Array.isArray(raw.recent)) {
    out.recent = {};
    Object.keys(raw.recent)
      .filter(k => k.length <= 120 && Number.isFinite(raw.recent[k]))
      .sort((a, b) => raw.recent[b] - raw.recent[a])
      .slice(0, 40)
      .forEach(k => { out.recent[k] = raw.recent[k]; });
  }
  if (Array.isArray(raw.manual)) {
    out.manual = raw.manual
      .filter(m => m && typeof m === 'object' &&
        typeof m.id === 'string' && /^manual:[0-9a-f]{12}$/.test(m.id) &&
        typeof m.name === 'string' && m.name.trim() && m.name.length <= 100 &&
        typeof m.path === 'string' && m.path.length < 500 && (/\.(exe|lnk)$/i.test(m.path) || /^\/[^\0]+$/.test(m.path)) &&
        CATS.includes(m.cat))
      .slice(0, 500)
      .map(m => ({ id: m.id, name: m.name.trim(), path: m.path, cat: m.cat }));
  }
  return out;
}

// Setarile pe care le primeste interfata: fara cheia Steam (nici in clar, nici criptata).
function publicSettings(d) {
  const out = Object.assign({}, d);
  out.steamKeySet = !!(d.steamApiKey || d.steamKeyEnc);
  out.steamKeyHint = d.steamApiKey ? d.steamApiKey.slice(-4) : (d.steamKeyHint || '');
  out.steamKeyEncrypted = !!d.steamKeyEnc;
  delete out.steamApiKey;
  delete out.steamKeyEnc;
  return out;
}

function createSettings(dir) {
  const file = path.join(dir, 'settings.json');
  let data = Object.assign({}, DEFAULTS);
  try {
    data = Object.assign(data, sanitize(JSON.parse(fs.readFileSync(file, 'utf8'))));
  } catch (e) { /* prima pornire sau fisier stricat: raman valorile implicite */ }

  function save() {
    try {
      fs.mkdirSync(dir, { recursive: true });
      const tmp = file + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
      fs.renameSync(tmp, file);
    } catch (e) {
      console.error('Nu am putut salva setarile:', e.message);
    }
  }

  return {
    get: () => data,
    set(patch) { Object.assign(data, patch); save(); }
  };
}

module.exports = { createSettings, DEFAULTS, sanitize, SAVER_OPTIONS, publicSettings };

})(module,exports,req);mods['settings']=module.exports;}
window.__xlib=mods;})();