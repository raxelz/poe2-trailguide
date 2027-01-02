// main/settings.js on a fake disk: the defaults, reading settings.json (missing, broken, partial), saving, and changing settings.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createSettings, DEFAULTS } = require('../../main/settings.js');

const FILE = path.join('C:', 'data', 'PoE2 Trailguide', 'settings.json');

function world({ file, failMkdir = false, failWrite = false, defaults } = {}) {
  const log = [], disk = new Map(), w = { failMkdir, failWrite };
  if (file !== undefined) disk.set(FILE, file);
  const fs = {
    readFileSync: (p, enc) => { log.push(['read', p, enc]); if (!disk.has(p)) throw new Error('ENOENT'); return disk.get(p); },
    mkdirSync: (p, o) => { log.push(['mkdir', p, o]); if (w.failMkdir) throw new Error('EACCES'); },
    writeFileSync: (p, d) => { log.push(['write', p, d]); if (w.failWrite) throw new Error('EACCES'); disk.set(p, d); },
  };
  const errors = [], orig = console.error;
  console.error = (e) => errors.push(String(e && e.message));
  const restore = () => { console.error = orig; };
  const s = createSettings({ fs, path, file: () => FILE, ...(defaults ? { defaults } : {}) });
  return { s, log, disk, w, errors, restore, saved: () => JSON.parse(disk.get(FILE)) };
}
const with_ = (opts, fn) => { const t = world(opts); try { return fn(t); } finally { t.restore(); } };

test('the defaults: where the log is is not set, the overlay is 480 x 760, and every hotkey has a key (two timer keys have none)', () => {
  assert.equal(DEFAULTS.logPath, '');
  assert.equal(DEFAULTS.opacity, 0.94);
  assert.equal(DEFAULTS.ninjaBase, 'https://poe.ninja/poe2/api/economy');
  assert.deepEqual(DEFAULTS.bounds, { width: 480, height: 760 });
  assert.deepEqual(DEFAULTS.hotkeys, {
    priceCheck: 'Control+Shift+C', portfolio: 'Control+Shift+Z', timerPause: 'Control+Shift+P', timerFinish: '', timerSplit: '', timerReset: '', economy: 'Control+Shift+E', toggle: 'Control+Shift+Space',
    clickThrough: 'Control+Shift+X', compact: 'Control+Shift+Down', next: 'Control+Shift+Right', prev: 'Control+Shift+Left', hud: 'Control+Shift+H', hudEdit: 'Control+Shift+L', waystoneCheck: 'Control+Shift+W',
  });
  assert.deepEqual(DEFAULTS.hud, { on: false, widgets: {} }); // the on-screen layer is off until it is turned on
});

test('before load: asking gets the defaults (a copy, so nothing can change DEFAULTS)', () => {
  with_({}, (t) => {
    assert.deepEqual(t.s.get(), DEFAULTS);
    t.s.get().league = 'Changed';
    t.s.get().hotkeys.toggle = 'F1';
    assert.equal(DEFAULTS.league, '');
    assert.equal(DEFAULTS.hotkeys.toggle, 'Control+Shift+Space');
  });
});

test('load: no file, an empty file, a broken one, or one with something that is not an object: the defaults', () => {
  for (const file of [undefined, '', '{', 'not json', 'null', '5', '{"hotkeys":null,"x":', '[', 'undefined']) {
    with_({ file }, (t) => {
      const r = t.s.load();
      assert.deepEqual(r, DEFAULTS, String(file));
      assert.equal(t.s.get(), r);
    });
  }
});

test('load: a file that holds only a piece of text is spread into the settings letter by letter (a quirk kept as it was: it has never happened, since the app writes an object)', () => {
  with_({ file: '"ab"' }, (t) => {
    const r = t.s.load();
    assert.equal(r[0], 'a');
    assert.equal(r[1], 'b');
    assert.equal(r.league, '');
    assert.deepEqual(r.hotkeys, DEFAULTS.hotkeys);
  });
});

test('load: with no usable file the settings are a copy of the defaults, which changing them does not touch', () => {
  with_({ file: 'not json' }, (t) => {
    const r = t.s.load();
    r.league = 'Changed'; r.hotkeys.toggle = 'F1'; r.bounds.width = 1;
    assert.equal(DEFAULTS.league, '');
    assert.equal(DEFAULTS.hotkeys.toggle, 'Control+Shift+Space');
    assert.equal(DEFAULTS.bounds.width, 480);
  });
});

test('load: it reads settings.json in UTF-8 from the place it is told', () => {
  with_({ file: '{}' }, (t) => {
    t.s.load();
    assert.deepEqual(t.log, [['read', FILE, 'utf8']]);
  });
});

test('load: what is saved wins, what is missing comes from the defaults', () => {
  with_({ file: JSON.stringify({ league: 'Dawn', opacity: 0.5, compact: true, bounds: { x: 1, y: 2, width: 300, height: 400 } }) }, (t) => {
    const r = t.s.load();
    assert.equal(r.league, 'Dawn');
    assert.equal(r.opacity, 0.5);
    assert.equal(r.compact, true);
    assert.deepEqual(r.bounds, { x: 1, y: 2, width: 300, height: 400 });
    assert.equal(r.ninjaBase, DEFAULTS.ninjaBase);
    assert.equal(r.logPath, '');
    assert.deepEqual(r.hotkeys, DEFAULTS.hotkeys);
  });
});

test('load: hotkeys are filled in one by one: a key saved is kept, one that is missing is the default, an unknown one is kept', () => {
  with_({ file: JSON.stringify({ hotkeys: { toggle: 'F5', timerFinish: 'F6', compact: '', mystery: 'X' } }) }, (t) => {
    const h = t.s.load().hotkeys;
    assert.equal(h.toggle, 'F5');
    assert.equal(h.timerFinish, 'F6');
    assert.equal(h.compact, ''); // switched off by the person
    assert.equal(h.priceCheck, 'Control+Shift+C');
    assert.equal(h.mystery, 'X');
    assert.equal(h.portfolio, 'Control+Shift+Z');
    assert.equal(Object.keys(h).length, 16);
  });
  with_({ file: '{"hotkeys":null}' }, (t) => assert.deepEqual(t.s.load().hotkeys, DEFAULTS.hotkeys));
  with_({ file: '{"hotkeys":{}}' }, (t) => assert.deepEqual(t.s.load().hotkeys, DEFAULTS.hotkeys));
});

test('load: a saved setting that is null stays null (it is not replaced by the default)', () => {
  with_({ file: '{"bounds":null,"league":null}' }, (t) => {
    const r = t.s.load();
    assert.equal(r.bounds, null);
    assert.equal(r.league, null);
  });
});

test('load: reading again picks up what changed on disk, and a file that has gone bad means the defaults again', () => {
  with_({ file: '{"league":"A"}' }, (t) => {
    assert.equal(t.s.load().league, 'A');
    t.disk.set(FILE, '{"league":"B"}');
    assert.equal(t.s.load().league, 'B');
    t.disk.set(FILE, 'oops');
    assert.equal(t.s.load().league, '');
  });
});

test('save: the folder is made, then the settings are written as JSON with 2 spaces', () => {
  with_({ file: '{"league":"A"}' }, (t) => {
    t.s.load(); t.log.length = 0;
    t.s.save();
    assert.deepEqual(t.log.map((l) => l.slice(0, 2)), [['mkdir', path.dirname(FILE)], ['write', FILE]]);
    assert.deepEqual(t.log[0][2], { recursive: true });
    assert.equal(t.disk.get(FILE), JSON.stringify(t.s.get(), null, 2));
    assert.match(t.disk.get(FILE), /\n {2}"league": "A"/);
  });
});

test('save: the settings are saved as they are now, including changes made to the object itself', () => {
  with_({ file: '{}' }, (t) => {
    t.s.load();
    t.s.get().bounds = { x: 5, y: 6, width: 7, height: 8 };
    t.s.get().orbPin = { x: 1, y: 2 };
    t.s.save();
    assert.deepEqual(t.saved().bounds, { x: 5, y: 6, width: 7, height: 8 });
    assert.deepEqual(t.saved().orbPin, { x: 1, y: 2 });
  });
});

test('save: a failure is logged, not thrown, and the settings in memory stay as they are', () => {
  with_({ file: '{}', failWrite: true }, (t) => {
    t.s.load();
    t.s.get().league = 'X';
    assert.doesNotThrow(() => t.s.save());
    assert.deepEqual(t.errors, ['EACCES']);
    assert.equal(t.s.get().league, 'X');
  });
  with_({ file: '{}', failMkdir: true }, (t) => {
    t.s.load(); t.log.length = 0;
    assert.doesNotThrow(() => t.s.save());
    assert.deepEqual(t.errors, ['EACCES']);
    assert.equal(t.log.some((l) => l[0] === 'write'), false); // no folder, no write
  });
});

test('update: the changes replace the settings with the same names, the rest stay, and the result is saved', () => {
  with_({ file: '{"league":"A","opacity":0.5}' }, (t) => {
    t.s.load(); t.log.length = 0;
    const r = t.s.update({ league: 'B', extra: 1 });
    assert.equal(r, t.s.get());
    assert.equal(r.league, 'B');
    assert.equal(r.opacity, 0.5);
    assert.equal(r.extra, 1);
    assert.deepEqual(t.saved(), JSON.parse(JSON.stringify(r)));
    assert.equal(t.log.filter((l) => l[0] === 'write').length, 1);
  });
});

test('update: the settings object is replaced by a new one (so anyone holding the old one must ask again), and hotkeys are replaced whole, not merged', () => {
  with_({ file: '{}' }, (t) => {
    const before = t.s.load();
    const after = t.s.update({ hotkeys: { toggle: 'F9' } });
    assert.notEqual(after, before);
    assert.notEqual(t.s.get(), before);
    assert.deepEqual(after.hotkeys, { toggle: 'F9' }); // the page sends all of them
    assert.deepEqual(before.hotkeys, DEFAULTS.hotkeys); // the old object is untouched
  });
});

test('update: nothing, an empty patch or null changes nothing but is still saved; a failed save still changes the settings', () => {
  with_({ file: '{"league":"A"}' }, (t) => {
    t.s.load(); t.log.length = 0;
    t.s.update({}); t.s.update(null); t.s.update(undefined);
    assert.equal(t.s.get().league, 'A');
    assert.equal(t.log.filter((l) => l[0] === 'write').length, 3);
  });
  with_({ file: '{}', failWrite: true }, (t) => {
    t.s.load();
    t.s.update({ league: 'Z' });
    assert.equal(t.s.get().league, 'Z');
    assert.deepEqual(t.errors, ['EACCES']);
  });
});

test('different defaults can be handed in', () => {
  const defaults = { a: 1, hotkeys: { k: 'v' } };
  with_({ file: '{"b":2}', defaults }, (t) => {
    assert.deepEqual(t.s.get(), defaults);
    assert.deepEqual(t.s.load(), { a: 1, b: 2, hotkeys: { k: 'v' } });
  });
});

test('a settings file saved by one run is read by the next', () => {
  const first = world({ file: '{}' });
  try {
    first.s.load();
    first.s.update({ league: 'Dawn', hotkeys: { ...first.s.get().hotkeys, toggle: 'F7' } });
    const second = createSettings({ fs: { readFileSync: (p) => first.disk.get(p), mkdirSync() {}, writeFileSync() {} }, path, file: () => FILE });
    const r = second.load();
    assert.equal(r.league, 'Dawn');
    assert.equal(r.hotkeys.toggle, 'F7');
    assert.equal(r.hotkeys.priceCheck, 'Control+Shift+C');
  } finally { first.restore(); }
});
