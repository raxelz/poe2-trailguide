// The Market's pure helpers (renderer/features/prices): how a price is written, which currency is shown, the week's change, the flip finder.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');

const load = (f) => import(pathToFileURL(path.join(__dirname, '..', '..', 'renderer', 'features', 'prices', f)).href);
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} is not ${b}`);

// ── format.js ──
test('fmt writes a price with a sensible number of digits', async () => {
  const { fmt } = await load('format.js');
  assert.equal(fmt(null), '—');
  assert.equal(fmt(undefined), '—');
  assert.equal(fmt(NaN), '—');
  assert.equal(fmt(Infinity), '—');
  assert.equal(fmt(0), '0.0');
  assert.equal(fmt(0.0004), '0.00040');
  assert.equal(fmt(0.012), '0.012');
  assert.equal(fmt(0.5), '0.5');
  assert.equal(fmt(1), '1');
  assert.equal(fmt(1.5), '1.5');
  assert.equal(fmt(12.345), '12.35'); // two decimals
  assert.equal(fmt(99.99), '99.99');
  assert.equal(fmt(100), '100');
  assert.equal(fmt(1234.5), (1235).toLocaleString()); // rounded, with the group separator of the locale
});

test('pct writes a change with a sign, and thousands as k', async () => {
  const { pct } = await load('format.js');
  assert.equal(pct(12.4), '+12%');
  assert.equal(pct(-12.6), '−13%'); // a real minus sign
  assert.equal(pct(0), '0%');
  assert.equal(pct(999), '+999%');
  assert.equal(pct(1500), '+1.5k%');
  assert.equal(pct(-2000), '−2k%');
});

test('heatColor: grey for no data, greener the more it rose, redder the more it fell, no more than at 40%', async () => {
  const { heatColor } = await load('format.js');
  assert.equal(heatColor(null), 'rgba(80,72,60,.6)');
  assert.equal(heatColor(0), 'rgba(40,70,45,.92)');
  assert.equal(heatColor(40), 'rgba(60,180,65,.92)');
  assert.equal(heatColor(400), heatColor(40));
  assert.equal(heatColor(-40), 'rgba(210,60,45,.92)');
  assert.equal(heatColor(-400), heatColor(-40));
});

// ── rates.js ──
const market = (o = {}) => ({ primaryId: 'divine', rates: { exalted: 100, chaos: 50 }, unitId: '', nm: { divine: 'Divine Orb', exalted: 'Exalted Orb' }, unit: 'Divine Orb', ...o });

test('rateOf: the primary currency is 1, others come from the rates, unknown ones are 0', async () => {
  const r = await load('rates.js');
  const s = market();
  assert.equal(r.rateOf(s, 'divine'), 1);
  assert.equal(r.rateOf(s, 'exalted'), 100);
  assert.equal(r.rateOf(s, 'nothing'), 0);
  assert.equal(r.rateOf(market({ rates: null }), 'exalted'), 0);
});

test('uid is the unit picked at the top if it has a rate, else the primary; val and uname follow it', async () => {
  const r = await load('rates.js');
  assert.equal(r.uid(market()), 'divine');
  assert.equal(r.uid(market({ unitId: 'exalted' })), 'exalted');
  assert.equal(r.uid(market({ unitId: 'gone' })), 'divine'); // a saved pick with no rate any more
  assert.equal(r.val(market(), 2), 2);
  assert.equal(r.val(market({ unitId: 'exalted' }), 2), 200);
  assert.equal(r.uname(market({ unitId: 'exalted' })), 'Exalted Orb');
  assert.equal(r.uname(market({ unitId: 'chaos' })), 'chaos'); // no name known: its id
  assert.equal(r.uname(market({ nm: {} })), 'Divine Orb'); // the primary: poe.ninja's own name
});

test('units lists the primary and every currency with a rate, once each', async () => {
  const r = await load('rates.js');
  assert.deepEqual(r.units(market()), ['divine', 'exalted', 'chaos']);
  assert.deepEqual(r.units(market({ rates: { divine: 1, chaos: 0, exalted: 100 } })), ['divine', 'exalted']); // a rate of 0 is no rate
  assert.deepEqual(r.units(market({ primaryId: '' })), ['exalted', 'chaos']);
});

test('divOf turns a price into Divine whatever unit poe.ninja uses', async () => {
  const r = await load('rates.js');
  assert.equal(r.divOf(market(), 5), 5);
  assert.equal(r.divOf(market({ primaryId: 'exalted', rates: { divine: 0.01 } }), 500), 5);
  assert.equal(r.divOf(market({ primaryId: 'exalted', rates: {} }), 500), 500); // no Divine rate: left as it is
});

// ── change.js ──
const row = (id, o = {}) => ({ id, chRaw: 0, sparkRaw: [], ...o });

test('the change of an item that trades against the primary currency is poe.ninja\'s own', async () => {
  const c = await load('change.js');
  const s = market({ refRows: {} });
  assert.deepEqual(c.adjustBase(s, row('a', { chRaw: 10, sparkRaw: [0, 5, 10] })), { ch: 10, data: [0, 5, 10] });
});

test('the change is carried through the currency the item trades in: (1 + its change in it) × (1 + that currency\'s change in Divine)', async () => {
  const c = await load('change.js');
  const exalted = row('exalted', { chRaw: -50, sparkRaw: [0, -20, -50] });
  const s = market({ refRows: { exalted } });
  const item = row('etcher', { mvc: 'exalted', chRaw: 100, sparkRaw: [0, 50, 100] });
  const r = c.adjustBase(s, item);
  near(r.ch, ((1 + 1) * (1 - 0.5) - 1) * 100); // doubled in Exalted, which halved in Divine: unchanged in Divine
  near(r.data[1], ((1.5) * (0.8) - 1) * 100);
});

test('windowed: the last days of a week, measured from where they start', async () => {
  const c = await load('change.js');
  const week = { ch: 60, data: [0, 10, 20, 50, 40, 80, 60] }; // % from the first day
  assert.equal(c.windowed(week, 7), week); // the whole week: as it is
  assert.equal(c.windowed(week, 9), week); // more than there is: as it is
  const three = c.windowed(week, 3); // the last 4 points: 50, 40, 80, 60, from 50
  assert.equal(three.data.length, 4);
  near(three.data[0], 0); near(three.data[1], (1.4 / 1.5 - 1) * 100); near(three.data[3], (1.6 / 1.5 - 1) * 100);
  near(three.ch, (1.6 / 1.5 - 1) * 100);
  const one = c.windowed(week, 1); // today against yesterday
  assert.equal(one.data.length, 2); near(one.ch, (1.6 / 1.8 - 1) * 100);
});

test('windowed: gaps stay gaps, and a window with no price has no change', async () => {
  const c = await load('change.js');
  const r = c.windowed({ ch: 20, data: [0, 5, null, 10, null, 15, 20] }, 3); // points 3..6: 10, null, 15, 20
  assert.deepEqual(r.data.map((x) => x == null), [false, true, false, false]);
  near(r.ch, (1.2 / 1.1 - 1) * 100);
  const none = c.windowed({ ch: 20, data: [0, 5, 10, 15, null, null, null] }, 2);
  assert.equal(none.ch, null); assert.deepEqual(none.data, [null, null, null]);
});

test('without data to line up (different lengths, none), the raw change stays', async () => {
  const c = await load('change.js');
  const exalted = row('exalted', { chRaw: -50, sparkRaw: [0, -50] });
  const s = market({ refRows: { exalted } });
  const item = row('etcher', { mvc: 'exalted', chRaw: 100, sparkRaw: [0, 50, 100] });
  assert.deepEqual(c.adjustBase(s, item), { ch: 100, data: [0, 50, 100] });
  assert.deepEqual(c.adjustBase(s, row('x', { mvc: 'unknown', chRaw: 3, sparkRaw: [1] })), { ch: 3, data: [1] });
});

test('adjustChange: shown in another unit the change is relative to that unit; the unit itself does not move', async () => {
  const c = await load('change.js');
  const exalted = row('exalted', { id: 'exalted', chRaw: -50, sparkRaw: [0, -50] });
  const s = market({ unitId: 'exalted', refRows: { exalted } });
  const chaos = row('chaos', { chRaw: -50, sparkRaw: [0, -50] });
  const flat = c.adjustChange(s, row('exalted', { chRaw: -50, sparkRaw: [0, -50] }));
  assert.deepEqual(flat, { ch: 0, data: [0, 0] });
  const rel = c.adjustChange(s, chaos); // fell as much as Exalted in Divine: no change measured in Exalted
  near(rel.ch, 0);
  const up = c.adjustChange(s, row('other', { chRaw: 0, sparkRaw: [0, 0] })); // held in Divine while Exalted fell by half: doubled in Exalted
  near(up.ch, 100);
  assert.deepEqual(c.adjustChange(market({ refRows: {} }), chaos), { ch: -50, data: [0, -50] }); // primary shown: unchanged
});

// ── flips.js ──
test('the flip finder lists gaps of 3% to 100% between the average and the rate in the most-traded pair, biggest first', async () => {
  const { findFlips } = await load('flips.js');
  const cur = new Map([['p', 2]]);
  const mk = (id, v, vol, mvr) => ({ id, name: id, v, vol, mvc: 'p', mvr });
  const rows = [
    mk('a', 4, 100, 2.2),   // 2.2 × 2 = 4.4 against 4: +10%
    mk('b', 4, 100, 2.0),   // 4 against 4: no gap
    mk('c', 4, 100, 1.5),   // 1.5 × 2 = 3 against 4: -25%
    mk('d', 4, 1, 2.2),     // thinly traded (below the median): left out
    { id: 'p', name: 'Pair', v: 2, vol: 200 },
  ];
  const f = findFlips({ rows, cur });
  assert.deepEqual(f.map((x) => x.id), ['c', 'a']);
  near(f[0].gap, -0.25); near(f[1].gap, 0.1);
  assert.equal(f[0].pair, 'Pair'); // the name of the pair, when it is in the list
});

test('flips: no pair price, no rate, or a currency traded against itself gives nothing', async () => {
  const { findFlips } = await load('flips.js');
  assert.deepEqual(findFlips({ rows: [], cur: new Map() }), []);
  const rows = [{ id: 'a', name: 'a', v: 4, vol: 10, mvc: 'zz', mvr: 2 }, { id: 'b', name: 'b', v: 4, vol: 10, mvc: 'b', mvr: 2 }, { id: 'c', name: 'c', v: 4, vol: 10 }];
  assert.deepEqual(findFlips({ rows, cur: new Map([['p', 2]]) }), []);
});

// ── ninja.js ──
test('overviewUrl: the exchange and the item lists have their own addresses, and the league and type are escaped', async () => {
  const { overviewUrl } = await load('ninja.js');
  assert.equal(overviewUrl('ex', 'Currency', 'Rise of the Abyssal'), '/exchange/current/overview?league=Rise%20of%20the%20Abyssal&type=Currency');
  assert.equal(overviewUrl('st', 'Unique Armour', 'Std'), '/stash/current/item/overview?league=Std&type=Unique%20Armour');
});

const overview = () => ({
  core: { primary: 'divine', secondary: 'chaos', rates: { chaos: 50, exalted: 100 }, items: [{ id: 'divine', name: 'Divine Orb', image: '/d.png' }, { id: 'chaos', name: 'Chaos Orb', image: '/c.png' }] },
  items: [{ id: 'exalted', name: 'Exalted Orb', image: '/e.png', detailsId: 'exalted-orb' }, { id: 'noimg', name: 'No Image' }],
  lines: [
    { id: 'exalted', primaryValue: 0.01, volumePrimaryValue: 500, maxVolumeCurrency: 'chaos', maxVolumeRate: 0.5, listingCount: 12, sparkline: { totalChange: -5, data: [0, -2, -5] } },
    { id: 'x', name: 'Mystery', divineValue: 3, baseType: 'Base' },
  ],
});

test('parseOverview reads names, pictures, the unit poe.ninja measures in, and the rows', async () => {
  const { parseOverview } = await load('ninja.js');
  const p = parseOverview('ex', 'Currency', overview(), { img: (u) => 'IMG:' + u, label: (t) => t.toUpperCase(), adj: () => ({ ch: 7, data: [1] }) });
  assert.deepEqual(p.nm, { divine: 'Divine Orb', chaos: 'Chaos Orb', exalted: 'Exalted Orb', noimg: 'No Image' });
  assert.deepEqual(p.icons, [['divine', '/d.png'], ['chaos', '/c.png'], ['exalted', '/e.png']]); // "noimg" has none
  assert.deepEqual(p.info, { unit: 'Divine Orb', primaryId: 'divine', secondaryId: 'chaos', unit2: 'Chaos Orb', rate2: 50, rates: { chaos: 50, exalted: 100 } });
  const [a, b] = p.rows;
  assert.equal(a.name, 'Exalted Orb'); // the name comes from the item list when the line has none
  assert.equal(a.cat, 'CURRENCY');
  assert.equal(a.sub, 'CURRENCY');
  assert.equal(a.icon, 'IMG:/e.png');
  assert.equal(a.v, 0.01);
  assert.equal(a.vol, 500);
  assert.equal(a.n, 12);
  assert.equal(a.mvc, 'chaos');
  assert.equal(a.mvr, 0.5);
  assert.equal(a.det, 'exalted-orb');
  assert.equal(a.ty, 'Currency'); // the exchange rows carry their type, for the history lookup
  assert.equal(a.chRaw, -5);
  assert.deepEqual(a.sparkRaw, [0, -2, -5]);
  assert.equal(a.ch, 7); // the week's change is asked of the adjuster, each time
  assert.deepEqual(a.spark, [1]);
  assert.equal(b.name, 'Mystery');
  assert.equal(b.v, 3); // divineValue is the fallback price
  assert.equal(b.sub, 'Base');
  assert.deepEqual(b.sparkRaw, []);
});

test('parseOverview: item lists have no type on their rows, and an answer with no unit gives no unit info', async () => {
  const { parseOverview } = await load('ninja.js');
  const p = parseOverview('st', 'UniqueArmour', { lines: [{ id: 'u', name: 'U', primaryValue: 1 }] }, { img: (u) => u, label: (t) => t, adj: () => ({}) });
  assert.equal(p.info, null);
  assert.equal(p.rows[0].ty, '');
  assert.deepEqual(p.nm, {});
});

test('parseHistory keeps the series that have points, oldest first, and drops bad points', async () => {
  const { parseHistory } = await load('ninja.js');
  const h = parseHistory({ pairs: [
    { id: 'chaos', history: [{ timestamp: '2026-12-02T00:00:00Z', rate: 2, volumePrimaryValue: 5 }, { timestamp: '2026-12-01T00:00:00Z', rate: 1 }, { timestamp: 'nonsense', rate: 3 }, { timestamp: '2026-12-03T00:00:00Z', rate: 0 }] },
    { id: 'empty', history: [] },
  ] });
  assert.equal(h.length, 1);
  assert.equal(h[0].id, 'chaos');
  assert.deepEqual(h[0].pts.map((p) => p.v), [1, 2]);
  assert.equal(h[0].pts[1].vol, 5);
  assert.equal(h[0].pts[0].vol, 0);
  assert.deepEqual(parseHistory({}), []);
});

test('seriesFor gives the wanted currency, else the one with most points (then most volume)', async () => {
  const { seriesFor } = await load('ninja.js');
  const s = (id, n, vol = 0) => ({ id, pts: Array.from({ length: n }, (_, i) => ({ t: i, v: 1, vol })) });
  const h = [s('a', 3), s('b', 5), s('c', 5, 9)];
  assert.equal(seriesFor(h, 'a').id, 'a');
  assert.equal(seriesFor(h, 'zzz').id, 'c'); // 5 points each, c has more volume
  assert.equal(seriesFor([], 'a'), null);
});

// ── charts.js ──
test('spark draws the line from the first to the last day, green when it ended higher, red when lower, nothing for fewer than two points', async () => {
  const { spark } = await load('charts.js');
  assert.equal(spark([5]), '');
  assert.equal(spark([null, 5, null]), '');
  assert.equal(spark([0, 10]), '<svg class="spark" width="54" height="14"><title>Last 7 days. Click the row for the full chart.</title><polyline points="0.0,14.0 54.0,0.0" fill="none" stroke="#6cbf6a" stroke-width="1.4"/></svg>');
  assert.ok(spark([10, 0]).includes('#d2553f'));
});

test('rowChart: a chart with a tooltip of prices per day, and nothing when there is not enough to draw', async () => {
  const { rowChart } = await load('charts.js');
  const ctx = { val: (v) => v * 100, uname: 'Exalted Orb', fmt: (v) => v.toFixed(1), now: () => Date.parse('2026-12-24T12:00:00Z') };
  const r = { v: 1, spark: [0, 10, 20] };
  const svg = rowChart(r, ctx);
  assert.ok(svg.startsWith('<svg class="rowchart" width="112" height="52" viewBox="0 0 112 52">'));
  assert.ok(svg.includes('Last 7 days (in Exalted Orb):'));
  assert.ok(svg.includes('Today</text>'));
  assert.equal((svg.match(/<circle/g) || []).length, 4); // a dot for each of the three days, and a bigger one on the last
  assert.ok(svg.includes('#6cbf6a')); // rose
  assert.ok(rowChart({ v: 1, spark: [20, 10, 0] }, ctx).includes('#d2553f')); // fell
  // the last price is today's price; the first day is worked out back from it: 100 / 1.2 = 83.3
  assert.ok(svg.includes('83.3'));
  assert.ok(svg.includes('100.0'));
  assert.equal(rowChart({ v: 1, spark: [5] }, ctx), '');
  assert.equal(rowChart({ v: 0, spark: [0, 10] }, ctx), '');
  assert.equal(rowChart({ v: 1, spark: [-100, -100] }, ctx), ''); // the price would have been nothing
  assert.equal(rowChart({ v: 1 }, ctx), '');
});

test('parseOverview: when a line has both prices, the primary value is the one used', async () => {
  const { parseOverview } = await load('ninja.js');
  const p = parseOverview('ex', 'Currency', { lines: [{ id: 'a', name: 'A', primaryValue: 2, divineValue: 9 }, { id: 'b', name: 'B', primaryValue: 0, divineValue: 9 }, { id: 'c', name: 'C' }] }, { img: (u) => u, label: (t) => t, adj: () => ({}) });
  assert.deepEqual(p.rows.map((r) => r.v), [2, 0, 0]); // a zero price is a price; nothing at all is 0
});

test('a Mirror of Kalandra is a unit too, worth what its own price in the currency list says (poe.ninja gives the rates of Exalted and Chaos only)', async () => {
  const r = await load('rates.js'), s = market({ refRows: { mirror: { v: 800 } } });
  assert.deepEqual(r.units(s), ['divine', 'exalted', 'chaos', 'mirror']);
  assert.equal(r.rateOf(s, 'mirror'), 1 / 800);
  assert.equal(r.val({ ...s, unitId: 'mirror' }, 800), 1); // a Mirror is one Mirror
  assert.deepEqual(r.units(market()), ['divine', 'exalted', 'chaos']); // its price is not known (yet): no unit
});

// ── history.js ──
test('history: every price is written down once a day, and a day written again is replaced', async () => {
  const h = await load('history.js'), x = h.emptyHistory();
  h.record(x, [{ id: 'a', name: 'A', v: 1.23456 }, { id: 'b', name: 'B', v: 0 }, { id: 'c', name: 'C', v: NaN }], 100);
  assert.deepEqual(x.k, ['a|A']); // no price: nothing written
  assert.equal(x.d[100][0], 1.235); // four digits
  h.record(x, [{ id: 'a', name: 'A', v: 2 }, { id: 'd', name: 'D', v: 5 }], 100);
  assert.equal(x.d[100][0], 2); assert.equal(x.d[100][1], 5); assert.equal(h.daysSaved(x), 1);
  h.record(x, [{ id: 'a', name: 'A', v: 3 }], 101);
  assert.equal(h.daysSaved(x), 2);
  h.record(x, [{ id: 'a', name: 'A', v: 3 }], 600); // far later: the days older than the keep time go
  assert.deepEqual(Object.keys(x.d), ['600']);
});

test('history.revive: what was saved comes back, anything else is an empty history', async () => {
  const h = await load('history.js');
  const x = { k: ['a|A'], d: { 5: { 0: 1 } } };
  assert.equal(h.revive(x), x);
  for (const bad of [null, undefined, 3, 'x', {}, { k: 1, d: {} }, { k: [], d: null }]) assert.deepEqual(h.revive(bad), { k: [], d: {} });
});

test('history.look: the change over the days there are prices for, from the first of them', async () => {
  const h = await load('history.js'), x = h.emptyHistory();
  for (const [d, v] of [[90, 1], [92, 2], [95, 3], [100, 4]]) h.record(x, [{ id: 'a', name: 'A', v }], d);
  const w = h.look(x, 'a|A', null, 30, 100); // 30 days back, the first price is on day 90
  assert.equal(w.span, 10); assert.equal(w.data.length, 11);
  near(w.ch, 300); near(w.data[0], 0); near(w.data[2], 100); assert.equal(w.data[1], null); // day 91 has no price
  const short = h.look(x, 'a|A', null, 6, 100); // only day 95 and 100 are within 6 days
  assert.equal(short.span, 5); near(short.ch, (4 / 3 - 1) * 100);
  assert.equal(h.look(x, 'zz|Z', null, 30, 100), null); // an item it has never seen
  assert.equal(h.look(x, 'a|A', null, 3, 100), null); // one price in the window is not a change
});

test('history.look in another currency: each day divided by that currency\'s price the same day', async () => {
  const h = await load('history.js'), x = h.emptyHistory();
  h.record(x, [{ id: 'a', name: 'A', v: 10 }, { id: 'ex', name: 'Ex', v: 0.1 }], 1);
  h.record(x, [{ id: 'a', name: 'A', v: 10 }, { id: 'ex', name: 'Ex', v: 0.05 }], 2); // the Exalted halved against Divine, the item stood still: it doubled in Exalted
  const w = h.look(x, 'a|A', 'ex|Ex', 5, 2);
  near(w.ch, 100); assert.equal(w.span, 1);
  const own = h.look(x, 'ex|Ex', 'ex|Ex', 5, 2); // the unit itself does not move
  near(own.ch, 0);
  assert.equal(h.look(x, 'a|A', 'nope|N', 5, 2), null);
});

// Regal Shard as poe.ninja sent it on 30 Dec 2026: the busiest market is Divine, with 7 shards sold in a day (33 Exalted each); in Exalted, the same week says 0.15 to 0.33 each
const regalShard = () => ({ id: 'regal-shard', det: 'regal-shard', ty: 'Currency', v: 0.09524, vol: 0.6667, mvc: 'divine', mvr: 10.5, chRaw: -78.64, sparkRaw: [null, 0, -81.31, -55.15, null, -78.64] });
const exPair = (rates) => ({ pairs: [
  { id: 'divine', rate: 0.09524, history: [{ timestamp: '2026-12-30T00:00:00Z', rate: 0.09524 }, { timestamp: '2026-12-26T00:00:00Z', rate: 0.4459 }] },
  { id: 'exalted', history: rates.map((rate, i) => ({ timestamp: new Date(Date.UTC(2026, 11, 30 - i)).toISOString(), rate })) },
] });
const RATES = { exalted: 352.3, chaos: 14.67 };

test('isThin: a cheap currency priced from a few items sold in Divine; a busy market, an expensive item or an item list is not', async () => {
  const { isThin } = await load('ninja.js');
  assert.equal(isThin(regalShard(), RATES), true);
  assert.equal(isThin({ ...regalShard(), vol: 500 }, RATES), false); // 5000 items sold: a real market
  assert.equal(isThin({ ...regalShard(), v: 40, vol: 100 }, RATES), false); // worth many Divine
  assert.equal(isThin({ ...regalShard(), mvc: 'exalted' }, RATES), false); // priced in Exalted already
  assert.equal(isThin({ ...regalShard(), ty: '' }, RATES), false); // not an exchange currency
  assert.equal(isThin(regalShard(), {}), false); // no Exalted rate to check against
});

test('steadyPrice: the middle of the last 7 Exalted prices over the Exalted per Divine, only when far lower', async () => {
  const { steadyPrice } = await load('ninja.js');
  // 30 Dec 1.62, then 0.19, 0.146, 0.268, 0.238, 0.331, 0.281: the middle is 0.268 (one odd day does not move it)
  const v = steadyPrice(regalShard(), exPair([1.62, 0.1907, 0.1456, 0.2677, 0.238, 0.331, 0.2814, 0.3137]), RATES);
  assert.ok(Math.abs(v * RATES.exalted - 0.2677) < 0.02, 'about 0.27 Exalted: ' + v * RATES.exalted);
  assert.equal(steadyPrice(regalShard(), exPair([0.2, 0.3]), RATES), null); // two days is not enough to go on
  assert.equal(steadyPrice(regalShard(), { pairs: [] }, RATES), null);
  assert.equal(steadyPrice({ ...regalShard(), v: 0.0009 }, exPair([0.3, 0.3, 0.3]), RATES), null); // 0.3 Exalted is 0.00085 Divine: about what the row says already
  assert.equal(steadyPrice(regalShard(), exPair([30, 31, 29, 33]), RATES), null); // Exalted agrees with the Divine market (33): leave it
});

test('steadyRows: a thin row gets the steadier price and loses its change; others are left alone; a failed answer changes nothing', async () => {
  const { steadyRows } = await load('ninja.js');
  const asked = [];
  const rows = [regalShard(), { id: 'chaos', det: 'chaos-orb', ty: 'Currency', v: 0.068, vol: 646216, mvc: 'divine' }];
  await steadyRows(rows, RATES, async (r) => { asked.push(r.id); return exPair([0.3, 0.3, 0.3, 0.3]); });
  assert.deepEqual(asked, ['regal-shard']); // Chaos Orb is a big market: not even asked
  assert.ok(Math.abs(rows[0].v * RATES.exalted - 0.3) < 0.001);
  assert.equal(rows[0].chRaw, null);
  assert.deepEqual(rows[0].sparkRaw, []);
  assert.equal(rows[0].steady, true);
  assert.equal(rows[1].v, 0.068);
  const bad = [regalShard()];
  await steadyRows(bad, RATES, async () => { throw new Error('offline'); });
  assert.equal(bad[0].v, 0.09524);
  assert.equal(bad[0].chRaw, -78.64);
  await steadyRows(bad, RATES, async () => null);
  assert.equal(bad[0].steady, undefined);
});
