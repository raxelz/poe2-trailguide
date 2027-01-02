// main/overlay.js on a fake window and screen: collapsing to the icon or the timer, compact mode, pinning and dragging the icon, click-through, and what the window's events lead to.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createOverlay, MINI } = require('../../main/overlay.js');

const DISPLAY = { x: 0, y: 0, width: 1920, height: 1040 };

// A window that does what the real one does to its numbers (and a little extra: it can come back a pixel off, as on fractional scaling),
// a screen with a cursor, timers you run by hand and a clock you set. Everything done is written to `log`.
function world({ settings = {}, displays = [DISPLAY], start = { x: 100, y: 100, width: 480, height: 760 }, offBy = 0, emit = false, minimized = false, visible = true, noTimers = false } = {}) {
  const log = [], w = { settings, now: 1e9, destroyed: false, minimized, visible, bounds: { ...start }, cursor: { x: 500, y: 500 }, intervals: [], nid: 0 };
  w.onResize = null;
  const win = {
    isDestroyed: () => w.destroyed, isMinimized: () => w.minimized, isVisible: () => w.visible,
    getBounds: () => ({ ...w.bounds }), getPosition: () => [w.bounds.x, w.bounds.y],
    getContentBounds: () => ({ x: w.bounds.x + 1, y: w.bounds.y + 31, width: w.bounds.width - 2, height: w.bounds.height - 32 }),
    setBounds: (b) => { log.push(['setBounds', b]); w.bounds = { x: b.x, y: b.y, width: b.width + offBy, height: b.height + offBy }; if (emit && w.onResize) w.onResize(); },
    setMinimumSize: (a, b) => log.push(['min', a, b]), setMaximumSize: (a, b) => log.push(['max', a, b]),
    setResizable: (v) => log.push(['resizable', v]),
    setIgnoreMouseEvents: (a, b) => log.push(['ignoreMouse', a, b]),
    webContents: { send: (t, d) => log.push(['send', t, d]) },
  };
  const nearest = (p) => { let best = displays[0], bd = Infinity; for (const d of displays) { const dx = Math.max(d.x - p.x, 0, p.x - (d.x + d.width)), dy = Math.max(d.y - p.y, 0, p.y - (d.y + d.height)); if (dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; best = d; } } return best; };
  const screen = {
    getCursorScreenPoint: () => ({ ...w.cursor }),
    getDisplayNearestPoint: (p) => ({ workArea: nearest(p) }),
    getDisplayMatching: (b) => { const d = nearest({ x: b.x + b.width / 2, y: b.y + b.height / 2 }); return { workAreaSize: { width: d.width, height: d.height } }; },
  };
  const timers = {
    setInterval: (fn, ms) => { const id = ++w.nid; w.intervals.push({ id, fn, ms }); log.push(['setInterval', ms]); return id; },
    clearInterval: (id) => { w.intervals = w.intervals.filter((t) => t.id !== id); log.push(['clearInterval']); },
  };
  const o = createOverlay({
    win: () => win, settings: () => w.settings, saveSettings: () => log.push(['save', JSON.parse(JSON.stringify(w.settings))]), screen, defaultBounds: { width: 480, height: 760 },
    refreshTray: () => log.push(['refreshTray']), buildTray: () => log.push(['buildTray']),
    ...(noTimers ? {} : { timers, now: () => w.now }),
  });
  w.onResize = () => o.resized();
  return {
    o, w, log, win,
    tick: (n = 1) => { for (let i = 0; i < n; i++) for (const t of [...w.intervals]) t.fn(); },
    clear: () => { log.length = 0; },
    calls: (name) => log.filter((l) => l[0] === name),
    sent: (type) => log.filter((l) => l[0] === 'send' && l[1] === type).map((l) => l[2]),
    last: (name) => log.filter((l) => l[0] === name).at(-1),
  };
}
const FULL = { x: 100, y: 100, width: 480, height: 760 };

test('collapse: the window becomes a 68 x 68 icon at its top-left corner, and the full size is remembered', () => {
  const t = world({ settings: {} });
  t.o.setCollapsed(true);
  assert.deepEqual(t.w.bounds, { x: 100, y: 100, width: 68, height: 68 });
  assert.deepEqual(t.w.settings.bounds, FULL);
  assert.equal(t.w.settings.collapsed, true);
  assert.equal(t.w.settings.collapseKind, 'orb');
  assert.deepEqual(t.calls('resizable'), [['resizable', false]]);
  assert.deepEqual([t.last('min'), t.last('max')], [['min', 68, 68], ['max', 68, 68]]); // it can never grow
  assert.deepEqual(t.sent('collapsed'), [{ on: true, kind: 'orb', compact: false }]);
  assert.deepEqual(t.sent('orb-pinned'), [false]);
  assert.equal(t.calls('save').length, 1);
  assert.equal(t.calls('refreshTray').length, 1);
  assert.deepEqual(t.o.state(), { on: true, kind: 'orb', compact: false });
  assert.equal(t.o.collapsed(), true);
});

test('collapse: the small timer is 318 x 76; a kind it does not know is the icon; collapsing again changes nothing', () => {
  assert.deepEqual(MINI, { orb: { w: 68, h: 68 }, timer: { w: 318, h: 76 } });
  const a = world({ settings: {} });
  a.o.setCollapsed(true, 'timer');
  assert.deepEqual(a.w.bounds, { x: 100, y: 100, width: 318, height: 76 });
  assert.equal(a.w.settings.collapseKind, 'timer');
  assert.deepEqual(a.o.state(), { on: true, kind: 'timer', compact: false });
  const b = world({ settings: {} });
  b.o.setCollapsed(true, 'bogus');
  assert.equal(b.o.state().kind, 'orb');
  assert.deepEqual(b.w.bounds, { x: 100, y: 100, width: 68, height: 68 });
  b.clear(); b.o.setCollapsed(true, 'timer');
  assert.deepEqual(b.log, []); // already collapsed
  assert.equal(b.o.state().kind, 'orb');
});

test('collapse: a pinned icon goes to its pin; otherwise to the window corner; either way kept on a screen', () => {
  const pinned = world({ settings: { orbPin: { x: 5000, y: 5000 } } });
  pinned.o.setCollapsed(true);
  assert.deepEqual(pinned.w.bounds, { x: 1920 - 68, y: 1040 - 68, width: 68, height: 68 });
  const off = world({ settings: {}, start: { x: -50, y: -30, width: 480, height: 760 } });
  off.o.setCollapsed(true);
  assert.deepEqual(off.w.bounds, { x: 0, y: 0, width: 68, height: 68 });
  const second = world({ settings: {}, displays: [DISPLAY, { x: 1920, y: 0, width: 1280, height: 984 }], start: { x: 3000, y: 900, width: 480, height: 760 } });
  second.o.setCollapsed(true);
  assert.deepEqual(second.w.bounds, { x: 3000, y: 900, width: 68, height: 68 }); // on the second screen it stays there
  const low = world({ settings: {}, displays: [DISPLAY, { x: 1920, y: 0, width: 1280, height: 984 }], start: { x: 3000, y: 1000, width: 480, height: 760 } });
  low.o.setCollapsed(true);
  assert.deepEqual(low.w.bounds, { x: 3000, y: 984 - 68, width: 68, height: 68 });
});

test('expand: back to the saved size, its top-left corner where the icon is, kept on the screen', () => {
  const t = world({ settings: {} });
  t.o.setCollapsed(true);
  t.w.bounds = { x: 1800, y: 900, width: 68, height: 68 }; // the icon was moved
  t.clear();
  t.o.setCollapsed(false);
  assert.deepEqual(t.w.bounds, { x: 1920 - 480, y: 1040 - 760, width: 480, height: 760 });
  assert.deepEqual(t.calls('resizable'), [['resizable', true]]);
  assert.deepEqual(t.log.filter((l) => l[0] === 'min' || l[0] === 'max'), [['min', 100, 50], ['max', 10000, 10000], ['min', 320, 220]]);
  assert.equal(t.w.settings.collapsed, false);
  assert.deepEqual(t.sent('collapsed'), [{ on: false, kind: 'orb', compact: false }]);
  assert.equal(t.calls('save').length, 1);
  assert.equal(t.calls('refreshTray').length, 1);
  t.clear(); t.o.setCollapsed(false);
  assert.deepEqual(t.log, []); // already expanded
});

test('expand: with no saved size it opens at the default size', () => {
  const t = world({ settings: {} });
  t.o.setCollapsed(true);
  delete t.w.settings.bounds;
  t.o.setCollapsed(false);
  assert.deepEqual([t.w.bounds.width, t.w.bounds.height], [480, 760]);
});

test('compact: on saves the full size, opens 360 wide and 180 high, and limits the height to its content', () => {
  const t = world({ settings: {} });
  t.o.setCompact(true);
  assert.deepEqual(t.w.settings.bounds, FULL);
  assert.deepEqual(t.w.bounds, { x: 100, y: 100, width: 360, height: 180 });
  assert.deepEqual(t.log.filter((l) => l[0] === 'min' || l[0] === 'max'), [['min', 100, 50], ['max', 10000, 10000], ['min', 280, 180], ['max', 10000, 180]]);
  assert.equal(t.w.settings.compact, true);
  assert.deepEqual(t.sent('collapsed'), [{ on: false, kind: 'orb', compact: true }]);
  assert.equal(t.calls('save').length, 1);
  assert.equal(t.calls('refreshTray').length, 1);
  assert.equal(t.o.compact(), true);
});

test('compact: it uses its own place and width when it has them, and the full size comes back when it is switched off', () => {
  const t = world({ settings: { compactBounds: { x: 500, y: 400, width: 420, height: 200 } } });
  t.o.setCompact(true);
  assert.deepEqual(t.w.bounds, { x: 500, y: 400, width: 420, height: 180 });
  t.w.bounds = { x: 520, y: 410, width: 430, height: 180 }; // moved
  t.o.setCompact(false);
  assert.deepEqual(t.w.settings.compactBounds, { x: 520, y: 410, width: 430, height: 180 });
  assert.deepEqual(t.w.bounds, FULL);
  assert.equal(t.w.settings.compact, false);
  assert.deepEqual(t.log.filter((l) => l[0] === 'min').at(-1), ['min', 320, 220]);
  assert.deepEqual(t.sent('collapsed').at(-1), { on: false, kind: 'orb', compact: false });
});

test('compact: a compact place that is off the screen is pulled back; no saved width means 360', () => {
  const t = world({ settings: { compactBounds: { x: 5000, y: 5000 } } });
  t.o.setCompact(true);
  assert.deepEqual(t.w.bounds, { x: 1920 - 360, y: 1040 - 180, width: 360, height: 180 });
});

test('compact: switching to the form it is already in does nothing; a destroyed window is left alone', () => {
  const t = world({ settings: {} });
  t.o.setCompact(false);
  assert.deepEqual(t.log, []);
  t.o.setCompact(true); t.clear(); t.o.setCompact(true);
  assert.deepEqual(t.log, []);
  const gone = world({ settings: {} });
  gone.w.destroyed = true;
  gone.o.setCompact(true); gone.o.setCollapsed(true); gone.o.fitCompact(300); gone.o.sendState();
  assert.deepEqual(gone.log, []);
});

test('compact: asked while collapsed, the overlay opens first and then goes compact', () => {
  const t = world({ settings: {} });
  t.o.setCollapsed(true);
  t.clear();
  t.o.setCompact(true);
  assert.equal(t.o.collapsed(), false);
  assert.equal(t.o.compact(), true);
  assert.deepEqual(t.w.bounds, { x: 100, y: 100, width: 360, height: 180 });
});

test('collapse and expand from compact use the compact size and place, not the full one', () => {
  const t = world({ settings: {} });
  t.o.setCompact(true);
  t.w.bounds = { x: 300, y: 200, width: 360, height: 180 };
  t.o.setCollapsed(true);
  assert.deepEqual(t.w.settings.compactBounds, { x: 300, y: 200, width: 360, height: 180 });
  assert.deepEqual(t.w.settings.bounds, FULL); // untouched
  t.o.setCollapsed(false);
  assert.deepEqual(t.w.bounds, { x: 300, y: 200, width: 360, height: 180 });
});

test('fit: the height follows the content (50 to 900, and no taller than the screen), the width stays', () => {
  const t = world({ settings: {} });
  t.o.setCompact(true);
  t.clear(); t.o.fitCompact(300);
  assert.deepEqual(t.w.bounds, { x: 100, y: 100, width: 360, height: 300 });
  assert.deepEqual(t.log.filter((l) => l[0] === 'min' || l[0] === 'max').slice(-2), [['min', 280, 300], ['max', 10000, 300]]);
  t.o.fitCompact(10);
  assert.equal(t.w.bounds.height, 50);
  t.o.fitCompact(1200);
  assert.equal(t.w.bounds.height, 900);
  t.o.fitCompact(77.6);
  assert.equal(t.w.bounds.height, 78); // whole pixels
  t.o.fitCompact(0);
  assert.equal(t.w.bounds.height, 50);
  const small = world({ settings: {}, displays: [{ x: 0, y: 0, width: 1280, height: 600 }] });
  small.o.setCompact(true); small.o.fitCompact(900);
  assert.equal(small.w.bounds.height, 600);
});

test('fit: a difference of one pixel is not worth a resize; two are', () => {
  const t = world({ settings: {} });
  t.o.setCompact(true); t.o.fitCompact(300);
  t.clear(); t.o.fitCompact(301); t.o.fitCompact(299);
  assert.deepEqual(t.calls('setBounds'), []);
  t.o.fitCompact(302);
  assert.equal(t.calls('setBounds').length, 1);
  t.clear(); t.o.fitCompact(300);
  assert.equal(t.calls('setBounds').length, 1);
});

test('fit: only while compact, not collapsed, not minimised', () => {
  const full = world({ settings: {} });
  full.o.fitCompact(300);
  assert.deepEqual(full.log, []);
  const c = world({ settings: {} });
  c.o.setCompact(true); c.o.setCollapsed(true); c.clear(); c.o.fitCompact(300);
  assert.deepEqual(c.log, []);
  const m = world({ settings: {} });
  m.o.setCompact(true); m.w.minimized = true; m.clear(); m.o.fitCompact(300);
  assert.deepEqual(m.log, []);
});

test('fit: the width is the one you chose, never read back from a window that came back a pixel off', () => {
  const t = world({ settings: {}, offBy: 1, emit: true });
  t.o.setCompact(true);
  assert.equal(t.w.bounds.width, 361); // the window reports a pixel more
  t.clear(); t.o.fitCompact(300); t.o.fitCompact(310); t.o.fitCompact(320);
  assert.deepEqual(t.calls('setBounds').map((l) => l[1].width), [360, 360, 360]); // so it does not grow with every fit
});

test('resized: an edge dragged in compact mode sets the width used from then on; the window\'s own resizes do not', () => {
  const t = world({ settings: {} });
  t.o.setCompact(true);
  t.w.bounds = { ...t.w.bounds, width: 500 };
  t.o.resized();
  t.clear(); t.o.fitCompact(300);
  assert.equal(t.last('setBounds')[1].width, 500);
  const full = world({ settings: {} }); // in the full form its width is not the compact width
  full.w.bounds = { ...full.w.bounds, width: 777 }; full.o.resized();
  full.o.setCompact(true);
  assert.equal(full.w.bounds.width, 360);
});

test('resized: a collapsed icon that was made another size goes back to its own size; minimised, nothing', () => {
  const t = world({ settings: {} });
  t.o.setCollapsed(true);
  t.w.bounds = { x: 120, y: 130, width: 70, height: 69 };
  t.clear(); t.o.resized();
  assert.deepEqual(t.calls('setBounds'), [['setBounds', { x: 120, y: 130, width: 68, height: 68 }]]);
  t.clear(); t.o.resized(); // right size now
  assert.deepEqual(t.log, []);
  t.w.bounds = { x: 120, y: 130, width: 70, height: 70 }; t.w.minimized = true; t.o.resized();
  assert.deepEqual(t.log, []);
  const timer = world({ settings: {} });
  timer.o.setCollapsed(true, 'timer');
  timer.w.bounds = { x: 0, y: 0, width: 68, height: 68 };
  timer.o.resized();
  assert.deepEqual(timer.w.bounds, { x: 0, y: 0, width: 318, height: 76 });
});

test('rememberBounds: where the window is goes into the form it is in: full, compact or the icon', () => {
  const t = world({ settings: {} });
  t.w.bounds = { x: 10, y: 20, width: 500, height: 600 };
  t.o.rememberBounds();
  assert.deepEqual(t.w.settings.bounds, { x: 10, y: 20, width: 500, height: 600 });
  assert.equal(t.calls('save').length, 1);
  t.o.setCompact(true); t.w.bounds = { x: 30, y: 40, width: 360, height: 180 }; t.clear();
  t.o.rememberBounds();
  assert.deepEqual(t.w.settings.compactBounds, { x: 30, y: 40, width: 360, height: 180 });
  t.o.setCollapsed(true); t.w.bounds = { x: 55, y: 66, width: 68, height: 68 };
  t.o.rememberBounds();
  assert.deepEqual(t.w.settings.bubble, { x: 55, y: 66 });
  assert.deepEqual(t.w.settings.compactBounds, { x: 30, y: 40, width: 360, height: 180 }); // untouched
});

test('rememberBounds: a minimised or destroyed window is not remembered (it reports a place off screen)', () => {
  const t = world({ settings: { bounds: FULL } });
  t.w.minimized = true; t.w.bounds = { x: -32000, y: -32000, width: 160, height: 28 };
  t.o.rememberBounds();
  t.w.minimized = false; t.w.destroyed = true;
  t.o.rememberBounds();
  assert.deepEqual(t.log, []);
  assert.deepEqual(t.w.settings.bounds, FULL);
});

test('restore: after the page loads, the form it was left in comes back, and the page is told', () => {
  const t = world({ settings: { compact: true } });
  t.o.restore();
  assert.equal(t.o.compact(), true);
  assert.deepEqual(t.w.bounds, { x: 100, y: 100, width: 360, height: 180 });
  assert.deepEqual(t.sent('collapsed').at(-1), { on: false, kind: 'orb', compact: true });
  const c = world({ settings: { collapsed: true, collapseKind: 'timer' } });
  c.o.restore();
  assert.deepEqual(c.o.state(), { on: true, kind: 'timer', compact: false });
  assert.deepEqual(c.w.bounds, { x: 100, y: 100, width: 318, height: 76 });
  const both = world({ settings: { compact: true, collapsed: true } });
  both.o.restore();
  assert.deepEqual(both.o.state(), { on: true, kind: 'orb', compact: true });
  const plain = world({ settings: {} });
  plain.o.restore();
  assert.deepEqual(plain.calls('setBounds'), []);
  assert.deepEqual(plain.sent('collapsed'), [{ on: false, kind: 'orb', compact: false }]);
});

test('pin: the icon\'s place is saved and the page told; unpinning forgets it', () => {
  const t = world({ settings: {} });
  t.o.setOrbPinned(true);
  assert.deepEqual(t.w.settings.orbPin, { x: 100, y: 100 });
  assert.deepEqual(t.sent('orb-pinned'), [true]);
  assert.equal(t.calls('save').length, 1);
  assert.equal(t.calls('refreshTray').length, 1);
  t.o.setOrbPinned(false);
  assert.equal('orbPin' in t.w.settings, false);
  assert.deepEqual(t.sent('orb-pinned'), [true, false]);
});

test('drag: only a collapsed icon that is not pinned can be dragged', () => {
  const full = world({ settings: {} });
  full.o.dragStart();
  assert.deepEqual(full.calls('setInterval'), []);
  const pinned = world({ settings: { orbPin: { x: 10, y: 10 } } });
  pinned.o.setCollapsed(true); pinned.clear(); pinned.o.dragStart();
  assert.deepEqual(pinned.calls('setInterval'), []);
  const t = world({ settings: {} });
  t.o.setCollapsed(true); t.clear(); t.o.dragStart();
  assert.deepEqual(t.calls('setInterval'), [['setInterval', 16]]);
});

test('drag: the icon follows the cursor by the same distance, in whole pixels, and only when the cursor has moved', () => {
  const t = world({ settings: {} });
  t.o.setCollapsed(true); t.o.dragStart(); t.clear();
  t.tick(); // the first step sets the icon's own place once
  assert.deepEqual(t.calls('setBounds'), [['setBounds', { x: 100, y: 100, width: 68, height: 68 }]]);
  t.tick(); t.tick(); // the cursor has not moved: nothing
  assert.equal(t.calls('setBounds').length, 1);
  t.clear();
  t.w.cursor = { x: 520, y: 540 };
  t.tick();
  assert.deepEqual(t.calls('setBounds'), [['setBounds', { x: 120, y: 140, width: 68, height: 68 }]]);
  t.tick(); t.tick();
  assert.equal(t.calls('setBounds').length, 1);
  t.w.cursor = { x: 519.6, y: 540 };
  t.tick();
  assert.deepEqual(t.last('setBounds')[1], { x: 120, y: 140, width: 68, height: 68 }); // 119.6 rounds to 120
  t.w.cursor = { x: 5000, y: 5000 };
  t.tick();
  assert.deepEqual(t.last('setBounds')[1], { x: 100 + 4500, y: 100 + 4500, width: 68, height: 68 }); // not clamped while moving
});

test('drag: a timer-sized icon is dragged at its own size', () => {
  const t = world({ settings: {} });
  t.o.setCollapsed(true, 'timer'); t.o.dragStart(); t.clear();
  t.w.cursor = { x: 510, y: 505 }; t.tick();
  assert.deepEqual(t.last('setBounds')[1], { x: 110, y: 105, width: 318, height: 76 });
});

test('drag end: the icon is put back on a screen, and the timer stops; ending when nothing is dragged does nothing', () => {
  const t = world({ settings: {} });
  t.o.dragEnd();
  assert.deepEqual(t.log, []);
  t.o.setCollapsed(true); t.o.dragStart();
  t.w.cursor = { x: 5000, y: 5000 }; t.tick();
  t.clear(); t.o.dragEnd();
  assert.deepEqual(t.log, [['clearInterval'], ['setBounds', { x: 1920 - 68, y: 1040 - 68, width: 68, height: 68 }]]);
  t.clear(); t.tick(); t.o.dragEnd();
  assert.deepEqual(t.log, []);
});

test('drag: stops by itself after 20 seconds, but not before', () => {
  const t = world({ settings: {} });
  t.o.setCollapsed(true); t.o.dragStart();
  t.w.now += 20000; t.clear();
  t.w.cursor = { x: 600, y: 600 }; t.tick();
  assert.equal(t.calls('setBounds').length, 1); // exactly 20 s: still going
  assert.equal(t.calls('clearInterval').length, 0);
  t.w.now += 1; t.w.cursor = { x: 700, y: 700 }; t.clear(); t.tick();
  assert.equal(t.calls('clearInterval').length, 1);
  assert.equal(t.w.intervals.length, 0);
});

test('drag: a second start replaces the first; expanding or a destroyed window ends it', () => {
  const t = world({ settings: {} });
  t.o.setCollapsed(true); t.o.dragStart(); t.o.dragStart();
  assert.equal(t.w.intervals.length, 1);
  t.o.setCollapsed(false);
  assert.equal(t.w.intervals.length, 0);
  const gone = world({ settings: {} });
  gone.o.setCollapsed(true); gone.o.dragStart();
  gone.w.destroyed = true; gone.clear(); gone.tick();
  assert.deepEqual(gone.log, [['clearInterval']]); // no moving a destroyed window
  const left = world({ settings: {} });
  left.o.setCollapsed(true); left.o.dragStart();
  left.w.cursor = { x: 700, y: 700 };
  left.o.setCollapsed(false); // the interval is gone before it can move anything
  left.clear(); left.tick();
  assert.deepEqual(left.log, []);
});

test('click-through: on ignores the mouse (but forwards it), watches the cursor, tells the page and the tray', () => {
  const t = world({ settings: {} });
  t.o.setClickThrough(true);
  assert.deepEqual(t.log, [['ignoreMouse', true, { forward: true }], ['setInterval', 120], ['send', 'clickthrough', true], ['buildTray']]);
  assert.equal(t.o.clickThrough(), true);
  t.clear(); t.o.setClickThrough(false);
  assert.deepEqual(t.log, [['ignoreMouse', false, { forward: true }], ['clearInterval'], ['send', 'clickthrough', false], ['buildTray']]);
  assert.equal(t.o.clickThrough(), false);
});

test('click-through: the header area stays clickable: the mouse comes back while the cursor is over it and goes away when it leaves', () => {
  const t = world({ settings: {} });
  t.o.setHotRect({ x: 10, y: 10, w: 100, h: 30 }); // relative to the window's content (which starts at 101, 131)
  t.o.setClickThrough(true); t.clear();
  t.w.cursor = { x: 101 + 10, y: 131 + 10 }; t.tick(); // the corner counts as over
  assert.deepEqual(t.calls('ignoreMouse'), [['ignoreMouse', false, { forward: true }]]);
  t.tick(); t.tick();
  assert.equal(t.calls('ignoreMouse').length, 1); // no repeats
  t.w.cursor = { x: 101 + 110, y: 131 + 40 }; t.tick(); // the opposite corner counts as over too
  assert.equal(t.calls('ignoreMouse').length, 1);
  t.w.cursor = { x: 101 + 111, y: 131 + 40 }; t.tick();
  assert.deepEqual(t.last('ignoreMouse'), ['ignoreMouse', true, { forward: true }]);
  t.clear(); t.w.cursor = { x: 101 + 110, y: 131 + 41 }; t.tick();
  assert.equal(t.calls('ignoreMouse').length, 0);
  t.w.cursor = { x: 101 + 9, y: 131 + 20 }; t.tick();
  assert.equal(t.calls('ignoreMouse').length, 0);
  t.w.cursor = { x: 101 + 50, y: 131 + 9 }; t.tick();
  assert.equal(t.calls('ignoreMouse').length, 0);
});

test('click-through: nothing is watched without an area, with a hidden window, or once it is off; a new area is used at once', () => {
  const t = world({ settings: {} });
  t.o.setClickThrough(true); t.w.cursor = { x: 105, y: 135 }; t.clear();
  t.tick();
  assert.deepEqual(t.log, []); // no area yet
  t.o.setHotRect({ x: 0, y: 0, w: 200, h: 50 });
  t.w.visible = false; t.tick();
  assert.deepEqual(t.log, []);
  t.w.visible = true; t.tick();
  assert.equal(t.calls('ignoreMouse').length, 1);
  t.o.setHotRect(null); t.w.cursor = { x: 900, y: 900 }; t.clear(); t.tick();
  assert.deepEqual(t.log, []);
  const gone = world({ settings: {} });
  gone.o.setHotRect({ x: 0, y: 0, w: 200, h: 50 }); gone.o.setClickThrough(true);
  gone.w.destroyed = true; gone.w.cursor = { x: 105, y: 135 }; gone.clear(); gone.tick();
  assert.deepEqual(gone.log, []);
});

test('click-through: switching it off and on again starts from "mouse ignored"; stopping the watch leaves the mouse as it is', () => {
  const t = world({ settings: {} });
  t.o.setHotRect({ x: 0, y: 0, w: 200, h: 50 });
  t.o.setClickThrough(true); t.w.cursor = { x: 105, y: 135 }; t.tick();
  t.o.setClickThrough(false); t.o.setClickThrough(true); t.clear();
  t.tick(); // over the area again: the mouse is let in once more
  assert.deepEqual(t.calls('ignoreMouse'), [['ignoreMouse', false, { forward: true }]]);
  t.clear(); t.o.stopHotZone();
  assert.deepEqual(t.log, [['clearInterval']]);
  t.o.stopHotZone();
  assert.deepEqual(t.calls('clearInterval').length, 1); // nothing left to stop
});

test('click-through: the icon must stay grabbable: it cannot be switched on while collapsed, and collapsing switches it off first', () => {
  const t = world({ settings: {} });
  t.o.setCollapsed(true); t.clear();
  t.o.setClickThrough(true);
  assert.deepEqual(t.log, []);
  assert.equal(t.o.clickThrough(), false);
  const u = world({ settings: {} });
  u.o.setClickThrough(true); u.clear();
  u.o.setCollapsed(true);
  assert.equal(u.o.clickThrough(), false);
  assert.deepEqual(u.log.slice(0, 4).map((l) => l[0]), ['ignoreMouse', 'clearInterval', 'send', 'buildTray']);
  assert.deepEqual(u.log[0], ['ignoreMouse', false, { forward: true }]);
  assert.deepEqual(u.sent('clickthrough'), [false]);
});

test('without timers or a clock handed in it uses the real ones', async () => {
  const t = world({ settings: {}, noTimers: true });
  t.o.setCollapsed(true); t.o.dragStart();
  t.w.cursor = { x: 560, y: 560 };
  await new Promise((r) => setTimeout(r, 80));
  assert.ok(t.calls('setBounds').some((l) => l[1].x === 160 && l[1].y === 160)); // the real timer ran, and the 20 second limit did not stop it
  t.o.dragEnd(); t.clear();
  t.w.cursor = { x: 900, y: 900 };
  await new Promise((r) => setTimeout(r, 60));
  assert.deepEqual(t.calls('setBounds'), []); // and ending it cleared the real timer
});

// ── the edges the first tests did not reach ──────────────────────────────────────────────────────────────────────────────────
test('compact: the width it was given stays for the next fits, its height is the last one fitted, and it is kept on the screen at its own width', () => {
  const t = world({ settings: { compactBounds: { x: 1800, y: 300, width: 420 } } });
  t.o.setCompact(true);
  assert.deepEqual(t.w.bounds, { x: 1920 - 420, y: 300, width: 420, height: 180 });
  t.clear(); t.o.fitCompact(300);
  assert.equal(t.last('setBounds')[1].width, 420);
  t.o.setCompact(false); t.clear(); t.o.setCompact(true);
  assert.deepEqual(t.w.bounds, { x: 1920 - 420, y: 300, width: 420, height: 300 }); // it remembers how tall it was
});

test('compact: switching it off puts the full window back on a screen even if it was saved off one', () => {
  const t = world({ settings: {}, start: { x: 1800, y: 900, width: 480, height: 760 } });
  t.o.setCompact(true);
  t.o.setCompact(false);
  assert.deepEqual(t.w.bounds, { x: 1920 - 480, y: 1040 - 760, width: 480, height: 760 });
});

test('fit: a minimised or destroyed window does not set the width or the height', () => {
  const gone = world({ settings: {} });
  gone.o.setCompact(true); gone.w.destroyed = true; gone.clear(); gone.o.fitCompact(300);
  assert.deepEqual(gone.log, []);
  const t = world({ settings: {} });
  t.o.setCompact(true);
  t.w.minimized = true; t.w.bounds = { x: -32000, y: -32000, width: 160, height: 28 }; t.o.resized(); // a minimised window reports a small size off screen
  t.w.minimized = false; t.w.bounds = { x: 100, y: 100, width: 360, height: 180 }; t.clear();
  t.o.fitCompact(300);
  assert.equal(t.last('setBounds')[1].width, 360);
});

test('the icon: a timer keeps its kind when it is expanded, and its minimum size is its own', () => {
  const t = world({ settings: {} });
  t.o.setCollapsed(true, 'timer');
  assert.deepEqual([t.last('min'), t.last('max')], [['min', 318, 76], ['max', 318, 76]]);
  t.o.setCollapsed(false);
  assert.deepEqual(t.o.state(), { on: false, kind: 'timer', compact: false });
  assert.equal(t.w.settings.collapseKind, 'timer');
  assert.deepEqual(t.sent('collapsed').at(-1), { on: false, kind: 'timer', compact: false });
});

test('the icon: its place is whole pixels in both directions, and a size that is wrong in only one direction is put right', () => {
  const t = world({ settings: {} });
  t.o.setCollapsed(true); t.o.dragStart(); t.clear();
  t.w.cursor = { x: 520, y: 519.6 }; t.tick();
  assert.deepEqual(t.last('setBounds')[1], { x: 120, y: 120, width: 68, height: 68 });
  for (const wrong of [{ width: 70, height: 68 }, { width: 68, height: 70 }]) {
    t.w.bounds = { x: 120, y: 120, ...wrong }; t.clear(); t.o.resized();
    assert.deepEqual(t.calls('setBounds'), [['setBounds', { x: 120, y: 120, width: 68, height: 68 }]]);
  }
});

test('pin: it is the window own x and y, not swapped', () => {
  const t = world({ settings: {}, start: { x: 150, y: 80, width: 480, height: 760 } });
  t.o.setOrbPinned(true);
  assert.deepEqual(t.w.settings.orbPin, { x: 150, y: 80 });
  t.o.setCollapsed(true);
  assert.deepEqual(t.w.bounds, { x: 150, y: 80, width: 68, height: 68 });
  t.o.rememberBounds();
  assert.deepEqual(t.w.settings.bubble, { x: 150, y: 80 });
});

test('click-through: turning it off while collapsed still tells the window, the page and the tray', () => {
  const t = world({ settings: {} });
  t.o.setCollapsed(true); t.clear();
  t.o.setClickThrough(false);
  assert.deepEqual(t.log, [['ignoreMouse', false, { forward: true }], ['send', 'clickthrough', false], ['buildTray']]);
});

test('click-through: switching it on twice does not leave a second timer running', () => {
  const t = world({ settings: {} });
  t.o.setClickThrough(true); t.o.setClickThrough(true);
  assert.equal(t.w.intervals.length, 1);
  t.o.setClickThrough(false);
  assert.equal(t.w.intervals.length, 0);
});

test('before there is a window nothing happens, and nothing is thrown', () => {
  const o = createOverlay({ win: () => null, settings: () => ({}), saveSettings() {}, screen: {}, defaultBounds: { width: 1, height: 1 }, timers: { setInterval() {}, clearInterval() {} } });
  o.setCompact(true); o.setCollapsed(true); o.fitCompact(300); o.sendState(); o.dragEnd(); o.stopHotZone();
  assert.equal(o.compact(), false);
  assert.equal(o.collapsed(), false);
});

test('the tray hooks are optional', () => {
  const t = world({ settings: {} });
  const o = createOverlay({ win: () => t.win, settings: () => t.w.settings, saveSettings() {}, screen: { getDisplayNearestPoint: () => ({ workArea: DISPLAY }), getCursorScreenPoint: () => ({ x: 0, y: 0 }) }, defaultBounds: { width: 480, height: 760 }, timers: { setInterval() { return 1; }, clearInterval() {} } });
  assert.doesNotThrow(() => { o.setCollapsed(true); o.setCollapsed(false); o.setOrbPinned(true); o.setClickThrough(true); o.setClickThrough(false); });
});

test('with the real timers and clock: the drag limit counts real time', (ctx) => {
  ctx.mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1e9 });
  const t = world({ settings: {}, noTimers: true });
  t.o.setCollapsed(true); t.o.dragStart();
  t.w.cursor = { x: 600, y: 600 };
  ctx.mock.timers.tick(20000);
  assert.ok(t.calls('setBounds').some((l) => l[1].x === 200)); // still following at 20 s
  const before = t.calls('setBounds').length;
  ctx.mock.timers.tick(100);
  t.w.cursor = { x: 700, y: 700 };
  ctx.mock.timers.tick(100);
  assert.equal(t.calls('setBounds').length, before + 1); // the end puts the icon back on the screen (once) and the drag has stopped
  assert.deepEqual(t.last('setBounds')[1], { x: 200, y: 200, width: 68, height: 68 }); // where it was, not at the newer cursor
});

test('collapse to the corner: the icon goes to the top-left of the screen it was on, unless it is pinned; an icon already collapsed is only moved', () => {
  const a = world({ settings: {}, displays: [DISPLAY, { x: 1920, y: 0, width: 1920, height: 1040 }], start: { x: 2200, y: 300, width: 480, height: 760 } });
  a.o.setCollapsed(true, 'orb', true);
  assert.deepEqual(a.w.bounds, { x: 1928, y: 8, width: 68, height: 68 }, 'the corner of the second screen, where the window was');
  assert.deepEqual(a.w.settings.bounds, { x: 2200, y: 300, width: 480, height: 760 }, 'the full size is still remembered where it was');
  const b = world({ settings: { orbPin: { x: 400, y: 500 } } });
  b.o.setCollapsed(true, 'orb', true);
  assert.deepEqual(b.w.bounds, { x: 400, y: 500, width: 68, height: 68 }, 'a pinned icon stays where it is pinned');
  const c = world({ settings: {} });
  c.o.setCollapsed(true);
  assert.deepEqual(c.w.bounds, { x: 100, y: 100, width: 68, height: 68 });
  c.clear(); c.o.setCollapsed(true, 'orb', true);
  assert.deepEqual(c.w.bounds, { x: 8, y: 8, width: 68, height: 68 }, 'already the icon: it moves to the corner');
  assert.equal(c.calls('save').length, 0);
});
