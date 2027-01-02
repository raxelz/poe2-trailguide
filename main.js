// PoE2 Trailguide — Electron main process.
// Overlay window, global hotkeys, tray, settings, Client.txt tailing, poe.ninja fetching.
const { app, BrowserWindow, globalShortcut, ipcMain, dialog, shell, clipboard, Tray, Menu, screen, protocol, net } = require('electron');

// ── pictures: p4icon:// and p4data:// (served by main/assets.js; the schemes must be declared before the app is ready) ──
protocol.registerSchemesAsPrivileged([
  { scheme: 'p4icon', privileges: { standard: true, secure: true, supportFetchAPI: true } },
  { scheme: 'p4data', privileges: { standard: true, secure: true, supportFetchAPI: true } }
]);
const fs = require('fs');
const path = require('path');

// first start under the new name: bring over the old name's settings and progress (see main/firstrun.js)
require('./main/firstrun.js').createFirstRun({
  fs, path, userDir: () => app.getPath('userData'), appDataDir: () => app.getPath('appData'), appName: () => app.getName(), oldName: 'P4wny PoE2 Companion',
}).bringOver();

// Linux: the game under Proton is an X11 window, and Wayland gives an app no global hotkeys, always-on-top or cursor position.
// So the app runs under XWayland. The choice has to be on the command line, hence the restart.
const toX11 = process.platform === 'linux' && !!process.env.WAYLAND_DISPLAY && !process.argv.some((a) => a.startsWith('--ozone-platform'));
if (toX11) { app.relaunch({ args: [...process.argv.slice(1), '--ozone-platform=x11'] }); app.exit(0); }

const platform = require('./main/platform.js');
const ICON = path.join(__dirname, 'renderer', platform.iconFile(process.platform));
const APP_VERSION = require('./package.json').version;
const assets = require('./main/assets.js').createAssets({
  fs, path, crypto: require('crypto'), userDir: () => app.getPath('userData'), appDir: __dirname, fetch: (u, o) => net.fetch(u, o), version: APP_VERSION,
});
// ── settings: see main/settings.js ─────────────────────────────────────────
const { createSettings, DEFAULTS } = require('./main/settings.js');
const store = createSettings({ fs, path, file: () => path.join(app.getPath('userData'), 'settings.json') });
const cfg = () => store.get(); // the saved settings (the object is replaced when the page changes some, so ask each time)
const saveSettings = () => store.save();

// a stray error must never pop up a crash dialog over the game: log it and carry on
const logError = (text) => { try { fs.appendFileSync(path.join(app.getPath('userData'), 'errors.log'), new Date().toISOString() + ' ' + text + '\n'); } catch {} };
process.on('uncaughtException', (e) => logError(String(e && e.stack || e)));
process.on('unhandledRejection', (e) => logError('(promise) ' + String(e && e.stack || e)));
// ── starting safely: no invisible leftover after a failed start, and no second copy over a stuck one (see main/health.js) ──
const health = require('./main/health.js').createHealth({
  fs, path, userDir: () => app.getPath('userData'), pid: process.pid, dialog, exit: (code) => app.exit(code), log: logError,
  isAlive: (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } },
});
let priceCheck = null;

// ── the overlay's form: full, compact, collapsed to an icon, click-through (see main/overlay.js) ──
const overlay = require('./main/overlay.js').createOverlay({
  win: () => windows.main(), settings: cfg, saveSettings, screen, defaultBounds: DEFAULTS.bounds,
  refreshTray: () => trayMenu.refresh(), buildTray: () => trayMenu.build(),
});
// ── the windows: the overlay, the economy tracker and the icon's menu (see main/windows.js) ──
const windows = require('./main/windows.js').createWindows({
  BrowserWindow, Menu, shell, platform: process.platform, settings: cfg, saveSettings, defaultBounds: DEFAULTS.bounds, overlay, icon: ICON,
  page: (name) => path.join(__dirname, 'renderer', name), preload: path.join(__dirname, 'preload.js'), prepareReload: () => prepareReload(), quit: () => app.quit(),
});
const overlayWin = () => windows.main();
const sendToPage = (type, data) => { const w = overlayWin(); if (w && !w.isDestroyed()) w.webContents.send(type, data); }; // not while the window is closing
// the portfolio key: the item under the mouse goes to the page, which adds it to the Market's portfolio (and says so)
async function addToPortfolio() {
  if (!priceCheck) return;
  const text = await priceCheck.copyHovered();
  if (text === undefined) return; // another copy is under way
  if (text) sendToPage('portfolio-add', text);
  else sendToPage('toast', 'No item under the mouse — hover an item in the game and press the portfolio key');
}
// ── the waystone check: the hovered waystone goes to the overlay's page, which knows your marks; its verdict comes back to a card by the mouse ──
const waycheck = require('./main/waycheck.js').createWaycheck({
  BrowserWindow, screen, page: (name) => path.join(__dirname, 'renderer', name), preload: path.join(__dirname, 'preload.js'), platform: process.platform,
});
async function checkWaystone() {
  if (!priceCheck) return;
  waycheck.mark();
  const text = await priceCheck.copyHovered();
  if (text !== undefined) sendToPage('waystone-check', text || ''); // undefined: another copy is under way
}
// ── the on-screen layer: a see-through, click-through window with the widgets you placed (see main/hud.js) ──
const hud = require('./main/hud.js').createHud({
  BrowserWindow, screen, settings: cfg, saveSettings, page: (name) => path.join(__dirname, 'renderer', name), preload: path.join(__dirname, 'preload.js'),
  overlayWin, tellOverlay: (type, data) => sendToPage(type, data), platform: process.platform,
});
// ── hotkeys & tray: see main/hotkeys.js and main/tray.js ─────────────────────────
const hotkeys = require('./main/hotkeys.js').createHotkeys({
  globalShortcut, settings: cfg,
  actions: {
    priceCheck: () => priceCheck && priceCheck.trigger(), portfolio: addToPortfolio, toggle: windows.toggle, economy: windows.openEconomy,
    timer: (cmd) => overlayWin().webContents.send('timer', cmd),
    clickThrough: () => overlay.setClickThrough(!overlay.clickThrough()), compact: () => overlay.setCompact(!overlay.compact()),
    step: (n) => overlayWin().webContents.send('route-step', n),
    hud: () => { hud.toggle(); trayMenu.refresh(); }, hudEdit: () => { hud.toggleEdit(); trayMenu.refresh(); }, waystoneCheck: checkWaystone,
  },
});
const trayMenu = require('./main/tray.js').createTray({
  Tray, Menu, icon: path.join(__dirname, 'renderer', platform.trayIconFile(process.platform)), settings: cfg, overlay, hud,
  actions: { toggle: windows.toggle, economy: windows.openEconomy, quit: () => app.quit() },
});

// ── Client.txt tailing ────────────────────────────────────────────────────
const logTail = require('./main/logtail.js').createLogTail({ // who is playing and where, and the new lines as the game writes them
  parser: require('./main/logparse.js').createLogParser(), // what the lines mean
  send: (type, data) => overlayWin().webContents.send(type, data),
});
const logFiles = require('./main/logfiles.js').createLogFinder(); // where Client.txt is
let logStatus = null;
// before the overlay page is loaded again (it crashed, or the code changed): the new page would not know click-through is on, and is told the zone you are in now
function prepareReload() {
  if (overlay.clickThrough()) overlay.setClickThrough(false);
  if (logTail.path()) logStatus = logTail.start(logTail.path());
}


// ── poe.ninja (cached, polite): see main/ninja.js ────────────────────────
const ninja = require('./main/ninja.js').createNinjaCache({
  file: () => path.join(app.getPath('userData'), 'ninja-cache.json'),
  base: () => cfg().ninjaBase,
  version: APP_VERSION,
});

const league = require('./main/league.js').createLeague({ ninja, settings: cfg, save: saveSettings });

// ── IPC ───────────────────────────────────────────────────────────────────
// ── update check: latest GitHub release vs. this version (startup + every 6 h): see main/update.js ──
const REPO = 'raxelz/poe2-trailguide';
const updater = require('./updater.js');
// only the downloaded app updates itself in place; run from source, updating is up to git. Not on macOS, where changing the app's files would break its signature: there the new version is downloaded by hand.
// (`npm start` runs a renamed copy of Electron, which Electron takes for a packaged app: scripts/dev.js says otherwise with TRAILGUIDE_DEV)
const fromSource = !app.isPackaged || process.env.TRAILGUIDE_DEV === '1';
const OWN_FILES = () => (!fromSource && process.platform !== 'darwin' && path.resolve(__dirname) === path.join(process.resourcesPath, 'app') ? __dirname : null);
const updates = require('./main/update.js').createUpdates({
  repo: REPO, version: APP_VERSION, platform: process.platform, arch: process.arch, updater, ownFiles: OWN_FILES, electronVersion: process.versions.electron,
  fetch: (u, o) => net.fetch(u, o),
  skipVersion: () => cfg().skipVersion,
  send: sendToPage,
  announce: (u) => trayMenu.setToolTip(`PoE2 Trailguide — update ${u.version} available`),
  relaunch: () => { app.relaunch(); app.quit(); },
});
app.whenReady().then(() => { setTimeout(() => updates.check(false), 8000); setInterval(() => updates.check(false), 6 * 3600e3); });

// data files, and the hover-card list that is downloaded when the shipped one lacks an item (see main/data.js)
const data = require('./main/data.js').createDataFiles({
  fs, path, userDir: () => path.join(app.getPath('userData'), 'data'), bundledDir: () => path.join(__dirname, 'data'),
  iteminfo: () => require('./iteminfo'), version: APP_VERSION,
});
data.dropStaleItemInfo();
// the game's build planner (see main/builds.js)
const builds = require('./main/builds.js').createBuilds({
  dataDir: () => path.join(__dirname, 'data'),
  documentsDir: () => app.getPath('documents'),
  downloadsDir: () => app.getPath('downloads'),
  gameDirs: () => platform.unixGameDirs({ platform: process.platform }),
  send: sendToPage,
});

// what the page can ask of the main process (see main/ipc.js)
require('./main/ipc.js').registerIpc(ipcMain, {
  updates, store, cfg, saveSettings, version: APP_VERSION, defaultHotkeys: DEFAULTS.hotkeys, hotkeys, rebuildTray: () => trayMenu.build(),
  logFiles, logTail, logStatus: { get: () => logStatus, set: (v) => { logStatus = v; } }, ninja, data, builds, overlay, hud, waycheck,
  backup: require('./main/backup.js').createBackup({ fs, settings: cfg, version: APP_VERSION,
    saveDialog: (options) => dialog.showSaveDialog(overlayWin(), options), openDialog: (options) => dialog.showOpenDialog(overlayWin(), options) }),
  win: overlayWin, openDialog: (options) => dialog.showOpenDialog(overlayWin(), options), windowOf: (sender) => BrowserWindow.fromWebContents(sender),
  openExternal: (url) => shell.openExternal(url), openPath: (p) => shell.openPath(p), writeClipboard: (text) => clipboard.writeText(text),
  openEconomy: windows.openEconomy, orbMenu: windows.orbMenu,
  reportUrl: () => require('./main/report.js').reportUrl({ repo: REPO, version: APP_VERSION, platform: process.platform, release: require('os').release(), arch: process.arch }), quit: () => app.quit(),
});

// ── run from source: pick up edits while running (see main/devwatch.js) ─────
const devWatch = require('./main/devwatch.js').createDevWatch({
  fs, path, root: __dirname, isPackaged: !fromSource, relaunch: () => { app.relaunch(); app.quit(); },
  reload: () => {
    prepareReload();
    overlayWin().webContents.once('did-finish-load', () => setTimeout(() => overlayWin().webContents.send('toast', 'Reloaded with the latest changes'), 1500));
    for (const w of BrowserWindow.getAllWindows()) if (w.webContents.getURL().startsWith('file:')) w.webContents.reloadIgnoringCache();
  },
});

// ── lifecycle ─────────────────────────────────────────────────────────────
if (toX11 || !app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { const w = overlayWin(); if (w) { w.show(); w.focus(); } });
  app.whenReady().then(() => health.guard(async () => {
    const other = await health.runningElsewhere();
    if (other && !health.askAboutOther(other)) { app.exit(0); return; }
    health.claim();
    if (process.platform === 'darwin') app.dock?.hide(); // needed to show over a full-screen game; the menu-bar icon stays
    protocol.handle('p4icon', assets.serveIcon);
    protocol.handle('p4data', assets.serveData);
    if (OWN_FILES()) updater.tidy(OWN_FILES());
    store.load();
    priceCheck = require('./pricecheck.js')({ app, getSettings: cfg, saveSettings, preload: path.join(__dirname, 'preload.js'), rendererDir: path.join(__dirname, 'renderer'),
      toast: (m) => sendToPage('toast', m), buildsLeague: league.buildsSlug, onWaystone: (text) => sendToPage('waystone-price', text),
      onRules: () => { const w = overlayWin(); if (!w || w.isDestroyed()) return; overlay.setCollapsed(false); if (!w.isVisible()) w.show(); if (w.isMinimized()) w.restore(); w.focus(); sendToPage('open-waystone-rules'); } });
    setTimeout(() => league.follow().catch(() => {}), 3000); // a new league is picked up without opening the Market tab
    windows.create();
    trayMenu.build();
    const fails = hotkeys.register();
    hud.restore();
    builds.watchDownloads();
    const opened = health.watchdog(() => { const w = overlayWin(); return !!w && !w.isDestroyed(); });
    overlayWin().webContents.once('did-finish-load', () => {
      opened();
      if (fails.length) overlayWin().webContents.send('toast', 'Hotkey taken by another app: ' + fails.join(', '));
      const switched = logFiles.choose(cfg().logPath);
      if (switched) { cfg().logPath = switched.path; saveSettings(); }
      logStatus = cfg().logPath ? logTail.start(cfg().logPath) : { ok: false, error: 'Client.txt not found — set it in Settings' };
      if (switched && switched.switchedFrom) logStatus.switchedFrom = switched.switchedFrom;
      overlayWin().webContents.send('log-status', logStatus);
      setTimeout(() => assets.pruneIconCache(), 5000); // housekeeping: once the page is up and has asked for its pictures
      devWatch.start(); // (running from source only) after the window is up, not while it is being made
    });
  }));
  app.on('will-quit', () => { health.release(); hotkeys.release(); logTail.stop(); overlay.stopHotZone(); overlay.dragEnd(); hud.close(); waycheck.close(); });
  app.on('window-all-closed', () => app.quit());
}
