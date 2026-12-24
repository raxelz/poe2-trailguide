// main.js in plain Node with a fake electron (test/unit/helpers/load-main.js): its ipc handlers, what the log gives and how poe.ninja answers are cached
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const loadMain = require('./helpers/load-main.js');
const golden = require('./golden.js');
const pkg = require('../../package.json');

const FIX = path.join(__dirname, '..', 'fixtures');
const sansVersion = (o) => JSON.parse(JSON.stringify(o, (k, v) => (v === pkg.version ? '<version>' : v)));

test('the ipc channels main.js listens on (the page has to ask for these)', async () => {
  const m = await loadMain();
  golden('main-ipc-channels', m.channels);
});

test('settings: the defaults, and what a change does', async () => {
  const m = await loadMain();
  const first = await m.invoke('settings:get');
  const after = await m.invoke('settings:set', { league: 'Other League', opacity: 0.5 });
  const again = await m.invoke('settings:get');
  golden('main-settings', { first: sansVersion(first), after: sansVersion(after), again: sansVersion(again), saved: fs.existsSync(path.join(m.userData, 'settings.json')) });
});

test('data:get reads the shipped data, and only by a plain name', async () => {
  const m = await loadMain();
  const levels = await m.invoke('data:get', 'levels');
  assert.deepEqual(levels, JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'levels.json'), 'utf8')));
  assert.equal(await m.invoke('data:get', '../package'), null);
  assert.equal(await m.invoke('data:get', 'no-such-file'), null);
});

test('log:scan turns the lines of Client.txt into the events the page gets', async () => {
  const m = await loadMain();
  const log = path.join(m.userData, 'Client.txt');
  fs.copyFileSync(path.join(FIX, 'log', 'Client.txt'), log);
  await m.invoke('settings:set', { logPath: log });
  golden('main-log-scan', await m.invoke('log:scan'));
});

test('log:areas lists the area loads since the campaign start', async () => {
  const m = await loadMain();
  const log = path.join(m.userData, 'Client.txt');
  fs.copyFileSync(path.join(FIX, 'log', 'Client.txt'), log);
  await m.invoke('settings:set', { logPath: log });
  golden('main-log-areas', { all: await m.invoke('log:areas'), since: await m.invoke('log:areas', '2026/12/24 10:00:30') });
});

test('poe.ninja answers are kept for a day, and a refresh button is held back for 15 minutes', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls++; return { ok: true, status: 200, headers: { get: () => 'etag-1' }, json: async () => ({ n: calls }) }; };
  const m = await loadMain({ fetchImpl });
  const realNow = Date.now; let t = realNow();
  Date.now = () => t;
  try {
    const first = await m.invoke('ninja:get', '/x');
    const second = await m.invoke('ninja:get', '/x');
    t += 10 * 60e3; const forcedSoon = await m.invoke('ninja:get', '/x', true);
    t += 10 * 60e3; const forcedLater = await m.invoke('ninja:get', '/x', true);
    t += 25 * 3600e3; const nextDay = await m.invoke('ninja:get', '/x');
    golden('main-ninja-cache', { calls, answers: [first, second, forcedSoon, forcedLater, nextDay].map((a) => ({ ok: a.ok, cached: !!a.cached, n: a.data && a.data.n })) });
  } finally { Date.now = realNow; m.restore(); }
});

test('poe.ninja being down: the old answer is kept, and with nothing kept the error is said', async () => {
  const m = await loadMain({ fetchImpl: async () => ({ ok: false, status: 503, headers: { get: () => null }, json: async () => ({}) }) });
  try { assert.deepEqual(await m.invoke('ninja:get', '/y'), { ok: false, error: 'poe.ninja HTTP 503' }); } finally { m.restore(); }
});
