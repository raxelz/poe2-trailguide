// Loads main.js in plain Node, with a fake `electron`, so that its ipc handlers can be called and what they do looked at.
// The window never opens (app.whenReady() never comes), so only what main.js does when it is loaded and what its handlers do runs.
const Module = require('module');
const fs = require('fs');
const os = require('os');
const path = require('path');

// with: the named things as given, anything else as `anything`
const with_ = (known) => new Proxy(known, { get: (t, k) => (k in t ? t[k] : anything()) });

// main.js sets timers that would keep the test process alive (the update check every 6 hours…): none of them is allowed to
// (the wait below needs a timer that does keep the process alive, or node sees an empty event loop and cancels the test)
const realSetTimeout = globalThis.setTimeout;
for (const name of ['setTimeout', 'setInterval']) { const real = globalThis[name]; globalThis[name] = (...a) => { const t = real(...a); if (t && t.unref) t.unref(); return t; }; }

// nor may it watch folders for real (the Downloads folder, the log file)
require('fs').watch = () => ({ close() {}, on() { return this; }, unref() {} });
require('fs').watchFile = () => {};
require('fs').unwatchFile = () => {};

// anything: a function that can be called, read from and built, and gives itself back
const anything = () => {
  const f = function () { return proxy; };
  const proxy = new Proxy(f, { get: (_, k) => (k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : proxy), apply: () => proxy, construct: () => proxy });
  return proxy;
};

// ready: run what main.js does when electron says it is ready (settings are only read then), with the windows faked
module.exports = async function loadMain({ userData = fs.mkdtempSync(path.join(os.tmpdir(), 'trailguide-main-')), fetchImpl, ready = true } = {}) {
  const handlers = new Map(), listeners = new Map(), sent = [];
  const electron = new Proxy({}, { get: (_, k) => {
    if (k === 'app') return with_({
      getPath: (n) => (n === 'userData' ? userData : path.join(userData, n)),
      getName: () => 'PoE2 Trailguide', getVersion: () => '0.0.0-test', isPackaged: false,
      requestSingleInstanceLock: () => true, whenReady: () => (ready ? Promise.resolve() : new Promise(() => {})), on() {}, once() {}, quit() {}, exit() {},
      commandLine: { appendSwitch() {} }, setAppUserModelId() {}, disableHardwareAcceleration() {},
    });
    if (k === 'ipcMain') return { handle: (ch, fn) => handlers.set(ch, fn), on: (ch, fn) => listeners.set(ch, fn), removeHandler() {}, once() {} };
    if (k === 'protocol') return { registerSchemesAsPrivileged() {}, handle() {}, registerFileProtocol() {} };
    if (k === 'screen') return { getPrimaryDisplay: () => ({ workArea: { x: 0, y: 0, width: 1920, height: 1080 }, bounds: { x: 0, y: 0, width: 1920, height: 1080 } }), getAllDisplays: () => [] , on() {} };
    if (k === 'clipboard') return { writeText() {}, readText: () => '' };
    if (k === 'net') return { fetch: fetchImpl || (() => Promise.reject(new Error('no network in the tests'))) };
    return anything();
  } });
  const real = Module._load;
  Module._load = function (request, ...rest) { return request === 'electron' ? electron : real.call(this, request, ...rest); };
  const file = require.resolve('../../../main.js');
  delete require.cache[file];
  const realFetch = globalThis.fetch;
  if (fetchImpl) globalThis.fetch = fetchImpl;
  try { require(file); await new Promise((r) => realSetTimeout(r, 50)); } finally { Module._load = real; }
  return {
    userData, sent,
    channels: { handle: [...handlers.keys()].sort(), on: [...listeners.keys()].sort() },
    invoke: (ch, ...a) => { const fn = handlers.get(ch); if (!fn) throw new Error('no handler ' + ch); return fn({ sender: { send: (c, d) => sent.push([c, d]) } }, ...a); },
    restore: () => { globalThis.fetch = realFetch; },
  };
};
