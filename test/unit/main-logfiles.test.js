// main/logfiles.js: where Client.txt can be, and which of several installs' logs to follow at startup.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createLogFinder, candidateLogPaths } = require('../../main/logfiles.js');

const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR, NOW = 1_800_000_000_000;
const A = 'C:/Program Files (x86)/Steam/steamapps/common/Path of Exile 2/logs/Client.txt';
const B = 'D:/SteamLibrary/steamapps/common/Path of Exile 2/logs/Client.txt';
const C = 'E:/Games/Path of Exile 2/logs/Client.txt';

// a disk with the given files: { path: modified time }; a directory (isFile false) is { path: -1 }
function disk(files) {
  return { statSync: (p) => { if (!(p in files)) throw new Error('ENOENT: ' + p); return { isFile: () => files[p] >= 0, mtimeMs: files[p] }; } };
}
const finder = (files, now = NOW) => createLogFinder({ fs: disk(files), now: () => now, platform: 'win32' });

test('the places it looks: the usual Steam and standalone folders on drives C to H', () => {
  const paths = candidateLogPaths({ platform: 'win32' });
  assert.equal(paths.length, 6 * 11);
  assert.equal(paths[0], A);
  assert.equal(paths[10], 'C:/Games/Path of Exile 2/logs/Client.txt');
  assert.equal(paths[11].slice(0, 2), 'D:');
  assert.equal(paths.at(-1), 'H:/Games/Path of Exile 2/logs/Client.txt');
  assert.equal(paths.every((p) => /^[C-H]:\/.*\/logs\/Client\.txt$/.test(p)), true);
  assert.equal(new Set(paths).size, paths.length);
});

test('find: the logs that exist, newest first; folders and missing files are not logs', () => {
  const f = finder({ [A]: NOW - 5 * DAY, [B]: NOW - HOUR, [C]: -1 });
  assert.deepEqual(f.find(), [{ p: B, t: NOW - HOUR }, { p: A, t: NOW - 5 * DAY }]);
  assert.deepEqual(finder({}).find(), []);
});

test('autodetect: the newest one, or nothing', () => {
  assert.equal(finder({ [A]: 1000, [B]: 3000, [C]: 2000 }).autodetect(), B);
  assert.equal(finder({}).autodetect(), '');
});

test('choose: nothing saved yet takes the newest log', () => {
  const f = finder({ [A]: NOW - DAY, [B]: NOW - HOUR });
  assert.deepEqual(f.choose(''), { path: B, switchedFrom: null });
  assert.deepEqual(f.choose(undefined), { path: B, switchedFrom: null });
});

test('choose: nothing saved and no log found is nothing to switch to', () => {
  assert.equal(finder({}).choose(''), null);
  assert.equal(finder({}).choose('D:/gone/Client.txt'), null);
});

test('choose: the saved log is the newest, so it stays', () => {
  const f = finder({ [A]: NOW - 5 * DAY, [B]: NOW - DAY });
  assert.equal(f.choose(B), null);
});

test('choose: another install\'s log is only taken when the saved one is over an hour older AND was last used over a day ago', () => {
  const at = (savedAge, newestAge) => finder({ [A]: NOW - savedAge, [B]: NOW - newestAge }).choose(A);
  assert.deepEqual(at(3 * DAY, HOUR), { path: B, switchedFrom: A }); // days apart: an old character on another install
  assert.equal(at(3 * DAY, 3 * DAY - HOUR), null); // exactly an hour apart: not enough
  assert.notEqual(at(3 * DAY, 3 * DAY - HOUR - 1), null); // just over an hour apart
  assert.equal(at(DAY, 0), null); // used exactly a day ago: the saved one is still recent (a second window)
  assert.notEqual(at(DAY + 1, 0), null);
  assert.equal(at(23 * HOUR, 0), null); // a day not over, however much older than the newest
});

test('choose: the saved path may be written with backslashes or other capitals', () => {
  const f = finder({ [A]: NOW - 3 * DAY, [B]: NOW - HOUR });
  assert.deepEqual(f.choose(A.replace(/\//g, '\\').toUpperCase()), { path: B, switchedFrom: A.replace(/\//g, '\\').toUpperCase() });
  const same = finder({ [A]: NOW - HOUR });
  assert.equal(same.choose(A.replace(/\//g, '\\').toLowerCase()), null); // recognised as the log that is there
});

test('choose: a saved log in an odd place is judged by its own modified time', () => {
  const odd = 'D:/Somewhere else/Client.txt';
  const files = { [A]: NOW - HOUR, [odd]: NOW - 3 * DAY };
  assert.deepEqual(finder(files).choose(odd), { path: A, switchedFrom: odd });
  assert.equal(finder({ ...files, [odd]: NOW - 30 * MIN }).choose(odd), null); // used 30 minutes ago
});

test('choose: a saved log that has gone is replaced by the newest one', () => {
  assert.deepEqual(finder({ [B]: NOW - HOUR }).choose(A), { path: B, switchedFrom: A });
});

test('choose: the clock is asked each time', () => {
  let t = NOW;
  const f = createLogFinder({ fs: disk({ [A]: NOW - 2 * HOUR, [B]: NOW }), now: () => t, platform: 'win32' });
  assert.equal(f.choose(A), null); // the saved one was used 2 hours ago: still recent
  t = NOW + 2 * DAY; // two days later nothing has changed on disk, but the saved one is now long unused
  assert.deepEqual(f.choose(A), { path: B, switchedFrom: A });
});

test('with the real disk it finds nothing odd on a machine without the game', () => {
  const real = createLogFinder();
  assert.equal(Array.isArray(real.find()), true);
  assert.equal(typeof real.autodetect(), 'string');
});

test('without a clock handed in, the real one is used', () => {
  const real = Date.now();
  const f = createLogFinder({ fs: disk({ [A]: real - 3 * DAY, [B]: real - HOUR }), platform: 'win32' });
  assert.deepEqual(f.choose(A), { path: B, switchedFrom: A });
});
