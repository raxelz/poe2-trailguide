'use strict';
// The waystone check's card: a small window by the mouse that says what the overlay's page made of the hovered waystone (renderer/waycheck.html).
// It is click-through and never takes the focus, so the game carries on under it, and it goes away by itself.
// Everything it touches is handed in, so it runs on its own in tests with a fake BrowserWindow, screen and timers.

const WIDTH = 300;
const GAP = 24; // from the mouse, so the card does not cover what is pointed at
const SHOWN_MS = 8000;
const ON_TOP = 'screen-saver'; // stays above a borderless-fullscreen game

// the card's place: right of the mouse where the screen (wa, its work area) has room, else left of it, and never off the screen
function cardBounds(point, wa, height) {
  const h = Math.min(height, wa.height);
  const right = point.x + GAP;
  const x = right + WIDTH <= wa.x + wa.width ? right : point.x - GAP - WIDTH;
  const y = Math.min(point.y - GAP, wa.y + wa.height - h);
  return { x: Math.round(Math.max(wa.x, x)), y: Math.round(Math.max(wa.y, y)), width: WIDTH, height: h };
}

// BrowserWindow, screen: Electron's. page(name): the full path of a file in renderer/. preload: the full path of preload.js. platform: process.platform.
// timers: { setTimeout, clearTimeout }.
function createWaycheck({ BrowserWindow, screen, page, preload, platform, timers = { setTimeout: (...a) => setTimeout(...a), clearTimeout: (...a) => clearTimeout(...a) } }) {
  let win = null, loaded = false, point = { x: 0, y: 0 }, latest = null, hideT = null;
  const alive = () => !!win && !win.isDestroyed();
  const hide = () => { timers.clearTimeout(hideT); latest = null; if (alive()) win.hide(); };
  const send = () => { if (loaded && latest && alive()) win.webContents.send('waycheck:result', latest); };

  function make() {
    loaded = false;
    win = new BrowserWindow({
      width: WIDTH, height: 100, frame: false, transparent: true, resizable: false, minimizable: false, maximizable: false, fullscreenable: false,
      focusable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false, show: false, backgroundColor: '#00000000',
      title: 'PoE2 Trailguide waystone check',
      ...(platform === 'darwin' && { type: 'panel' }),
      webPreferences: { preload, contextIsolation: true, nodeIntegration: false, sandbox: true },
    });
    win.setAlwaysOnTop(true, ON_TOP);
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.setIgnoreMouseEvents(true);
    win.webContents.once('did-finish-load', () => { loaded = true; send(); });
    win.on('closed', () => { win = null; });
    win.loadFile(page('waycheck.html'));
  }

  return {
    // the key was pressed: remember where the mouse is (it may move while the item is copied), and take the last card away
    mark() { hide(); point = screen.getCursorScreenPoint(); },
    show(result) {
      latest = result;
      if (!alive()) make(); else send();
    },
    // the card's page has drawn the result and says how tall it is: put the card by the mouse and show it for a while
    size(height) {
      if (!latest || !alive()) return;
      win.setBounds(cardBounds(point, screen.getDisplayNearestPoint(point).workArea, Math.max(40, Math.ceil(Number(height) || 0))));
      win.showInactive();
      win.setAlwaysOnTop(true, ON_TOP);
      timers.clearTimeout(hideT);
      hideT = timers.setTimeout(hide, SHOWN_MS);
    },
    close() { timers.clearTimeout(hideT); if (alive()) win.close(); win = null; },
  };
}

module.exports = { createWaycheck, cardBounds, WIDTH, SHOWN_MS };
