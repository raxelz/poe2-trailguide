// main/hud.js with a fake BrowserWindow and screen: the on-screen layer that covers the game's screen, click-through until you arrange the widgets.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHud, normalize, DEFAULT_LAYOUT, WIDGETS } = require('../../main/hud.js');

function world(over = {}) {
  const w = { wins: [], saved: 0, told: [], cfg: { hud: { on: false, widgets: {} } }, ...over };
  class FakeWindow {
    constructor(opts) { this.opts = opts; this.log = []; this.sent = []; this.destroyed = false; this.h = {}; this.bounds = { x: opts.x, y: opts.y, width: opts.width, height: opts.height }; w.wins.push(this);
      this.webContents = { send: (ch, d) => this.sent.push([ch, d]) }; }
    on(ev, fn) { (this.h[ev] ||= []).push(fn); } once(ev, fn) { (this.h[ev] ||= []).push(fn); }
    emit(ev) { for (const fn of this.h[ev] || []) fn(); }
    loadFile(p) { this.log.push(['loadFile', p]); } setAlwaysOnTop(...a) { this.log.push(['setAlwaysOnTop', ...a]); } setVisibleOnAllWorkspaces(...a) { this.log.push(['setVisibleOnAllWorkspaces', ...a]); }
    setIgnoreMouseEvents(...a) { this.log.push(['setIgnoreMouseEvents', ...a]); } setFocusable(v) { this.log.push(['setFocusable', v]); } setBounds(b) { this.bounds = b; this.log.push(['setBounds', b]); }
    showInactive() { this.log.push(['showInactive']); } show() { this.log.push(['show']); } focus() { this.log.push(['focus']); } isDestroyed() { return this.destroyed; }
    close() { this.destroyed = true; this.emit('closed'); }
  }
  const overlay = { destroyed: false, isDestroyed() { return this.destroyed; }, getBounds: () => ({ x: 2000, y: 100, width: 480, height: 700 }) };
  const screen = {
    getPrimaryDisplay: () => ({ bounds: { x: 0, y: 0, width: 1920, height: 1080 } }),
    getDisplayMatching: (b) => (b.x >= 1920 ? { bounds: { x: 1920, y: 0, width: 2560, height: 1440 } } : { bounds: { x: 0, y: 0, width: 1920, height: 1080 } }),
  };
  w.overlay = overlay;
  w.hud = createHud({ BrowserWindow: FakeWindow, screen, settings: () => w.cfg, saveSettings: () => { w.saved++; }, page: (n) => 'C:/app/renderer/' + n, preload: 'C:/app/preload.js',
    overlayWin: () => (w.noOverlay ? null : overlay), tellOverlay: (t, d) => w.told.push([t, d]), platform: 'win32' });
  return w;
}

test('turning it on makes a see-through, click-through window as big as the screen the overlay is on, on top of the game, without taking focus', () => {
  const w = world();
  w.hud.setOn(true);
  const win = w.wins[0], o = win.opts;
  assert.deepEqual([o.x, o.y, o.width, o.height], [1920, 0, 2560, 1440]); // the overlay is on the second screen
  assert.deepEqual([o.frame, o.transparent, o.focusable, o.skipTaskbar, o.alwaysOnTop, o.resizable], [false, true, false, true, true, false]);
  assert.deepEqual(win.log.filter((l) => l[0] === 'setIgnoreMouseEvents'), [['setIgnoreMouseEvents', true, { forward: true }]]);
  assert.deepEqual(win.log.find((l) => l[0] === 'loadFile'), ['loadFile', 'C:/app/renderer/hud.html']);
  assert.deepEqual(win.log.find((l) => l[0] === 'setAlwaysOnTop'), ['setAlwaysOnTop', true, 'screen-saver']);
  win.emit('ready-to-show');
  assert.ok(win.log.some((l) => l[0] === 'showInactive'), 'shown without taking focus');
  assert.equal(w.cfg.hud.on, true); assert.equal(w.saved, 1);
  assert.deepEqual(w.told.at(-1), ['hud-status', { on: true, edit: false, opacity: 0 }]);
});

test('with no overlay window yet, the main screen is used', () => {
  const w = world({ noOverlay: true });
  w.hud.setOn(true);
  assert.deepEqual([w.wins[0].opts.width, w.wins[0].opts.height], [1920, 1080]);
});

test('turning it off closes the window and says so; turning it on again makes a new one', () => {
  const w = world();
  w.hud.setOn(true); w.hud.setOn(false);
  assert.equal(w.wins[0].destroyed, true);
  assert.deepEqual(w.hud.status(), { on: false, edit: false, opacity: 0 });
  w.hud.setOn(true);
  assert.equal(w.wins.length, 2);
  assert.equal(w.hud.toggle().on, false);
});

test('arranging: the layer takes the mouse and focus and the page is told; leaving gives the mouse back to the game', () => {
  const w = world();
  w.hud.setOn(true);
  const win = w.wins[0];
  assert.deepEqual(w.hud.setEdit(true), { on: true, edit: true, opacity: 0 });
  assert.deepEqual(win.log.filter((l) => l[0] === 'setIgnoreMouseEvents').at(-1), ['setIgnoreMouseEvents', false, { forward: true }]);
  assert.deepEqual(win.log.filter((l) => l[0] === 'setFocusable').at(-1), ['setFocusable', true]);
  assert.ok(win.log.some((l) => l[0] === 'focus'));
  assert.deepEqual(win.sent.at(-1), ['hud:edit', true]);
  w.hud.setEdit(false);
  assert.deepEqual(win.log.filter((l) => l[0] === 'setIgnoreMouseEvents').at(-1), ['setIgnoreMouseEvents', true, { forward: true }]);
  assert.deepEqual(win.log.filter((l) => l[0] === 'setFocusable').at(-1), ['setFocusable', false]);
  assert.deepEqual(win.sent.at(-1), ['hud:edit', false]);
});

test('arranging while it is off turns it on first; turning it off ends arranging', () => {
  const w = world();
  assert.deepEqual(w.hud.toggleEdit(), { on: true, edit: true, opacity: 0 });
  w.hud.setOn(false);
  assert.deepEqual(w.hud.status(), { on: false, edit: false, opacity: 0 });
});

test('the newest snapshot is passed on, and kept for a layer that opens later', () => {
  const w = world();
  w.hud.push({ n: 1 }); // nothing open: kept only
  w.hud.setOn(true);
  assert.deepEqual(w.hud.hello(), { layout: normalize({}), edit: false, state: { n: 1 }, opacity: 0 });
  w.hud.push({ n: 2 });
  assert.deepEqual(w.wins[0].sent.at(-1), ['hud:state', { n: 2 }]);
});

test('the layout: every widget has a place; wrong numbers are put right; it is saved and sent to the layer', () => {
  assert.deepEqual(Object.keys(normalize(null)).sort(), [...WIDGETS].sort());
  assert.deepEqual(normalize({}), DEFAULT_LAYOUT);
  const n = normalize({ clock: { x: 5, y: -1, s: 'big', on: false }, map: { x: 0.2, y: 0.3, s: 9 }, stats: null });
  assert.deepEqual(n.clock, { on: false, x: 0.98, y: 0, s: DEFAULT_LAYOUT.clock.s });
  assert.deepEqual(n.map, { on: true, x: 0.2, y: 0.3, s: 3 });
  assert.deepEqual(n.stats, DEFAULT_LAYOUT.stats);
  const w = world();
  w.hud.setOn(true);
  const saved = w.hud.saveLayout({ clock: { on: true, x: 0.5, y: 0.5, s: 1.5 } });
  assert.deepEqual(saved.clock, { on: true, x: 0.5, y: 0.5, s: 1.5 });
  assert.deepEqual(w.cfg.hud.widgets.clock, saved.clock);
  assert.deepEqual(w.wins[0].sent.at(-1), ['hud:layout', saved]);
  assert.deepEqual(w.hud.resetLayout(), DEFAULT_LAYOUT);
  assert.deepEqual(w.cfg.hud.widgets, {});
});

test('on start it comes back if it was on; a settings file with no hud section is no trouble', () => {
  const w = world({ cfg: { hud: { on: true, widgets: {} } } });
  w.hud.restore();
  assert.equal(w.wins.length, 1);
  const bare = world({ cfg: {} });
  assert.deepEqual(bare.hud.status(), { on: false, edit: false, opacity: 0 });
  assert.deepEqual(bare.hud.layout(), DEFAULT_LAYOUT);
  bare.hud.restore();
  assert.equal(bare.wins.length, 0);
});

test('the layer follows the overlay to another screen when asked', () => {
  const w = world();
  w.hud.setOn(true);
  w.overlay.getBounds = () => ({ x: 100, y: 100, width: 480, height: 700 });
  w.hud.follow();
  assert.deepEqual(w.wins[0].bounds, { x: 0, y: 0, width: 1920, height: 1080 });
});

test('the plate behind the widgets: none unless set, kept between 0 and 1, saved, sent to the layer and told to the overlay; a bad value is none', () => {
  const { plate } = require('../../main/hud.js');
  assert.equal(plate(undefined), 0); assert.equal(plate(''), 0); assert.equal(plate(null), 0); assert.equal(plate('x'), 0);
  assert.equal(plate(0.5), 0.5); assert.equal(plate('0.35'), 0.35); assert.equal(plate(7), 1); assert.equal(plate(-1), 0); assert.equal(plate(0.123), 0.12);
});

test('setting the plate: saved, sent to the open layer, told to the overlay, and in the layer\'s hello', () => {
  const w = world();
  w.hud.setOn(true); const saved = w.saved;
  assert.deepEqual(w.hud.setOpacity('0.4'), { on: true, edit: false, opacity: 0.4 });
  assert.equal(w.cfg.hud.opacity, 0.4); assert.equal(w.saved, saved + 1);
  assert.deepEqual(w.wins[0].sent.at(-1), ['hud:opacity', 0.4]);
  assert.deepEqual(w.told.at(-1), ['hud-status', { on: true, edit: false, opacity: 0.4 }]);
  assert.equal(w.hud.hello().opacity, 0.4);
  assert.equal(w.hud.setOpacity(9).opacity, 1);
  w.hud.setOn(false); assert.equal(w.hud.setOpacity(0).opacity, 0, 'with the layer off it is only saved');
});
