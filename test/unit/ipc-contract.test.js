// The page and main.js only meet at window.api (preload.js). These checks keep the three in step:
//  - every channel the preload asks on has a handler in the main process,
//  - every window.api.xxx the renderer calls exists in the preload,
// and the whole list is kept, so adding or removing a channel is something you see in a diff.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const golden = require('./golden.js');

const ROOT = path.join(__dirname, '..', '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const all = (re, text) => [...text.matchAll(re)].map((m) => m[1]);
const uniq = (a) => [...new Set(a)].sort();

const preload = read('preload.js');
const mainSources = ['main.js', 'pricecheck.js', 'alerts.js'].map(read).join('\n');
const rendererSources = fs.readdirSync(path.join(ROOT, 'renderer')).filter((f) => f.endsWith('.js')).map((f) => [f, read('renderer/' + f)]);

test('the preload: what it asks main for, and what main may send it', () => {
  const asks = uniq(all(/ipcRenderer\.(?:invoke|send)\('([^']+)'/g, preload));
  const listens = uniq(all(/\bon\('([^']+)'\)/g, preload));
  golden('ipc-preload-channels', { asks, listens });
});

test('every channel the preload asks on has a handler in the main process', () => {
  const asks = uniq(all(/ipcRenderer\.(?:invoke|send)\('([^']+)'/g, preload));
  // pricecheck.js and alerts.js register with ipcMain.handle('x'...; main/ipc.js hands its channels to local handle('x'... / on('x'... helpers
  const handled = new Set([...all(/ipcMain\.(?:handle|on)\('([^']+)'/g, mainSources), ...all(/^\s*(?:handle|on)\('([^']+)'/gm, read('main/ipc.js'))]);
  assert.deepEqual(asks.filter((c) => !handled.has(c)), []);
});

test('everything the renderer calls on window.api is in the preload', () => {
  const exposed = new Set(all(/^\s{2}(\w+):/gm, preload.slice(preload.indexOf('exposeInMainWorld'))));
  const missing = [];
  for (const [file, text] of rendererSources) {
    for (const name of new Set(all(/window\.api\.(\w+)/g, text))) if (!exposed.has(name)) missing.push(`${file}: ${name}`);
  }
  assert.deepEqual(missing, []);
});

test('the methods of window.api', () => {
  golden('ipc-window-api', uniq(all(/^\s{2}(\w+):/gm, preload.slice(preload.indexOf('exposeInMainWorld')))));
});
