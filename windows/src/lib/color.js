'use strict';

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

// Gaseste culoarea "dominanta" dintr-o imagine mica (ex. 48x48).
// pixels: Buffer cu 4 octeti per pixel; order: 'rgba' sau 'bgra'.
// Ignora pixelii gri/foarte intunecati si favorizeaza culorile saturate.
function dominantSeed(pixels, order) {
  const ri = order === 'bgra' ? 2 : 0;
  const bi = order === 'bgra' ? 0 : 2;
  const bins = [];
  for (let k = 0; k < 12; k++) bins.push({ w: 0, r: 0, g: 0, b: 0, n: 0 });
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const r = pixels[i + ri], g = pixels[i + 1], b = pixels[i + bi], a = pixels[i + 3];
    if (a < 200) continue;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const sat = mx ? (mx - mn) / mx : 0;
    if (sat < 0.15 || mx < 40) continue;
    const bin = bins[Math.floor(rgbToHue(r, g, b) / 30) % 12];
    bin.w += sat * mx / 255;
    bin.r += r; bin.g += g; bin.b += b; bin.n++;
  }
  let best = null;
  for (const b of bins) if (b.n && (!best || b.w > best.w)) best = b;
  if (!best) return null;
  return [Math.round(best.r / best.n), Math.round(best.g / best.n), Math.round(best.b / best.n)];
}

module.exports = { dominantSeed };
