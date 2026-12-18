/* Puntea barei browserului cu partea nativa (Kotlin): inlocuieste preload-browser.js de pe Windows. */
(function () {
  'use strict';
  const B = window.DashDeckBrowser;
  window.xbrowser = {
    ready: () => { try { B.ready(); } catch (e) { /* nu e grav */ } },
    nav: (action, value) => { try { B.nav(String(action), value == null ? '' : String(value)); } catch (e) { /* nu e grav */ } },
    input: ev => { try { B.input(JSON.stringify(ev)); } catch (e) { /* nu e grav */ } },
    key: key => { try { B.key(String(key)); } catch (e) { /* nu e grav */ } },
    text: text => { try { B.text(String(text)); } catch (e) { /* nu e grav */ } },
    onState: cb => { window.__xbState = s => cb(s); }
  };
  // Controlerul e citit nativ (ca sa ramana focusul pe pagina web); aici doar il prezentam ca pe un gamepad standard.
  const PRESSED = { pressed: true, value: 1 }, FREE = { pressed: false, value: 0 };
  window.__xbPad = function () {
    let s = '';
    try { s = B.pad(); } catch (e) { /* nu e grav */ }
    if (!s) return { connected: false, axes: [0, 0, 0, 0], buttons: [] };
    const p = s.split(',');
    const mask = parseInt(p[4], 10) || 0;
    const buttons = [];
    for (let i = 0; i < 16; i++) buttons.push((mask >> i) & 1 ? PRESSED : FREE);
    return { connected: true, axes: [parseFloat(p[0]) || 0, parseFloat(p[1]) || 0, parseFloat(p[2]) || 0, parseFloat(p[3]) || 0], buttons };
  };
})();
