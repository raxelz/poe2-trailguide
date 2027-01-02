'use strict';
// The on-screen layer (HUD): a second window, as big as the screen the game is on, with nothing in it but a few small widgets (the map's clock, the Trial...)
// each where you put it. It is see-through and click-through all the time, so you play the game under it; only while you arrange the widgets (edit mode)
// does it take the mouse. The overlay's page works out what the widgets say and sends it here, and this passes it on to the layer's own page (renderer/hud.html).
// Everything it touches is handed in, so it runs on its own in tests with a fake BrowserWindow and screen.

const WIDGETS = ['clock', 'map', 'stats', 'trial'];
// where each widget is at first: x and y are a share of the screen (0 to 1) for its top left corner, s its size (1 = as designed)
const DEFAULT_LAYOUT = {
  clock: { on: true, x: 0.045, y: 0.012, s: 1 },
  map: { on: true, x: 0.045, y: 0.042, s: 1 },
  stats: { on: true, x: 0.045, y: 0.072, s: 1 },
  trial: { on: true, x: 0.045, y: 0.102, s: 1 },
};
const ON_TOP = 'screen-saver'; // stays above a borderless-fullscreen game

// how dark the plate behind each widget is, 0 (none: only the text) to 1; none unless set
const plate = (v) => (v === null || v === '' || !Number.isFinite(+v) ? 0 : Math.min(1, Math.max(0, Math.round(+v * 100) / 100)));

// the layout as it is saved, with a place for every widget (a widget missing from the file, or with a wrong number, gets its first place)
function normalize(saved) {
  const out = {};
  for (const id of WIDGETS) {
    const d = DEFAULT_LAYOUT[id], w = (saved && saved[id]) || {}, num = (v, lo, hi, dflt) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, +v)) : dflt);
    out[id] = { on: w.on === undefined ? d.on : !!w.on, x: num(w.x, 0, 0.98, d.x), y: num(w.y, 0, 0.98, d.y), s: num(w.s, 0.5, 3, d.s) };
  }
  return out;
}

// BrowserWindow, screen: Electron's. settings(): the saved settings (its `hud` is { on, widgets }). saveSettings(). page(name): the full path of a file in renderer/. preload: the full path of preload.js.
// overlayWin(): the overlay's window (the layer covers the screen that one is on). tellOverlay(type, data): sends to the overlay's page. platform: process.platform.
function createHud({ BrowserWindow, screen, settings, saveSettings, page, preload, overlayWin, tellOverlay, platform }) {
  let win = null, edit = false, last = null;
  const cfg = () => { const s = settings(); if (!s.hud || typeof s.hud !== 'object') s.hud = { on: false, widgets: {} }; return s.hud; };
  const alive = () => !!win && !win.isDestroyed();
  const layout = () => normalize(cfg().widgets);
  const status = () => ({ on: !!cfg().on, edit, opacity: plate(cfg().opacity) });

  // the screen the game is on: the one the overlay is on (it sits over the game), else the main one
  function display() {
    try { const o = overlayWin(); if (o && !o.isDestroyed()) return screen.getDisplayMatching(o.getBounds()); } catch { /* fall through */ }
    return screen.getPrimaryDisplay();
  }
  const tell = () => tellOverlay('hud-status', status());

  function make() {
    const b = display().bounds;
    win = new BrowserWindow({
      x: b.x, y: b.y, width: b.width, height: b.height,
      frame: false, transparent: true, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false,
      focusable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false, show: false, backgroundColor: '#00000000',
      title: 'PoE2 Trailguide layer',
      ...(platform === 'darwin' && { type: 'panel' }),
      webPreferences: { preload, contextIsolation: true, nodeIntegration: false, sandbox: true },
    });
    win.setAlwaysOnTop(true, ON_TOP);
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.setIgnoreMouseEvents(true, { forward: true });
    win.loadFile(page('hud.html'));
    win.once('ready-to-show', () => { if (alive()) win.showInactive(); });
    win.on('closed', () => { win = null; edit = false; tell(); });
  }

  function setOn(on) {
    cfg().on = !!on; saveSettings();
    if (on) { if (!alive()) make(); } else { if (edit) setEdit(false); if (alive()) win.close(); win = null; }
    tell();
    return status();
  }

  // edit mode: the layer takes the mouse and shows every widget so they can be dragged; leaving it makes it click-through again
  function setEdit(on) {
    on = !!on;
    if (on && !cfg().on) setOn(true);
    if (!alive()) { edit = false; tell(); return status(); }
    edit = on;
    win.setIgnoreMouseEvents(!on, { forward: true });
    win.setFocusable(on);
    if (on) { win.show(); win.setAlwaysOnTop(true, ON_TOP); win.focus(); }
    win.webContents.send('hud:edit', on);
    tell();
    return status();
  }

  return {
    status, layout, WIDGETS,
    toggle: () => setOn(!cfg().on),
    toggleEdit: () => setEdit(!edit),
    setOn, setEdit,
    // the overlay's page says what the widgets should show (about once a second): the newest is kept for a layer that opens later
    push(snapshot) { last = snapshot; if (alive()) win.webContents.send('hud:state', snapshot); },
    // what the layer's page asks for when it starts
    hello: () => ({ layout: layout(), edit, state: last, opacity: plate(cfg().opacity) }),
    // the slider for the plate behind the widgets (in Settings, and on the layer's own bar)
    setOpacity(v) {
      cfg().opacity = plate(v); saveSettings();
      if (alive()) win.webContents.send('hud:opacity', cfg().opacity);
      tell();
      return status();
    },
    // the layer's page: the widgets were moved, resized or switched off (or put back)
    saveLayout(widgets) {
      cfg().widgets = normalize(widgets); saveSettings();
      if (alive()) win.webContents.send('hud:layout', layout());
      return layout();
    },
    resetLayout() { cfg().widgets = {}; saveSettings(); const l = layout(); if (alive()) win.webContents.send('hud:layout', l); return l; },
    // the game's screen may have changed (the overlay was moved to another): the layer follows when it is asked to
    follow() { if (alive()) win.setBounds(display().bounds); },
    // at start: the layer comes back if it was on when the app closed
    restore() { if (cfg().on && !alive()) make(); tell(); },
    close() { if (alive()) win.close(); win = null; },
  };
}

module.exports = { createHud, normalize, plate, DEFAULT_LAYOUT, WIDGETS };
