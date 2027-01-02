// The waystone check (features/regex/check.js): the light and the words for a waystone, copied as the game copies it, against the marks
// of the Regex tool's Waystones page.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const data = require('../../data/waystones.json');

const load = () => import(pathToFileURL(path.join(__dirname, '..', '..', 'renderer', 'features', 'regex', 'check.js')).href);
const groups = data.waystone.groups;

const WAYSTONE = `Item Class: Waystones
Rarity: Rare
Desolate Route
Waystone (Tier 15)
--------
Revives Available: 2 (augmented)
Pack Size: +18% (augmented)
Waystone Drop Chance: +115% (augmented)
--------
Item Level: 79
--------
{ Prefix Modifier "Burning" (Tier: 1) }
Monsters deal 7(5-9)% of Damage as Extra Fire
{ Suffix Modifier "of Enfeeblement" (Tier: 1) }
Players are periodically Cursed with Enfeeble
--------
Can be used in a Map Device, allowing you to enter a Map. Waystones can only be used once.`.replace(/\n/g, '\r\n');

// the marks, by button name, as the page keeps them: "−" rules out, "+" looks for, a minimum is picked
function marks({ bad = [], good = [], min = [], ...more } = {}) {
  const sel = { ...more };
  const set = (names, value) => names.forEach((name) => {
    const found = groups.flatMap((g, gi) => g.options.map((o, oi) => [`${gi}:${oi}`, o.label, `${g.name}|${o.label}`])).find(([, label, full]) => label === name || full === name);
    assert.ok(found, name);
    sel[found[0]] = value;
  });
  set(bad, 'no'); set(good, true); set(min, true);
  return sel;
}

test('red: a mod marked − is on it, named, whatever else is good', async () => {
  const { checkWaystone } = await load();
  const r = checkWaystone(WAYSTONE, groups, marks({ bad: ['Enfeeble curse', 'Extra cold'], good: ['Extra fire'], min: ['Waystone drop chance|100%+'] }));
  assert.deepEqual([r.light, r.title, r.name], ['red', 'Don’t run', 'Desolate Route · Waystone (Tier 15)']);
  assert.deepEqual(r.bad, ['Enfeeble curse']);
  assert.deepEqual(r.good, ['Extra fire', 'Waystone drop chance +115% (you want 100%+)']);
  assert.deepEqual([r.below, r.other], [[], []]);
});

test('yellow: nothing marked − is on it, but a number is below the picked minimum, or not there at all', async () => {
  const { checkWaystone } = await load();
  const r = checkWaystone(WAYSTONE, groups, marks({ bad: ['Extra cold'], min: ['Pack size|20%+', 'Item rarity|20%+', 'Revives left|3+'] }));
  assert.deepEqual([r.light, r.title], ['yellow', 'Safe, but below your minimum']);
  assert.deepEqual(r.below, ['No item rarity (you want 20%+)', 'Pack size +18% (you want 20%+)', 'Revives left 2 (you want 3+)']);
  assert.deepEqual(r.other, ['Extra fire', 'Enfeeble curse']);
});

test('green: nothing marked − and the minimums met; with no minimums picked, every waystone without a − mod', async () => {
  const { checkWaystone } = await load();
  assert.equal(checkWaystone(WAYSTONE, groups, marks({ bad: ['Extra cold'], min: ['Pack size|15%+'] })).light, 'green');
  const r = checkWaystone(WAYSTONE, groups, marks({ bad: ['Extra cold'] }));
  assert.deepEqual([r.light, r.title, r.below], ['green', 'Safe to run', []]);
});

test('your own words from the Exclude and Custom terms boxes count too, and one that is no pattern is passed over', async () => {
  const { checkWaystone } = await load();
  const r = checkWaystone(WAYSTONE, groups, marks({ excl: 'desolate | (', custom: 'drop chance' }));
  assert.deepEqual([r.light, r.bad, r.good], ['red', ['desolate'], ['drop chance']]);
});

test('with nothing marked there is no verdict, only what is on it', async () => {
  const { checkWaystone } = await load();
  for (const sel of [{}, { _join: 'all', excl: ' ', custom: '' }]) {
    const r = checkWaystone(WAYSTONE, groups, sel);
    assert.deepEqual([r.light, r.title, r.other], ['none', 'Nothing marked yet', ['Extra fire', 'Enfeeble curse']]);
  }
});

test('no item, another item, and an unidentified waystone', async () => {
  const { checkWaystone } = await load();
  const sel = marks({ bad: ['Extra fire'] });
  assert.equal(checkWaystone('', groups, sel).title, 'No item under the mouse');
  assert.equal(checkWaystone('Item Class: Rings\nRarity: Rare\nX\nRuby Ring', groups, sel).title, 'That is not a waystone');
  const r = checkWaystone('Item Class: Waystones\nRarity: Rare\nWaystone (Tier 15)\n--------\nUnidentified', groups, sel);
  assert.deepEqual([r.light, r.title], ['yellow', 'Unidentified']);
});

test('the numbers a minimum looks for are on the line the data names', () => {
  for (const g of groups.filter((x) => x.use === 'min')) {
    assert.ok(g.options.every((o) => o.re.startsWith(g.line)), g.name);
  }
});
