// main/ninja.js on its own: poe.ninja's answers kept for a day, asked politely, kept on disk. (The same behaviour through the ipc channel is in main-process.test.js.)
const test = require('node:test');
const assert = require('node:assert/strict');
const { createNinjaCache, prune, MAX_ENTRIES } = require('../../main/ninja.js');

const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;

// a clock, a network, a disk and a timer that the test controls
function setup({ files = {}, base = 'https://ninja.test/api/', respond } = {}) {
  const env = { t: 1_000_000_000_000, calls: [], writes: [], dirs: [], timers: [], files: { ...files } };
  env.respond = respond || (() => ({ status: 200, ok: true, etag: 'e1', body: { n: env.calls.length } }));
  const fetch = async (url, init) => {
    env.calls.push({ url, headers: init.headers });
    const r = await env.respond(url, init);
    return { status: r.status, ok: r.ok, headers: { get: (h) => (h === 'etag' ? r.etag ?? null : null) }, json: async () => r.body };
  };
  const fs = {
    readFileSync: (f) => { if (!(f in env.files)) throw new Error('ENOENT'); return env.files[f]; },
    mkdirSync: (d, o) => { env.dirs.push([d, o]); },
    writeFileSync: (f, text) => { env.files[f] = text; env.writes.push(f); },
  };
  const later = (fn, ms) => { const timer = { fn, ms, cleared: false }; env.timers.push(timer); return timer; };
  const realClear = globalThis.clearTimeout;
  globalThis.clearTimeout = (timer) => { if (timer && typeof timer === 'object' && 'cleared' in timer) timer.cleared = true; else realClear(timer); };
  env.cache = createNinjaCache({ file: () => 'cache.json', base: () => base, version: '9.9.9', fetch, now: () => env.t, later, fs });
  env.flush = () => { for (const timer of env.timers) if (!timer.cleared) { timer.cleared = true; timer.fn(); } };
  env.restore = () => { globalThis.clearTimeout = realClear; };
  return env;
}
const withEnv = (opts, fn) => async () => { const env = setup(opts); try { await fn(env); } finally { env.restore(); } };

test('the first ask goes to the server, with a polite header, at base + path', withEnv({}, async (env) => {
  const a = await env.cache.get('/x?y=1');
  assert.equal(env.calls.length, 1);
  assert.equal(env.calls[0].url, 'https://ninja.test/api/x?y=1'); // the slash at the end of the base is not doubled
  assert.deepEqual(env.calls[0].headers, { 'User-Agent': 'PoE2Trailguide/9.9.9', Accept: 'application/json' });
  assert.deepEqual(a, { ok: true, data: { n: 1 }, at: env.t });
}));

test('an answer is kept for a day; a refresh button waits 15 minutes', withEnv({}, async (env) => {
  await env.cache.get('/x');
  env.t += 23 * HOUR; assert.equal((await env.cache.get('/x')).cached, true);
  env.t += 2 * HOUR; // 25 h: older than a day
  const again = await env.cache.get('/x');
  assert.equal(again.cached, undefined);
  assert.equal(env.calls.length, 2);
  env.t += 14 * MIN; assert.equal((await env.cache.get('/x', true)).cached, true); // forced, but under 15 minutes
  env.t += 2 * MIN; assert.equal((await env.cache.get('/x', true)).cached, undefined); // forced, over 15 minutes
  assert.equal(env.calls.length, 3);
}));

test('exactly 24 hours (or 15 minutes) old counts as old', withEnv({}, async (env) => {
  await env.cache.get('/x');
  env.t += 15 * MIN; assert.equal((await env.cache.get('/x', true)).cached, undefined);
  env.t += DAY; assert.equal((await env.cache.get('/x')).cached, undefined);
  assert.equal(env.calls.length, 3);
}));

test('"has it changed?": the ETag goes back, a 304 keeps the old data and starts a new day', withEnv({}, async (env) => {
  await env.cache.get('/x');
  env.respond = () => ({ status: 304, ok: false });
  env.t += 25 * HOUR;
  const a = await env.cache.get('/x');
  assert.equal(env.calls[1].headers['If-None-Match'], 'e1');
  assert.deepEqual(a, { ok: true, data: { n: 1 }, cached: true, at: env.t });
  env.t += 23 * HOUR; env.calls.length = 0;
  assert.equal((await env.cache.get('/x')).cached, true); // the 304 renewed it
  assert.equal(env.calls.length, 0);
}));

test('no ETag header is sent when the server gave none', withEnv({ respond: () => ({ status: 200, ok: true, body: { n: 1 } }) }, async (env) => {
  await env.cache.get('/x');
  env.t += 2 * DAY; await env.cache.get('/x');
  assert.equal('If-None-Match' in env.calls[1].headers, false);
}));

test('server or network trouble: the old answer is kept (and said to be stale); with none, the error', withEnv({}, async (env) => {
  const nothing = await env.cache.get('/never');
  assert.equal(nothing.ok, true); // (this one succeeded, so there is something to lose below)
  env.respond = () => ({ status: 503, ok: false });
  env.t += 2 * DAY;
  assert.deepEqual(await env.cache.get('/never'), { ok: true, data: { n: 1 }, cached: true, stale: true, at: env.t - 2 * DAY });
  assert.deepEqual(await env.cache.get('/other'), { ok: false, error: 'poe.ninja HTTP 503' });
  env.respond = () => { throw new Error('socket hang up'); };
  assert.deepEqual(await env.cache.get('/other'), { ok: false, error: 'socket hang up' });
  env.t += 2 * DAY;
  assert.equal((await env.cache.get('/never')).stale, true);
}));

test('two asks for the same address at once make one request', withEnv({}, async (env) => {
  let release; const gate = new Promise((r) => { release = r; });
  env.respond = async () => { await gate; return { status: 200, ok: true, etag: 'e', body: { n: 7 } }; };
  const a = env.cache.get('/x'), b = env.cache.get('/x'), c = env.cache.get('/y');
  release();
  const [ra, rb, rc] = await Promise.all([a, b, c]);
  assert.equal(env.calls.length, 2); // /x once, /y once
  assert.deepEqual(ra, rb);
  assert.deepEqual(rc.data, { n: 7 });
  env.respond = () => ({ status: 200, ok: true, body: { n: 8 } });
  env.t += 2 * DAY; assert.equal((await env.cache.get('/x')).data.n, 8); // the finished request is no longer "in flight"
}));

test('what was asked is written to disk 3 seconds later, once for a burst', withEnv({}, async (env) => {
  await env.cache.get('/a'); await env.cache.get('/b');
  assert.equal(env.writes.length, 0);
  assert.deepEqual(env.timers.map((x) => x.ms), [3000, 3000]);
  assert.equal(env.timers[0].cleared, true); // the second ask took the first one's place
  env.flush();
  assert.equal(env.writes.length, 1);
  assert.deepEqual(env.dirs, [['.', { recursive: true }]]); // the folder is made first (path.dirname of 'cache.json')
  assert.deepEqual(Object.keys(JSON.parse(env.files['cache.json'])), ['https://ninja.test/api/a', 'https://ninja.test/api/b']);
}));

test('a 304 is written to disk too', withEnv({}, async (env) => {
  await env.cache.get('/x'); env.flush(); env.writes.length = 0;
  env.respond = () => ({ status: 304, ok: false }); env.t += 2 * DAY;
  await env.cache.get('/x'); env.flush();
  assert.equal(env.writes.length, 1);
  assert.equal(JSON.parse(env.files['cache.json'])['https://ninja.test/api/x'].at, env.t);
}));

test('after a restart the kept answers are used without asking; old or empty ones are dropped', async () => {
  const t = 1_000_000_000_000;
  const files = { 'cache.json': JSON.stringify({
    'https://ninja.test/api/fresh': { at: t - 6 * DAY, etag: 'f', data: { n: 'fresh' } },
    'https://ninja.test/api/ancient': { at: t - 8 * DAY, etag: 'a', data: { n: 'ancient' } },
    'https://ninja.test/api/empty': { at: t, etag: 'e', data: null },
    'https://ninja.test/api/junk': null,
  }) };
  const env = setup({ files }); env.t = t;
  try {
    // 6 days old is under the week it is kept, but over the day it is trusted: it is asked "has it changed?" with its ETag
    env.respond = () => ({ status: 304, ok: false });
    const fresh = await env.cache.get('/fresh');
    assert.deepEqual(env.calls[0].headers['If-None-Match'], 'f');
    assert.deepEqual(fresh.data, { n: 'fresh' });
    for (const gone of ['/ancient', '/empty', '/junk']) { env.respond = () => ({ status: 503, ok: false }); assert.equal((await env.cache.get(gone)).ok, false, gone); }
  } finally { env.restore(); }
});

test('a missing or broken file on disk is not a problem', async () => {
  for (const files of [{}, { 'cache.json': '{not json' }]) {
    const env = setup({ files });
    try { assert.equal((await env.cache.get('/x')).ok, true); } finally { env.restore(); }
  }
});

test('a disk that cannot be written to is not a problem either', async () => {
  const env = setup();
  const bad = createNinjaCache({ file: () => 'c.json', base: () => 'https://n.test', version: '1', fetch: async () => ({ ok: true, status: 200, headers: { get: () => null }, json: async () => ({}) }),
    now: () => env.t, later: (fn) => fn(), fs: { readFileSync: () => { throw new Error('x'); }, mkdirSync: () => { throw new Error('read-only'); }, writeFileSync: () => { throw new Error('x'); } } });
  try { assert.equal((await bad.get('/x')).ok, true); } finally { env.restore(); }
});

test('the base address is read each time (a setting can change it)', async () => {
  let base = 'https://one.test';
  const urls = [];
  const c = createNinjaCache({ file: () => 'c', base: () => base, version: '1', fetch: async (u) => { urls.push(u); return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({}) }; },
    now: () => 1, later: () => ({}), fs: { readFileSync: () => { throw new Error('none'); }, mkdirSync() {}, writeFileSync() {} } });
  await c.get('/p'); base = 'https://two.test/'; await c.get('/p');
  assert.deepEqual(urls, ['https://one.test/p', 'https://two.test/p']);
});

test('prune drops what is too old, then the oldest until the cap', () => {
  const map = new Map([['old', { at: 0 }], ['a', { at: 900 }], ['b', { at: 950 }], ['c', { at: 990 }]]);
  prune(map, 2, 500, 1000);
  assert.deepEqual([...map.keys()], ['b', 'c']); // 'old' by age, 'a' by the cap of 2 (it was inserted first)
  const exact = new Map([['x', { at: 500 }], ['y', { at: 499 }]]);
  prune(exact, 10, 500, 1000);
  assert.deepEqual([...exact.keys()], ['x']); // exactly maxAge old stays, one more goes
});

test('the cache holds at most MAX_ENTRIES addresses, dropping the oldest', withEnv({}, async (env) => {
  const N = MAX_ENTRIES + 2;
  for (let i = 0; i < N; i++) { await env.cache.get('/p' + i); env.t += 1000; }
  env.calls.length = 0;
  await env.cache.get('/p1'); // the second oldest is pushed out (a cap one higher would still hold it): asked again
  assert.equal(env.calls.length, 1);
  env.calls.length = 0;
  await env.cache.get('/p' + (N - 1)); // still there
  assert.equal(env.calls.length, 0);
}));

test('a portfolio of 150 positions (one history each) and the price lists all stay kept, so opening it again asks for nothing', withEnv({}, async (env) => {
  const urls = []; for (let i = 0; i < 150; i++) urls.push('/exchange/current/details?id=' + i); for (let i = 0; i < 25; i++) urls.push('/list?type=' + i);
  for (const u of urls) await env.cache.get(u);
  env.calls.length = 0;
  for (const u of urls) await env.cache.get(u);
  assert.equal(env.calls.length, 0);
}));

test('an answer that is asked again counts as new, not as the oldest', withEnv({}, async (env) => {
  for (let i = 0; i < MAX_ENTRIES; i++) { await env.cache.get('/p' + i); env.t += 1000; }
  env.t += 2 * DAY; await env.cache.get('/p0'); // asked again: now the newest
  await env.cache.get('/new'); // one over the cap: one has to go, the oldest
  env.calls.length = 0;
  await env.cache.get('/p0');
  assert.equal(env.calls.length, 0);
  await env.cache.get('/p1');
  assert.equal(env.calls.length, 1);
}));

test('a 304 when nothing is kept is not an answer', withEnv({ respond: () => ({ status: 304, ok: false }) }, async (env) => {
  assert.deepEqual(await env.cache.get('/x'), { ok: false, error: 'poe.ninja HTTP 304' });
}));

test('the file is read once, not on every ask', async () => {
  const t = 1_000_000_000_000;
  const entry = (n) => ({ at: t, etag: null, data: { n } });
  const env = setup({ files: { 'cache.json': JSON.stringify({ 'https://ninja.test/api/z': entry('z') }) } });
  try {
    assert.equal((await env.cache.get('/z')).cached, true);
    env.files['cache.json'] = JSON.stringify({ 'https://ninja.test/api/w': entry('w') }); // changed behind its back
    assert.equal((await env.cache.get('/w')).cached, undefined);
  } finally { env.restore(); }
});

test('kept on disk for 7 days, not a millisecond more', async () => {
  const t = 1_000_000_000_000;
  const files = { 'cache.json': JSON.stringify({
    'https://ninja.test/api/inside': { at: t - 7 * DAY + 1, data: { n: 1 } },
    'https://ninja.test/api/edge': { at: t - 7 * DAY, data: { n: 2 } },
  }) };
  const env = setup({ files }); env.t = t;
  try {
    env.respond = () => ({ status: 304, ok: false });
    await env.cache.get('/inside'); await env.cache.get('/edge');
    assert.deepEqual(env.calls.map((c) => 'If-None-Match' in c.headers), [false, false]);
    assert.equal(env.calls.length, 2);
    env.respond = () => ({ status: 500, ok: false });
    env.t = t + 2 * DAY; // too old to trust, so asked again; a failed ask answers from the file only for the one that was loaded
    assert.equal((await env.cache.get('/inside')).stale, true);
    assert.equal((await env.cache.get('/edge')).ok, false);
  } finally { env.restore(); }
});
