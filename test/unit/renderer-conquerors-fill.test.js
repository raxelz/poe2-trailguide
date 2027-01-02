// The Conquerors' battles played before they were counted, read back from the log's events (features/maprun/maprun.js: applyBattles, fillBattles).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');

async function make(api) {
  const el = () => new Proxy(function () {}, { get: (_, k) => (k === 'classList' ? { add() {}, remove() {}, toggle() {}, contains: () => false } : k === 'style' ? {} : k === 'querySelectorAll' ? () => [] : el), apply: () => el(), set: () => true });
  globalThis.document = { querySelector: () => el(), querySelectorAll: () => [], addEventListener() {}, body: el(), documentElement: el(), getElementById: () => el(), createElement: () => el(), hidden: false };
  globalThis.window = { addEventListener() {} };
  const saved = {};
  globalThis.localStorage = { getItem: (k) => (k in saved ? saved[k] : null), setItem: (k, v) => { saved[k] = v; } };
  const { createMapRun } = await import(pathToFileURL(path.join(__dirname, '..', '..', 'renderer', 'features', 'maprun', 'maprun.js')).href);
  const realSetInterval = globalThis.setInterval;
  globalThis.setInterval = () => 0;
  try { const M = createMapRun({ clock: { now: () => 0 }, peers: {}, api }); M.draw = () => {}; M.drawLast = () => {}; M.saved = saved; return M; } finally { globalThis.setInterval = realSetInterval; }
}
const T = (t) => '2026/12/31 ' + t;
const area = (t, id, seed = '1', level = 80) => ({ t: 'area', time: T(t), id, seed, level });
const zone = (t, zone) => ({ t: 'zone', time: T(t), zone });
const death = (t) => ({ t: 'death', time: T(t) });

test('a siege, a battle gone back into, and a map: each Conquerors battle is one line of the history, with its time, name and deaths', async () => {
  const M = await make();
  const evs = [
    area('22:40:00', 'HideoutFarmlands'), area('22:48:44', 'Conquerors_Castle_Maraketh', '956'), zone('22:48:45', 'Lazarin Castle'), death('22:50:00'), death('22:52:00'),
    area('22:57:20', 'HideoutFarmlands'), // 8:36 in the castle
    area('23:00:00', 'Conquerors_Karui_Offence_Endgame', '35'), zone('23:00:01', 'Morukoa Fortress'), area('23:03:00', 'HideoutFarmlands'),
    area('23:05:00', 'Conquerors_Karui_Offence_Endgame', '35'), death('23:06:00'), area('23:08:00', 'HideoutFarmlands'), // the same battle again: 3:00 + 2:00 out + 3:00
    area('23:20:00', 'MapExcavation', '7'), area('23:30:00', 'HideoutFarmlands'), // a map is not a battle
    area('23:40:00', 'Conquerors_Karui_Offence', '9', 51), area('23:45:00', 'HideoutFarmlands'), // a story zone
    area('23:50:00', 'Conquerors_Docks_Endgame', '4', 79), zone('23:50:01', 'Docks'), // the one the log ends in
  ];
  assert.equal(M.applyBattles(evs), 2);
  const [karui, castle] = M.hist; // newest first
  assert.deepEqual({ id: castle.id, name: castle.name, level: castle.level, spent: castle.spent, deaths: castle.deaths }, { id: 'Conquerors_Castle_Maraketh', name: 'Lazarin Castle', level: 0, spent: 516000, deaths: 2 });
  assert.deepEqual({ id: karui.id, name: karui.name, spent: karui.spent, deaths: karui.deaths }, { id: 'Conquerors_Karui_Offence_Endgame', name: 'Morukoa Fortress', spent: 8 * 60000, deaths: 1 });
  assert.equal(castle.at, M.logMs(T('22:48:44')));
  assert.equal(M.hist.some((h) => /Docks|Excavation|Offence$/.test(h.id)), false);
});

test('a battle already in the history is not added again, and a barely entered one is not added', async () => {
  const M = await make();
  const at = M.logMs(T('22:48:44'));
  M.hist = [{ id: 'Conquerors_Castle_Maraketh', name: 'Lazarin Castle', level: 0, spent: 500000, deaths: 0, at: at + 3000 }];
  const evs = [area('22:48:44', 'Conquerors_Castle_Maraketh', '956'), area('22:57:20', 'HideoutFarmlands'), area('23:00:00', 'Conquerors_Carver_Endgame', '5', 73), area('23:00:03', 'HideoutFarmlands'), area('23:10:00', 'HideoutFarmlands')];
  assert.equal(M.applyBattles(evs), 0);
  assert.equal(M.hist.length, 1);
});

test('fillBattles asks the log once, adds the battles, and does not go again; a log it cannot read is tried next time', async () => {
  let asked = 0, evs = [];
  const M = await make({ logBattles: async () => { asked++; return evs; } });
  asked = 0; // (it asked once as it was made, with nothing to read yet)
  assert.equal(await M.fillBattles(), 0); assert.equal(M.saved.mapConqFill, undefined);
  evs = [area('22:48:44', 'Conquerors_Castle_Karui', '1'), area('22:58:44', 'HideoutFarmlands')];
  assert.equal(await M.fillBattles(), 1);
  assert.equal(M.saved.mapConqFill, 'true'); assert.equal(M.hist.length, 1); assert.equal(asked, 2);
});
