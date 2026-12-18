'use strict';

// Parser minimal pentru formatul text Valve (VDF/ACF), folosit de Steam
// pentru libraryfolders.vdf si appmanifest_*.acf.
function parseVdf(text) {
  let i = 0;
  const n = text.length;

  function skip() {
    while (i < n) {
      const c = text[i];
      if (c === ' ' || c === '\t' || c === '\r' || c === '\n' || c === '﻿') { i++; continue; }
      if (c === '/' && text[i + 1] === '/') {
        while (i < n && text[i] !== '\n') i++;
        continue;
      }
      break;
    }
  }

  function readString() {
    skip();
    if (text[i] === '"') {
      i++;
      let s = '';
      while (i < n && text[i] !== '"') {
        if (text[i] === '\\' && i + 1 < n) {
          const nx = text[i + 1];
          s += nx === 'n' ? '\n' : nx === 't' ? '\t' : nx;
          i += 2;
        } else {
          s += text[i++];
        }
      }
      i++;
      return s;
    }
    let s = '';
    while (i < n && !/[\s{}"]/.test(text[i])) s += text[i++];
    return s;
  }

  function readObject() {
    const obj = {};
    for (;;) {
      skip();
      if (i >= n) return obj;
      if (text[i] === '}') { i++; return obj; }
      const key = readString();
      skip();
      if (text[i] === '{') {
        i++;
        obj[key] = readObject();
      } else {
        obj[key] = readString();
      }
    }
  }

  return readObject();
}

module.exports = { parseVdf };
