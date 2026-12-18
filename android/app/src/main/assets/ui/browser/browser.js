(function () {
  'use strict';
  const api = window.xbrowser;
  const $ = id => document.getElementById(id);
  const BAR = 64;
  const EN = {
    'Închide': 'Close', 'Caută sau scrie adresa': 'Search or type an address',
    '✕/A click · ○/B înapoi · □/X tastatură · △/Y adresă · Select închide': '✕/A click · ○/B back · □/X keyboard · △/Y address · Select close'
  };
  let lang = 'ro';
  const T = s => (lang === 'en' && EN[s]) || s;

  const st = { url: '', title: '', canBack: false, canFwd: false, loading: false, fs: false };
  let cx = Math.round(innerWidth / 2), cy = Math.round(innerHeight / 2);
  let usingPad = false, kbOpen = false, shift = false, kbR = 1, kbC = 0, lastPadAt = 0;
  let zoom = 1;

  // ---------- stare primita de la fereastra principala ----------
  api.onState(s => {
    if (s.lang) { lang = s.lang; applyLang(); }
    Object.assign(st, s);
    if (document.activeElement !== $('url')) $('url').value = st.url || '';
    $('bBack').disabled = !st.canBack;
    $('bFwd').disabled = !st.canFwd;
    $('load').className = st.loading ? 'on' : '';
    document.body.classList.toggle('fs', !!st.fs);
    document.title = st.title ? st.title + ' · DashDeck' : 'DashDeck Browser';
  });
  function applyLang() {
    $('tClose').textContent = T('Închide');
    $('url').placeholder = T('Caută sau scrie adresa');
    $('hint').textContent = T('✕/A click · ○/B înapoi · □/X tastatură · △/Y adresă · Select închide');
  }

  // ---------- butoane bara ----------
  const actions = {
    bBack: () => api.nav('back'), bFwd: () => api.nav('forward'), bReload: () => api.nav(st.loading ? 'stop' : 'reload'),
    bHome: () => api.nav('home'), bClose: () => api.nav('close'),
    bZoomOut: () => setZoom(zoom - 0.1), bZoomIn: () => setZoom(zoom + 0.1)
  };
  Object.keys(actions).forEach(id => $(id).addEventListener('click', () => actions[id]()));
  function setZoom(z) { zoom = Math.max(0.5, Math.min(2.5, Math.round(z * 10) / 10)); api.nav('zoom', zoom); }

  const url = $('url');
  url.addEventListener('focus', () => { url.select(); openKb(); });
  url.addEventListener('keydown', e => {
    if (e.key === 'Enter') { go(); e.preventDefault(); }
    else if (e.key === 'Escape') { url.blur(); closeKb(); e.preventDefault(); }
  });
  function go() { const v = url.value.trim(); if (v) api.nav('go', v); url.blur(); closeKb(); }

  // ---------- tastatura de pe ecran ----------
  const ROWS = [
    '1234567890'.split(''),
    'qwertyuiop'.split(''),
    'asdfghjkl'.split('').concat(['-']),
    'zxcvbnm'.split('').concat(['.', '/', ':']),
    ['SHIFT', '.com', 'SPACE', 'BACK', 'ENTER', 'CLOSE']
  ];
  const LABEL = { SHIFT: '⇧', SPACE: '␣', BACK: '⌫', ENTER: '↵', CLOSE: '✕' };
  function buildKb() {
    const kb = $('kb'); kb.textContent = '';
    ROWS.forEach((row, r) => {
      const d = document.createElement('div'); d.className = 'kr';
      row.forEach((k, c) => {
        const b = document.createElement('div');
        b.className = 'k' + (k === 'SPACE' ? ' w' : '') + (r === kbR && c === kbC ? ' on' : '') + (k === 'SHIFT' && shift ? ' on2' : '');
        b.textContent = LABEL[k] || (shift && k.length === 1 ? k.toUpperCase() : k);
        b.dataset.r = r; b.dataset.c = c;
        b.addEventListener('mousedown', ev => { ev.preventDefault(); kbR = r; kbC = c; pressKey(); });
        d.appendChild(b);
      });
      kb.appendChild(d);
    });
  }
  function openKb() { kbOpen = true; api.nav('kb', '1'); $('kb').hidden = false; $('hint').style.display = 'none'; buildKb(); }
  function closeKb() { if (kbOpen) api.nav('kb', '0'); kbOpen = false; $('kb').hidden = true; $('hint').style.display = ''; shift = false; }
  function typeText(t) {
    if (document.activeElement === url) {
      const a = url.selectionStart, b = url.selectionEnd;
      url.setRangeText(t, a, b, 'end');
    } else api.text(t);
  }
  function backspace() {
    if (document.activeElement === url) {
      const a = url.selectionStart, b = url.selectionEnd;
      if (a !== b) url.setRangeText('', a, b, 'end'); else if (a > 0) url.setRangeText('', a - 1, a, 'end');
    } else api.key('Backspace');
  }
  function enter() { if (document.activeElement === url) go(); else api.key('Enter'); }
  function pressKey() {
    const k = ROWS[kbR][kbC];
    if (k === 'SHIFT') shift = !shift;
    else if (k === 'SPACE') typeText(' ');
    else if (k === 'BACK') backspace();
    else if (k === 'ENTER') enter();
    else if (k === 'CLOSE') { closeKb(); if (document.activeElement === url) url.blur(); return; }
    else { typeText(shift && k.length === 1 ? k.toUpperCase() : k); if (shift && k.length === 1) shift = false; }
    buildKb();
  }
  function moveKb(dr, dc) {
    kbR = (kbR + dr + ROWS.length) % ROWS.length;
    if (dr) kbC = Math.min(kbC, ROWS[kbR].length - 1);
    kbC = (kbC + dc + ROWS[kbR].length) % ROWS[kbR].length;
    buildKb();
  }

  // ---------- cursor ----------
  const cur = $('cur');
  function drawCur() { cur.style.transform = 'translate(' + cx + 'px,' + cy + 'px)'; }
  let hotEl = null;
  function updateHot() {
    let el = cy < BAR && !st.fs ? document.elementFromPoint(cx, cy) : null;
    if (el) el = el.closest('button') || (el.id === 'url' ? el : null);
    if (el !== hotEl) { if (hotEl) hotEl.classList.remove('hot'); hotEl = el; if (hotEl) hotEl.classList.add('hot'); }
  }
  const inBar = () => cy < BAR && !st.fs;
  function sendMove() { api.input({ type: 'move', x: cx, y: cy }); }
  function padClickDown() {
    if (inBar()) {
      if (hotEl) { if (hotEl === url) url.focus(); else hotEl.click(); }
      return false;
    }
    if (document.activeElement === url) url.blur();
    closeKb();
    api.input({ type: 'down', x: cx, y: cy });
    return true;
  }
  function padClickUp() { api.input({ type: 'up', x: cx, y: cy }); }

  // mouse real (daca exista): merge direct, cursorul desenat se ascunde
  document.addEventListener('mousemove', e => { if (window.__xbPad) return; cx = e.clientX; cy = e.clientY; if (usingPad && performance.now() - lastPadAt > 400) { usingPad = false; document.body.classList.remove('pad'); } if (!inBar()) sendMove(); });
  document.addEventListener('mousedown', e => { if (window.__xbPad) return; if (!usingPad && !inBar()) { if (document.activeElement === url) url.blur(); api.input({ type: 'down', x: e.clientX, y: e.clientY }); } });
  document.addEventListener('mouseup', e => { if (window.__xbPad) return; if (!usingPad && !inBar()) api.input({ type: 'up', x: e.clientX, y: e.clientY }); });
  document.addEventListener('wheel', e => { if (window.__xbPad) return; if (!inBar()) api.input({ type: 'wheel', x: e.clientX, y: e.clientY, dx: -e.deltaX, dy: -e.deltaY }); }, { passive: true });

  // tastatura reala: spre pagina, daca nu scrii in bara de adresa
  document.addEventListener('keydown', e => {
    if (document.activeElement === url) return;
    if (e.ctrlKey && (e.key === 'l' || e.key === 'L')) { url.focus(); e.preventDefault(); return; }
    if (e.ctrlKey && (e.key === 'w' || e.key === 'W')) { api.nav('close'); e.preventDefault(); return; }
    if (e.key === 'F5') { api.nav('reload'); e.preventDefault(); return; }
    if (e.altKey && e.key === 'ArrowLeft') { api.nav('back'); return; }
    if (e.altKey && e.key === 'ArrowRight') { api.nav('forward'); return; }
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key.length === 1) api.text(e.key); else api.key(e.key);
    e.preventDefault();
  });

  // ---------- controler ----------
  const prev = {};
  const rep = {};
  function edge(i, pressed, key, delay) {
    // returneaza true la apasare; cu `delay` repeta cat timp e tinut
    const now = performance.now();
    if (pressed) {
      if (!prev[key]) { prev[key] = true; rep[key] = now + (delay ? 380 : 1e12); return true; }
      if (delay && now >= rep[key]) { rep[key] = now + delay; return true; }
      return false;
    }
    prev[key] = false; return false;
  }
  let last = performance.now(), clicking = false, scrollAcc = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const pads = window.__xbPad ? [window.__xbPad()] : (navigator.getGamepads ? navigator.getGamepads() : []);
    let p = null;
    for (const g of pads) { if (g && g.connected) { p = g; break; } }
    if (!p) { updateHot(); drawCur(); return; }
    const b = i => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.5));
    const ax = i => (p.axes[i] || 0);
    const dz = v => (Math.abs(v) < 0.18 ? 0 : v);

    let active = false;
    // stanga: cursor
    const lx = dz(ax(0)), ly = dz(ax(1));
    if (lx || ly) {
      const m = Math.min(1, Math.hypot(lx, ly));
      const v = (140 * m + 1500 * m * m * m) * dt;
      cx = Math.max(0, Math.min(innerWidth - 2, cx + (lx / (m || 1)) * v));
      cy = Math.max(0, Math.min(innerHeight - 2, cy + (ly / (m || 1)) * v));
      active = true;
      if (!inBar() && !kbOpen) sendMove(); else if (clicking) sendMove();
    }
    // dreapta + sageti sus/jos: derulare
    let sd = dz(ax(3)) * 1500 * dt;
    if (!kbOpen) {
      if (b(12)) sd += 900 * dt;
      if (b(13)) sd -= 900 * dt;
    }
    if (sd) { scrollAcc += sd; active = true; }
    if (Math.abs(scrollAcc) >= 1) {
      api.input({ type: 'wheel', x: Math.max(0, cx), y: Math.max(BAR, cy), dx: 0, dy: -Math.round(scrollAcc) });
      scrollAcc = 0;
    } else if (!sd) scrollAcc = 0;

    // butoane
    if (p.buttons.some((x, i) => i !== 16 && x && x.pressed)) { usingPad = true; document.body.classList.add('pad'); lastPadAt = now; }
    const A = b(0), B = b(1), X = b(2), Y = b(3), L1 = b(4), R1 = b(5), L2 = b(6), R2 = b(7), SEL = b(8), STA = b(9), L3 = b(10);
    if (kbOpen) {
      if (edge(0, b(12), 'u', 140)) { moveKb(-1, 0); active = true; }
      if (edge(0, b(13), 'd', 140)) { moveKb(1, 0); active = true; }
      if (edge(0, b(14), 'l', 140)) { moveKb(0, -1); active = true; }
      if (edge(0, b(15), 'r', 140)) { moveKb(0, 1); active = true; }
      if (edge(0, A, 'a', 0)) { pressKey(); active = true; }
      if (edge(0, X, 'x', 220)) { backspace(); active = true; }
      if (edge(0, Y, 'y', 0)) { shift = !shift; buildKb(); active = true; }
      if (edge(0, R1, 'r1', 200)) { typeText(' '); active = true; }
      if (edge(0, B, 'b', 0)) { closeKb(); if (document.activeElement === url) url.blur(); active = true; }
    } else {
      if (edge(0, A, 'a', 0)) { clicking = padClickDown(); active = true; }
      if (!A && clicking) { clicking = false; padClickUp(); }
      if (edge(0, B, 'b', 0)) { api.nav('back'); active = true; }
      if (edge(0, X, 'x', 0)) { openKb(); active = true; }
      if (edge(0, Y, 'y', 0)) { url.focus(); active = true; }
      if (edge(0, L1, 'l1', 0)) { api.nav('back'); active = true; }
      if (edge(0, R1, 'r1', 0)) { api.nav('forward'); active = true; }
      if (edge(0, L3, 'l3', 0)) { api.nav('reload'); active = true; }
      if (edge(0, L2, 'l2', 0)) { setZoom(zoom - 0.1); active = true; }
      if (edge(0, R2, 'r2', 0)) { setZoom(zoom + 0.1); active = true; }
    }
    if (edge(0, STA, 'start', 0)) { api.nav('home'); active = true; }
    if (edge(0, SEL, 'sel', 0)) api.nav('close');

    if (active) {
      lastPadAt = now;
      if (!usingPad) { usingPad = true; document.body.classList.add('pad'); }
      $('hint').classList.remove('dim');
    } else if (now - lastPadAt > 6000) $('hint').classList.add('dim');
    updateHot(); drawCur();
  }

  applyLang();
  drawCur();
  requestAnimationFrame(frame);
  api.ready();
})();
