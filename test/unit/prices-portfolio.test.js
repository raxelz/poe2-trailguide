// renderer/features/prices/portfolio.js: the Market's portfolio. Reading the item the game copies, adding and counting, valuing with poe.ninja's rows, and the HTML.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

let P;
test.before(async () => { P = await import(pathToFileURL(path.join(__dirname, '..', '..', 'renderer', 'features', 'prices', 'portfolio.js')).href); });

const DIVINES = 'Item Class: Stackable Currency\nRarity: Currency\nDivine Orb\n--------\nStack Size: 12/20\n--------\nRight click this item then left click a modifiable item to apply it.';
const UNIQUE = 'Item Class: Belts\nRarity: Unique\nHeadhunter\nLeather Belt\n--------\nItem Level: 80\n--------\n+40 to maximum Life';
const RARE = 'Item Class: Rings\nRarity: Rare\nDoom Coil\nIron Ring\n--------\nItem Level: 75';
const MAGIC = 'Item Class: Boots\nRarity: Magic\nSturdy Iron Greaves of the Whale\n--------\nItem Level: 60';

test('readItem: a stack of currency is the name and the count of the stack', () => {
  assert.deepEqual(P.readItem(DIVINES), { name: 'Divine Orb', base: '', rarity: 'Currency', cls: 'Stackable Currency', qty: 12, stackable: true });
  assert.equal(P.readItem(DIVINES.replace('12/20', '1,234/5,000')).qty, 1234);
  assert.equal(P.readItem(DIVINES.replace('12/20', '0/20')).qty, 1); // a stack of nothing still counts as one
});

test('readItem: other items are one each: a unique has its name and base, a rare too, a magic item only its long name', () => {
  assert.deepEqual(P.readItem(UNIQUE), { name: 'Headhunter', base: 'Leather Belt', rarity: 'Unique', cls: 'Belts', qty: 1, stackable: false });
  assert.deepEqual(P.readItem(RARE), { name: 'Doom Coil', base: 'Iron Ring', rarity: 'Rare', cls: 'Rings', qty: 1, stackable: false });
  assert.deepEqual(P.readItem(MAGIC), { name: 'Sturdy Iron Greaves of the Whale', base: '', rarity: 'Magic', cls: 'Boots', qty: 1, stackable: false });
});

test('readItem: windows line endings and the trade markup are cleaned; what is not an item is null', () => {
  assert.equal(P.readItem(DIVINES.replace(/\n/g, '\r\n')).name, 'Divine Orb');
  assert.equal(P.readItem('Item Class: Rings\nRarity: Rare\n[Doom|Doom Coil]\nIron Ring').name, 'Doom Coil');
  for (const bad of ['', null, undefined, 'hello', 'Divine Orb', 'Item Class: Rings', 'Rarity: Rare\n--------\nItem Level: 5']) assert.equal(P.readItem(bad), null, JSON.stringify(bad));
});

const item = (name, qty = 1, base = '') => ({ name, base, rarity: 'Currency', cls: 'Stackable Currency', qty });
const opts = (n) => ({ now: 1000 + n, text: 'text' + n });

test('add: a new thing goes on top; the same thing again adds to its count', () => {
  const a = P.add([], item('Divine Orb', 12), opts(1));
  assert.deepEqual(a.list.map((e) => [e.id, e.name, e.qty]), [['p1', 'Divine Orb', 12]]);
  assert.deepEqual([a.added, a.merged, a.entry.at, a.entry.text], [12, false, 1001, 'text1']);
  const b = P.add(a.list, item('Chaos Orb', 5), opts(2));
  assert.deepEqual(b.list.map((e) => e.name), ['Chaos Orb', 'Divine Orb']);
  const c = P.add(b.list, item('divine  orb', 3), opts(3)); // same name, whatever the capitals and spaces
  assert.deepEqual(c.list.map((e) => [e.id, e.name, e.qty]), [['p2', 'Chaos Orb', 5], ['p1', 'Divine Orb', 15]]);
  assert.deepEqual([c.added, c.merged, c.entry.at, c.entry.text], [3, true, 1003, 'text3']);
  assert.equal(a.list[0].qty, 12); // the old list is left as it was
});

test('add: the same name on another base is another thing; at most 300 things are kept (the oldest go)', () => {
  const a = P.add([], item('Doom Coil', 1, 'Iron Ring'), opts(1)), b = P.add(a.list, item('Doom Coil', 1, 'Gold Ring'), opts(2));
  assert.equal(b.list.length, 2);
  let list = [];
  for (let i = 0; i < 305; i++) list = P.add(list, item('Thing ' + i), opts(i)).list;
  assert.equal(list.length, 300);
  assert.equal(list[0].name, 'Thing 304'); assert.equal(list.at(-1).name, 'Thing 5');
});

test('add: the very same copy as the one added last (the same stack pressed twice) is counted once; after something else it adds again', () => {
  const a = P.add([], item('Chaos Orb', 14), { now: 1, text: 'chaos 14' });
  const again = P.add(a.list, item('Chaos Orb', 14), { now: 1, text: 'chaos 14' });
  assert.equal(again.repeat, true);
  assert.equal(again.added, 0);
  assert.equal(again.list, a.list); // nothing changed
  assert.equal(again.entry.qty, 14);
  const b = P.add(a.list, item('Divine Orb', 2), { now: 1, text: 'divine 2' });
  const other = P.add(b.list, item('Chaos Orb', 14), { now: 1, text: 'chaos 14' }); // something else came in between: a second stack
  assert.deepEqual([other.repeat || false, other.entry.qty], [false, 28]);
});

test('add: the count cannot grow past a billion', () => {
  const a = P.add([], item('Gold', 999999999), opts(1));
  assert.equal(P.add(a.list, item('Gold', 999999999), opts(2)).entry.qty, 1e9);
});

test('setQty and remove', () => {
  let list = P.add(P.add([], item('A', 2), opts(1)).list, item('B', 3), opts(2)).list; // B, A
  assert.deepEqual(P.setQty(list, 'p1', '7').map((e) => [e.name, e.qty]), [['B', 3], ['A', 7]]);
  assert.equal(P.setQty(list, 'p1', 7.9).find((e) => e.id === 'p1').qty, 7); // whole numbers
  assert.equal(P.setQty(list, 'p1', 5e12).find((e) => e.id === 'p1').qty, 1e9);
  assert.deepEqual(P.setQty(list, 'p1', 0).map((e) => e.name), ['B']); // zero takes it out
  assert.deepEqual(P.setQty(list, 'p1', -4).map((e) => e.name), ['B']);
  assert.equal(P.setQty(list, 'p1', 'abc'), list); // not a number: nothing changes
  assert.equal(P.setQty(list, 'p1', ''), list); // an emptied box does not delete the entry
  assert.equal(P.setQty(list, 'p1', '  '), list);
  assert.deepEqual(P.setQty(list, 'nope', 9), list);
  assert.deepEqual(P.remove(list, 'p2').map((e) => e.name), ['A']);
  assert.deepEqual(P.remove(list, 'nope'), list);
  assert.equal(list.length, 2);
});

const rows = [
  { id: 'divine', name: 'Divine Orb', v: 1, ch: 4, n: 900 }, { id: 'chaos', name: 'Chaos Orb', v: 0.04, ch: -2, n: 5000 },
  { id: 'hh', name: 'Headhunter', v: 3.5, ch: null, n: 12 }, { id: 'hh2', name: 'Headhunter', v: 99, ch: 0, n: 2 },
];

test('priceIndex: by name, whatever the capitals; of two with one name the one with more listings', () => {
  const idx = P.priceIndex(rows);
  assert.equal(idx.get('divine orb').id, 'divine');
  assert.equal(idx.get('headhunter').id, 'hh');
  assert.equal(P.priceIndex([...rows].reverse()).get('headhunter').id, 'hh'); // not the order
  assert.equal(idx.size, 3);
});

test('summarize: what each is worth in Divine, the total, the most valuable first, and what has no price', () => {
  let list = [];
  for (const [name, qty, base] of [['Doom Coil', 1, 'Iron Ring'], ['Chaos Orb', 50, ''], ['Divine Orb', 12, ''], ['Headhunter', 1, 'Leather Belt']]) list = P.add(list, item(name, qty, base), opts(list.length + 1)).list;
  const s = P.summarize(list, P.priceIndex(rows));
  assert.deepEqual(s.lines.map((l) => [l.entry.name, l.value]), [['Divine Orb', 12], ['Headhunter', 3.5], ['Chaos Orb', 2], ['Doom Coil', null]]);
  assert.equal(s.total, 17.5);
  assert.deepEqual([s.priced, s.unpriced], [3, 1]);
  assert.equal(s.lines[3].row, null);
  assert.deepEqual(P.summarize([], P.priceIndex(rows)), { lines: [], total: 0, priced: 0, unpriced: 0 });
});

const helpers = { esc: (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), icon: (r, n) => `<img alt="${n}">`, money: (v) => v + ' div', pct: (c) => c + '%' };

test('view: the key, the total, a line for each, a button to look an unpriced one up, and a note while the prices are still loading', () => {
  let list = P.add(P.add([], item('Divine Orb', 12), opts(1)).list, item('Doom Coil', 1, 'Iron Ring'), opts(2)).list;
  const html = P.view(P.summarize(list, P.priceIndex(rows)), helpers, { key: 'Ctrl+Shift+Z', loading: false });
  assert.match(html, /<b>Ctrl\+Shift\+Z<\/b>/);
  assert.match(html, /Worth about <b>12 div<\/b>/);
  assert.match(html, /1 priced · 1 with no price/);
  assert.doesNotMatch(html, /still loading/);
  assert.equal((html.match(/<tr data-id=/g) || []).length, 2);
  assert.match(html, /data-id="p1"[\s\S]*value="12"/);
  assert.match(html, /no price/); assert.match(html, /class="pfcheck"/);
  assert.equal((html.match(/class="pfcheck"/g) || []).length, 1); // only the one without a price
  assert.match(P.view(P.summarize(list, P.priceIndex(rows)), helpers, { key: 'k', loading: true }), /still loading prices/);
});

test('view: nothing yet says so; a name from the game cannot put markup in the page', () => {
  assert.match(P.view(P.summarize([], new Map()), helpers, { key: 'k' }), /Nothing in your portfolio yet/);
  const evil = P.add([], { name: '<img src=x onerror=alert(1)>', base: '"><b>', rarity: 'Rare', cls: '', qty: 1 }, { id: '"><i>', now: 1, text: '' });
  const html = P.view(P.summarize(evil.list, new Map()), helpers, { key: '<u>k</u>' });
  assert.doesNotMatch(html, /<img src=x|<b>"|<i>|<u>k/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
});
