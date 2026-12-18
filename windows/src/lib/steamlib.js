'use strict';
// Biblioteca completa Steam, prin Web API (cheie + SteamID64). Cheia nu apare in nicio eroare sau jurnal.

const API = 'https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/';
const KEY_RE = /^[0-9a-fA-F]{32}$/;
const ID_RE = /^\d{17}$/;
const MAX_GAMES = 3000;

function ownedUrl(key, id) {
  return API + '?key=' + key + '&steamid=' + id + '&include_appinfo=1&include_played_free_games=1&format=json';
}

// fetchFn(url) -> Promise<{ status, json() }>. Intoarce { ok, games } sau { ok:false, reason }.
// reason: 'config' | 'badkey' | 'rate' | 'http' | 'network' | 'format' | 'private'
async function fetchOwned(fetchFn, key, id) {
  if (!KEY_RE.test(key || '') || !ID_RE.test(id || '')) return { ok: false, reason: 'config' };
  let res;
  try { res = await fetchFn(ownedUrl(key, id)); } catch (e) { return { ok: false, reason: 'network' }; }
  if (!res) return { ok: false, reason: 'network' };
  if (res.status === 401 || res.status === 403) return { ok: false, reason: 'badkey' };
  if (res.status === 429) return { ok: false, reason: 'rate' };
  if (res.status < 200 || res.status >= 300) return { ok: false, reason: 'http', status: res.status };
  let body;
  try { body = await res.json(); } catch (e) { return { ok: false, reason: 'format' }; }
  const r = body && body.response;
  if (!r || typeof r !== 'object') return { ok: false, reason: 'format' };
  // Profil privat (sau fara jocuri): raspunsul vine fara lista de jocuri.
  if (!Array.isArray(r.games)) return { ok: false, reason: 'private' };
  const games = [];
  for (const g of r.games) {
    if (!g || !Number.isInteger(g.appid) || g.appid <= 0 || typeof g.name !== 'string' || !g.name.trim()) continue;
    games.push({
      appid: g.appid,
      name: g.name.trim().slice(0, 120),
      minutes: Number.isFinite(g.playtime_forever) ? g.playtime_forever : 0,
      last: Number.isFinite(g.rtime_last_played) ? g.rtime_last_played : 0
    });
    if (games.length >= MAX_GAMES) break;
  }
  return { ok: true, games };
}

// Jocurile din cont care NU sunt instalate, ca elemente pentru launcher.
// installed = multime de appid-uri (numere sau texte) gasite pe disc.
function toItems(games, installed) {
  const have = new Set(Array.from(installed || [], x => String(x)));
  return (games || [])
    .filter(g => !have.has(String(g.appid)))
    .sort((a, b) => a.name.localeCompare(b.name, 'ro'))
    .map(g => ({
      id: 'steamlib:' + g.appid, name: g.name, cat: 'steamlib', kind: 'steamlib',
      appid: String(g.appid), minutes: g.minutes || 0, lastPlayed: g.last || 0
    }));
}

// Mesaj pentru om, dupa motivul esecului.
function reasonText(reason) {
  switch (reason) {
    case 'config': return 'Lipsește cheia API sau ID-ul Steam (Setări → Integrare Steam).';
    case 'badkey': return 'Steam a refuzat cheia API. Verific-o sau fă una nouă pe steamcommunity.com/dev/apikey.';
    case 'rate': return 'Steam cere o pauză. Încearcă din nou peste câteva minute.';
    case 'private': return 'Nu văd jocurile. În Steam, profilul → Confidențialitate → „Detalii jocuri” trebuie să fie Public.';
    case 'network': return 'Nu am putut contacta Steam. Verifică internetul.';
    default: return 'Steam a răspuns neașteptat. Încearcă din nou mai târziu.';
  }
}

// Ore jucate, scrise scurt.
function playtimeText(minutes) {
  if (!minutes) return 'Nejucat';
  if (minutes < 60) return minutes + ' min jucate';
  const h = minutes / 60;
  return (h < 10 ? h.toFixed(1).replace(/\.0$/, '') : Math.round(h)) + ' h jucate';
}

module.exports = { ownedUrl, fetchOwned, toItems, reasonText, playtimeText, KEY_RE, ID_RE };
