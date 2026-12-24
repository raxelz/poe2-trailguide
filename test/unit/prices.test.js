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
