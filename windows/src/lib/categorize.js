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
