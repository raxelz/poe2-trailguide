// The Atlas trees: data/atlas-tree.json (made by scripts/atlas-trees.js) and what pressing a node of one marks (features/atlas/tree.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const { build, format } = require('../../scripts/atlas-trees.js');

const root = path.join(__dirname, '..', '..');
const load = () => import(pathToFileURL(path.join(root, 'renderer', 'features', 'atlas', 'tree.js')).href);
const atlas = require('../../data/atlas.json'), shipped = require('../../data/atlas-tree.json');

const passive = (hash, name, more) => ({ hash, name, stat_text: [], ...more });
const abyss = { atlas_subtree: { id: 'Abyss' } };
// the nodes in `onTree` have a place; the others are choices, which only hang off their node
const exported = (onTree, choices = []) => ({
  orbit_radii: [0, 100], skills_per_orbit: [1, 4],
  passives: Object.fromEntries([...onTree, ...choices].map((p) => [p.hash, p])),
  groups: [{ x: 10, y: 20, passives: onTree.map((p, i) => ({ hash: p.hash, radius: 1, position_clockwise: i, connections: i ? [onTree[0].hash] : [] })) }],
});
const pages = { maps: [{ id: 'abyss', nodes: [{ name: 'Vile Treasures', kind: 'Atlas passive, pick one', options: [{ name: 'Abyssal Eyes' }] }] }] };

test('the script places the nodes, keeps their links and names the choices as the list does', () => {
  const eyes = passive(9, 'Vile Treasures: Eyes', { stat_text: ['50% more [AbyssalEye|Abyssal Eyes] in [Abyss]'] });
  const data = build(exported([
    passive(3, 'Vile Treasures', { ...abyss, is_keystone: true, variants: [9] }),
    passive(5, 'Dark Depths', { ...abyss, is_notable: true }),
  ], [eyes]), pages);
  assert.deepEqual(data.trees.abyss.nodes, [
    [3, 'Vile Treasures', 10, -80, 2, '', [['Abyssal Eyes', '50% more Abyssal Eyes in Abyss']]],
    [5, 'Dark Depths', 110, 20, 1, ''],
  ]);
  assert.deepEqual(data.trees.abyss.edges, [[3, 5]]);
  assert.deepEqual(JSON.parse(format(data)), data);
  const unknown = exported([passive(3, 'Vile Treasures', { ...abyss, variants: [9] })], [passive(9, 'Vile Treasures: Nothing')]);
  assert.throws(() => build(unknown, pages), /no choice "Nothing"/);
});

test('what a node marks: a pick, a passive with or without choices, or one place of a small passive', async () => {
  const { marksOf } = await load();
  const m = { id: 'x', nodes: [{ name: 'Fruit', kind: 'pick one', options: [{ name: 'Red' }, { name: 'Green' }] }, { name: 'Others', options: [{ name: 'Hunter’s Eye' }] }] };
  const marks = marksOf(m, [
    [1, 'Fruit', 0, 0, 2, '', [['Green', ''], ['Red', '']]],
    [2, "Hunter's Eye", 0, 0, 1, ''],
    [3, 'Side', 0, 0, 2, '', [['A', ''], ['B', '']]],
    [5, 'Small', 0, 0, 0, ''], [6, 'Small', 0, 0, 0, ''],
    [7, '', 0, 0, 3, ''],
  ]);
  assert.deepEqual(marks.get(1), { pick: 'x|Fruit', choices: [1, 0] });
  assert.deepEqual(marks.get(2), { take: 'x|Others|Hunter’s Eye' });
  assert.deepEqual(marks.get(3), { take: 'x|Side', choices: ['x|Side: A', 'x|Side: B'] });
  assert.deepEqual([marks.get(5).take, marks.get(6).take, marks.has(7)], ['x|#5', 'x|#6', false]);
});

test('a star goes where the guides rank something: the best choice of a pick, or a ranked passive', async () => {
  const { marksOf, guidePicks } = await load();
  const starred = atlas.maps.filter((m) => shipped.trees[m.id] && m.id !== 'core').flatMap((m) => {
    const { nodes } = shipped.trees[m.id], picks = guidePicks(m, marksOf(m, nodes));
    return nodes.filter((n) => picks.has(n[0])).map((n) => `${n[1]} / ${picks.get(n[0]).text}`);
  });
  assert.deepEqual(starred.sort(), [
    'Balance of Power / Guides: 1st, Ulaman',
    'Breeding Program / Guides: 1st, Lavish',
    'Expanded Designs / Guides: 2nd',
    'Invigorated Sacrifices / Guides: 1st, More Favours',
    'Is this about me... or you? / Guides: 2nd',
    'Shape the Chains / Guides: 1st, Bigger packs',
    'Steady Development / Guides: 1st, Remnant',
    'Stolen Authority / Guides: 1st',
    'Tear Open the Rift / Guides: 1st, Every map, one more Breachstone',
    "Traveller's Woe / Guides: 1st, Tainted",
    'Vile Treasures / Guides: 1st, Omens',
    "You can't scare me anymore! / Guides: 1st",
  ]);
});

test('on Core the stars are the passives the Money tab asks for, with the choice it names', async () => {
  const { moneyPicks } = await load();
  const core = atlas.maps.find((m) => m.id === 'core'), { nodes } = shipped.trees.core, picks = moneyPicks(core, nodes);
  assert.equal(picks.size, core.money.length, 'every one of them is on the tree');
  assert.deepEqual(nodes.filter((n) => picks.has(n[0])).map((n) => `${n[1]} / ${picks.get(n[0]).choice || 'take'}`).sort(), [
    'Corrupted Lattices / Corrupt again', 'Crystalline Patterns / Battle', "Edict's Aftermath / take", 'Environment of the Exceptional / take', 'Essence Dowsing / Abrasion',
  ]);
  // and the Money tab still asks for them (Corrupted Lattices it describes by its choice)
  const money = JSON.stringify(require('../../data/money.json'));
  for (const { node } of core.money) assert.ok(money.includes(node === 'Corrupted Lattices' ? 'corrupt an additional time' : node), node);
});

test('the shipped trees fit data/atlas.json', async () => {
  const { marksOf } = await load();
  assert.deepEqual(Object.keys(shipped.trees).sort(), atlas.maps.map((m) => m.id).filter((id) => id !== 'hilda' && id !== 'doryani').sort());
  for (const m of atlas.maps.filter((x) => shipped.trees[x.id])) {
    const { nodes, edges } = shipped.trees[m.id], ids = new Set(nodes.map((n) => n[0])), marks = marksOf(m, nodes);
    assert.equal(nodes.filter((n) => n[4] === 3).length, 1, `${m.id}: one start`);
    assert.ok(edges.every(([a, b]) => ids.has(a) && ids.has(b)), `${m.id}: links between its own nodes`);
    for (const n of nodes.filter((x) => x[6])) assert.ok(marks.get(n[0]).choices.every((c) => c !== -1), `${m.id}: the choices of "${n[1]}" are in the list`);
    // Core keeps the marks its route uses: every node is an option of the page
    if (m.id === 'core') assert.ok(nodes.filter((n) => n[4] !== 3).every((n) => marks.get(n[0]).take.split('|').length === 3));
  }
});
