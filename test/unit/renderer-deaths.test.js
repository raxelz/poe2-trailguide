// features/campaign/deaths.js: counting campaign deaths, and adding them up by act.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');

const load = () => import(pathToFileURL(path.join(__dirname, '..', '..', 'renderer', 'features', 'campaign', 'deaths.js')).href);

test('deaths are added up by act, the deadliest zone first', async () => {
  const { deathSummary } = await load();
  assert.deepEqual(deathSummary({ G2_1: { n: 1, name: 'Vastiri' }, G1_2: { n: 1, name: 'Clearfell' }, G1_4: { n: 3, name: 'The Grelwood' } }), [
    { act: 1, total: 4, zones: [{ name: 'The Grelwood', n: 3 }, { name: 'Clearfell', n: 1 }] },
    { act: 2, total: 1, zones: [{ name: 'Vastiri', n: 1 }] },
  ]);
});

test('only deaths in campaign areas are counted, and a known zone name is kept', async () => {
  const { createDeaths } = await load();
  let saved = 0;
  const c = { ...createDeaths(), deaths: {}, save: () => saved++, drawDeaths() {} };
  for (const area of [undefined, {}, { id: 'MapBluff' }, { id: 'HideoutFelled' }, { id: 'G_Endgame_Town' }]) c.countDeath(area);
  assert.equal(saved, 0);
  c.countDeath({ id: 'G1_4', name: 'The Grelwood' });
  c.countDeath({ id: 'G1_4', name: '' });
  assert.deepEqual(c.deaths, { G1_4: { n: 2, name: 'The Grelwood' } });
  assert.equal(saved, 2);
});
