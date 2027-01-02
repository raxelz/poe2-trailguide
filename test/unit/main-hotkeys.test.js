// main/hotkeys.js and main/tray.js with a fake globalShortcut, Tray and Menu: which key does what, which keys another program holds, and what the tray menu shows and does.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHotkeys } = require('../../main/hotkeys.js');
const { createTray } = require('../../main/tray.js');

const HOTKEYS = { priceCheck: 'Control+D', timerPause: 'Control+Shift+P', timerFinish: 'F1', timerSplit: 'F2', timerReset: 'F3', economy: 'Control+Shift+E', toggle: 'Control+Shift+Space', clickThrough: 'Control+Alt+C', compact: 'Control+Alt+M', next: 'Control+Alt+Right', prev: 'Control+Alt+Left' };

// a globalShortcut that remembers what was claimed, refuses a key that is already claimed (as the real one does), and refuses the keys in `taken` (false), or throws for the ones in `bad`
function hotkeyWorld({ hotkeys = HOTKEYS, taken = [], bad = [], held = {} } = {}) {
  const log = [], claimed = new Map();
  const globalShortcut = {
    unregisterAll: () => { claimed.clear(); log.push(['unregisterAll']); },
    register: (acc, fn) => { log.push(['register', acc]); if (bad.includes(acc)) throw new Error('bad accelerator'); if (taken.includes(acc) || claimed.has(acc)) return false; claimed.set(acc, fn); return true; },
    isRegistered: (acc) => { if (held[acc] === 'throw') throw new Error('x'); return acc in held ? held[acc] : claimed.has(acc); },
  };
  const settings = { hotkeys };
  const actions = {
    priceCheck: () => log.push(['priceCheck']), portfolio: () => log.push(['portfolio']), toggle: () => log.push(['toggle']), economy: () => log.push(['economy']),
    timer: (c) => log.push(['timer', c]), clickThrough: () => log.push(['clickThrough']), compact: () => log.push(['compact']), step: (n) => log.push(['step', n]),
  };
  const h = createHotkeys({ globalShortcut, settings: () => settings, actions });
  return { h, log, claimed, settings, press: (acc) => claimed.get(acc)() };
}

test('hotkeys: the portfolio key adds the item under the mouse (and is claimed right after the price check key)', () => {
  const t = hotkeyWorld({ hotkeys: { ...HOTKEYS, portfolio: 'Control+Shift+Z' } });
  assert.deepEqual(t.h.register(), []);
  assert.deepEqual(t.log.filter((l) => l[0] === 'register').map((l) => l[1]).slice(0, 3), ['Control+D', 'Control+Shift+Z', 'Control+Shift+Space']);
  t.press('Control+Shift+Z');
  assert.deepEqual(t.log.at(-1), ['portfolio']);
  assert.deepEqual(hotkeyWorld({ hotkeys: { ...HOTKEYS, portfolio: '' } }).h.register(), []); // switched off: nothing is claimed for it
  assert.deepEqual(hotkeyWorld({ hotkeys: { ...HOTKEYS, portfolio: 'Control+Shift+Z' }, taken: ['Control+Shift+Z'] }).h.register(), ['Control+Shift+Z']); // another program has it
});

test('hotkeys: the waystone check key is claimed last, so a key of your own with the same combination keeps it', () => {
  const t = hotkeyWorld({ hotkeys: { ...HOTKEYS, waystoneCheck: 'Control+Shift+W' } });
  t.h.register();
  assert.deepEqual(t.log.filter((l) => l[0] === 'register').at(-1), ['register', 'Control+Shift+W']);
  const clash = hotkeyWorld({ hotkeys: { ...HOTKEYS, timerSplit: 'Control+Shift+W', waystoneCheck: 'Control+Shift+W' } });
  assert.deepEqual(clash.h.register(), ['Control+Shift+W']);
  clash.log.length = 0; clash.press('Control+Shift+W');
  assert.deepEqual(clash.log, [['timer', 'split']]);
});

test('hotkeys: every key is claimed, in this order, after letting go of the old ones', () => {
  const t = hotkeyWorld();
  assert.deepEqual(t.h.register(), []);
  assert.deepEqual(t.log, [['unregisterAll'], ...['Control+D', 'Control+Shift+Space', 'Control+Shift+E', 'Control+Shift+P', 'F1', 'F2', 'F3', 'Control+Alt+C', 'Control+Alt+M', 'Control+Alt+Right', 'Control+Alt+Left'].map((k) => ['register', k])]);
});

test('hotkeys: each key does its own thing', () => {
  const t = hotkeyWorld();
  t.h.register(); t.log.length = 0;
  for (const k of ['Control+D', 'Control+Shift+Space', 'Control+Shift+E', 'Control+Shift+P', 'F1', 'F2', 'F3', 'Control+Alt+C', 'Control+Alt+M', 'Control+Alt+Right', 'Control+Alt+Left']) t.press(k);
  assert.deepEqual(t.log, [['priceCheck'], ['toggle'], ['economy'], ['timer', 'pause'], ['timer', 'finish'], ['timer', 'split'], ['timer', 'reset'], ['clickThrough'], ['compact'], ['step', 1], ['step', -1]]);
});

test('hotkeys: a key with nothing set is skipped', () => {
  const t = hotkeyWorld({ hotkeys: { ...HOTKEYS, timerFinish: '', timerSplit: undefined, timerReset: null, next: '' } });
  assert.deepEqual(t.h.register(), []);
  assert.deepEqual(t.log.filter((l) => l[0] === 'register').map((l) => l[1]), ['Control+D', 'Control+Shift+Space', 'Control+Shift+E', 'Control+Shift+P', 'Control+Alt+C', 'Control+Alt+M', 'Control+Alt+Left']);
  const none = hotkeyWorld({ hotkeys: {} });
  assert.deepEqual(none.h.register(), []);
  assert.deepEqual(none.log, [['unregisterAll']]);
});

test('hotkeys: the keys another program holds, or that cannot be used, are reported (in order) and the rest still work', () => {
  const t = hotkeyWorld({ taken: ['Control+Shift+Space', 'F2'], bad: ['Control+D'] });
  assert.deepEqual(t.h.register(), ['Control+D', 'Control+Shift+Space', 'F2']);
  t.log.length = 0; t.press('Control+Shift+E'); t.press('F3');
  assert.deepEqual(t.log, [['economy'], ['timer', 'reset']]);
  assert.equal(t.claimed.has('Control+Shift+Space'), false);
});

test('hotkeys: changed keys are read when registering again; the old ones are let go first', () => {
  const t = hotkeyWorld();
  t.h.register();
  t.settings.hotkeys = { ...HOTKEYS, toggle: 'F9' }; // the settings object is replaced
  t.h.register();
  assert.equal(t.claimed.has('F9'), true);
  assert.equal(t.claimed.has('Control+Shift+Space'), false);
  assert.equal(t.claimed.size, 11);
});

test('hotkeys: the same key set for two things is reported, and the first one keeps it', () => {
  const t = hotkeyWorld({ hotkeys: { ...HOTKEYS, toggle: 'F5', economy: 'F5' } });
  assert.deepEqual(t.h.register(), ['F5']);
  t.log.length = 0; t.press('F5');
  assert.deepEqual(t.log, [['toggle']]);
});

test('hotkeys status: which of the set keys are really held by this app', () => {
  const t = hotkeyWorld({ taken: ['F1'] });
  t.h.register();
  assert.deepEqual(t.h.status(), {
    priceCheck: true, timerPause: true, timerFinish: false, timerSplit: true, timerReset: true, economy: true, toggle: true, clickThrough: true, compact: true, next: true, prev: true,
  });
  assert.deepEqual(hotkeyWorld({ hotkeys: { toggle: 'F5', economy: '', priceCheck: undefined } }).h.status(), { toggle: false }); // keys with nothing set are not listed
  const odd = hotkeyWorld({ hotkeys: { toggle: 'F5', economy: 'F6' }, held: { F5: 'throw', F6: true } });
  assert.deepEqual(odd.h.status(), { toggle: false, economy: true }); // a key the system cannot check counts as not held
});

test('hotkeys release: lets go of every key', () => {
  const t = hotkeyWorld();
  t.h.register(); t.log.length = 0;
  t.h.release();
  assert.deepEqual(t.log, [['unregisterAll']]);
  assert.equal(t.claimed.size, 0);
});

// ── the tray ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────
function trayWorld({ settings = { hotkeys: { toggle: 'Control+Shift+Space', compact: 'Control+Alt+M', economy: 'Control+Shift+E' } }, state = {} } = {}) {
  const log = [], st = { collapsed: false, compact: false, clickThrough: false, ...state };
  const made = [];
  class Tray { constructor(icon) { log.push(['new Tray', icon]); this.handlers = {}; made.push(this); } setToolTip(t) { log.push(['tooltip', t]); } on(e, f) { this.handlers[e] = f; log.push(['on', e]); } setContextMenu(m) { this.menu = m; log.push(['menu']); } }
  const Menu = { buildFromTemplate: (t) => t };
  const overlay = {
    collapsed: () => st.collapsed, compact: () => st.compact, clickThrough: () => st.clickThrough,
    setCollapsed: (v) => log.push(['setCollapsed', v]), setCompact: (v) => log.push(['setCompact', v]), setOrbPinned: (v) => log.push(['setOrbPinned', v]), setClickThrough: (v) => log.push(['setClickThrough', v]),
  };
  const actions = { toggle: () => log.push(['toggle']), economy: () => log.push(['economy']), quit: () => log.push(['quit']) };
  const w = { settings };
  const tray = createTray({ Tray, Menu, icon: 'icon.ico', settings: () => w.settings, overlay, actions });
  return { tray, log, st, made, w, settings, menu: () => made[0].menu, item: (label) => made[0].menu.find((i) => i.label && i.label.startsWith(label)) };
}

test('tray: nothing exists until the menu is built; then one tray icon with its tooltip and a click that shows or hides the overlay', () => {
  const t = trayWorld();
  t.tray.refresh(); t.tray.setToolTip('ignored');
  assert.deepEqual(t.log, []);
  t.tray.build();
  assert.deepEqual(t.log, [['new Tray', 'icon.ico'], ['tooltip', 'PoE2 Trailguide'], ['on', 'click'], ['menu']]);
  t.made[0].handlers.click();
  assert.deepEqual(t.log.at(-1), ['toggle']);
  t.log.length = 0; t.tray.build(); t.tray.build();
  assert.equal(t.made.length, 1); // the icon is made once; only the menu is made again
  assert.deepEqual(t.log, [['menu'], ['menu']]);
});

test('tray: the menu items, their labels with the hotkeys, and their state', () => {
  const t = trayWorld({ state: { collapsed: true, compact: true, clickThrough: true }, settings: { hotkeys: { toggle: 'F5', compact: 'F6', economy: 'F7' }, orbPin: { x: 1, y: 2 } } });
  t.tray.build();
  assert.deepEqual(t.menu().map((i) => [i.label, i.type, i.checked, i.enabled]), [
    ['Show / Hide  (F5)', undefined, undefined, undefined],
    ['Expand overlay', undefined, undefined, undefined],
    ['Compact mode  (F6)', 'checkbox', true, undefined],
    ['Pin icon in place', 'checkbox', true, true],
    ['Economy tracker  (F7)', undefined, undefined, undefined],
    ['Click-through', 'checkbox', true, undefined],
    [undefined, 'separator', undefined, undefined],
    ['Quit', undefined, undefined, undefined],
  ]);
});

test('tray: the other way round: expanded, not compact, not pinned, no click-through', () => {
  const t = trayWorld();
  t.tray.build();
  assert.deepEqual(t.menu().map((i) => [i.label, i.checked, i.enabled]).filter((x) => x[0] && /Collapse|Compact|Pin|Click/.test(x[0])), [
    ['Collapse to icon', undefined, undefined], ['Compact mode  (Control+Alt+M)', false, undefined], ['Pin icon in place', false, false], ['Click-through', false, undefined],
  ]);
});

test('tray: pinning is possible while collapsed, even if nothing is pinned yet; or while pinned', () => {
  const a = trayWorld({ state: { collapsed: true } }); a.tray.build();
  assert.equal(a.item('Pin').enabled, true);
  assert.equal(a.item('Pin').checked, false);
  const b = trayWorld({ settings: { hotkeys: { toggle: 'a', compact: 'b', economy: 'c' }, orbPin: { x: 0, y: 0 } } }); b.tray.build();
  assert.equal(b.item('Pin').enabled, true);
});

test('tray: each item does its thing, asking for the opposite of what it shows', () => {
  const t = trayWorld({ state: { collapsed: false, compact: false, clickThrough: false } });
  t.tray.build(); t.log.length = 0;
  for (const label of ['Show / Hide', 'Collapse', 'Compact', 'Pin', 'Economy', 'Click-through', 'Quit']) t.item(label).click();
  assert.deepEqual(t.log, [['toggle'], ['setCollapsed', true], ['setCompact', true], ['setOrbPinned', true], ['economy'], ['setClickThrough', true], ['quit']]);
  const u = trayWorld({ state: { collapsed: true, compact: true, clickThrough: true }, settings: { hotkeys: { toggle: 'a', compact: 'b', economy: 'c' }, orbPin: { x: 0, y: 0 } } });
  u.tray.build(); u.log.length = 0;
  for (const label of ['Expand', 'Compact', 'Pin', 'Click-through']) u.item(label).click();
  assert.deepEqual(u.log, [['setCollapsed', false], ['setCompact', false], ['setOrbPinned', false], ['setClickThrough', false]]);
});

test('tray: pinning reads the pin at the moment of the click, not when the menu was made', () => {
  const t = trayWorld({ state: { collapsed: true } });
  t.tray.build(); t.log.length = 0;
  t.w.settings = { ...t.settings, orbPin: { x: 3, y: 4 } }; // pinned by other means since (the settings object is replaced when Settings are saved)
  t.item('Pin').click();
  assert.deepEqual(t.log, [['setOrbPinned', false]]);
});

test('tray: refresh makes the menu again once there is a tray; the tooltip is replaced the same way', () => {
  const t = trayWorld({ state: { collapsed: false } });
  t.tray.build(); t.log.length = 0;
  t.st.collapsed = true;
  t.tray.refresh();
  assert.deepEqual(t.log, [['menu']]);
  assert.equal(t.item('Expand').label, 'Expand overlay');
  t.log.length = 0; t.tray.setToolTip('PoE2 Trailguide — update 1.2.3 available');
  assert.deepEqual(t.log, [['tooltip', 'PoE2 Trailguide — update 1.2.3 available']]);
});
