const test = require('node:test');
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
