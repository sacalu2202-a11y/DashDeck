'use strict';
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');
const { pathToFileURL } = require('url');
const { parseVdf } = require('./lib/vdf');
const { categorize, isJunk } = require('./lib/categorize');
const { isLaptopFrom } = require('./lib/laptop');

// ---------- utilitare ----------

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { windowsHide: true, timeout: 20000, maxBuffer: 16 * 1024 * 1024, encoding: 'utf8' },
      (err, stdout) => (err ? reject(err) : resolve(stdout)));
  });
}

function powershell(script) {
  return run('powershell.exe', [
    '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
    '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8;' + script
  ]);
}

function shortId(s) {
  return crypto.createHash('sha1').update(String(s).toLowerCase()).digest('hex').slice(0, 12);
}

async function exists(p) {
  try { await fsp.access(p); return true; } catch (e) { return false; }
}

async function mapLimit(list, limit, fn) {
  const out = new Array(list.length);
  let next = 0;
  async function worker() {
    while (next < list.length) {
      const i = next++;
      try { out[i] = await fn(list[i], i); } catch (e) { out[i] = undefined; }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, list.length) }, worker));
  return out;
}

// ---------- laptop ----------

async function detectLaptop() {
  try {
    const out = await powershell(
      '@{battery=[bool](Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue);' +
      'chassis=@((Get-CimInstance Win32_SystemEnclosure -ErrorAction SilentlyContinue).ChassisTypes)} | ConvertTo-Json -Compress');
    return isLaptopFrom(JSON.parse(out.replace(/^\uFEFF/, '')));
  } catch (e) {
    return false;
  }
}

// ---------- Steam ----------

async function findSteamPath() {
  try {
    const out = await run('reg', ['query', 'HKCU\\Software\\Valve\\Steam', '/v', 'SteamPath']);
    const m = out.match(/SteamPath\s+REG_SZ\s+(.+)/i);
    if (m) {
      const p = path.normalize(m[1].trim());
      if (await exists(p)) return p;
    }
  } catch (e) { /* mergem mai departe */ }
  for (const base of [process.env['ProgramFiles(x86)'], process.env.ProgramFiles]) {
    if (!base) continue;
    const p = path.join(base, 'Steam');
    if (await exists(p)) return p;
  }
  return null;
}

async function findCover(steamPath, appid) {
  const dir = path.join(steamPath, 'appcache', 'librarycache');
  const flat = [appid + '_library_600x900.jpg', appid + '_header.jpg'];
  for (const f of flat) {
    const p = path.join(dir, f);
    if (await exists(p)) return pathToFileURL(p).href;
  }
  // Clientul nou pune imaginile in subfoldere cu nume de hash.
  const sub = path.join(dir, String(appid));
  try {
    const ents = await fsp.readdir(sub, { withFileTypes: true });
    const want = [/^library_600x900.*\.jpg$/i, /^header.*\.jpg$/i];
    for (const re of want) {
      for (const e of ents) {
        if (e.isFile() && re.test(e.name)) return pathToFileURL(path.join(sub, e.name)).href;
        if (e.isDirectory()) {
          const inner = await fsp.readdir(path.join(sub, e.name)).catch(() => []);
          const hit = inner.find(n => re.test(n));
          if (hit) return pathToFileURL(path.join(sub, e.name, hit)).href;
        }
      }
    }
  } catch (e) { /* fara imagine */ }
  return null;
}

async function scanSteam(steamPath) {
  if (!steamPath) return [];
  const libs = new Set([steamPath]);
  try {
    const txt = await fsp.readFile(path.join(steamPath, 'steamapps', 'libraryfolders.vdf'), 'utf8');
    const root = parseVdf(txt).libraryfolders || {};
    for (const k of Object.keys(root)) {
      const v = root[k];
      if (v && typeof v === 'object' && v.path) libs.add(path.normalize(v.path));
      else if (typeof v === 'string' && /^([A-Za-z]:|\/)/.test(v)) libs.add(path.normalize(v));
    }
  } catch (e) { /* folosim doar folderul principal */ }

  const skip = /^(steamworks common redistributables|steam linux runtime|proton)/i;
  const items = [];
  const seen = new Set();
  for (const lib of libs) {
    const dir = path.join(lib, 'steamapps');
    let files = [];
    try { files = (await fsp.readdir(dir)).filter(f => /^appmanifest_\d+\.acf$/.test(f)); } catch (e) { continue; }
    for (const f of files) {
      try {
        const st = parseVdf(await fsp.readFile(path.join(dir, f), 'utf8')).AppState;
        if (!st || !st.appid || !st.name || seen.has(st.appid)) continue;
        if (skip.test(st.name)) continue;
        if (((parseInt(st.StateFlags, 10) || 0) & 4) === 0) continue; // doar jocuri instalate complet
        seen.add(st.appid);
        items.push({
          id: 'steam:' + st.appid, name: st.name, cat: 'games', kind: 'steam',
          appid: String(st.appid), icon: await findCover(steamPath, st.appid),
          dir: st.installdir ? path.join(lib, 'steamapps', 'common', String(st.installdir)) : null
        });
      } catch (e) { /* manifest stricat: il sarim */ }
    }
  }
  return items;
}

// ---------- Epic Games ----------

async function scanEpic(dir) {
  dir = dir || path.join(process.env.ProgramData || 'C:\\ProgramData', 'Epic', 'EpicGamesLauncher', 'Data', 'Manifests');
  let files;
  try { files = (await fsp.readdir(dir)).filter(f => f.endsWith('.item')); } catch (e) { return []; }
  const items = [];
  const seen = new Set();
  for (const f of files) {
    try {
      const j = JSON.parse((await fsp.readFile(path.join(dir, f), 'utf8')).replace(/^\uFEFF/, ''));
      if (!j.DisplayName || !j.AppName || j.bIsIncompleteInstall || seen.has(j.AppName)) continue;
      if (Array.isArray(j.AppCategories) && !j.AppCategories.includes('games')) continue;
      seen.add(j.AppName);
      const uri = (j.CatalogNamespace && j.CatalogItemId)
        ? 'com.epicgames.launcher://apps/' + encodeURIComponent(j.CatalogNamespace) + '%3A' +
          encodeURIComponent(j.CatalogItemId) + '%3A' + encodeURIComponent(j.AppName) + '?action=launch&silent=true'
        : 'com.epicgames.launcher://apps/' + encodeURIComponent(j.AppName) + '?action=launch&silent=true';
      items.push({
        id: 'epic:' + j.AppName, name: j.DisplayName, cat: 'games', kind: 'epic', uri,
        exe: j.InstallLocation && j.LaunchExecutable ? path.join(j.InstallLocation, j.LaunchExecutable) : null,
        dir: j.InstallLocation || null
      });
    } catch (e) { /* manifest stricat */ }
  }
  return items;
}

// ---------- Meniul Start (scurtaturi .lnk) ----------

async function walk(dir, out) {
  let ents;
  try { ents = await fsp.readdir(dir, { withFileTypes: true }); } catch (e) { return; }
  for (const e of ents) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) await walk(p, out);
    else if (e.name.toLowerCase().endsWith('.lnk')) out.push(p);
  }
}

async function scanStartMenu(deps, roots) {
  roots = roots || [
    path.join(process.env.ProgramData || 'C:\\ProgramData', 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
    process.env.APPDATA ? path.join(process.env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs') : null
  ];
  const lnks = [];
  for (const r of roots) if (r) await walk(r, lnks);
  const items = [];
  const seenTarget = new Set();
  for (const lnk of lnks) {
    const name = path.basename(lnk, '.lnk');
    if (isJunk(name)) continue;
    let sc;
    try { sc = deps.readShortcutLink(lnk); } catch (e) { continue; }
    const target = sc && sc.target;
    if (!target || !/\.exe$/i.test(target)) continue;
    if (!(await exists(target))) continue;
    const key = target.toLowerCase();
    if (seenTarget.has(key)) continue;
    seenTarget.add(key);
    items.push({ id: 'lnk:' + shortId(lnk), name, cat: categorize(name, target), kind: 'lnk', lnk, target });
  }
  return items;
}

// ---------- Aplicatii Windows (Store) ----------

function parseStartApps(json) {
  let d;
  try { d = JSON.parse(String(json).replace(/^\uFEFF/, '')); } catch (e) { return []; }
  if (!d) return [];
  if (!Array.isArray(d)) d = [d];
  return d
    .filter(a => a && a.Name && a.AppID && String(a.AppID).includes('!'))
    .map(a => ({ id: 'uwp:' + a.AppID, name: a.Name, cat: categorize(a.Name, ''), kind: 'uwp', appId: a.AppID }));
}

async function scanUwp() {
  const out = await powershell('Get-StartApps | ConvertTo-Json -Compress');
  return parseStartApps(out).filter(i => !isJunk(i.name));
}

// ---------- demo (pentru testare pe alte sisteme decat Windows) ----------

function scanDemo() {
  const mk = (name, cat, kind) => ({ id: 'demo:' + shortId(name), name, cat, kind: 'demo' });
  return [
    'Cutremur Racing', 'Orașul ruinat', 'Lumea de gheață', 'Pixel Arena', 'Fortăreața',
    'Cavalerii nopții', 'Zbor peste nori', 'Fermierul vesel', 'Labirint cosmic', 'Tenis de masă 3D'
  ].map(n => mk(n, 'games'))
    .concat(['Editor text', 'Calculator', 'Manager de fișiere', 'Captură de ecran', 'Terminal'].map(n => mk(n, 'apps')))
    .concat(['Player audio', 'Player video', 'Radio online'].map(n => mk(n, 'media')))
    .concat(['Browser web', 'Browser privat'].map(n => mk(n, 'web')))
    .concat(['Launcher A', 'Launcher B', 'Launcher C'].map(n => mk(n, 'launchers')))
    .sort((a, b) => a.name.localeCompare(b.name, 'ro', { numeric: true, sensitivity: 'base' }));
}

// ---------- scanare completa ----------

// deps: { platform, readShortcutLink(path), getIcon(path) -> Promise<dataUrl|null> }
async function scanAll(deps, opts) {
  opts = opts || {};
  // Linux: aplicatiile din meniu (.desktop) si Steam, in src/linux.js
  if (deps.platform === 'linux') return require('./linux').scanAll(scanSteam, opts.linux);
  if (deps.platform !== 'win32') return scanDemo();

  const steamPath = await findSteamPath();
  const [steam, epic, lnk, uwp] = await Promise.all([
    scanSteam(steamPath).catch(() => []),
    scanEpic(opts.epicDir).catch(() => []),
    scanStartMenu(deps, opts.startMenuRoots).catch(() => []),
    scanUwp().catch(() => [])
  ]);

  const gameNames = new Set(steam.concat(epic).map(i => i.name.toLowerCase()));
  const gameExes = new Set(epic.map(i => i.exe && i.exe.toLowerCase()).filter(Boolean));
  const self = opts.selfExe && opts.selfExe.toLowerCase();
  const rest = lnk.filter(i =>
    !gameNames.has(i.name.toLowerCase()) &&
    !gameExes.has(i.target.toLowerCase()) &&
    i.target.toLowerCase() !== self);
  const lnkNames = new Set(rest.map(i => i.name.toLowerCase()));
  const uwpRest = uwp.filter(i => !lnkNames.has(i.name.toLowerCase()) && !gameNames.has(i.name.toLowerCase()));

  const all = steam.concat(epic, rest, uwpRest);
  if (deps.getIcon) {
    await mapLimit(all, 8, async it => {
      if (it.kind === 'steam') return;
      const p = it.target || it.exe;
      if (p) it.icon = await deps.getIcon(p);
    });
  }
  all.sort((a, b) => a.name.localeCompare(b.name, 'ro', { numeric: true, sensitivity: 'base' }));
  return all;
}

module.exports = {
  scanAll, scanSteam, scanEpic, scanStartMenu, scanDemo, parseStartApps,
  detectLaptop, findSteamPath, mapLimit
};
