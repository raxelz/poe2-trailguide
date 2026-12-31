// The Abyssal Depths of the runs from before they were counted, read back from the log's area loads (features/maprun/maprun.js: applyDepths, fillDepths).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');

async function make(api) {
  // a page that is not there: the little that the factory touches while it is made
  const el = () => new Proxy(function () {}, { get: (_, k) => (k === 'classList' ? { add() {}, remove() {}, toggle() {}, contains: () => false } : k === 'style' ? {} : k === 'querySelectorAll' ? () => [] : el), apply: () => el(), set: () => true });
  globalThis.document = { querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, body: el(), documentElement: el(), getElementById: () => el(), createElement: () => el(), hidden: false };
  globalThis.window = { addEventListener() {} };
  globalThis.localStorage = { getItem: () => null, setItem() {} };
  const { createMapRun } = await import(pathToFileURL(path.join(__dirname, '..', '..', 'renderer', 'features', 'maprun', 'maprun.js')).href);
  const realSetInterval = globalThis.setInterval;
  globalThis.setInterval = () => 0;
  try { const M = createMapRun({ clock: { now: () => 0 }, peers: {}, api }); M.draw = () => {}; M.drawLast = () => {}; return M; } finally { globalThis.setInterval = realSetInterval; }
}

const ev = (time, id) => ({ time: '2026/12/28 ' + time, id, level: 80 });

test('a Depths is added to the map it was entered from, with its time and how many times you went down', async () => {
  const M = await make();
  const at = (t) => M.logMs('2026/12/28 ' + t);
  M.hist = [
    { id: 'MapB', name: 'B', level: 79, spent: 600000, deaths: 0, at: at('20:10:00') + 4000 }, // live runs start a moment after the log's line
    { id: 'MapA', name: 'A', level: 79, spent: 900000, deaths: 1, at: at('19:00:00') },
  ];
  const evs = [
    ev('18:59:00', 'HideoutX'), ev('19:00:00', 'MapA'),
    ev('19:03:00', 'Abyss_Depths3'), ev('19:06:30', 'MapA'), // 3:30 down
    ev('19:08:00', 'Abyss_Depths3'), ev('19:09:00', 'MapA'), // 1:00 down, a second visit
    ev('19:10:00', 'HideoutX'), ev('20:00:00', 'HideoutX'), ev('20:10:00', 'MapB'),
  ];
  const n = M.applyDepths(evs, null);
  assert.equal(n, 1);
  const A = M.hist.find((h) => h.id === 'MapA'), B = M.hist.find((h) => h.id === 'MapB');
  assert.deepEqual([A.dep, A.depN], [270000, 2]);
  assert.deepEqual([B.dep, B.depN], [0, 0]); // no Depths: marked as read, so it is not read again
});

test('a Depths belongs to the map you were in, not to the next one, and ends at the next area', async () => {
  const M = await make();
  const at = (t) => M.logMs('2026/12/28 ' + t);
  M.hist = [{ id: 'MapB', level: 79, spent: 1, deaths: 0, at: at('21:00:00') }, { id: 'MapA', level: 79, spent: 1, deaths: 0, at: at('20:00:00') }];
  M.applyDepths([ev('20:00:00', 'MapA'), ev('20:04:00', 'Abyss_Depths1'), ev('20:05:00', 'HideoutX'), ev('21:00:00', 'MapB'), ev('21:02:00', 'Abyss_Depths2'), ev('21:03:00', 'MapB')], null);
  assert.deepEqual(M.hist.map((h) => [h.id, h.dep, h.depN]), [['MapB', 60000, 1], ['MapA', 60000, 1]]);
});

test('a map played twice in a row is told apart by when each began', async () => {
  const M = await make();
  const at = (t) => M.logMs('2026/12/28 ' + t);
  M.hist = [{ id: 'MapA', level: 79, spent: 1, deaths: 0, at: at('10:30:00') }, { id: 'MapA', level: 79, spent: 1, deaths: 0, at: at('10:00:00') }];
  M.applyDepths([ev('10:00:00', 'MapA'), ev('10:02:00', 'Abyss_Depths3'), ev('10:03:00', 'MapA'), ev('10:30:00', 'MapA'), ev('10:31:00', 'Abyss_Depths3'), ev('10:33:00', 'MapA'), ev('10:35:00', 'Abyss_Depths3'), ev('10:36:00', 'MapA')], null);
  assert.deepEqual(M.hist.map((h) => [h.dep, h.depN]), [[180000, 2], [60000, 1]]);
});

test('runs that already have their Depths numbers, and a Depths you are in now, are left alone', async () => {
  const M = await make();
  const at = (t) => M.logMs('2026/12/28 ' + t);
  M.hist = [{ id: 'MapA', level: 79, spent: 1, deaths: 0, at: at('10:00:00'), dep: 5000, depN: 1 }];
  assert.equal(M.applyDepths([ev('10:00:00', 'MapA'), ev('10:02:00', 'Abyss_Depths3'), ev('10:05:00', 'MapA')], null), 0);
  assert.deepEqual([M.hist[0].dep, M.hist[0].depN], [5000, 1]);
  const run = { id: 'MapC', level: 79, spent: 1, deaths: 0, at: at('11:00:00'), since: 1 };
  assert.equal(M.applyDepths([ev('11:00:00', 'MapC'), ev('11:02:00', 'Abyss_Depths3'), ev('11:03:00', 'MapC'), ev('11:05:00', 'Abyss_Depths3')], run), 1);
  assert.deepEqual([run.dep, run.depN], [60000, 1]); // the one you are in is counted live
});

test('fillDepths reads the log from before the oldest run, once the log answers', async () => {
  const asked = [];
  const M = await make({ logAreas: async (since) => { asked.push(since); return [ev('19:00:00', 'MapA'), ev('19:03:00', 'Abyss_Depths3'), ev('19:04:00', 'MapA')]; } });
  M.hist = [{ id: 'MapA', level: 79, spent: 1, deaths: 0, at: M.logMs('2026/12/28 19:00:00') }];
  assert.equal(await M.fillDepths(), 1);
  assert.deepEqual([M.hist[0].dep, M.hist[0].depN], [60000, 1]);
  assert.equal(asked.length, 1);
  assert.match(asked[0], /^2026\/12\/28 18:58:00$/); // two minutes before the oldest run
  const none = await make({ logAreas: async () => [] });
  none.hist = [{ id: 'MapA', level: 79, spent: 1, deaths: 0, at: 1 }];
  assert.equal(await none.fillDepths(), 0);
  assert.equal(none.hist[0].depN, undefined); // the log could not be read: nothing is marked, so it is tried again
});
