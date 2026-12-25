// main/data.js on a fake disk and network: which copy of a data file wins, the stale downloaded list, and the once-a-month download of the hover-card list.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createDataFiles } = require('../../main/data.js');

const USER = path.join('C:', 'u', 'userData', 'data'), APP = path.join('C:', 'a', 'app', 'data');
const NOW = 1_800_000_000_000, DAY = 864e5;

function world({ files = {}, net = [], iteminfo, failMkdir = false, failWrite = false, now = NOW } = {}) {
  const log = [], disk = new Map(Object.entries(files).map(([p, v]) => [p, typeof v === 'string' ? { text: v, mtime: 1 } : v]));
  let i = 0;
  const w = { failMkdir, failWrite, now };
  const fs = {
    readFileSync: (p, enc) => { log.push(['read', p, enc]); if (!disk.has(p)) throw new Error('ENOENT'); const x = disk.get(p).text; return enc ? x : Buffer.from(x); }, // like the real one: no encoding gives bytes, not text
    statSync: (p) => { if (!disk.has(p)) throw new Error('ENOENT'); return { mtimeMs: disk.get(p).mtime }; },
    unlinkSync: (p) => { log.push(['unlink', p]); disk.delete(p); },
    mkdirSync: (p, o) => { log.push(['mkdir', p, o]); if (w.failMkdir) throw new Error('EACCES'); },
    writeFileSync: (p, d) => { if (typeof d !== 'string' && !Buffer.isBuffer(d)) throw new TypeError('data must be a string or buffer'); log.push(['write', p, d]); if (w.failWrite) throw new Error('EACCES'); disk.set(p, { text: String(d), mtime: 2 }); },
  };
  const fetch = async (u, o) => {
    log.push(['fetch', u, o]);
    const a = net[Math.min(i++, net.length - 1)];
    if (a.throws) throw new Error(a.throws);
    return { ok: a.status === undefined, status: a.status, json: async () => { if (a.badJson) throw new Error('bad json'); return a.body; } };
  };
  const compactCalls = [];
  const info = iteminfo || (() => ({ SOURCE: 'https://src.test/all.json', AUGMENTS: 'https://src.test/aug.json', compact: (j, aug) => { compactCalls.push([j, aug]); return j; } }));
  const d = createDataFiles({ fs, path, userDir: () => USER, bundledDir: () => APP, iteminfo: info, version: '1.2.3', fetch, now: () => w.now });
  return { d, log, disk, w, compactCalls, text: (p) => disk.get(p)?.text };
}
const list = (n) => Object.fromEntries(Array.from({ length: n }, (_, k) => ['item' + k, { k }]));
const USERFILE = path.join(USER, 'item-info.json'), APPFILE = path.join(APP, 'item-info.json'), STAMP = path.join(USER, 'item-info.at');

test('get: the user\'s own copy wins over the shipped one', () => {
  const t = world({ files: { [path.join(USER, 'route.json')]: '{"from":"user"}', [path.join(APP, 'route.json')]: '{"from":"app"}', [path.join(APP, 'mods.json')]: '[1,2]' } });
  assert.deepEqual(t.d.get('route'), { from: 'user' });
  assert.deepEqual(t.d.get('mods'), [1, 2]); // only the shipped one
  assert.equal(t.d.get('vendor'), null); // neither
});

test('get: a copy that is not valid JSON is skipped for the next place; none readable means null', () => {
  const t = world({ files: { [path.join(USER, 'route.json')]: 'half-saved{', [path.join(APP, 'route.json')]: '{"from":"app"}', [path.join(USER, 'mods.json')]: '', [path.join(APP, 'mods.json')]: 'x' } });
  assert.deepEqual(t.d.get('route'), { from: 'app' });
  assert.equal(t.d.get('mods'), null);
});

test('get: it reads the file in UTF-8, and the user\'s place is asked before the shipped one', () => {
  const t = world({ files: { [path.join(APP, 'route.json')]: '{}' } });
  t.d.get('route');
  assert.deepEqual(t.log, [['read', path.join(USER, 'route.json'), 'utf8'], ['read', path.join(APP, 'route.json'), 'utf8']]);
});

test('get: only letters and dashes in the name, so it cannot point outside the folder', () => {
  const t = world({ files: { [path.join(USER, 'route.json')]: '{}', [path.join(USER, 'item-art.json')]: '{"art":1}', [path.join(USER, 'a-b.json')]: '{"ab":1}' } });
  assert.deepEqual(t.d.get('item-art'), { art: 1 });
  assert.deepEqual(t.d.get('a-b'), { ab: 1 });
  for (const bad of ['../route', 'a/b', 'a\\b', 'Route', 'route.json', 'route1', 'a b', '', 'a_b', ' route', 'route\n']) {
    t.log.length = 0;
    assert.equal(t.d.get(bad), null, JSON.stringify(bad));
    assert.deepEqual(t.log, [], 'nothing is read for ' + JSON.stringify(bad));
  }
  t.log.length = 0;
  assert.equal(t.d.get(undefined), null); // a name that is not text is read as "undefined", which is no file
  assert.equal(t.d.get(null), null);
});

test('folder: the user\'s data folder is made if it is missing, and its place is answered', () => {
  const t = world();
  assert.equal(t.d.folder(), USER);
  assert.deepEqual(t.log, [['mkdir', USER, { recursive: true }]]);
  const bad = world({ failMkdir: true });
  assert.throws(() => bad.d.folder(), /EACCES/); // the caller finds out
});

test('stale list: a downloaded hover-card list older than the shipped one is deleted; a newer or equal one stays; one that is missing is fine', () => {
  const older = world({ files: { [USERFILE]: { text: '{"old":1}', mtime: 5 }, [APPFILE]: { text: '{}', mtime: 6 } } });
  older.d.dropStaleItemInfo();
  assert.equal(older.disk.has(USERFILE), false);
  assert.equal(older.disk.has(APPFILE), true);
  for (const [mine, theirs] of [[6, 6], [7, 6]]) {
    const t = world({ files: { [USERFILE]: { text: '{}', mtime: mine }, [APPFILE]: { text: '{}', mtime: theirs } } });
    t.d.dropStaleItemInfo();
    assert.equal(t.disk.has(USERFILE), true);
  }
  assert.doesNotThrow(() => world({ files: { [APPFILE]: { text: '{}', mtime: 6 } } }).d.dropStaleItemInfo());
  assert.doesNotThrow(() => world({ files: { [USERFILE]: { text: '{}', mtime: 5 } } }).d.dropStaleItemInfo()); // no shipped one to compare with
  const none = world({ files: { [USERFILE]: { text: '{}', mtime: 5 } } });
  none.d.dropStaleItemInfo();
  assert.equal(none.disk.has(USERFILE), true); // nothing to compare with: kept
});

test('refresh: it downloads the game data and the augments, keeps the compact list, and says so', async () => {
  const t = world({ net: [{ body: list(250) }, { body: { aug: true } }] });
  assert.equal(await t.d.refreshItemInfo(), true);
  const fetches = t.log.filter((l) => l[0] === 'fetch');
  assert.deepEqual(fetches, [['fetch', 'https://src.test/all.json', { headers: { 'User-Agent': 'PoE2Trailguide/1.2.3' } }], ['fetch', 'https://src.test/aug.json', { headers: { 'User-Agent': 'PoE2Trailguide/1.2.3' } }]]);
  assert.equal(t.text(USERFILE), JSON.stringify(list(250))); // compact, one line
  assert.deepEqual(t.compactCalls[0][1], { aug: true });
  assert.deepEqual(t.log.filter((l) => l[0] === 'mkdir'), [['mkdir', USER, { recursive: true }]]);
});

test('refresh: the time is marked before anything is fetched, so a failed try is not repeated until next month', async () => {
  const t = world({ net: [{ status: 500 }] });
  assert.equal(await t.d.refreshItemInfo(), false);
  assert.equal(t.text(STAMP), String(NOW));
  const order = t.log.map((l) => l[0] + (l[1] && l[0] === 'write' ? ':' + path.basename(l[1]) : ''));
  assert.ok(order.indexOf('write:item-info.at') < order.indexOf('fetch'));
  t.log.length = 0;
  assert.equal(await t.d.refreshItemInfo(), false); // too soon
  assert.deepEqual(t.log.filter((l) => l[0] === 'fetch'), []);
});

test('refresh: at most once in 30 days: a mark of 30 days ago or older allows it, a younger one does not; a mark that is not a number allows it', async () => {
  const check = async (stampText) => { const t = world({ files: { [STAMP]: stampText }, net: [{ body: list(250) }, { body: {} }] }); return t.d.refreshItemInfo(); };
  assert.equal(await check(String(NOW - 1000)), false);
  assert.equal(await check(String(NOW - 29 * DAY)), false);
  assert.equal(await check(String(NOW - 30 * DAY + 1)), false);
  assert.equal(await check(String(NOW - 30 * DAY)), true);
  assert.equal(await check(String(NOW - 31 * DAY)), true);
  assert.equal(await check('oops'), true);
  assert.equal(await check(''), true); // an empty mark reads as 0, which is long ago
});

test('refresh: a failed answer, a network error, a list that is too short, or a bad JSON all answer false and keep the old list', async () => {
  const old = { [USERFILE]: '{"keep":1}' };
  for (const net of [[{ status: 500 }], [{ throws: 'offline' }], [{ body: list(199) }, { body: {} }], [{ body: list(0) }], [{ badJson: true }]]) {
    const t = world({ files: { ...old }, net });
    assert.equal(await t.d.refreshItemInfo(), false, JSON.stringify(net[0]));
    assert.equal(t.text(USERFILE), '{"keep":1}');
  }
  const exact = world({ net: [{ body: list(200) }, { body: {} }] });
  assert.equal(await exact.d.refreshItemInfo(), true); // 200 is enough
});

test('refresh: without the augments list the cards are still made, just without socket effects', async () => {
  for (const second of [{ status: 404 }, { throws: 'offline' }, { badJson: true }]) {
    const t = world({ net: [{ body: list(250) }, second] });
    assert.equal(await t.d.refreshItemInfo(), true);
    assert.equal(t.compactCalls[0][1], null);
  }
});

test('refresh: a disk that refuses the mark or the list answers false', async () => {
  assert.equal(await world({ net: [{ body: list(250) }], failMkdir: true }).d.refreshItemInfo(), false);
  const w = world({ net: [{ body: list(250) }], failWrite: true });
  assert.equal(await w.d.refreshItemInfo(), false);
  assert.equal(w.log.some((l) => l[0] === 'fetch'), false); // marked first: a refusal stops it before any download
});

test('refresh: the game-data module is loaded only when a download is really going to happen', async () => {
  let loaded = 0;
  const t = world({ files: { [STAMP]: String(NOW - 1000) }, iteminfo: () => { loaded++; return {}; } });
  assert.equal(await t.d.refreshItemInfo(), false);
  assert.equal(loaded, 0);
  const missing = world({ iteminfo: () => { throw new Error('no module'); } });
  assert.equal(await missing.d.refreshItemInfo(), false); // and a module that cannot be loaded is just a failed try
  assert.equal(missing.text(STAMP), String(NOW));
});

test('refresh: the clock is read at the time of the check and the mark', async () => {
  const t = world({ net: [{ body: list(250) }, { body: {} }, { body: list(250) }, { body: {} }], now: NOW });
  await t.d.refreshItemInfo();
  t.w.now = NOW + 31 * DAY;
  t.disk.delete(USERFILE);
  assert.equal(await t.d.refreshItemInfo(), true);
  assert.equal(t.text(STAMP), String(NOW + 31 * DAY));
});

test('with no network or clock handed in it uses the real ones', async () => {
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (u) => { calls.push(u); return { ok: false, status: 500 }; };
  try {
    const t = createDataFiles({ fs: { readFileSync() { throw new Error('none'); }, mkdirSync() {}, writeFileSync() {}, statSync() { throw new Error('none'); }, unlinkSync() {} }, path, userDir: () => USER, bundledDir: () => APP, iteminfo: () => ({ SOURCE: 'https://src.test/a', AUGMENTS: 'x', compact: () => ({}) }), version: '1' });
    assert.equal(await t.refreshItemInfo(), false);
    assert.deepEqual(calls, ['https://src.test/a']);
    // a mark from over a month ago, by the real clock, lets it ask again
    calls.length = 0;
    const old = createDataFiles({ fs: { readFileSync() { return String(Date.now() - 31 * DAY); }, mkdirSync() {}, writeFileSync() {}, statSync() { throw new Error('none'); }, unlinkSync() {} }, path, userDir: () => USER, bundledDir: () => APP, iteminfo: () => ({ SOURCE: 'https://src.test/b', AUGMENTS: 'x', compact: () => ({}) }), version: '1' });
    await old.refreshItemInfo();
    assert.deepEqual(calls, ['https://src.test/b']);
  } finally { globalThis.fetch = realFetch; }
});
