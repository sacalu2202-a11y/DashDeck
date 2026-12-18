'use strict';
// DashDeck pe Linux: scanarea aplicatiilor (.desktop + Steam), pictograme, pornire, urmarirea
// aplicatiei pornite, volum, WiFi (nmcli), oprire, pornire automata, laptop.
// Nu foloseste Electron (main.js il apeleaza), ca partile de scanare sa poata fi testate.
const fs = require('fs');
const fsp = fs.promises;
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFile, spawn } = require('child_process');
const { pathToFileURL } = require('url');
const df = require('./lib/desktopfile');
const ls = require('./lib/linuxsys');
const { categorize, isJunk } = require('./lib/categorize');
const { isLaptopFrom } = require('./lib/laptop');

const HOME = os.homedir();
const shortId = s => crypto.createHash('sha1').update(String(s)).digest('hex').slice(0, 12);
const exists = p => fsp.access(p).then(() => true, () => false);

// Mediul pentru programele pornite: fara variabilele lui Electron / AppImage, ca sa nu le incurce.
// Electron schimba XDG_CURRENT_DESKTOP (vechea valoare ramane in ORIGINAL_XDG_CURRENT_DESKTOP) si adauga GDK_BACKEND.
function cleanEnv() {
  const env = Object.assign({}, process.env);
  if (env.ORIGINAL_XDG_CURRENT_DESKTOP) env.XDG_CURRENT_DESKTOP = env.ORIGINAL_XDG_CURRENT_DESKTOP;
  for (const k of Object.keys(env)) {
    if (/^(ELECTRON_|CHROME_|GOOGLE_|ORIGINAL_XDG_CURRENT_DESKTOP$|GDK_BACKEND$|NO_AT_BRIDGE$|APPIMAGE$|APPDIR$|ARGV0$|OWD$)/.test(k)) delete env[k];
  }
  return env;
}

function run(cmd, args, opts) {
  opts = opts || {};
  return new Promise(resolve => {
    const c = execFile(cmd, args, { timeout: opts.timeout || 10000, maxBuffer: 8 << 20, encoding: 'utf8', env: opts.env || process.env },
      (err, out, errOut) => resolve({ ok: !err, code: err ? (typeof err.code === 'number' ? err.code : -1) : 0, out: String(out || ''), err: String(errOut || '') + (err && !errOut ? String(err.message || '') : '') }));
    if (opts.input !== undefined && c.stdin) { c.stdin.end(opts.input); }
  });
}

let whichCache = new Map();
function which(cmd) {
  if (!cmd) return false;
  if (cmd.includes('/')) { try { fs.accessSync(cmd, fs.constants.X_OK); return true; } catch (e) { return false; } }
  if (whichCache.has(cmd)) return whichCache.get(cmd);
  const ok = (process.env.PATH || '/usr/bin:/bin').split(':').some(d => {
    try { fs.accessSync(path.join(d, cmd), fs.constants.X_OK); return true; } catch (e) { return false; }
  });
  whichCache.set(cmd, ok);
  return ok;
}

// ---------- foldere XDG ----------

function dataDirs() {
  const home = process.env.XDG_DATA_HOME || path.join(HOME, '.local', 'share');
  const sys = (process.env.XDG_DATA_DIRS || '/usr/local/share:/usr/share').split(':').filter(Boolean);
  const extra = [path.join(HOME, '.local', 'share', 'flatpak', 'exports', 'share'), '/var/lib/flatpak/exports/share', '/var/lib/snapd/desktop'];
  return Array.from(new Set([home].concat(sys, extra).map(d => path.normalize(d))));
}

function desktopNames() {
  return String(process.env.ORIGINAL_XDG_CURRENT_DESKTOP || process.env.XDG_CURRENT_DESKTOP || 'X-Cinnamon').split(':').filter(Boolean);
}

// ---------- pictograme ----------

function iconThemeName() {
  return new Promise(resolve => {
    const keys = [['org.cinnamon.desktop.interface', 'icon-theme'], ['org.gnome.desktop.interface', 'icon-theme']];
    const next = i => {
      if (i >= keys.length) return resolve(null);
      execFile('gsettings', ['get'].concat(keys[i]), { timeout: 3000 }, (err, out) => {
        const v = !err && String(out).trim().replace(/^'|'$/g, '');
        if (v) resolve(v); else next(i + 1);
      });
    };
    next(0);
  });
}

function parseIndexTheme(text) {
  const groups = {};
  let cur = null;
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const g = /^\[(.+)\]$/.exec(line);
    if (g) { cur = groups[g[1]] = {}; continue; }
    const i = line.indexOf('=');
    if (cur && i > 0) cur[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return groups;
}

// Construieste un index nume -> fisier pentru tema curenta (si temele mostenite, apoi hicolor).
async function buildIconIndex(themeName) {
  const bases = [path.join(HOME, '.icons')].concat(dataDirs().map(d => path.join(d, 'icons')));
  const themes = [];
  const seen = new Set();
  const queue = [themeName, 'hicolor'].filter(Boolean);
  // ordinea: tema, apoi ce mosteneste ea (in ordine), hicolor la final
  async function add(name) {
    if (!name || seen.has(name)) return;
    seen.add(name);
    // Lista de subfoldere vine din index.theme (de obicei din /usr/share/icons/<tema>); se aplica
    // tuturor locurilor unde exista tema (ex. ~/.local/share/icons/hicolor nu are index.theme propriu).
    let inherits = [];
    const subs = new Map();
    const roots = [];
    for (const b of bases) {
      const root = path.join(b, name);
      if (await exists(root)) roots.push(root);
      let idx;
      try { idx = parseIndexTheme(await fsp.readFile(path.join(root, 'index.theme'), 'utf8')); } catch (e) { continue; }
      const main = idx['Icon Theme'] || {};
      if (!inherits.length && main.Inherits) inherits = main.Inherits.split(',').map(s => s.trim()).filter(Boolean);
      for (const sub of String(main.Directories || '').split(',').concat(String(main.ScaledDirectories || '').split(',')).map(s => s.trim()).filter(Boolean)) {
        if (subs.has(sub) || /symbolic/i.test(sub)) continue;
        const info = idx[sub] || {};
        const ctx = String(info.Context || '');
        if (ctx && !/^(Applications|Apps)$/i.test(ctx) && !/apps/i.test(sub)) continue;
        subs.set(sub, /scalable/i.test(info.Type || '') || /scalable/i.test(sub) ? 512 : (parseInt(info.Size, 10) || 0) * (parseInt(info.Scale, 10) || 1));
      }
    }
    if (!subs.size && name === 'hicolor') ['scalable/apps', '256x256/apps', '128x128/apps', '64x64/apps', '48x48/apps'].forEach(x => subs.set(x, parseInt(x, 10) || 512));
    const dirs = [];
    for (const root of roots) for (const [sub, size] of subs) dirs.push({ dir: path.join(root, sub), size });
    themes.push({ name, dirs });
    for (const i of inherits) if (i !== 'hicolor') await add(i);
  }
  for (const q of queue.slice(0, 1)) await add(q);
  await add('hicolor');

  const index = [];   // pe tema: Map nume -> { file, score }
  for (const t of themes) {
    const map = new Map();
    for (const { dir, size } of t.dirs) {
      let names;
      try { names = await fsp.readdir(dir); } catch (e) { continue; }
      // cel mai potrivit: vectorial sau cat mai aproape de 128 px
      const score = size >= 512 ? 1000 : size >= 128 ? 900 - (size - 128) / 10 : size;
      for (const f of names) {
        const m = /^(.+)\.(svg|png|xpm)$/i.exec(f);
        if (!m || m[2].toLowerCase() === 'xpm') continue;
        const cur = map.get(m[1]);
        if (!cur || score > cur.score) map.set(m[1], { file: path.join(dir, f), score });
      }
    }
    index.push(map);
  }
  const pixmaps = new Map();
  for (const d of ['/usr/share/pixmaps', path.join(HOME, '.local', 'share', 'pixmaps')]) {
    let names;
    try { names = await fsp.readdir(d); } catch (e) { continue; }
    for (const f of names) {
      const m = /^(.+)\.(svg|png)$/i.exec(f);
      if (m && !pixmaps.has(m[1])) pixmaps.set(m[1], path.join(d, f));
    }
  }
  return { themes: index, pixmaps };
}

function resolveIcon(index, icon) {
  if (!icon) return null;
  if (icon.startsWith('/')) {
    try { if (fs.statSync(icon).isFile() && /\.(png|svg|jpe?g)$/i.test(icon)) return pathToFileURL(icon).href; } catch (e) { /* nu exista */ }
    icon = path.basename(icon).replace(/\.(png|svg|xpm)$/i, '');
  }
  const name = icon.replace(/\.(png|svg|xpm)$/i, '');
  for (const map of index.themes) {
    const hit = map.get(name);
    if (hit) return pathToFileURL(hit.file).href;
  }
  const p = index.pixmaps.get(name);
  return p ? pathToFileURL(p).href : null;
}

// ---------- aplicatii (.desktop) ----------

async function walkDesktop(dir, prefix, out) {
  let ents;
  try { ents = await fsp.readdir(dir, { withFileTypes: true }); } catch (e) { return; }
  for (const e of ents) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) await walkDesktop(p, prefix + e.name + '-', out);
    else if (e.name.endsWith('.desktop')) out.push({ id: prefix + e.name, file: p });
  }
}

// dirs: foldere "applications" in ordinea prioritatii (primul castiga la acelasi ID).
async function scanDesktopFiles(opts) {
  opts = opts || {};
  const dirs = opts.dirs || dataDirs().map(d => path.join(d, 'applications'));
  const files = [];
  for (const d of dirs) await walkDesktop(d, '', files);
  const seen = new Set();
  const items = [];
  const lang = opts.lang || process.env.LC_MESSAGES || process.env.LANG || '';
  for (const f of files) {
    if (seen.has(f.id)) continue;
    seen.add(f.id);   // si un fisier ascuns dintr-un folder prioritar ascunde varianta din sistem
    if (/^waydroid\./i.test(f.id)) continue;   // aplicatiile Android din Waydroid au launcherul lor
    let entry;
    try { entry = df.parseDesktop(await fsp.readFile(f.file, 'utf8')); } catch (e) { continue; }
    const info = df.desktopInfo(entry, f.id, { desktops: opts.desktops || desktopNames(), lang, which: opts.which || which });
    if (!info || isJunk(info.name)) continue;
    const byName = categorize(info.name, df.splitExec(info.exec)[0] || '');
    const cat = byName === 'launchers' ? byName : (df.catFromCategories(info.categories) || byName);
    items.push({ id: 'desktop:' + shortId(f.id), name: info.name, cat, kind: 'desktop', file: f.file, iconName: info.icon, steamAppid: info.steamAppid });
  }
  return items;
}

// ---------- Steam ----------

async function findSteamPath() {
  const cands = [
    path.join(HOME, '.steam', 'steam'), path.join(HOME, '.steam', 'root'), path.join(HOME, '.local', 'share', 'Steam'),
    path.join(HOME, '.var', 'app', 'com.valvesoftware.Steam', '.local', 'share', 'Steam'),
    path.join(HOME, 'snap', 'steam', 'common', '.local', 'share', 'Steam')
  ];
  for (const c of cands) {
    try {
      const real = await fsp.realpath(c);
      if (await exists(path.join(real, 'steamapps'))) return real;
    } catch (e) { /* mai departe */ }
  }
  return null;
}

// appid -> folderul jocului, din toate bibliotecile (si pentru jocurile in curs de actualizare).
async function steamInstallDirs(steamPath) {
  const map = new Map();
  if (!steamPath) return map;
  const { parseVdf } = require('./lib/vdf');
  const libs = new Set([steamPath]);
  try {
    const root = parseVdf(await fsp.readFile(path.join(steamPath, 'steamapps', 'libraryfolders.vdf'), 'utf8')).libraryfolders || {};
    for (const k of Object.keys(root)) if (root[k] && root[k].path) libs.add(path.normalize(root[k].path));
  } catch (e) { /* doar folderul principal */ }
  for (const lib of libs) {
    const dir = path.join(lib, 'steamapps');
    let files = [];
    try { files = (await fsp.readdir(dir)).filter(f => /^appmanifest_\d+\.acf$/.test(f)); } catch (e) { continue; }
    for (const f of files) {
      try {
        const st = parseVdf(await fsp.readFile(path.join(dir, f), 'utf8')).AppState;
        if (st && st.appid && st.installdir && !map.has(String(st.appid))) map.set(String(st.appid), path.join(dir, 'common', String(st.installdir)));
      } catch (e) { /* manifest stricat */ }
    }
  }
  return map;
}

// ---------- scanare completa ----------

async function scanAll(scanSteam, opts) {
  opts = opts || {};
  const steamPath = await findSteamPath();
  const [steam, apps, index, steamDirs] = await Promise.all([
    scanSteam(steamPath).catch(() => []),
    scanDesktopFiles(opts).catch(() => []),
    iconThemeName().then(buildIconIndex).catch(() => ({ themes: [], pixmaps: new Map() })),
    steamInstallDirs(steamPath).catch(() => new Map())
  ]);
  const steamIds = new Set(steam.map(i => i.appid));
  const steamNames = new Set(steam.map(i => i.name.toLowerCase()));
  const rest = apps.filter(a => !(a.steamAppid && steamIds.has(a.steamAppid)) && !steamNames.has(a.name.toLowerCase()));
  for (const a of rest) {
    a.icon = resolveIcon(index, a.iconName);
    // Scurtaturile Steam din meniu (de ex. un joc in curs de actualizare): urmarim folderul jocului, nu ferestrele.
    if (a.steamAppid) { a.cat = 'games'; if (steamDirs.has(a.steamAppid)) a.dir = steamDirs.get(a.steamAppid); }
    delete a.iconName;
  }
  const all = steam.concat(rest);
  all.sort((a, b) => a.name.localeCompare(b.name, 'ro', { numeric: true, sensitivity: 'base' }));
  return all;
}

// Pictograma pentru un fisier .desktop adaugat manual.
async function iconForDesktopFile(file) {
  try {
    const entry = df.parseDesktop(await fsp.readFile(file, 'utf8'));
    const index = await buildIconIndex(await iconThemeName());
    return resolveIcon(index, entry.Icon ? df.unescapeValue(entry.Icon) : '');
  } catch (e) { return null; }
}

// ---------- pornire ----------

// Porneste un fisier .desktop prin `gio launch` (stie de Flatpak, Snap, %u/%f, Path=).
function launchDesktopFile(file) {
  return new Promise((resolve, reject) => {
    const c = spawn('gio', ['launch', file], { detached: true, stdio: ['ignore', 'ignore', 'pipe'], env: cleanEnv(), cwd: HOME });
    let err = '';
    c.stderr.on('data', d => { err += d; });
    const t = setTimeout(() => { c.unref(); resolve(); }, 6000);   // gio s-a blocat? aplicatia probabil a pornit
    c.once('error', e => { clearTimeout(t); reject(e); });
    c.once('exit', code => { clearTimeout(t); if (code === 0) resolve(); else reject(new Error(err.trim() || ('gio launch: cod ' + code))); });
  });
}

// Porneste un fisier ales de utilizator: .desktop, executabil (AppImage, binar) sau script .sh.
async function launchFile(file) {
  if (/\.desktop$/i.test(file)) return launchDesktopFile(file);
  let cmd = file, args = [];
  try { fs.accessSync(file, fs.constants.X_OK); } catch (e) {
    if (/\.sh$/i.test(file)) { cmd = 'bash'; args = [file]; }
    else { const er = new Error('Fișierul nu are drept de execuție.'); er.code = 'EACCES'; throw er; }
  }
  // detached = sesiune noua: id-ul sesiunii = PID-ul acestui proces, si il mostenesc toti copiii lui.
  return new Promise((resolve, reject) => {
    const c = spawn(cmd, args, { cwd: path.dirname(file), detached: true, stdio: 'ignore', env: cleanEnv() });
    c.once('error', reject);
    c.once('spawn', () => { c.unref(); resolve(c.pid); });
  });
}

// ---------- ferestre (wmctrl) ----------

const hasWmctrl = () => which('wmctrl');

async function listWindows() {
  if (!hasWmctrl()) return null;
  const r = await run('wmctrl', ['-lp'], { timeout: 4000 });
  return r.ok ? ls.parseWmctrl(r.out) : null;
}

function focusXid(xid) {
  if (!hasWmctrl() || !xid) return;
  execFile('wmctrl', ['-i', '-a', xid], { timeout: 4000 }, () => {});
}

function focusTitle(title) {
  if (!hasWmctrl() || !title) return;
  execFile('wmctrl', ['-F', '-a', title], { timeout: 4000 }, () => {});
}

function closeXids(xids) {
  if (!hasWmctrl()) return;
  for (const x of xids || []) execFile('wmctrl', ['-i', '-c', x], { timeout: 4000 }, () => {});
}

// ---------- procese (/proc) ----------

async function listProcs() {
  let pids;
  try { pids = (await fsp.readdir('/proc')).filter(p => /^\d+$/.test(p)); } catch (e) { return null; }
  const uid = process.getuid ? process.getuid() : null;
  const out = [];
  await Promise.all(pids.map(async p => {
    const base = '/proc/' + p;
    try {
      const st = await fsp.stat(base);
      if (uid !== null && st.uid !== uid) return;
      const [comm, cmd, stat] = await Promise.all([
        fsp.readFile(base + '/comm', 'utf8').catch(() => ''),
        fsp.readFile(base + '/cmdline', 'utf8').catch(() => ''),
        fsp.readFile(base + '/stat', 'utf8').catch(() => '')
      ]);
      const [exe, cwd] = await Promise.all([fsp.readlink(base + '/exe').catch(() => ''), fsp.readlink(base + '/cwd').catch(() => '')]);
      const st2 = ls.parseProcStat(stat);
      out.push({ pid: Number(p), comm: comm.trim(), exe, cwd, cmdline: cmd.split('\0').filter(Boolean), sid: st2 ? st2.sid : null });
    } catch (e) { /* procesul s-a inchis intre timp */ }
  }));
  return out;
}

const SELF = { pid: process.pid, ppid: process.ppid, appimage: process.env.APPIMAGE || '', appdir: process.env.APPDIR || '' };

async function procsInDir(dir) {
  const list = await listProcs();
  if (!list) return null;
  return list.filter(p => !ls.isSelfProc(p, SELF) && ls.procInDir(p, dir));
}

// Procesele din sesiunea pornita de DashDeck (programele adaugate manual).
async function procsInSession(sid) {
  const list = await listProcs();
  if (!list) return null;
  return list.filter(p => p.sid === sid && !ls.isSelfProc(p, SELF));
}

// what: { dir } sau { sid }
async function killProcs(what) {
  const find = () => (what.sid ? procsInSession(what.sid) : procsInDir(what.dir));
  const list = await find();
  if (!list) return null;
  for (const p of list) { try { process.kill(p.pid, 'SIGTERM'); } catch (e) { /* deja oprit */ } }
  setTimeout(async () => {
    const left = await find();
    for (const p of left || []) { try { process.kill(p.pid, 'SIGKILL'); } catch (e) { /* deja oprit */ } }
  }, 4000);
  return list.length;
}

function procComm(pid) {
  try { return fs.readFileSync('/proc/' + pid + '/comm', 'utf8').trim(); } catch (e) { return ''; }
}

// ---------- volum si media ----------

function systemKey(action) {
  let cmd = ls.linuxKeyCommand(action);
  if (!cmd) return false;
  if (cmd[0] === 'wpctl' && !which('wpctl')) cmd = ls.pactlKeyCommand(action);
  if (!cmd || !which(cmd[0])) return false;
  execFile(cmd[0], cmd[1], { timeout: 4000 }, () => {});
  return true;
}

// ---------- retea (NetworkManager) ----------

const nm = (args, opts) => run('nmcli', args, Object.assign({ timeout: 15000, env: Object.assign({}, process.env, { LC_ALL: 'C' }) }, opts || {}));

async function netStatus() {
  if (!which('nmcli')) return null;
  const [w, d] = await Promise.all([
    nm(['-t', '-f', 'IN-USE,SSID,SIGNAL,SECURITY', 'dev', 'wifi', 'list', '--rescan', 'no']),
    nm(['-t', '-f', 'TYPE,STATE,CONNECTION', 'dev'])
  ]);
  const cur = ls.parseNmcliWifi(w.out).find(n => n.connected);
  if (cur) return { type: 'wifi', ssid: cur.ssid, signal: cur.signal };
  if (ls.nmcliHasWired(d.out)) return { type: 'lan', ssid: null, signal: null };
  return { type: 'none', ssid: null, signal: null };
}

// SSID -> numele conexiunii salvate (de ex. "Casa" -> "Auto Casa").
async function knownWifi() {
  const r = await nm(['-t', '-f', 'NAME,TYPE', 'con', 'show']);
  const names = ls.parseNmcliConnections(r.out);
  const map = new Map();
  await Promise.all(names.slice(0, 60).map(async n => {
    const s = await nm(['-g', '802-11-wireless.ssid', 'con', 'show', 'id', n], { timeout: 5000 });
    const ssid = s.ok ? s.out.trim() : '';
    if (ssid && !map.has(ssid)) map.set(ssid, n);
  }));
  return map;
}

async function wifiList() {
  if (!which('nmcli')) return { ok: false, reason: 'nowifi' };
  const radio = await nm(['radio', 'wifi']);
  if (/disabled/i.test(radio.out)) return { ok: false, reason: 'wifioff' };
  const dev = await nm(['-t', '-f', 'TYPE', 'dev']);
  if (!/^wifi$/m.test(dev.out)) return { ok: false, reason: 'nowifi' };
  const [list, known] = await Promise.all([
    nm(['-t', '-f', 'IN-USE,SSID,SIGNAL,SECURITY', 'dev', 'wifi', 'list', '--rescan', 'auto'], { timeout: 25000 }),
    knownWifi()
  ]);
  const nets = ls.parseNmcliWifi(list.out);
  return {
    ok: true,
    networks: nets.map(n => Object.assign({ ssid: n.ssid, signal: n.signal, auth: n.auth, connected: n.connected, known: known.has(n.ssid) }, ls.nmWifiKind(n.security)))
  };
}

// req: { ssid, password (sau null), open }. Parola se trimite prin stdin (--ask), nu in linia de comanda.
async function wifiConnect(ssid, password, log) {
  const known = await knownWifi();
  let r;
  if (password === null && known.has(ssid)) {
    r = await nm(['con', 'up', 'id', known.get(ssid)], { timeout: 45000 });
  } else if (password === null) {
    r = await nm(['dev', 'wifi', 'connect', ssid], { timeout: 45000 });
  } else {
    r = await nm(['--ask', 'dev', 'wifi', 'connect', ssid], { timeout: 45000, input: password + '\n' });
  }
  if (r.ok) return { ok: true };
  if (log) log('nmcli: ' + (r.out + ' ' + r.err).replace(/\s+/g, ' ').slice(0, 300));
  if (/secrets were required|password|802-11-wireless-security|psk/i.test(r.out + r.err)) {
    return { ok: false, error: 'Nu m-am putut conecta la „' + ssid + '”. Verifică parola și încearcă din nou.' };
  }
  return { ok: false, error: 'Nu m-am putut conecta la „' + ssid + '”.' };
}

// ---------- oprire / repornire / repaus ----------

function power(action) {
  const verb = { shutdown: 'poweroff', restart: 'reboot', sleep: 'suspend' }[action];
  if (!verb) return false;
  const c = spawn('systemctl', [verb], { detached: true, stdio: 'ignore' });
  c.on('error', () => {});
  c.unref();
  return true;
}

// ---------- pornire automata ----------

const autostartFile = () => path.join(process.env.XDG_CONFIG_HOME || path.join(HOME, '.config'), 'autostart', 'dashdeck.desktop');

function setAutostart(on, args) {
  const f = autostartFile();
  if (!on) { try { fs.unlinkSync(f); } catch (e) { /* nu exista */ } return true; }
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, ls.buildAutostart(args), 'utf8');
  return true;
}

// ---------- laptop ----------

async function detectLaptop() {
  const chassis = await fsp.readFile('/sys/class/dmi/id/chassis_type', 'utf8').catch(() => '');
  const supplies = [];
  try {
    for (const n of await fsp.readdir('/sys/class/power_supply')) {
      const b = path.join('/sys/class/power_supply', n);
      supplies.push({
        type: await fsp.readFile(path.join(b, 'type'), 'utf8').catch(() => ''),
        scope: await fsp.readFile(path.join(b, 'scope'), 'utf8').catch(() => '')
      });
    }
  } catch (e) { /* fara surse de alimentare */ }
  return isLaptopFrom(ls.laptopInfoFromSys(chassis, supplies));
}

module.exports = {
  scanAll, scanDesktopFiles, findSteamPath, buildIconIndex, resolveIcon, iconForDesktopFile, parseIndexTheme,
  launchDesktopFile, launchFile, listWindows, focusXid, focusTitle, closeXids,
  listProcs, procsInDir, procsInSession, killProcs, procComm, steamInstallDirs, systemKey, netStatus, wifiList, wifiConnect,
  power, setAutostart, autostartFile, detectLaptop, which, cleanEnv
};
