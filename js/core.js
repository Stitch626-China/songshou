'use strict';
/* ================= 状态与存储 ================= */
  const state = {
    screen: 'home', // home | work | done | box
    bmItems: loadJSON(LS.bm, []),
    boxes: loadJSON(LS.boxes, []),
    prefs: Object.assign({ sound: true, simOffset: 0, fxParticles: true, fxComboPitch: true, fxRemaining: true, fxDroppedBig: true }, loadJSON(LS.prefs, {})),
    session: null,
    boxOpen: false,
    sound: true,
    animating: false,
    sheetOpen: false
  };
  state.sound = state.prefs.sound !== false;

  let undoStack = [];
  let actionUnlockTimer = null;
  let toastTimer = null;
  let cardShownAt = Date.now();

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function saveJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }
  function saveBm() { saveJSON(LS.bm, state.bmItems); }
  function saveBoxes() { saveJSON(LS.boxes, state.boxes); }
  function savePrefs() {
    state.prefs.sound = state.sound;
    saveJSON(LS.prefs, state.prefs);
  }
  function now() { return Date.now() + (Number(state.prefs.simOffset) || 0); }
  function uid(prefix) {
    return (prefix || 'id') + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
