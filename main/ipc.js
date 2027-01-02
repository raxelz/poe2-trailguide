'use strict';
// The page's way into the main process: which message (channel) calls which piece of the app, and how the page's argument is shaped
// on the way (`!!on`, `+h || 0`, `String(text)`, only http(s) links open). The pieces themselves (update check, settings, log, overlay...) are
// handed in, so this runs on its own in tests with a fake `ipcMain` and fake pieces. Channels of pricecheck.js and alerts.js stay with them.

// ipcMain: electron's. d: everything a handler talks to (see main.js for the real ones):
//   updates, store, cfg(), saveSettings(), version, defaultHotkeys, hotkeys, rebuildTray(), logFiles, logTail, logStatus {get,set},
//   ninja, data, builds, overlay, win(), openDialog(options), windowOf(sender), openExternal(url), openPath(p), writeClipboard(text),
//   openEconomy(), orbMenu(), quit(), reportUrl(), backup, waycheck
function registerIpc(ipcMain, d) {
  const handle = (channel, fn) => ipcMain.handle(channel, fn);
  const on = (channel, fn) => ipcMain.on(channel, fn);

  const pickFile = async (options) => {
    const r = await d.openDialog(options);
    return r.canceled ? '' : r.filePaths[0];
  };
  const pickBuildFile = async () => {
    const r = await d.openDialog({ title: 'Choose a build file', filters: [{ name: 'Path of Exile 2 build', extensions: ['build', 'json'] }], properties: ['openFile'] });
    return r.canceled || !r.filePaths[0] ? null : r.filePaths[0];
  };

  registerUpdate(handle, d);
  registerSettings(handle, d);
  registerLog(handle, d, pickFile);
  registerData(handle, d, pickBuildFile);
  registerWindow(handle, on, d);
  registerBackup(handle, d);
  registerHud(handle, on, d);
  // the waystone check's card (main/waycheck.js): the overlay's page says what to show, the card's page how tall it turned out
  on('waycheck:show', (_e, result) => d.waycheck.show(result));
  on('waycheck:size', (_e, h) => d.waycheck.size(h));
}

// the on-screen layer (main/hud.js): the overlay's page says what to show and turns it on or off; the layer's own page asks for its layout and saves it
function registerHud(handle, on, d) {
  on('hud:push', (_e, snapshot) => d.hud.push(snapshot));
  handle('hud:status', () => d.hud.status());
  handle('hud:set', (_e, v) => d.hud.setOn(!!v));
  handle('hud:edit', (_e, v) => d.hud.setEdit(!!v));
  handle('hud:hello', () => d.hud.hello());
  handle('hud:save', (_e, widgets) => d.hud.saveLayout(widgets));
  handle('hud:reset', () => d.hud.resetLayout());
  handle('hud:opacity', (_e, v) => d.hud.setOpacity(v));
}

function registerBackup(handle, d) {
  handle('backup:save', (_e, storage) => d.backup.save(storage));
  handle('backup:open', () => d.backup.open());
}

function registerUpdate(handle, d) {
  handle('update:check', () => d.updates.check(true));
  handle('update:get', () => d.updates.get());
  handle('update:download', () => { const u = d.updates.current(); if (u) d.openExternal(u.download); });
  handle('update:install', () => d.updates.install());
  handle('update:page', () => d.openExternal(d.updates.pageUrl()));
  handle('report:open', () => d.openExternal(d.reportUrl()));
  handle('update:skip', (_e, v) => { d.cfg().skipVersion = String(v || ''); d.saveSettings(); });
}

function registerSettings(handle, d) {
  handle('settings:get', () => ({ ...d.cfg(), version: d.version, defaultHotkeys: d.defaultHotkeys }));
  handle('settings:set', (_e, patch) => {
    d.store.update(patch);
    if (patch.hotkeys) { const fails = d.hotkeys.register(); d.rebuildTray(); return { fails }; }
    return {};
  });
  handle('hotkeys:status', () => d.hotkeys.status()); // which hotkeys are really active (false = another program has that key)
}

function registerLog(handle, d, pickFile) {
  handle('log:autodetect', () => d.logFiles.autodetect());
  handle('log:pick', () => pickFile({ title: 'Select Path of Exile 2 Client.txt', filters: [{ name: 'Client.txt', extensions: ['txt'] }], properties: ['openFile'] }));
  // speedrun timer: every area load since a moment (or since the newest Riverbank start), read backwards from the log
  handle('log:areas', (_e, sinceStamp) => d.logTail.areas(d.cfg().logPath, sinceStamp));
  handle('log:battles', (_e, sinceStamp) => d.logTail.battles(d.logTail.path() || d.cfg().logPath, sinceStamp || '').catch((e) => { console.error(e); return []; }));
  handle('log:scan', () => d.logTail.scan(d.logTail.path() || d.cfg().logPath).catch((e) => { console.error(e); return []; }));
  handle('log:catchup', async () => { await d.logTail.ready(); return { ...(d.logTail.catchup() || {}), status: d.logStatus.get() }; }); // the catch-up is read in turns after the log is started
  handle('log:start', (_e, p) => { d.cfg().logPath = p; d.saveSettings(); const status = d.logTail.start(p); d.logStatus.set(status); return status; });
}

function registerData(handle, d, pickBuildFile) {
  handle('ninja:get', (_e, rel, force) => d.ninja.get(rel, !!force));
  handle('data:get', (_e, name) => d.data.get(name));
  handle('itemInfo:refresh', () => d.data.refreshItemInfo());
  handle('data:folder', () => { const dir = d.data.folder(); d.openPath(dir); return dir; });
  handle('builds:import', (_e, given) => d.builds.importGiven(given, pickBuildFile));
  handle('builds:downloads', () => d.builds.recentDownloads());
  handle('builds:get', async () => { try { return await d.builds.read(); } catch { return { dir: '', builds: [], active: [] }; } });
  handle('clip:write', (_e, text) => { d.writeClipboard(String(text)); return true; });
  handle('open', (_e, url) => { if (/^https?:\/\//.test(url)) d.openExternal(url); });
}

function registerWindow(handle, on, d) {
  handle('win:hide', () => d.win().hide());
  handle('win:minimize', () => d.win().minimize()); // a real minimise: it stays on the taskbar
  handle('win:economy', () => d.openEconomy());
  handle('win:collapse', (_e, collapsed, kind, corner) => d.overlay.setCollapsed(!!collapsed, kind, !!corner));
  handle('win:collapsed', () => d.overlay.state());
  handle('win:compact', (_e, compact) => d.overlay.setCompact(!!compact));
  on('win:compact-height', (_e, h) => d.overlay.fitCompact(+h || 0));
  on('drag:start', () => d.overlay.dragStart());
  on('drag:end', () => d.overlay.dragEnd());
  on('orb:menu', () => d.orbMenu());
  handle('orb:pin', (_e, pinned) => d.overlay.setOrbPinned(!!pinned));
  handle('win:pin', (e, pinned) => { const w = d.windowOf(e.sender); if (w) w.setAlwaysOnTop(!!pinned, pinned ? 'screen-saver' : undefined); return !!pinned; });
  handle('win:quit', () => d.quit());
  handle('win:clickthrough', (_e, on_) => d.overlay.setClickThrough(!!on_));
  on('win:hot-rect', (_e, r) => d.overlay.setHotRect(r)); // the header area that stays clickable while click-through is on
}

module.exports = { registerIpc };
