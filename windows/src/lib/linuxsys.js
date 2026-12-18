'use strict';
// Linux: citirea iesirii comenzilor de sistem (nmcli, wpctl, wmctrl, /sys) si alte functii pure.
// Fara Electron si fara comenzi rulate aici, ca sa se poata testa oriunde (run-tests.js).
const path = require('path');

// `nmcli -t` desparte campurile cu ":" si scrie ":" din valori ca "\:" (si "\" ca "\\").
function splitTerse(line) {
  const out = [];
  let cur = '';
  const s = String(line || '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\\' && i + 1 < s.length) { cur += s[++i]; continue; }
    if (c === ':') { out.push(cur); cur = ''; continue; }
    cur += c;
  }
  out.push(cur);
  return out;
}

// Tipul retelei dupa campul SECURITY din nmcli ("", "--", "WPA2", "WPA1 WPA2", "WPA3", "802.1X").
function nmWifiKind(security) {
  const s = String(security || '').trim();
  if (/802\.1X|EAP|enterprise/i.test(s)) return { unsupported: true, open: false };
  if (!s || s === '--') return { unsupported: false, open: true };
  return { unsupported: false, open: false };
}

// Textul de autentificare aratat in interfata (acelasi stil ca pe Windows).
function nmAuthLabel(security) {
  const s = String(security || '').trim();
  if (!s || s === '--') return 'Open';
  if (/802\.1X/i.test(s)) return 'WPA2-Enterprise';
  if (/WPA3/i.test(s)) return 'WPA3-Personal';
  if (/WPA2/i.test(s)) return 'WPA2-Personal';
  if (/WPA/i.test(s)) return 'WPA-Personal';
  if (/WEP/i.test(s)) return 'WEP';
  return s.slice(0, 30);
}

// `nmcli -t -f IN-USE,SSID,SIGNAL,SECURITY dev wifi list` -> retele unice, cea mai buna antena, sortate dupa semnal.
function parseNmcliWifi(text) {
  const byName = new Map();
  for (const line of String(text || '').split(/\r?\n/)) {
    if (!line.trim()) continue;
    const [inUse, ssid, signal, security] = splitTerse(line);
    if (!ssid) continue;   // retele ascunse
    const sig = Math.max(0, Math.min(100, parseInt(signal, 10) || 0));
    const n = { ssid: ssid.slice(0, 60), signal: sig, auth: nmAuthLabel(security), security: security || '', connected: inUse === '*' };
    const cur = byName.get(n.ssid);
    if (!cur) byName.set(n.ssid, n);
    else { if (sig > cur.signal) { cur.signal = sig; cur.auth = n.auth; cur.security = n.security; } cur.connected = cur.connected || n.connected; }
  }
  return Array.from(byName.values()).sort((a, b) => b.signal - a.signal);
}

// `nmcli -t -f NAME,TYPE con show` -> numele conexiunilor WiFi salvate.
function parseNmcliConnections(text) {
  const out = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    if (!line.trim()) continue;
    const f = splitTerse(line);
    if (f.length >= 2 && f[f.length - 1] === '802-11-wireless' && f[0]) out.push(f.slice(0, -1).join(':'));
  }
  return out;
}

// `nmcli -t -f TYPE,STATE,CONNECTION dev` -> exista o conexiune prin cablu activa?
function nmcliHasWired(text) {
  return String(text || '').split(/\r?\n/).some(l => {
    const [type, state] = splitTerse(l);
    return type === 'ethernet' && /^connected/.test(state || '') && !/externally/.test(state || '');
  });
}

// `wpctl get-volume @DEFAULT_AUDIO_SINK@` -> { volume: 0-150, muted }
function parseWpctlVolume(text) {
  const m = /Volume:\s*([\d.]+)(\s*\[MUTED\])?/i.exec(String(text || ''));
  if (!m) return null;
  return { volume: Math.round(parseFloat(m[1]) * 100), muted: !!m[2] };
}

// Comenzile pentru tastele de volum/media. Intoarce [comanda, argumente] sau null.
// Volumul: PipeWire (wpctl), maxim 100%. Media: playerctl (MPRIS; merge cu majoritatea playerelor).
function linuxKeyCommand(action) {
  const S = '@DEFAULT_AUDIO_SINK@';
  switch (action) {
    case 'volup': return ['wpctl', ['set-volume', '-l', '1.0', S, '10%+']];
    case 'voldown': return ['wpctl', ['set-volume', S, '10%-']];
    case 'mute': return ['wpctl', ['set-mute', S, 'toggle']];
    case 'playpause': return ['playerctl', ['play-pause']];
    case 'next': return ['playerctl', ['next']];
    case 'prev': return ['playerctl', ['previous']];
    default: return null;
  }
}
// Rezerva pentru sisteme fara PipeWire (PulseAudio).
function pactlKeyCommand(action) {
  const S = '@DEFAULT_SINK@';
  if (action === 'volup') return ['pactl', ['set-sink-volume', S, '+10%']];
  if (action === 'voldown') return ['pactl', ['set-sink-volume', S, '-10%']];
  if (action === 'mute') return ['pactl', ['set-sink-mute', S, 'toggle']];
  return null;
}

// `wmctrl -lp` -> [{ xid, desktop, pid, title }]
function parseWmctrl(text) {
  const out = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    const m = /^(0x[0-9a-fA-F]+)\s+(-?\d+)\s+(\d+)\s+\S+\s?(.*)$/.exec(line);
    if (m) out.push({ xid: m[1].toLowerCase(), desktop: parseInt(m[2], 10), pid: parseInt(m[3], 10), title: m[4] || '' });
  }
  return out;
}

// Ferestrele "normale" aparute dupa pornirea unei aplicatii: fara cele de pe toate birourile (-1: panouri,
// dock, widgeturi), fara cele ale launcherului insusi.
function newWindows(before, now, selfPids) {
  const old = new Set((before || []).map(w => w.xid));
  const self = new Set(selfPids || []);
  return (now || []).filter(w => !old.has(w.xid) && w.desktop >= 0 && !self.has(w.pid) && !/^DashDeck( |$)/.test(w.title));
}

// Ferestrele aplicatiei pornite. In primele LOCK_MS de la pornire retinem cine are ferestre noi
// (dupa PID, sau dupa id-ul ferestrei cand PID-ul lipseste); dupa aceea urmarim doar ferestrele lor,
// ca o fereastra deschisa mai tarziu de altcineva (Steam, managerul de fisiere) sa nu tina "jocul" deschis.
// track: Set (se completeaza aici); commOf(pid) -> numele procesului.
const LOCK_MS = 60000;
const IGNORE_WIN_COMM = /^(steam|steamwebhelper|cinnamon|nemo-desktop|plank|conky)$/i;
function trackedWindows(track, before, now, selfPids, elapsedMs, commOf) {
  const key = w => (w.pid > 0 ? 'p' + w.pid : 'x' + w.xid);
  const fresh = newWindows(before, now, selfPids).filter(w => !(w.pid > 0 && commOf && IGNORE_WIN_COMM.test(String(commOf(w.pid) || ''))));
  if (elapsedMs <= LOCK_MS) fresh.forEach(w => track.add(key(w)));
  return fresh.filter(w => track.has(key(w)));
}

// /proc/<pid>/stat -> id-ul sesiunii (campul 6). Numele procesului poate contine spatii si paranteze.
function parseProcStat(text) {
  const s = String(text || '');
  const i = s.lastIndexOf(')');
  if (i < 0) return null;
  const f = s.slice(i + 2).split(' ');
  const sid = parseInt(f[3], 10);
  const ppid = parseInt(f[1], 10);
  return Number.isFinite(sid) ? { ppid, sid } : null;
}

// Procesele lui DashDeck insusi (inclusiv procesul care tine montat AppImage-ul) nu se numara si nu se opresc niciodata.
// self: { pid, ppid, appimage, appdir }
function isSelfProc(proc, self) {
  if (!proc || !self) return false;
  if (proc.pid === self.pid || proc.pid === self.ppid) return true;
  const exe = String(proc.exe || ''), c0 = String((proc.cmdline || [])[0] || '');
  if (self.appimage && (exe === self.appimage || c0 === self.appimage)) return true;
  if (self.appdir && (exe.startsWith(self.appdir + '/') || c0.startsWith(self.appdir + '/'))) return true;
  return false;
}

// Laptop: tipul carcasei din /sys/class/dmi/id/chassis_type + daca exista o baterie de sistem.
// supplies: [{ type: 'Battery', scope: '' | 'Device' }] din /sys/class/power_supply/*
function laptopInfoFromSys(chassisText, supplies) {
  const n = parseInt(String(chassisText || '').trim(), 10);
  const battery = (supplies || []).some(s => s && /^battery$/i.test(String(s.type || '').trim()) && !/device/i.test(String(s.scope || '')));
  return { battery, chassis: Number.isFinite(n) ? [n] : [] };
}

// Un folder de joc sigur pentru "Joc curent" (numaram/oprim doar procesele din el).
// Refuzam radacina, folderele de sistem si folderul personal in sine.
function linuxSafeDir(dir, home) {
  if (typeof dir !== 'string' || !dir.trim() || !dir.startsWith('/')) return null;
  const d = path.posix.normalize(dir.trim()).replace(/\/+$/, '');
  if (!d) return null;
  const h = home ? path.posix.normalize(home).replace(/\/+$/, '') : '';
  const bad = ['/bin', '/sbin', '/usr', '/usr/bin', '/usr/sbin', '/usr/local', '/usr/local/bin', '/usr/games', '/usr/lib', '/usr/share',
    '/opt', '/etc', '/var', '/tmp', '/home', '/root', '/snap', '/snap/bin', '/proc', '/sys', '/dev', '/boot', '/lib', '/lib64', '/media', '/mnt'];
  if (bad.includes(d) || d === h) return null;
  if (/^\/(proc|sys|dev|etc|boot)\//.test(d)) return null;
  if (h && [h + '/.local', h + '/.local/bin', h + '/.local/share', h + '/bin', h + '/Desktop', h + '/Downloads', h + '/Descărcări', h + '/Desktop'].includes(d)) return null;
  if (d.split('/').length < 3) return null;   // ex. /data: prea larg
  return d;
}

// Un proces apartine jocului daca executabilul, folderul curent sau linia de comanda sunt in folderul lui.
// Procesele Steam (clientul, webhelper) nu se numara.
function procInDir(proc, dir) {
  if (!proc || !dir) return false;
  const d = dir.endsWith('/') ? dir : dir + '/';
  const name = String(proc.comm || '');
  if (/^(steam|steamwebhelper|steam-runtime|pressure-vessel|srt-bwrap|reaper|dashdeck|electron)$/i.test(name)) return false;
  const inD = p => typeof p === 'string' && (p === dir || p.startsWith(d));
  if (inD(proc.exe) || inD(proc.cwd)) return true;
  return (proc.cmdline || []).some(a => inD(a) || (typeof a === 'string' && a.includes(d)));
}

// Fisierul ~/.config/autostart/dashdeck.desktop. args: comanda si argumentele, ca lista.
function quoteExecArg(a) {
  const s = String(a);
  if (/^[A-Za-z0-9_@%+=:,./-]+$/.test(s)) return s;
  return '"' + s.replace(/(["`$\\])/g, '\\$1') + '"';
}
function buildAutostart(args) {
  return [
    '[Desktop Entry]',
    'Type=Application',
    'Name=DashDeck',
    'Comment=Launcher in stil consola',
    'Exec=' + (args || []).map(quoteExecArg).join(' ').replace(/%/g, '%%'),
    'X-GNOME-Autostart-enabled=true',
    'X-GNOME-Autostart-Delay=3',
    'Terminal=false',
    ''
  ].join('\n');
}

module.exports = {
  splitTerse, nmWifiKind, nmAuthLabel, parseNmcliWifi, parseNmcliConnections, nmcliHasWired,
  parseWpctlVolume, linuxKeyCommand, pactlKeyCommand, parseWmctrl, newWindows,
  laptopInfoFromSys, linuxSafeDir, procInDir, quoteExecArg, buildAutostart,
  LOCK_MS, trackedWindows, parseProcStat, isSelfProc
};
