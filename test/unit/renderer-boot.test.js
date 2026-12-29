// renderer/boot.js: what starts when the page opens, and which object follows which event of the game log.
// The objects and the connection to the game are fakes that write down every call; the list of calls (for each event, with the character being followed
// and not) is kept as a golden file. It was first made from the code as it stood in app.js, so a change here shows up as a change in who hears what.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const golden = require('./golden');

const EVENTS = {
  onZone: [{ zone: 'The Riverbank', catchup: false, time: 5 }, { zone: 'Clearfell', catchup: true, time: 6 }],
  onKey: [{ k: 1 }], onNoKey: [{ k: 2 }], onPassive: [{ off: false }, { off: true }],
  onSay: [{ who: 'A', text: 'hi', time: 1 }], onCrystals: [{ n: 3 }], onReward: [{ who: 'B', text: 'r', time: 2 }, { text: 'r' }],
  onArea: [{ id: 'a1', catchup: false }, { id: 'a2', catchup: true }], onNamed: [{ name: 'N' }, { name: 'N', time: '2026/01/01 10:00:00' }], onLevel: [{ name: 'L', level: 5 }],
  onLogStatus: [{ ok: true, path: 'p' }], onPortfolioAdd: ['Item Class: Currency'], onRouteStep: [{ s: 1 }], onCollapsed: [{ on: true, kind: 'timer', compact: true }, { on: false }],
};
const CATCHUPS = {
  'level, area and zone': { status: { ok: true }, level: { name: 'X', level: 3 }, area: { id: 'z' }, zone: { zone: 'Z', time: 1 } },
  'a name and a fresh log': { name: 'Y', fresh: true, zone: { zone: 'Q', time: 2 } },
  'a fresh log': { fresh: true },
  'nothing': null,
};

async function trace(boot, live, catchup) {
  const log = [];
  const rec = (name) => new Proxy(function () {}, {
    get: (_, k) => (k === 'then' ? undefined : rec(name + '.' + String(k))),
    set: (_, k, v) => { log.push(`${name}.${String(k)} = ${JSON.stringify(v)}`); return true; },
    apply: (_, __, args) => { log.push(`${name}(${args.map((a) => (typeof a === 'function' ? 'fn' : JSON.stringify(a))).join(', ')})`); return name.endsWith('.live') ? live : name.endsWith('.mapNow') ? true : rec(name + '()'); },
  });
  const handlers = [];
  const api = new Proxy({}, { get: (_, k) => {
    if (/^on[A-Z]/.test(k)) return (fn) => { handlers.push([k, fn]); };
    if (k === 'logCatchup') return async () => catchup;
    if (k === 'logScan') return () => Promise.resolve([{ ev: 1 }]);
    if (k === 'isCollapsed') return async () => ({ on: true, kind: 'orb' });
    return async () => ({});
  } });
  const peers = new Proxy({}, { get: (_, k) => rec('peers.' + String(k)) });
  globalThis.document = { body: { classList: { toggle: (...a) => log.push('body.toggle' + JSON.stringify(a)) } }, hidden: false, querySelector: () => null };
  globalThis.localStorage = { getItem: () => null, setItem() {} };
  await boot({ api, peers });
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)); // the log scan answers in the background
  log.push('listens to: ' + handlers.map((h) => h[0]).join(', '));
  for (const [event, list] of Object.entries(EVENTS)) for (const d of list) for (const [k, fn] of handlers) if (k === event) { log.push('>> ' + event + ' ' + JSON.stringify(d)); fn(d); }
  return log;
}

test('boot starts the objects and connects each event of the game log to the objects that follow it', async () => {
  const { boot } = await import(pathToFileURL(path.join(__dirname, '..', '..', 'renderer', 'boot.js')).href);
  const all = {};
  for (const live of [true, false]) for (const [label, cu] of Object.entries(CATCHUPS)) all[`${live ? 'following' : 'not following'} a character, log catch-up: ${label}`] = await trace(boot, live, cu);
  golden('renderer-boot', all);
});

test('while the look through the log runs in slices, what the game says waits and is handed over in the order it came, once it is done', async () => {
  const { boot } = await import(pathToFileURL(path.join(__dirname, '..', '..', 'renderer', 'boot.js')).href);
  const log = [], handlers = {};
  let finish;
  const calls = (name) => new Proxy(function () {}, { get: (_, k) => (k === 'then' ? undefined : calls(name + '.' + String(k))), set: () => true, apply: (_, __, args) => { log.push(name + '(' + args.map((a) => JSON.stringify(a)).join(', ') + ')'); return name.endsWith('.live') ? true : calls(name + '()'); } });
  const api = new Proxy({}, { get: (_, k) => {
    if (/^on[A-Z]/.test(k)) return (fn) => { (handlers[k] = handlers[k] || []).push(fn); };
    if (k === 'logCatchup') return async () => null;
    if (k === 'logScan') return async () => [{ ev: 1 }];
    if (k === 'isCollapsed') return async () => ({ on: false });
    return async () => ({});
  } });
  const peers = new Proxy({}, { get: (_, k) => (k === 'Campaign'
    ? new Proxy(calls('Campaign'), { get: (t, key) => (key === 'replayInTurns' ? (ev) => { log.push('replay starts'); return new Promise((r) => { finish = () => { log.push('replay done'); r(); }; }); } : t[key]) })
    : calls('peers.' + String(k))) });
  globalThis.document = { body: { classList: { toggle() {} } }, hidden: false, querySelector: () => null };
  globalThis.localStorage = { getItem: () => null, setItem() {} };
  await boot({ api, peers });
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  assert.ok(finish, 'the replay did not start');
  const fire = (event, d) => handlers[event].forEach((fn) => fn(d));
  const before = log.length;
  fire('onZone', { zone: 'Clearfell', catchup: false }); fire('onSay', { who: 'A', text: 'hi', time: 1 }); fire('onZone', { zone: 'Mud Burrow', catchup: false });
  assert.deepEqual(log.slice(before), [], 'the game was heard while the replay was running: ' + JSON.stringify(log.slice(before)));
  finish();
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  const after = log.slice(before);
  assert.equal(after[0], 'replay done');
  const zones = after.filter((l) => /^peers\.Chars\.onZone\(/.test(l));
  assert.deepEqual(zones, ['peers.Chars.onZone("Clearfell", false)', 'peers.Chars.onZone("Mud Burrow", false)']); // in the order they came
  assert.ok(after.indexOf('peers.Chars.onZone("Clearfell", false)') < after.findIndex((l) => /^Campaign\.onSay/.test(l)) && after.findIndex((l) => /^Campaign\.onSay/.test(l)) < after.indexOf('peers.Chars.onZone("Mud Burrow", false)'), 'not in the order they came: ' + JSON.stringify(after));
  fire('onZone', { zone: 'Later', catchup: false });
  assert.ok(log.includes('peers.Chars.onZone("Later", false)'), 'after the replay the game is heard at once again');
});

test('boot also starts when window.api is the frozen object the preload makes (a proxy in front of it must not break the page)', async () => {
  const { boot } = await import(pathToFileURL(path.join(__dirname, '..', '..', 'renderer', 'boot.js')).href);
  const heard = [];
  const answers = { logCatchup: async () => null, logScan: async () => [], isCollapsed: async () => ({ on: false, compact: true }) };
  // every function of the real window.api (the list is the preload's), frozen like the one contextBridge hands the page
  const api = Object.freeze(Object.fromEntries(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'snapshots', 'unit', 'ipc-window-api.json'), 'utf8')).map((n) => [n,
    /^on[A-Z]/.test(n) ? Object.freeze((fn) => { heard.push(n); return fn; }) : Object.freeze(answers[n] || (async () => ({})))])));
  const calls = (name) => new Proxy(function () {}, { get: (_, k) => (k === 'then' ? undefined : calls(name + '.' + String(k))), set: () => true, apply: () => (name.endsWith('.live') ? true : calls(name + '()')) });
  const peers = new Proxy({}, { get: (_, k) => calls('peers.' + String(k)) });
  globalThis.document = { body: { classList: { toggle() {} } }, hidden: false, querySelector: () => null };
  globalThis.localStorage = { getItem: () => null, setItem() {} };
  await boot({ api, peers });
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  assert.ok(heard.includes('onCollapsed') && heard.includes('onPortfolioAdd'), 'boot stopped before it had connected everything: ' + heard.join(', '));
});
