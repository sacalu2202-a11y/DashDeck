'use strict';
// Tipul controlerului (PlayStation sau Xbox) si textele butoanelor potrivite.
// Merge si in Node (teste), si in fereastra aplicatiei (window.PadKind).
(function (root) {
  const STYLES = ['auto', 'ps', 'xbox'];

  // Dupa numele raportat de Chrome. Intoarce 'ps', 'xbox' sau null (necunoscut).
  // Atentie: DS4Windows face ca un DS3/DS4 sa apara ca „Xbox 360 Controller”; atunci
  // doar setarea manuala poate indica PlayStation.
  function detectKind(id) {
    const s = String(id || '').toLowerCase();
    if (!s) return null;
    if (/054c|dualshock|dualsense|playstation|ps3|ps4|ps5|sony/.test(s)) return 'ps';
    if (/xbox|xinput|x-box|045e|microsoft|8bitdo|2dc8/.test(s)) return 'xbox';
    return null;
  }

  // style: 'auto' | 'ps' | 'xbox'; lastId: numele ultimului controler folosit.
  function effectiveKind(style, lastId) {
    if (style === 'xbox') return 'xbox';
    if (style === 'auto') return detectKind(lastId) || 'ps';
    return 'ps';
  }

  const XBOX_PAD = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Back', 'Menu', 'LS', 'RS', '↑', '↓', '←', '→', 'Guide'];
  const PS_PAD = ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Select', 'Start', 'L3', 'R3', '↑', '↓', '←', '→', 'PS'];
  const padNames = kind => (kind === 'xbox' ? XBOX_PAD : PS_PAD).slice();

  // Scrie un text (scris cu simbolurile PlayStation) pentru tipul ales.
  function glyphs(text, kind) {
    if (kind !== 'xbox' || typeof text !== 'string') return text;
    return text
      .replace(/✕/g, 'A').replace(/○/g, 'B').replace(/□/g, 'X').replace(/△/g, 'Y')
      .replace(/\bL1\b/g, 'LB').replace(/\bR1\b/g, 'RB')
      .replace(/\bPS\b/g, 'Guide').replace(/\bSelect\b/g, 'Back').replace(/\bStart\b/g, 'Menu');
  }

  const api = { STYLES, detectKind, effectiveKind, padNames, glyphs };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PadKind = api;
})(typeof window !== 'undefined' ? window : this);
