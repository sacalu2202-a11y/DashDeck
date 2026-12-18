'use strict';

const CATS = ['games', 'apps', 'media', 'web', 'launchers'];

// Aplica alegerile utilizatorului (elemente ascunse sau mutate in alta categorie).
function applyOverrides(items, settings) {
  const hidden = new Set((settings && settings.hidden) || []);
  const moved = (settings && settings.moved) || {};
  const out = [];
  let hiddenCount = 0;
  for (const it of items || []) {
    if (hidden.has(it.id)) { hiddenCount++; continue; }
    const cat = CATS.includes(moved[it.id]) ? moved[it.id] : it.cat;
    out.push(cat === it.cat ? it : Object.assign({}, it, { cat }));
  }
  return { items: out, hiddenCount };
}

// Transforma lista salvata de utilizator in elemente ca cele din scanare.
// icons: { id: dataUrl } (optional), calculat separat de aplicatie.
function manualToItems(list, icons) {
  return (list || []).map(m => ({
    id: m.id, name: m.name, cat: m.cat, kind: 'manual', target: m.path,
    icon: (icons && icons[m.id]) || null
  }));
}

// Adauga campul `last` (momentul ultimei porniri) elementelor pornite din launcher.
function withRecent(items, recent) {
  if (!recent) return items;
  return items.map(i => (Number.isFinite(recent[i.id]) ? Object.assign({}, i, { last: recent[i.id] }) : i));
}

module.exports = { CATS, applyOverrides, manualToItems, withRecent };
