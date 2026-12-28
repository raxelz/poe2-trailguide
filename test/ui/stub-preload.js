// The preload of the UI tests: it replaces what preload.js gives the page (window.api) with a fake that answers from test/fixtures, and
// freezes the clock and the dice, so that the same steps always draw the same page.
//   window.__emit('zone', payload)  → what main.js would send to the page (the log lines, the timer…)
//   window.__calls                  → every call the page made to window.api: [[name, ...args]]
const fs = require('fs');
const path = require('path');

const FIX = path.join(__dirname, '..', 'fixtures');
// a scenario can ask for the data the app really ships (data/) instead of the pinned copy in test/fixtures/data
const DATA = process.argv.includes('--tg-data=real') ? path.join(__dirname, '..', '..', 'data') : path.join(FIX, 'data');
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const settings = readJson(path.join(FIX, 'settings.json')) || {};
const ninjaDir = path.join(FIX, 'ninja');
const NINJA = Object.fromEntries(fs.readdirSync(ninjaDir).map((f) => [f, readJson(path.join(ninjaDir, f))]));

// ── a clock that stands still and dice that roll the same ──
const NOW = Date.parse('2026-12-24T12:00:00Z');
const RealDate = Date;
// the same time zone and language on every machine, or "updated 9:00 PM" depends on where the tests run
class FrozenDate extends RealDate {
  constructor(...a) { if (a.length) super(...a); else super(NOW); }
  static now() { return NOW; }
}
for (const m of ['Hours', 'Minutes', 'Seconds', 'Milliseconds', 'Date', 'Day', 'Month', 'FullYear']) FrozenDate.prototype['get' + m] = RealDate.prototype['getUTC' + m];
FrozenDate.prototype.getTimezoneOffset = () => 0;
for (const m of ['toLocaleTimeString', 'toLocaleDateString', 'toLocaleString']) { const real = RealDate.prototype[m]; FrozenDate.prototype[m] = function (loc, o) { return real.call(this, loc || 'en-US', { timeZone: 'UTC', ...o }); }; }
window.Date = FrozenDate;
let seed = 123456789;
Math.random = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

// the first-run tour would cover every other scenario: it is done, except where a scenario asks for it
if (!process.argv.includes('--tg-tour')) window.localStorage.setItem('tour', '"done"');

// ── the fake api ──
const handlers = {}; // channel → [fn]
const calls = [];
window.__calls = calls;
window.__emit = (ch, d) => (handlers[ch] || []).forEach((fn) => fn(d));
// onZone → 'zone', onLogStatus → 'log-status' (the names are only used to match the page's listeners with __emit)
const channelOf = (k) => k.slice(2).replace(/^[A-Z]/, (c) => c.toLowerCase()).replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());

const answers = {
  getSettings: () => settings,
  setSettings: () => settings,
  data: (name) => readJson(path.join(DATA, name + '.json')),
  ninja: (rel) => (rel === '/leagues'
    ? { ok: true, data: [{ id: 'Test League', name: 'Test League' }] }
    : { ok: true, at: NOW, data: NINJA['overview.json'] }),
  isCollapsed: () => false,
  logAreas: () => [],
  logScan: () => [],
  logCatchup: () => ({ status: 'off' }),
  builds: () => ({ dir: '', builds: [] }),
  buildDownloads: () => [],
  updateGet: () => null,
  priceLeague: () => 'Test League',
  alertList: () => [],
  hotkeyStatus: () => ({}),
};
// the page may add its own answers for one test: window.__answer('name', value)
window.__answer = (name, v) => { answers[name] = typeof v === 'function' ? v : () => v; };

window.api = new Proxy({}, {
  get: (_, k) => {
    if (typeof k !== 'string') return undefined;
    if (/^on[A-Z]/.test(k)) return (fn) => { (handlers[channelOf(k)] ||= []).push(fn); };
    return (...args) => { calls.push([k, ...args]); const a = answers[k]; return Promise.resolve(a ? a(...args) : null); };
  },
});

// nothing moves while the page is drawn for the snapshot
window.addEventListener('DOMContentLoaded', () => {
  const st = document.createElement('style');
  st.textContent = '*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }';
  document.head.append(st);
});
