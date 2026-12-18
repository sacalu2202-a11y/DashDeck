'use strict';
// Jurnal de evenimente si raportul de debug (text simplu, gata de atasat intr-un mesaj).

const MAX_LOG = 200;

function createLog() {
  const entries = [];
  return {
    add(source, message) {
      entries.push({ t: Date.now(), source: String(source), message: String(message).slice(0, 600) });
      if (entries.length > MAX_LOG) entries.shift();
    },
    all() { return entries.slice(); },
    clear() { entries.length = 0; }
  };
}

const two = n => String(n).padStart(2, '0');
function stamp(ms) {
  const d = new Date(ms);
  return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()) + ' ' + two(d.getHours()) + ':' + two(d.getMinutes()) + ':' + two(d.getSeconds());
}

// Setarile apar in raport fara date secrete (cheia Steam).
function safeSettings(s) {
  const out = Object.assign({}, s);
  if (out.steamApiKey) out.steamApiKey = '(setată, ascunsă)';
  delete out.recent;
  if (Array.isArray(out.manual)) out.manual = out.manual.length + ' elemente';
  if (Array.isArray(out.hidden)) out.hidden = out.hidden.length + ' elemente';
  if (out.moved) out.moved = Object.keys(out.moved).length + ' mutate';
  return out;
}

function line(k, v) { return (k + ':').padEnd(22) + (v === undefined || v === null || v === '' ? '-' : v); }

// info = { app, system, settings, library, pads, scan, log: [...] }
function formatReport(info) {
  const out = [];
  const sec = t => { out.push('', '== ' + t + ' =='); };
  out.push('RAPORT DEBUG', 'Generat: ' + stamp(info.now || Date.now()));
  sec('Aplicatie');
  Object.keys(info.app || {}).forEach(k => out.push(line(k, info.app[k])));
  sec('Sistem');
  Object.keys(info.system || {}).forEach(k => out.push(line(k, info.system[k])));
  sec('Performanta (interfata)');
  Object.keys(info.perf || {}).forEach(k => out.push(line(k, info.perf[k])));
  sec('Controler');
  if (!info.pads || !info.pads.length) out.push('Niciun controler detectat.');
  else info.pads.forEach(p => out.push(line('controler ' + p.index, p.id + ' | mapare: ' + (p.mapping || 'necunoscuta') + ' | butoane: ' + p.buttons + ' | axe: ' + p.axes)));
  sec('Biblioteca');
  Object.keys(info.library || {}).forEach(k => out.push(line(k, info.library[k])));
  sec('Scanare');
  Object.keys(info.scan || {}).forEach(k => out.push(line(k, info.scan[k])));
  sec('Setari');
  const ss = safeSettings(info.settings || {});
  Object.keys(ss).forEach(k => out.push(line(k, typeof ss[k] === 'object' ? JSON.stringify(ss[k]) : ss[k])));
  sec('Jurnal (ultimele ' + ((info.log || []).length) + ' evenimente)');
  if (!info.log || !info.log.length) out.push('Nicio eroare inregistrata.');
  else info.log.forEach(e => out.push(stamp(e.t) + ' [' + e.source + '] ' + e.message));
  out.push('', 'Cheia Steam nu este inclusa in acest raport.');
  return out.join('\n');
}

module.exports = { createLog, formatReport, safeSettings, stamp, MAX_LOG };
