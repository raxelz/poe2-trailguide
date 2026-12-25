// main/firstrun.js on a real (temporary) disk: what is brought over from the old name's folder, when, and what is left alone.
const test = require('node:test');
const assert = require('node:assert/strict');
const nodeFs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createFirstRun } = require('../../main/firstrun.js');

const OLD = 'P4wny PoE2 Companion', NEW = 'PoE2 Trailguide';

// a fresh AppData folder with an old-name folder holding the given files ('a/b.txt': 'text'); the new folder only when `mine` is given
function world({ old = {}, mine = null, userDirName = NEW, appName = NEW, failOn = [], oldExists = true } = {}) {
  const base = nodeFs.mkdtempSync(path.join(os.tmpdir(), 'trailguide-firstrun-'));
  const appData = path.join(base, 'AppData');
  const put = (dir, files) => { for (const [rel, text] of Object.entries(files)) { const p = path.join(dir, rel); nodeFs.mkdirSync(path.dirname(p), { recursive: true }); nodeFs.writeFileSync(p, text); } };
  nodeFs.mkdirSync(appData, { recursive: true });
  if (oldExists) { nodeFs.mkdirSync(path.join(appData, OLD)); put(path.join(appData, OLD), old); }
  if (mine) { nodeFs.mkdirSync(path.join(appData, userDirName), { recursive: true }); put(path.join(appData, userDirName), mine); }
  const calls = [], errors = [];
  const fs = new Proxy(nodeFs, { get(t, k) {
    if (k === 'cpSync') return (src, dst, o) => { calls.push(path.basename(src)); if (failOn.includes(path.basename(src))) throw new Error('disk says no'); return t.cpSync(src, dst, o); };
    return t[k];
  } });
  const w = { base, appData, calls, errors, newDir: path.join(appData, userDirName), oldDir: path.join(appData, OLD) };
  w.run = () => createFirstRun({ fs, path, userDir: () => w.newDir, appDataDir: () => appData, appName: () => appName, oldName: OLD, error: (...x) => errors.push(x.join(' ')) }).bringOver();
  w.has = (rel) => nodeFs.existsSync(path.join(w.newDir, rel));
  w.read = (rel) => nodeFs.readFileSync(path.join(w.newDir, rel), 'utf8');
  w.done = () => nodeFs.rmSync(base, { recursive: true, force: true });
  return w;
}
const run = (opts, body) => { const w = world(opts); try { body(w); } finally { w.done(); } };

const ALL = { 'Local Storage/leveldb/000003.log': 'progress', 'Local State': 'key', 'Partitions/trade/Cookies': 'login', 'data/route.json': '{}', 'icon-cache/a.png': 'png', 'trade/state.json': 't', 'settings.json': '{"x":1}' };

test('the first start under the new name brings over progress, settings and the saved login', () => run({ old: ALL }, (w) => {
  w.run();
  for (const rel of Object.keys(ALL)) assert.equal(w.read(rel), ALL[rel], rel);
  assert.deepEqual(w.errors, []);
}));

test('the old folder is left exactly as it was', () => run({ old: ALL }, (w) => {
  w.run();
  for (const rel of Object.keys(ALL)) assert.equal(nodeFs.readFileSync(path.join(w.oldDir, rel), 'utf8'), ALL[rel]);
}));

test('the new folder does not have to exist yet', () => run({ old: ALL }, (w) => {
  assert.equal(nodeFs.existsSync(w.newDir), false);
  w.run();
  assert.equal(w.has('settings.json'), true);
}));

test('things that are not on the list stay behind', () => run({ old: { ...ALL, 'errors.log': 'e', 'running.pid': '1', 'ninja-cache.json': '{}', 'Network/Cookies': 'c' } }, (w) => {
  w.run();
  for (const rel of ['errors.log', 'running.pid', 'ninja-cache.json', 'Network/Cookies']) assert.equal(w.has(rel), false, rel);
}));

test('items missing from the old folder are skipped and the rest still come over', () => run({ old: { 'settings.json': 's', 'data/a.json': 'd' } }, (w) => {
  w.run();
  assert.equal(w.read('settings.json'), 's');
  assert.equal(w.read('data/a.json'), 'd');
  assert.equal(w.has('Local State'), false);
  assert.deepEqual(w.calls.sort(), ['data', 'settings.json']);
  assert.deepEqual(w.errors, []);
}));

test('the items are copied in that order, settings.json last', () => run({ old: ALL }, (w) => {
  w.run();
  assert.deepEqual(w.calls, ['Local Storage', 'Local State', 'Partitions', 'data', 'icon-cache', 'trade', 'settings.json']);
}));

test('locks and caches that rebuild themselves are not copied, at any depth', () => run({
  old: {
    'data/keep.json': 'k', 'data/LOCK': 'l', 'data/Cache/x': '1', 'data/Code Cache/x': '1', 'data/GPUCache/x': '1', 'data/my GPUCache/x': '1', 'data/ShaderCache/x': '1', 'data/GrShaderCache/x': '1',
    'data/DawnCache/x': '1', 'data/DawnGraphiteCache/x': '1', 'data/Service Worker/x': '1', 'data/mobalytics/x': '1', 'data/deep/LOCK': 'l', 'data/deep/keep.txt': 'k',
  },
}, (w) => {
  w.run();
  assert.equal(w.read('data/keep.json'), 'k');
  assert.equal(w.read('data/deep/keep.txt'), 'k');
  for (const skipped of ['LOCK', 'Cache', 'Code Cache', 'GPUCache', 'my GPUCache', 'ShaderCache', 'GrShaderCache', 'DawnCache', 'DawnGraphiteCache', 'Service Worker', 'mobalytics', 'deep/LOCK']) assert.equal(w.has('data/' + skipped), false, skipped);
}));

test('names that only look like those are copied', () => run({
  old: { 'data/cache': '1', 'data/lock': '1', 'data/LOCKED': '1', 'data/Caches': '1', 'data/Service Workers': '1', 'data/mobalytics2': '1', 'data/Dawn': '1', 'data/GPUCaches': '1', 'data/ShaderCaches': '1', 'data/Code Cache2': '1', 'data/BLOCK': '1', 'data/MyCache': '1', 'data/old Service Worker': '1', 'data/not mobalytics': '1' },
}, (w) => {
  w.run();
  for (const name of ['cache', 'lock', 'LOCKED', 'Caches', 'Service Workers', 'mobalytics2', 'Dawn', 'GPUCaches', 'ShaderCaches', 'Code Cache2', 'BLOCK', 'MyCache', 'old Service Worker', 'not mobalytics']) assert.equal(w.has('data/' + name), true, name);
}));

test('nothing happens when settings were already saved under the new name', () => run({ old: ALL, mine: { 'settings.json': 'mine' } }, (w) => {
  w.run();
  assert.equal(w.read('settings.json'), 'mine');
  assert.equal(w.has('Local State'), false);
  assert.deepEqual(w.calls, []);
}));

test('nothing happens when progress was already saved under the new name', () => run({ old: ALL, mine: { 'Local Storage/leveldb/000003.log': 'mine' } }, (w) => {
  w.run();
  assert.equal(w.read('Local Storage/leveldb/000003.log'), 'mine');
  assert.equal(w.has('settings.json'), false);
  assert.deepEqual(w.calls, []);
}));

test('other files in the new folder do not stop it, and are overwritten by the old ones of the same name', () => run({ old: ALL, mine: { 'data/route.json': 'mine', 'other.txt': 'o' } }, (w) => {
  w.run();
  assert.equal(w.read('data/route.json'), '{}');
  assert.equal(w.read('other.txt'), 'o');
  assert.equal(w.read('settings.json'), '{"x":1}');
}));

test('nothing happens without an old folder', () => run({ old: ALL, oldExists: false }, (w) => {
  w.run();
  assert.equal(nodeFs.existsSync(w.newDir), false);
  assert.deepEqual(w.calls, []);
}));

test('nothing happens when the data folder is not the one named after the app (another place was chosen)', () => run({ old: ALL, userDirName: 'somewhere else' }, (w) => {
  w.run();
  assert.equal(nodeFs.existsSync(w.newDir), false);
  assert.deepEqual(w.calls, []);
}));

test('nothing happens when the app is still called by the old name (it would copy a folder onto itself)', () => run({ old: ALL, userDirName: OLD, appName: OLD }, (w) => {
  w.run();
  assert.deepEqual(w.calls, []);
  assert.deepEqual(w.errors, []);
  assert.equal(nodeFs.readFileSync(path.join(w.oldDir, 'settings.json'), 'utf8'), '{"x":1}');
}));

test('the folder of the old name is the one inside AppData, never a lookalike', () => run({ old: ALL }, (w) => {
  nodeFs.renameSync(w.oldDir, path.join(w.appData, 'p4wny poe2 companion'));
  if (nodeFs.existsSync(w.oldDir)) return; // a case-insensitive disk: the rename changed nothing
  w.run();
  assert.deepEqual(w.calls, []);
}));

test('a copy that fails is reported with its name, and the others still come over', () => run({ old: ALL, failOn: ['Partitions'] }, (w) => {
  w.run();
  assert.deepEqual(w.errors, ['Could not bring over Partitions: disk says no']);
  assert.equal(w.has('Partitions'), false);
  for (const rel of ['Local Storage/leveldb/000003.log', 'Local State', 'data/route.json', 'icon-cache/a.png', 'trade/state.json', 'settings.json']) assert.equal(w.has(rel), true, rel);
}));

test('every failing copy is reported on its own', () => run({ old: ALL, failOn: ['Local State', 'settings.json'] }, (w) => {
  w.run();
  assert.deepEqual(w.errors, ['Could not bring over Local State: disk says no', 'Could not bring over settings.json: disk says no']);
}));

test('the app name and the folders are asked when it runs, not before', () => {
  const asked = [];
  const f = createFirstRun({
    fs: { existsSync: () => false }, path, userDir: () => { asked.push('user'); return 'u'; }, appDataDir: () => { asked.push('appData'); return 'a'; }, appName: () => { asked.push('name'); return NEW; }, oldName: OLD,
  });
  assert.deepEqual(asked, []);
  f.bringOver();
  assert.deepEqual([...new Set(asked)].sort(), ['appData', 'name', 'user']);
});
