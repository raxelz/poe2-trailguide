// The Regex tool's weapon types: with mods picked, unpicked weapons are hidden, and one kind of sword never hides another by mistake.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const vendor = require('../../data/vendor.json');

test('picking a sword option does not hide the swords it asks for', async () => {
  globalThis.localStorage = { getItem: () => null, setItem() {} };
  const { createRegex } = await import(pathToFileURL(path.join(__dirname, '../../renderer/features/regex/regex.js')).href);
  const R = createRegex({ api: {}, peers: {} });
  R.vendor = vendor;
  const gi = vendor.groups.findIndex((g) => g.types), at = (label) => gi + ':' + vendor.groups[gi].options.findIndex((o) => o.label === label);
  const hidden = (...labels) => {
    R.sel = { vendor: Object.fromEntries([['custom', 'speed'], ...labels.map((l) => [at(l), true])]), relic: {} };
    return R.build().match(/^"!([^"]*)"/)[1].split('|').filter((t) => /sw/.test(t));
  };
  assert.deepEqual(hidden('Bow'), ['sword', 'one hand sw', 'two hand sw']);
  assert.deepEqual(hidden('Sword'), []);
  assert.deepEqual(hidden('One-hand sword'), ['two hand sw']);
  assert.deepEqual(hidden('Two-hand sword'), ['one hand sw']);
});
