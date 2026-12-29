// features/regex/presets.js: a selection saved by name, not by position.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');

const load = () => import(pathToFileURL(path.join(__dirname, '..', '..', 'renderer', 'features', 'regex', 'presets.js')).href);
const vendor = { groups: [{ name: 'Boots', options: [{ label: 'Any' }, { label: '30%' }] }, { name: 'Res', options: [{ label: 'Cold' }] }] };
const relics = [{ kind: 'prefix', mod: 'More #' }, { kind: 'suffix', mod: 'Less #' }];

test('a preset keeps names, so it finds its buttons after the data has moved them', async () => {
  const { buttons, take, put, holds } = await load();
  const preset = take('vendor', buttons('vendor', vendor), { '0:1': true, '1:0': true, custom: ' ruby ', excl: '' });
  assert.deepEqual(preset, { picks: ['Boots|30%', 'Res|Cold'], custom: 'ruby', excl: '' });
  const moved = buttons('vendor', { groups: [vendor.groups[1], vendor.groups[0]] });
  const sel = { '0:0': false, '5:5': true, excl: 'quiver' };
  put('vendor', moved, sel, preset);
  assert.deepEqual(sel, { '0:0': true, '1:1': true, custom: 'ruby', excl: '' });
  assert.equal(holds('vendor', moved, sel, preset), true);
  assert.equal(holds('vendor', moved, { ...sel, custom: 'other' }, preset), false);
});

test('a button that is gone is left out, and the preset still counts as picked', async () => {
  const { buttons, put, holds } = await load();
  const table = buttons('vendor', vendor), preset = { picks: ['Res|Cold', 'Res|Gone'] }, sel = {};
  put('vendor', table, sel, preset);
  assert.deepEqual(sel, { '1:0': true, custom: '', excl: '' });
  assert.equal(holds('vendor', table, sel, preset), true);
});

test('relic presets keep the mods and "any of / all of"', async () => {
  const { buttons, take, put } = await load();
  const table = buttons('relic', null, relics);
  const preset = take('relic', table, { 1: true, _join: 'all' });
  assert.deepEqual(preset, { picks: ['suffix|Less #'], join: 'all' });
  const sel = { 0: true };
  put('relic', table, sel, preset);
  assert.deepEqual(sel, { 1: true, _join: 'all' });
});
