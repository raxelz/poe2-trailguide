'use strict';
// The app's windows: the overlay (see-through, always on top), the full-size economy tracker, the menu of the collapsed icon, and showing
// or hiding the overlay. Electron's pieces and everything else it needs are handed in, so it runs on its own in tests with a fake
// BrowserWindow that records what it is asked and lets the test fire its events.

// BrowserWindow, Menu: electron's. shell: opens links. settings(): the saved settings. saveSettings(). defaultBounds: the overlay's first size.
// overlay: main/overlay.js. icon: the window icon. page(name): the full path of a file in renderer/. preload: the full path of preload.js.
// prepareReload(): what to do before the overlay page is loaded again (so the new page is told the state it should be in). quit().
// timers: { setTimeout, clearTimeout }. now: Date.now.
function createWindows({ BrowserWindow, Menu, shell, settings, saveSettings, defaultBounds, overlay, icon, page, preload, prepareReload, quit, platform,
  timers = { setTimeout: (...a) => setTimeout(...a), clearTimeout: (...a) => clearTimeout(...a) }, now = () => Date.now() }) {
  let win, ecoWin;
  const webPreferences = () => ({ preload, contextIsolation: true, nodeIntegration: false, sandbox: true });
  const linksOpenOutside = (w) => w.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  const ON_TOP = 'screen-saver'; // stays above borderless-fullscreen games

  // the right-click menu of the collapsed icon
  function orbMenu() {
    Menu.buildFromTemplate([
      { label: 'Open overlay', click: () => overlay.setCollapsed(false) },
      { label: settings().orbPin ? 'Unpin icon (allow moving)' : '📌 Pin icon here', click: () => overlay.setOrbPinned(!settings().orbPin) },
      { type: 'separator' },
      { label: 'Hide  (' + settings().hotkeys.toggle + ')', click: () => win.hide() },
      { label: 'Quit', click: () => quit() },
    ]).popup({ window: win });
  }

  // full-size economy tracker (a normal window, like poe.ninja); asking again brings the open one forward
  function openEconomy() {
    if (ecoWin && !ecoWin.isDestroyed()) { if (ecoWin.isMinimized()) ecoWin.restore(); ecoWin.show(); ecoWin.focus(); return; }
    const b = settings().ecoBounds || { width: 1180, height: 780 };
    ecoWin = new BrowserWindow({
      width: b.width, height: b.height, x: b.x, y: b.y, minWidth: 760, minHeight: 480,
      title: 'PoE2 Economy — PoE2 Trailguide', icon, backgroundColor: '#14110d', autoHideMenuBar: true, show: false,
      webPreferences: webPreferences(),
    });
    ecoWin.loadFile(page('economy.html'));
    ecoWin.once('ready-to-show', () => ecoWin.show());
    let saveT = null;
    const remember = () => { timers.clearTimeout(saveT); saveT = timers.setTimeout(() => { if (ecoWin && !ecoWin.isDestroyed()) { settings().ecoBounds = ecoWin.getBounds(); saveSettings(); } }, 400); };
    ecoWin.on('moved', remember); ecoWin.on('resized', remember);
    ecoWin.on('closed', () => { timers.clearTimeout(saveT); ecoWin = null; });
    linksOpenOutside(ecoWin);
  }

  // the overlay
  function create() {
    const b = settings().bounds || defaultBounds;
    win = new BrowserWindow({
      width: b.width, height: b.height, x: b.x, y: b.y,
      minWidth: 320, minHeight: 220,
      frame: false, transparent: true, resizable: true,
      alwaysOnTop: true, skipTaskbar: false, show: false,
      backgroundColor: '#00000000',
      title: 'PoE2 Trailguide', icon,
      ...(platform === 'darwin' && { type: 'panel', acceptFirstMouse: true, fullscreenable: false }), // takes clicks over a full-screen game without bringing the app forward
      webPreferences: webPreferences(),
    });
    win.setAlwaysOnTop(true, ON_TOP);
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.loadFile(page('index.html'));
    win.once('ready-to-show', () => win.show());
    let saveT = null; // debounce: moving fires many events
    const remember = () => {
      timers.clearTimeout(saveT);
      saveT = timers.setTimeout(() => overlay.rememberBounds(), 400);
    };
    win.on('moved', remember); win.on('resized', remember);
    win.on('resize', () => overlay.resized());
    win.on('restore', () => win.setAlwaysOnTop(true, ON_TOP)); // back on top of the game after a minimise
    win.webContents.once('did-finish-load', () => overlay.restore());
    // If the page's process crashes, the see-through window stays on screen but empty, so it looks gone: load it again.
    let crashedAt = 0; // at most twice a minute, so a page that always crashes does not loop
    win.webContents.on('render-process-gone', (_e, d) => {
      if (d.reason === 'clean-exit' || now() - crashedAt < 30000) return;
      crashedAt = now();
      console.error(`The overlay page stopped (${d.reason}), loading it again`);
      prepareReload();
      timers.setTimeout(() => { if (!win.isDestroyed()) win.reload(); }, 500);
    });
    linksOpenOutside(win);
  }

  function toggle() {
    if (!win) return;
    if (win.isMinimized()) { win.restore(); return; }
    if (win.isVisible()) win.hide(); else { win.showInactive(); win.setAlwaysOnTop(true, ON_TOP); }
  }

  return { main: () => win, create, toggle, openEconomy, orbMenu };
}

module.exports = { createWindows };
