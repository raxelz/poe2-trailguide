// Rebuilds data/atlas-tree.json (where the nodes of each Atlas tree sit, what links to what and what each does) from the community export of the
// game's files. Run it after a patch changes the Atlas, with data/passive_skill_trees/Atlas.json of https://github.com/repoe-fork/poe2:
//   node scripts/atlas-trees.js <path to Atlas.json>
const fs = require('fs');
const path = require('path');

// the game's name of a league tree -> the page of data/atlas.json it belongs to (the tree without a name is Core)
const PAGES = { Abyss: 'abyss', Ritual: 'ritual', Breach: 'breach', Delirium: 'delirium', Expedition: 'expedition', Incursion: 'temple' };
// The game names a choice of a node "Node: Choice". These are the choices of a "pick one" passive that we call something else in data/atlas.json.
const CHOICES = {
  'Vile Treasures: Eyes': 'Abyssal Eyes',
  'Balance of Power: Anarchy': 'Any Faction',
  'Invigorated Sacrifices: Attrition': 'Tougher revived monsters',
  'Invigorated Sacrifices: Contrition': 'More Favours',
  'Invigorated Sacrifices: Repetition': 'Smaller Tribute penalty',
  'Breeding Program: Lavish Fruit': 'Lavish',
  'Breeding Program: Ornate Fruit': 'Ornate',
  'Breeding Program: Banded Fruit': 'Banded',
  'Breeding Program: Signet Fruit': 'Signet',
  'Shape the Chains: Empower Rares': 'Stronger rares',
  'Shape the Chains: Bolster Strength': 'Fewer, stronger',
  'Shape the Chains: Grow Quantity': 'Bigger packs',
  'Tear Open the Rift: Major Breach': 'Every map, one more Breachstone',
  'Tear Open the Rift: Minor Breach': 'One map',
  'Recurring Nightmares: Always Different.': 'More Deliriousness',
  'Recurring Nightmares: Always the Same.': 'Four more maps',
  'Expanding Territory: Remnants': 'Extra Remnant',
  'Expanding Territory: Expeditions': 'More Expeditions',
  'Steady Development: Remnants': 'Remnant',
  'Steady Development: Explosives': 'Explosive',
  'Calculated Investment: Power': 'Power Runes',
  'Calculated Investment: Experience': 'More experience',
  'Calculated Investment: Quantity': 'More items',
  'Double or Nothing: Default': 'Unchanged',
};

const plain = (s) => String(s).replace(/’/g, "'");
const words = (lines) => (lines || []).join('\n').replace(/\[(?:[^\]|]*\|)?([^\]]*)\]/g, '$1'); // "[Abyss|Abysses]" -> "Abysses"
const kind = (p) => (p.is_atlas_root ? 3 : p.is_keystone ? 2 : p.is_notable ? 1 : 0);

// every node of the export that is on a tree: its place, and the ids it links to
function place(exported) {
  const at = new Map(), links = [];
  for (const g of exported.groups) {
    for (const n of g.passives) {
      const angle = (2 * Math.PI * n.position_clockwise) / exported.skills_per_orbit[n.radius], r = exported.orbit_radii[n.radius];
      at.set(n.hash, [Math.round(g.x + r * Math.sin(angle)), Math.round(g.y - r * Math.cos(angle))]);
      for (const c of n.connections) links.push([n.hash, c]);
    }
  }
  return { at, links };
}

// The choices a node of a league tree offers, as [name, effect]; null when it has none. Those of a "pick one" passive get the names
// data/atlas.json has for them. Core's choices are left out: its list does not have them.
function choicesOf(passive, passives, page) {
  if (page.id === 'core' || !passive.variants?.length) return null;
  const picked = (page.nodes || []).find((n) => /pick one/i.test(n.kind || '') && plain(n.name) === plain(passive.name));
  return passive.variants.map((hash) => {
    const { name, stat_text: text } = passives.get(hash), choice = CHOICES[name] || name.slice(name.indexOf(': ') + 2);
    if (picked && !(picked.options || []).some((o) => o.name === choice)) throw new Error(`"${name}": no choice "${choice}" in data/atlas.json`);
    return [choice, words(text)];
  });
}

// the export + data/atlas.json -> { trees: { page id: { nodes: [id, name, x, y, kind, effect, choices?], edges: [id, id] } } }
function build(exported, atlas) {
  const passives = new Map(Object.values(exported.passives).map((p) => [p.hash, p]));
  const { at, links } = place(exported);
  const trees = {}, treeOf = new Map();
  for (const id of [...at.keys()].sort((a, b) => a - b)) {
    const p = passives.get(id), league = p.atlas_subtree?.id, pageId = league ? PAGES[league] : 'core';
    if (!pageId) throw new Error(`a tree this script does not know: "${league}"`);
    const page = atlas.maps.find((m) => m.id === pageId), name = p.name || '';
    const node = [id, name, ...at.get(id), kind(p), words(p.stat_text)], choices = choicesOf(p, passives, page);
    (trees[pageId] ||= { nodes: [], edges: [] }).nodes.push(choices ? [...node, choices] : node);
    treeOf.set(id, pageId);
  }
  const seen = new Set();
  for (const [a, b] of links.map((l) => l.slice().sort((x, y) => x - y)).sort((x, y) => x[0] - y[0] || x[1] - y[1])) {
    if (!treeOf.has(a) || treeOf.get(a) !== treeOf.get(b) || seen.has(a + ':' + b)) continue;
    seen.add(a + ':' + b);
    trees[treeOf.get(a)].edges.push([a, b]);
  }
  return { trees };
}

// one node per line, so a patch shows in the diff as the nodes it changed
function format({ trees }) {
  const list = (items) => items.map((x) => JSON.stringify(x)).join(',\n');
  const tree = ([id, t]) => `${JSON.stringify(id)}:{"nodes":[\n${list(t.nodes)}\n],"edges":${JSON.stringify(t.edges)}}`;
  return `{"trees":{\n${Object.entries(trees).map(tree).join(',\n')}\n}}\n`;
}

module.exports = { build, format };

if (require.main === module) {
  const root = path.join(__dirname, '..');
  const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!process.argv[2]) {
    console.error('Usage: node scripts/atlas-trees.js <path to Atlas.json>');
    process.exit(1);
  }
  const data = build(read(process.argv[2]), read(path.join(root, 'data', 'atlas.json')));
  fs.writeFileSync(path.join(root, 'data', 'atlas-tree.json'), format(data));
  for (const [id, t] of Object.entries(data.trees)) console.log(`${id}: ${t.nodes.length} nodes, ${t.edges.length} links`);
}
