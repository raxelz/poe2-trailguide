// main/backup.js: what goes into a backup file, what is accepted back, and the two dialogs.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createBackup, make, read } = require('../../main/backup.js');

const settings = { logPath: 'C:/Client.txt', bounds: { x: 1 }, tradeLimits: {}, league: 'L', leaguePinned: true, opacity: 0.8, hotkeys: { toggle: 'F1' } };
const storage = { progress: '{"cur":3}' };

test('a backup carries the settings that make sense elsewhere, not the ones about this PC', () => {
  assert.deepEqual(make(settings, storage, '1.2.3', 'then'), {
    app: 'poe2-trailguide', format: 1, version: '1.2.3', made: 'then',
    settings: { alerts: [], league: 'L', leaguePinned: true, opacity: 0.8, hotkeys: { toggle: 'F1' } }, storage,
  });
});

test('reading a backup back, with settings that are not what they should be left out', () => {
  const file = make(settings, storage, '1', 'then');
  assert.deepEqual(read(JSON.stringify(file)), { ok: true, made: 'then', settings: file.settings, storage });
  const odd = { ...file, settings: { logPath: 'D:/x', ninjaBase: 'http://elsewhere', opacity: 'x', hotkeys: { toggle: 5 }, alerts: [{}], league: 'M' } };
  assert.deepEqual(read(JSON.stringify(odd)).settings, { league: 'M' });
});

test('files that are not a backup, or are from a newer app, are refused', () => {
  const file = make(settings, storage, '1', 'then');
  for (const text of ['nope', 'null', '[]', '{}', JSON.stringify({ ...file, storage: { a: 1 } }), JSON.stringify({ ...file, storage: null })]) {
    assert.deepEqual(read(text), { ok: false, error: 'That file is not a Trailguide backup.' }, text);
  }
  assert.match(read(JSON.stringify({ ...file, format: 2 })).error, /newer version/);
});

function world({ saved = {}, picked = {}, size = 10, fail = false } = {}) {
  const files = new Map();
  const fs = {
    writeFileSync: (p, text) => { if (fail) throw new Error('disk full'); files.set(p, text); },
    statSync: () => ({ size }),
    readFileSync: (p) => files.get(p),
  };
  const b = createBackup({ fs, settings: () => settings, version: '9', saveDialog: async () => saved, openDialog: async () => picked, now: () => new Date('2026-05-04T03:02:01Z') });
  return { b, files };
}

test('save writes the file that was chosen; open reads it back', async () => {
  const { b } = world({ saved: { canceled: false, filePath: '/b.json' }, picked: { canceled: false, filePaths: ['/b.json'] } });
  assert.deepEqual(await b.save(storage), { ok: true, path: '/b.json' });
  const back = await b.open();
  assert.deepEqual([back.ok, back.storage, back.made], [true, storage, '2026-05-04T03:02:01.000Z']);
});

test('a cancelled dialog does nothing; a failure is reported', async () => {
  const cancelled = world({ saved: { canceled: true }, picked: { canceled: true, filePaths: [] } });
  assert.deepEqual(await cancelled.b.save(storage), { ok: false });
  assert.deepEqual(await cancelled.b.open(), { ok: false });
  assert.equal(cancelled.files.size, 0);
  assert.deepEqual(await world({ saved: { filePath: '/b' }, fail: true }).b.save(storage), { ok: false, error: 'disk full' });
  assert.match((await world({ picked: { filePaths: ['/b'] }, size: 2e8 }).b.open()).error, /too large/);
});
