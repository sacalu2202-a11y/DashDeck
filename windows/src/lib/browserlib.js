'use strict';
// Functii pure pentru browserul integrat (testabile fara Electron).

const SEARCH = 'https://duckduckgo.com/?q=';

// Transforma ce scrie utilizatorul in adresa de deschis: adresa, sau cautare pe web.
function normalizeInput(text) {
  const t = String(text == null ? '' : text).trim();
  if (!t) return '';
  if (/^https?:\/\/\S+$/i.test(t)) return t;
  if (/^(localhost|\d{1,3}(\.\d{1,3}){3})(:\d{1,5})?([\/?#]\S*)?$/i.test(t)) return 'http://' + t;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(:\d{1,5})?([\/?#]\S*)?$/i.test(t)) return 'https://' + t;
  return SEARCH + encodeURIComponent(t);
}

// Browserul deschide doar pagini web si propria pagina de start.
function isAllowedUrl(u, homePath) {
  let x;
  try { x = new URL(u); } catch (e) { return false; }
  if (x.protocol === 'http:' || x.protocol === 'https:') return true;
  if (x.protocol === 'file:' && homePath) {
    try { return decodeURIComponent(x.pathname).replace(/^\/([A-Za-z]:)/, '$1').replace(/\\/g, '/').toLowerCase() === String(homePath).replace(/\\/g, '/').toLowerCase(); } catch (e) { return false; }
  }
  return false;
}

// Tastele din DOM -> numele cerute de Electron pentru sendInputEvent.
const KEYMAP = {
  Enter: 'Return', Backspace: 'Backspace', Tab: 'Tab', Escape: 'Escape', Delete: 'Delete',
  ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
  PageUp: 'PageUp', PageDown: 'PageDown', Home: 'Home', End: 'End', ' ': 'Space'
};
const mapKey = k => KEYMAP[k] || null;

module.exports = { normalizeInput, isAllowedUrl, mapKey, SEARCH };
