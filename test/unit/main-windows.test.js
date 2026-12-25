// main/windows.js with a fake BrowserWindow and Menu: the overlay and economy windows, what they remember, the crash reload, the icon's menu and toggling.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createWindows } = require('../../main/windows.js');

function world(over = {}) {
  const calls = [], wins = [], saved = [];
  let clock = 1e12, nextId = 1;
  const timersMap = new Map();
  const timers = {
    setTimeout: (fn, ms) => { const id = nextId++; timersMap.set(id, { at: clock + ms, fn }); calls.push(['setTimeout', ms]); return id; },
    clearTimeout: (id) => { timersMap.delete(id); },
  };
  const w = { calls, wins, saved, cfg: { hotkeys: { toggle: 'F1' }, orbPin: false }, clickThrough: false, menus: [], reloads: 0 };
  w.advance = (ms) => { const end = clock + ms; for (;;) { const due = [...timersMap.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0]; if (!due) break; clock = due[1].at; timersMap.delete(due[0]); due[1].fn(); } clock = end; };
  w.pending = () => timersMap.size;
  class FakeWindow {
    constructor(opts) { this.opts = opts; this.id = wins.length; wins.push(this); this.h = {}; this.destroyed = false; this.minimized = false; this.visible = false; this.log = []; this.bounds = { x: 3, y: 4, width: 500, height: 600 };
      this.webContents = { h: {}, once: (ev, fn) => { (this.webContents.h[ev] = this.webContents.h[ev] || []).push({ fn, once: true }); }, on: (ev, fn) => { (this.webContents.h[ev] = this.webContents.h[ev] || []).push({ fn }); }, setWindowOpenHandler: (fn) => { this.openHandler = fn; } }; }
    on(ev, fn) { (this.h[ev] = this.h[ev] || []).push({ fn }); }
    once(ev, fn) { (this.h[ev] = this.h[ev] || []).push({ fn, once: true }); }
    emit(ev, ...a) { const hs = this.h[ev] || []; for (const h of [...hs]) { if (h.once) hs.splice(hs.indexOf(h), 1); h.fn(...a); } }
    emitWc(ev, ...a) { const hs = this.webContents.h[ev] || []; for (const h of [...hs]) { if (h.once) hs.splice(hs.indexOf(h), 1); h.fn(...a); } }
    loadFile(p) { this.log.push(['loadFile', p]); } setAlwaysOnTop(...a) { this.log.push(['setAlwaysOnTop', ...a]); } setVisibleOnAllWorkspaces(...a) { this.log.push(['setVisibleOnAllWorkspaces', ...a]); }
    show() { this.log.push(['show']); this.visible = true; } showInactive() { this.log.push(['showInactive']); this.visible = true; } hide() { this.log.push(['hide']); this.visible = false; }
    focus() { this.log.push(['focus']); } restore() { this.log.push(['restore']); this.minimized = false; } reload() { this.log.push(['reload']); }
    isDestroyed() { return this.destroyed; } isMinimized() { return this.minimized; } isVisible() { return this.visible; } getBounds() { return { ...this.bounds }; }
  }
  const overlay = new Proxy({}, { get: (_t, k) => (...a) => { calls.push(['overlay.' + String(k), ...a]); return undefined; } });
  const Menu = { buildFromTemplate: (t) => { w.menus.push(t); return { popup: (o) => calls.push(['popup', o.window]) }; } };
  const shell = { openExternal: (u) => calls.push(['openExternal', u]) };
  w.windows = createWindows({
    BrowserWindow: FakeWindow, Menu, shell, settings: () => w.cfg, saveSettings: () => saved.push(JSON.parse(JSON.stringify(w.cfg))), defaultBounds: { width: 480, height: 760 }, overlay,
    icon: 'icon.ico', page: (n) => 'C:/app/renderer/' + n, preload: 'C:/app/preload.js', prepareReload: () => calls.push(['prepareReload']), quit: () => calls.push(['quit']), timers, now: () => clock, ...over,
  });
  return w;
}
const withoutErrors = (fn) => { const o = console.error; const seen = []; console.error = (m) => seen.push(m); try { fn(seen); } finally { console.error = o; } };

test('the overlay: a see-through frameless window on top of the game, sized from the saved bounds, loading index.html', () => {
  const w = world(); w.cfg.bounds = { width: 500, height: 700, x: 10, y: 20 };
  assert.equal(w.windows.main(), undefined); // none until it is made
  w.windows.create();
  const win = w.windows.main();
  assert.deepEqual(win.opts, {
    width: 500, height: 700, x: 10, y: 20, minWidth: 320, minHeight: 220, frame: false, transparent: true, resizable: true, alwaysOnTop: true, skipTaskbar: false, show: false,
    backgroundColor: '#00000000', title: 'PoE2 Trailguide', icon: 'icon.ico', webPreferences: { preload: 'C:/app/preload.js', contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  assert.deepEqual(win.log, [['setAlwaysOnTop', true, 'screen-saver'], ['setVisibleOnAllWorkspaces', true, { visibleOnFullScreen: true }], ['loadFile', 'C:/app/renderer/index.html']]);
});

test('the overlay starts at the default size when nothing is saved, and a saved one may have no place yet', () => {
  const none = world(); none.windows.create();
  assert.equal(none.windows.main().opts.width, 480); assert.equal(none.windows.main().opts.height, 760); assert.equal(none.windows.main().opts.x, undefined);
  const part = world(); part.cfg.bounds = { width: 321, height: 222 }; part.windows.create();
  assert.deepEqual([part.windows.main().opts.width, part.windows.main().opts.height, part.windows.main().opts.x], [321, 222, undefined]);
});

test('the overlay shows itself when ready, restores its form once the page has loaded, and goes back on top after a minimise', () => {
  const w = world(); w.windows.create(); const win = w.windows.main();
  win.log.length = 0;
  win.emit('ready-to-show');
  assert.deepEqual(win.log, [['show']]);
  win.emit('ready-to-show'); // once only
  assert.deepEqual(win.log, [['show']]);
  win.emitWc('did-finish-load'); win.emitWc('did-finish-load');
  assert.deepEqual(w.calls.filter((c) => c[0] === 'overlay.restore'), [['overlay.restore']]);
  win.log.length = 0;
  win.emit('restore'); win.emit('restore');
  assert.deepEqual(win.log, [['setAlwaysOnTop', true, 'screen-saver'], ['setAlwaysOnTop', true, 'screen-saver']]);
  win.emit('resize'); win.emit('resize');
  assert.deepEqual(w.calls.filter((c) => c[0] === 'overlay.resized'), [['overlay.resized'], ['overlay.resized']]);
});

test('moving or resizing is remembered 400 ms after the last event, one save for a burst', () => {
  const w = world(); w.windows.create(); const win = w.windows.main();
  const bounds = () => w.calls.filter((c) => c[0] === 'overlay.rememberBounds').length;
  win.emit('moved'); w.advance(300); win.emit('resized'); w.advance(399);
  assert.equal(bounds(), 0);
  w.advance(1);
  assert.equal(bounds(), 1);
  w.advance(5000);
  assert.equal(bounds(), 1);
  win.emit('moved'); w.advance(400);
  assert.equal(bounds(), 2);
});

test('links in the overlay open in the browser, never in a new window', () => {
  const w = world(); w.windows.create();
  assert.deepEqual(w.windows.main().openHandler({ url: 'https://a.b/c' }), { action: 'deny' });
  assert.deepEqual(w.calls.filter((c) => c[0] === 'openExternal'), [['openExternal', 'https://a.b/c']]);
});

test('a crashed page is loaded again after half a second; clean exits are left alone; at most once in 30 seconds', () => {
  const w = world(); w.windows.create(); const win = w.windows.main();
  const crash = (reason) => win.emitWc('render-process-gone', {}, { reason });
  const reloads = () => win.log.filter((l) => l[0] === 'reload').length;
  withoutErrors((seen) => {
    crash('clean-exit'); w.advance(1000);
    assert.equal(reloads(), 0); assert.deepEqual(seen, []);
    crash('crashed');
    assert.deepEqual(seen, ['The overlay page stopped (crashed), loading it again']);
    assert.deepEqual(w.calls.filter((c) => c[0] === 'prepareReload'), [['prepareReload']]); // told before the reload
    const order = w.calls.map((c) => c[0]);
    assert.ok(order.indexOf('prepareReload') < order.lastIndexOf('setTimeout'), 'the page is prepared before the reload is scheduled');
    w.advance(499); assert.equal(reloads(), 0);
    w.advance(1); assert.equal(reloads(), 1);
    crash('oom'); w.advance(1000); assert.equal(reloads(), 1); // too soon
    w.advance(28499); // 29.999 s after the first one
    crash('oom'); w.advance(1000); assert.equal(reloads(), 1);
    w.advance(1000);
    crash('killed'); w.advance(500); assert.equal(reloads(), 2);
  });
});

test('exactly 30 seconds after the last crash is enough; a window already gone is not reloaded', () => {
  const w = world(); w.windows.create(); const win = w.windows.main();
  withoutErrors(() => {
    win.emitWc('render-process-gone', {}, { reason: 'crashed' }); w.advance(30000 - 1);
    win.emitWc('render-process-gone', {}, { reason: 'crashed' }); w.advance(500);
    assert.equal(win.log.filter((l) => l[0] === 'reload').length, 1); // 29.999 s: refused
    w.advance(500);
    win.emitWc('render-process-gone', {}, { reason: 'crashed' }); // 30.499 s since the first
    win.destroyed = true; w.advance(500);
    assert.equal(win.log.filter((l) => l[0] === 'reload').length, 1); // destroyed before the timer: no reload
  });
  const w2 = world(); w2.windows.create(); const win2 = w2.windows.main();
  withoutErrors(() => {
    win2.emitWc('render-process-gone', {}, { reason: 'crashed' }); w2.advance(30000);
    win2.emitWc('render-process-gone', {}, { reason: 'crashed' }); w2.advance(500);
    assert.equal(win2.log.filter((l) => l[0] === 'reload').length, 2); // 30 s on the dot
  });
});

test('toggle: nothing before the window exists; minimised comes back; visible hides; hidden shows without taking focus and goes on top', () => {
  const w = world();
  assert.doesNotThrow(() => w.windows.toggle());
  w.windows.create(); const win = w.windows.main(); win.log.length = 0;
  win.minimized = true; win.visible = true;
  w.windows.toggle();
  assert.deepEqual(win.log, [['restore']]); // a minimised window just comes back, even though it counts as visible
  win.log.length = 0;
  w.windows.toggle();
  assert.deepEqual(win.log, [['hide']]);
  win.log.length = 0;
  w.windows.toggle();
  assert.deepEqual(win.log, [['showInactive'], ['setAlwaysOnTop', true, 'screen-saver']]);
});

test('the icon menu: five entries; open, pin or unpin by what is saved, hide with the hotkey, quit; shown on the overlay window', () => {
  const w = world(); w.windows.create(); w.calls.length = 0;
  w.windows.orbMenu();
  const t = w.menus[0];
  assert.deepEqual(t.map((x) => x.label || x.type), ['Open overlay', '📌 Pin icon here', 'separator', 'Hide  (F1)', 'Quit']);
  assert.deepEqual(w.calls, [['popup', w.windows.main()]]);
  w.calls.length = 0;
  t[0].click(); t[1].click(); t[3].click(); t[4].click();
  assert.deepEqual(w.calls, [['overlay.setCollapsed', false], ['overlay.setOrbPinned', true], ['quit']]);
  assert.deepEqual(w.windows.main().log.filter((l) => l[0] === 'hide'), [['hide']]);
  w.cfg.orbPin = true; w.cfg.hotkeys.toggle = 'Control+Shift+Space'; w.calls.length = 0;
  w.windows.orbMenu();
  const t2 = w.menus[1];
  assert.deepEqual(t2.map((x) => x.label || x.type), ['Open overlay', 'Unpin icon (allow moving)', 'separator', 'Hide  (Control+Shift+Space)', 'Quit']);
  t2[1].click();
  assert.deepEqual(w.calls.filter((c) => c[0] === 'overlay.setOrbPinned'), [['overlay.setOrbPinned', false]]);
});

test('the economy window: a normal window with its own saved size, loading economy.html, shown when ready', () => {
  const w = world(); w.cfg.ecoBounds = { width: 1000, height: 600, x: 5, y: 6 };
  w.windows.openEconomy();
  const eco = w.wins[0];
  assert.deepEqual(eco.opts, {
    width: 1000, height: 600, x: 5, y: 6, minWidth: 760, minHeight: 480, title: 'PoE2 Economy — PoE2 Trailguide', icon: 'icon.ico', backgroundColor: '#14110d',
    autoHideMenuBar: true, show: false, webPreferences: { preload: 'C:/app/preload.js', contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  assert.deepEqual(eco.log, [['loadFile', 'C:/app/renderer/economy.html']]);
  eco.emit('ready-to-show'); eco.emit('ready-to-show');
  assert.deepEqual(eco.log.slice(1), [['show']]); // once only
  assert.deepEqual(eco.openHandler({ url: 'https://x' }), { action: 'deny' });
  const dflt = world(); dflt.windows.openEconomy();
  assert.deepEqual([dflt.wins[0].opts.width, dflt.wins[0].opts.height, dflt.wins[0].opts.x], [1180, 780, undefined]);
});

test('asking for the economy window again brings the open one forward (restoring it if minimised) instead of making another', () => {
  const w = world(); w.windows.openEconomy(); const eco = w.wins[0]; eco.log.length = 0;
  w.windows.openEconomy();
  assert.equal(w.wins.length, 1);
  assert.deepEqual(eco.log, [['show'], ['focus']]);
  eco.log.length = 0; eco.minimized = true;
  w.windows.openEconomy();
  assert.deepEqual(eco.log, [['restore'], ['show'], ['focus']]);
});

test('a closed economy window is made fresh next time, and a destroyed one too', () => {
  const w = world(); w.windows.openEconomy();
  w.wins[0].emit('closed');
  w.windows.openEconomy();
  assert.equal(w.wins.length, 2);
  w.wins[1].destroyed = true;
  w.windows.openEconomy();
  assert.equal(w.wins.length, 3);
});

test('the economy window\'s place is saved after a move alone and after a resize alone', () => {
  for (const ev of ['moved', 'resized']) {
    const w = world(); w.windows.openEconomy();
    w.wins[0].emit(ev); w.advance(400);
    assert.equal(w.saved.length, 1, ev);
  }
});

test('the economy window\'s place is saved 400 ms after the last move or resize; not once it is gone', () => {
  const w = world(); w.windows.openEconomy(); const eco = w.wins[0];
  eco.emit('moved'); w.advance(399); assert.deepEqual(w.saved, []);
  eco.emit('resized'); w.advance(399); assert.deepEqual(w.saved, []);
  w.advance(1);
  assert.equal(w.saved.length, 1);
  assert.deepEqual(w.cfg.ecoBounds, { x: 3, y: 4, width: 500, height: 600 });
  eco.bounds = { x: 9, y: 9, width: 800, height: 500 };
  eco.emit('moved'); eco.destroyed = true; w.advance(400);
  assert.equal(w.saved.length, 1); // destroyed before the timer ran
  const w2 = world(); w2.windows.openEconomy(); w2.wins[0].emit('moved'); w2.wins[0].emit('closed');
  assert.equal(w2.pending(), 0); // closing cancels the pending save
  w2.advance(1000); assert.deepEqual(w2.saved, []);
});

test('with no timers or clock handed in it uses the real ones', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e12 }); // a clock that is well past the start, like a real one
  const w = world({ timers: undefined, now: undefined }); w.windows.create(); const win = w.windows.main();
  win.emit('moved');
  t.mock.timers.tick(399); assert.equal(w.calls.filter((c) => c[0] === 'overlay.rememberBounds').length, 0);
  t.mock.timers.tick(1); assert.equal(w.calls.filter((c) => c[0] === 'overlay.rememberBounds').length, 1);
  withoutErrors(() => {
    win.emitWc('render-process-gone', {}, { reason: 'crashed' }); t.mock.timers.tick(500);
    assert.equal(win.log.filter((l) => l[0] === 'reload').length, 1);
    win.emitWc('render-process-gone', {}, { reason: 'crashed' }); t.mock.timers.tick(500); // the real clock, only half a second later
    assert.equal(win.log.filter((l) => l[0] === 'reload').length, 1);
  });
});
