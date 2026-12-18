'use strict';
// Fisierele .desktop din Linux (lista de aplicatii din meniu): citire, filtrare, categorie.
// Doar functii pure, testate in run-tests.js. Specificatia: freedesktop.org "Desktop Entry".

// Valorile pot avea \s \n \t \r \\ scrise cu bara inversa.
const ESC = { s: ' ', n: '\n', t: '\t', r: '\r', '\\': '\\' };
function unescapeValue(v) {
  return String(v).replace(/\\(.)/g, (m, c) => (ESC[c] !== undefined ? ESC[c] : m));
}

// Intoarce cheile din grupul [Desktop Entry] (celelalte grupuri, de ex. [Desktop Action ...], se ignora).
function parseDesktop(text) {
  const out = {};
  let inMain = false;
  for (const raw of String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('[')) { inMain = line === '[Desktop Entry]'; continue; }
    if (!inMain) continue;
    const i = line.indexOf('=');
    if (i <= 0) continue;
    const key = line.slice(0, i).trim();
    if (!(key in out)) out[key] = line.slice(i + 1).trim();
  }
  return out;
}

// Valoarea tradusa (Name[ro_RO], Name[ro], apoi Name).
function localized(entry, key, lang) {
  const l = String(lang || '').replace(/\..*$/, '');
  const short = l.split(/[_@]/)[0];
  for (const k of [l && key + '[' + l + ']', short && key + '[' + short + ']', key]) {
    if (k && entry[k] !== undefined && entry[k] !== '') return unescapeValue(entry[k]);
  }
  return '';
}

const list = v => String(v || '').split(';').map(s => s.trim()).filter(Boolean);
const isTrue = v => /^(true|1)$/i.test(String(v || '').trim());

// Imparte linia Exec in argumente, ca un shell simplu (ghilimele duble, bara inversa).
// Codurile %f %u %F %U etc. se scot; %% devine %; %c = numele, %k = fisierul (aici scoase).
function splitExec(exec) {
  const args = [];
  let cur = '', inQ = false, has = false;
  const s = String(exec || '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQ) {
      if (c === '\\' && i + 1 < s.length && '"`$\\'.includes(s[i + 1])) { cur += s[++i]; continue; }
      if (c === '"') { inQ = false; continue; }
      cur += c;
    } else if (c === '"') { inQ = true; has = true; }
    else if (c === ' ' || c === '\t') { if (has || cur) { args.push(cur); cur = ''; has = false; } }
    else if (c === '\\' && i + 1 < s.length) { cur += s[++i]; has = true; }
    else { cur += c; has = true; }
  }
  if (has || cur) args.push(cur);
  return args
    .filter(a => !/^%[fFuUdDnNickvm]$/.test(a))
    .map(a => a.replace(/%[fFuUdDnNickvm]/g, '').replace(/%%/g, '%'))
    .filter(a => a !== '');
}

// Panouri de setari, protectoare de ecran si altele care nu au ce cauta intr-un launcher de TV.
const NOISE_CATS = ['X-Cinnamon-Settings-Panel', 'X-GNOME-Settings-Panel', 'X-XFCE-SettingsDialog', 'X-KDE-settings', 'Screensaver', 'ConsoleOnly', 'X-LXQt-Settings'];
const NOISE_NAMES = /^(cinnamon-settings|cinnamon-|nemo-|mintwelcome|mintsources|mintdrivers|mintupdate-|software-properties|org\.gnome\.Settings|gnome-|xdg-|debian-|im-config|ibus|fcitx|nm-connection-editor|blueman-adapters|onboard-settings|dashdeck|xmb-launcher)/i;

// entry: rezultatul parseDesktop; id: numele fisierului (ex. firefox.desktop).
// opts: { desktops: ['X-Cinnamon'], lang: 'ro_RO', exists(path) -> bool, which(cmd) -> bool }
// Intoarce null daca aplicatia nu trebuie aratata, altfel { name, icon, exec, categories, steamAppid }.
function desktopInfo(entry, id, opts) {
  opts = opts || {};
  if (!entry || entry.Type !== 'Application') return null;
  if (isTrue(entry.NoDisplay) || isTrue(entry.Hidden) || isTrue(entry.Terminal)) return null;
  const desks = (opts.desktops || []).map(d => d.toLowerCase());
  const only = list(entry.OnlyShowIn).map(d => d.toLowerCase());
  const not = list(entry.NotShowIn).map(d => d.toLowerCase());
  if (only.length && !only.some(d => desks.includes(d))) return null;
  if (not.some(d => desks.includes(d))) return null;
  const name = localized(entry, 'Name', opts.lang);
  const exec = entry.Exec ? unescapeValue(entry.Exec) : '';
  if (!name || !exec) return null;
  if (entry.TryExec && opts.which && !opts.which(unescapeValue(entry.TryExec))) return null;
  const categories = list(entry.Categories);
  if (categories.some(c => NOISE_CATS.includes(c))) return null;
  if (NOISE_NAMES.test(String(id || ''))) return null;
  // Setari pure (fara alta categorie principala): nu le aratam.
  const MAIN = ['AudioVideo', 'Audio', 'Video', 'Development', 'Education', 'Game', 'Graphics', 'Network', 'Office', 'Science', 'Utility'];
  if (categories.includes('Settings') && !categories.some(c => MAIN.includes(c))) return null;
  const m = /steam:\/\/rungameid\/(\d+)/.exec(exec);
  return {
    name: name.slice(0, 100),
    icon: entry.Icon ? unescapeValue(entry.Icon) : '',
    exec,
    categories,
    steamAppid: m ? m[1] : null
  };
}

// Categoria DashDeck dupa Categories= din fisier; null = decide categorize() dupa nume.
function catFromCategories(categories) {
  const c = new Set(categories || []);
  if (c.has('Game')) return 'games';
  if (c.has('WebBrowser')) return 'web';
  if (c.has('AudioVideo') || c.has('Audio') || c.has('Video') || c.has('Player')) return 'media';
  return null;
}

module.exports = { parseDesktop, localized, splitExec, desktopInfo, catFromCategories, unescapeValue };
