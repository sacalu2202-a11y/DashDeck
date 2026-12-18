'use strict';
// Functii de sistem pentru meniul rapid: tastele de volum/media si starea retelei WiFi.

// Codurile tastelor multimedia din Windows (VK_*).
const MEDIA_KEYS = {
  volup: 175, voldown: 174, mute: 173,
  playpause: 179, next: 176, prev: 177
};
const VOLUME_STEP_PRESSES = 5; // o apasare = ~2%, deci 5 = ~10%

// Comanda PowerShell care trimite tasta (de cateva ori pentru volum).
function keyCommand(action) {
  const code = MEDIA_KEYS[action];
  if (!code) return null;
  const n = (action === 'volup' || action === 'voldown') ? VOLUME_STEP_PRESSES : 1;
  return '$s = New-Object -ComObject WScript.Shell; 1..' + n + ' | ForEach-Object { $s.SendKeys([char]' + code + ') }';
}

// Citeste iesirea comenzii `netsh wlan show interfaces` (merge si pe Windows in romana).
function parseWlan(text) {
  if (typeof text !== 'string') return { ok: false };
  const state = /^\s*(?:State|Stare)\s*:\s*(.+)$/im.exec(text);
  const ssid = /^\s*SSID\s*:\s*(.+)$/im.exec(text);
  const sig = /^\s*(?:Signal|Semnal)\s*:\s*(\d{1,3})\s*%/im.exec(text);
  if (!ssid) return { ok: false };
  const st = state ? state[1].trim().toLowerCase() : '';
  if (st && !/^(connected|conectat)/.test(st)) return { ok: false };
  return { ok: true, ssid: ssid[1].trim().slice(0, 60), signal: sig ? Math.min(100, Number(sig[1])) : null };
}


// ---------- starea retelei (pentru iconita din bara de sus) ----------

const VIRTUAL_IFACE = /loopback|vethernet|vmware|virtualbox|vbox|hyper-v|wsl|bluetooth|tailscale|zerotier|vpn|\btap\b|\btun\b|docker|npcap|waydroid|virbr|\bbr-|lxc|lxd|veth/i;

// ifaces = rezultatul os.networkInterfaces(); wlan = parseWlan(...); internet = true/false
function classifyNetwork(ifaces, wlan, internet) {
  if (wlan && wlan.ok) {
    return { type: 'wifi', ssid: wlan.ssid, signal: wlan.signal, internet: !!internet };
  }
  const names = Object.keys(ifaces || {});
  const wired = names.some(n => !VIRTUAL_IFACE.test(n) && (ifaces[n] || []).some(a =>
    a && a.family === 'IPv4' && !a.internal && !/^169\.254\./.test(a.address)));
  if (wired) return { type: 'lan', ssid: null, signal: null, internet: !!internet };
  return { type: 'none', ssid: null, signal: null, internet: false };
}

// ---------- retele WiFi: lista, profile, conectare ----------

const COLON = '\\s*:\\s*';

// Iesirea `netsh wlan show networks mode=bssid` (engleza sau romana).
function parseNetworks(text) {
  if (typeof text !== 'string') return [];
  const blocks = text.split(/^\s*SSID\s+\d+\s*:/im).slice(1);
  const byName = new Map();
  for (const b of blocks) {
    const lines = b.split(/\r?\n/);
    const ssid = (lines[0] || '').trim();
    if (!ssid) continue;
    const auth = (new RegExp('^\\s*(?:Authentication|Autentificare)' + COLON + '(.+)$', 'im').exec(b) || [])[1];
    let signal = 0;
    const re = new RegExp('^\\s*(?:Signal|Semnal)' + COLON + '(\\d{1,3})\\s*%', 'gim');
    let m;
    while ((m = re.exec(b))) signal = Math.max(signal, Math.min(100, Number(m[1])));
    const cur = byName.get(ssid);
    if (!cur || signal > cur.signal) byName.set(ssid, { ssid: ssid.slice(0, 60), signal, auth: (auth || '').trim() });
  }
  return Array.from(byName.values()).sort((a, b) => b.signal - a.signal);
}

// Iesirea `netsh wlan show profiles`: numele retelelor salvate in Windows.
function parseProfiles(text) {
  if (typeof text !== 'string') return [];
  const out = [];
  const re = /^\s*(?:All User Profile|User Profile|Profil[^:\n]*)\s*:\s*(.+)$/gim;
  let m;
  while ((m = re.exec(text))) out.push(m[1].trim());
  return out;
}

// Ce fel de retea e, dupa textul de autentificare din netsh. `variants` = profilele de incercat, pe rand
// (Windows respinge unele combinatii in functie de ruter, deci avem alternative).
const V = (authentication, encryption, transition) => ({ authentication, encryption, transition: transition === undefined ? null : transition });

function wifiKind(auth) {
  const a = String(auth || '');
  if (/enterprise|802\.1x|radius/i.test(a)) return { unsupported: true, open: false };
  if (/^(open|deschis)/i.test(a)) return { unsupported: false, open: true };
  if (/WPA3/i.test(a)) {
    return { unsupported: false, open: false, authentication: 'WPA3SAE', encryption: 'AES', variants: [V('WPA3SAE', 'AES', true), V('WPA3SAE', 'AES', false), V('WPA2PSK', 'AES')] };
  }
  if (/^WPA-/i.test(a)) {
    return { unsupported: false, open: false, authentication: 'WPAPSK', encryption: 'TKIP', variants: [V('WPAPSK', 'TKIP'), V('WPA2PSK', 'AES')] };
  }
  return { unsupported: false, open: false, authentication: 'WPA2PSK', encryption: 'AES', variants: [V('WPA2PSK', 'AES'), V('WPA3SAE', 'AES', true)] };
}

const xmlEscape = str => String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));

// Profil WLAN pentru `netsh wlan add profile`. password = null pentru retele deschise.
// variant = a cata varianta din wifiKind(auth).variants (0 = prima).
function buildProfileXml(ssid, password, auth, variant) {
  const k = wifiKind(auth);
  const name = xmlEscape(ssid);
  const open = k.open || password === null;
  let authEnc;
  if (open) {
    authEnc = '<authentication>open</authentication><encryption>none</encryption><useOneX>false</useOneX>';
  } else {
    const v = (k.variants || [V('WPA2PSK', 'AES')])[variant || 0] || V('WPA2PSK', 'AES');
    authEnc = '<authentication>' + v.authentication + '</authentication><encryption>' + v.encryption + '</encryption><useOneX>false</useOneX>' +
      (v.transition === null ? '' : '<transitionMode xmlns="http://www.microsoft.com/networking/WLAN/profile/v4">' + v.transition + '</transitionMode>');
  }
  const key = open ? '' : '<sharedKey><keyType>passphrase</keyType><protected>false</protected><keyMaterial>' + xmlEscape(password) + '</keyMaterial></sharedKey>';
  return '<?xml version="1.0"?>\n<WLANProfile xmlns="http://www.microsoft.com/networking/WLAN/profile/v1">' +
    '<name>' + name + '</name><SSIDConfig><SSID><name>' + name + '</name></SSID></SSIDConfig>' +
    '<connectionType>ESS</connectionType><connectionMode>auto</connectionMode>' +
    '<MSM><security><authEncryption>' + authEnc + '</authEncryption>' + key + '</security></MSM></WLANProfile>';
}

// Verificari inainte sa trimitem ceva catre Windows. Intoarce textul erorii sau ''.
function validateWifi(ssid, password) {
  if (typeof ssid !== 'string' || !ssid || Buffer.byteLength(ssid, 'utf8') > 32 || /[\u0000-\u001f]/.test(ssid)) return 'Numele rețelei nu este valid.';
  if (password !== null && password !== undefined) {
    if (typeof password !== 'string' || password.length < 8 || password.length > 63) return 'Parola trebuie să aibă între 8 și 63 de caractere.';
    if (/[\u0000-\u001f]/.test(password)) return 'Parola conține caractere nepermise.';
  }
  return '';
}

// Windows 11 cere servicii de localizare pornite pentru scanarea retelelor.
function isLocationError(text) {
  return /location|locaț|locat|permission|permis/i.test(String(text || ''));
}

module.exports = { MEDIA_KEYS, keyCommand, parseWlan, classifyNetwork, parseNetworks, parseProfiles, wifiKind, buildProfileXml, validateWifi, isLocationError };
