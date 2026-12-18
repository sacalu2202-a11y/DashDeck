'use strict';
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const { pathToFileURL } = require('url');

// Ce fisiere recunoastem pentru fiecare categorie.
const EXT = {
  photos: /\.(jpe?g|png|gif|webp|bmp)$/i,
  music: /\.(mp3|flac|ogg|oga|opus|wav|m4a|aac)$/i,
  videos: /\.(mp4|webm|mkv|mov|m4v)$/i
};
const KINDS = Object.keys(EXT);

// Cauta fisiere media intr-un folder (inclusiv in subfoldere, pana la maxDepth).
// Intoarce [{ name, sub, url }] in ordine alfabetica; url e adresa file:// pentru interfata.
async function scanMedia(kind, dir, opts) {
  const re = EXT[kind];
  if (!re || !dir) return [];
  const maxDepth = opts && opts.maxDepth !== undefined ? opts.maxDepth : 3;
  const max = opts && opts.max !== undefined ? opts.max : 1500;
  const out = [];

  async function walk(d, depth) {
    let ents;
    try { ents = await fsp.readdir(d, { withFileTypes: true }); } catch (e) { return; }
    ents.sort((a, b) => a.name.localeCompare(b.name, 'ro', { numeric: true, sensitivity: 'base' }));
    for (const e of ents) {
      if (out.length >= max) return;
      if (e.name.startsWith('.') || e.name.startsWith('$')) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) {
        if (depth > 0) await walk(p, depth - 1);
      } else if (e.isFile() && re.test(e.name)) {
        out.push({
          name: e.name.replace(/\.[^.]+$/, '').replace(/_/g, ' '),
          sub: path.basename(d),
          url: pathToFileURL(p).href
        });
      }
    }
  }
  await walk(dir, maxDepth);
  return out;
}

module.exports = { EXT, KINDS, scanMedia };
