// main/devwatch.js with a fake disk, fake file watching and a fake clock: which edits reload the page, which restart the app, and which are left alone.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createDevWatch, parsesAsCode } = require('../../main/devwatch.js');

const ROOT = path.join('C:', 'repo');
const at = (...p) => path.join(ROOT, ...p);

function world(over = {}) {
  const files = new Map(), calls = [], watchers = [], timers = new Map(), errors = [];
  let now = 0, nextId = 1;
  const w = { files, calls, watchers, errors };
  const set = (rel, text, mtime) => files.set(at(rel), { text, mtime });
  w.set = set;
  for (const [rel, text] of Object.entries({ 'main.js': 'const a = 1;', 'oldmain.js': 'x', 'main/ninja.js': 'const n = 1;', 'renderer/app.js': 'const r = 1;', 'renderer/lib/dom.js': 'export const d = 1;', 'renderer/style.css': 'body {}', 'data/route.json': '{"a":1}', 'data/notes.txt': 'n' })) set(rel, text, 10);
  Object.assign(w, {
    fs: {
      statSync: (p) => { if (!files.has(p)) throw new Error('ENOENT'); return { mtimeMs: files.get(p).mtime }; },
      readFileSync: (p, enc) => { assert.equal(enc, 'utf8'); calls.push(['read', p]); if (!files.has(p)) throw new Error('ENOENT'); return files.get(p).text; },
      readdirSync: (d, o) => { calls.push(['readdir', d, o]); return [...files.keys()].filter((p) => (o && o.recursive ? p.startsWith(d + path.sep) : path.dirname(p) === d)).map((p) => path.relative(d, p)); },
      watch: (d, o, cb) => { calls.push(['watch', d, o]); watchers.push({ d, o, cb }); },
    },
  });
  w.advance = (ms) => { const end = now + ms; for (;;) { const due = [...timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0]; if (!due) break; now = due[1].at; timers.delete(due[0]); due[1].fn(); } now = end; };
  w.dw = createDevWatch({
    fs: w.fs, path, root: ROOT, isPackaged: !!over.packaged, relaunch: () => calls.push(['relaunch']), reload: () => calls.push(['reload']),
    timers: { setTimeout: (fn, ms) => { const id = nextId++; timers.set(id, { at: now + ms, fn }); calls.push(['setTimeout', ms]); return id; }, clearTimeout: (id) => { calls.push(['clearTimeout', id]); timers.delete(id); } },
    error: (m) => errors.push(m),
  });
  // save a file and tell the watcher of its folder, like the system does: the name is relative to the watched folder
  w.fire = (dirRel, name) => { const wt = watchers.find((x) => x.d === (dirRel ? at(dirRel) : ROOT)); wt.cb('change', name); };
  w.save = (rel, text, mtime) => {
    set(rel, text, mtime);
    const parts = rel.split('/');
    if (parts.length === 1) w.fire('', rel); else w.fire(parts[0], path.join(...parts.slice(1)));
  };
  return w;
}
const acts = (w) => w.calls.filter((c) => c[0] === 'relaunch' || c[0] === 'reload').map((c) => c[0]);

test('parsesAsCode: plain code and every kind of import / export line pass', () => {
  for (const text of ['const a = 1;\n', 'function f() { return 2 }', '', "import { x } from './x.js';\nexport const y = x + 1;\n", "import './side.js';\nexport default function named() {}\n", "import { x } from './x.js';\nimport './side.js';\nimport { z } from './z.js';\nexport { x };\nexport const y = 1;\n",
    "export { a, b };\nexport * from './z.js';\nexport { c } from './c.js';\nconst a = 1, b = 2;\n", "export default class A {}\n", "import x from 'y';\nexport const z = 1;\n","import {\n  a,\n  b } from './m.js';\n"]) {
    assert.doesNotThrow(() => parsesAsCode(text), text);
  }
});

test('parsesAsCode: known limits, kept as they were: only import / export at the start of a line are cut out, and an anonymous default function has no name once "export default" is gone', () => {
  assert.throws(() => parsesAsCode('export default function () {}\n'), SyntaxError);
  assert.throws(() => parsesAsCode("import x from 'y'; export const z = 1;\n"), SyntaxError);
});

test('parsesAsCode: a file saved half-way is refused', () => {
  for (const text of ['const a = ;', 'function (', "import { x } from './x.js'\nexport const y = ;\n", 'if (', "export const = 1;"]) assert.throws(() => parsesAsCode(text), SyntaxError, text);
});

test('a packaged app watches nothing', () => {
  const w = world({ packaged: true });
  w.dw.start();
  assert.deepEqual(w.calls, []);
});

test('start: reads the files already there and watches the four places, the page recursively', () => {
  const w = world();
  w.dw.start();
  assert.deepEqual(w.calls, [
    ['readdir', ROOT, { recursive: false }], ['watch', ROOT, { recursive: false }],
    ['readdir', at('main'), { recursive: false }], ['watch', at('main'), { recursive: false }],
    ['readdir', at('renderer'), { recursive: true }], ['watch', at('renderer'), { recursive: true }],
    ['readdir', at('data'), { recursive: false }], ['watch', at('data'), { recursive: false }],
  ]);
});

test('a saved main-process file restarts the app, after half a second', () => {
  for (const rel of ['main.js', 'main/ninja.js']) {
    const w = world(); w.dw.start();
    w.save(rel, 'const b = 2;', 99);
    assert.deepEqual(acts(w), []);
    w.advance(499); assert.deepEqual(acts(w), []);
    w.advance(1); assert.deepEqual(acts(w), ['relaunch'], rel);
  }
});

test('a saved page or data file reloads the windows instead', () => {
  for (const [rel, text] of [['renderer/app.js', 'const r = 2;'], ['renderer/lib/dom.js', 'export const d = 2;'], ['renderer/style.css', 'body { color: red }'], ['renderer/index.html', '<p>'], ['data/route.json', '{"a":2}']]) {
    const w = world(); w.dw.start();
    w.save(rel, text, 99); w.advance(500);
    assert.deepEqual(acts(w), ['reload'], rel);
  }
});

test('the files of the root folder that matter are exactly main, preload, pricecheck, ratelimit, alerts and updater', () => {
  for (const name of ['main', 'preload', 'pricecheck', 'ratelimit', 'alerts', 'updater']) { const w = world(); w.dw.start(); w.save(name + '.js', 'const x = 1;', 99); w.advance(500); assert.deepEqual(acts(w), ['relaunch'], name); }
  for (const name of ['oldmain.js', 'other.js', 'main.jsx', 'main.json', 'xupdater.js', 'main.js.bak']) { const w = world(); w.dw.start(); w.save(name, 'const x = 1;', 99); w.advance(2000); assert.deepEqual(acts(w), [], name); }
});

test('other kinds of file in the watched places are ignored', () => {
  for (const rel of ['main/readme.txt', 'main/x.json', 'renderer/icon.ico', 'renderer/x.json', 'data/notes.txt', 'data/x.js']) {
    const w = world(); w.dw.start(); w.save(rel, 'x', 99); w.advance(2000); assert.deepEqual(acts(w), [], rel);
  }
});

test('an event without a name, and a file that is only read (same time) or is gone, do nothing', () => {
  const w = world(); w.dw.start();
  w.fire('', undefined); w.fire('', null); w.fire('', '');
  w.fire('', 'main.js'); // read, not written: still the time it had at the start
  w.files.delete(at('main/ninja.js')); w.fire('main', 'ninja.js'); // gone: no time at all
  w.advance(2000);
  assert.deepEqual(w.calls.filter((c) => c[0] === 'setTimeout'), []);
  assert.deepEqual(acts(w), []);
  assert.deepEqual(w.errors, []);
});

test('a file that is new since the start counts as changed', () => {
  const w = world(); w.dw.start();
  w.save('renderer/features/new.js', 'const x = 1;', 5); w.advance(500);
  assert.deepEqual(acts(w), ['reload']);
});

test('the same time twice is one change; a later time is another', () => {
  const w = world(); w.dw.start();
  w.save('renderer/app.js', 'const r = 2;', 50); w.advance(500);
  w.fire('renderer', 'app.js'); w.advance(500);
  assert.deepEqual(acts(w), ['reload']);
  w.save('renderer/app.js', 'const r = 3;', 51); w.advance(500);
  assert.deepEqual(acts(w), ['reload', 'reload']);
});

test('a file whose time is older than before (an older version put back) counts as changed too', () => {
  const w = world(); w.dw.start();
  w.save('renderer/app.js', 'const r = 2;', 3); w.advance(500); // it was 10 at the start
  assert.deepEqual(acts(w), ['reload']);
});

test('several saves close together make one reload, half a second after the last', () => {
  const w = world(); w.dw.start();
  w.save('renderer/app.js', 'const r = 2;', 50); w.advance(400);
  w.save('renderer/style.css', 'body { color: red }', 51); w.advance(400);
  w.save('data/route.json', '{"a":3}', 52); w.advance(499);
  assert.deepEqual(acts(w), []);
  w.advance(1);
  assert.deepEqual(acts(w), ['reload']);
  assert.equal(w.calls.filter((c) => c[0] === 'clearTimeout').length, 3);
});

test('once a main-process file is among them it is a restart, whichever came last', () => {
  const w = world(); w.dw.start();
  w.save('main/ninja.js', 'const n = 2;', 50);
  w.save('renderer/app.js', 'const r = 2;', 51);
  w.advance(500);
  assert.deepEqual(acts(w), ['relaunch']);
});

test('a file saved half-way is refused with the reason, and the next good save goes through', () => {
  const w = world(); w.dw.start();
  w.save('main/ninja.js', 'const n = ;', 50); w.advance(2000);
  assert.deepEqual(acts(w), []);
  assert.equal(w.errors.length, 1);
  assert.match(w.errors[0], /^Not reloading, ninja\.js: /);
  assert.match(w.errors[0], /Unexpected token/);
  w.save('main/ninja.js', 'const n = 3;', 51); w.advance(500);
  assert.deepEqual(acts(w), ['relaunch']);
  assert.equal(w.errors.length, 1);
});

test('a data file that is not JSON is refused; JSON is not checked as code and code not as JSON', () => {
  const w = world(); w.dw.start();
  w.save('data/route.json', '{"a":', 50); w.advance(2000);
  assert.deepEqual(acts(w), []);
  assert.match(w.errors[0], /^Not reloading, route\.json: /);
  w.save('data/route.json', '{"a":1}', 51); w.advance(500);
  assert.deepEqual(acts(w), ['reload']);
  w.save('data/route.json', 'const r = 1;', 51.5); w.advance(500); // code is not valid JSON
  assert.deepEqual(acts(w), ['reload']);
  assert.match(w.errors[1], /^Not reloading, route\.json: /);
  w.save('renderer/app.js', '{ a: 1 }', 52); w.advance(500); // not JSON, but valid as a script (a block with a label)
  assert.deepEqual(acts(w), ['reload', 'reload']);
  w.save('renderer/style.css', 'this { is not } js (', 53); w.advance(500); // css and html are not checked
  assert.deepEqual(acts(w), ['reload', 'reload', 'reload']);
});

test('a file that cannot be read is refused too', () => {
  const w = world(); w.dw.start();
  w.fs.readFileSync = () => { throw new Error('EBUSY: resource busy'); };
  w.save('renderer/app.js', 'const r = 2;', 50); w.advance(2000);
  assert.deepEqual(acts(w), []);
  assert.equal(w.errors[0], 'Not reloading, app.js: EBUSY: resource busy');
});
