// main/ipc.js with a fake ipcMain and fake pieces: which channel calls which piece, and how the page's argument is shaped on the way.
const test = require('node:test');
const assert = require('node:assert/strict');
const { registerIpc } = require('../../main/ipc.js');

function world(over = {}) {
  const calls = [], handlers = {}, kinds = {};
  const rec = (name, ...a) => calls.push([name, ...a]);
  const ipcMain = { handle: (c, f) => { assert.ok(!handlers[c], 'twice: ' + c); handlers[c] = f; kinds[c] = 'handle'; }, on: (c, f) => { assert.ok(!handlers[c], 'twice: ' + c); handlers[c] = f; kinds[c] = 'on'; } };
  const cfgObj = { logPath: 'C:/old.txt', skipVersion: '', opacity: 0.9 };
  let status = null, dialogs = [], currentUpdate = { download: 'https://dl/x.exe' }, windowFound = true, hasWin = true;
  const w = { calls, handlers, kinds, cfgObj, setDialogs: (d) => { dialogs = d; }, setUpdate: (u) => { currentUpdate = u; }, setStatus: (s) => { status = s; }, getStatus: () => status, noWindowFor: () => { windowFound = false; }, noWin: () => { hasWin = false; } };
  const overlay = new Proxy({}, { get: (_t, k) => (...a) => { rec('overlay.' + String(k), ...a); return 'ov-' + String(k); } });
  const win = { hide: () => { rec('win.hide'); return 'hid'; }, minimize: () => { rec('win.minimize'); return 'min'; } };
  const d = {
    updates: { check: (x) => { rec('updates.check', x); return 'chk'; }, get: () => { rec('updates.get'); return 'got'; }, current: () => currentUpdate, install: () => { rec('updates.install'); return 'inst'; }, pageUrl: () => 'https://page' },
    store: { update: (p) => rec('store.update', p) },
    cfg: () => cfgObj, saveSettings: () => rec('save', { ...cfgObj }), version: '1.2.3', defaultHotkeys: { toggle: 'F1' },
    hotkeys: { register: () => { rec('hotkeys.register'); return ['toggle']; }, status: () => { rec('hotkeys.status'); return { toggle: true }; } },
    rebuildTray: () => rec('tray.build'),
    logFiles: { autodetect: () => { rec('logFiles.autodetect'); return 'auto'; } },
    logTail: {
      areas: (p, s) => { rec('logTail.areas', p, s); return ['areas']; }, scan: (p) => { rec('logTail.scan', p); return w.scan(); }, path: () => w.tailPath || '',
      catchup: () => { rec('logTail.catchup'); return w.catchup; }, ready: () => w.ready || Promise.resolve(), start: (p) => { rec('logTail.start', p); return { ok: true, p }; },
    },
    logStatus: { get: () => status, set: (v) => { status = v; } },
    ninja: { get: (r, f) => { rec('ninja.get', r, f); return 'ninja'; } },
    data: { get: (n) => { rec('data.get', n); return 'dg'; }, refreshItemInfo: () => { rec('data.refresh'); return true; }, folder: () => { rec('data.folder'); return 'C:/folder'; } },
    builds: {
      importGiven: async (g, pick) => { rec('builds.importGiven', g); return { picked: await pick() }; }, recentDownloads: () => { rec('builds.recent'); return ['d']; },
      read: async () => { rec('builds.read'); if (w.readFails) throw new Error('boom'); return { dir: 'x', builds: [1], active: [] }; }, // the real one answers later (a promise)
    },
    overlay, win: () => (hasWin ? win : undefined), // the real window is undefined until it is made
    openDialog: async (o) => { rec('dialog', o); return dialogs.shift(); },
    windowOf: (s) => { rec('windowOf', s); return windowFound ? { setAlwaysOnTop: (...a) => rec('setAlwaysOnTop', ...a) } : null; },
    openExternal: (u) => { rec('openExternal', u); return 'oe'; }, openPath: (p) => { rec('openPath', p); return 'op'; }, writeClipboard: (t) => rec('clipboard', t),
    backup: { save: (s) => { rec('backup.save', s); return 'saved'; }, open: () => { rec('backup.open'); return 'opened'; } },
    openEconomy: () => { rec('openEconomy'); return 'eco'; }, reportUrl: () => 'https://report', orbMenu: () => rec('orbMenu'), quit: () => { rec('quit'); },
    ...over,
  };
  w.scan = () => Promise.resolve(['scan']);
  w.call = (channel, ...args) => handlers[channel]({ sender: { id: 7 } }, ...args);
  w.last = () => calls[calls.length - 1];
  registerIpc(ipcMain, d);
  return w;
}

test('the channels, and which of them are one-way messages (on) rather than questions (handle)', () => {
  const w = world();
  const on = Object.keys(w.kinds).filter((c) => w.kinds[c] === 'on').sort();
  assert.deepEqual(on, ['drag:end', 'drag:start', 'hud:push', 'orb:menu', 'waycheck:show', 'waycheck:size', 'win:compact-height', 'win:hot-rect']);
  assert.deepEqual(Object.keys(w.kinds).sort(), [
    'backup:open', 'backup:save', 'builds:downloads', 'builds:get', 'builds:import', 'clip:write', 'data:folder', 'data:get', 'drag:end', 'drag:start', 'hotkeys:status', 'hud:edit', 'hud:hello', 'hud:opacity', 'hud:push', 'hud:reset', 'hud:save', 'hud:set', 'hud:status', 'itemInfo:refresh',
    'log:areas', 'log:autodetect', 'log:battles', 'log:catchup', 'log:pick', 'log:scan', 'log:start', 'ninja:get', 'open', 'orb:menu', 'orb:pin', 'report:open', 'settings:get', 'settings:set',
    'update:check', 'update:download', 'update:get', 'update:install', 'update:page', 'update:skip', 'waycheck:show', 'waycheck:size', 'win:clickthrough', 'win:collapse', 'win:collapsed', 'win:compact',
    'win:compact-height', 'win:economy', 'win:hide', 'win:hot-rect', 'win:minimize', 'win:pin', 'win:quit',
  ]);
});

test('plain hand-offs: the channel calls its piece and answers what it answered', async () => {
  const w = world();
  const cases = [
    ['update:check', [], 'chk', ['updates.check', true]], // the page's check always asks for a fresh answer
    ['update:get', [], 'got', ['updates.get']],
    ['backup:save', [{ a: '1' }], 'saved', ['backup.save', { a: '1' }]],
    ['backup:open', [], 'opened', ['backup.open']],
    ['update:install', [], 'inst', ['updates.install']],
    ['log:autodetect', [], 'auto', ['logFiles.autodetect']],
    ['hotkeys:status', [], { toggle: true }, ['hotkeys.status']],
    ['ninja:get', ['currency', 1], 'ninja', ['ninja.get', 'currency', true]],
    ['data:get', ['route', 'extra'], 'dg', ['data.get', 'route']],
    ['itemInfo:refresh', [], true, ['data.refresh']],
    ['builds:downloads', [], ['d'], ['builds.recent']],
    ['win:economy', [], 'eco', ['openEconomy']],
    ['win:collapsed', [], 'ov-state', ['overlay.state']],
    ['win:hide', [], 'hid', ['win.hide']],
    ['win:minimize', [], 'min', ['win.minimize']],
    ['win:quit', [], undefined, ['quit']],
  ];
  for (const [ch, args, answer, call] of cases) {
    w.calls.length = 0;
    assert.deepEqual(await w.call(ch, ...args), answer, ch);
    assert.deepEqual(w.calls, [call], ch);
  }
});

test('report:open: opens the address main.js builds, whatever the page sends', async () => {
  const w = world();
  w.calls.length = 0;
  await w.call('report:open', 'https://elsewhere');
  assert.deepEqual(w.calls, [['openExternal', 'https://report']]);
});

test('ninja:get: "force" is a true/false, whatever the page sent', async () => {
  const w = world();
  for (const [sent, forced] of [[undefined, false], [0, false], ['', false], [null, false], [1, true], ['yes', true], [true, true]]) {
    w.calls.length = 0;
    await w.call('ninja:get', 'rel', sent);
    assert.deepEqual(w.calls, [['ninja.get', 'rel', forced]], String(sent));
  }
});

test('on/off channels hand a real true or false to the overlay', async () => {
  const w = world();
  for (const [ch, call] of [['win:compact', 'overlay.setCompact'], ['orb:pin', 'overlay.setOrbPinned'], ['win:clickthrough', 'overlay.setClickThrough']]) {
    for (const [sent, on] of [[undefined, false], [0, false], ['', false], [1, true], ['x', true], [true, true], [null, false]]) {
      w.calls.length = 0;
      assert.equal(await w.call(ch, sent), 'ov-' + call.slice(8), ch);
      assert.deepEqual(w.calls, [[call, on]], ch + ' ' + String(sent));
    }
  }
  for (const [sent, on] of [[undefined, false], [1, true]]) {
    w.calls.length = 0;
    await w.call('win:collapse', sent, 'timer');
    assert.deepEqual(w.calls, [['overlay.setCollapsed', on, 'timer', false]]);
  }
  w.calls.length = 0;
  await w.call('win:collapse', true);
  assert.deepEqual(w.calls, [['overlay.setCollapsed', true, undefined, false]]);
  w.calls.length = 0;
  await w.call('win:collapse', true, 'orb', true);
  assert.deepEqual(w.calls, [['overlay.setCollapsed', true, 'orb', true]]);
});

test('the one-way messages: the compact height is a number (0 when it is not one), the rest just call the overlay', () => {
  const w = world();
  for (const [sent, h] of [[120, 120], ['85', 85], ['x', 0], [undefined, 0], [null, 0], [NaN, 0], [0, 0], [-4, -4], [true, 1]]) {
    w.calls.length = 0;
    w.call('win:compact-height', sent);
    assert.deepEqual(w.calls, [['overlay.fitCompact', h]], String(sent));
  }
  w.calls.length = 0;
  w.call('drag:start'); w.call('drag:end'); w.call('orb:menu');
  const rect = { x: 1, y: 2, w: 3, h: 4 };
  w.call('win:hot-rect', rect);
  assert.deepEqual(w.calls, [['overlay.dragStart'], ['overlay.dragEnd'], ['orbMenu'], ['overlay.setHotRect', rect]]);
  assert.equal(w.calls[3][1], rect); // handed on as it came, not copied
});

test('win:pin: the window that asked is kept on top (above fullscreen games), or put back to normal', async () => {
  const w = world();
  assert.equal(await w.call('win:pin', true), true);
  assert.deepEqual(w.calls, [['windowOf', { id: 7 }], ['setAlwaysOnTop', true, 'screen-saver']]);
  w.calls.length = 0;
  assert.equal(await w.call('win:pin', 0), false);
  assert.deepEqual(w.calls, [['windowOf', { id: 7 }], ['setAlwaysOnTop', false, undefined]]);
  assert.equal(await w.call('win:pin', 'yes'), true);
  const gone = world(); gone.noWindowFor();
  assert.equal(await gone.call('win:pin', true), true); // no window to ask about: nothing happens, the answer is still the wish
  assert.deepEqual(gone.calls, [['windowOf', { id: 7 }]]);
  assert.equal(await gone.call('win:pin', null), false);
});

test('win:hide and win:minimize fail loudly when there is no window yet, as they always did', async () => {
  const w = world(); w.noWin();
  await assert.rejects(async () => w.call('win:hide'), TypeError);
  await assert.rejects(async () => w.call('win:minimize'), TypeError);
});

test('update:download opens the download link of the update found; with none found nothing opens', async () => {
  const w = world();
  assert.equal(await w.call('update:download'), undefined);
  assert.deepEqual(w.calls, [['openExternal', 'https://dl/x.exe']]);
  const none = world(); none.setUpdate(null);
  await none.call('update:download');
  assert.deepEqual(none.calls, []);
});

test('update:page opens the releases page, and answers what the opener answered', async () => {
  const w = world();
  assert.equal(await w.call('update:page'), 'oe');
  assert.deepEqual(w.calls, [['openExternal', 'https://page']]);
});

test('update:skip stores the version as text ("" for nothing) and saves', async () => {
  const w = world();
  for (const [sent, kept] of [['1.2.3', '1.2.3'], [undefined, ''], [null, ''], [0, ''], [12, '12'], ['', '']]) {
    w.calls.length = 0;
    assert.equal(await w.call('update:skip', sent), undefined);
    assert.equal(w.cfgObj.skipVersion, kept, String(sent));
    assert.equal(w.calls.length, 1);
    assert.deepEqual(w.calls[0], ['save', { ...w.cfgObj }]);
  }
});

test('settings:get: the saved settings with the app version and the default hotkeys added; the saved object itself is left alone', async () => {
  const w = world();
  const got = await w.call('settings:get');
  assert.deepEqual(got, { logPath: 'C:/old.txt', skipVersion: '', opacity: 0.9, version: '1.2.3', defaultHotkeys: { toggle: 'F1' } });
  assert.notEqual(got, w.cfgObj);
  assert.equal('version' in w.cfgObj, false);
});

test('settings:set: with hotkeys in it the keys are claimed again and the tray menu rebuilt, answering which failed; otherwise just {}', async () => {
  const w = world();
  assert.deepEqual(await w.call('settings:set', { opacity: 0.5 }), {});
  assert.deepEqual(w.calls, [['store.update', { opacity: 0.5 }]]);
  w.calls.length = 0;
  assert.deepEqual(await w.call('settings:set', { hotkeys: { toggle: 'F2' } }), { fails: ['toggle'] });
  assert.deepEqual(w.calls, [['store.update', { hotkeys: { toggle: 'F2' } }], ['hotkeys.register'], ['tray.build']]);
  for (const patch of [{ hotkeys: null }, { hotkeys: 0 }, { hotkeys: '' }, {}]) assert.deepEqual(await w.call('settings:set', patch), {});
  await assert.rejects(async () => w.call('settings:set', undefined), TypeError); // as before: no patch is a mistake of the page
});

test('log:pick: the Client.txt chosen, or "" when the dialog is cancelled', async () => {
  const w = world();
  w.setDialogs([{ canceled: false, filePaths: ['C:/p/Client.txt', 'C:/second.txt'] }, { canceled: true, filePaths: ['C:/ignored'] }, { canceled: false, filePaths: [] }]);
  assert.equal(await w.call('log:pick'), 'C:/p/Client.txt');
  assert.deepEqual(w.calls[0], ['dialog', { title: 'Select Path of Exile 2 Client.txt', filters: [{ name: 'Client.txt', extensions: ['txt'] }], properties: ['openFile'] }]);
  assert.equal(await w.call('log:pick'), '');
  assert.equal(await w.call('log:pick'), undefined); // not cancelled and nothing chosen: nothing, as before
});

test('log:areas and log:scan read from the saved path; the scan falls back to the file being followed, and a failed scan answers []', async () => {
  const w = world();
  assert.deepEqual(await w.call('log:areas', 123), ['areas']);
  assert.deepEqual(w.calls, [['logTail.areas', 'C:/old.txt', 123]]);
  w.calls.length = 0;
  assert.deepEqual(await w.call('log:scan'), ['scan']);
  assert.deepEqual(w.calls, [['logTail.scan', 'C:/old.txt']]);
  w.tailPath = 'C:/live.txt'; w.calls.length = 0;
  await w.call('log:scan');
  assert.deepEqual(w.calls, [['logTail.scan', 'C:/live.txt']]);
  w.scan = () => Promise.reject(new Error('scan failed'));
  const seen = []; const orig = console.error; console.error = (e) => seen.push(e.message);
  try { assert.deepEqual(await w.call('log:scan'), []); } finally { console.error = orig; }
  assert.deepEqual(seen, ['scan failed']);
});

test('log:start remembers the path, saves it, starts following, and keeps the answer for log:catchup', async () => {
  const w = world();
  const status = await w.call('log:start', 'C:/new.txt');
  assert.deepEqual(status, { ok: true, p: 'C:/new.txt' });
  assert.equal(w.cfgObj.logPath, 'C:/new.txt');
  assert.deepEqual(w.calls, [['save', { ...w.cfgObj }], ['logTail.start', 'C:/new.txt']]); // saved first, so the path is kept even if starting fails
  assert.equal(w.getStatus(), status);
});

test('log:catchup: what the log tail knows, plus the status of following; nothing known is still an answer with the status', async () => {
  const w = world();
  w.setStatus({ ok: false, error: 'no file' });
  w.catchup = { zone: 'Clearfell', status: 'inner' };
  assert.deepEqual(await w.call('log:catchup'), { zone: 'Clearfell', status: { ok: false, error: 'no file' } }); // the status of following wins
  w.catchup = null;
  assert.deepEqual(await w.call('log:catchup'), { status: { ok: false, error: 'no file' } });
  w.catchup = undefined; w.setStatus(null);
  assert.deepEqual(await w.call('log:catchup'), { status: null });
});

test('log:catchup waits until the log tail has read its catch-up (it is read in turns after the log is started)', async () => {
  const w = world();
  let open; w.ready = new Promise((r) => { open = r; });
  w.catchup = { zone: 'Clearfell' };
  let answered = null; const asked = w.call('log:catchup').then((a) => { answered = a; });
  await new Promise((r) => setImmediate(r));
  assert.equal(answered, null, 'answered before the catch-up was read');
  open(); await asked;
  assert.deepEqual(answered, { zone: 'Clearfell', status: null });
});

test('data:folder opens the folder and answers its place', async () => {
  const w = world();
  assert.equal(await w.call('data:folder'), 'C:/folder');
  assert.deepEqual(w.calls, [['data.folder'], ['openPath', 'C:/folder']]);
});

test('clip:write copies the text as text, and answers true', async () => {
  const w = world();
  assert.equal(await w.call('clip:write', 'abc'), true);
  assert.deepEqual(w.calls, [['clipboard', 'abc']]);
  for (const [sent, text] of [[12, '12'], [undefined, 'undefined'], [null, 'null'], [{ a: 1 }, '[object Object]']]) {
    w.calls.length = 0;
    await w.call('clip:write', sent);
    assert.deepEqual(w.calls, [['clipboard', text]]);
  }
});

test('open: only http and https links are opened', async () => {
  const w = world();
  for (const url of ['http://a.b', 'https://a.b/c?d=1', 'https://', 'http://x y']) {
    w.calls.length = 0;
    assert.equal(await w.call('open', url), undefined);
    assert.deepEqual(w.calls, [['openExternal', url]], url);
  }
  for (const url of ['ftp://a', 'file:///c:/x', 'javascript:alert(1)', ' https://a', 'HTTPS://a', 'xhttps://a', 'https:/a', 'http:a', 'httpss://a', '', undefined, null, 5, { a: 1 }, 'a https://b']) {
    w.calls.length = 0;
    await w.call('open', url);
    assert.deepEqual(w.calls, [], String(url));
  }
});

test('builds: importing hands the page\'s choice over with a way to ask for a file; reading falls back to an empty list when it fails', async () => {
  const w = world();
  w.setDialogs([{ canceled: false, filePaths: ['C:/b/x.build', 'C:/b/y.build'] }, { canceled: true, filePaths: ['C:/ignored.build'] }, { canceled: false, filePaths: [''] }, { canceled: false, filePaths: [] }]);
  assert.deepEqual(await w.call('builds:import', { text: 'x' }), { picked: 'C:/b/x.build' });
  assert.deepEqual(w.calls, [['builds.importGiven', { text: 'x' }], ['dialog', { title: 'Choose a build file', filters: [{ name: 'Path of Exile 2 build', extensions: ['build', 'json'] }], properties: ['openFile'] }]]);
  for (let i = 0; i < 3; i++) assert.deepEqual(await w.call('builds:import', null), { picked: null }); // cancelled, an empty name, nothing chosen: null
  assert.deepEqual(await w.call('builds:get'), { dir: 'x', builds: [1], active: [] });
  w.readFails = true;
  assert.deepEqual(await w.call('builds:get'), { dir: '', builds: [], active: [] });
});
