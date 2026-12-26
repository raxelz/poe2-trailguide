// renderer/boot.js: what starts when the page opens, and which object follows which event of the game log.
// The objects and the connection to the game are fakes that write down every call; the list of calls (for each event, with the character being followed
// and not) is kept as a golden file. It was first made from the code as it stood in app.js, so a change here shows up as a change in who hears what.
const test = require('node:test');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const golden = require('./golden');

const EVENTS = {
  onZone: [{ zone: 'The Riverbank', catchup: false, time: 5 }, { zone: 'Clearfell', catchup: true, time: 6 }],
  onKey: [{ k: 1 }], onNoKey: [{ k: 2 }], onPassive: [{ off: false }, { off: true }],
  onSay: [{ who: 'A', text: 'hi', time: 1 }], onCrystals: [{ n: 3 }], onReward: [{ who: 'B', text: 'r', time: 2 }, { text: 'r' }],
  onArea: [{ id: 'a1', catchup: false }, { id: 'a2', catchup: true }], onNamed: [{ name: 'N' }, { name: 'N', time: '2026/01/01 10:00:00' }], onLevel: [{ name: 'L', level: 5 }],
  onLogStatus: [{ ok: true, path: 'p' }], onRouteStep: [{ s: 1 }], onCollapsed: [{ on: true, kind: 'timer', compact: true }, { on: false }],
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
