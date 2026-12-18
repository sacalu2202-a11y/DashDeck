'use strict';
// Teste simple fara dependente externe. Ruleaza cu: npm test
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { parseVdf } = require('../src/lib/vdf');
const { categorize, isJunk } = require('../src/lib/categorize');
const { applyOverrides, manualToItems, withRecent } = require('../src/lib/library');
const { scanMedia } = require('../src/lib/media');
const { friendlyLaunchError } = require('../src/lib/errors');
const { fetchOwned, toItems, reasonText, playtimeText, ownedUrl } = require('../src/lib/steamlib');
const { createLog, formatReport, safeSettings, MAX_LOG } = require('../src/lib/debug');
const { parseWlan, keyCommand, classifyNetwork, parseNetworks, parseProfiles, wifiKind, buildProfileXml, validateWifi, isLocationError } = require('../src/lib/system');
const { isLaptopFrom } = require('../src/lib/laptop');
const { createSettings, sanitize, publicSettings } = require('../src/lib/settings');
const { buildPalette, fallbackPalette, KEYS } = require('../src/lib/palette');
const { dominantSeed } = require('../src/lib/color');
const scanner = require('../src/scanner');

let passed = 0;
const pending = [];
function test(name, fn) {
  pending.push(async () => {
    try { await fn(); passed++; console.log('  ok   ' + name); }
    catch (e) { console.log('  FAIL ' + name + '\n       ' + (e.stack || e)); process.exitCode = 1; }
  });
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'xmb-test-'));

// ---------- VDF ----------
test('vdf: libraryfolders.vdf', () => {
  const txt = '"libraryfolders"\n{\n\t"0"\n\t{\n\t\t"path"\t\t"C:\\\\Program Files (x86)\\\\Steam"\n\t\t"apps"\n\t\t{\n\t\t\t"228980"\t\t"123"\n\t\t}\n\t}\n\t"1"\n\t{\n\t\t"path"\t\t"D:\\\\Jocuri\\\\SteamLibrary"\n\t}\n}\n';
  const o = parseVdf(txt);
  assert.strictEqual(o.libraryfolders['0'].path, 'C:\\Program Files (x86)\\Steam');
  assert.strictEqual(o.libraryfolders['1'].path, 'D:\\Jocuri\\SteamLibrary');
  assert.strictEqual(o.libraryfolders['0'].apps['228980'], '123');
});

test('vdf: appmanifest cu comentarii si BOM', () => {
  const o = parseVdf('\uFEFF// comentariu\n"AppState"\n{\n "appid" "570"\n "name" "Joc \\"special\\""\n "StateFlags" "4"\n}');
  assert.strictEqual(o.AppState.appid, '570');
  assert.strictEqual(o.AppState.name, 'Joc "special"');
});

// ---------- categorii ----------
test('categorize: cazuri cunoscute', () => {
  assert.strictEqual(categorize('Google Chrome', 'C:\\x\\chrome.exe'), 'web');
  assert.strictEqual(categorize('Mozilla Firefox', ''), 'web');
  assert.strictEqual(categorize('Spotify', ''), 'media');
  assert.strictEqual(categorize('VLC media player', ''), 'media');
  assert.strictEqual(categorize('Steam', 'steam.exe'), 'launchers');
  assert.strictEqual(categorize('Epic Games Launcher', ''), 'launchers');
  assert.strictEqual(categorize('GOG GALAXY', ''), 'launchers');
  assert.strictEqual(categorize('Notepad', 'notepad.exe'), 'apps');
});

test('categorize: fara potriviri false pe cuvinte intregi', () => {
  assert.strictEqual(categorize('Switch Sound File Converter', ''), 'apps'); // contine "itch"
  assert.strictEqual(categorize('Pitchfork Editor', ''), 'apps');
});

test('isJunk: scurtaturi inutile', () => {
  assert.ok(isJunk('Uninstall Foo'));
  assert.ok(isJunk('Foo Readme'));
  assert.ok(isJunk('Visual C++ Redistributable'));
  assert.ok(!isJunk('Google Chrome'));
});

// ---------- laptop ----------
test('isLaptopFrom: carcasa are prioritate fata de baterie', () => {
  assert.strictEqual(isLaptopFrom({ battery: false, chassis: [10] }), true);
  assert.strictEqual(isLaptopFrom({ battery: true, chassis: [3] }), false);   // desktop cu UPS
  assert.strictEqual(isLaptopFrom({ battery: true, chassis: [] }), true);
  assert.strictEqual(isLaptopFrom({ battery: false, chassis: [2] }), false);
  assert.strictEqual(isLaptopFrom(null), false);
});

// ---------- biblioteca ----------
test('applyOverrides: ascunde si muta', () => {
  const items = [{ id: 'a', cat: 'apps' }, { id: 'b', cat: 'apps' }, { id: 'c', cat: 'games' }];
  const r = applyOverrides(items, { hidden: ['a'], moved: { b: 'games', c: 'nu-exista' } });
  assert.strictEqual(r.hiddenCount, 1);
  assert.deepStrictEqual(r.items.map(i => i.id + ':' + i.cat), ['b:games', 'c:games']);
  assert.strictEqual(items[1].cat, 'apps'); // originalul ramane neschimbat
});

// ---------- setari ----------
test('settings: salvare, reincarcare si date stricate', () => {
  const dir = tmp();
  const s = createSettings(dir);
  assert.strictEqual(s.get().mode, 'dark');
  s.set({ mode: 'light', hidden: ['x'] });
  const s2 = createSettings(dir);
  assert.strictEqual(s2.get().mode, 'light');
  assert.deepStrictEqual(s2.get().hidden, ['x']);
  fs.writeFileSync(path.join(dir, 'settings.json'), '{ nu e json');
  assert.strictEqual(createSettings(dir).get().mode, 'dark');
});

test('settings: sanitize refuza valori periculoase', () => {
  const r = sanitize({ background: '../../etc/passwd', seed: [1, 2, 999], mode: 'x', moved: { a: 'games', b: 'hack' } });
  assert.strictEqual(r.background, undefined);
  assert.strictEqual(r.seed, undefined);
  assert.strictEqual(r.mode, undefined);
  assert.deepStrictEqual(r.moved, { a: 'games' });
  assert.strictEqual(sanitize({ background: 'background.png' }).background, 'background.png');
});

// ---------- paleta ----------
test('paleta: rezerva produce culori valide in ambele moduri', async () => {
  for (const mode of ['dark', 'light']) {
    const p = await buildPalette([240, 130, 80], mode, () => Promise.reject(new Error('lipseste')));
    assert.strictEqual(p.engine, 'fallback');
    for (const k of KEYS) assert.match(p[k], /^#[0-9a-f]{6}$/i, k);
  }
  const d = fallbackPalette([100, 150, 250], 'dark'), l = fallbackPalette([100, 150, 250], 'light');
  assert.notStrictEqual(d.surf, l.surf);
});

test('paleta: foloseste biblioteca Material cand exista', async () => {
  const fake = {
    argbFromRgb: () => 1,
    hexFromArgb: n => '#' + ('000000' + (n & 0xffffff).toString(16)).slice(-6),
    themeFromSourceColor: () => {
      const s = { primary: 0xff0000, onPrimary: 1, primaryContainer: 2, onPrimaryContainer: 3, secondary: 4, tertiary: 5, surface: 6, onSurface: 7, surfaceVariant: 8, onSurfaceVariant: 9, outline: 10 };
      return { schemes: { dark: s, light: s } };
    }
  };
  const p = await buildPalette([1, 2, 3], 'dark', async () => fake);
  assert.strictEqual(p.engine, 'material');
  assert.strictEqual(p.pri, '#ff0000');
});

test('paleta: rezultat invalid de la biblioteca => rezerva', async () => {
  const bad = { argbFromRgb: () => 1, hexFromArgb: () => 'rosu', themeFromSourceColor: () => ({ schemes: { dark: {}, light: {} } }) };
  const p = await buildPalette([1, 2, 3], 'dark', async () => bad);
  assert.strictEqual(p.engine, 'fallback');
});

test('color: culoarea dominanta ignora grii', () => {
  const px = [];
  for (let i = 0; i < 100; i++) px.push(128, 128, 128, 255);   // gri
  for (let i = 0; i < 30; i++) px.push(255, 100, 0, 255);      // portocaliu (RGBA)
  const s = dominantSeed(Buffer.from(px), 'rgba');
  assert.ok(s[0] > 200 && s[2] < 50, JSON.stringify(s));
  const bgra = Buffer.from([0, 100, 255, 255]); // B=0,G=100,R=255
  assert.deepStrictEqual(dominantSeed(bgra, 'bgra'), [255, 100, 0]);
  assert.strictEqual(dominantSeed(Buffer.from([128, 128, 128, 255]), 'rgba'), null);
});

// ---------- scanner ----------
test('scanner: Steam (mai multe biblioteci, doar jocuri instalate)', async () => {
  const root = tmp();
  const steam = path.join(root, 'Steam'), lib2 = path.join(root, 'Biblioteca2');
  fs.mkdirSync(path.join(steam, 'steamapps'), { recursive: true });
  fs.mkdirSync(path.join(lib2, 'steamapps'), { recursive: true });
  fs.mkdirSync(path.join(steam, 'appcache', 'librarycache'), { recursive: true });
  const esc = p => p.replace(/\\/g, '\\\\');
  fs.writeFileSync(path.join(steam, 'steamapps', 'libraryfolders.vdf'),
    '"libraryfolders"\n{\n"0"\n{\n"path" "' + esc(steam) + '"\n}\n"1"\n{\n"path" "' + esc(lib2) + '"\n}\n}\n');
  const acf = (id, name, flags) => '"AppState"\n{\n"appid" "' + id + '"\n"name" "' + name + '"\n"StateFlags" "' + flags + '"\n}\n';
  fs.writeFileSync(path.join(steam, 'steamapps', 'appmanifest_100.acf'), acf(100, 'Joc Unu', 4));
  fs.writeFileSync(path.join(lib2, 'steamapps', 'appmanifest_200.acf'), acf(200, 'Joc Doi', 4));
  fs.writeFileSync(path.join(lib2, 'steamapps', 'appmanifest_300.acf'), acf(300, 'Joc Neterminat', 1026));
  fs.writeFileSync(path.join(steam, 'steamapps', 'appmanifest_228980.acf'), acf(228980, 'Steamworks Common Redistributables', 4));
  fs.writeFileSync(path.join(steam, 'appcache', 'librarycache', '100_library_600x900.jpg'), 'x');
  const items = await scanner.scanSteam(steam);
  assert.deepStrictEqual(items.map(i => i.name).sort(), ['Joc Doi', 'Joc Unu']);
  const one = items.find(i => i.appid === '100');
  assert.ok(one.icon && one.icon.startsWith('file:'), 'coperta lipseste');
  assert.strictEqual(items.find(i => i.appid === '200').icon, null);
  assert.strictEqual(one.cat, 'games');
});

test('scanner: Epic Games', async () => {
  const dir = tmp();
  const item = (o) => JSON.stringify(Object.assign({ CatalogNamespace: 'ns', CatalogItemId: 'cid', InstallLocation: 'C:\\Games\\X', LaunchExecutable: 'x.exe' }, o));
  fs.writeFileSync(path.join(dir, 'a.item'), item({ DisplayName: 'Joc Epic', AppName: 'Sugar', AppCategories: ['public', 'games'] }));
  fs.writeFileSync(path.join(dir, 'b.item'), item({ DisplayName: 'Aplicatie', AppName: 'App', AppCategories: ['applications'] }));
  fs.writeFileSync(path.join(dir, 'c.item'), item({ DisplayName: 'Neterminat', AppName: 'Inc', bIsIncompleteInstall: true }));
  fs.writeFileSync(path.join(dir, 'd.item'), 'stricat');
  const items = await scanner.scanEpic(dir);
  assert.strictEqual(items.length, 1);
  assert.strictEqual(items[0].uri, 'com.epicgames.launcher://apps/ns%3Acid%3ASugar?action=launch&silent=true');
});

test('scanner: scurtaturi din meniul Start', async () => {
  const root = tmp();
  const bin = path.join(root, 'bin');
  fs.mkdirSync(bin);
  const exe = n => { const p = path.join(bin, n); fs.writeFileSync(p, ''); return p; };
  const targets = { 'Google Chrome': exe('chrome.exe'), 'Spotify': exe('spotify.exe'), 'Uninstall Foo': exe('un.exe'), 'Editor': exe('ed.exe'), 'Duplicat': exe('ed.exe'), 'Lipsa': path.join(bin, 'nu-exista.exe') };
  const menu = path.join(root, 'Programs', 'Sub');
  fs.mkdirSync(menu, { recursive: true });
  for (const n of Object.keys(targets)) fs.writeFileSync(path.join(menu, n + '.lnk'), '');
  const deps = { readShortcutLink: p => ({ target: targets[path.basename(p, '.lnk')] }) };
  const items = await scanner.scanStartMenu(deps, [path.join(root, 'Programs')]);
  const by = Object.fromEntries(items.map(i => [i.name, i.cat]));
  assert.strictEqual(by['Google Chrome'], 'web');
  assert.strictEqual(by['Spotify'], 'media');
  assert.strictEqual(by['Editor'] || by['Duplicat'] ? 'apps' : 'lipsa', 'apps');
  assert.strictEqual(Object.keys(by).length, 3, JSON.stringify(by)); // fara Uninstall, fara Lipsa, fara duplicat
});

test('scanner: Get-StartApps (obiect unic, lista, gunoi)', () => {
  assert.strictEqual(scanner.parseStartApps('{"Name":"Calculator","AppID":"Microsoft.Calc_8wekyb3d8bbwe!App"}').length, 1);
  assert.strictEqual(scanner.parseStartApps('[{"Name":"A","AppID":"x!y"},{"Name":"B","AppID":"C:\\\\b.exe"}]').length, 1);
  assert.deepStrictEqual(scanner.parseStartApps('nu e json'), []);
  assert.deepStrictEqual(scanner.parseStartApps(''), []);
});

test('scanner: scanAll in modul demo', async () => {
  const items = await scanner.scanAll({ platform: 'linux' });
  assert.ok(items.length > 10);
  const cats = new Set(items.map(i => i.cat));
  for (const c of ['games', 'apps', 'media', 'web', 'launchers']) assert.ok(cats.has(c), c);
  assert.strictEqual(new Set(items.map(i => i.id)).size, items.length, 'id-uri duplicate');
});

test('scanner: mapLimit nu depaseste limita si ignora erorile', async () => {
  let active = 0, peak = 0;
  const r = await scanner.mapLimit([1, 2, 3, 4, 5, 6], 2, async n => {
    active++; peak = Math.max(peak, active);
    await new Promise(r => setTimeout(r, 5));
    active--;
    if (n === 3) throw new Error('x');
    return n * 2;
  });
  assert.ok(peak <= 2);
  assert.deepStrictEqual(r, [2, 4, undefined, 8, 10, 12]);
});

// ---------- jocuri adaugate manual ----------
test('settings: manual — pastreaza valorile bune, refuza restul', () => {
  const ok = { id: 'manual:0123456789ab', name: ' Joc ', path: 'C:\\Jocuri\\joc.exe', cat: 'games' };
  const r = sanitize({ manual: [
    ok,
    { id: 'manual:0123456789ab', name: 'x', path: 'C:\\a.txt', cat: 'games' },   // nu e exe/lnk
    { id: 'altceva', name: 'x', path: 'C:\\a.exe', cat: 'games' },               // id invalid
    { id: 'manual:0123456789ac', name: 'x', path: 'C:\\a.exe', cat: 'hack' },    // categorie invalida
    { id: 'manual:0123456789ad', name: '', path: 'C:\\a.exe', cat: 'games' },    // fara nume
    null, 'text', 5
  ] });
  assert.strictEqual(r.manual.length, 1);
  assert.strictEqual(r.manual[0].name, 'Joc');
  assert.deepStrictEqual(sanitize({ manual: 'x' }).manual, undefined);
});

test('settings: manual — se salveaza si se reincarca', () => {
  const dir = tmp();
  const s = createSettings(dir);
  assert.deepStrictEqual(s.get().manual, []);
  s.set({ manual: [{ id: 'manual:0123456789ab', name: 'Joc', path: 'C:\\joc.exe', cat: 'games' }] });
  assert.strictEqual(createSettings(dir).get().manual[0].name, 'Joc');
});

test('library: manualToItems si ascunderea/mutarea lor', () => {
  const list = [{ id: 'manual:aaaaaaaaaaaa', name: 'A', path: 'C:\\a.exe', cat: 'games' },
                { id: 'manual:bbbbbbbbbbbb', name: 'B', path: 'C:\\b.exe', cat: 'games' }];
  const items = manualToItems(list, { 'manual:aaaaaaaaaaaa': 'data:x' });
  assert.strictEqual(items[0].kind, 'manual');
  assert.strictEqual(items[0].target, 'C:\\a.exe');
  assert.strictEqual(items[0].icon, 'data:x');
  assert.strictEqual(items[1].icon, null);
  const r = applyOverrides(items, { hidden: ['manual:aaaaaaaaaaaa'], moved: { 'manual:bbbbbbbbbbbb': 'apps' } });
  assert.deepStrictEqual(r.items.map(i => i.id + ':' + i.cat), ['manual:bbbbbbbbbbbb:apps']);
  assert.strictEqual(r.hiddenCount, 1);
});

// ---------- recente, pornire cu Windows ----------
test('settings: recent — pastreaza ultimele 40 si refuza valori invalide', () => {
  const recent = {};
  for (let i = 0; i < 60; i++) recent['steam:' + i] = 1000 + i;
  recent['rau'] = 'azi'; recent['nan'] = NaN; recent['x'.repeat(200)] = 5;
  const r = sanitize({ recent }).recent;
  assert.strictEqual(Object.keys(r).length, 40);
  assert.ok(r['steam:59'] && !r['steam:0'] && !r.rau && !r.nan);
  assert.strictEqual(sanitize({ recent: [1, 2] }).recent, undefined);
});

test('settings: autostart — doar boolean, salvat si reincarcat', () => {
  assert.strictEqual(sanitize({ autostart: 'da' }).autostart, undefined);
  assert.strictEqual(sanitize({ autostart: true }).autostart, true);
  const dir = tmp();
  const s = createSettings(dir);
  assert.strictEqual(s.get().autostart, false);
  s.set({ autostart: true, recent: { 'steam:1': 5 } });
  const again = createSettings(dir).get();
  assert.strictEqual(again.autostart, true);
  assert.strictEqual(again.recent['steam:1'], 5);
});

test('library: withRecent adauga `last` doar elementelor pornite', () => {
  const items = [{ id: 'a' }, { id: 'b' }];
  const r = withRecent(items, { b: 123 });
  assert.strictEqual(r[0].last, undefined);
  assert.strictEqual(r[1].last, 123);
  assert.strictEqual(items[1].last, undefined);           // originalul ramane neatins
  assert.strictEqual(withRecent(items, undefined), items);
});

test('settings: firstRunDone — doar boolean, implicit fals, salvat', () => {
  assert.strictEqual(sanitize({ firstRunDone: 'da' }).firstRunDone, undefined);
  const dir = tmp();
  const st = createSettings(dir);
  assert.strictEqual(st.get().firstRunDone, false);
  st.set({ firstRunDone: true });
  assert.strictEqual(createSettings(dir).get().firstRunDone, true);
});

test('settings: Steam — cheie 32 hex, ID 17 cifre, implicit oprit', () => {
  assert.strictEqual(sanitize({ steamApiKey: 'abc' }).steamApiKey, undefined);
  assert.strictEqual(sanitize({ steamId: '123' }).steamId, undefined);
  const key = 'A1b2C3d4E5f60718293a4b5c6d7e8f90';
  assert.strictEqual(sanitize({ steamApiKey: key }).steamApiKey, key);
  assert.strictEqual(sanitize({ steamId: '76561198000000000' }).steamId, '76561198000000000');
  const dir = tmp();
  const st = createSettings(dir);
  assert.strictEqual(st.get().steamEnabled, false);
  st.set({ steamEnabled: true, steamId: '76561198000000000' });
  assert.strictEqual(createSettings(dir).get().steamId, '76561198000000000');
});

test('system: parseWlan citeste reteaua (engleza si romana) si keyCommand', () => {
  const en = '    Name : Wi-Fi\n    State                  : connected\n    SSID                   : Acasa 5G\n    BSSID                  : aa:bb\n    Signal                 : 87%\n';
  const ro = '    Stare                  : conectat\n    SSID                   : Retea RO\n    Semnal                 : 64%\n';
  assert.deepStrictEqual(parseWlan(en), { ok: true, ssid: 'Acasa 5G', signal: 87 });
  assert.deepStrictEqual(parseWlan(ro), { ok: true, ssid: 'Retea RO', signal: 64 });
  assert.strictEqual(parseWlan('    State : disconnected\n    SSID : x\n').ok, false);
  assert.strictEqual(parseWlan('Nu exista interfata').ok, false);
  assert.strictEqual(parseWlan(null).ok, false);
  assert.ok(keyCommand('volup').includes('[char]175') && keyCommand('volup').includes('1..5'));
  assert.ok(keyCommand('mute').includes('1..1'));
  assert.strictEqual(keyCommand('format-c'), null);
});

test('debug: jurnalul tine maxim 200 de intrari, iar raportul ascunde cheia Steam', () => {
  const log = createLog();
  for (let i = 0; i < MAX_LOG + 25; i++) log.add('t', 'm' + i);
  assert.strictEqual(log.all().length, MAX_LOG);
  assert.strictEqual(log.all()[0].message, 'm25');
  log.add('x', 'a'.repeat(5000));
  assert.ok(log.all().pop().message.length <= 600);
  const key = 'A1b2C3d4E5f60718293a4b5c6d7e8f90';
  const txt = formatReport({
    now: 0, app: { versiune: '1.0' }, system: {}, perf: { fps_acum: 60 }, pads: [{ index: 0, id: 'Xbox 360', mapping: 'standard', buttons: 17, axes: 4 }],
    library: { elemente: 3 }, scan: {}, settings: { steamApiKey: key, steamId: '76561198000000000', recent: { a: 1 }, manual: [1, 2], hidden: [] },
    log: [{ t: 0, source: 'lansare', message: 'nu merge' }]
  });
  assert.ok(!txt.includes(key), 'cheia nu trebuie sa apara');
  assert.ok(txt.includes('Xbox 360') && txt.includes('fps_acum') && txt.includes('[lansare] nu merge'));
  assert.ok(txt.includes('2 elemente'));
  assert.strictEqual(safeSettings({ steamApiKey: '' }).steamApiKey, '');
  assert.ok(formatReport({}).includes('Niciun controler detectat'));
});

test('erori: mesaje clare pentru lansare', () => {
  assert.ok(friendlyLaunchError('manual', { code: 'ENOENT' }).includes('Rescanează'));
  assert.ok(friendlyLaunchError('manual', new Error('Fișierul nu mai există: C:\\x.exe')).includes('nu a fost găsit'));
  assert.ok(friendlyLaunchError('manual', { code: 'UNKNOWN', message: 'spawn x UNKNOWN' }).includes('administrator'));
  assert.ok(friendlyLaunchError('manual', new Error('The requested operation requires elevation. 740')).includes('administrator'));
  assert.ok(friendlyLaunchError('manual', { code: 'EACCES' }).includes('refuzat'));
  assert.ok(friendlyLaunchError('steam', new Error('x')).includes('Steam'));
  assert.ok(friendlyLaunchError('epic', new Error('x')).includes('Epic'));
  assert.ok(friendlyLaunchError('lnk', new Error('ciudat')).includes('ciudat'));
});

test('settings: interfata nu primeste cheia Steam, nici in clar, nici criptata', () => {
  const key = 'A1b2C3d4E5f60718293a4b5c6d7e8f90';
  const a = publicSettings({ steamApiKey: key, steamKeyEnc: '', steamKeyHint: '', mode: 'dark' });
  assert.ok(!('steamApiKey' in a) && !('steamKeyEnc' in a));
  assert.strictEqual(a.steamKeySet, true);
  assert.strictEqual(a.steamKeyHint, '8f90');
  assert.strictEqual(a.steamKeyEncrypted, false);
  const b = publicSettings({ steamApiKey: '', steamKeyEnc: 'QUJD', steamKeyHint: 'ab12' });
  assert.ok(!('steamKeyEnc' in b));
  assert.deepStrictEqual([b.steamKeySet, b.steamKeyHint, b.steamKeyEncrypted], [true, 'ab12', true]);
  assert.strictEqual(publicSettings({ steamApiKey: '', steamKeyEnc: '' }).steamKeySet, false);
  assert.strictEqual(sanitize({ steamKeyEnc: 'nu e base64!!' }).steamKeyEnc, undefined);
  assert.strictEqual(sanitize({ steamKeyHint: 'zzzz' }).steamKeyHint, undefined);
});

test('settings: last — doar {cat, key} valide', () => {
  assert.deepStrictEqual(sanitize({ last: { cat: 'games', key: 'steam:1' } }).last, { cat: 'games', key: 'steam:1' });
  assert.strictEqual(sanitize({ last: { cat: 5, key: 'x' } }).last, undefined);
  assert.strictEqual(sanitize({ last: { cat: 'a'.repeat(50), key: 'x' } }).last, undefined);
  assert.strictEqual(sanitize({ last: 'games' }).last, undefined);
});

test('retea: clasificare WiFi / cablu / fara conexiune', () => {
  const v4 = (address, internal) => [{ family: 'IPv4', address, internal: !!internal }];
  const wifi = classifyNetwork({ 'Wi-Fi': v4('192.168.1.5') }, { ok: true, ssid: 'Acasa', signal: 80 }, true);
  assert.deepStrictEqual(wifi, { type: 'wifi', ssid: 'Acasa', signal: 80, internet: true });
  assert.strictEqual(classifyNetwork({ Ethernet: v4('192.168.1.9') }, { ok: false }, true).type, 'lan');
  assert.strictEqual(classifyNetwork({ Ethernet: v4('192.168.1.9') }, { ok: false }, false).internet, false);
  assert.strictEqual(classifyNetwork({ 'vEthernet (WSL)': v4('172.20.0.1'), 'VMware Network Adapter VMnet1': v4('192.168.5.1'), Loopback: v4('127.0.0.1', true) }, { ok: false }, true).type, 'none');
  assert.strictEqual(classifyNetwork({ Ethernet: v4('169.254.3.4') }, { ok: false }, true).type, 'none');
  assert.deepStrictEqual(classifyNetwork({}, null, true), { type: 'none', ssid: null, signal: null, internet: false });
});

test('wifi: parsarea retelelor si a profilelor (engleza si romana)', () => {
  const en = 'SSID 1 : Acasa 5G\n    Authentication          : WPA2-Personal\n    BSSID 1                 : aa\n         Signal             : 87%\n    BSSID 2                 : bb\n         Signal             : 60%\n\nSSID 2 : Cafenea\n    Authentication          : Open\n         Signal             : 40%\n\nSSID 3 : \n    Authentication : Open\n         Signal : 50%\n';
  const list = parseNetworks(en);
  assert.deepStrictEqual(list.map(n => n.ssid), ['Acasa 5G', 'Cafenea']);
  assert.strictEqual(list[0].signal, 87);
  assert.strictEqual(list[0].auth, 'WPA2-Personal');
  const ro = 'SSID 1 : Retea RO\n    Autentificare           : WPA2-Personal\n         Semnal             : 71%\n';
  assert.deepStrictEqual(parseNetworks(ro), [{ ssid: 'Retea RO', signal: 71, auth: 'WPA2-Personal' }]);
  assert.deepStrictEqual(parseNetworks(null), []);
  assert.deepStrictEqual(parseProfiles('    All User Profile     : Acasa 5G\n    All User Profile     : Birou\n'), ['Acasa 5G', 'Birou']);
  assert.deepStrictEqual(parseProfiles('    Profil Toți utilizatorii : Retea RO\n'), ['Retea RO']);
});

test('wifi: tipuri de retea, profil XML sigur, validari', () => {
  assert.strictEqual(wifiKind('WPA2-Enterprise').unsupported, true);
  assert.strictEqual(wifiKind('Open').open, true);
  assert.strictEqual(wifiKind('WPA3-Personal').authentication, 'WPA3SAE');
  assert.strictEqual(wifiKind('WPA2-Personal').authentication, 'WPA2PSK');
  const xml = buildProfileXml('A&B <x>', 'pa"ss&1234', 'WPA2-Personal');
  assert.ok(xml.includes('<name>A&amp;B &lt;x&gt;</name>') && xml.includes('pa&quot;ss&amp;1234'));
  assert.ok(!xml.includes('A&B <x>') && !xml.includes('pa"ss&1234'));
  // alternative: Windows respinge uneori o varianta, deci avem mai multe de incercat
  assert.strictEqual(wifiKind('WPA3-Personal').variants.length, 3);
  assert.ok(buildProfileXml('R', 'parola123', 'WPA3-Personal', 0).includes('<transitionMode xmlns="http://www.microsoft.com/networking/WLAN/profile/v4">true</transitionMode>'));
  assert.ok(buildProfileXml('R', 'parola123', 'WPA3-Personal', 1).includes('>false</transitionMode>'));
  assert.ok(buildProfileXml('R', 'parola123', 'WPA3-Personal', 2).includes('<authentication>WPA2PSK</authentication>'));
  assert.ok(!buildProfileXml('R', 'parola123', 'WPA2-Personal', 0).includes('transitionMode'));
  assert.ok(buildProfileXml('R', 'parola123', 'WPA2-Personal', 1).includes('WPA3SAE'));
  const open = buildProfileXml('Cafenea', null, 'Open');
  assert.ok(open.includes('<authentication>open</authentication>') && !open.includes('sharedKey'));
  assert.strictEqual(validateWifi('Acasa', 'parola123'), '');
  assert.strictEqual(validateWifi('Acasa', null), '');
  assert.ok(validateWifi('', 'parola123'));
  assert.ok(validateWifi('a'.repeat(40), 'parola123'));
  assert.ok(validateWifi('Acasa', 'scurta'));
  assert.ok(validateWifi('Acasa', 'x'.repeat(64)));
  assert.ok(validateWifi('Aca\nsa', 'parola123'));
  assert.ok(validateWifi(5, 'parola123'));
  assert.strictEqual(isLocationError('The network shell commands for wireless networks require location permission'), true);
  assert.strictEqual(isLocationError('Interface Wi-Fi'), false);
});

const KEY = 'A1b2C3d4E5f60718293a4b5c6d7e8f90', SID = '76561198000000000';
const fakeFetch = (status, body) => async () => ({ status, json: async () => { if (body === 'bad') throw new Error('x'); return body; } });

test('steam: lista bibliotecii — raspuns bun, profil privat, erori', async () => {
  const ok = await fetchOwned(fakeFetch(200, { response: { game_count: 3, games: [
    { appid: 10, name: ' Zeta ', playtime_forever: 90, rtime_last_played: 5 },
    { appid: 20, name: 'Alfa', playtime_forever: 0 },
    { appid: 'x', name: 'Rau' }, { appid: 30, name: '' }, null
  ] } }), KEY, SID);
  assert.strictEqual(ok.ok, true);
  assert.deepStrictEqual(ok.games.map(g => g.appid), [10, 20]);
  assert.strictEqual(ok.games[0].name, 'Zeta');
  assert.strictEqual((await fetchOwned(fakeFetch(200, { response: {} }), KEY, SID)).reason, 'private');
  assert.strictEqual((await fetchOwned(fakeFetch(403, {}), KEY, SID)).reason, 'badkey');
  assert.strictEqual((await fetchOwned(fakeFetch(429, {}), KEY, SID)).reason, 'rate');
  assert.strictEqual((await fetchOwned(fakeFetch(500, {}), KEY, SID)).reason, 'http');
  assert.strictEqual((await fetchOwned(fakeFetch(200, 'bad'), KEY, SID)).reason, 'format');
  assert.strictEqual((await fetchOwned(fakeFetch(200, { nu: 1 }), KEY, SID)).reason, 'format');
  assert.strictEqual((await fetchOwned(async () => { throw new Error('offline'); }, KEY, SID)).reason, 'network');
  assert.strictEqual((await fetchOwned(fakeFetch(200, {}), 'scurta', SID)).reason, 'config');
  assert.strictEqual((await fetchOwned(fakeFetch(200, {}), KEY, '123')).reason, 'config');
  // cheia nu apare niciodata intr-un mesaj de eroare
  for (const r of ['config', 'badkey', 'rate', 'private', 'network', 'http', 'format']) assert.ok(!reasonText(r).includes(KEY));
});

test('steam: doar jocurile neinstalate, sortate; ore jucate', () => {
  const games = [{ appid: 2, name: 'Beta', minutes: 30 }, { appid: 1, name: 'Alfa', minutes: 600 }, { appid: 3, name: 'Gama', minutes: 0 }];
  const items = toItems(games, new Set(['2', 3]));
  assert.deepStrictEqual(items.map(i => i.name), ['Alfa']);
  assert.strictEqual(items[0].id, 'steamlib:1');
  assert.strictEqual(items[0].cat, 'steamlib');
  assert.strictEqual(items[0].appid, '1');
  assert.strictEqual(toItems(games, new Set()).length, 3);
  assert.strictEqual(playtimeText(0), 'Nejucat');
  assert.strictEqual(playtimeText(45), '45 min jucate');
  assert.strictEqual(playtimeText(90), '1.5 h jucate');
  assert.strictEqual(playtimeText(600), '10 h jucate');
  assert.ok(ownedUrl(KEY, SID).startsWith('https://api.steampowered.com/'));
});

// ---------- poze / muzica / video ----------
test('media: scanMedia gaseste doar tipul cerut, in subfoldere, in ordine', async () => {
  const dir = tmp();
  fs.mkdirSync(path.join(dir, 'Vacanta'));
  fs.mkdirSync(path.join(dir, 'a', 'b', 'c', 'd', 'e'), { recursive: true });
  for (const f of ['z.jpg', 'a_poza.PNG', 'nota.txt', 'cantec.mp3', 'Vacanta/mare.jpeg', '.ascuns.jpg', 'a/b/c/d/e/prea-adanc.jpg', 'film.mp4'])
    fs.writeFileSync(path.join(dir, f), 'x');
  const photos = await scanMedia('photos', dir);
  assert.deepStrictEqual(photos.map(p => p.name), ['a poza', 'mare', 'z']);
  assert.strictEqual(photos[1].sub, 'Vacanta');
  assert.ok(photos[0].url.startsWith('file:///'));
  assert.deepStrictEqual((await scanMedia('music', dir)).map(p => p.name), ['cantec']);
  assert.deepStrictEqual((await scanMedia('videos', dir)).map(p => p.name), ['film']);
  assert.deepStrictEqual(await scanMedia('docs', dir), []);
  assert.deepStrictEqual(await scanMedia('photos', path.join(dir, 'nu-exista')), []);
  assert.strictEqual((await scanMedia('photos', dir, { max: 1 })).length, 1);
});

test('media: numele cu spatii si diacritice devin adrese valide', async () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'Poză cu #hash.jpg'), 'x');
  const [p] = await scanMedia('photos', dir);
  assert.strictEqual(p.name, 'Poză cu #hash');
  assert.ok(!/ |#hash/.test(p.url.replace(/^file:\/\/\//, '')) || p.url.includes('%23'));
  assert.ok(p.url.includes('%23hash'));
});

const PadKind = require('../src/lib/padkind');
test('controler: detectia dupa nume', () => {
  assert.strictEqual(PadKind.detectKind('Xbox 360 Controller (XInput STANDARD GAMEPAD)'), 'xbox');
  assert.strictEqual(PadKind.detectKind('8BitDo Ultimate 2C Wired Controller (Vendor: 2dc8 Product: 310a)'), 'xbox');
  assert.strictEqual(PadKind.detectKind('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)'), 'ps');
  assert.strictEqual(PadKind.detectKind('PLAYSTATION(R)3 Controller (Vendor: 054c Product: 0268)'), 'ps');
  assert.strictEqual(PadKind.detectKind('Generic USB Joystick'), null);
  assert.strictEqual(PadKind.detectKind(''), null);
});
test('controler: stilul efectiv urmeaza setarea', () => {
  const xb = 'Xbox 360 Controller (XInput STANDARD GAMEPAD)';
  assert.strictEqual(PadKind.effectiveKind('ps', xb), 'ps');
  assert.strictEqual(PadKind.effectiveKind('xbox', ''), 'xbox');
  assert.strictEqual(PadKind.effectiveKind('auto', xb), 'xbox');
  assert.strictEqual(PadKind.effectiveKind('auto', 'Generic USB Joystick'), 'ps');
  assert.strictEqual(PadKind.effectiveKind('auto', ''), 'ps');
});
test('controler: textele butoanelor se traduc pentru Xbox', () => {
  assert.strictEqual(PadKind.glyphs('✕ Selectează · ○ Înapoi · △ Opțiuni · □ Șterge', 'xbox'), 'A Selectează · B Înapoi · Y Opțiuni · X Șterge');
  assert.strictEqual(PadKind.glyphs('L1/R1 Cursor · Start Gata', 'xbox'), 'LB/RB Cursor · Menu Gata');
  assert.strictEqual(PadKind.glyphs('Select Meniu rapid', 'xbox'), 'Back Meniu rapid');
  assert.strictEqual(PadKind.glyphs('Selectează Startup', 'xbox'), 'Selectează Startup');
  assert.strictEqual(PadKind.glyphs('✕ Selectează', 'ps'), '✕ Selectează');
  assert.strictEqual(PadKind.padNames('xbox')[0], 'A');
  assert.strictEqual(PadKind.padNames('ps')[3], '△');
});
test('setari: padStyle acceptat doar cu valori cunoscute', () => {
  const { sanitize } = require('../src/lib/settings');
  const { DEFAULTS } = require('../src/lib/settings');
  assert.strictEqual(DEFAULTS.padStyle, 'ps');
  assert.strictEqual(sanitize({ padStyle: 'xbox' }).padStyle, 'xbox');
  assert.strictEqual(sanitize({ padStyle: 'auto' }).padStyle, 'auto');
  assert.strictEqual(sanitize({ padStyle: 'nintendo' }).padStyle, undefined);
});

test('setari: covers si mediaDirs se curata', () => {
  const { sanitize } = require('../src/lib/settings');
  const r = sanitize({
    covers: { 'manual:1': 'cover-0123456789ab-1700000000000.png', 'x': '../../evil.png', 'y': 5 },
    mediaDirs: { photos: 'D:\\Poze', music: '', videos: 7, altceva: 'C:\\' }
  });
  assert.deepStrictEqual(r.covers, { 'manual:1': 'cover-0123456789ab-1700000000000.png' });
  assert.deepStrictEqual(r.mediaDirs, { photos: 'D:\\Poze' });
  assert.strictEqual(sanitize({ covers: [1, 2], mediaDirs: 'x' }).covers, undefined);
});

test('setari: themeColor doar auto sau #rrggbb', () => {
  const { sanitize, DEFAULTS } = require('../src/lib/settings');
  assert.strictEqual(DEFAULTS.themeColor, 'auto');
  assert.strictEqual(sanitize({ themeColor: '#4f8cff' }).themeColor, '#4f8cff');
  assert.strictEqual(sanitize({ themeColor: 'auto' }).themeColor, 'auto');
  assert.strictEqual(sanitize({ themeColor: 'red' }).themeColor, undefined);
  assert.strictEqual(sanitize({ themeColor: '#12345' }).themeColor, undefined);
  assert.strictEqual(sanitize({ themeColor: 'url(x)' }).themeColor, undefined);
});
test('controler: PS devine Guide pe Xbox', () => {
  assert.strictEqual(PadKind.glyphs('Apasă PS sau Enter', 'xbox'), 'Apasă Guide sau Enter');
  assert.strictEqual(PadKind.glyphs('sau ✕ / Start pe controler', 'xbox'), 'sau A / Menu pe controler');
  assert.strictEqual(PadKind.glyphs('Apasă PS sau Enter', 'ps'), 'Apasă PS sau Enter');
});

test('browser: adresa sau cautare', () => {
  const b = require('../src/lib/browserlib');
  assert.strictEqual(b.normalizeInput('youtube.com'), 'https://youtube.com');
  assert.strictEqual(b.normalizeInput('https://a.ro/x?y=1'), 'https://a.ro/x?y=1');
  assert.strictEqual(b.normalizeInput('localhost:3000'), 'http://localhost:3000');
  assert.strictEqual(b.normalizeInput('  '), '');
  assert.ok(b.normalizeInput('pisici dragute').startsWith(b.SEARCH + 'pisici%20dragute'));
  assert.ok(b.normalizeInput('javascript:alert(1)').startsWith(b.SEARCH));
  assert.ok(b.normalizeInput('file:///C:/x').startsWith(b.SEARCH));
});

test('browser: doar http(s) si pagina de start', () => {
  const b = require('../src/lib/browserlib');
  assert.ok(b.isAllowedUrl('https://exemplu.ro/', ''));
  assert.ok(b.isAllowedUrl('http://x.ro', ''));
  assert.ok(!b.isAllowedUrl('javascript:alert(1)', ''));
  assert.ok(!b.isAllowedUrl('file:///C:/Windows/win.ini', '/app/home.html'));
  assert.ok(b.isAllowedUrl('file:///app/home.html?lang=en', '/app/home.html'));
  assert.ok(!b.isAllowedUrl('data:text/html,hi', ''));
  assert.strictEqual(b.mapKey('Enter'), 'Return');
  assert.strictEqual(b.mapKey('F12'), null);
});

// ---------- Linux ----------
test('linux: fisiere .desktop — citire, traducere, filtre', () => {
  const df = require('../src/lib/desktopfile');
  const txt = '\uFEFF# comentariu\n[Desktop Entry]\nType=Application\nName=Fișiere\nName[ro]=Fișierele mele\nExec=nemo %U\nIcon=folder\nCategories=Utility;\n\n[Desktop Action new]\nName=Altceva\nExec=rau\n';
  const e = df.parseDesktop(txt);
  assert.strictEqual(e.Exec, 'nemo %U');
  assert.strictEqual(df.localized(e, 'Name', 'ro_RO.UTF-8'), 'Fișierele mele');
  assert.strictEqual(df.localized(e, 'Name', 'en_US'), 'Fișiere');
  const opt = { desktops: ['X-Cinnamon'], lang: 'en', which: c => c !== 'lipsa' };
  assert.ok(df.desktopInfo(e, 'files.desktop', opt));
  const mk = extra => df.parseDesktop('[Desktop Entry]\nType=Application\nName=X\nExec=x\n' + extra);
  assert.strictEqual(df.desktopInfo(mk('NoDisplay=true'), 'x.desktop', opt), null);
  assert.strictEqual(df.desktopInfo(mk('Terminal=true'), 'x.desktop', opt), null);
  assert.strictEqual(df.desktopInfo(mk('OnlyShowIn=KDE;'), 'x.desktop', opt), null);
  assert.ok(df.desktopInfo(mk('OnlyShowIn=GNOME;X-Cinnamon;'), 'x.desktop', opt));
  assert.strictEqual(df.desktopInfo(mk('NotShowIn=X-Cinnamon;'), 'x.desktop', opt), null);
  assert.strictEqual(df.desktopInfo(mk('TryExec=lipsa'), 'x.desktop', opt), null);
  assert.strictEqual(df.desktopInfo(mk('Categories=Settings;X-Cinnamon-Settings-Panel;'), 'x.desktop', opt), null);
  assert.strictEqual(df.desktopInfo(mk('Categories=Settings;DesktopSettings;'), 'x.desktop', opt), null);
  assert.strictEqual(df.desktopInfo(mk(''), 'cinnamon-settings-sound.desktop', opt), null);
  assert.strictEqual(df.desktopInfo(df.parseDesktop('[Desktop Entry]\nType=Link\nName=X\nURL=http://a'), 'x.desktop', opt), null);
  const st = df.desktopInfo(df.parseDesktop('[Desktop Entry]\nType=Application\nName=ETS2\nExec=steam steam://rungameid/227300\nCategories=Game;'), 'e.desktop', opt);
  assert.strictEqual(st.steamAppid, '227300');
  assert.strictEqual(df.catFromCategories(['Game']), 'games');
  assert.strictEqual(df.catFromCategories(['Network', 'WebBrowser']), 'web');
  assert.strictEqual(df.catFromCategories(['AudioVideo', 'Player']), 'media');
  assert.strictEqual(df.catFromCategories(['Utility']), null);
});

test('linux: linia Exec se imparte corect, fara %u %f', () => {
  const { splitExec } = require('../src/lib/desktopfile');
  assert.deepStrictEqual(splitExec('firefox %u'), ['firefox']);
  assert.deepStrictEqual(splitExec('"/opt/My Game/run.sh" --full %F'), ['/opt/My Game/run.sh', '--full']);
  assert.deepStrictEqual(splitExec('sh -c "echo \\"a b\\""'), ['sh', '-c', 'echo "a b"']);
  assert.deepStrictEqual(splitExec('app --pct=100%%'), ['app', '--pct=100%']);
  assert.deepStrictEqual(splitExec('flatpak run --command=x org.App @@u %U @@'), ['flatpak', 'run', '--command=x', 'org.App', '@@u', '@@']);
});

test('linux: nmcli — retele, conexiuni salvate, cablu', () => {
  const ls = require('../src/lib/linuxsys');
  assert.deepStrictEqual(ls.splitTerse('*:Casa\\:Mea:80:WPA2'), ['*', 'Casa:Mea', '80', 'WPA2']);
  const nets = ls.parseNmcliWifi('*:Casa_5G:100:WPA2\n :Casa:99:WPA2\n ::97:WPA2\n :Casa:40:WPA2\n :Cafenea:35:\n :Firma:60:WPA2 802.1X\n :Nou:70:WPA3\n');
  assert.deepStrictEqual(nets.map(n => n.ssid), ['Casa_5G', 'Casa', 'Nou', 'Firma', 'Cafenea']);
  assert.strictEqual(nets[0].connected, true);
  assert.strictEqual(nets[1].signal, 99);
  assert.strictEqual(nets.find(n => n.ssid === 'Cafenea').auth, 'Open');
  assert.strictEqual(nets.find(n => n.ssid === 'Nou').auth, 'WPA3-Personal');
  assert.deepStrictEqual(ls.nmWifiKind(''), { unsupported: false, open: true });
  assert.deepStrictEqual(ls.nmWifiKind('WPA2 802.1X'), { unsupported: true, open: false });
  assert.deepStrictEqual(ls.nmWifiKind('WPA1 WPA2'), { unsupported: false, open: false });
  assert.deepStrictEqual(ls.parseNmcliConnections('Auto Casa_5G:802-11-wireless\nlo:loopback\nWired connection 1:802-3-ethernet\nA\\:B:802-11-wireless\n'), ['Auto Casa_5G', 'A:B']);
  assert.strictEqual(ls.nmcliHasWired('wifi:connected:Auto X\nethernet:unavailable:\n'), false);
  assert.strictEqual(ls.nmcliHasWired('ethernet:connected:Wired connection 1\n'), true);
});

test('linux: volum (wpctl / pactl) si taste media', () => {
  const ls = require('../src/lib/linuxsys');
  assert.deepStrictEqual(ls.parseWpctlVolume('Volume: 0.40\n'), { volume: 40, muted: false });
  assert.deepStrictEqual(ls.parseWpctlVolume('Volume: 1.00 [MUTED]'), { volume: 100, muted: true });
  assert.strictEqual(ls.parseWpctlVolume('nimic'), null);
  assert.deepStrictEqual(ls.linuxKeyCommand('volup'), ['wpctl', ['set-volume', '-l', '1.0', '@DEFAULT_AUDIO_SINK@', '10%+']]);
  assert.strictEqual(ls.linuxKeyCommand('mute')[1][2], 'toggle');
  assert.strictEqual(ls.linuxKeyCommand('playpause')[0], 'playerctl');
  assert.strictEqual(ls.linuxKeyCommand('rm -rf'), null);
  assert.strictEqual(ls.pactlKeyCommand('voldown')[1][2], '-10%');
});

test('linux: ferestre noi (wmctrl) si procese din folderul jocului', () => {
  const ls = require('../src/lib/linuxsys');
  const before = ls.parseWmctrl('0x0120003e  0 2080   pc Desktop\n0x03600002 -1 0      pc macos-widgets\n0x03a00004  0 2855   pc Terminal — claude');
  assert.deepStrictEqual(before[0], { xid: '0x0120003e', desktop: 0, pid: 2080, title: 'Desktop' });
  const now = before.concat(ls.parseWmctrl('0x04000001  0 900   pc DashDeck\n0x05000001  0 3000   pc Firefox\n0x05000002 -1 3001   pc panou'));
  assert.deepStrictEqual(ls.newWindows(before, now, [900]).map(w => w.title), ['Firefox']);
  const dir = '/home/u/.local/share/Steam/steamapps/common/Joc';
  assert.ok(ls.procInDir({ comm: 'joc.x86_64', exe: dir + '/bin/joc.x86_64', cwd: '/', cmdline: [] }, dir));
  assert.ok(ls.procInDir({ comm: 'wine64-preload', exe: '/x/wine', cwd: '/', cmdline: ['Z:\\x', dir + '/Joc.exe'] }, dir));
  assert.ok(!ls.procInDir({ comm: 'steam', exe: dir + '/x', cwd: dir, cmdline: [] }, dir));
  assert.ok(!ls.procInDir({ comm: 'bash', exe: '/usr/bin/bash', cwd: dir + 'Alt', cmdline: [] }, dir));
});

test('linux: ferestrele urmarite raman cele aparute la pornire', () => {
  const ls = require('../src/lib/linuxsys');
  const W = (xid, pid, title) => ({ xid, desktop: 0, pid, title });
  const before = [W('0x1', 10, 'Desktop')];
  const comm = pid => ({ 50: 'steamwebhelper', 20: 'joc' }[pid] || 'x');
  const track = new Set();
  // la 5 secunde: apare jocul si fereastra Steam (ignorata)
  let w = ls.trackedWindows(track, before, before.concat([W('0x2', 20, 'Joc'), W('0x5', 50, 'Steam')]), [900], 5000, comm);
  assert.deepStrictEqual(w.map(x => x.xid), ['0x2']);
  // dupa blocare: o fereastra noua a altui program nu conteaza, una noua a jocului da
  w = ls.trackedWindows(track, before, before.concat([W('0x2', 20, 'Joc'), W('0x3', 30, 'Fisiere'), W('0x4', 20, 'Joc - setari')]), [900], ls.LOCK_MS + 1000, comm);
  assert.deepStrictEqual(w.map(x => x.xid), ['0x2', '0x4']);
  // jocul s-a inchis, ramane doar managerul de fisiere: 0 => launcherul revine
  w = ls.trackedWindows(track, before, before.concat([W('0x3', 30, 'Fisiere')]), [900], ls.LOCK_MS + 5000, comm);
  assert.strictEqual(w.length, 0);
});

test('linux: sesiunea procesului si procesele lui DashDeck (AppImage)', () => {
  const ls = require('../src/lib/linuxsys');
  assert.deepStrictEqual(ls.parseProcStat('1234 (Web Content (x)) S 1 1234 1234 0 -1'), { ppid: 1, sid: 1234 });
  assert.strictEqual(ls.parseProcStat('gunoi'), null);
  const self = { pid: 100, ppid: 99, appimage: '/home/u/Applications/DashDeck.AppImage', appdir: '/tmp/.mount_DashDeXYZ' };
  assert.ok(ls.isSelfProc({ pid: 100 }, self));
  assert.ok(ls.isSelfProc({ pid: 5, exe: '/home/u/Applications/DashDeck.AppImage', cmdline: [] }, self));
  assert.ok(ls.isSelfProc({ pid: 6, exe: '/tmp/.mount_DashDeXYZ/dashdeck', cmdline: [] }, self));
  assert.ok(!ls.isSelfProc({ pid: 7, exe: '/home/u/Applications/Joc.AppImage', cmdline: ['/home/u/Applications/Joc.AppImage'] }, self));
  // folderul ~/Applications nu e folosit pentru urmarire: procInDir ar prinde si DashDeck, de aceea programele manuale merg pe sesiune
  assert.ok(ls.procInDir({ comm: 'DashDeck.AppIma', exe: '/home/u/Applications/DashDeck.AppImage', cwd: '/', cmdline: [] }, '/home/u/Applications'));
});

test('linux: foldere sigure, laptop, pornire automata', () => {
  const ls = require('../src/lib/linuxsys');
  const h = '/home/u';
  assert.strictEqual(ls.linuxSafeDir('/usr/bin', h), null);
  assert.strictEqual(ls.linuxSafeDir('/', h), null);
  assert.strictEqual(ls.linuxSafeDir('/home/u/', h), null);
  assert.strictEqual(ls.linuxSafeDir('/home/u/Downloads', h), null);
  assert.strictEqual(ls.linuxSafeDir('C:\\Jocuri', h), null);
  assert.strictEqual(ls.linuxSafeDir('/home/u/Jocuri/Joc/', h), '/home/u/Jocuri/Joc');
  assert.strictEqual(ls.linuxSafeDir('/opt/m3play', h), '/opt/m3play');
  assert.deepStrictEqual(ls.laptopInfoFromSys('10\n', [{ type: 'Mains' }, { type: 'Battery\n', scope: '' }]), { battery: true, chassis: [10] });
  assert.deepStrictEqual(ls.laptopInfoFromSys('', [{ type: 'Battery', scope: 'Device' }]), { battery: false, chassis: [] });
  assert.strictEqual(isLaptopFrom(ls.laptopInfoFromSys('3', [])), false);
  const a = ls.buildAutostart(['/home/u/Aplicatii/DashDeck 1.AppImage', '--x=100%']);
  assert.ok(/^\[Desktop Entry\]\nType=Application\n/.test(a));
  assert.ok(a.includes('Exec="/home/u/Aplicatii/DashDeck 1.AppImage" --x=100%%\n'));
  assert.strictEqual(ls.quoteExecArg('a"b$c'), '"a\\"b\\$c"');
});

test('linux: scanarea .desktop pe foldere (prioritate, filtre, Waydroid)', async () => {
  const L = require('../src/linux');
  const d1 = tmp(), d2 = tmp();
  const w = (d, f, t) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); };
  w(d1, 'joc.desktop', '[Desktop Entry]\nType=Application\nName=Jocul meu\nExec=joc\nCategories=Game;\n');
  w(d2, 'joc.desktop', '[Desktop Entry]\nType=Application\nName=Varianta veche\nExec=joc\n');
  w(d2, 'kde/editor.desktop', '[Desktop Entry]\nType=Application\nName=Editor\nExec=ed\n');
  w(d2, 'ascuns.desktop', '[Desktop Entry]\nType=Application\nName=Ascuns\nExec=a\nNoDisplay=true\n');
  w(d2, 'waydroid.com.app.desktop', '[Desktop Entry]\nType=Application\nName=Android\nExec=waydroid app launch x\n');
  w(d2, 'firefox.desktop', '[Desktop Entry]\nType=Application\nName=Firefox\nExec=firefox %u\nCategories=Network;WebBrowser;\n');
  w(d2, 'uninst.desktop', '[Desktop Entry]\nType=Application\nName=Uninstall Joc\nExec=u\n');
  const items = await L.scanDesktopFiles({ dirs: [d1, d2], desktops: ['X-Cinnamon'], lang: 'ro', which: () => true });
  const names = items.map(i => i.name).sort();
  assert.deepStrictEqual(names, ['Editor', 'Firefox', 'Jocul meu']);
  assert.strictEqual(items.find(i => i.name === 'Jocul meu').cat, 'games');
  assert.strictEqual(items.find(i => i.name === 'Firefox').cat, 'web');
  assert.ok(items.every(i => i.kind === 'desktop' && /^desktop:[0-9a-f]{12}$/.test(i.id) && fs.existsSync(i.file)));
});

test('linux: pictograme din tema (mostenire, hicolor, cale absoluta)', async () => {
  const L = require('../src/linux');
  const idx = L.parseIndexTheme('[Icon Theme]\nName=T\nInherits=hicolor\nDirectories=48x48/apps,scalable/apps\n\n[48x48/apps]\nSize=48\nContext=Applications\n\n[scalable/apps]\nSize=64\nType=Scalable\nContext=Applications\n');
  assert.strictEqual(idx['Icon Theme'].Inherits, 'hicolor');
  assert.strictEqual(idx['scalable/apps'].Type, 'Scalable');
  const d = tmp();
  const p = path.join(d, 'pic.png');
  fs.writeFileSync(p, 'x');
  const index = { themes: [new Map([['firefox', { file: '/t/firefox.svg', score: 1000 }]])], pixmaps: new Map([['vechi', '/usr/share/pixmaps/vechi.png']]) };
  assert.strictEqual(L.resolveIcon(index, 'firefox'), 'file:///t/firefox.svg');
  assert.strictEqual(L.resolveIcon(index, 'vechi'), 'file:///usr/share/pixmaps/vechi.png');
  assert.strictEqual(L.resolveIcon(index, p), require('url').pathToFileURL(p).href);
  assert.strictEqual(L.resolveIcon(index, 'lipsa'), null);
});

test('linux: jocurile adaugate manual pot avea cai Linux; erori pe intelesul tuturor', () => {
  const { sanitize } = require('../src/lib/settings');
  const m = sanitize({ manual: [
    { id: 'manual:0123456789ab', name: 'Joc', path: '/home/u/Joc.AppImage', cat: 'games' },
    { id: 'manual:0123456789ac', name: 'Rau', path: 'relativ/joc', cat: 'games' }
  ] }).manual;
  assert.deepStrictEqual(m.map(x => x.name), ['Joc']);
  const e = Object.assign(new Error('x'), { code: 'EACCES' });
  assert.ok(/drept de execuție/.test(friendlyLaunchError('manual', e, 'linux')));
  assert.ok(/nu a fost găsit/.test(friendlyLaunchError('desktop', Object.assign(new Error('x'), { code: 'ENOENT' }), 'linux')));
  assert.ok(/Windows a refuzat/.test(friendlyLaunchError('manual', e)));
});

test('retea: interfetele Waydroid si alte punti virtuale nu conteaza drept cablu', () => {
  const net = { waydroid0: [{ family: 'IPv4', internal: false, address: '192.168.240.1' }], virbr0: [{ family: 'IPv4', internal: false, address: '192.168.122.1' }] };
  assert.strictEqual(classifyNetwork(net, { ok: false }, false).type, 'none');
});

test('limba: engleza acopera toate textele cu diacritice din cod', () => {
  const i18n = require('../src/lib/i18n');
  const allow = new Set(['ăâîșț', 'închis', 'Fișierul nu mai există: ', 'Română', 'Limba: română.']);
  const re = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g;
  const left = [];
  for (const f of ['src/renderer/app.js', 'main.js', 'src/lib/errors.js', 'src/lib/steamlib.js', 'src/lib/system.js', 'src/linux.js']) {
    fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split('\n').forEach((line, n) => {
      if (line.trim().startsWith('//')) return;
      let m;
      while ((m = re.exec(line))) {
        const t = m[1] !== undefined ? m[1] : m[2];
        if (!/[ăâîșțĂÂÎȘȚ]/.test(t) || /^<|^\(prefers|^[\w\-\/.]*$/.test(t) || allow.has(t)) continue;
        if (/[ăâîșțĂÂÎȘȚ]/.test(i18n.translate(t, 'en'))) left.push(f + ':' + (n + 1) + ' ' + t.slice(0, 60));
      }
    });
  }
  assert.deepStrictEqual(left, []);
});
test('limba: traducerea pastreaza numele si trece prin romana neschimbata', () => {
  const i18n = require('../src/lib/i18n');
  assert.strictEqual(i18n.translate('Cavalerii nopții', 'en'), 'Cavalerii nopții');
  assert.strictEqual(i18n.translate('Setări', 'ro'), 'Setări');
  assert.strictEqual(i18n.translate('Setări', 'en'), 'Settings');
  assert.strictEqual(i18n.translate('Închis · Albastru · valuri', 'en'), 'Dark · Blue · waves');
  assert.strictEqual(i18n.translate('Adăugat: Fifa (la Jocuri). Îl poți muta din △.', 'en'), 'Added: Fifa (to Games). You can move it with △.');
  assert.strictEqual(i18n.locale('en'), 'en-GB');
});
test('setari: limba acceptata doar ro sau en', () => {
  const { sanitize } = require('../src/lib/settings');
  assert.strictEqual(sanitize({ language: 'en' }).language, 'en');
  assert.strictEqual(sanitize({ language: 'fr' }).language, undefined);
});

(async () => {
  console.log('Rulez testele...');
  for (const t of pending) await t();
  console.log('\n' + passed + ' din ' + pending.length + ' teste trecute.');
  if (passed !== pending.length) process.exitCode = 1;
})();

test('joc curent: foldere sigure, nu de sistem', () => {
  const gc = require('../src/lib/gameclose');
  const env = { WINDIR: 'C:\\Windows', ProgramFiles: 'C:\\Program Files', USERPROFILE: 'C:\\Users\\x' };
  assert.strictEqual(gc.safeDir('D:\\Jocuri\\Joc1\\', env), 'D:\\Jocuri\\Joc1');
  assert.strictEqual(gc.safeDir('C:\\Windows\\System32', env), null);
  assert.strictEqual(gc.safeDir('C:\\Windows', env), null);
  assert.strictEqual(gc.safeDir('C:\\Program Files', env), null);
  assert.strictEqual(gc.safeDir('C:\\Users\\x', env), null);
  assert.strictEqual(gc.safeDir('C:\\', env), null);
  assert.strictEqual(gc.safeDir('', env), null);
  assert.strictEqual(gc.safeDir('relativ\\folder', env), null);
  assert.strictEqual(gc.safeDir('C:\\Program Files\\Joc', env), 'C:\\Program Files\\Joc');
  assert.ok(/Stop-Process/.test(gc.psScript('kill')) && !/Stop-Process/.test(gc.psScript('count')));
  assert.strictEqual(gc.minutesSince(0, 5 * 60000), 5);
});

test('setari: notitele se valideaza', () => {
  const out = sanitize({ notes: [
    { id: 'nabc123', text: 'Salut', ts: 5 }, { id: 'xx', text: 'id prost', ts: 1 }, { id: 'nabc124', text: '   ', ts: 1 }, { id: 'nabc125', text: 'x'.repeat(900), ts: 2 }
  ] });
  assert.strictEqual(out.notes.length, 2);
  assert.strictEqual(out.notes[1].text.length, 400);
});

test('panou in joc: combinatii Xbox si PS, o singura data', () => {
  const pw = require('../src/lib/padwatch');
  assert.ok(pw.xinputCombo(0x0400 | 0x1000));   // Guide + A
  assert.ok(pw.xinputCombo(0x0400 | 0x8000));   // Guide + Y
  assert.ok(!pw.xinputCombo(0x0400));           // doar Guide
  assert.ok(!pw.xinputCombo(0x1000));           // doar A
  assert.ok(pw.dinputCombo((1 << 12) | (1 << 1)));  // PS + ✕
  assert.ok(pw.dinputCombo((1 << 12) | (1 << 3)));  // PS + △
  assert.ok(!pw.dinputCombo(1 << 12));
  assert.ok(!pw.dinputCombo((1 << 1) | (1 << 3)));
  assert.deepStrictEqual(pw.parseLine('X0:1400'), { kind: 'X', slot: 0, mask: 0x1400 });
  assert.strictEqual(pw.parseLine('F:True'), null);
  assert.strictEqual(pw.parseLine('J3:zz'), null);
  const got = [];
  const w = pw.createWatcher(k => got.push(k));
  w.feed('X0:0'); w.feed('X0:1400'); w.feed('X0:1400'); w.feed('X0:0'); w.feed('X0:8400');
  w.feed('J1:1002'); w.feed('J1:0'); w.feed('J1:1008');
  assert.deepStrictEqual(got, ['xbox', 'xbox', 'ps', 'ps']);
  assert.ok(/Add-Type/.test(pw.PS_SCRIPT) && /joyGetPosEx/.test(pw.PS_SCRIPT) && /#100/.test(pw.PS_SCRIPT));
});
