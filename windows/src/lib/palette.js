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
