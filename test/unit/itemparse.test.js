const test = require('node:test');
const assert = require('node:assert/strict');
const ItemParse = require('../../renderer/itemparse.js');
const golden = require('./golden.js');

// what Ctrl+C in the game copies
const ITEMS = {
  rareRing: ['Item Class: Rings', 'Rarity: Rare', 'Doom Loop', 'Sapphire Ring', '--------', 'Requires: Level 20', '--------', 'Item Level: 82', '--------', '+12% to Cold Resistance (implicit)', '--------', '+45 to maximum Life', '+30% to Fire Resistance', '+22% to Lightning Resistance', '12% increased Rarity of Items found'].join('\n'),
  currency: ['Item Class: Stackable Currency', 'Rarity: Currency', 'Divine Orb', '--------', 'Stack Size: 3/10', '--------', 'Randomises the numeric values of the random modifiers on an item'].join('\n'),
  magicSword: ['Item Class: One Hand Swords', 'Rarity: Magic', 'Sharp Rusted Sword of Speed', '--------', 'Physical Damage: 20-38', 'Critical Hit Chance: 5.00%', 'Attacks per Second: 1.45', '--------', 'Item Level: 30', '--------', '+25% increased Physical Damage', '6% increased Attack Speed'].join('\n'),
  waystone: ['Item Class: Waystones', 'Rarity: Rare', 'Doom Passage', 'Waystone (Tier 15)', '--------', 'Waystone Tier: 15', 'Item Level: 79', '--------', '+40% increased Pack Size'].join('\n'),
  notAnItem: 'hello there',
  empty: '',
};

test('parse: what the copied text says', () => {
  golden('itemparse-parse', Object.fromEntries(Object.entries(ITEMS).map(([k, v]) => [k, ItemParse.parse(v)])));
});

test('query: the trade-site search built from an item with a few stats on', () => {
  const stats = { result: [{ id: 'explicit', label: 'Explicit', entries: [{ id: 'explicit.stat_3299347043', text: '# to maximum Life', type: 'explicit' }, { id: 'explicit.stat_3372524247', text: '#% to Fire Resistance', type: 'explicit' }, { id: 'explicit.stat_1', text: '#% increased Rarity of Items found', type: 'explicit' }] }, { id: 'implicit', label: 'Implicit', entries: [{ id: 'implicit.stat_1', text: '#% to Cold Resistance', type: 'implicit' }] }] };
  const out = {};
  for (const k of ['rareRing', 'magicSword', 'currency', 'waystone']) {
    const item = ItemParse.parse(ITEMS[k]);
    const f = ItemParse.filters(item, ItemParse.buildIndex(stats), stats);
    out[k] = { filters: f, query: ItemParse.query(item, f.filters, { rarity: 'any', useIlvl: true, corrupted: null }) };
  }
  golden('itemparse-query', out);
});

test('dps: martial weapons only', () => {
  const sword = ItemParse.parse(ITEMS.magicSword);
  golden('itemparse-dps', { sword: ItemParse.dps(sword), ring: ItemParse.dps(ItemParse.parse(ITEMS.rareRing)) });
});

test('a Normal belt: searched as Normal, with its charm slots (the game says Slots, the trade site Slot) and its stun threshold, as rolled', () => {
  const text = ['Item Class: Belts', 'Rarity: Normal', 'Heavy Belt', '--------', 'Requires: Level 50', '--------', 'Item Level: 80', '--------', 'Has 2 Charm Slots (implicit)', '21% increased Stun Threshold (implicit)'].join('\n');
  const stats = { result: [{ id: 'implicit', entries: [{ id: 'implicit.stat_1416292992', text: 'Has # Charm Slot' }, { id: 'implicit.stat_680068163', text: '#% increased Stun Threshold' }] }] };
  const item = ItemParse.parse(text), f = ItemParse.filters(item, ItemParse.buildIndex(stats), stats);
  assert.deepEqual(f.unmatched, []);
  assert.deepEqual(f.filters.map((x) => [x.id, x.on, x.min]), [['implicit.stat_1416292992', true, 2], ['implicit.stat_680068163', true, 17]]);
  const q = ItemParse.query(item, f.filters, { useBase: true });
  assert.equal(q.query.filters.type_filters.filters.rarity.option, 'normal');
  assert.deepEqual(q.query.stats[0].filters, [{ id: 'implicit.stat_1416292992', value: { min: 2 } }, { id: 'implicit.stat_680068163', value: { min: 17 } }]);
  const rare = ItemParse.query(ItemParse.parse(text.replace('Normal', 'Rare').replace('Heavy Belt', 'Doom Coil\nHeavy Belt')), [], { useBase: true });
  assert.equal(rare.query.filters.type_filters.filters.rarity.option, 'nonunique'); // a rare one is still searched among the non-unique ones
});

test('a Normal item: the lines the game does not tag are its implicits too; the search is Instant Buyout unless another is asked for', () => {
  const text = ['Item Class: Belts', 'Rarity: Normal', 'Heavy Belt', '--------', 'Item Level: 80', '--------', 'Has 2 Charm Slots', '21% increased Stun Threshold'].join('\n');
  assert.deepEqual(ItemParse.parse(text).mods.map((m) => m.tag), ['implicit', 'implicit']);
  const q = ItemParse.query(ItemParse.parse(text), [], {});
  assert.equal(q.query.status.option, 'securable');
  assert.equal(ItemParse.query(ItemParse.parse(text), [], { status: 'available' }).query.status.option, 'available');
});

test('a Magic item is searched as Magic ("Same as item"), not among the Rare ones too', () => {
  const text = ['Item Class: Gloves', 'Rarity: Magic', 'Robust Doubled Gauntlets of Combat', '--------', 'Item Level: 44', '--------', '+80 to maximum Life'].join(String.fromCharCode(10));
  const q = ItemParse.query(ItemParse.parse(text), [], { useBase: true });
  assert.equal(q.query.filters.type_filters.filters.rarity.option, 'magic');
  const picked = ItemParse.query(ItemParse.parse(text), [], { useBase: true, rarity: 'any' });
  assert.equal(picked.query.filters.type_filters.filters.rarity, undefined); // (a rarity picked by hand still replaces it)
});
