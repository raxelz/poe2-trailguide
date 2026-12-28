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

const item = (name, qty = 1, base = '') => ({ name, base, rarity: 'Currency', cls: 'Stackable Currency', qty, stackable: true });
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

test('add with replace: text without a stack size (a Cryptic Key in the game) leaves the count you set, and is one when new', () => {
  const key = P.readItem('Item Class: Stackable Currency\nRarity: Currency\nCryptic Key\n--------\nOpens an unopened Strongbox\n--------\nRight click this item then left click a Strongbox to open it.');
  assert.deepEqual([key.qty, key.stackable], [1, false]);
  const first = P.add([], key, { now: 1, text: 'key', replace: true });
  assert.equal(first.entry.qty, 1);
  const typed = P.setQty(first.list, first.entry.id, 17);
  const again = P.add(typed, key, { now: 2, text: 'key', replace: true });
  assert.deepEqual([again.entry.qty, again.added, again.merged], [17, 0, true]); // the hotkey on it again does not undo the 17
  assert.equal(P.add(typed, key, { now: 3, text: 'key' }).entry.qty, 18); // (adding still adds)
});

test('add with replace: the count becomes what was copied (not added to it), even for the very same stack pressed again', () => {
  const a = P.add([], item('Chaos Orb', 14), { now: 1, text: 'chaos 14', replace: true });
  assert.deepEqual([a.entry.qty, a.added, a.merged], [14, 14, false]); // new: the same as adding
  const again = P.add(a.list, item('Chaos Orb', 14), { now: 2, text: 'chaos 14', replace: true });
  assert.deepEqual([again.entry.qty, again.added, again.merged, again.repeat], [14, 0, true, undefined]); // no "same stack" check: the count is 14, it was 14
  const fewer = P.add(again.list, item('Chaos Orb', 6), { now: 3, text: 'chaos 6', replace: true });
  assert.deepEqual([fewer.entry.qty, fewer.added, fewer.list.length], [6, -8, 1]); // a smaller stack replaces it too
  assert.equal(P.add(fewer.list, item('Chaos Orb', 5), { now: 4, text: 'x' }).entry.qty, 11); // without replace it still adds
  assert.equal(P.add(fewer.list, item('Chaos Orb', 2e9), { now: 4, text: 'x', replace: true }).entry.qty, 1e9);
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

test('kinds: a colour for each, the same one every time; grouped, a header for each kind, the one with the most worth first and what has no price last', () => {
  assert.equal(P.kindHue('Currency'), P.kindHue(' currency ')); assert.notEqual(P.kindHue('Currency'), P.kindHue('Omens'));
  assert.equal(P.kindHue('Some Odd Kind'), P.kindHue('some odd kind')); assert.ok(P.kindHue('Some Odd Kind') >= 0 && P.kindHue('Some Odd Kind') < 360);
  assert.match(P.kindStyle('No price'), /--ks:0%/); assert.doesNotMatch(P.kindStyle('Currency'), /--ks/);
});

const helpers = { when: (t) => 'at ' + t, esc: (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), icon: (r, n) => `<img alt="${n}">`, money: (v) => Math.round(v * 1000) / 1000 + ' div', pct: (c) => Math.round(c * 10) / 10 + '%', val: (v) => v, fmt: (n) => String(Math.round(n * 100) / 100), date: (t) => 'day ' + Math.round(t / 864e5), uname: 'Divine', unit: () => '<b>Divine</b>', u: '<i class="pfu"></i>' };
const DAY = 864e5, NOW = 100 * DAY;
const annotated = (list, series = new Map(), range = '7') => P.annotate(P.summarize(list, P.priceIndex(rows)), series, { from: P.rangeStart(range, NOW), now: NOW });
const OPT = { key: 'Ctrl+Shift+Z', loading: false, range: '7', mode: 'value', sort: { key: 'value', dir: 'desc' } };

test('view: the key, the total, a line for each, a button to look an unpriced one up, and a note while the prices are still loading', () => {
  let list = P.add(P.add([], item('Divine Orb', 12), opts(1)).list, item('Doom Coil', 1, 'Iron Ring'), opts(2)).list;
  const html = P.view(annotated(list), helpers, OPT);
  assert.match(html, /<b>Ctrl\+Shift\+Z<\/b>/);
  assert.match(html, /Net worth<\/span><div class="pfbig">12<i class="pfu"><\/i><\/div>/);
  assert.match(html, /<div class="pfsub">1 with no price<\/div>/);
  assert.doesNotMatch(html, /loading prices/);
  assert.equal((html.match(/<tr data-id=/g) || []).length, 2);
  assert.match(html, /data-id="p1"[\s\S]*<span class="pfn"[^>]*>12<\/span>/);
  assert.match(html, /no price/); assert.match(html, /class="pfb pfcheck"/);
  assert.equal((html.match(/class="pfb pfcheck"/g) || []).length, 1); // only the one without a price
  assert.match(P.view(annotated(list), helpers, { ...OPT, loading: true }), /loading prices/);
});

test('view: nothing yet says so; a name from the game cannot put markup in the page', () => {
  assert.match(P.view(P.annotate(P.summarize([], new Map()), new Map(), { from: 0, now: NOW }), helpers, OPT), /Nothing in your portfolio yet/);
  const evil = P.add([], { name: '<img src=x onerror=alert(1)>', base: '"><b>', rarity: 'Rare', cls: '', qty: 1 }, { id: '"><i>', now: 1, text: '' });
  const html = P.view(P.annotate(P.summarize(evil.list, new Map()), new Map(), { from: 0, now: NOW }), helpers, { ...OPT, key: '<u>k</u>' });
  assert.doesNotMatch(html, /<img src=x|<b>"|"><i>|<u>k/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
});

test('ranges: where each starts, and what it is called', () => {
  assert.equal(P.rangeStart('7', NOW), NOW - 7 * DAY);
  assert.equal(P.rangeStart('30', NOW), NOW - 30 * DAY);
  assert.equal(P.rangeStart('all', NOW), 0);
  assert.equal(P.rangeStart('nonsense', NOW), NOW - 7 * DAY);
  assert.deepEqual(P.RANGES.map((r) => r[0]), ['1', '2', '3', '4', '5', '6', '7', '14', '30', 'all']);
  assert.deepEqual(['1', '6', '7', '14', 'all'].map(P.shortRange), [true, true, true, false, false]); // the 7 days of every row cover 1 to 7
  assert.equal(P.rangeLabel('1'), '1 day'); assert.equal(P.rangeLabel('3'), '3 days'); assert.equal(P.rangeStart('3', NOW), NOW - 3 * DAY);
  assert.equal(P.rangeLabel('all'), 'Season'); assert.equal(P.rangeLabel('x'), '7 days');
});

test('valueAt: the last price at or before the time; before the first one, the first', () => {
  const pts = [{ t: 10, v: 1 }, { t: 20, v: 2 }, { t: 30, v: 3 }];
  assert.deepEqual([5, 10, 15, 20, 29, 30, 99].map((t) => P.valueAt(pts, t)), [1, 1, 1, 2, 2, 3, 3]);
});

test('sparkSeries: the 7 days of a row (% from the first day) become prices that end at today\'s price; unusable weeks are null', () => {
  const s = P.sparkSeries({ v: 2 }, [0, 10, 20, 50, 100], NOW);
  assert.deepEqual(s.map((p) => Math.round(p.v * 1000) / 1000), [1, 1.1, 1.2, 1.5, 2]);
  assert.equal(s[s.length - 1].t, NOW); assert.equal(s[0].t, NOW - 4 * DAY);
  assert.equal(P.sparkSeries({ v: 2 }, [null, 0, null, 100], NOW).length, 2); // days with no data are skipped
  for (const [row, data] of [[{ v: 2 }, []], [{ v: 2 }, null], [{ v: 2 }, [null, null]], [{ v: 0 }, [0, 5]], [{ v: 2 }, [0, -100]], [{ v: 2 }, [5]]]) assert.equal(P.sparkSeries(row, data, NOW), null, JSON.stringify([row, data]));
});

test('timeline: the value of everything, day by day, ending at today\'s prices; a series that starts later is held at its first price; no history means it is left out', () => {
  const A = { qty: 2, pts: [{ t: 1 * DAY, v: 1 }, { t: 2 * DAY, v: 2 }, { t: 3 * DAY, v: 3 }], price: 4 }, B = { qty: 1, pts: [{ t: 2 * DAY, v: 10 }], price: 10 };
  const all = P.timeline([A, B], { from: 0, now: 4 * DAY });
  assert.deepEqual(all.points.map((p) => [p.t / DAY, p.v]), [[1, 12], [2, 14], [3, 16], [4, 18]]);
  assert.deepEqual([all.used, all.missing], [2, 0]);
  assert.deepEqual(P.timeline([A, B], { from: 2 * DAY, now: 4 * DAY }).points.map((p) => [p.t / DAY, p.v]), [[2, 14], [3, 16], [4, 18]]);
  assert.deepEqual(P.timeline([A, B], { from: 2.5 * DAY, now: 4 * DAY }).points.map((p) => [p.t / DAY, p.v]), [[2.5, 14], [3, 16], [4, 18]]); // starts on the day asked, at the price then
  const withNone = P.timeline([A, { qty: 5, pts: null, price: 1 }], { from: 0, now: 4 * DAY });
  assert.deepEqual([withNone.used, withNone.missing, withNone.points.length], [1, 1, 4]);
  assert.deepEqual(P.timeline([{ qty: 1, pts: null, price: 1 }], { from: 0, now: 4 * DAY }), { points: [], used: 0, missing: 1 });
  assert.deepEqual(P.timeline([], { from: 0, now: 1 }), { points: [], used: 0, missing: 0 });
});

test('changeOver and stats', () => {
  const pts = [{ t: 0, v: 2 }, { t: 5, v: 4 }];
  assert.deepEqual(P.changeOver(pts, 3, 5), { start: 4, pct: -25 });
  assert.deepEqual(P.changeOver(pts, 3, -9), { start: 2, pct: 50 });
  for (const bad of [[null, 1], [[], 1], [pts, 0], [pts, NaN]]) assert.equal(P.changeOver(bad[0], bad[1], 0), null);
  assert.equal(P.stats([{ t: 1, v: 1 }]), null);
  const s = P.stats([{ t: 1, v: 10 }, { t: 2, v: 15 }, { t: 3, v: 5 }, { t: 4, v: 12 }]);
  assert.deepEqual([s.change, Math.round(s.pct * 100) / 100, s.high.v, s.low.v, s.first.t, s.last.t], [2, 20, 15, 5, 1, 4]);
});

test('annotate: each line gets its change over the range and its share; the whole gets its graph, the best and the worst mover', () => {
  let list = P.add(P.add([], item('Chaos Orb', 50), opts(1)).list, item('Divine Orb', 12), opts(2)).list;
  const idOf = (name) => list.find((e) => e.name === name).id;
  const series = new Map([[idOf('Chaos Orb'), [{ t: NOW - 7 * DAY, v: 0.08 }, { t: NOW, v: 0.04 }]], [idOf('Divine Orb'), [{ t: NOW, v: 1 }]]]);
  const s = annotated(list, series, '7');
  const by = Object.fromEntries(s.lines.map((l) => [l.entry.name, l]));
  assert.deepEqual([by['Chaos Orb'].change.pct, by['Chaos Orb'].change.gain], [-50, -2]);
  assert.deepEqual([by['Divine Orb'].change.pct, by['Divine Orb'].change.gain], [0, 0]);
  assert.deepEqual([Math.round(by['Chaos Orb'].share), Math.round(by['Divine Orb'].share)], [14, 86]);
  assert.deepEqual([s.stats.first.v, s.stats.last.v, s.stats.change, s.stats.pct], [16, 14, -2, -12.5]);
  assert.equal(s.best, null); assert.equal(s.worst.entry.name, 'Chaos Orb');
  assert.deepEqual([s.used, s.missing], [2, 0]);
  const none = annotated(list, new Map(), '7'); // no series at all
  assert.deepEqual([none.points, none.stats, none.best, none.worst, none.lines[0].change], [[], null, null, null, null]);
  assert.equal(none.missing, 2);
  const rare = annotated(P.add(list, item('Doom Coil', 1, 'Iron Ring'), opts(3)).list, series, '7'); // an unpriced item is no part of it
  assert.deepEqual([rare.used, rare.missing, rare.lines.find((l) => l.entry.name === 'Doom Coil').share], [2, 0, null]);
});

test('sortLines: by each column in both directions; what has no value in the column is always last; equal ones, the more valuable first', () => {
  let list = [];
  for (const [name, qty, base] of [['Doom Coil', 1, 'Iron Ring'], ['Chaos Orb', 50, ''], ['Divine Orb', 12, ''], ['Headhunter', 1, 'Leather Belt']]) list = P.add(list, item(name, qty, base), opts(list.length + 1)).list;
  const series = new Map(list.map((e) => [e.id, [{ t: NOW - 7 * DAY, v: 1 }, { t: NOW, v: 1 }]]));
  const s = annotated(list, series, '7'), names = (key, dir) => P.sortLines(s.lines, key, dir).map((l) => l.entry.name);
  assert.deepEqual(names('value', 'desc'), ['Divine Orb', 'Headhunter', 'Chaos Orb', 'Doom Coil']);
  assert.deepEqual(names('value', 'asc'), ['Chaos Orb', 'Headhunter', 'Divine Orb', 'Doom Coil']); // Doom Coil has no price: last
  assert.deepEqual(names('name', 'asc'), ['Chaos Orb', 'Divine Orb', 'Doom Coil', 'Headhunter']);
  assert.deepEqual(names('name', 'desc'), ['Headhunter', 'Doom Coil', 'Divine Orb', 'Chaos Orb']);
  assert.deepEqual(names('qty', 'desc'), ['Chaos Orb', 'Divine Orb', 'Headhunter', 'Doom Coil']); // 1 and 1: the more valuable first
  assert.deepEqual(names('qty', 'asc'), ['Headhunter', 'Doom Coil', 'Divine Orb', 'Chaos Orb']);
  assert.deepEqual(names('each', 'desc'), ['Headhunter', 'Divine Orb', 'Chaos Orb', 'Doom Coil']);
  assert.deepEqual(names('each', 'asc'), ['Chaos Orb', 'Divine Orb', 'Headhunter', 'Doom Coil']);
  assert.deepEqual(names('change', 'desc').slice(-1), ['Doom Coil']); assert.deepEqual(names('change', 'asc').slice(-1), ['Doom Coil']);
  assert.deepEqual(names('share', 'desc'), ['Divine Orb', 'Headhunter', 'Chaos Orb', 'Doom Coil']);
  assert.deepEqual(names('nonsense', 'desc'), names('value', 'desc')); // an unknown column sorts by worth
  assert.deepEqual([P.firstDir('name'), P.firstDir('value'), P.firstDir('change')], ['asc', 'desc', 'desc']);
  assert.equal(s.lines[0].entry.name, 'Divine Orb'); // the summary itself is not reordered
});

test('chart: one hover column and one tip for every point, a dashed zero line for the performance, and the text of the tips is escaped', () => {
  const pts = [{ t: 0, v: -5 }, { t: DAY, v: 2 }, { t: 2 * DAY, v: 8 }];
  const o = { esc: helpers.esc, date: helpers.date, fmtY: (v) => v.toFixed(0), tip: (p) => '<b>' + p.v + '</b>' };
  const perf = P.chart(pts, { ...o, mode: 'perf' }), value = P.chart(pts.map((p) => ({ ...p, v: p.v + 10 })), { ...o, mode: 'value' });
  assert.equal((perf.match(/class="pfh"/g) || []).length, 3);
  assert.match(perf, /class="pz"/); assert.doesNotMatch(value, /class="pz"/);
  assert.match(perf, /&lt;b&gt;8&lt;\/b&gt;/); assert.doesNotMatch(perf, /<b>8<\/b>/);
  assert.match(perf, /stroke="#6cbf6a"/); // it ends above zero
  assert.match(P.chart([{ t: 0, v: 3 }, { t: 1, v: 1 }], { ...o, mode: 'value' }), /stroke="#d2553f"/); // it fell
  assert.match(P.chart([{ t: 0, v: 3 }], { ...o, mode: 'value' }), /<polyline/); // a single point does not break it
});

test('view: the range and the view you are on are marked, the column you sort by shows its arrow, and the graph says what it cannot show', () => {
  let list = P.add(P.add([], item('Chaos Orb', 50), opts(1)).list, item('Divine Orb', 12), opts(2)).list;
  const series = new Map([[list[0].id, [{ t: NOW - 7 * DAY, v: 0.5 }, { t: NOW - 3 * DAY, v: 0.9 }, { t: NOW, v: 1 }]]]); // only Divine has a history
  const shown = annotated(list, series, '7');
  const html = P.view(shown, helpers, { ...OPT, range: '14', mode: 'perf', sort: { key: 'name', dir: 'asc' } });
  assert.match(html, /<select id="pfrange"[^>]*>.*<option value="3">3 days<\/option>.*<option value="14" selected>14 days<\/option>.*<option value="all">Season<\/option><\/select>/);
  assert.match(html, /<button class="pfb on" data-pfm="perf">Performance<\/button>/);
  assert.match(html, /data-sort="name" title="Sort by item">Item ▲<\/th>/); assert.match(html, /data-sort="value" title="Sort by worth">Worth<\/th>/);
  assert.match(html, /data-sort="change" title="Sort by 14 days">14 days<\/th>/);
  assert.match(html, /class="pfchart"/); assert.match(html, /class="pz"/);
  assert.match(html, /1 of 2 priced items have no history for 14 days and are left out of the graph/);
  assert.match(html, /does not know what you held before you added it/);
  const body = (x) => x.slice(x.indexOf('<tbody>')); // the table, not the tiles above it
  assert.ok(body(html).indexOf('>Chaos Orb<') < body(html).indexOf('>Divine Orb<'), 'sorted by name, A first');
  const byValue = P.view(shown, helpers, OPT);
  assert.ok(body(byValue).indexOf('>Divine Orb<') < body(byValue).indexOf('>Chaos Orb<'), 'sorted by worth, the most first');
  assert.match(byValue, /Worth ▼<\/th>/);
  assert.match(P.view(shown, helpers, { ...OPT, history: 'loading', done: 1, total: 3 }), /Loading the price history… 1 of 3/);
  assert.match(P.view(annotated(list), helpers, OPT), /No price history yet/);
});

const rows2 = [{ id: 'divine', name: 'Divine Orb', v: 1, cat: 'Currency', n: 9 }, { id: 'chaos', name: 'Chaos Orb', v: 0.04, cat: 'Currency', n: 9 }, { id: 'exalted', name: 'Exalted Orb', v: 0.005, cat: 'Currency', n: 9 }, { id: 'hh', name: 'Headhunter', v: 3.5, cat: 'Uniques', n: 3 }];
// Chaos 50, Divine 12, Headhunter 1, Doom Coil 1 (no price)
function book() {
  let list = [];
  for (const [name, qty, base, price, n] of [['Chaos Orb', 50, '', 0.08, 1], ['Divine Orb', 12, '', 1, 2], ['Headhunter', 1, 'Leather Belt', 2, 3], ['Doom Coil', 1, 'Iron Ring', null, 4]]) list = P.add(list, item(name, qty, base), { now: n, text: 't' + n, price }).list;
  return list;
}
const sum2 = (list) => P.summarize(list, P.priceIndex(rows2));
const idIn = (list, name) => list.find((e) => e.name === name).id;

test('add: more of the same adds to its count and the newest is on top', () => {
  const a = P.add([], item('Chaos Orb', 10), { now: 1, text: 'a' }), b = P.add(a.list, item('Chaos Orb', 30), { now: 2, text: 'b' });
  assert.deepEqual([b.entry.qty, b.added, b.merged, b.list.length], [40, 30, true, 1]);
  assert.equal(P.add(b.list, item('Chaos Orb', 30), { now: 3, text: 'b' }).entry.qty, 70); // a plain add adds, even the same text
});

test('priceFor and note', () => {
  const idx = P.priceIndex(rows2);
  assert.deepEqual([P.priceFor(idx, 'chaos orb'), P.priceFor(idx, 'Doom Coil'), P.priceFor(idx, 'nothing')], [0.04, null, null]);
  let log = [];
  for (let i = 0; i < 5; i++) log = P.note(log, { t: i, kind: 'add', name: 'x' }, 3);
  assert.deepEqual(log.map((e) => e.t), [4, 3, 2]); // newest first, capped
});

test('allocation: by the kind of list each holding comes from, the biggest first, what has no price last and not counted', () => {
  const s = sum2(book()), g = P.allocation(s.lines, s.total);
  assert.deepEqual(g.map((x) => [x.name, x.count]), [['Currency', 2], ['Uniques', 1], ['No price', 1]]);
  assert.deepEqual(g.map((x) => Math.round(x.share)), [80, 20, 0]); // 14 of 17.5, 3.5 of 17.5
  assert.deepEqual(P.allocation([], 0), []);
});

test('annotate: the change since a day ago, the biggest holding, and the series of each line', () => {
  const list = book(), s0 = sum2(list), NOW2 = 50 * DAY;
  const spark = new Map([[idIn(list, 'Chaos Orb'), [{ t: NOW2 - DAY, v: 0.05 }, { t: NOW2, v: 0.04 }]]]);
  const full = new Map([[idIn(list, 'Chaos Orb'), [{ t: 1, v: 0.2 }, { t: NOW2, v: 0.04 }]]]);
  const s = P.annotate(s0, new Map(), { from: 0, now: NOW2, spark, full });
  const by = Object.fromEntries(s.lines.map((l) => [l.entry.name, l]));
  assert.deepEqual([Math.round(by['Chaos Orb'].day.pct * 1e6) / 1e6, Math.round(by['Chaos Orb'].day.gain * 1e6) / 1e6], [-20, -0.5]);
  assert.equal(by['Divine Orb'].day, null); // no 7 days: no "today"
  assert.deepEqual([Math.round(s.day.gain * 1e6) / 1e6, Math.round(s.day.pct * 1e6) / 1e6], [-0.5, -20]);
  assert.equal(s.biggest.entry.name, 'Divine Orb');
  assert.equal(by['Chaos Orb'].full.length, 2); assert.equal(by['Divine Orb'].full, null);
  const none = P.annotate(sum2([]), new Map(), { from: 0, now: NOW2 });
  assert.deepEqual([none.day, none.biggest], [null, null]);
});

test('sortLines: by the change over the range (the biggest first; no change last)', () => {
  const s = P.annotate(sum2(book()), new Map([[idIn(book(), 'Chaos Orb'), [{ t: 0, v: 0.08 }, { t: 49 * DAY, v: 0.08 }]]]), { from: 0, now: 50 * DAY });
  assert.equal(P.sortLines(s.lines, 'change', 'desc')[0].entry.name, 'Chaos Orb'); // a line that has a change is before those that have none
  assert.equal(P.sortLines(s.lines, 'pl', 'desc').length, 4); // a column that is no longer there (an old saved choice) falls back to the worth
});

const OPT2 = { ...OPT, tab: 'pos', sel: null, log: [], cashIds: ['divine', 'exalted', 'chaos'], now: 50 * DAY };
const shown2 = (extra = {}) => { const list = book(), series = new Map(list.map((e) => [e.id, [{ t: 50 * DAY - 7 * DAY, v: 1 }, { t: 50 * DAY, v: 1 }]])); return P.annotate(sum2(list), series, { from: 43 * DAY, now: 50 * DAY, ...extra }); };

test('view: the headline, the figures, the three tabs, the columns, and the currency on hand', () => {
  const list = book(), spark = new Map([[idOf(list, 'Chaos Orb'), [{ t: 49 * DAY, v: 0.05 }, { t: 50 * DAY, v: 0.04 }]]]);
  const html = P.view(shown2({ spark }), helpers, OPT2);
  assert.match(html, /Net worth<\/span><div class="pfbig">17.5<i class="pfu"><\/i><\/div>/);
  assert.match(html, /Change, 7 days<\/span><div class="pfday down">−45.5<i class="pfu"><\/i> <small>−72%<\/small>/);
  assert.doesNotMatch(html, /P&amp;L|Cost basis|Unrealized/); // there is no way to know what anything cost, so there is no profit or loss
  assert.doesNotMatch(html, /Biggest holding|Best mover|Worst mover|Values in/); // the overview is the worth and its change, nothing else
  assert.match(html, /<button class="pfb on" data-pft="pos">Positions<\/button><button class="pfb" data-pft="alloc">Allocation<\/button><button class="pfb" data-pft="act">Activity<\/button>/);
  for (const col of ['Item', 'Last', '7 days', 'Count', 'Worth']) assert.match(html, new RegExp('<th class="srt [^"]*" data-sort="[a-z]+" title="Sort by [^"]*">' + col));
  assert.match(html, /Currency on hand/); assert.match(html, /Divine Orb<\/span><span class="n">12<\/span><span class="n">12<i class="pfu"><\/i><\/span>/);
  assert.doesNotMatch(html, /Exalted Orb/); // not held
  assert.equal((html.match(/class="pfsp"/g) || []).length, 3); // every priced position has its own small graph
  assert.doesNotMatch(html, /pfdetrow/); assert.doesNotMatch(html, /class="pfq"/); // the count is typed in a position's details
  assert.equal((html.match(/data-step="1"/g) || []).length, 4); assert.equal((html.match(/data-step="-1"/g) || []).length, 4); assert.equal((html.match(/data-rm="1"/g) || []).length, 4); // every row: an arrow up, an arrow down, a cross
  assert.ok((html.match(/class="pfu"/g) || []).length > 10); // the unit's picture is after every amount
  assert.equal((html.match(/<tr data-id=/g) || []).length, 4);
});
function idOf(list, name) { return list.find((e) => e.name === name).id; }

test('view: an open position shows its figures, a remove button and its own graph; one with no price says so', () => {
  const list = book(), chaos = idOf(list, 'Chaos Orb'), doom = idOf(list, 'Doom Coil');
  const full = new Map([[chaos, [{ t: 1 * DAY, v: 0.2 }, { t: 50 * DAY, v: 0.04 }]]]);
  const html = P.view(shown2({ full }), helpers, { ...OPT2, sel: chaos });
  assert.match(html, new RegExp('class="pfdet" data-id="' + chaos + '"'));
  assert.match(html, /class="pfb pfx"[^>]*>Remove<\/button>/);
  assert.doesNotMatch(html, /pfcost|Cost each/);
  assert.match(html, /Season low – high<\/td><td class="">0.04 – 0.2<i class="pfu"><\/i><\/td>/);
  assert.match(html, /<tr data-id="[^"]+"(?: data-tip="[^"]*")? class=" sel"/);
  assert.equal((html.match(/class="pfchart"/g) || []).length, 2); // the whole one and this one's
  assert.match(html, /class=" sel">(?:(?!<tr )[\s\S])*<\/tr><tr class="pfdetrow"><td colspan="7"><div class="pfdet"/); // the details are the row right under their position
  assert.equal((html.match(/class="pfdetrow"/g) || []).length, 1);
  const noPrice = P.view(shown2(), helpers, { ...OPT2, sel: doom });
  assert.match(noPrice, /poe.ninja has no price for this one/); assert.match(noPrice, /class="pfb pfx"/);
  assert.doesNotMatch(P.view(shown2(), helpers, { ...OPT2, sel: 'gone' }), /class="pfdet"/); // an id that is no longer there opens nothing
});

test('view: the Allocation tab and the Activity tab', () => {
  const alloc = P.view(shown2(), helpers, { ...OPT2, tab: 'alloc' });
  assert.match(alloc, /By kind/); assert.match(alloc, /Biggest positions/); assert.match(alloc, /Currency/); assert.match(alloc, /no price, not counted/);
  assert.doesNotMatch(alloc, /<table class="pf"/);
  const none = P.view(shown2(), helpers, { ...OPT2, tab: 'act' });
  assert.match(none, /Nothing yet: every add/);
  const log = [{ t: 5, kind: 'add', name: 'Chaos <b>', qty: 50, total: 50, price: 0.08 }, { t: 4, kind: 'remove', name: 'Divine Orb', qty: -3, total: 0, price: null }, { t: 3, kind: 'count', name: 'X', qty: 2, total: 9, price: 1 }];
  const act = P.view(shown2(), helpers, { ...OPT2, tab: 'act', log });
  assert.match(act, /at 5/); assert.match(act, /Added/); assert.match(act, /Removed/); assert.match(act, /Count changed/);
  assert.match(act, /Chaos &lt;b&gt;/); assert.doesNotMatch(act, /Chaos <b>/);
  assert.match(act, /class="up">\+50/); assert.match(act, /class="down">−3/);
  assert.match(act, /no price/);
});

test('sparkline: green when it ended higher, red when lower, nothing without a price or a series; chart: the small size has its own box', () => {
  const pts = [{ t: 1 * DAY, v: 1 }, { t: 2 * DAY, v: 2 }, { t: 3 * DAY, v: 1.5 }];
  const up = P.sparkline(pts, 0, 4 * DAY, 3), down = P.sparkline(pts, 0, 4 * DAY, 0.5);
  assert.match(up, /^<svg class="pfsp"/); assert.match(up, /stroke="#6cbf6a"/); assert.match(down, /stroke="#d2553f"/);
  assert.equal((up.match(/(\d|\.)+,(\d|\.)+/g) || []).length, 4); // three points and today's price
  assert.equal(P.sparkline(null, 0, 4 * DAY, 3), ''); assert.equal(P.sparkline(pts, 0, 4 * DAY, 0), ''); assert.equal(P.sparkline([], 0, 4 * DAY, 1), '');
  assert.equal(P.sparkline(pts, 3.5 * DAY, 4 * DAY, 1), P.sparkline([pts[2]], 3.5 * DAY, 4 * DAY, 1)); // the last price before the range starts it, as for the change
  assert.equal(P.sparkline([pts[2]], 3 * DAY, 3 * DAY, 1), ''); // nothing before, nothing inside: only today's price is left
  // the colour agrees with the % over the range: the price at its start is the last one at or before it, even a moment before
  const wk = P.sparkSeries({ v: 2.5 }, [0, 100, 200, 50, 80, 100], 10 * DAY), from = 10 * DAY + 3 - 3 * DAY; // 3 days, a moment later than the series' own days
  assert.ok(P.changeOver(wk, 2.5, from).pct < 0); assert.match(P.sparkline(wk, from, 10 * DAY + 3, 2.5), /#d2553f/); // 3.75 three days ago → 2.5 now: down, and red (it began one day later, at 1.875, and was green)
  assert.ok(P.changeOver(wk, 5, from).pct > 0); assert.match(P.sparkline(wk, from, 10 * DAY + 3, 5), /#6cbf6a/);
  const o = { esc: helpers.esc, date: helpers.date, fmtY: (v) => v.toFixed(0), tip: () => '', mode: 'value' };
  assert.match(P.chart(pts, o), /viewBox="0 0 360 76"/); assert.match(P.chart(pts, { ...o, small: true }), /viewBox="0 0 300 150"/);
});

test('tableHtml: the head and the rows alone, the open position with its details right under it', () => {
  const list = book(), id = idOf(list, 'Chaos Orb'), s = shown2(), html = P.tableHtml(s, helpers, { ...OPT2, sel: id });
  assert.match(html, /^<thead>/); assert.doesNotMatch(html, /<table class="pf"/);
  assert.equal((html.match(/<tr data-id=/g) || []).length, 4); assert.equal((html.match(/class="pfdetrow"/g) || []).length, 1);
  assert.equal(P.detailRowHtml(s.lines.find((l) => l.entry.id === id), helpers, OPT2).slice(0, 25), '<tr class="pfdetrow"><td ');
});

test('chart: the scale is on both sides, every point carries what it says, and the line above the graph starts with the last one', () => {
  const pts = [{ t: 0, v: 10 }, { t: DAY, v: 12 }, { t: 2 * DAY, v: 15 }];
  const html = P.chart(pts, { esc: helpers.esc, date: helpers.date, fmtY: (v) => v.toFixed(0), tip: (p, prev) => 'day ' + p.t / DAY + ' · ' + p.v + (prev ? ' after ' + prev.v : ''), mode: 'value', unit: '<i class="pfu"></i>' });
  assert.equal((html.match(/<text x="[\d.]+" y="[\d.]+"( text-anchor="end")?>\d+<\/text>/g) || []).length, 6); // three values at the left, the same three at the right
  assert.match(html, /<text x="35" y="[\d.]+" text-anchor="end">\d+<\/text>/); assert.match(html, /<text x="325" y="[\d.]+">\d+<\/text>/); // the right side starts where the graph ends
  assert.match(html, /<g class="pfh" data-tip="day 1 · 12 after 10">/);
  assert.match(html, /^<div class="pfrd" data-def="day 2 · 15 after 12"><span>day 2 · 15 after 12<\/span><i class="pfu"><\/i><\/div><svg/);
  assert.doesNotMatch(html, /<title>/);
});

test('losers: only what lost value over the range, the biggest loss in worth first; what has no history for it is counted, not judged', () => {
  const s = shown2(), l = P.losers(s);
  assert.deepEqual(l.lost.map((x) => x.entry.name), ['Chaos Orb']); // 1 → 0.04 while the others held or rose
  assert.equal(Math.round(l.total * 100) / 100, -48); assert.deepEqual([l.judged, l.unjudged], [3, 0]);
  const none = P.annotate(sum2(book()), new Map(), { from: 43 * DAY, now: 50 * DAY }); // no series at all: nothing can be judged
  assert.deepEqual([P.losers(none).lost.length, P.losers(none).judged, P.losers(none).unjudged], [0, 0, 3]);
  const html = P.view(s, helpers, { ...OPT2, tab: 'loss' });
  assert.match(html, /<button class="pfb on" data-pft="loss">Losers <small>1<\/small><\/button>/);
  assert.match(html, /1 of 3 positions lost value over 7 days/);
  assert.match(html, /<button class="pfb on" data-pft="loss">Losers <small>1<\/small><\/button>/); assert.match(P.view(s, helpers, OPT2), /data-pft="loss">Losers <small>1<\/small>/); // the count is on the tab, whatever tab is open assert.doesNotMatch(html, /in all/);
  assert.match(html, /data-lsort="lost" title="Sort by lost">Lost ▼<\/th>/); assert.match(html, /data-lsort="qty"/);
  assert.match(html, /<b>Chaos Orb<\/b>/); assert.doesNotMatch(html, /<b>Headhunter<\/b>/); assert.match(html, /class="pfsp"/);
  assert.match(html, /<tr data-id="p1"/); assert.doesNotMatch(html, /data-lid/); assert.doesNotMatch(html, /<b>Headhunter<\/b>/); assert.match(html, /data-step="-1"/); assert.match(html, /data-rm="1"/); assert.match(html, /id="pfrange"/); assert.ok(html.indexOf("id=\"pfmode\"") < html.indexOf("class=\"pftabs\"")); // the overview (with the graph) comes before the tabs
  assert.match(P.view(none, helpers, { ...OPT2, tab: 'loss' }), /No price history for this range yet/);
  assert.equal(P.view(s, helpers, { ...OPT2, tab: 'loss', lsort: { key: 'change', dir: 'asc' } }).includes('data-lsort="change" title="Sort by 7 days">7 days ▲</th>'), true);
  // two losers: sorted by the loss in worth (50 Chaos fell more than 1 Headhunter), or by the change in % the other way round
  const two = shown2({ spark: new Map() }); two.lines.find((x) => x.entry.name === 'Headhunter').change = { start: 4, pct: -12.5, gain: -0.5 };
  const names = (key, dir) => P.sortLines(P.losers(two).lost, key, dir).map((x) => x.entry.name);
  assert.deepEqual(names('lost', 'desc'), ['Chaos Orb', 'Headhunter']); assert.deepEqual(names('change', 'asc'), ['Chaos Orb', 'Headhunter']); assert.deepEqual(names('name', 'asc'), ['Chaos Orb', 'Headhunter']); assert.deepEqual(names('lost', 'asc'), ['Headhunter', 'Chaos Orb']);
  assert.deepEqual([P.lossDir('change'), P.lossDir('name'), P.lossDir('lost'), P.lossDir('qty')], ['asc', 'asc', 'desc', 'desc']);
});

test('view: a button for adding an item (paste one or add by name), in every state', () => {
  const html = P.view(shown2(), helpers, OPT2), empty = P.view(P.annotate(P.summarize([], new Map()), new Map(), { from: 0, now: NOW }), helpers, OPT);
  for (const h of [html, empty]) { assert.match(h, /<button id="pfadd" class="pfb add"[^>]*>＋ Add item<\/button>/); assert.doesNotMatch(h, /id="pfnum"|id="pfaddf"|id="pfclip"/); } // (the adding is done in a window, not in the line)
  assert.match(html, /<button id="pfclear" class="pfb del"[^>]*>🗑 Clear all<\/button>/); // only over a table of positions
});

test('filter: by name, base or kind, in Positions and in Losers; the tab count and the totals stay about everything', () => {
  const s = shown2(), names = (q) => P.matching(s.lines, q).map((l) => l.entry.name);
  assert.deepEqual(names('chaos'), ['Chaos Orb']); assert.deepEqual(names('  HEAD '), ['Headhunter']);
  assert.deepEqual(names('leather'), ['Headhunter']); // its base
  assert.deepEqual(names('uniques'), ['Headhunter']); // its kind
  assert.equal(names('').length, 4); assert.equal(names(undefined).length, 4); assert.deepEqual(names('zzz'), []);
  const rows = (html) => (html.match(/<tr data-id=/g) || []).length;
  assert.equal(rows(P.view(s, helpers, { ...OPT2, q: 'orb' })), 2); // Chaos Orb and Divine Orb
  assert.match(P.view(s, helpers, { ...OPT2, q: 'zzz' }), /No position matches “zzz”/);
  assert.match(P.view(s, helpers, { ...OPT2, q: '<b>' }), /No position matches “&lt;b&gt;”/); // typed text cannot put markup in the page
  assert.match(P.view(s, helpers, { ...OPT2, q: 'chaos' }), /<input id="pfname" type="search" data-filter="1" value="chaos"/);
  const loss = (q) => P.view(s, helpers, { ...OPT2, tab: 'loss', q });
  assert.match(loss('chaos'), /1 of 1 positions lost value/); assert.match(loss('head'), /None of your matching positions lost value over 7 days/);
  assert.match(loss('head'), /id="pfname"[^>]*data-filter/); assert.match(P.view(s, helpers, { ...OPT2, q: 'head' }), /data-pft="loss">Losers <small>1<\/small>/);
});

test('grouped by kind: a header for each kind with what it holds, in the Positions and the Losers tables; flat, none; the kind is a coloured tag under the name', () => {
  const s = shown2();
  const flat = P.view(s, helpers, OPT2);
  assert.doesNotMatch(flat, /pfgh/); assert.match(flat, /<i class="kd" style="--k:48">Currency<\/i>/); assert.match(flat, /id="pfgroup" class="pfb grp" data-pfg="kind"/); // (the button sets what it is not now)
  const grouped = P.view(s, helpers, { ...OPT2, group: 'kind' });
  const heads = [...grouped.matchAll(/<tr class="pfgh" data-fold="[^"]*" title="[^"]*"><td colspan="7"><b class="pfcar">▾<\/b><span class="kd" style="[^"]*">([^<]*)<\/span><small>(.*?)<\/small>/g)].map((m) => [m[1], m[2].replace(/<[^>]*>/g, '')]);
  assert.deepEqual(heads.map((x) => x[0]), ['Currency', 'Uniques', 'No price']);
  assert.match(heads[0][1], /^2 positions · worth /); assert.match(heads[2][1], /^1 position · worth 0/);
  assert.match(grouped, /id="pfgroup" class="pfb grp on" data-pfg="none"/); assert.doesNotMatch(grouped, /<i class="kd"/); assert.equal((grouped.match(/<tr data-id=/g) || []).length, 4);
  assert.match(P.view(s, helpers, { ...OPT2, tab: 'alloc' }), /class="bar" style="--k:48"/);
});

test('gainers: the same table as the Positions, of what rose, the biggest gain first; its own sort, its count on the tab, and a position can be opened', () => {
  const s = shown2(), g = P.gainers(s);
  assert.deepEqual(g.gained.map((x) => x.entry.name), ['Headhunter']); // in this book the others held or fell
  const up = shown2({ spark: new Map() }); up.lines.find((x) => x.entry.name === 'Headhunter').change = { start: 1, pct: 100, gain: 1 }; up.lines.find((x) => x.entry.name === 'Divine Orb').change = { start: 10, pct: 20, gain: 2 };
  assert.deepEqual(P.gainers(up).gained.map((x) => x.entry.name), ['Divine Orb', 'Headhunter']);
  assert.deepEqual(P.sortLines(P.gainers(up).gained, 'gained', 'asc').map((x) => x.entry.name), ['Headhunter', 'Divine Orb']);
  const html = P.view(up, helpers, { ...OPT2, tab: 'gain', sel: idIn(book(), 'Headhunter') });
  assert.match(html, /<button class="pfb on" data-pft="gain">Gainers <small class="g">2<\/small><\/button>/);
  assert.match(html, /2 of 3 positions gained value over 7 days/);
  assert.match(html, /data-lsort="gained" title="Sort by gained">Gained ▼<\/th>/); assert.doesNotMatch(html, /Sort by lost/);
  assert.match(html, /<tr data-id="[^"]*"/); assert.match(html, /<tr class="pfdetrow"><td colspan="7">/); assert.doesNotMatch(html, /<b>Chaos Orb<\/b>/);
  assert.match(P.view(s, helpers, { ...OPT2, tab: 'gain', q: 'chaos' }), /None of your matching positions gained value over 7 days/);
  assert.equal(P.moverDir('gain', 'change'), 'desc'); assert.equal(P.moverDir('loss', 'change'), 'asc');
  const grouped = P.view(up, helpers, { ...OPT2, tab: 'gain', group: 'kind' });
  assert.match(grouped, /<small>1 position · gained \+?1<i class="pfu"><\/i><\/small>/);
});

test('rebase: in another unit than the Divine, what is worth the same stays level, and the unit itself is flat', () => {
  const D = 864e5, unit = [{ t: 0, v: 0.2 }, { t: 6 * D, v: 0.1 }]; // the unit lost half its value against the Divine over the week
  const level = P.rebase([{ t: 0, v: 1 }, { t: 6 * D, v: 1 }], unit, 0.1); // a Divine held for the week: worth 5 units, then 10 (in Divine at the unit's price now: 0.5, then 1)
  assert.deepEqual(level.map((p) => Math.round(p.v * 1000) / 1000), [0.5, 1]);
  const self = P.rebase(unit, unit, 0.1); // the unit itself: always the unit's price now
  assert.deepEqual(self.map((p) => Math.round(p.v * 1000) / 1000), [0.1, 0.1]);
  const mid = P.rebase([{ t: 3 * D, v: 0.15 }], unit, 0.1); // between two points of the unit's: its price is read between them
  assert.equal(Math.round(mid[0].v * 1000) / 1000, 0.1);
  assert.equal(P.rebase(null, unit, 0.1), null); assert.deepEqual(P.rebase([{ t: 0, v: 1 }], [], 0.1), [{ t: 0, v: 1 }]); assert.deepEqual(P.rebase([{ t: 0, v: 1 }], unit, 0), [{ t: 0, v: 1 }]);
});

test('folding: the overview shrinks to a line, the currency on hand to its header and a kind to its header; the rest stays', () => {
  const s = shown2(), open = P.view(s, helpers, OPT2);
  assert.match(open, /class="pfstats"/); assert.match(open, /<span class="pfl" data-fold="overview"[^>]*><b class="pfcar">▾<\/b>Net worth<\/span>/); assert.doesNotMatch(open, />Overview</); assert.match(open, /Currency on hand<\/div>\s*<div class="pfcr">/);
  const shut = P.view(s, helpers, { ...OPT2, fold: { overview: 1, cash: 1 } });
  assert.doesNotMatch(shut, /class="pfstats"/); assert.match(shut, /<div class="pfsec" data-fold="overview"[^>]*><b class="pfcar">▸<\/b>Net worth<span class="n">Net worth /);
  assert.match(shut, /<div class="pfsec" data-fold="cash"[^>]*><b class="pfcar">▸<\/b>Currency on hand<span class="n">/); assert.doesNotMatch(shut, /class="pfcr"/);
  assert.match(shut, /<select id="pfrange"/); assert.match(shut, /<table class="pf">/); // the graph and the table are still there
  const grouped = P.view(s, helpers, { ...OPT2, group: 'kind', fold: { 'kind:Currency': 1 } });
  assert.match(grouped, /<tr class="pfgh" data-fold="kind:Currency"[^>]*><td colspan="7"><b class="pfcar">▸<\/b>/); assert.match(grouped, /<tr class="pfgh" data-fold="kind:Uniques"[^>]*><td colspan="7"><b class="pfcar">▾<\/b>/);
  assert.equal((grouped.match(/<tr data-id=/g) || []).length, 2); // the 2 currencies are out of sight: Headhunter and the one with no price remain
});

test('everything over a table is one line: the range, the filter box, Add item, Group and Clear all', () => {
  const html = P.view(shown2(), helpers, OPT2);
  const bars = html.match(/<div class="pfbar">/g) || [];
  assert.equal(bars.length, 1);
  const bar = html.slice(html.indexOf('<div class="pfbar">'), html.indexOf('id="pfclear"') + 200);
  for (const id of ['pfrange', 'pfname', 'pfadd', 'pfgroup', 'pfclear']) assert.match(bar, new RegExp('id="' + id + '"'), id + ' is in the line');
  assert.doesNotMatch(html, /class="pfsearch"|class="pfaddbar"|class="pfctl"/); // the old three rows are gone
  const alloc = P.view(shown2(), helpers, { ...OPT2, tab: 'alloc' }); // a page with no table: only Add item, and no filter
  assert.match(alloc, /id="pfadd"/);
  assert.doesNotMatch(alloc, /id="pfrange"|id="pfgroup"|id="pfclear"|id="pfname"|data-filter/);
});
