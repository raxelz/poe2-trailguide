// main/waycheck.js with a fake BrowserWindow, screen and timers: the card of the waystone check, by the mouse.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createWaycheck, cardBounds, WIDTH, SHOWN_MS } = require('../../main/waycheck.js');

const WA = { x: 0, y: 0, width: 1920, height: 1040 };

function world() {
  const log = [], timers = [], windows = [];
  let cursor = { x: 500, y: 300 };
  class BrowserWindow {
    constructor(options) {
      this.options = options; this.dead = false; this.handlers = {};
      this.webContents = { once: (e, fn) => { this.handlers[e] = fn; }, send: (ch, d) => log.push(['send', ch, d]) };
      windows.push(this);
    }
    isDestroyed() { return this.dead; }
    on(e, fn) { this.handlers[e] = fn; }
    loadFile(f) { log.push(['load', f]); }
    setAlwaysOnTop() {} setVisibleOnAllWorkspaces() {}
    setIgnoreMouseEvents(v) { log.push(['clickThrough', v]); }
    setBounds(b) { log.push(['bounds', b]); }
    showInactive() { log.push(['show']); }
    hide() { log.push(['hide']); }
    close() { this.dead = true; log.push(['close']); }
  }
  const card = createWaycheck({
    BrowserWindow, screen: { getCursorScreenPoint: () => ({ ...cursor }), getDisplayNearestPoint: () => ({ workArea: WA }) },
    page: (n) => 'renderer/' + n, preload: 'preload.js', platform: 'win32',
    timers: { setTimeout: (fn, ms) => { timers.push({ fn, ms, off: false }); return timers.length; }, clearTimeout: (id) => { if (timers[id - 1]) timers[id - 1].off = true; } },
  });
  return { card, log, timers, windows, move: (p) => { cursor = p; }, of: (kind) => log.filter((l) => l[0] === kind) };
}

test('the card sits right of the mouse, left of it at the screen’s edge, and never off the screen', () => {
  assert.deepEqual(cardBounds({ x: 500, y: 300 }, WA, 200), { x: 524, y: 276, width: WIDTH, height: 200 });
  assert.equal(cardBounds({ x: 1900, y: 300 }, WA, 200).x, 1900 - 24 - WIDTH);
  assert.equal(cardBounds({ x: 500, y: 1030 }, WA, 200).y, 840);
  assert.equal(cardBounds({ x: 500, y: 5 }, WA, 200).y, 0);
  assert.equal(cardBounds({ x: 500, y: 300 }, WA, 5000).height, WA.height);
});

test('the result goes to the card once its page has loaded; it is shown when the page says how tall it is, and goes by itself', () => {
  const t = world();
  t.card.mark();
  t.move({ x: 900, y: 900 }); // the mouse moved on while the item was copied: the card is placed where the key was pressed
  t.card.show({ light: 'red' });
  assert.equal(t.windows.length, 1);
  assert.equal(t.windows[0].options.focusable, false);
  assert.deepEqual(t.of('clickThrough'), [['clickThrough', true]]);
  assert.deepEqual(t.of('send'), []);
  t.windows[0].handlers['did-finish-load']();
  assert.deepEqual(t.of('send'), [['send', 'waycheck:result', { light: 'red' }]]);
  assert.deepEqual(t.of('show'), []);
  t.card.size(180.4);
  assert.deepEqual(t.of('bounds'), [['bounds', { x: 524, y: 276, width: WIDTH, height: 181 }]]);
  assert.equal(t.of('show').length, 1);
  assert.equal(t.timers.at(-1).ms, SHOWN_MS);
  t.timers.at(-1).fn();
  assert.equal(t.of('hide').length, 1);
});

test('the next press takes the old card away, and the same window shows the next one', () => {
  const t = world();
  t.card.mark(); t.card.show({ light: 'red' }); t.windows[0].handlers['did-finish-load'](); t.card.size(100);
  t.card.mark();
  assert.equal(t.of('hide').length, 1);
  assert.equal(t.timers.at(-1).off, true);
  t.card.size(100); // a late word from the old card does not bring it back
  assert.equal(t.of('show').length, 1);
  t.card.show({ light: 'green' });
  assert.equal(t.windows.length, 1);
  assert.deepEqual(t.of('send').at(-1), ['send', 'waycheck:result', { light: 'green' }]);
  t.card.close();
  assert.equal(t.of('close').length, 1);
});
