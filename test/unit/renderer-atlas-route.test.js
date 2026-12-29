// The farming routes of the Atlas pages (data/atlas.json "route", drawn by features/atlas/route.js): every passive a route names is on the page's tree, and a route
// follows what you have marked there: a step is done when its passives are taken (with the choice it names) and its things to do are ticked.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');

const root = path.join(__dirname, '..', '..');
const mod = (f) => import(pathToFileURL(path.join(root, 'renderer', 'features', 'atlas', f)).href);
const atlas = require('../../data/atlas.json'), shipped = require('../../data/atlas-tree.json');
const nz = (x) => x.replace(/’/g, "'");
const page = (id) => atlas.maps.find((m) => m.id === id);

// the Atlas tab as far as the route needs it: the tree methods and the route methods on one object, the tree of a page given
async function tab(id) {
  const { createAtlasTree } = await mod('tree.js'), { createAtlasRoute } = await mod('route.js');
  const A = { taken: {}, sel: {}, exp: new Set(), ...createAtlasTree({ api: {} }), ...createAtlasRoute() };
  A.treeOf = () => shipped.trees[id];
  return A;
}

test('every passive a route names is one node of its page’s tree, and its choice is one of that node’s', () => {
  const routed = atlas.maps.filter((m) => m.route);
  assert.deepEqual(routed.map((m) => m.id).sort(), ['abyss', 'breach', 'delirium', 'expedition', 'ritual', 'temple']);
  for (const m of routed) for (const s of m.route.steps) {
    assert.ok(s.title && (s.take?.length || s.todo?.length), `${m.id}: a step needs a title and something to do`);
    for (const [name, advice] of s.take || []) {
      const nodes = shipped.trees[m.id].nodes.filter((n) => n[1] && nz(n[1]) === nz(name));
      assert.equal(nodes.length, 1, `${m.id}: "${name}" is not exactly one node of the tree`);
      if (nodes[0][6] && /^Choose /.test(advice)) assert.ok(nodes[0][6].some(([c]) => advice.includes(c)), `${m.id}: "${advice}" names none of the choices of ${name}`);
    }
  }
});

test('the Ritual farm route of Core names passives that are in its list', () => {
  const core = page('core'), route = core.path.routes.find((r) => r.id === 'ritual');
  assert.ok(route && route.steps.length > 0);
  for (const s of route.steps) for (const [group, option] of s.take) assert.ok(core.nodes.find((n) => n.name === group)?.options.some((o) => o.name === option), `${group} / ${option}`);
});

test('the route is the way you would take it: each passive is next to the start or to one before it, and none comes twice', async () => {
  const { waysTo } = await mod('route.js');
  for (const m of atlas.maps.filter((x) => x.route)) {
    const tree = shipped.trees[m.id], root = tree.nodes.find((n) => n[4] === 3)[0], got = new Set([root]);
    const targets = m.route.steps.flatMap((s) => (s.take || []).map(([name]) => tree.nodes.find((n) => n[1] && nz(n[1]) === nz(name))[0]));
    const ways = waysTo(tree, targets);
    ways.forEach((way, i) => {
      assert.equal(way[way.length - 1], targets[i], `${m.id}: a way ends at its passive`);
      for (const id of way) {
        assert.ok(!got.has(id), `${m.id}: node ${id} comes twice`);
        assert.ok(tree.edges.some(([a, b]) => (a === id && got.has(b)) || (b === id && got.has(a))), `${m.id}: node ${id} is not next to anything taken before it`);
        got.add(id);
      }
    });
  }
});

test('the Abyss route: the passives on the way to each target come first, in order, and the target last', async () => {
  const A = await tab('abyss'), m = page('abyss'), steps = A.routeSteps(m);
  assert.deepEqual(steps[0].took.map((t) => t.name), ['Depths Chance', 'Strange Aversions', 'Depths Chance', 'Rotting Bones', 'Depths Chance', 'Vile Treasures']);
  assert.deepEqual(steps[0].took.map((t) => t.main), [false, false, false, false, false, true], 'only the last is what the route asks for');
  assert.equal(steps[0].took[5].advice, 'Choose Omens');
  assert.deepEqual(steps[1].took.map((t) => t.name), ['Depths Chance', 'Balance of Power']);
});

test('a step is done when its passives are taken with the choice it names and its things to do are ticked', async () => {
  const A = await tab('ritual'), m = page('ritual');
  const woe = m.nodes.find((n) => n.name === 'Traveller’s Woe'), choice = (c) => woe.options.findIndex((o) => o.name === c);
  const main = (si, name) => A.routeSteps(m)[si].took.find((t) => t.name === nz(name) || t.name === name);
  assert.deepEqual(A.routeSteps(m).map((s) => s.done), [false, false, false, false, false], 'nothing is done at the start');

  A.sel['ritual|Traveller’s Woe'] = choice('Infested'); // not the choice the route names
  assert.deepEqual([main(0, 'Traveller’s Woe').off, main(0, 'Traveller’s Woe').on, main(0, 'Traveller’s Woe').mine], [true, false, 'Infested'], 'another choice is told apart from the one the route names');

  A.sel['ritual|Traveller’s Woe'] = choice('Tainted');
  assert.equal(main(0, 'Traveller’s Woe').on, true);
  assert.equal(A.routeSteps(m)[0].done, false, 'the passives on the way count too');
  for (const t of A.routeSteps(m)[0].took.filter((x) => x.node && !x.node[6])) A.taken[t.mark.take] = true;
  assert.equal(A.routeSteps(m)[0].done, true);

  const todo = A.todoKey(m, 2, 0);
  A.taken[todo] = true;
  assert.equal(A.routeSteps(m)[2].did[0].on, true);
  assert.equal(A.routeSteps(m)[2].done, false, 'one thing to do of four is not the step');
  m.route.steps[2].todo.forEach((_, j) => { A.taken[A.todoKey(m, 2, j)] = true; });
  assert.equal(A.routeSteps(m)[2].done, true);
});

test('the route page: where you are, the numbered tree and a card for each step', async () => {
  const A = await tab('temple'), m = page('temple');
  A.page = () => m; A.recTag = () => '';
  const html = A.routeHtml(m);
  assert.match(html, /Step 1 of 6: <b>Is it worth it\?<\/b>/);
  assert.equal((html.match(/<details class="atstep/g) || []).length, 6);
  assert.match(html, /<details class="atstep cur" data-step="0" open>/);
  A.taken[A.todoKey(m, 0, 0)] = true;
  assert.match(A.routeHtml(m), /Step 2 of 6: <b>Before you start<\/b>/);
});
