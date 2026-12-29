// features/atlas/backdrop.js: the drawing behind each Atlas tree.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');

const load = () => import(pathToFileURL(path.join(__dirname, '..', '..', 'renderer', 'features', 'atlas', 'backdrop.js')).href);
const trees = require('../../data/atlas-tree.json').trees;

test('every tree has a drawing of its own, with no broken numbers', async () => {
  const { backdrop } = await load();
  const drawn = Object.keys(trees).map((id) => backdrop(id, { x: 0, y: 0, w: 2000, h: 1500 }, trees[id].nodes.find((n) => n[4] === 3)));
  assert.equal(new Set(drawn).size, Object.keys(trees).length);
  for (const svg of drawn) {
    assert.match(svg, /^<g class="atbg"/);
    assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
  }
  assert.equal(backdrop('hilda', {}, []), '');
});
